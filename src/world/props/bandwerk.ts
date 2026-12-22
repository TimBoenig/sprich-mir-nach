import * as THREE from 'three';
import { bake, ball, cyl, part, put, rbox } from '../build/shapes';
import { blende, gedreht, gestanzt, lack, maleZeiger, rahmen, ring, schrauben, skala, stahl } from './geraet';
import { registerProp, type PropBuild } from './registry';
import { rng, rod } from './rooms2';

/**
 * Das Archiv (docs/world.md, „Archiv“): Der ganze Raum ist eine Bandmaschine und Morgenroth ihr Tonkopf.
 * 416 offene Spulen in den Regalen und ein Schacht voller Spulen über seinem Sessel drehen sich gemeinsam. Was sie tun, sagt die Szene:
 *   lauf(Umdrehungen je Sekunde, Sekunden bis dahin), negativ rückwärts, 0 steht. glut(0..1) macht Lämpchen und Skalen hell.
 * Spricht der Spieler, laufen sie schneller (setLevel): Auch er wird gerade aufgewickelt.
 */
const PI = Math.PI, PI2 = PI * 2;

/** Regal: `spalten` mal `reihen` Plätze auf 1,5 m, Maße in Metern. */
export const FACH = { w: 1.5, h: 2.3, d: 0.34, spalten: 4, reihen: 7, r: 0.145, y0: 0.2, dy: 0.318, dx: 0.36 } as const;
/** Runder Schacht in der Decke des Archivs, Raumkoordinaten. */
export const SCHACHT = { x: 9.6, z: 8.7, r: 1.5, unten: 3.1, oben: 9.7, spuleY: 4.5, spuleR: 1.22 } as const;
/** So viele Andenken stehen im Regal. Der Platz danach ist frei. */
export const ANDENKEN = 416;
/** Stand des Bandlaufs, wenn keine Szene etwas anderes sagt. */
export const RUHE = { lauf: 0.07, glut: 0.35 } as const;

/** Mitte des Platzes k (0 bis 27) am Regal: entlang des Regals, Höhe, Seite. Reihen hängen abwechselnd vorn und hinten. */
export const platz = (k: number): { u: number; y: number; s: 1 | -1 } => {
  const c = k % FACH.spalten, r = Math.floor(k / FACH.spalten);
  return { u: (c - (FACH.spalten - 1) / 2) * FACH.dx, y: FACH.y0 + r * FACH.dy, s: r % 2 ? -1 : 1 };
};

/** Motor mit Schwungmasse: weiches Anlaufen und Auslaufen, der Pegel des Spielers treibt mit. */
class Motor {
  v: number = RUHE.lauf; winkel = 0; g: number = RUHE.glut; pegel = 0;
  private soll: number = RUHE.lauf; private rate = 0.1; private gSoll: number = RUHE.glut; private gRate = 0.5; private laut = 0;
  constructor(b: PropBuild) {
    b.api('lauf', ((v: number, sek = 1.5) => { this.soll = v; this.rate = Math.max(0.02, Math.abs(v - this.v)) / Math.max(0.05, sek); }) as never);
    b.api('glut', ((v: number, sek = 1) => { this.gSoll = v; this.gRate = Math.max(0.02, Math.abs(v - this.g)) / Math.max(0.05, sek); }) as never);
    b.api('setLevel', ((v: number) => { this.laut = Math.min(1, Math.max(0, v - 0.08) * 1.8); }) as never);
  }
  /** Zurück kommt, ob sich etwas bewegt hat. */
  schritt(dt: number): boolean {
    const zu = (x: number, y: number, d: number): number => (Math.abs(y - x) <= d ? y : x + Math.sign(y - x) * d);
    this.v = zu(this.v, this.soll, this.rate * dt); this.g = zu(this.g, this.gSoll, this.gRate * dt);
    this.pegel += (this.laut - this.pegel) * Math.min(1, dt * (this.laut > this.pegel ? 9 : 2.2));
    // Steht das Band, hört auch niemand zu
    const w = (this.v + (this.v ? Math.sign(this.v) * this.pegel * 0.55 : 0)) * PI2 * dt;
    this.winkel = (this.winkel + w) % PI2;
    return w !== 0;
  }
}

/** Flansch einer kleinen Spule: Kranz, drei Speichen, Nabe. Von Hand gebaut, denn davon hängen Hunderte und jedes Dreieck zählt so oft. */
function flansch(r: number, z: number, seg: number): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], P = (a: number, k: number): number => pos.push(Math.cos(a) * r * k, Math.sin(a) * r * k, z) / 3 - 1;
  const aussen = Array.from({ length: seg }, (_, i) => P((i / seg) * PI2, 1)), innen = aussen.map((_, i) => P((i / seg) * PI2, 0.84));
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; idx.push(aussen[i], aussen[j], innen[i], innen[i], aussen[j], innen[j]); }
  const nabe = Array.from({ length: 6 }, (_, i) => P((i / 6) * PI2, 0.36));
  for (let i = 1; i < 5; i++) idx.push(nabe[0], nabe[i], nabe[i + 1]);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI2 - PI / 6, v = [P(a - 0.3, 0.3), P(a - 0.22, 0.86), P(a + 0.22, 0.86), P(a + 0.3, 0.3)]; idx.push(v[0], v[1], v[2], v[0], v[2], v[3]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Flansch der großen Spulen: Kranz und schmale Speichen, dahinter der dunkle Wickel. Mit drei breiten Fenstern sähe das aus wie ein Warnzeichen. */
function rad(r: number, speichen: number, nabe: number, kranz = 0.9): THREE.Shape {
  const s = new THREE.Shape(); s.absarc(0, 0, r, 0, PI2, false);
  const halb = r * 0.035;
  for (let i = 0; i < speichen; i++) {
    const a = (i / speichen) * PI2, c = ((i + 1) / speichen) * PI2, ra = r * kranz, da = halb / ra, di = halb / nabe, p = new THREE.Path();
    p.absarc(0, 0, ra, a + da, c - da, false); p.absarc(0, 0, nabe, c - di, a + di, true); p.closePath(); s.holes.push(p);
  }
  return s;
}
/** Große Spule, Achse +Z: Kranz vorn und hinten, Wickel mit Rillen, Nabe mit Dreizack. */
function grosseSpule(b: PropBuild, parent: THREE.Object3D, r: number, wickel: number, tiefe: number): void {
  const metall = b.m({ color: 'clay', roughness: 0.6, metalness: 0.45, grime: 1.7, patternInObjectSpace: true, doubleSided: true } as never), band = b.m({ color: 'brown', roughness: 0.32, metalness: 0.15, grime: 1.2, patternInObjectSpace: true } as never), dunkel = blende(b), n = 5;
  for (const z of [0, tiefe]) put(parent, gestanzt(rad(r, n, r * 0.2), 0.012, metall, z ? 0.003 : 0, z ? 14 : 6), 0, 0, z);
  put(parent, cyl(wickel, wickel, tiefe - 0.006, band, 48), 0, 0, tiefe / 2 + 0.004, PI / 2);
  for (let i = 0; i < 7; i++) { const w = r * 0.24 + (wickel - r * 0.25) * ((i + 0.6) / 7) ** 0.8; put(parent, new THREE.Mesh(new THREE.RingGeometry(w - 0.0016, w + 0.0016, 36), dunkel), 0, 0, tiefe + 0.002); }
  for (let i = 0; i < n; i++) { const a = (i / n) * PI2; for (const u of [0.24, 0.93]) put(parent, cyl(r * 0.014, r * 0.014, 0.008, dunkel, 8), Math.cos(a) * r * u, Math.sin(a) * r * u, tiefe + 0.014, PI / 2); }
  gedreht(parent, [[r * 0.17, 0], [r * 0.17, 0.03], [r * 0.13, 0.045], [r * 0.06, 0.05], [r * 0.05, 0.075], [0, 0.08]], dunkel, 0, 0, tiefe + 0.01, 28);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI2 + 0.3; put(parent, rbox(r * 0.03, r * 0.09, 0.012, metall, 0), Math.cos(a) * r * 0.1, Math.sin(a) * r * 0.1, tiefe + 0.058, 0, 0, a - PI / 2); }
}

interface Haengt { x: number; y: number; z: number; ax: number; az: number; phase: number; dreh: number; ton: number }

registerProp('spulenregal', (b) => {
  /** Offenes Blechgestell, man sieht hindurch. Längs X, Spulen hängen auf beiden Seiten (gezeichnet von `bandwerk`). params: stirn (1 oder -1: Blech an diesem Ende), frei (leerer Platz mit Lämpchen, Text) */
  const blech = lack(b), eisen = blende(b), { w, h, d } = FACH;
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(b.group, rbox(0.035, h, 0.035, blech, 0), x * (w / 2 - 0.018), h / 2, z * (d / 2 - 0.018));
  for (const x of [-1, 1]) for (let y = 0.35; y < h; y += 0.64) put(b.group, rbox(0.012, 0.03, d - 0.04, eisen, 0), x * (w / 2 - 0.018), y, 0);
  for (const y of [0.03, h - 0.02]) put(b.group, rbox(w, 0.04, d, blech, 0), 0, y, 0);
  // Trägerschienen mit Dornen, darunter das Rohr, das alles antreibt
  for (let r = 0; r < FACH.reihen; r++) put(b.group, rbox(w - 0.03, 0.034, 0.012, eisen, 0), 0, FACH.y0 + r * FACH.dy, 0);
  put(b.group, cyl(0.022, 0.022, w + 0.2, stahl(b), 8), 0, h + 0.1, 0, 0, 0, PI / 2);
  for (const x of [-0.5, 0.5]) { put(b.group, cyl(0.075, 0.075, 0.03, eisen, 16), x, h + 0.1, 0, 0, 0, PI / 2); put(b.group, rbox(0.018, 0.12, 0.05, eisen, 0), x + 0.05, h + 0.04, 0); }
  const stirn = b.p('stirn', 0);
  if (stirn) { put(b.group, rbox(0.014, h, d + 0.02, blech, 0), stirn * (w / 2 + 0.01), h / 2, 0); schraubenAnStirn(b, stirn * (w / 2 + 0.018), h, d); }
  const frei = b.p<number | null>('frei', null);
  if (frei !== null) {
    const { u, y, s } = platz(frei);
    ring(b.group, FACH.r * 0.98, 0.006, b.glow('coral', 1.6), u, y, s * 0.05);
    put(b.group, cyl(0.02, 0.02, 0.05, stahl(b), 10), u, y, s * 0.03, PI / 2);
    put(b.group, b.sign(b.p('text', '0417'), { width: 0.17, aspect: 2.6, bg: '#e6dcb4', fg: '#2a1c14' }), u, y - 0.045, s * 0.075, 0, s > 0 ? 0 : PI);
  }
  b.collide(w, d, h);
});
function schraubenAnStirn(b: PropBuild, x: number, h: number, d: number): void {
  for (const y of [0.12, h / 2, h - 0.12]) for (const z of [-1, 1]) put(b.group, cyl(0.009, 0.009, 0.006, stahl(b), 8), x, y, z * (d / 2 - 0.03), 0, 0, PI / 2);
}

registerProp('bandwerk', (b) => {
  /**
   * Alle drehenden Spulen des Archivs und der Schacht über dem Sessel. Ursprung: Raumecke.
   * params: regale ([x, z][], Längsachse Z), frei ([Regal, Platz]: bleibt leer). api: lauf, glut, setLevel, halt(Winkel in Grad) stellt die große Spule für eine Einstellung
   */
  const rnd = rng(b.id), motor = new Motor(b), { x: SX, z: SZ, r: R, unten, oben, spuleY, spuleR } = SCHACHT;
  const alle: Haengt[] = [];
  const [fr, fk] = b.p<[number, number]>('frei', [-1, -1]);
  let n = 0;
  for (const [r, [x, z]] of b.p<[number, number][]>('regale', []).entries()) for (let k = 0; k < FACH.spalten * FACH.reihen && n < ANDENKEN; k++) {
    if (r === fr && k === fk) continue;
    n++;
    const { u, y, s } = platz(k);
    // Regal steht um 90 Grad gedreht: lokal X zeigt nach -Z, lokal Z nach +X
    alle.push({ x: x + s * 0.045, y, z: z - u, ax: s, az: 0, phase: rnd() * PI2, dreh: 0.8 + rnd() * 0.45, ton: 0.5 + rnd() * 0.5 });
  }
  // Schacht: Ring über Ring, alle mit dem Gesicht nach innen
  const JE = 16, zeilen = Math.floor((oben - 1.6 - unten - 0.55) / 0.36);
  for (let j = 0; j < zeilen; j++) for (let i = 0; i < JE; i++) {
    if (rnd() < 0.06) continue;
    const a = ((i + (j % 2) / 2) / JE) * PI2, c = Math.cos(a), s = Math.sin(a);
    alle.push({ x: SX + c * (R - 0.07), y: unten + 0.55 + j * 0.36, z: SZ + s * (R - 0.07), ax: -c, az: -s, phase: rnd() * PI2, dreh: 0.7 + rnd() * 0.6, ton: 0.4 + rnd() * 0.5 });
  }

  // ---- Spulen: ein Netz für die Flansche, eins für das Band
  const vorn = flansch(FACH.r, 0.016, 14), hinten = flansch(FACH.r, 0.016, 10).rotateY(PI);
  const flach = zusammen([vorn, hinten]), seite = new THREE.CylinderGeometry(FACH.r * 0.74, FACH.r * 0.74, 0.026, 10, 1, true), deckel = new THREE.CircleGeometry(FACH.r * 0.74, 12), rueck = deckel.clone().rotateY(PI).translate(0, 0, -0.013);
  seite.rotateX(PI / 2); deckel.translate(0, 0, 0.013);
  const wickel = zusammen([seite, deckel, rueck]);
  const feld = put(b.group, part('spulen')), blech = b.m({ color: 'clay', roughness: 0.55, metalness: 0.25, grime: 1.4 } as never), braun = b.m({ color: 'brown', roughness: 0.4, grime: 0.8 } as never);
  const metall = new THREE.InstancedMesh(flach, blech, alle.length), band = new THREE.InstancedMesh(wickel, braun, alle.length);
  band.castShadow = metall.receiveShadow = band.receiveShadow = true;
  feld.add(metall, band);
  feld.userData.dispose = () => { flach.dispose(); wickel.dispose(); metall.dispose(); band.dispose(); };
  const farbe = new THREE.Color(), mm = new THREE.Matrix4();
  alle.forEach((q, i) => {
    metall.setColorAt(i, farbe.setRGB(q.ton * 0.8, q.ton * 0.74, q.ton * 0.64));
    band.setMatrixAt(i, basis(mm, q, 0, 0.72 + (i * 37 % 11) / 11 * 0.38));
  });
  const stelle = (): void => {
    const a = metall.instanceMatrix.array as Float32Array;
    for (let i = 0; i < alle.length; i++) {
      const q = alle[i], w = q.phase + runden * q.dreh, c = Math.cos(w), s = Math.sin(w), o = i * 16;
      // Quer zur Achse: h = oben × Achse
      const hx = q.az, hz = -q.ax;
      a[o] = c * hx; a[o + 1] = s; a[o + 2] = c * hz; a[o + 3] = 0;
      a[o + 4] = -s * hx; a[o + 5] = c; a[o + 6] = -s * hz; a[o + 7] = 0;
      a[o + 8] = q.ax; a[o + 9] = 0; a[o + 10] = q.az; a[o + 11] = 0;
      a[o + 12] = q.x; a[o + 13] = q.y; a[o + 14] = q.z; a[o + 15] = 1;
    }
    metall.instanceMatrix.needsUpdate = true;
  };
  let runden = 0;
  stelle();
  metall.computeBoundingSphere(); band.computeBoundingSphere();

  // ---- Schacht: Betonröhre, Eisenringe, Kragen an der Decke
  const beton = b.m({ color: 'clay', pattern: 'schalung', patternColor: 'black', grime: 2, doubleSided: true } as never), eisen = b.m({ color: 'black', roughness: 0.55, metalness: 0.35, grime: 1.2 } as never), petrol = lack(b), innen = b.m({ color: 'black', roughness: 0.55, metalness: 0.35, grime: 1.2, doubleSided: true } as never);
  const rohr = put(b.group, new THREE.Mesh(new THREE.CylinderGeometry(R, R, oben - unten, 48, 1, true), beton), SX, (oben + unten) / 2, SZ);
  rohr.userData.ownGeometry = true; rohr.receiveShadow = true;
  put(b.group, cyl(R, R, 0.05, eisen, 40), SX, oben, SZ);
  const kragen = new THREE.LatheGeometry([[R - 0.03, 0.16], [R - 0.03, -0.14], [R + 0.1, -0.14], [R + 0.17, -0.07], [R + 0.17, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  const kr = put(b.group, new THREE.Mesh(kragen, b.m({ color: 'petrol', roughness: 0.6, grime: 1.4, doubleSided: true } as never)), SX, unten, SZ); kr.userData.ownGeometry = true; kr.castShadow = true;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * PI2; put(b.group, cyl(0.014, 0.014, 0.012, stahl(b), 6), SX + Math.cos(a) * (R + 0.05), unten - 0.145, SZ + Math.sin(a) * (R + 0.05)); }
  for (let j = 0; j <= zeilen; j++) { const m = put(b.group, new THREE.Mesh(new THREE.CylinderGeometry(R - 0.03, R - 0.03, 0.03, 36, 1, true), innen), SX, unten + 0.37 + j * 0.36, SZ); m.castShadow = false; }
  // Umlenkrollen am Rand: Hier kommt das Band aus den Regalen an
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * PI2, g = put(b.group, new THREE.Group(), SX + Math.cos(a) * (R - 0.06), unten - 0.1, SZ + Math.sin(a) * (R - 0.06), 0, -a, 0); put(g, cyl(0.03, 0.03, 0.16, stahl(b), 10), 0, 0, 0, PI / 2); for (const z of [-0.09, 0.09]) put(g, cyl(0.045, 0.045, 0.012, petrol, 14), 0, 0, z, PI / 2); }

  // ---- Die große Spule über ihm: Auf sie läuft sein Band. Ihre Speichen wandern als Schatten durch den Raum
  const gross = put(b.group, part('grosse_spule'), SX, spuleY, SZ);
  const reif = put(gross, new THREE.Group(), 0, 0, 0, PI / 2);
  grosseSpule(b, reif, spuleR, 0.42, 0.07);
  bake(gross);
  rod(b.group, [SX, spuleY, SZ], [SX, oben, SZ], 0.045, eisen, 10);
  for (const a of [0.4, 2.5, 4.6]) rod(b.group, [SX, spuleY + 0.55, SZ], [SX + Math.cos(a) * R, spuleY + 0.9, SZ + Math.sin(a) * R], 0.025, eisen, 6);

  // ---- Lämpchen im Schacht, laufen mit dem Pegel nach oben
  const LJ = Math.floor(zeilen / 2) + 3, LI = 11, lampen = put(b.group, part('lampen')), kugel = new THREE.SphereGeometry(0.02, 6, 4), leucht = new THREE.MeshBasicMaterial({ fog: false });
  const licht = put(lampen, new THREE.InstancedMesh(kugel, leucht, LJ * LI));
  for (let j = 0; j < LJ; j++) for (let i = 0; i < LI; i++) { const a = ((i + 0.25) / LI) * PI2; licht.setMatrixAt(j * LI + i, mm.makeTranslation(SX + Math.cos(a) * (R - 0.05), unten + 0.37 + j * 0.72, SZ + Math.sin(a) * (R - 0.05))); }
  lampen.userData.dispose = () => { kugel.dispose(); leucht.dispose(); licht.dispose(); };
  const glimmen = (t: number): void => {
    for (let j = 0; j < LJ; j++) for (let i = 0; i < LI; i++) {
      const lauf = 0.5 + 0.5 * Math.sin(t * 1.3 - j * 0.9 + (i * PI2) / LI), hoch = motor.pegel * LJ > j ? 0.7 : 0, e = Math.min(1, motor.g * (0.25 + 0.75 * lauf * lauf) + hoch + Math.max(0, motor.g - 0.8) * 3);
      licht.setColorAt(j * LI + i, farbe.setRGB(e, e * 0.52, e * 0.14));
    }
    licht.instanceColor!.needsUpdate = true;
  };
  glimmen(0);

  let takt = 0, halt: number | null = null;
  b.api('halt', ((grad: number | null) => { halt = grad === null ? null : (grad * PI) / 180; }) as never);
  b.onUpdate((dt, t) => {
    const vorher = motor.winkel, dreht = motor.schritt(dt);
    if (dreht) { let d = motor.winkel - vorher; if (d > PI) d -= PI2; if (d < -PI) d += PI2; runden += d; stelle(); if (halt === null) gross.rotation.y -= d * 0.45; }
    if (halt !== null) { let d = (halt - gross.rotation.y) % (PI2 / 3); if (d < 0) d += PI2 / 3; gross.rotation.y += Math.min(d, dt * 0.8); }
    if ((takt += dt) > 0.05) { takt = 0; glimmen(t); }
  });
});

/** Lage einer Spule mit Achse (ax, 0, az), Wickel mit eigenem Durchmesser. */
function basis(m: THREE.Matrix4, q: Haengt, w: number, dick: number): THREE.Matrix4 {
  const c = Math.cos(w) * dick, s = Math.sin(w) * dick, hx = q.az, hz = -q.ax;
  return m.set(c * hx, -s * hx, q.ax, q.x, s, c, 0, q.y, c * hz, -s * hz, q.az, q.z, 0, 0, 0, 1);
}
/** Kleine Netze ohne gemeinsamen Index zu einem verbinden (nur Lage und Normale). */
function zusammen(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const g of list) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), v = pos.length / 3;
    pos.push(...(p.array as Float32Array)); nor.push(...(n.array as Float32Array));
    for (let i = 0; i < g.index!.count; i++) idx.push(v + g.index!.getX(i));
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx);
  return g;
}

registerProp('grossmaschine', (b) => {
  /**
   * Bandmaschine über die ganze Wand, zwei mannshohe Spulen vor glühenden Scheiben. Ursprung am Boden in der Mitte auf der Wand, vorn ist +Z.
   * api: lauf, glut, setLevel (Zeiger). In der Mitte bleibt Platz für den Monitor.
   */
  const W = 5.2, H = 2.86, T = 0.16, X = 1.35, Y = 1.62, R = 1.0, motor = new Motor(b);
  const blech = lack(b), eisen = blende(b), st = stahl(b), holz = b.m({ color: 'wood', roughness: 0.5, grime: 1 } as never), braun = b.m({ color: 'brown', roughness: 0.35, grime: 0.3 } as never);
  put(b.group, rbox(W, H - 0.12, T, blech, 0), 0, H / 2 + 0.06, T / 2); put(b.group, rbox(W - 0.1, 0.12, T - 0.05, eisen, 0), 0, 0.06, T / 2);
  for (const s of [-1, 1]) put(b.group, rbox(0.08, H, T + 0.08, holz, 0), s * (W / 2 + 0.04), H / 2, (T + 0.08) / 2);
  for (const x of [-0.42, 0.42]) put(b.group, rbox(0.008, H - 0.14, 0.004, eisen, 0), x, H / 2 + 0.06, T);
  schrauben(b, b.group, W - 0.1, H - 0.26, T, 0.014, 0, H / 2 + 0.06); schrauben(b, b.group, 0.94, H - 0.26, T, 0.014, 0, H / 2 + 0.06);
  // Glut hinter den Spulen: warmer Kranz, zur Mitte dunkler
  const uGlut: THREE.IUniform = { value: 0.3 }, uTime: THREE.IUniform = { value: 0 };
  const glut = new THREE.ShaderMaterial({
    uniforms: { uGlut, uTime },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uGlut, uTime; varying vec2 vP; void main() { float r = length(vP) / ${R.toFixed(2)}, a = atan(vP.y, vP.x);
      float rand = smoothstep(0.2, 0.95, r) * (1.0 - smoothstep(1.03, 1.09, r)), birnen = 0.72 + 0.28 * cos(a * 14.0), zittern = 0.94 + 0.06 * sin(uTime * 31.0) * sin(uTime * 7.3);
      float e = uGlut * zittern * (0.16 + 0.84 * rand * birnen); gl_FragColor = vec4(vec3(1.0, 0.46, 0.11) * e + vec3(0.35, 0.25, 0.08) * e * e * rand, 1.0); }`,
  });
  const licht = put(b.group, part('glut'));
  licht.userData.dispose = () => glut.dispose();
  const spulen = [-1, 1].map((s, i) => {
    const scheibe = put(licht, new THREE.Mesh(new THREE.CircleGeometry(R * 1.09, 56), glut), s * X, Y, T + 0.004); scheibe.userData.ownGeometry = true;
    gedreht(b.group, [[R * 1.09, 0], [R * 1.09, 0.05], [R * 1.13, 0.06], [R * 1.16, 0.045], [R * 1.17, 0]], eisen, s * X, Y, T, 64);
    ring(b.group, R * 1.13, 0.008, st, s * X, Y, T + 0.062, 0, 0, 64);
    const g = put(b.group, part('spule'), s * X, Y, T + 0.05);
    grosseSpule(b, g, R, i ? 0.4 : 0.66, 0.05); bake(g);
    return g;
  });
  // Bandweg: von Spule zu Spule um zwei Rollen, dazwischen unten der Kopfträger
  const Z = T + 0.075, streifen = (x0: number, y0: number, x1: number, y1: number): void => { put(b.group, rbox(Math.hypot(x1 - x0, y1 - y0), 0.004, 0.03, braun, 0), (x0 + x1) / 2, (y0 + y1) / 2, Z, 0, 0, Math.atan2(y1 - y0, x1 - x0)); };
  for (const s of [-1, 1]) { gedreht(b.group, [[0.055, 0], [0.055, 0.012], [0.038, 0.02], [0.038, 0.07], [0.055, 0.078], [0.055, 0.09], [0, 0.095]], st, s * 0.36, 0.52, T, 24); streifen(s * X * 0.72, 0.84, s * 0.39, 0.5); }
  streifen(-0.36, 0.478, 0.36, 0.478);
  put(b.group, rbox(0.4, 0.17, 0.09, eisen, 0), 0, 0.5, T + 0.05); put(b.group, rbox(0.34, 0.012, 0.004, st, 0), 0, 0.555, T + 0.097);
  // Zeiger, so groß wie ein Buch
  const zeiger = [-0.2, 0.2].map((x) => {
    const g = put(b.group, skala(0.34, 0.25, (c, w, h) => maleZeiger(c, w, h, 'VU'), 0.55, 256), x, 2.2, T + 0.008);
    put(b.group, rahmen(0.39, 0.3, 0.335, 0.245, 0.024, eisen, 0.012), x, 2.2, T); void g;
    const n = put(b.group, part('zeiger'), x, 2.09, T + 0.014); put(n, rbox(0.005, 0.2, 0.002, eisen, 0), 0, 0.1, 0); return n;
  });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) put(b.group, rbox(0.16, 0.012, 0.005, eisen, 0), s * 2.45, 0.3 + i * 0.03, T);
  const an = b.glow('coral', 2.2);
  for (let i = 0; i < 4; i++) put(b.group, ball(0.016, i === 1 ? an : eisen, 10), -0.15 + i * 0.1, 1.97, T + 0.008);
  b.onUpdate((dt, t) => {
    motor.schritt(dt); uTime.value = t % 100;
    uGlut.value = 0.12 + motor.g * 1.1 + motor.pegel * 0.4;
    const v = (motor.v + (motor.v ? Math.sign(motor.v) * motor.pegel * 0.3 : 0)) * PI2 * dt;
    spulen[0].rotation.z -= v * 0.8; spulen[1].rotation.z -= v * 1.15;
    const lauf = Math.min(1, Math.abs(motor.v) * 2.2);
    zeiger.forEach((n, i) => { n.rotation.z = 0.84 - 1.6 * Math.min(1, lauf * (0.4 + 0.22 * Math.sin(t * (6 + i) + i) + 0.14 * Math.sin(t * 15.3 + i * 2)) + motor.pegel * 0.75); });
  });
  b.anchor('speaker', put(b.group, new THREE.Object3D(), 0, 1.6, 0.3));
  b.collide(W + 0.16, T + 0.08, H, { cz: (T + 0.08) / 2 });
});

const STRICH = [new THREE.PlaneGeometry(0.075, 0.006).rotateX(-PI / 2), new THREE.PlaneGeometry(0.17, 0.012).rotateX(-PI / 2)];
registerProp('bodenskala', (b) => {
  /** Eingelassene Teilung um den Sessel: ein Strich je Andenken. Der rote Zeiger steht auf dem freien Platz. params: r, zeiger (Grad, 0 = +X, zu +Z hin) */
  const r = b.p('r', 2.4), eisen = b.m({ color: 'black', roughness: 0.5, metalness: 0.3, grime: 1 } as never), mess = b.m({ color: 'sun', roughness: 0.55, metalness: 0.4, grime: 1.8 } as never), grund = b.m({ color: 'cloth', roughness: 0.55, grime: 1.4 } as never), rot = b.m({ color: 'coral', roughness: 0.6, grime: 1 } as never);
  const reif = (i: number, a: number, m: THREE.Material, y: number): void => { const g = put(b.group, new THREE.Mesh(new THREE.RingGeometry(i, a, 72), m), 0, y, 0, -PI / 2); g.userData.ownGeometry = g.userData.baked = true; };
  reif(r - 0.32, r, grund, 0.005); reif(r, r + 0.02, mess, 0.007); reif(r - 0.34, r - 0.32, mess, 0.007); reif(1.02, 1.05, eisen, 0.006); reif(1.12, 1.13, eisen, 0.006);
  const z0 = (b.p('zeiger', 180) * PI) / 180, N = 417;
  for (let i = 0; i < N; i++) {
    const a = z0 + (i / N) * PI2, lang = i % 10 === 0 ? 0.17 : 0.075, m = put(b.group, new THREE.Mesh(i % 10 ? STRICH[0] : STRICH[1], mess), Math.cos(a) * (r - 0.02 - lang / 2), 0.008, Math.sin(a) * (r - 0.02 - lang / 2), 0, -a, 0); m.castShadow = false;
  }
  for (let i = 1; i < 8; i++) { const a = z0 + (i / 8) * PI2; put(b.group, b.sign(String(Math.round((i / 8) * 416)).padStart(4, '0'), { width: 0.24, aspect: 2.8, bg: '#26211c', fg: '#d9b45a' }), Math.cos(a) * (r - 0.25), 0.011, Math.sin(a) * (r - 0.25), -PI / 2, 0, -a - PI / 2 + PI); }
  put(b.group, rbox(r - 0.85, 0.004, 0.035, rot, 0), Math.cos(z0) * (r + 0.55) / 2, 0.009, Math.sin(z0) * (r + 0.55) / 2, 0, -z0, 0);
});
