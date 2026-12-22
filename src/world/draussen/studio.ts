import { ART, Mesher, UNIT, fromTris } from './mesher';
import { STUDIO, WALLS, aussenkanten } from './plan';
import { antenne, type Glow } from './haeuser';
import type { Tafeln } from './tafeln';

/** Das Studio von außen: Baukörper hinter dem Vorderhaus, bekieste Flachdächer mit Attika, Lichtkuppeln, Lüftung, Sirene und Sendemast. */

const BLENDE = '#5a3a24', CREME = WALLS.cream;

export function buildStudio(m: Mesher, glass: Mesher, glows: Glow[], t: Tafeln): void {
  // Wände: Rauputz auf einem Sockel, oben die braune Blende
  for (const k of aussenkanten()) {
    const l = Math.hypot(k.x1 - k.x0, k.z1 - k.z0), cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2, ry = Math.atan2(k.nx, k.nz) * 180 / Math.PI, von = k.von ? k.von - 0.1 : 0;
    m.at(cx, cz, ry, () => {
      m.mit(ART.putz, () => m.panel(CREME, 0, (von + k.h) / 2, 0, l, k.h - von));
      m.mit(ART.holz, () => m.box(BLENDE, 0, Math.max(von + 0.1, k.h - 0.42), 0.04, l + 0.08, 0.42 + 0.06, 0.08));
      m.mit(ART.chrom, () => m.box('#77746c', 0, k.h + 0.06, 0, l + 0.16, 0.035, 0.24));
      if (!von) m.mit(ART.beton, () => m.box('#6b6358', 0, 0, 0.02, l, 0.32, 0.05));
    });
  }
  // Attika am Vorderhaus (dort stehen echte Wände, vorn sitzt die Dachkante)
  const V = STUDIO[0];
  for (const [x, z0, z1] of [[V.x0, 3.5, V.z1], [V.x1, V.z0, V.z1]] as const) { m.mit(ART.holz, () => m.box(BLENDE, x, 2.74, (z0 + z1) / 2, 0.14, 0.52, z1 - z0 + 0.1)); m.mit(ART.chrom, () => m.box('#77746c', x, 3.26, (z0 + z1) / 2, 0.24, 0.035, z1 - z0 + 0.2)); }
  // Dächer
  m.mit(ART.kies, () => { for (const b of STUDIO) m.add(UNIT.quad, '#8a8475', { x: (b.x0 + b.x1) / 2, y: b.h - 0.02, z: (b.z0 + b.z1) / 2, sx: b.x1 - b.x0, sy: b.z1 - b.z0, rx: -Math.PI / 2 }); });

  const kuppel = (x: number, y: number, z: number, s = 1): void => { m.box('#9a968a', x, y, z, 1.05 * s, 0.2, 1.05 * s); m.mit(ART.glas, () => m.add(UNIT.dome, '#a9b8b4', { x, y: y + 0.2, z, sx: 1.0 * s, sy: 0.55 * s, sz: 1.0 * s, weich: true })); };
  const luefter = (x: number, y: number, z: number): void => { m.mit(ART.chrom, () => { m.add(UNIT.cyl10, '#8d8a82', { x, y: y + 0.3, z, sx: 0.3, sy: 0.6, sz: 0.3, weich: true }); m.add(UNIT.cone, '#77746c', { x, y: y + 0.76, z, sx: 0.6, sy: 0.24, sz: 0.6, weich: true }); }); };
  const kanal = (a: [number, number, number], b: [number, number, number], d: number): void => { m.mit(ART.chrom, () => m.stab('#8d8a82', a, b, d, UNIT.cyl10)); const n = Math.floor(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.1); for (let i = 1; i < n; i++) { const u = i / n; m.add(UNIT.cyl10, '#6b6860', { x: a[0] + (b[0] - a[0]) * u, y: a[1], z: a[2] + (b[2] - a[2]) * u, sx: d * 2.2, sy: 0.06, sz: d * 2.2, ry: Math.atan2(b[0] - a[0], b[2] - a[2]), rx: Math.PI / 2 }); m.box('#5a564e', a[0] + (b[0] - a[0]) * u, a[1] - 0.42, a[2] + (b[2] - a[2]) * u, 0.08, 0.42, 0.08); } };
  kuppel(2.2, 3.18, 2.2); kuppel(5.2, 3.18, 2.2); kuppel(11.6, 3.18, 3.4);
  for (const z of [-3, -7.5, -12, -16.5]) kuppel(4.3, 3.18, z, 0.9);
  kuppel(8.2, 3.58, -6.4, 1.2); kuppel(11, 3.58, -8.6, 1.2);
  for (const [x, y, z] of [[0.8, 3.18, -2.4], [7, 3.38, -12.6], [13.6, 3.38, -16.8], [-1.4, 3.18, -11.4], [2, 3.18, -25.8], [8, 3.18, -1.6]] as const) luefter(x, y, z);
  m.mit(ART.rippen, () => { m.box('#a39f92', 10.6, 3.36, -14.2, 2.2, 1.1, 1.5); m.box('#a39f92', -0.4, 3.16, -6.6, 1.3, 0.8, 1.1); });
  m.mit(ART.chrom, () => m.add(UNIT.cyl20, '#5a564e', { x: 10.6, y: 4.5, z: -14.2, sx: 1.1, sy: 0.1, sz: 1.1 }));
  kanal([9.4, 3.85, -14.2], [6.5, 3.85, -14.2], 0.24); kanal([-0.4, 3.7, -7.2], [-0.4, 3.7, -17], 0.22);
  antenne(m, 12.4, 3.2, 0.6, 2.4); antenne(m, -6, 5.4, -7.8, 2.2);
  // Leiter von Dach zu Dach
  for (const s of [-1, 1]) m.stab('#77746c', [-2.44, 3.1, -3 + s * 0.2], [-2.44, 6.0, -3 + s * 0.2], 0.02); for (let y = 3.3; y < 5.9; y += 0.3) m.stab('#77746c', [-2.44, y, -3.2], [-2.44, y, -2.8], 0.014);

  // Sirene auf dem Saaldach: acht Trichter im Kreis. Von hier kam früher der Probealarm
  m.at(-8.6, -4.8, 20, () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.stab('#6b6860', [a * 0.75, 5.36, b * 0.75], [a * 0.16, 8.1, b * 0.16], 0.04);
    m.box('#6b6860', 0, 6.6, 0, 0.9, 0.05, 0.9); m.add(UNIT.cyl10, '#7a3a26', { y: 8.42, sx: 0.34, sy: 0.7, sz: 0.34, weich: true });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; m.add(UNIT.cone, '#8f8a7c', { x: Math.sin(a) * 0.52, y: 8.4, z: Math.cos(a) * 0.52, sx: 0.44, sy: 0.72, sz: 0.44, ry: a, rx: -Math.PI / 2, weich: true }); m.add(UNIT.disc, '#1f1c1a', { x: Math.sin(a) * 0.885, y: 8.4, z: Math.cos(a) * 0.885, sx: 0.4, sy: 0.4, ry: a }); }
    m.add(UNIT.cone, '#7a3a26', { y: 8.92, sx: 1.7, sy: 0.34, sz: 1.7, weich: true });
  }, 0);

  // Aufgemalte Morgensonne auf dem Saal, geht hinter dem Foyerdach auf
  const sz = -0.17, mx = -9.2, farben = ['#8A3A1C', '#B8562A', '#D08A34', '#E2B04A', '#EAD9A0'];
  farben.forEach((f, i) => {
    const r = 1.62 - i * 0.29, n = 22;
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI, b = ((k + 1) / n) * Math.PI, q = i === farben.length - 1 ? 0 : r - 0.3; const P = (w: number, rr: number): [number, number, number] => [mx + Math.cos(w) * rr, 3.4 + Math.sin(w) * rr, sz + i * 0.002]; dreieck(m, f, P(a, q), P(a, r), P(b, r)); if (q) dreieck(m, f, P(a, q), P(b, r), P(b, q)); }
    for (const s of [-1, 1]) { const x0 = mx + s * r, x1 = s < 0 ? -14.7 : -2.55; m.panel(f, (x0 + x1) / 2, 3.41, sz + i * 0.002, Math.abs(x1 - x0), 0.01); }
  });

  // Foyer: Glasfront zwischen braunen Stützen, Leuchtschild SAAL. Geräuschkammer: Holz und Glasbausteine
  m.at(-3.22, 3.5, 0, () => {
    for (let i = 0; i < 6; i++) { const x = -2.9 + i * 1.16; m.box(BLENDE, x, 0, 0.05, 0.12, 2.95, 0.14); if (i < 5) { glass.seed = 0.31 + i * 0.13; glows.push({ range: glass.panel('#000', x + 0.58, 1.55, 0.04, 1.04, 2.5), kind: 'window', until: 0.62 + i * 0.05, seed: glass.seed }); m.box(BLENDE, x + 0.58, 0.95, 0.06, 1.04, 0.06, 0.06); } }
    m.box('#4a3a2c', 0, 2.72, 0.5, 6.1, 0.1, 0.95); m.box('#C96F2A', 0, 2.7, 0.98, 6.12, 0.15, 0.03);
  });
  t.add('wand', -3.22, 3.28, 3.6, 1.0, 0.34);
  m.at(-9.45, 5.0, 0, () => {
    m.mit(ART.holz, () => m.box('#6a4426', 0, 0.32, 0.03, 6.1, 2.4, 0.06));
    for (const x of [-1.9, 1.9]) { m.box('#8f8a80', x, 0.9, 0.05, 1.32, 1.32, 0.08); glass.seed = -1; for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) m.mit(ART.glas, () => m.panel((i + k) % 2 ? '#7f958e' : '#8fa59c', x - 0.5 + i * 0.2, 1.06 + k * 0.2, 0.096, 0.17, 0.17)); }
    m.box('#4a453c', 0, 0.05, 0.05, 1.0, 2.05, 0.1); m.mit(ART.rippen, () => m.box('#2F6F74', 0, 0.08, 0.08, 0.86, 1.95, 0.08));
  });
  // Hofseiten: ein paar schmale Fenster und Fallrohre
  for (const [x, z, ry] of [[15.1, -13, 90], [15.1, -16, 90], [-14.75, -3, -90], [-14.75, -6.5, -90], [10, -20.5, 180], [13, -20.5, 180], [-2.5, -12, -90], [-2.5, -15.5, -90]] as const) m.at(x, z, ry, () => { m.box('#D9D3C4', 0, 1.7, 0.03, 1.3, 0.62, 0.08); m.mit(ART.glas, () => m.panel('#2c363a', 0, 2.01, 0.08, 1.16, 0.48)); });
  for (const [x, z] of [[13.42, 5.6], [15.2, -18], [-12.62, 5.1], [-14.85, -9.2], [0.62, -28.6]] as const) m.stab('#8d8a82', [x, 0, z], [x, 2.9, z], 0.05, UNIT.cyl10);

  // Sendemast: Gitterträger, rot und weiß, Abspannseile, Dipole
  const M = { x: 9.2, z: 2.2, y0: 3.2, h: 13 };
  const ecke = (y: number): number => 0.36 - y * 0.018;
  m.box('#6b6358', M.x, M.y0 - 0.1, M.z, 1.2, 0.3, 1.2);
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = i, b = i + 1, ra = ecke(a), rb = ecke(b), f = i % 4 < 2 ? '#A8432C' : '#CFC8B6';
    for (const p of [-1, 1]) for (const q of [-1, 1]) m.stab(f, [M.x + p * ra, M.y0 + a, M.z + q * ra], [M.x + p * rb, M.y0 + b, M.z + q * rb], 0.026);
    for (const s of [-1, 1]) { const d = i % 2 ? 1 : -1; m.stab(f, [M.x - d * ra, M.y0 + a, M.z + s * ra], [M.x + d * rb, M.y0 + b, M.z + s * rb], 0.013); m.stab(f, [M.x + s * ra, M.y0 + a, M.z - d * ra], [M.x + s * rb, M.y0 + b, M.z + d * rb], 0.013); }
  }
  for (const y of [8.4, 9.6, 10.8]) for (const s of [-1, 1]) { m.stab('#77746c', [M.x, M.y0 + y, M.z], [M.x + s * 0.8, M.y0 + y, M.z], 0.018); m.stab('#b9b6ac', [M.x + s * 0.8, M.y0 + y - 0.45, M.z], [M.x + s * 0.8, M.y0 + y + 0.45, M.z], 0.022); }
  for (const [x, z, y] of [[0.4, -0.05, 3.2], [13.2, -0.05, 3.2], [9.2, -10.4, 3.6]] as const) m.stab('#3a3836', [x, y, z], [M.x, M.y0 + 9, M.z], 0.012);
  m.mit(ART.chrom, () => { m.add(UNIT.dome, '#cfcabb', { x: M.x + 0.42, y: M.y0 + 6.2, z: M.z + 0.35, sx: 1.0, sy: 0.36, sz: 1.0, rx: -Math.PI / 2, ry: 0.5, weich: true }); m.add(UNIT.dome, '#b5b0a2', { x: M.x + 0.42, y: M.y0 + 6.2, z: M.z + 0.35, sx: 1.0, sy: 0.3, sz: 1.0, rx: -Math.PI / 2, ry: 0.5, flip: true }); });
  glass.seed = -1;
  glows.push({ range: glass.add(UNIT.ball, '#000000', { x: M.x, y: M.y0 + M.h + 0.15, z: M.z, sx: 0.36, sy: 0.36, sz: 0.36 }), kind: 'beacon', until: 2, seed: 0 });
}

function dreieck(m: Mesher, f: string, a: [number, number, number], b: [number, number, number], c: [number, number, number]): void {
  // Vorderseite nach +Z, gleich in welcher Reihenfolge die Punkte kommen
  const vorn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0, g = fromTris(vorn ? [...a, ...b, ...c] : [...a, ...c, ...b]);
  m.add(g, f); g.dispose();
}
