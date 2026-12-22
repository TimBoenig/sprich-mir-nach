import * as THREE from 'three';
import { bildnis } from '../build/gemalt';
import { lazyTexture } from '../build/lazyTexture';
import { ball, bildMaterial, cyl, part, picture, put, rbox } from '../build/shapes';
import { decayOf, registerProp, watched, type PropBuild } from './registry';
import { rng } from './rooms2';

/**
 * Der Abgleichraum (docs/world.md, „Abgleichraum“). Der Spiegel hat die Form eines Bildschirms, und der Raum sieht aus wie eine Kamera, die ihren
 * eigenen Bildschirm filmt: Schirm im Schirm im Schirm, jeder ein Stück weiter verdreht, auf dem Teppich, an der Decke und vor allem im Glas.
 * Hinter dem eigenen Bild hängt ein zweiter Spiegel, und darin der nächste: eine Reihe, die nach links wegbiegt und immer schiefer hängt.
 * Die Stühle und Figuren der Reihe sind eigene Requisiten (levels/abgleich.ts), bewegt von game/spiegelreihe.ts.
 */
const PI = Math.PI, PI2 = PI * 2, GRAD = PI / 180;
/** Ein Schirm: halbe Breite, halbe Höhe, Höhe der Mitte über dem Boden. */
interface Schirm { a: number; b: number; y: number }
/** Der große Spiegel. Muss in die Fensteröffnung `spiegelglas` passen. */
export const SCHIRM: Schirm = { a: 1.85, b: 0.96, y: 1.28 };
/** Der zweite Spiegel und alle weiteren. */
const KLEIN: Schirm & { roehren: number } = { a: 1.2, b: 1.06, y: 1.27, roehren: 22 };
/** So viel hängt jeder Spiegel der Reihe schiefer als der vor ihm. */
const KIPPEN = 3.2 * GRAD;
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

/** Umriss eines alten Bildschirms: fast ein Rechteck, Seiten leicht bauchig, Ecken weich. */
function umriss(a: number, b: number, n = 56): THREE.Vector2[] {
  const h = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.4;
  return Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * PI2; return new THREE.Vector2(a * h(Math.cos(t)), b * h(Math.sin(t))); });
}
/** Wie weit ein Bildschirm vom Halbmesser 1 in Richtung w reicht. */
const weite = (w: number): number => (Math.abs(Math.cos(w)) ** 5 + Math.abs(Math.sin(w)) ** 5) ** -0.2;
/** Rechteckige Wand mit einem um `roll` gekippten Schirm als Loch. */
function lochwand(x0: number, x1: number, h: number, s: Schirm, roll: number, t: number, n: number): THREE.BufferGeometry {
  const f = new THREE.Shape([[x0, 0], [x1, 0], [x1, h], [x0, h]].map(([x, y]) => new THREE.Vector2(x, y))), o = new THREE.Vector2();
  f.holes.push(new THREE.Path(umriss(s.a, s.b, n).map((p) => p.rotateAround(o, roll).add(new THREE.Vector2(0, s.y)))));
  return new THREE.ExtrudeGeometry(f, { depth: t, bevelEnabled: false });
}
/** Ring um einen Schirm, von `r0` bis `r1` außerhalb seines Randes, `t` dick. */
function ring(a: number, b: number, r0: number, r1: number, t: number, n: number): THREE.BufferGeometry {
  const f = new THREE.Shape(umriss(a + r1, b + r1, n));
  f.holes.push(new THREE.Path(umriss(a + r0, b + r0, n)));
  return t ? new THREE.ExtrudeGeometry(f, { depth: t, bevelEnabled: false }) : new THREE.ShapeGeometry(f);
}

/** Leuchtröhren rings um einen Schirm, einzeln schaltbar, ein Zeichenaufruf. Gezählt wird ab der rechten Seite gegen den Uhrzeiger. */
function roehren(parent: THREE.Object3D, a: number, b: number, z: number, n: number, dick: number, fein = false): (hell: (i: number) => number) => void {
  const pts = umriss(a, b, 240), bis = [0];
  pts.forEach((p, i) => bis.push(bis[i] + p.distanceTo(pts[(i + 1) % pts.length])));
  const weg = bis[pts.length], lang = (weg / n) * 0.84, ort = (s: number): THREE.Vector2 => { let i = 0; while (i < pts.length - 1 && bis[i + 1] < s) i++; return pts[i].clone().lerp(pts[(i + 1) % pts.length], (s - bis[i]) / (bis[i + 1] - bis[i])); };
  const mat = new THREE.MeshBasicMaterial({ toneMapped: false }), m = new THREE.InstancedMesh(new THREE.CylinderGeometry(dick, dick, 1, fein ? 8 : 5, 1), mat, n);
  const mx = new THREE.Matrix4(), aus = new THREE.Color(0.07, 0.085, 0.08), an = new THREE.Color(1.35, 1.6, 1.38), c = new THREE.Color(), ach = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) * weg, p = ort(s - lang / 2), r = ort(s + lang / 2);
    m.setMatrixAt(i, mx.compose(new THREE.Vector3((p.x + r.x) / 2, (p.y + r.y) / 2, z), q.setFromAxisAngle(ach, Math.atan2(r.y - p.y, r.x - p.x) - PI / 2), new THREE.Vector3(1, p.distanceTo(r), 1)));
    m.setColorAt(i, aus);
  }
  m.userData.ownGeometry = m.userData.keep = true; m.userData.dispose = () => { mat.dispose(); m.dispose(); };
  put(put(parent, part('roehren')), m);
  const war = new Float32Array(n).fill(-1);
  return (hell) => {
    let neu = false;
    for (let i = 0; i < n; i++) { const h = hell(i); if (Math.abs(h - war[i]) < 0.01) continue; war[i] = h; m.setColorAt(i, c.copy(aus).lerp(an, h)); neu = true; }
    if (neu && m.instanceColor) m.instanceColor.needsUpdate = true;
  };
}
const matt = (b: PropBuild, color: string, pattern?: string, grime = 1.2): THREE.Material => b.m({ color, pattern, patternColor: 'black', grime, roughness: pattern === 'carpet' ? 1 : 0.6 } as never);
const messing = (b: PropBuild): THREE.Material => b.m({ color: 'sun', roughness: 0.42, metalness: 0.5, grime: 1.1 } as never);

// ---------------------------------------------------------------- Der große Spiegel

registerProp('schirmspiegel', (b) => {
  /**
   * Wand mit Bildschirmloch und Leuchtröhren vor der Fensteröffnung, dazu die ineinander verdrehten Schirme auf Teppich und Decke.
   * Ursprung: Wandfläche, Raummitte, am Boden. params: w (Wandbreite), h, mitte (Abstand der Schirme zur Wand, dort steht der Stuhl),
   * wand (false: nur Boden und Decke, für die andere Seite des Glases). api: setRest(0..1): so viele Röhren brennen noch
   */
  const w = b.p('w', 5), h = b.p('h', 2.8), z = b.p('mitte', 2), wand = b.p('wand', true);
  // Auf der anderen Seite des Glases dreht sich alles andersherum, wie im Spiegel
  const sinn = wand ? 1 : -1, holz = matt(b, 'wood');
  ([[2.36, 1.62, 'black'], [1.86, 1.27, 'petrol'], [1.38, 0.94, 'black'], [0.92, 0.63, 'coral']] as const).forEach(([a, c, farbe], i) => {
    const flach = put(b.group, new THREE.Group(), 0, 0.004 + i * 0.003, z, -PI / 2, 0, sinn * i * 7 * GRAD);
    eigen(flach, new THREE.ShapeGeometry(new THREE.Shape(umriss(a, c))), matt(b, 'cream', 'carpet'));
    eigen(flach, new THREE.ShapeGeometry(new THREE.Shape(umriss(a - 0.07, c - 0.07))), matt(b, farbe, 'carpet'), 0, 0, 0.0015);
    eigen(put(b.group, new THREE.Group(), 0, h - 0.09 + i * 0.012, z, -PI / 2, 0, sinn * i * 7 * GRAD), ring(a - 0.1, c - 0.1, 0, 0.1, 0.09, 40), holz);
  });
  if (!wand) return;

  // Wandscheibe vor der eckigen Öffnung, davor das Gehäuse: dunkle Rinne für die Röhren zwischen zwei hellen Kanten
  const T = 0.05, { a, b: c, y } = SCHIRM, vorn = put(b.group, new THREE.Group(), 0, y, 0);
  eigen(b.group, lochwand(-w / 2, w / 2, h, SCHIRM, 0, T, 72), matt(b, 'petrol', undefined, 1.4));
  eigen(vorn, ring(a, c, -0.03, 0.035, T + 0.06, 72), matt(b, 'wood'));
  eigen(vorn, ring(a, c, 0.035, 0.23, T + 0.015, 72), matt(b, 'black'));
  eigen(vorn, ring(a, c, 0.23, 0.28, T + 0.06, 72), matt(b, 'coral'));
  const n = 34, male = roehren(vorn, a + 0.133, c + 0.133, T + 0.05, n, 0.03, true);
  let rest = 1, jetzt = 0;
  b.onUpdate((dt, t) => {
    const an = b.ctx.roomLightsOn(b.roomId) ? 1 : 0;
    jetzt += (an - jetzt) * Math.min(1, dt * 12);
    // Eine Röhre hat einen Wackelkontakt, eine ist tot
    male((i) => (i === 21 ? 0 : i >= n * rest ? 0 : jetzt * (i === 5 ? (Math.sin(t * 31) * Math.sin(t * 5.3) > -0.55 ? 1 : 0.15) : 1)));
  });
  b.api('setRest', ((v: number) => { rest = v; }) as never);
});

// ---------------------------------------------------------------- Der zweite Spiegel und die Reihe dahinter

/** Ein Spiegel der Reihe: Wand mit Loch, Gehäuse, Röhren, um `roll` gekippt. Ursprung am Boden, vorn ist +Z. */
function rahmen(b: PropBuild, g: THREE.Object3D, wand: THREE.Material, x0: number, x1: number, h: number, roll: number): (hell: (i: number) => number) => void {
  eigen(g, lochwand(x0, x1, h, KLEIN, roll, 0.06, 36), wand, 0, 0, -0.06);
  return gehaeuse(b, g, roll);
}
function gehaeuse(b: PropBuild, g: THREE.Object3D, roll = 0): (hell: (i: number) => number) => void {
  const { a, b: c, y } = KLEIN, vorn = put(g, new THREE.Group(), 0, y, 0, 0, 0, roll);
  eigen(vorn, ring(a, c, -0.02, 0.03, 0.06, 36), matt(b, 'cream'));
  eigen(vorn, ring(a, c, 0.03, 0.18, 0.02, 36), matt(b, 'black'));
  eigen(vorn, ring(a, c, 0.18, 0.215, 0.06, 36), matt(b, 'coral'));
  return roehren(vorn, a + 0.105, c + 0.105, 0.045, KLEIN.roehren, 0.026);
}

registerProp('spiegelreihe', (b) => {
  /**
   * Nordwand des Spiegelraums mit dem zweiten Spiegel, dahinter Raum um Raum nach REIHE. Dazu die gespiegelten Türen.
   * Ursprung: Raumecke. params: w, d. api: setWelle(v): Alle Spiegel, deren Nummer größer als 7 - v ist, sind aus.
   */
  const w = b.p('w', 5), petrol = matt(b, 'petrol', undefined, 1.4), decke = matt(b, 'black', undefined, 0.6), sockel = matt(b, 'wood', 'panel');
  const lichter: ((hell: (i: number) => number) => void)[] = [];
  REIHE.forEach((r, k) => {
    const g = put(b.group, new THREE.Group(), r.x, 0, r.z, 0, k ? ((r.rot - 3.25) * PI) / 180 : 0);
    lichter.push(k ? rahmen(b, g, petrol, -1.95, 1.95, ZELLE.h, k * KIPPEN) : rahmen(b, g, petrol, -r.x, w - r.x, ZELLE.h, 0));
    // Raum dahinter, nur von innen zu sehen
    const z = put(b.group, new THREE.Group(), r.stuhl.x, 0, r.stuhl.z, 0, (r.rot * PI) / 180), l = ZELLE.l + 0.2;
    // Übersteht nur nach hinten, hinter den nächsten Rahmen. Vorn stünde sonst eine Kante im Bild
    z.translateZ(-0.1);
    const flaeche = (fw: number, fh: number, m: THREE.Material, x: number, y: number, rx: number, ry: number): void => { const p = eigen(z, new THREE.PlaneGeometry(fw, fh), m, x, y, 0); p.rotation.set(rx, ry, 0); };
    flaeche(ZELLE.w, l, matt(b, 'brown', 'carpet'), 0, -0.002 - k * 0.001, -PI / 2, 0); flaeche(ZELLE.w, l, decke, 0, ZELLE.h, PI / 2, 0);
    for (const s of [-1, 1]) { flaeche(l, ZELLE.h, petrol, (s * ZELLE.w) / 2, ZELLE.h / 2, 0, -s * PI / 2); flaeche(l, 0.9, sockel, s * (ZELLE.w / 2 - 0.02), 0.45, 0, -s * PI / 2); }
    ['cream', 'petrol', 'cream', 'coral'].forEach((c, i) => { const q = [1.3, 1.23, 0.85, 0.78][i]; const f = eigen(z, new THREE.ShapeGeometry(new THREE.Shape(umriss(q, q * 0.7, 28))), matt(b, c, 'carpet'), 0, 0.006 + i * 0.002, 0.1); f.rotation.set(-PI / 2, 0, (k + (i > 1 ? 1.5 : 0)) * KIPPEN); });
  });
  put(b.group, rbox(w - 3, 0.9, 0.03, sockel, 0), (w + 3) / 2, 0.45, 0.01);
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
  const glas = picture(2 * KLEIN.a + 0.1, 2 * KLEIN.b + 0.1, (g, W, H) => {
    const r = rng('blind'), v = g.createLinearGradient(0, 0, W, H);
    v.addColorStop(0, '#6f7a72'); v.addColorStop(0.45, '#39443f'); v.addColorStop(1, '#1d2422');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    // Angelaufenes Silber: vom Rand her braun, dazu Flecken und Wischspuren
    for (let i = 0; i < 260; i++) { const a = r() * PI2, q = 0.75 + r() * 0.5, x = W / 2 + Math.cos(a) * W * 0.5 * q, y = H * 0.52 + Math.sin(a) * H * 0.5 * q, s = W * (0.02 + r() * 0.09), c = g.createRadialGradient(x, y, 0, x, y, s); c.addColorStop(0, `rgba(${r() > 0.4 ? '38,24,14' : '96,74,42'},${0.25 + r() * 0.4})`); c.addColorStop(1, 'rgba(38,24,14,0)'); g.fillStyle = c; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(190,205,190,${0.03 + r() * 0.05})`; g.lineWidth = W * (0.02 + r() * 0.05); g.beginPath(); const x = W * (0.25 + r() * 0.5), y = H * (0.25 + r() * 0.5); g.moveTo(x, y); g.quadraticCurveTo(x + W * 0.15, y - H * 0.08, x + W * 0.3 * (r() - 0.3), y + H * 0.05); g.stroke(); }
  }, 512);
  // Glas in der Form des Schirms, das Bild darauf ist rechteckig
  const form = new THREE.ShapeGeometry(new THREE.Shape(umriss(KLEIN.a + 0.05, KLEIN.b + 0.05, 36))), uv = form.attributes.uv, pos = form.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / (2 * KLEIN.a + 0.1), 0.5 + pos.getY(i) / (2 * KLEIN.b + 0.1));
  glas.geometry = form; glas.userData.ownGeometry = true;
  put(b.group, glas, 0, KLEIN.y, 0.012);
  const male = gehaeuse(b, b.group);
  let jetzt = 0;
  b.onUpdate((dt) => { jetzt += ((b.ctx.roomLightsOn(b.roomId) ? 1 : 0) - jetzt) * Math.min(1, dt * 12); male((i) => (i === 4 || i === 17 ? 0 : jetzt)); });
});

// ---------------------------------------------------------------- Drehsessel und Handspiegel

/** Drehsessel aus dem Abgleich: die Lehne ist ein kleiner Bildschirm. Sitzhöhe 0,46 m, vorn ist +Z. */
export function baueDrehsessel(b: PropBuild, g: THREE.Object3D, fein = true): void {
  const leder = matt(b, 'coral'), knopf = messing(b), stahl = b.m('metal');
  put(g, cyl(0.24, 0.27, 0.035, stahl, fein ? 28 : 16), 0, 0.018, 0); put(g, cyl(0.05, 0.09, 0.06, stahl, 18), 0, 0.06, 0); put(g, cyl(0.036, 0.036, 0.32, stahl, 14), 0, 0.22, 0);
  put(g, cyl(0.16, 0.05, 0.05, stahl, 18), 0, 0.365, 0);
  put(g, rbox(0.48, 0.1, 0.47, leder, -0.045), 0, 0.42, 0.01); put(g, rbox(0.49, 0.018, 0.48, knopf, 0), 0, 0.385, 0.01);
  put(g, rbox(0.07, 0.4, 0.02, stahl, 0), 0, 0.55, -0.26, 0.1);
  const lehne = put(g, new THREE.Group(), 0, 0.84, -0.27, -0.08);
  eigen(lehne, new THREE.ExtrudeGeometry(new THREE.Shape(umriss(0.31, 0.25, fein ? 40 : 24)), { depth: 0.05, bevelEnabled: false }), knopf, 0, 0, -0.037);
  const polster = new THREE.SphereGeometry(1, fein ? 32 : 20, fein ? 10 : 6), pp = polster.attributes.position;
  for (let i = 0; i < pp.count; i++) { const q = weite(Math.atan2(pp.getY(i), pp.getX(i))); pp.setXYZ(i, pp.getX(i) * q * 0.29, pp.getY(i) * q * 0.23, pp.getZ(i) * 0.045); }
  polster.computeVertexNormals();
  eigen(lehne, polster, leder, 0, 0, 0.012); eigen(lehne, polster.clone(), leder, 0, 0, -0.035);
  // Knöpfe im Polster
  if (fein) for (const x of [-0.13, 0, 0.13]) for (const y of [-0.08, 0.08]) put(lehne, ball(0.012, knopf, 7), x, y, -0.074);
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
   * Eine Wand voll kleiner Spiegel in Schirmform, für jeden Gast einer. Ab dem Kippen stehen Gesichter darin, sie kommen nur, wenn niemand hinsieht.
   * Ursprung am Boden auf der Wand, links außen. params: w (Breite), seite (Muster), verkehrt (Spiegelschrift)
   */
  const w = b.p('w', 3), seite = b.p('seite', 1), r = rng(`hs${seite}`), rand = messing(b), holz = matt(b, 'wood'), orte: { x: number; y: number; s: number; i: number }[] = [];
  const fein = !b.p('verkehrt', false); // hinter dem Glas reicht weniger
  let i = 0;
  for (let zeile = 0; zeile < 4; zeile++) for (let x = 0.16 + (zeile % 2) * 0.19; x < w - 0.1; x += 0.38) { if (r() < 0.12) continue; orte.push({ x, y: 1.2 + zeile * 0.36 + (r() - 0.5) * 0.05, s: 0.098 + r() * 0.042, i: i++ % (FELDER * ZEILEN) }); }
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], zv = 128 / 168;
  const ecke = (x: number, y: number, z: number, u: number, v: number): void => { pos.push(x, y, z); nor.push(0, 0, 1); uv.push(u, v); };
  for (const o of orte) {
    const u0 = (o.i % FELDER) / FELDER, v1 = 1 - Math.floor(o.i / FELDER) / ZEILEN, du = 1 / FELDER, dv = 1 / ZEILEN, n = 24;
    const vm = v1 - dv * zv * 0.5, um = u0 + du * 0.5;
    const randpunkt = (k: number): void => { const a = (k / n) * PI2 + 0.13, q = weite(a) * 0.93, x = Math.cos(a) * q, y = Math.sin(a) * q; ecke(o.x + x * o.s, o.y + y * o.s, 0.03, um + x * du * 0.48, vm + y * dv * zv * 0.48); };
    for (let k = 0; k < n; k++) { ecke(o.x, o.y, 0.03, um, vm); randpunkt(k); randpunkt(k + 1); }
    const hy = o.y - o.s - 0.045, bw = 0.05, bh = 0.016, va = v1 - dv * zv - 0.002, vb = v1 - dv + 0.002;
    ecke(o.x - bw, hy - bh, 0.012, u0, vb); ecke(o.x + bw, hy - bh, 0.012, u0 + du, vb); ecke(o.x + bw, hy + bh, 0.012, u0 + du, va);
    ecke(o.x - bw, hy - bh, 0.012, u0, vb); ecke(o.x + bw, hy + bh, 0.012, u0 + du, va); ecke(o.x - bw, hy + bh, 0.012, u0, va);
    const reif = new THREE.TorusGeometry(o.s + 0.006, 0.011, fein ? 4 : 3, fein ? 28 : 20), rp = reif.attributes.position;
    for (let k = 0; k < rp.count; k++) { const q = weite(Math.atan2(rp.getY(k), rp.getX(k))) * 0.93; rp.setXY(k, rp.getX(k) * q, rp.getY(k) * q); }
    eigen(b.group, reif, o.i % 5 === 2 ? holz : rand, o.x, o.y, 0.026);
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
