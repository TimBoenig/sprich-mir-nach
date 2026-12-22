import { ART, Mesher, UNIT, type Art, type Range } from './mesher';
import { WALLS, type HouseSpec } from './plan';

/** Nachbarhäuser von 1979: Klinker und Rauputz, Pfannendach mit Ortgang und Rinne, Fensterläden, Balkon, Antenne auf dem First. */

export interface Glow { range: Range; kind: 'window' | 'tv' | 'special' | 'lamp' | 'beacon' | 'tower' | 'tuer'; /** Fenster: bleibt nachts an, bis der Verfall diesen Wert erreicht. */ until: number; lamp?: number; seed: number }

const WEISS = '#D9D2C0', BLECH = '#8d8a82', DUNKEL = '#2a2624';

/** Hausantenne: Mast mit Yagi-Rechen und UHF-Gitter. */
export function antenne(m: Mesher, x: number, y: number, z: number, h: number): void {
  m.mit(ART.glatt, () => {
    m.stab('#77746c', [x, y, z], [x, y + h, z], 0.025);
    m.stab('#77746c', [x - 0.75, y + h - 0.15, z], [x + 0.75, y + h - 0.15, z], 0.016);
    for (let i = 0; i < 6; i++) { const l = 0.62 - i * 0.06; m.stab('#8f8c84', [x - 0.7 + i * 0.27, y + h - 0.13, z - l], [x - 0.7 + i * 0.27, y + h - 0.13, z + l], 0.011); }
    m.stab('#77746c', [x - 0.35, y + h - 0.75, z], [x + 0.4, y + h - 0.75, z], 0.014);
    for (let i = 0; i < 5; i++) m.stab('#8f8c84', [x - 0.3 + i * 0.16, y + h - 0.74, z - 0.17], [x - 0.3 + i * 0.16, y + h - 0.74, z + 0.17], 0.009);
  });
}

export function buildHouse(m: Mesher, glass: Mesher, glows: Glow[], h: HouseSpec, rnd: () => number): void {
  const wand: Art = h.wall === WALLS.clinker ? ART.klinker : ART.putz;
  m.at(h.x, h.z, h.face, () => {
    const { w, d, wallH, roofH } = h, f = d / 2, over = 0.5, quer = !!h.gable;
    // Länge entlang des Firsts und halbe Dachbreite
    const first = (quer ? d : w) + over * 2, halb = (quer ? w : d) / 2, ry = quer ? 0 : Math.PI / 2, k = halb / (halb + over);
    m.mit(wand, () => m.box(h.wall, 0, 0.3, 0, w, wallH - 0.3, d));
    m.mit(ART.beton, () => m.box('#6b6358', 0, 0, 0, w + 0.06, 0.38, d + 0.06));
    const giebelHolz = !quer && wallH < 4 && wand !== ART.klinker;
    m.mit(giebelHolz ? ART.holz : wand, () => m.add(UNIT.gables, giebelHolz ? '#6a4426' : h.wall, { y: wallH - 0.004, sx: halb * 2, sy: roofH * k + 0.004, sz: (quer ? d : w) - 0.004, ry }));
    // Dach: Pfannen oben, dunkle Untersicht, Ortgangbretter an den Schrägen, Rinne an den Traufen
    const steigung = Math.atan2(roofH, halb + over), schraeg = Math.hypot(roofH, halb + over);
    m.mit(ART.pfanne, () => m.add(UNIT.roof, h.roof, { y: wallH + 0.1 - roofH * (1 - k) * 0.5, sx: (halb + over) * 2, sy: roofH, sz: first, ry }));
    const y0 = wallH + 0.1 - roofH * (1 - k) * 0.5;
    m.add(UNIT.roof, '#4a3a2c', { y: y0 - 0.12, sx: (halb + over) * 2 - 0.06, sy: roofH, sz: first - 0.06, ry, flip: true });
    m.at(0, 0, quer ? 0 : 90, () => {
      for (const s of [-1, 1]) {
        for (const e of [-1, 1]) m.add(UNIT.box, WEISS, { x: s * (halb + over) / 2, y: y0 + roofH / 2 - 0.05, z: e * (first / 2 - 0.02), sx: schraeg, sy: 0.2, sz: 0.05, rz: -s * steigung });
        m.stab(BLECH, [s * (halb + over + 0.04), y0 - 0.02, -first / 2], [s * (halb + over + 0.04), y0 - 0.02, first / 2], 0.075);
      }
      m.mit(ART.pfanne, () => m.box(h.roof, 0, y0 + roofH - 0.05, 0, 0.26, 0.1, first));
    });
    // Fallrohre an zwei Ecken
    for (const s of [-1, 1]) {
      const px = s * (w / 2 + 0.06), pz = quer ? 0 : f + 0.06;
      if (!h.plain) { m.stab(BLECH, [px, 0.1, pz], [px, wallH - 0.25, pz], 0.045); m.stab(BLECH, [px, wallH - 0.28, pz], [quer ? s * (halb + over) : px, y0 - 0.04, quer ? 0 : halb + over], 0.045); }
    }
    // Schornstein mit Abdeckplatte
    const sx = quer ? w * 0.2 : w * 0.22, sz = quer ? -d * 0.15 : -d * 0.1, sy = wallH + roofH * 0.45;
    m.mit(ART.klinker, () => m.box('#6e4634', sx, sy, sz, 0.62, roofH * 0.55 + 0.75, 0.62));
    m.box('#3f3a36', sx, sy + roofH * 0.55 + 0.75, sz, 0.76, 0.07, 0.76);
    m.add(UNIT.cyl10, '#7a4a34', { x: sx, y: sy + roofH * 0.55 + 0.92, z: sz, sx: 0.24, sy: 0.24, sz: 0.24, weich: true });
    if (rnd() < 0.8) antenne(m, quer ? 0.05 : -w * 0.2, y0 + roofH - 0.1, quer ? -d * 0.28 : 0, 1.7 + rnd() * 0.6);
    if (h.garage) {
      const gx = h.garage * (w / 2 + 1.7), gz = -d / 2 + 3;
      m.mit(ART.putz, () => m.box(h.wall, gx, 0, gz, 3.4, 2.4, 6));
      m.mit(ART.kies, () => m.box('#6a655c', gx, 2.4, gz, 3.5, 0.06, 6.1));
      m.box('#4a3a2c', gx, 2.3, gz + 3.02, 3.6, 0.22, 0.12);
      m.mit(ART.rippen, () => m.panel('#A9A48F', gx, 1.05, gz + 3.03, 2.6, 2.0));
      m.box(DUNKEL, gx, 0.95, gz + 3.05, 0.16, 0.05, 0.05);
    }
    if (h.plain) {
      // Zweite Reihe: nur dunkle Fensterflächen, aus der Ferne reicht das
      m.mit(ART.glas, () => { for (const s of [-1, 1]) for (let y = 1.55; y < wallH - 0.6; y += 2.5) m.panel('#39444a', s * w * 0.27, y, f + 0.02, 1.4, 1.1); });
      return;
    }

    // Haustür: Stufe, Rahmen, geriffeltes Glas, Vordach mit Kugellampe
    const doorX = quer ? -w * 0.22 : w * 0.12, tuer = h.door ?? '#8A4A22';
    m.mit(ART.beton, () => { m.box('#8f8a80', doorX, 0, f + 0.6, 1.9, 0.12, 1.2); m.box('#9a958a', doorX, 0.12, f + 0.42, 1.5, 0.12, 0.8); });
    m.box(WEISS, doorX, 0.22, f + 0.01, 1.62, 2.18, 0.08);
    m.mit(ART.holz, () => m.box(tuer, doorX - 0.2, 0.26, f + 0.04, 1.0, 2.05, 0.06));
    glows.push({ range: ((glass.seed = rnd() * 0.45), glass.panel('#000000', doorX + 0.5, 1.28, f + 0.056, 0.3, 1.98)), kind: 'tuer', until: 0.6 + rnd() * 0.3, seed: glass.seed });
    for (let i = 0; i < 3; i++) m.box('#c9b88a', doorX - 0.2, 0.75 + i * 0.5, f + 0.075, 0.62, 0.05, 0.012);
    m.stab('#c9b88a', [doorX + 0.2, 0.95, f + 0.12], [doorX + 0.2, 1.5, f + 0.12], 0.02);
    m.box('#4a4038', doorX, 2.46, f + 0.55, 2.2, 0.1, 1.1); m.box(WEISS, doorX, 2.44, f + 1.1, 2.22, 0.14, 0.03);
    m.add(UNIT.ball, '#e8dfc4', { x: doorX + 0.98, y: 2.05, z: f + 0.18, sx: 0.2, sy: 0.2, sz: 0.2, weich: true });

    const laden = wand !== ART.klinker && rnd() < 0.7 ? [tuer, '#5d6b3a', '#7a3a22'][Math.floor(rnd() * 3)] : '';
    const win = (x: number, y: number, ww: number, hh: number, kind: Glow['kind'], side = 0): void => {
      const drehung = side === 0 ? 0 : side * 90;
      m.at(side === 0 ? x : side * (w / 2), side === 0 ? f : x, drehung, () => {
        // Zarge steht vor der Wand, die Scheibe liegt darin, unten Sohlbank, oben der Rollladenkasten
        for (const s of [-1, 1]) m.box(WEISS, s * (ww / 2 + 0.04), y - hh / 2 - 0.08, 0.03, 0.09, hh + 0.16, 0.1);
        m.box(WEISS, 0, y + hh / 2, 0.03, ww + 0.17, 0.09, 0.1);
        m.mit(ART.beton, () => m.box('#a39c8c', 0, y - hh / 2 - 0.12, 0.09, ww + 0.3, 0.07, 0.24));
        m.box(WEISS, ww * 0.16, y - hh / 2, 0.035, 0.055, hh, 0.05);
        glass.seed = rnd();
        const until = kind === 'window' ? 0.55 + rnd() * 0.4 : 2, lit = kind !== 'window' || rnd() < 0.38;
        glows.push({ range: glass.panel('#000000', 0, y, 0.035, ww, hh), kind, until: lit ? until : 0, seed: glass.seed });
        if (laden) for (const s of [-1, 1]) m.mit(ART.rippen, () => m.box(laden, s * (ww / 2 + 0.36), y - hh / 2 - 0.04, 0.03, 0.52, hh + 0.08, 0.045));
        else m.mit(ART.rippen, () => m.panel('#b5ad98', 0, y + hh / 2 - 0.09, 0.05, ww, 0.18));
        if (!laden && rnd() < 0.4 && kind === 'window') {
          m.mit(ART.holz, () => m.box('#5e3c22', 0, y - hh / 2 - 0.2, 0.2, ww * 0.92, 0.17, 0.18));
          m.mit(ART.hecke, () => m.box('#54682f', 0, y - hh / 2 - 0.04, 0.2, ww * 0.9, 0.12, 0.2));
          for (let i = 0; i < 9; i++) m.add(UNIT.blobLow, i % 3 ? '#b8402c' : '#cf6a4a', { x: (rnd() - 0.5) * ww * 0.85, y: y - hh / 2 + 0.06 + rnd() * 0.08, z: 0.22 + rnd() * 0.1, sx: 0.11, sy: 0.09, sz: 0.11 });
        }
      });
    };
    const special = quer && h.wall === WALLS.clinker;
    const cols = Math.max(2, Math.round(w / 3.6));
    for (let i = 0; i < cols; i++) {
      const x = -w / 2 + (w / cols) * (i + 0.5);
      if (Math.abs(x - doorX) < 1.3) continue;
      win(x, 1.55, 1.5, 1.2, special && i === cols - 1 ? 'tv' : 'window');
    }
    if (wallH > 4.5) {
      for (let i = 0; i < cols; i++) win(-w / 2 + (w / cols) * (i + 0.5), 4.05, 1.3, 1.15, 'window');
      if (!quer) {
        // Balkon mit Brüstung aus orange-braunem Welltafelwerk
        const bx = -w / 2 + (w / cols) * 0.5, bf = rnd() < 0.5 ? '#B8622A' : '#2F6F74';
        m.mit(ART.beton, () => m.box('#a39c8c', bx, 2.78, f + 0.6, 2.8, 0.14, 1.2));
        m.mit(ART.rippen, () => { m.box(bf, bx, 2.98, f + 1.17, 2.74, 0.78, 0.04); for (const s of [-1, 1]) m.box(bf, bx + s * 1.36, 2.98, f + 0.6, 0.04, 0.78, 1.16); });
        m.box('#4a3a2c', bx, 3.8, f + 1.17, 2.86, 0.06, 0.1);
      }
    }
    if (quer) win(0, wallH + roofH * 0.33, 1.1, 1.0, special ? 'special' : 'window');
    if (h.sideWindows) for (const z of [-d * 0.22, d * 0.22]) {
      win(z, 1.55, 1.3, 1.15, 'window', h.sideWindows);
      if (wallH > 4.5) win(z, 4.05, 1.2, 1.1, 'window', h.sideWindows);
    }
    // Beet vor dem Haus
    for (const s of [-1, 1]) {
      const a = s < 0 ? -w / 2 + 0.2 : doorX + 1.2, b = s < 0 ? doorX - 1.2 : w / 2 - 0.2;
      if (b - a < 1) continue;
      m.box('#4a3626', (a + b) / 2, 0, f + 0.45, b - a, 0.07, 0.6);
      for (let x = a + 0.3; x < b; x += 0.55 + rnd() * 0.3) { const g = 0.3 + rnd() * 0.32; m.mit(ART.hecke, () => m.add(UNIT.blob, ['#55692f', '#6b7a3a', '#48602f'][Math.floor(rnd() * 3)], { x, y: g * 0.45, z: f + 0.42 + rnd() * 0.15, sx: g * 1.2, sy: g, sz: g, weich: true })); }
    }
  });
}

/** Hecke: beschnittener Block, oben und an den Kanten stehen Triebe heraus. */
export function buildHedge(m: Mesher, x0: number, z0: number, x1: number, z1: number, h: number, rnd: () => number): void {
  const w = Math.abs(x1 - x0) + 0.7, d = Math.abs(z1 - z0) + 0.7, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, lang = Math.max(w, d), quer = w > d;
  const farben = ['#4B6138', '#53693a', '#445a34', '#5f7440'];
  m.mit(ART.hecke, () => {
    // In Abschnitten, jeder ein wenig anders hoch und breit gewachsen
    const n = Math.max(1, Math.round(lang / 1.5)), l = lang / n;
    for (let i = 0; i < n; i++) {
      const u = -lang / 2 + (i + 0.5) * l, hh = h * (0.95 + rnd() * 0.1), dick = 0.7 + rnd() * 0.08;
      m.box(farben[i % 3], cx + (quer ? u : 0), 0, cz + (quer ? 0 : u), quer ? l + 0.01 : dick, hh, quer ? dick : l + 0.01);
      for (let k = 0; k < (Math.abs(cx) > 16 || cz > 16 ? 3 : 6); k++) {
        const a = u + (rnd() - 0.5) * l, b = (rnd() - 0.5) * dick, g = 0.16 + rnd() * 0.2;
        m.add(UNIT.blobLow, farben[Math.floor(rnd() * 4)], { x: cx + (quer ? a : b), y: hh - 0.02, z: cz + (quer ? b : a), sx: g * 1.5, sy: g * 0.7, sz: g * 1.3, ry: rnd() * 3 });
      }
    }
  });
}
