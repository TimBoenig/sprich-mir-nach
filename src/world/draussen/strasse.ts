import * as THREE from 'three';
import { ART, Mesher, UNIT } from './mesher';
import { HOUSES, LAMPS, STREET as S, mulberry } from './plan';
import { antenne, buildHedge, type Glow } from './haeuser';
import type { Tafeln } from './tafeln';

/** Straße, Straßenmöbel, Gärten und Ferne. Alles Kulisse ohne Kollision. */

const MASTGRAU = '#8f8c82', GELB = '#D9A93E';

export function buildStrasse(m: Mesher): void {
  const sx = (S.x0 + S.x1) / 2, sw = S.x1 - S.x0, mitte = (S.road0 + S.road1) / 2;
  m.mit(ART.asphalt, () => {
    // In Bahnen, damit die Ausleuchtung der Laternen auf der Fläche nicht an riesigen Dreiecken hängt
    m.box('#5b5a5f', sx, -0.1, mitte, sw, 0.1, S.road1 - S.road0);
    m.box('#4a494f', 14, -0.1, 18.9, 3.2, 0.104, 1.4); m.box('#4d4c52', -8, -0.1, 15.1, 2.2, 0.103, 2.0); m.box('#48474c', 31, -0.1, 16.4, 9, 0.103, 0.6); m.box('#48474c', -27, -0.1, 19.2, 1.0, 0.103, 3.0);
  });
  // Bordsteine einzeln gesetzt, davor die Rinne aus drei Reihen Pflaster
  m.mit(ART.beton, () => {
    for (const z of [S.road0 - 0.08, S.road1 + 0.08]) for (let x = S.x0; x < S.x1; x += 5) m.box(x % 2 ? '#A9A498' : '#a19c90', x + 2.5, -0.1, z, 4.98, 0.2, 0.16);
  });
  m.mit(ART.platten, () => { for (const z of [S.road0 + 0.18, S.road1 - 0.18]) m.box('#7f7a70', sx, -0.1, z, sw, 0.107, 0.34); });
  for (let x = S.x0 + 2; x < S.x1; x += 9) { m.box('#C9C3B2', x, -0.1, mitte, 1.7, 0.105, 0.12); m.box('#b7b1a1', x + 1.35, -0.1, mitte, 0.9, 0.105, 0.12); }
  // Kanaldeckel mit Guss-Kreuz, Gullys in der Rinne
  for (const [x, z] of [[1.2, 16.2], [-24, 18.6], [38, 16]] as const) {
    m.add(UNIT.cyl20, '#3e3d42', { x, y: 0.004, z, sx: 0.72, sy: 0.01, sz: 0.72 }); m.add(UNIT.cyl20, '#57555a', { x, y: 0.009, z, sx: 0.56, sy: 0.006, sz: 0.56 });
    for (const a of [0, 1, 2, 3]) m.add(UNIT.box, '#3a393d', { x, y: 0.013, z, sx: 0.5, sy: 0.003, sz: 0.045, ry: (a * Math.PI) / 4 });
  }
  for (const x of [-15, 9, 30]) for (const z of [S.road0 + 0.2, S.road1 - 0.2]) { m.box('#2c2b2e', x, 0, z, 0.5, 0.012, 0.34); for (let i = 0; i < 6; i++) m.box('#6b686c', x - 0.2 + i * 0.08, 0.012, z, 0.035, 0.006, 0.3); }
  // Parkplatz des Studios
  m.mit(ART.platten, () => m.box('#B0A58D', -7, -0.1, 6.6, 9.5, 0.11, 9.6));
  for (const x of [-3.0, -7.2, -11.4]) m.box('#e0d8c2', x, 0.008, 7.9, 0.1, 0.006, 4.6);
  // Zufahrten und Gartenwege der Nachbarn
  for (const h of HOUSES) {
    if (h.plain) continue;
    const front = h.face === 180 ? h.z - h.d / 2 : h.z + h.d / 2, street = h.face === 180 ? S.paveFar : S.paveNear;
    const doorX = h.x + (h.face === 180 ? -1 : 1) * (h.gable ? -h.w * 0.22 : h.w * 0.12);
    m.mit(ART.platten, () => {
      m.box('#B9AF9A', doorX, -0.1, (front + street) / 2, 1.2, 0.108, Math.abs(front - street));
      if (h.garage) m.box('#8f897c', h.x + (h.face === 180 ? -1 : 1) * h.garage * (h.w / 2 + 1.7), -0.1, (front + street) / 2, 2.8, 0.107, Math.abs(front - street) + 2);
    });
  }
}

/** Peitschenlaterne: gebogener Mast, Blechhaube, geriffelte Wanne. */
export function buildLaternen(m: Mesher, glass: Mesher, glows: Glow[]): void {
  LAMPS.forEach((l, i) => {
    const D = l.dir, hz = l.z + D * 2.25;
    m.mit(ART.beton, () => m.add(UNIT.cyl10, '#77746b', { x: l.x, y: 0.08, z: l.z, sx: 0.42, sy: 0.16, sz: 0.42 }));
    m.add(UNIT.taper10, MASTGRAU, { x: l.x, y: 2.9, z: l.z, sx: 0.25, sy: 5.7, sz: 0.25, weich: true });
    m.box('#6f6c64', l.x, 0.55, l.z - D * 0.1, 0.12, 0.42, 0.05); // Wartungsklappe
    m.rohr(MASTGRAU, [[l.x, 5.6, l.z], [l.x, 6.25, l.z + D * 0.08], [l.x, 6.72, l.z + D * 0.55], [l.x, 6.92, l.z + D * 1.3], [l.x, 6.96, l.z + D * 1.85]], 0.05, 12, 8);
    m.add(UNIT.dome, '#7d7a72', { x: l.x, y: 6.88, z: hz, sx: 0.4, sy: 0.34, sz: 1.15, weich: true });
    glass.seed = -1;
    glows.push({ range: glass.add(UNIT.dome, '#000000', { x: l.x, y: 6.88, z: hz, sx: 0.34, sy: 0.26, sz: 1.02, rx: Math.PI }), kind: 'lamp', until: l.dies, lamp: i, seed: (i * 0.37) % 1 });
  });
}

export function buildMoebel(m: Mesher, glass: Mesher, glows: Glow[], t: Tafeln): void {
  // ---- Bushaltestelle gegenüber: Stahlrahmen, Rückwand aus Welltafeln, Lattenbank, Fahrplan
  m.at(-4.2, 22.0, 180, () => {
    const P = '#2F6F74', H = '#8A4A22';
    m.mit(ART.platten, () => m.box('#9d978a', 0, 0, 0.05, 3.5, 0.05, 1.5));
    for (const x of [-1.6, 0, 1.6]) m.box(P, x, 0, -0.55, 0.08, 2.3, 0.08);
    for (const x of [-1.6, 1.6]) { m.box(P, x, 0, 0.55, 0.07, 2.2, 0.07); m.box(P, x, 0.4, 0, 0.05, 0.05, 1.1); m.box(P, x, 1.95, 0, 0.05, 0.05, 1.1); m.mit(ART.glas, () => m.box('#5a6a68', x, 0.45, 0, 0.02, 1.5, 1.02)); }
    m.mit(ART.rippen, () => m.box('#3d7f82', 0, 0.25, -0.55, 3.14, 1.75, 0.03));
    m.add(UNIT.box, '#4a453c', { y: 2.34, z: 0.08, sx: 3.7, sy: 0.07, sz: 1.75, rx: 0.06 }); m.box('#C96F2A', 0, 2.27, 0.94, 3.72, 0.17, 0.03);
    for (let i = 0; i < 4; i++) m.box(H, 0, 0.46, -0.44 + i * 0.115, 2.5, 0.035, 0.09); for (let i = 0; i < 2; i++) m.box(H, 0, 0.66 + i * 0.14, -0.5, 2.5, 0.09, 0.03);
    for (const x of [-1, 1]) m.box('#3a3632', x, 0, -0.27, 0.06, 0.46, 0.34);
    m.stab(MASTGRAU, [2.4, 0, 0.5], [2.4, 3.1, 0.5], 0.035, UNIT.cyl10);
    m.add(UNIT.cyl20, MASTGRAU, { x: 2.4, y: 2.75, z: 0.5, sx: 0.66, sy: 0.03, sz: 0.66, rx: Math.PI / 2 });
    m.box(MASTGRAU, 2.4, 1.25, 0.52, 0.4, 0.54, 0.03);
    m.mit(ART.rippen, () => m.add(UNIT.cyl10, '#C96F2A', { x: -2.0, y: 0.62, z: 0.3, sx: 0.36, sy: 0.55, sz: 0.36, weich: true })); m.stab(MASTGRAU, [-2.0, 0, 0.12], [-2.0, 1.0, 0.12], 0.025);
  });
  // Gleiche Stelle in Weltrichtung: 180 Grad gedreht
  t.add('halte', -6.6, 2.75, 21.48, 0.62, 0.62, Math.PI); t.add('plan', -6.6, 1.52, 21.46, 0.36, 0.48, Math.PI); t.add('p2', -3.3, 1.2, 22.51, 0.95, 1.38, Math.PI); t.add('p4', -5.0, 1.2, 22.51, 0.95, 1.38, Math.PI);

  // ---- Litfaßsäule
  const lx = 11.4, lz = 12.8;
  m.mit(ART.beton, () => { m.add(UNIT.cyl20, '#CFC3A2', { x: lx, y: 1.55, z: lz, sx: 1.3, sy: 2.7, sz: 1.3, weich: true }); m.add(UNIT.cyl20, '#6b6358', { x: lx, y: 0.16, z: lz, sx: 1.46, sy: 0.32, sz: 1.46, weich: true }); });
  m.add(UNIT.cyl20, '#3f5a4a', { x: lx, y: 2.94, z: lz, sx: 1.5, sy: 0.1, sz: 1.5, weich: true }); m.add(UNIT.cyl20, '#4c6b58', { x: lx, y: 3.06, z: lz, sx: 1.4, sy: 0.16, sz: 1.4, weich: true });
  m.add(UNIT.dome, '#4c6b58', { x: lx, y: 3.13, z: lz, sx: 1.36, sy: 0.75, sz: 1.36, weich: true }); m.add(UNIT.ball, '#C9A650', { x: lx, y: 3.56, z: lz, sx: 0.17, sy: 0.17, sz: 0.17, weich: true });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; m.box('#3f5a4a', lx + Math.sin(a) * 0.72, 2.79, lz + Math.cos(a) * 0.72, 0.1, 0.12, 0.05, a); }
  for (let i = 0; i < 9; i++) t.add((['p0', 'p3', 'p4', 'p1', 'p2'] as const)[i % 5], lx, i % 2 ? 0.98 : 2.12, lz, 0.72 + (i % 3) * 0.05, 1.04 + (i % 3) * 0.07, (i / 9) * 6.283 + 0.45, 0.657 + (i % 2) * 0.004, ((i * 37) % 7 - 3) * 0.008);

  // ---- Telefonzelle: offenes Gestell, innen beleuchtet
  m.at(-11.6, 12.7, 0, () => {
    m.box('#5a5650', 0, 0, 0, 1.0, 0.1, 1.0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(GELB, a * 0.45, 0.1, b * 0.45, 0.09, 2.2, 0.09);
    for (const r of [0, 1, 2, 3]) m.at(0, 0, r * 90, () => {
      m.box(GELB, 0, 0.1, 0.46, 0.82, 0.28, 0.05); m.box(GELB, 0, 2.02, 0.46, 0.82, 0.3, 0.05);
      if (r === 2) return;
      for (const y of [0.78, 1.2, 1.62]) m.box(GELB, 0, y, 0.46, 0.82, 0.035, 0.03);
      if (r === 0) { m.box(GELB, -0.28, 0.38, 0.46, 0.035, 1.64, 0.03); m.stab('#c9c6bc', [0.32, 0.95, 0.52], [0.32, 1.35, 0.52], 0.016); }
    });
    m.box('#b58a2c', 0, 2.3, 0, 1.08, 0.09, 1.08); m.add(UNIT.pyramid, '#c2963a', { y: 2.45, sx: 1.02, sy: 0.14, sz: 1.02 });
    glass.seed = -1;
    glows.push({ range: glass.box('#000', 0, 2.22, 0, 0.7, 0.05, 0.7), kind: 'tuer', until: 0.93, seed: 0.62 }, { range: glass.panel('#000', 0, 1.2, -0.43, 0.8, 1.7), kind: 'tuer', until: 0.93, seed: 0.05 });
    // Münzfernsprecher mit Hörer
    m.box('#3c4a44', 0, 1.02, -0.32, 0.36, 0.56, 0.18); m.box('#1d1b1a', -0.24, 1.18, -0.26, 0.07, 0.3, 0.08); m.add(UNIT.cyl20, '#c9c6bc', { x: 0.04, y: 1.36, z: -0.22, sx: 0.17, sy: 0.015, sz: 0.17, rx: Math.PI / 2 }); m.box('#8a8578', 0, 0.78, -0.28, 0.6, 0.04, 0.26); m.box('#cfc09a', 0.12, 0.82, -0.26, 0.24, 0.07, 0.2);
  });
  for (const r of [0, 1, 2, 3]) t.add('tel', -11.6 + Math.sin(r * Math.PI / 2) * 0.492, 2.17, 12.7 + Math.cos(r * Math.PI / 2) * 0.492, 0.76, 0.18, r * Math.PI / 2);

  // ---- Briefkasten am Tor
  m.box('#77746c', 5.5, 0, 11.93, 0.07, 0.95, 0.07); m.box('#5a5650', 5.5, 0, 11.93, 0.24, 0.03, 0.24);
  m.mit(ART.lack, () => { m.box('#E2B04A', 5.5, 0.92, 11.95, 0.42, 0.48, 0.24); m.add(UNIT.cyl20, '#E2B04A', { x: 5.5, y: 1.4, z: 11.95, sx: 0.24, sy: 0.42, sz: 0.24, rz: Math.PI / 2, weich: true }); m.box('#cf9d38', 5.5, 0.96, 12.076, 0.36, 0.26, 0.012); });
  m.box('#1d1b1a', 5.5, 1.37, 12.066, 0.28, 0.035, 0.03); m.add(UNIT.box, '#cf9d38', { x: 5.5, y: 1.42, z: 12.09, sx: 0.32, sy: 0.012, sz: 0.09, rx: 0.5 });
  t.add('post', 5.5, 1.1, 12.085, 0.24, 0.16);

  // ---- Straßenschild an der Laterne gegenüber und am Gehweg, Schaltkasten, Mülltonnen, Hydrantenschild
  m.stab(MASTGRAU, [19.2, 0, 12.4], [19.2, 2.75, 12.4], 0.035, UNIT.cyl10); m.box('#e9e4d4', 19.2, 2.42, 12.42, 1.16, 0.25, 0.03);
  t.add('strasse', 19.2, 2.545, 12.438, 1.14, 0.23); t.add('strasse', 19.2, 2.545, 12.402, 1.14, 0.23, Math.PI);
  m.at(-18.4, 12.15, 0, () => { m.mit(ART.beton, () => m.box('#8d897c', 0, 0, 0, 1.1, 0.12, 0.42)); m.mit(ART.putz, () => m.box('#9aa08c', 0, 0.12, 0, 1.0, 1.0, 0.34)); m.box('#7d8372', 0, 1.12, 0, 1.08, 0.06, 0.42); m.box('#5f6455', 0, 0.16, 0.175, 0.012, 0.92, 0.01); });
  t.add('p3', -18.62, 0.66, 12.33, 0.42, 0.6, 0, 0, 0.03);
  for (const [x, z, n] of [[8.7, 23.2, 2], [-11.6, 23.15, 1], [23.2, 23.2, 1], [25.0, 10.9, 2], [-21.6, 10.9, 1]] as const) for (let i = 0; i < n; i++) m.mit(ART.chrom, () => {
    m.add(UNIT.cyl10, '#7f7d74', { x: x + i * 0.62, y: 0.44, z, sx: 0.5, sy: 0.88, sz: 0.5, weich: true }); m.add(UNIT.dome, '#8c8a80', { x: x + i * 0.62, y: 0.88, z, sx: 0.56, sy: 0.2, sz: 0.56, weich: true }); m.box('#5a5850', x + i * 0.62, 0.96, z, 0.16, 0.03, 0.03);
  });

  // ---- Freileitung die Straße entlang (hinter den Häusern gegenüber)
  for (let x = -60; x <= 70; x += 26) {
    m.mit(ART.holz, () => m.add(UNIT.taper10, '#4E3A28', { x, y: 4.5, z: 40.5, sx: 0.32, sy: 9, sz: 0.32, weich: true }));
    m.box('#4E3A28', x, 8.5, 40.5, 0.12, 0.12, 1.9);
    for (const dz of [-0.8, 0, 0.8]) m.add(UNIT.cyl6, '#6a3a24', { x, y: 8.7, z: 40.5 + dz, sx: 0.1, sy: 0.2, sz: 0.1 });
    if (x + 26 <= 70) for (const dz of [-0.8, 0, 0.8]) for (let k = 0; k < 6; k++) { const a = k / 6, b = (k + 1) / 6, y = (u: number): number => 8.78 - 4 * u * (1 - u) * 1.1; m.stab('#1c1b1a', [x + a * 26, y(a), 40.5 + dz], [x + b * 26, y(b), 40.5 + dz], 0.017); }
  }
}

/** Gärten links und rechts, Wäscheleine, Laube und Gewächshaus hinter dem Studio, Felder. */
export function buildGaerten(m: Mesher): void {
  const rnd = mulberry(77);
  const hecke = (x0: number, z0: number, x1: number, z1: number, h: number): void => buildHedge(m, x0, z0, x1, z1, h, rnd);
  hecke(-13.4, 5.9, -13.4, 11.2, 1.5); hecke(-15.8, -9, -15.8, 4.6, 1.6);
  hecke(-29.5, 11.3, -14.2, 11.3, 1.0); hecke(-46, 11.3, -33, 11.3, 1.2); hecke(22.6, 11.3, 24.4, 11.3, 1.0); hecke(27.2, 11.3, 32.5, 11.3, 1.0); hecke(39, 11.3, 49, 11.3, 1.3); hecke(20.6, -7, 20.6, 7.5, 1.3);
  for (const [a, b] of [[-51, -41.5], [-35.5, -22.5], [-20.5, -15.6], [-13.4, -9], [-1.5, 1.5], [7, 13], [25.5, 31], [41, 47]]) hecke(a, 23.4, b, 23.4, 0.9);
  // Wäscheleine im Garten rechts: Laken hängen durch und werfen Falten
  for (const z of [0.8, 5.4]) { m.stab('#8f8a80', [17.3, 0, z], [17.3, 1.95, z], 0.04, UNIT.cyl10); m.box('#8f8a80', 17.3, 1.9, z, 1.3, 0.05, 0.05); }
  for (const x of [16.75, 17.85]) m.stab('#6b6660', [x, 1.92, 0.8], [x, 1.92, 5.4], 0.008);
  const laken = (farbe: string, x: number, z: number, w: number, h: number): void => {
    const n = 9;
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5, ry = (i % 2 ? 0.45 : -0.45); m.box(farbe, x + (i % 2 ? 0.012 : -0.012), 1.91 - h - 0.03 * Math.cos(u * 3.1), z + u * w, 0.012, h, w / n * 1.1, ry * 0.5); }
    for (const s of [-1, 1]) m.box('#b98a4a', x, 1.88, z + s * w * 0.46, 0.03, 0.08, 0.02);
  };
  laken('#D9D3C4', 16.75, 2.1, 1.7, 1.28); laken('#CDBE96', 16.75, 4.3, 1.3, 1.15); laken('#C96F2A', 17.85, 1.6, 0.5, 0.65); laken('#2F6F74', 17.85, 2.4, 0.55, 0.75); laken('#D9D3C4', 17.85, 4.1, 1.6, 1.2);
  // Hinter dem Haus: Laube, Gewächshaus, Beete, Holzstapel, Trampelpfad
  m.at(19.5, -27, -90, () => {
    m.mit(ART.holz, () => { m.box('#6a4a30', 0, 0, 0, 3.4, 2.2, 2.6); m.add(UNIT.gables, '#6a4a30', { y: 2.2, sx: 3.4, sy: 0.9, sz: 2.6 }); });
    m.mit(ART.pfanne, () => m.add(UNIT.roof, '#4a3832', { y: 2.18, sx: 4.0, sy: 1.06, sz: 3.1 }));
    m.box('#2F6F74', -0.7, 0, 1.31, 0.85, 1.9, 0.03); m.mit(ART.glas, () => m.panel('#39444a', 0.8, 1.35, 1.32, 0.8, 0.7)); m.box('#D9D3C4', 0.8, 0.95, 1.33, 0.95, 0.06, 0.06);
  });
  m.at(10.5, -29.5, 0, () => {
    m.mit(ART.glas, () => { m.box('#8fa39a', 0, 0.3, 0, 5.2, 1.4, 2.4); m.add(UNIT.roof, '#8fa39a', { y: 1.7, sx: 2.5, sy: 0.8, sz: 5.3, ry: Math.PI / 2 }); });
    m.mit(ART.klinker, () => m.box('#8E5236', 0, 0, 0, 5.3, 0.34, 2.5));
    for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) { m.box('#D9D3C4', -2.6 + i * 0.866, 0.3, s * 1.21, 0.05, 1.4, 0.05); m.add(UNIT.box, '#D9D3C4', { x: -2.6 + i * 0.866, y: 2.12, z: s * 0.62, sx: 0.045, sy: 0.045, sz: 1.5, rx: s * 0.58 }); }
  });
  m.mit(ART.acker, () => { for (let i = 0; i < 4; i++) m.box('#4d3a28', 9.4 + i * 2.1, -0.05, -34.5, 1.5, 0.1, 4.2); });
  for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) m.mit(ART.hecke, () => m.add(UNIT.blobLow, ['#5f7a3a', '#7a7a3a', '#486438'][(i + k) % 3], { x: 9.4 + i * 2.1 + (rnd() - 0.5) * 0.7, y: 0.14, z: -36.2 + k * 0.6, sx: 0.5, sy: 0.36, sz: 0.46 }));
  for (let i = 0; i < 14; i++) m.add(UNIT.cyl10, i % 3 ? '#7a5a3a' : '#8f6f4a', { x: 16.75, y: 0.13 + Math.floor(i / 5) * 0.24, z: -17.4 + (i % 5) * 0.27 + (Math.floor(i / 5) % 2) * 0.13, sx: 0.25, sy: 1.0, sz: 0.25, rz: Math.PI / 2 });
  m.mit(ART.beton, () => { for (let i = 0; i < 26; i++) m.add(UNIT.box, '#8a7d62', { x: 17.6 + Math.sin(i * 0.5) * 0.5, y: 0.0, z: 8.5 - i * 1.35, sx: 0.55, sy: 0.05, sz: 0.5, ry: rnd() * 0.5 }); });
  // Felder in der Ebene hinter den Pappeln, dazwischen Raine
  m.mit(ART.acker, () => {
    for (const [x, z, w, d, f] of [[-34, -66, 44, 24, '#a08a4c'], [10, -68, 36, 26, '#6d5438'], [48, -64, 34, 22, '#8c8a48'], [-56, -30, 34, 30, '#6d5438'], [72, -22, 44, 40, '#a08a4c'], [-68, 4, 30, 26, '#7c8444'], [0, 74, 60, 22, '#a08a4c'], [-50, 70, 34, 24, '#6d5438'], [58, 70, 36, 20, '#7c8444']] as const) m.add(UNIT.quad, f, { x, y: -0.012, z, sx: w, sy: d, rx: -Math.PI / 2 });
  });
}

/** Horizont: zwei Waldränder, Hügel, Kirchturm, Wohnblock, Hochspannung. */
export function buildFerne(m: Mesher, glass: Mesher, glows: Glow[], rnd: () => number): void {
  const ring = (radius: number, base: number, amp: number, color: string, seg: number, seed: number, zacken: number): void => {
    const r = mulberry(seed), p1 = r() * 6, p2 = r() * 6, hs = Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2; return base + amp * (0.5 + 0.32 * Math.sin(a * 5 + p1) + 0.18 * Math.sin(a * 13 + p2)) + r() * zacken; });
    const P = (i: number, y: number): [number, number, number] => { const a = (i / seg) * Math.PI * 2; return [5 + Math.cos(a) * radius, y, 5 + Math.sin(a) * radius]; };
    const tris: number[] = [];
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; tris.push(...P(i, -1), ...P(j, hs[j]), ...P(i, hs[i]), ...P(i, -1), ...P(j, -1), ...P(j, hs[j])); } // Sichtseite innen
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3)); m.mit(ART.wald, () => m.add(g, color)); g.dispose();
  };
  ring(98, 5, 5, '#4f6d4c', 300, 11, 2.6);
  ring(122, 9, 9, '#5f7f6c', 220, 23, 2.0);
  ring(146, 15, 17, '#8098a0', 120, 31, 0.4);
  // Kirchturm
  m.at(-62, 86, 20, () => {
    m.mit(ART.putz, () => { m.box('#B4AEA0', 0, 0, 0, 5, 24, 5); m.box('#B4AEA0', 9, 0, 0, 14, 11, 7); });
    m.mit(ART.pfanne, () => { m.add(UNIT.pyramid, '#3a4a44', { y: 30, sx: 5.4, sy: 12, sz: 5.4 }); m.add(UNIT.roof, '#6E3524', { x: 9, y: 11, sx: 7.6, sy: 4.5, sz: 14.4, ry: Math.PI / 2 }); });
    for (const r of [0, 90, 180, 270]) m.at(0, 0, r, () => { m.add(UNIT.disc, '#e4dcc0', { y: 20, z: 2.54, sx: 2.4, sy: 2.4 }); m.box('#1d1b1a', 0, 20, 2.56, 0.12, 0.9, 0.02); m.box('#1d1b1a', 0.3, 19.94, 2.56, 0.6, 0.12, 0.02); m.box('#4a453c', 0, 15.6, 2.52, 1.1, 2.2, 0.03); });
    m.stab('#C9A650', [0, 35.5, 0], [0, 38, 0], 0.09); m.box('#C9A650', 0, 36.9, 0, 1, 0.16, 0.16);
  });
  // Wohnblock am Horizont
  m.at(70, 82, -28, () => {
    m.mit(ART.beton, () => { m.box('#A9A498', 0, 0, 0, 34, 26, 12); m.box('#8f8a80', 0, 26, 0, 6, 3, 6); });
    antenne(m, -8, 26, 0, 6);
    for (let fy = 0; fy < 7; fy++) {
      m.box(fy % 2 ? '#B0652f' : '#7f8f86', 0, 1.7 + fy * 3.3, -6.3, 33, 0.9, 0.5);
      for (let fx = 0; fx < 9; fx++) { const lit = rnd() < 0.2; glass.seed = rnd(); glows.push({ range: glass.panel('#000000', -14.4 + fx * 3.6, 3.2 + fy * 3.3, -6.05, 2.2, 1.4, Math.PI), kind: 'tower', until: lit ? 0.6 + rnd() * 0.38 : 0, seed: glass.seed }); }
    }
  });
  // Hochspannung quer über die Felder, mit Leitern dazwischen
  const masten = [[-78, -40], [-20, -92], [52, -96]] as const;
  for (const [x, z] of masten) m.at(x, z, 30, () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.add(UNIT.box, '#6b6660', { x: a * 1.6, y: 15, z: b * 1.6, sx: 0.26, sy: 30.4, sz: 0.26, rz: a * 0.105, rx: -b * 0.105 });
    for (let i = 0; i < 9; i++) { const y = 2 + i * 3, w = 3.2 - y * 0.105; for (const s of [-1, 1]) { m.add(UNIT.box, '#6b6660', { y: y + 1.4, z: s * w, sx: 0.14, sy: Math.hypot(2 * w, 2.8), sz: 0.14, rz: (i % 2 ? 1 : -1) * Math.atan2(2 * w, 2.8) }); m.add(UNIT.box, '#6b6660', { x: s * w, y: y + 1.4, sx: 0.14, sy: Math.hypot(2 * w, 2.8), sz: 0.14, rx: (i % 2 ? 1 : -1) * Math.atan2(2 * w, 2.8) }); } }
    for (const y of [19, 24, 29]) { m.box('#6b6660', 0, y, 0, 15 - (y - 19) * 0.5, 0.35, 0.35); for (const s of [-1, 1]) m.box('#4a4640', s * (7 - (y - 19) * 0.25), y - 1.2, 0, 0.16, 1.2, 0.16); }
  });
  for (let i = 0; i < 2; i++) { const [ax, az] = masten[i], [bx, bz] = masten[i + 1]; for (const y of [17.8, 22.8, 27.8]) for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { const f = (u: number): [number, number, number] => [ax + (bx - ax) * u + s * 5.8, y - 4 * u * (1 - u) * 6, az + (bz - az) * u - s * 3.3]; m.stab('#2a2a2c', f(k / 8), f((k + 1) / 8), 0.05); } }
}
