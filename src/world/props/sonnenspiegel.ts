import * as THREE from 'three';
import { bildnis } from '../build/gemalt';
import { lazyTexture } from '../build/lazyTexture';
import { ball, bildMaterial, cyl, part, picture, put, rbox } from '../build/shapes';
import { decayOf, registerProp, watched, type PropBuild } from './registry';
import { rng } from './rooms2';

/**
 * Der Abgleichraum (docs/world.md, „Abgleichraum“). Der Spiegel ist eine aufgehende Sonne aus Glühbirnen, ihre Strahlen laufen über Wand,
 * Boden und Decke. Darin steht hinter dem eigenen Bild ein zweiter Spiegel, und darin der nächste: eine Reihe, die nach links wegbiegt.
 * Die Stühle und Figuren der Reihe sind eigene Requisiten (levels/abgleich.ts), bewegt von game/spiegelreihe.ts.
 */
const PI = Math.PI, PI2 = PI * 2;
/** Der große Spiegel: Mitte des Halbkreises über dem Boden, Radius. Muss in die Fensteröffnung `spiegelglas` passen. */
export const SONNE = { y: 0.52, r: 1.76 };
/** Der Bogen des zweiten Spiegels und aller weiteren. */
const BOGEN = { r: 1.2, y: 1.12, unten: 0.1, birnen: 29 };
const ZELLE = { w: 3.4, h: 2.8, l: 2.9 };

/** Rahmen k der Reihe in Raumkoordinaten des Spiegelraums, dazu der Stuhl dahinter. `rot` in Grad: 0 schaut zum Spieler. */
export interface Glied { x: number; z: number; rot: number; stuhl: { x: number; z: number; rot: number } }
export const REIHE: Glied[] = (() => {
  const out: Glied[] = [];
  let x = 1.55, z = 0;
  for (let k = 0; k < 7; k++) {
    const grad = 4 + k * 6.5, a = (grad * PI) / 180, dx = -Math.sin(a), dz = -Math.cos(a);
    out.push({ x, z, rot: grad, stuhl: { x: x + dx * 1.45, z: z + dz * 1.45, rot: grad } });
    x += dx * ZELLE.l; z += dz * ZELLE.l;
  }
  return out;
})();

function eigen(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = put(parent, new THREE.Mesh(geo, mat), x, y, z);
  m.userData.ownGeometry = m.userData.baked = true;
  return m;
}

/** Keil zwischen zwei Winkeln, vom Radius r0 bis zum Rand des Rechtecks. Mitte ist (0, 0). */
function keil(a0: number, a1: number, r0: number, x0: number, x1: number, y0: number, y1: number): THREE.Shape {
  const rand = (a: number): number => { const c = Math.cos(a), s = Math.sin(a); return Math.max(r0, Math.min(c > 1e-6 ? x1 / c : c < -1e-6 ? x0 / c : 1e9, s > 1e-6 ? y1 / s : s < -1e-6 ? y0 / s : 1e9)); };
  const ecken = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => { const a = Math.atan2(y, x); return a < a0 - 1e-6 ? a + PI2 : a; }).filter((a) => a > a0 && a < a1);
  const winkel = [a0, a1, ...ecken].sort((a, b) => a - b), s = new THREE.Shape(), n = 6;
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r0, Math.sin(a) * r0); }
  for (const a of winkel.reverse()) s.lineTo(Math.cos(a) * rand(a), Math.sin(a) * rand(a));
  s.closePath();
  return s;
}

/** Glühbirnen, einzeln schaltbar, ein Zeichenaufruf. */
function birnen(parent: THREE.Object3D, orte: [number, number, number][], r: number, fein = false): (hell: (i: number) => number) => void {
  const mat = new THREE.MeshBasicMaterial({ toneMapped: false }), m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, fein ? 9 : 6, fein ? 6 : 4), mat, orte.length);
  const mx = new THREE.Matrix4(), aus = new THREE.Color(0.1, 0.085, 0.06), an = new THREE.Color(2.0, 1.32, 0.62), c = new THREE.Color();
  orte.forEach((o, i) => { m.setMatrixAt(i, mx.makeTranslation(...o)); m.setColorAt(i, aus); });
  m.userData.ownGeometry = m.userData.keep = true; m.userData.dispose = () => { mat.dispose(); m.dispose(); };
  put(put(parent, part('birnen')), m);
  const war = new Float32Array(orte.length).fill(-1);
  return (hell) => {
    let neu = false;
    for (let i = 0; i < war.length; i++) { const h = hell(i); if (Math.abs(h - war[i]) < 0.01) continue; war[i] = h; m.setColorAt(i, c.copy(aus).lerp(an, h)); neu = true; }
    if (neu && m.instanceColor) m.instanceColor.needsUpdate = true;
  };
}

/** Umriss eines Bogens mit geraden Beinen: Halbkreis auf Höhe y, unten bis u. */
function bogen<T extends THREE.Path>(p: T, r: number, y: number, u: number): T {
  p.moveTo(r, u); p.lineTo(r, y); p.absarc(0, y, r, 0, PI, false); p.lineTo(-r, u); p.closePath();
  return p;
}
/** Farbiger Reif um einen Bogen, von r0 bis r1, davor `t` dick. */
function reif(b: PropBuild, parent: THREE.Object3D, r0: number, r1: number, y: number, u: number, t: number, z: number, mat: THREE.Material): void {
  // Unten offen: Der Umriss läuft außen hoch und innen zurück
  const f = new THREE.Shape();
  f.moveTo(r1, u); f.lineTo(r1, y); f.absarc(0, y, r1, 0, PI, false); f.lineTo(-r1, u); f.lineTo(-r0, u); f.lineTo(-r0, y); f.absarc(0, y, r0, PI, 0, true); f.lineTo(r0, u); f.closePath();
  eigen(parent, new THREE.ExtrudeGeometry(f, { depth: t, bevelEnabled: false, curveSegments: r1 > 1.5 ? 36 : 18 }), mat, 0, 0, z);
}
function bogenOrte(n: number, r: number, y: number, u: number, z: number): [number, number, number][] {
  const bein = y - u, weg = 2 * bein + PI * r, out: [number, number, number][] = [];
  for (let i = 0; i < n; i++) { const s = ((i + 0.5) / n) * weg; if (s < bein) out.push([-r, u + s, z]); else if (s > weg - bein) out.push([r, u + weg - s, z]); else { const a = PI - (s - bein) / r; out.push([Math.cos(a) * r, y + Math.sin(a) * r, z]); } }
  return out;
}
const matt = (b: PropBuild, color: string, pattern?: string, grime = 1.2): THREE.Material => b.m({ color, pattern, patternColor: 'black', grime, roughness: pattern === 'carpet' ? 1 : 0.6 } as never);
const messing = (b: PropBuild): THREE.Material => b.m({ color: 'sun', roughness: 0.42, metalness: 0.5, grime: 1.1 } as never);

// ---------------------------------------------------------------- Der große Spiegel

const FARBEN = ['orange', 'brown', 'sun', 'brown'];

registerProp('sonnenspiegel', (b) => {
  /**
   * Wand mit Sonnenloch, Strahlen und Birnen vor der Fensteröffnung, dazu Bodenbild und Deckenstrahlen. Ursprung: Wandfläche, Raummitte, am Boden.
   * params: w (Wandbreite), d (Raumtiefe), h, wand (false: nur Boden und Decke, für die andere Seite des Glases). api: setRest(0..1): so viele Birnen brennen noch
   */
  const w = b.p('w', 5), d = b.p('d', 5), h = b.p('h', 2.8), a = w / 2, R = SONNE.r;
  // Boden: Die untere Hälfte der Sonne liegt im Teppich, mit dem Spiegel zusammen wird sie rund
  const boden = put(b.group, new THREE.Group(), 0, 0.004, 0, PI / 2);
  const flach = (geo: THREE.BufferGeometry): THREE.BufferGeometry => { const p = geo.index!; for (let i = 0; i < p.count; i += 3) { const v = p.getX(i); p.setX(i, p.getX(i + 1)); p.setX(i + 1, v); } geo.computeVertexNormals(); return geo; };
  const N = 11;
  for (let i = 0; i < N; i++) eigen(boden, flach(new THREE.ShapeGeometry(keil((i / N) * PI, ((i + 1) / N) * PI, 2.42, -a, a, 0, d))), matt(b, i % 2 ? 'brown' : 'orange', 'carpet'));
  ['sun', 'coral', 'cream', 'petrol'].forEach((c, i) => eigen(boden, flach(new THREE.CircleGeometry(2.42 - i * 0.2, 56, 0, PI)), matt(b, c, 'carpet'), 0, 0, -0.0015 * (i + 1)));
  // Decke: Latten strahlen vom Spiegel weg
  const holz = matt(b, 'wood');
  for (let i = 1; i < 10; i++) {
    const w0 = (i / 10) * PI, c = Math.cos(w0), s = Math.sin(w0), len = Math.min(Math.abs(c) > 1e-6 ? a / Math.abs(c) : 1e9, d / s);
    put(b.group, rbox(len - 0.5, 0.1, 0.07, holz, 0), c * (len + 0.5) / 2, h - 0.05 - (i % 2) * 0.003, s * (len + 0.5) / 2, 0, -w0, 0);
  }
  eigen(b.group, new THREE.CylinderGeometry(0.62, 0.62, 0.12, 32, 1, false, -PI / 2, PI), holz, 0, h - 0.06, 0);
  if (!b.p('wand', true)) return;

  // Wandscheibe vor der eckigen Öffnung, das Loch ist die halbe Sonne
  const T = 0.05, y = SONNE.y, unten = 0.26, scheibe = new THREE.Shape([[-a, 0], [a, 0], [a, h], [-a, h]].map(([px, py]) => new THREE.Vector2(px, py)));
  scheibe.holes.push(bogen(new THREE.Path(), R, y, unten));
  eigen(b.group, new THREE.ExtrudeGeometry(scheibe, { depth: T, bevelEnabled: false, curveSegments: 48 }), matt(b, 'brown'));
  const M = 15, wand = put(b.group, new THREE.Group(), 0, y, T + 0.003);
  for (let i = 0; i < M; i++) { const f = FARBEN[i % 4]; if (f !== 'brown') eigen(wand, new THREE.ShapeGeometry(keil((i / M) * PI, ((i + 1) / M) * PI, R + 0.3, -a, a, 0, h - y)), matt(b, f)); }
  put(b.group, rbox(w, unten + 0.02, 0.09, matt(b, 'wood', 'panel'), 0), 0, (unten + 0.02) / 2, T);
  // Gestufter Rahmen, darin die Birnen in Messingfassungen
  reif(b, b.group, R - 0.02, R + 0.05, y, unten, T + 0.05, 0, messing(b));
  reif(b, b.group, R + 0.05, R + 0.25, y, unten, T + 0.02, 0, matt(b, 'coral'));
  reif(b, b.group, R + 0.25, R + 0.31, y, unten, T + 0.045, 0, messing(b));
  const n = 33, orte = bogenOrte(n, R + 0.15, y, unten, T + 0.075), sockel = messing(b);
  for (const o of orte) put(b.group, cyl(0.03, 0.042, 0.035, sockel, 8), o[0], o[1], T + 0.035, PI / 2);
  const male = birnen(b.group, orte, 0.046, true);
  let rest = 1, jetzt = 0;
  b.onUpdate((dt, t) => {
    const an = b.ctx.roomLightsOn(b.roomId) ? 1 : 0;
    jetzt += (an - jetzt) * Math.min(1, dt * 12);
    // Eine Birne hat einen Wackelkontakt, eine ist tot
    male((i) => (i === 23 ? 0 : i >= n * rest ? 0 : jetzt * (i === 8 ? (Math.sin(t * 31) * Math.sin(t * 5.3) > -0.55 ? 1 : 0.15) : 1)));
  });
  b.api('setRest', ((v: number) => { rest = v; }) as never);
});

// ---------------------------------------------------------------- Der zweite Spiegel und die Reihe dahinter

/** Ein Rahmen der Reihe: Wand mit Bogenloch, Reifen, Birnen. Ursprung am Boden, vorn ist +Z. */
function rahmen(b: PropBuild, g: THREE.Object3D, wand: THREE.Material, x0: number, x1: number, h: number): (hell: (i: number) => number) => void {
  const s = new THREE.Shape([[x0, 0], [x1, 0], [x1, h], [x0, h]].map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(bogen(new THREE.Path(), BOGEN.r, BOGEN.y, BOGEN.unten));
  eigen(g, new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 18 }), wand, 0, 0, -0.06);
  bogenRahmen(b, g);
  return birnen(g, bogenOrte(BOGEN.birnen, BOGEN.r + 0.115, BOGEN.y, BOGEN.unten, 0.055), 0.036);
}
function bogenRahmen(b: PropBuild, g: THREE.Object3D): void {
  const { r, y, unten } = BOGEN;
  reif(b, g, r - 0.02, r + 0.04, y, unten, 0.06, 0, messing(b));
  reif(b, g, r + 0.04, r + 0.19, y, unten, 0.03, 0, matt(b, 'coral'));
  reif(b, g, r + 0.19, r + 0.235, y, unten, 0.05, 0, messing(b));
  put(g, rbox(2 * r + 0.47, unten, 0.07, matt(b, 'wood'), 0), 0, unten / 2, 0.01);
}

registerProp('spiegelreihe', (b) => {
  /**
   * Nordwand des Spiegelraums mit dem zweiten Spiegel, dahinter Raum um Raum nach REIHE. Dazu die gespiegelten Türen.
   * Ursprung: Raumecke. params: w, d. api: setWelle(v): Alle Rahmen, deren Nummer größer als 7 - v ist, sind aus.
   */
  const w = b.p('w', 5), petrol = matt(b, 'petrol', undefined, 1.4), decke = matt(b, 'black', undefined, 0.6), sockel = matt(b, 'wood', 'panel');
  const lichter: ((hell: (i: number) => number) => void)[] = [];
  REIHE.forEach((r, k) => {
    const g = put(b.group, new THREE.Group(), r.x, 0, r.z, 0, k ? ((r.rot - 3.25) * PI) / 180 : 0);
    lichter.push(k ? rahmen(b, g, petrol, -1.95, 1.95, ZELLE.h) : rahmen(b, g, petrol, -r.x, w - r.x, ZELLE.h));
    // Raum dahinter, nur von innen zu sehen
    const z = put(b.group, new THREE.Group(), r.stuhl.x, 0, r.stuhl.z, 0, (r.rot * PI) / 180), l = ZELLE.l + 0.2;
    // Übersteht nur nach hinten, hinter den nächsten Rahmen. Vorn stünde sonst eine Kante im Bild
    z.translateZ(-0.1);
    const flaeche = (fw: number, fh: number, m: THREE.Material, x: number, y: number, rx: number, ry: number): void => { const p = eigen(z, new THREE.PlaneGeometry(fw, fh), m, x, y, 0); p.rotation.set(rx, ry, 0); };
    flaeche(ZELLE.w, l, matt(b, 'orange', 'carpet'), 0, -0.002 - k * 0.001, -PI / 2, 0); flaeche(ZELLE.w, l, decke, 0, ZELLE.h, PI / 2, 0);
    for (const s of [-1, 1]) { flaeche(l, ZELLE.h, petrol, (s * ZELLE.w) / 2, ZELLE.h / 2, 0, -s * PI / 2); flaeche(l, 0.9, sockel, s * (ZELLE.w / 2 - 0.02), 0.45, 0, -s * PI / 2); }
    ['sun', 'coral', 'cream', 'petrol'].forEach((c, i) => { eigen(z, new THREE.CircleGeometry(1.2 - i * 0.2, 24), matt(b, c, 'carpet'), 0, 0.006 + i * 0.002, 0.1).rotation.x = -PI / 2; });
  });
  put(b.group, rbox(w - 3.02, 0.9, 0.03, sockel, 0), (w + 3.02) / 2, 0.45, 0.01);
  // Spiegelbilder der beiden Türen, sonst sähe man, dass das kein Spiegel ist
  for (const [x, z, ry, c] of [[3.5, 0, 0, 'orange'], [5, 1.0, -PI / 2, 'cream']] as const) {
    const t = put(b.group, new THREE.Group(), x, 0, z, 0, ry), zarge = b.m('trim');
    put(t, rbox(0.9, 2.05, 0.04, matt(b, c), 0), 0, 1.025, 0.04);
    for (const s of [-1, 1]) put(t, rbox(0.08, 2.13, 0.09, zarge, 0), s * 0.49, 1.065, 0.03);
    put(t, rbox(1.06, 0.08, 0.09, zarge, 0), 0, 2.09, 0.03);
    put(t, ball(0.032, messing(b), 10), ry ? -0.36 : 0.36, 1.02, 0.1);
  }
  let welle = 0;
  const hell = REIHE.map(() => 0);
  b.onUpdate((dt, t) => {
    const an = b.ctx.roomLightsOn(b.roomId);
    lichter.forEach((male, k) => {
      const soll = an && k <= 7 - welle ? 1 - k * 0.07 : 0;
      hell[k] += (soll - hell[k]) * Math.min(1, dt * 14);
      male((i) => hell[k] * ((i * 7 + k * 5) % 23 === 3 ? 0.05 : (i + k * 3) % 19 === 6 && Math.sin(t * 27 + k) > 0.6 ? 0.3 : 1));
    });
  });
  b.api('setWelle', ((v: number) => { welle = v; }) as never);
});

registerProp('blindspiegel', (b) => {
  /** Der zweite Spiegel im Raum selbst, im Rücken des Stuhls. Er ist blind: Fleckiges Silber, in dem niemand steht. Ursprung am Boden auf der Wand. */
  const glas = picture(2 * BOGEN.r + 0.1, 2.34, (g, W, H) => {
    const r = rng('blind'), v = g.createLinearGradient(0, 0, W, H);
    v.addColorStop(0, '#6f7a72'); v.addColorStop(0.45, '#39443f'); v.addColorStop(1, '#1d2422');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    // Angelaufenes Silber: vom Rand her braun, dazu Flecken und Wischspuren
    for (let i = 0; i < 260; i++) { const a = r() * PI2, q = 0.75 + r() * 0.5, x = W / 2 + Math.cos(a) * W * 0.5 * q, y = H * 0.52 + Math.sin(a) * H * 0.5 * q, s = W * (0.02 + r() * 0.09), c = g.createRadialGradient(x, y, 0, x, y, s); c.addColorStop(0, `rgba(${r() > 0.4 ? '38,24,14' : '96,74,42'},${0.25 + r() * 0.4})`); c.addColorStop(1, 'rgba(38,24,14,0)'); g.fillStyle = c; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(190,205,190,${0.03 + r() * 0.05})`; g.lineWidth = W * (0.02 + r() * 0.05); g.beginPath(); const x = W * (0.25 + r() * 0.5), y = H * (0.25 + r() * 0.5); g.moveTo(x, y); g.quadraticCurveTo(x + W * 0.15, y - H * 0.08, x + W * 0.3 * (r() - 0.3), y + H * 0.05); g.stroke(); }
  }, 512);
  put(b.group, glas, 0, 1.2, 0.012);
  bogenRahmen(b, b.group);
  const orte = bogenOrte(BOGEN.birnen, BOGEN.r + 0.115, BOGEN.y, BOGEN.unten, 0.055), male = birnen(b.group, orte, 0.036);
  let jetzt = 0;
  b.onUpdate((dt) => { jetzt += ((b.ctx.roomLightsOn(b.roomId) ? 1 : 0) - jetzt) * Math.min(1, dt * 12); male((i) => (i === 4 || i === 17 ? 0 : jetzt)); });
});

// ---------------------------------------------------------------- Drehsessel und Handspiegel

/** Drehsessel aus dem Abgleich: Lehne rund wie eine Sonnenscheibe. Sitzhöhe 0,46 m, vorn ist +Z. */
export function baueDrehsessel(b: PropBuild, g: THREE.Object3D, fein = true): void {
  const leder = matt(b, 'coral'), knopf = messing(b), stahl = b.m('metal');
  put(g, cyl(0.24, 0.27, 0.035, stahl, fein ? 28 : 16), 0, 0.018, 0); put(g, cyl(0.05, 0.09, 0.06, stahl, 18), 0, 0.06, 0); put(g, cyl(0.036, 0.036, 0.32, stahl, 14), 0, 0.22, 0);
  put(g, cyl(0.16, 0.05, 0.05, stahl, 18), 0, 0.365, 0);
  put(g, rbox(0.48, 0.1, 0.47, leder, -0.045), 0, 0.42, 0.01); put(g, rbox(0.49, 0.018, 0.48, knopf, 0), 0, 0.385, 0.01);
  put(g, rbox(0.07, 0.4, 0.02, stahl, 0), 0, 0.55, -0.26, 0.1);
  const lehne = put(g, new THREE.Group(), 0, 0.84, -0.27, -0.08);
  put(lehne, cyl(0.29, 0.29, 0.05, knopf, fein ? 32 : 20), 0, 0, -0.012, PI / 2);
  const polster = new THREE.SphereGeometry(0.275, fein ? 28 : 16, fein ? 10 : 6); polster.scale(1, 1, 0.16);
  eigen(lehne, polster, leder, 0, 0, 0.012); eigen(lehne, polster.clone(), leder, 0, 0, -0.035);
  // Knöpfe im Polster, hinten strahlenförmig
  if (fein) for (let i = 0; i < 8; i++) { const a = (i / 8) * PI2; put(lehne, ball(0.012, knopf, 7), Math.cos(a) * 0.15, Math.sin(a) * 0.15, -0.075); }
  put(lehne, ball(0.018, knopf, 8), 0, 0, -0.08);
}
registerProp('drehsessel', (b) => { baueDrehsessel(b, b.group, b.p('fein', true)); if (b.p('solid', false)) b.collide(0.45, 0.45, 0.9); });

const FELDER = 8, ZEILEN = 4;
/** Was die Handspiegel zeigen: heil leeres Silber, später die Gesichter derer, die hineingesehen haben. Unten die Nummern. */
function handbilder(leer: boolean, seite: number, verkehrt: boolean): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const S = 128, t = lazyTexture(FELDER * S, ZEILEN * (S + 40), (g) => {
    const r = rng(`hand${seite}`);
    for (let i = 0; i < FELDER * ZEILEN; i++) {
      const x = (i % FELDER) * S, y = Math.floor(i / FELDER) * (S + 40), nr = 3 + ((i * 53 + seite * 31) % 412);
      g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip();
      const v = g.createLinearGradient(x, y, x + S, y + S); v.addColorStop(0, '#dfe6dc'); v.addColorStop(0.5, '#93a49c'); v.addColorStop(1, '#d9b878'); g.fillStyle = v; g.fillRect(x, y, S, S);
      if (leer && r() < 0.8) { bildnis(g, x, y, S, S, nr, 'leer'); g.fillStyle = 'rgba(16,26,24,0.55)'; g.fillRect(x, y, S, S); }
      const c = g.createRadialGradient(x + S / 2, y + S / 2, S * 0.3, x + S / 2, y + S / 2, S * 0.52); c.addColorStop(0, 'rgba(20,14,10,0)'); c.addColorStop(1, 'rgba(20,14,10,0.8)'); g.fillStyle = c; g.fillRect(x, y, S, S);
      g.restore();
      g.fillStyle = '#e4d6ac'; g.fillRect(x, y + S, S, 40); g.fillStyle = '#2a1a10'; g.font = '600 30px "Helvetica Neue", Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); g.translate(x + S / 2, y + S + 21); if (verkehrt) g.scale(-1, 1); g.fillText(String(nr).padStart(4, '0'), 0, 0); g.restore();
    }
  }).texture;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

registerProp('handspiegel', (b) => {
  /**
   * Eine Wand voll runder Spiegel, für jeden Gast einer. Ab dem Kippen stehen Gesichter darin, sie kommen nur, wenn niemand hinsieht.
   * Ursprung am Boden auf der Wand, links außen. params: w (Breite), seite (Muster), verkehrt (Spiegelschrift)
   */
  const w = b.p('w', 3), seite = b.p('seite', 1), r = rng(`hs${seite}`), rand = messing(b), holz = matt(b, 'wood'), orte: { x: number; y: number; s: number; i: number }[] = [];
  const fein = !b.p('verkehrt', false); // hinter dem Glas reicht weniger
  let i = 0;
  for (let zeile = 0; zeile < 4; zeile++) for (let x = 0.16 + (zeile % 2) * 0.19; x < w - 0.1; x += 0.38) { if (r() < 0.12) continue; orte.push({ x, y: 1.2 + zeile * 0.36 + (r() - 0.5) * 0.05, s: 0.098 + r() * 0.042, i: i++ % (FELDER * ZEILEN) }); }
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], zv = 128 / 168;
  const ecke = (x: number, y: number, z: number, u: number, v: number): void => { pos.push(x, y, z); nor.push(0, 0, 1); uv.push(u, v); };
  for (const o of orte) {
    const u0 = (o.i % FELDER) / FELDER, v1 = 1 - Math.floor(o.i / FELDER) / ZEILEN, du = 1 / FELDER, dv = 1 / ZEILEN, n = 16;
    const vm = v1 - dv * zv * 0.5, um = u0 + du * 0.5;
    for (let k = 0; k < n; k++) { const a = (k / n) * PI2, c = ((k + 1) / n) * PI2; ecke(o.x, o.y, 0.03, um, vm); ecke(o.x + Math.cos(a) * o.s, o.y + Math.sin(a) * o.s, 0.03, um + Math.cos(a) * du * 0.48, vm + Math.sin(a) * dv * zv * 0.48); ecke(o.x + Math.cos(c) * o.s, o.y + Math.sin(c) * o.s, 0.03, um + Math.cos(c) * du * 0.48, vm + Math.sin(c) * dv * zv * 0.48); }
    const hy = o.y - o.s - 0.045, bw = 0.05, bh = 0.016, va = v1 - dv * zv - 0.002, vb = v1 - dv + 0.002;
    ecke(o.x - bw, hy - bh, 0.012, u0, vb); ecke(o.x + bw, hy - bh, 0.012, u0 + du, vb); ecke(o.x + bw, hy + bh, 0.012, u0 + du, va);
    ecke(o.x - bw, hy - bh, 0.012, u0, vb); ecke(o.x + bw, hy + bh, 0.012, u0 + du, va); ecke(o.x - bw, hy + bh, 0.012, u0, va);
    eigen(b.group, new THREE.TorusGeometry(o.s + 0.006, 0.011, fein ? 4 : 3, fein ? 20 : 12), o.i % 5 === 2 ? holz : rand, o.x, o.y, 0.026);
    put(b.group, rbox(o.s * 1.3, o.s * 1.3, 0.02, holz, 0), o.x, o.y, 0.011);
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, l, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]] as const) geo.setAttribute(name, new THREE.Float32BufferAttribute(l, n));
  const bilder = [false, true].map((l) => handbilder(l, seite, b.p('verkehrt', false)));
  const mats = bilder.map(bildMaterial);
  const glas = put(part('glas'), new THREE.Mesh(geo, mats[0])); b.group.add(glas.parent!);
  glas.userData.ownGeometry = true; glas.userData.dispose = () => { bilder.forEach((t) => t?.dispose()); mats.forEach((m) => m.dispose()); };
  let da = 0, weg = 0, zuletzt = -9;
  b.onUpdate((dt, t) => {
    const soll = decayOf(b) > 0.45 ? 1 : 0;
    // War der Raum eine Weile nicht zu sehen, sind sie beim Eintreten schon da
    weg = t - zuletzt > 0.5 ? 1 : watched(b) ? 0 : weg + dt; zuletzt = t;
    if (soll !== da && (weg > 0.3 || b.ctx.eyesClosed || !b.ctx.roomLightsOn(b.roomId))) { da = soll; glas.material = mats[da]; }
  });
});
