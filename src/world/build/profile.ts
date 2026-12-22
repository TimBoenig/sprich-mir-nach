import * as THREE from 'three';

/**
 * Leisten mit Querschnitt: Sockel, Türbekleidung, Fensterrahmen, Bilderrahmen. Ein Profil ist eine Linie aus [versatz, tiefe]:
 * `versatz` läuft quer zur Leiste (steigend), `tiefe` ist der Abstand von der Wand. Flache Kanten, wenige Dreiecke, Gehrung an den Ecken.
 */
export type Profil = readonly (readonly [versatz: number, tiefe: number])[];
type Ort = (laengs: number, versatz: number, tiefe: number) => [number, number, number];

/** Eine Leiste von `a` bis `b`. Die Gehrung schiebt die Enden je Meter Versatz um `ga` und `gb`. */
export function leiste(profil: Profil, a: number, b: number, ort: Ort, ga = 0, gb = 0): THREE.BufferGeometry {
  const n = profil.length - 1, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), uv = new Float32Array(n * 8), index: number[] = [];
  const o = new THREE.Vector3(...ort(0, 0, 0)), p = [0, 1, 2, 3].map(() => new THREE.Vector3()), v = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const [v0, t0] = profil[i], [v1, t1] = profil[i + 1];
    p[0].set(...ort(a + ga * v0, v0, t0)); p[1].set(...ort(b + gb * v0, v0, t0)); p[2].set(...ort(b + gb * v1, v1, t1)); p[3].set(...ort(a + ga * v1, v1, t1));
    v.set(...ort(0, t0 - t1, v1 - v0)).sub(o).normalize();
    p.forEach((q, k) => { q.toArray(pos, (i * 4 + k) * 3); v.toArray(nor, (i * 4 + k) * 3); uv[(i * 4 + k) * 2] = k === 1 || k === 2 ? 1 : 0; uv[(i * 4 + k) * 2 + 1] = k > 1 ? 1 : 0; });
    const vorn = e.subVectors(p[1], p[0]).cross(f.subVectors(p[3], p[0])).dot(v) > 0, q = i * 4;
    if (vorn) index.push(q, q + 1, q + 2, q, q + 2, q + 3); else index.push(q, q + 2, q + 1, q, q + 3, q + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Rahmen um eine Öffnung (u0 bis u1, y0 bis y1). Der Versatz läuft von der Öffnung nach außen. Ohne `unten` bleibt er unten offen (Tür). */
export function rahmenZug(profil: Profil, u0: number, u1: number, y0: number, y1: number, ort: (u: number, y: number, tiefe: number) => [number, number, number], unten = true): THREE.BufferGeometry[] {
  const fuss = unten ? -1 : 0, out = [
    leiste(profil, y0, y1, (l, v, t) => ort(u0 - v, l, t), fuss, 1),
    leiste(profil, y0, y1, (l, v, t) => ort(u1 + v, l, t), fuss, 1),
    leiste(profil, u0, u1, (l, v, t) => ort(l, y1 + v, t), -1, 1),
  ];
  if (unten) out.push(leiste(profil, u0, u1, (l, v, t) => ort(l, y0 - v, t), -1, 1));
  return out;
}

/** Bilderrahmen um die Lichte `w` mal `h`, Mitte im Ursprung, Rückseite bei z = 0. */
export function bilderrahmen(parent: THREE.Object3D, w: number, h: number, profil: Profil, mat: THREE.Material, x = 0, y = 0, z = 0): void {
  for (const g of rahmenZug(profil, -w / 2, w / 2, -h / 2, h / 2, (u, v, t) => [u, v, t])) {
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z); m.userData.ownGeometry = m.userData.baked = true; // bake() darf sie zusammenfassen
    parent.add(m);
  }
}

/** Querschnitte des Hauses. Alles aus derselben Tischlerei. */
export const PROFIL = {
  /** Bekleidung um Türen, Durchgänge und Fenster: innen ein Wulst, Kehle, außen eine Kante. 7 cm breit wie immer. */
  bekleidung: [[-0.012, -0.004], [-0.012, 0.024], [-0.002, 0.034], [0.012, 0.034], [0.02, 0.019], [0.05, 0.019], [0.056, 0.027], [0.066, 0.027], [0.07, 0.02], [0.07, -0.004]],
  /** Fußleiste 10 cm hoch: Kehle und schräger Abschluss, darunter eine Schattenfuge. */
  sockel: [[0, 0.014], [0.012, 0.014], [0.012, 0.027], [0.066, 0.027], [0.074, 0.02], [0.09, 0.018], [0.1, 0.008], [0.1, 0]],
  /** Abschluss der Holzverkleidung, unten Hohlkehle, oben eine kleine Ablage. */
  brust: [[-0.022, 0.01], [-0.012, 0.018], [0.004, 0.021], [0.012, 0.033], [0.038, 0.036], [0.046, 0.026], [0.05, 0]],
  /** Zwischen Wand und Decke, gemessen von der Decke nach unten. Höchstens 4 cm tief: Der verlängerte Gang schneidet an der Nordwand alles bis dahin weg (docs/haus.md). */
  decke: [[0, 0.038], [0.014, 0.038], [0.018, 0.03], [0.034, 0.022], [0.052, 0.018], [0.058, 0.018], [0.064, 0.01], [0.075, 0.009], [0.075, 0]],
} satisfies Record<string, Profil>;

/** Rahmen mit runden Ecken: das Profil läuft um ein Rechteck mit Eckradius `r`. Spart gegenüber einer ausgestanzten Form drei Viertel der Dreiecke. */
export function rundrahmen(parent: THREE.Object3D, w: number, h: number, r: number, profil: Profil, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 4): void {
  const weg: [number, number, number, number][] = []; // Punkt auf der Innenkante, Richtung nach außen
  for (let e = 0; e < 4; e++) for (let i = 0; i <= seg; i++) {
    const a = ((e + i / seg) * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), mx = (e === 0 || e === 3 ? 1 : -1) * (w / 2 - r), my = (e < 2 ? 1 : -1) * (h / 2 - r);
    weg.push([mx + c * r, my + s * r, c, s]);
  }
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], index: number[] = [], n = weg.length;
  for (let k = 0; k + 1 < profil.length; k++) {
    const [v0, t0] = profil[k], [v1, t1] = profil[k + 1], l = Math.hypot(v1 - v0, t1 - t0) || 1, na = (t0 - t1) / l, nt = (v1 - v0) / l, q = pos.length / 3;
    for (const [px, py, c, s] of weg) for (const [v, t] of [[v0, t0], [v1, t1]]) { pos.push(px + c * v, py + s * v, t); nor.push(c * na, s * na, nt); uv.push(0, 0); }
    for (let i = 0; i < n; i++) { const a = q + i * 2, b = q + ((i + 1) % n) * 2; index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z); m.userData.ownGeometry = m.userData.baked = true;
  parent.add(m);
}
/** Flacher Steg mit Fasen: `b` breit, `t` hoch, beginnt `ab` über der Fläche. */
export const steg = (b: number, t: number, ab = 0, f = 0.002): Profil => [[0, ab], [0, t - f], [f, t], [b - f, t], [b, t - f], [b, ab]];
