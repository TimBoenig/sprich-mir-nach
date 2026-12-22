import * as THREE from 'three';
import { ART, Mesher, profil, UNIT } from './mesher';
import type { AutoArt, AutoSpec } from './plan';

/** Parkende Autos: Seitenriss aufgezogen und nach oben verjüngt, Radläufe, Chrom, Scheiben, Kennzeichen. Keine echten Marken. Front zeigt nach +Z. */

type P = [number, number];
interface Bau { rumpf: P[]; kabine: P[]; scheiben: P[][]; w: number; dach: number; rad: number; achsen: [number, number]; /** Höhe der Gürtellinie. */ guertel: number; bogen: boolean }
const BAU: Record<Exclude<AutoArt, 'bus'>, Bau> = {
  limousine: {
    w: 1.7, dach: 0.76, rad: 0.32, achsen: [1.34, -1.3], guertel: 0.9, bogen: false,
    rumpf: [[2.16, 0.3], [2.22, 0.5], [2.18, 0.74], [2.05, 0.8], [0.9, 0.9], [-1.32, 0.92], [-2.12, 0.86], [-2.2, 0.62], [-2.14, 0.3]],
    kabine: [[0.98, 0.88], [0.28, 1.36], [0.12, 1.4], [-0.72, 1.4], [-0.88, 1.36], [-1.45, 0.9]],
    scheiben: [[[0.78, 0.93], [0.24, 1.32], [-0.24, 1.33], [-0.24, 0.93]], [[-0.33, 0.93], [-0.33, 1.33], [-0.84, 1.31], [-1.2, 0.93]]],
  },
  kombi: {
    w: 1.72, dach: 0.78, rad: 0.32, achsen: [1.36, -1.34], guertel: 0.92, bogen: false,
    rumpf: [[2.18, 0.3], [2.24, 0.5], [2.18, 0.76], [2.05, 0.82], [0.92, 0.92], [-2.18, 0.95], [-2.26, 0.6], [-2.2, 0.3]],
    kabine: [[1.0, 0.9], [0.32, 1.38], [0.15, 1.43], [-1.8, 1.41], [-1.95, 1.36], [-2.2, 0.92]],
    scheiben: [[[0.8, 0.96], [0.28, 1.34], [-0.2, 1.35], [-0.2, 0.96]], [[-0.29, 0.96], [-0.29, 1.35], [-1.0, 1.35], [-1.0, 0.96]], [[-1.09, 0.96], [-1.09, 1.35], [-1.82, 1.32], [-2.02, 0.96]]],
  },
  kugel: {
    w: 1.34, dach: 0.78, rad: 0.33, achsen: [1.2, -1.2], guertel: 0.92, bogen: true,
    rumpf: [[1.86, 0.36], [1.8, 0.55], [1.62, 0.76], [1.25, 0.9], [0.75, 0.97], [-1.0, 1.02], [-1.5, 0.86], [-1.85, 0.6], [-1.92, 0.36]],
    kabine: [[0.82, 0.92], [0.42, 1.36], [0.18, 1.46], [-0.3, 1.49], [-0.78, 1.4], [-1.15, 1.18], [-1.45, 0.88]],
    scheiben: [[[0.66, 0.98], [0.36, 1.33], [-0.18, 1.4], [-0.18, 0.98]], [[-0.27, 0.98], [-0.27, 1.4], [-0.72, 1.32], [-0.98, 0.98]]],
  },
};

function form(pts: P[], rund: boolean): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(...pts[0]);
  if (rund) s.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); else for (const p of pts.slice(1)) s.lineTo(...p);
  s.closePath();
  return s;
}
/** Rumpf mit ausgeschnittenen Radläufen an der Unterkante. */
function rumpfForm(b: Bau): THREE.Shape {
  const y0 = b.rumpf[0][1], r = b.rad + 0.075, s = new THREE.Shape(), a = Math.asin(Math.max(-1, Math.min(1, (y0 - b.rad) / r)));
  s.moveTo(...b.rumpf[0]);
  if (b.bogen) s.splineThru(b.rumpf.slice(1).map((p) => new THREE.Vector2(...p))); else for (const p of b.rumpf.slice(1)) s.lineTo(...p);
  for (const x of [...b.achsen].sort((p, q) => p - q)) s.absarc(x, b.rad, r, Math.PI - a, a, true);
  s.closePath();
  return s;
}

/** Radkappe und Reifen, Achse entlang X. */
function rad(m: Mesher, x: number, z: number, r: number, aussen: number, breite = 0.19): void {
  m.add(UNIT.cyl20, '#191716', { x, y: r, z, sx: r * 2, sy: breite, sz: r * 2, rz: Math.PI / 2 });
  const f = x + aussen * (breite / 2 + 0.004);
  m.mit(ART.chrom, () => {
    m.add(UNIT.cyl20, '#a9a69c', { x: f, y: r, z, sx: r * 1.28, sy: 0.02, sz: r * 1.28, rz: Math.PI / 2 });
    m.add(UNIT.dome, '#c9c6bc', { x: f + aussen * 0.008, y: r, z, sx: r * 0.8, sy: r * 0.42, sz: r * 0.8, rz: -aussen * Math.PI / 2, weich: true });
  });
}

/** Schräge Scheibe quer über das Auto zwischen zwei Punkten des Seitenrisses. */
function querscheibe(m: Mesher, a: P, b: P, wa: number, wb: number, vorn: number): void {
  const n = new THREE.Vector2(b[1] - a[1], a[0] - b[0]).normalize().multiplyScalar(0.022 * vorn * Math.sign(b[1] - a[1] || 1));
  const p = (t: number): P => [a[0] + (b[0] - a[0]) * t + n.x, a[1] + (b[1] - a[1]) * t + Math.abs(n.y)];
  const [z0, y0] = p(0.12), [z1, y1] = p(0.9), g = new THREE.BufferGeometry();
  const v = [[-wa, y0, z0], [wa, y0, z0], [wb, y1, z1], [-wb, y1, z1]], q = vorn > 0 ? [0, 1, 2, 0, 2, 3] : [1, 0, 3, 1, 3, 2];
  g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap((i) => v[i]), 3));
  m.mit(ART.glas, () => m.add(g, '#28343a'));
  g.dispose();
}

function pkw(m: Mesher, art: Exclude<AutoArt, 'bus'>, farbe: string): void {
  const b = BAU[art], hw = b.w / 2, gw = b.kabine;
  // Oberhalb der Gürtellinie neigen sich die Seiten nach innen, darunter sind sie leicht bauchig
  const schmal = (y: number): number => (y > b.guertel ? 1 - (1 - b.dach) * ((y - b.guertel) / 0.5) : 1 - 0.09 * ((y - 0.62) / 0.35) ** 2);
  const zieh = (v: THREE.Vector3): void => { v.x *= schmal(v.y) * (1 - 0.055 * (Math.abs(v.z) / 2.1) ** 3); };
  m.mit(ART.lack, () => {
    m.add(profil(rumpfForm(b), b.w, 0.06, zieh), farbe, { weich: true });
    m.add(profil(form(gw, b.bogen), b.w - 0.09, 0.05, zieh), farbe, { weich: true });
    if (b.bogen) for (const s of [-1, 1]) for (const z of b.achsen) {
      // Freistehende Kotflügel
      m.add(UNIT.ball, farbe, { x: s * 0.68, y: 0.5, z: z + (z > 0 ? 0.06 : -0.02), sx: 0.36, sy: 0.64, sz: 1.12, rx: z > 0 ? 0.1 : -0.12, weich: true });
      if (z < 0) m.box(farbe, s * 0.74, 0.3, 0, 0.22, 0.05, 1.5);
    }
  });
  // Seitenscheiben: gleiche Verzerrung, eine Spur breiter als die Kabine. Chromleiste darunter
  m.mit(ART.glas, () => { for (const sch of b.scheiben) m.add(profil(form(sch, false), b.w - 0.076, 0.006, (v) => { v.x *= schmal(v.y) * (1 - 0.055 * (Math.abs(v.z) / 2.1) ** 3) + 0.001; }, 0.6, 2), '#28343a', { weich: true }); });
  const n = gw.length, innen = (y: number): number => (hw - 0.05) * schmal(y) - 0.09;
  const vo = b.bogen ? gw[1] : gw[1], hi = gw[n - 2];
  querscheibe(m, gw[0], vo, innen(gw[0][1]), innen(vo[1]), 1);
  querscheibe(m, gw[n - 1], hi, innen(gw[n - 1][1]) - 0.04, innen(hi[1]) - 0.04, -1);
  const vz = Math.max(...b.rumpf.map((p) => p[0])), hz = Math.min(...b.rumpf.map((p) => p[0]));
  m.mit(ART.chrom, () => {
    for (const [z, s] of [[vz + 0.1, 1], [hz - 0.1, -1]] as const) {
      m.box('#b9b6ac', 0, 0.4, z, b.w * 0.98, 0.11, 0.07);
      for (const x of [-1, 1]) { m.box('#b9b6ac', x * hw * 0.93, 0.4, z - s * 0.12, 0.06, 0.11, 0.28); m.box('#8d8a82', x * hw * 0.45, 0.36, z + s * 0.02, 0.07, 0.19, 0.08); }
    }
    for (const s of [-1, 1]) {
      if (!b.bogen) m.box('#b9b6ac', s * (hw * 0.985), b.guertel - 0.2, 0, 0.012, 0.022, 3.7);
      m.box('#c9c6bc', s * (hw * 0.975), b.guertel - 0.13, -0.12, 0.03, 0.026, 0.13);
      m.add(UNIT.ball, '#b9b6ac', { x: s * (hw + 0.06), y: b.guertel + 0.09, z: 0.72, sx: 0.09, sy: 0.12, sz: 0.06, weich: true });
    }
  });
  // Gesicht: Grill, Scheinwerfer, Rückleuchten
  const lx = b.bogen ? 0.62 : hw * 0.74, ly = b.bogen ? 0.66 : 0.63, lz = b.bogen ? 1.72 : vz - 0.02;
  if (!b.bogen) { m.box('#151413', 0, 0.54, vz - 0.015, b.w * 0.62, 0.17, 0.05); m.mit(ART.chrom, () => { for (let i = 0; i < 4; i++) m.box('#a9a69c', 0, 0.555 + i * 0.042, vz + 0.012, b.w * 0.6, 0.012, 0.01); }); }
  for (const s of [-1, 1]) {
    m.mit(ART.chrom, () => m.add(UNIT.cyl20, '#c9c6bc', { x: s * lx, y: ly, z: lz, sx: 0.215, sy: 0.08, sz: 0.215, rx: Math.PI / 2 + (b.bogen ? -0.25 : 0) }));
    m.mit(ART.glas, () => m.add(UNIT.dome, '#d8d3c0', { x: s * lx, y: ly, z: lz + 0.038, sx: 0.18, sy: 0.07, sz: 0.18, rx: Math.PI / 2 + (b.bogen ? -0.25 : 0), weich: true }));
    m.mit(ART.lack, () => { m.box('#8e1f16', s * hw * 0.78, b.bogen ? 0.6 : 0.62, hz + (b.bogen ? 0.1 : 0.0), 0.24, 0.13, 0.05); m.box('#c96f2a', s * hw * 0.93, b.bogen ? 0.6 : 0.62, hz + (b.bogen ? 0.12 : 0.012), 0.08, 0.13, 0.05); });
    for (const z of b.achsen) rad(m, s * (hw - 0.13), z, b.rad, s);
  }
  // Unterboden, sonst sieht man unter dem Auto durch das Blech
  m.box('#121110', 0, 0.2, 0, b.w - 0.32, 0.2, 3.5);
}

/** Der Bus vom Studio: zweifarbig, umlaufendes Fensterband, auf dem Dach zwei Trichterlautsprecher. */
function bus(m: Mesher, farbe: string): void {
  const w = 1.76, hw = w / 2, creme = '#D8CBA6', guertel = 1.12;
  const zieh = (v: THREE.Vector3): void => { v.x *= v.y > guertel ? 1 - 0.16 * ((v.y - guertel) / 0.85) ** 1.4 : 1 - 0.05 * ((v.y - 0.8) / 0.5) ** 2; if (v.z > 1.7) v.x *= 1 - 0.5 * (v.z - 1.7) ** 2; };
  const unten: Bau = { rumpf: [[2.12, 0.3], [2.2, 0.6], [2.18, 1.0], [2.14, guertel], [-2.12, guertel], [-2.16, 0.7], [-2.1, 0.3]], kabine: [], scheiben: [], w, dach: 1, rad: 0.33, achsen: [1.28, -1.28], guertel, bogen: false };
  m.mit(ART.lack, () => {
    m.add(profil(rumpfForm(unten), w, 0.07, zieh), farbe, { weich: true });
    m.add(profil(form([[2.13, guertel - 0.04], [1.98, 1.72], [1.82, 1.9], [1.5, 1.97], [-1.85, 1.97], [-2.06, 1.88], [-2.13, guertel - 0.04]], false), w, 0.07, zieh), creme, { weich: true });
  });
  m.mit(ART.chrom, () => { m.box('#c9c6bc', 0, guertel - 0.05, 0, w * 1.005, 0.03, 4.24); for (const [z, s] of [[2.3, 1], [-2.27, -1]] as const) { m.box('#c9c3b0', 0, 0.36, z, w * 0.98, 0.17, 0.08); m.box('#c9c3b0', 0, 0.36, z - s * 0.12, w * 1.02, 0.17, 0.2); } });
  m.mit(ART.glas, () => {
    for (const [a, b] of [[1.02, 1.78], [0.12, 0.92], [-0.82, 0.02], [-1.8, -0.92]]) m.add(profil(form([[b, 1.22], [b - (b > 1.7 ? 0.1 : 0), 1.68], [a, 1.68], [a, 1.22]], false), w + 0.012, 0.006, zieh, 0.6, 2), '#28343a', { weich: true });
  });
  for (const s of [-1, 1]) querscheibe(m, [2.2, 1.12], [2.045, 1.74], 0.7, 0.62, s === 1 ? 1 : 1);
  m.box(creme, 0, 1.18, 2.2, 0.06, 0.52, 0.03);
  querscheibe(m, [-2.2, 1.1], [-2.13, 1.76], 0.62, 0.55, -1);
  // Sonne im Gesicht: das Zeichen des Studios
  m.mit(ART.chrom, () => { m.add(UNIT.cyl20, '#E2B04A', { y: 0.82, z: 2.265, sx: 0.36, sy: 0.02, sz: 0.36, rx: Math.PI / 2 }); });
  m.box(farbe, 0, 0.62, 2.27, 0.4, 0.17, 0.03);
  for (let i = 0; i < 5; i++) { const a = ((i + 1) / 6) * Math.PI; m.box('#E2B04A', Math.cos(a) * 0.26, 0.82 + Math.sin(a) * 0.26 - 0.02, 2.262, 0.03, 0.05, 0.01); }
  for (const s of [-1, 1]) {
    m.mit(ART.chrom, () => m.add(UNIT.cyl20, '#c9c6bc', { x: s * 0.6, y: 0.74, z: 2.25, sx: 0.24, sy: 0.07, sz: 0.24, rx: Math.PI / 2 }));
    m.mit(ART.glas, () => m.add(UNIT.dome, '#d8d3c0', { x: s * 0.6, y: 0.74, z: 2.284, sx: 0.2, sy: 0.07, sz: 0.2, rx: Math.PI / 2, weich: true }));
    m.box('#8e1f16', s * 0.72, 0.78, -2.24, 0.14, 0.24, 0.04);
    m.stab('#2a2826', [s * 0.86, 1.2, 1.9], [s * 1.0, 1.36, 1.95], 0.012); m.mit(ART.chrom, () => m.add(UNIT.ball, '#8d8a82', { x: s * 1.02, y: 1.42, z: 1.95, sx: 0.12, sy: 0.18, sz: 0.05, weich: true }));
    for (const z of unten.achsen) rad(m, s * (hw - 0.13), z, 0.33, s);
    // Dachträger
    m.stab('#8d8a82', [s * 0.55, 2.1, 1.3], [s * 0.55, 2.1, -1.5], 0.018);
    for (const z of [1.1, -0.2, -1.4]) m.stab('#8d8a82', [s * 0.55, 1.95, z], [s * 0.55, 2.1, z], 0.014);
  }
  m.box('#121110', 0, 0.2, 0, w - 0.34, 0.2, 3.6);
  // Trichterlautsprecher, einer nach vorn, einer nach hinten
  for (const s of [-1, 1]) {
    const z = s * 0.55;
    m.stab('#77746c', [-0.55, 2.1, z], [0.55, 2.1, z], 0.018);
    m.box('#5a5650', 0, 2.1, z, 0.1, 0.12, 0.1);
    m.add(UNIT.cone, '#8f8a7c', { x: 0, y: 2.36, z: z + s * 0.32, sx: 0.52, sy: 0.62, sz: 0.52, rx: -s * Math.PI / 2, weich: true });
    m.add(UNIT.cyl20, '#3a3632', { x: 0, y: 2.36, z: z + s * 0.625, sx: 0.5, sy: 0.012, sz: 0.5, rx: Math.PI / 2 });
    m.add(UNIT.cyl10, '#5a5650', { x: 0, y: 2.36, z: z - s * 0.02, sx: 0.17, sy: 0.2, sz: 0.17, rx: Math.PI / 2, weich: true });
  }
}

export function buildAuto(m: Mesher, a: AutoSpec): void {
  m.at(a.x, a.z, a.rot, () => (a.art === 'bus' ? bus(m, a.farbe) : pkw(m, a.art, a.farbe)));
}
