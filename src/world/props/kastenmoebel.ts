import * as THREE from 'three';
import { ball, capsule, cyl, part, put, rbox } from '../build/shapes';
import { tr } from '../../i18n/lang';
import { registerProp, type PropBuild } from './registry';
import { rng } from './rooms2';
import { bein, cord, dreh, geflecht, glatt, grad, griff, gummi, keder, kissen, messing, nuss, nussQuer, PI, rohr, rund, schein, stab, stahl, stoff } from './moebelbau';

/** Tische, Theken, Schränke, Küche und was sonst herumsteht (Baukasten: moebelbau.ts). Höhen der Ablagen sind fest, darauf liegen Dinge. */

const oben = (b: PropBuild, y: number, z = 0): void => { const t = new THREE.Object3D(); put(b.group, t, 0, y, z); b.anchor('top', t); };

registerProp('theke', (b) => {
  // Empfangstresen: Nussbaumlamellen über Messingsockel, Sonnenaufgang des Hauses in der Mitte, hinten Schubladen und Fächer
  const w = b.p('w', 2.6), g = b.group, holz = nuss(b), quer = nussQuer(b), ms = messing(b), lack = glatt(b, b.p('color', 'mint')), dunkel = glatt(b, 'black', 0.6);
  put(g, rbox(w - 0.08, 0.09, 0.44, dunkel, 0), 0, 0.045, -0.01); put(g, rbox(w - 0.06, 0.016, 0.47, ms, 0), 0, 0.098, 0);
  put(g, rbox(w, 0.86, 0.03, dunkel, 0), 0, 0.54, 0.2); put(g, rbox(w - 0.04, 0.02, 0.44, holz, 0), 0, 0.12, -0.02);
  for (const s of [-1, 1]) { put(g, rbox(0.04, 0.89, 0.5, lack, 0), s * (w / 2 - 0.02), 0.545, -0.01); put(g, rbox(0.006, 0.7, 0.34, quer, 0), s * (w / 2 + 0.002), 0.55, -0.01); }
  const n = Math.round(w / 0.062), feld = 0.36;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    if (Math.abs(x) < feld + 0.02) continue;
    // Abwechselnd dicke und dünne Lamellen
    if (i % 2) put(g, cyl(0.027, 0.027, 0.84, holz, 8), x, 0.55, 0.225); else put(g, rbox(0.03, 0.84, 0.03, holz, 0), x, 0.55, 0.228);
  }
  // Emblem: aufgehende Sonne in Messing auf Lack
  put(g, rbox(feld * 2, 0.84, 0.035, lack, 0), 0, 0.55, 0.222); put(g, rbox(feld * 2 + 0.02, 0.012, 0.045, ms, 0), 0, 0.965, 0.223); put(g, rbox(feld * 2 + 0.02, 0.012, 0.045, ms, 0), 0, 0.133, 0.223);
  const sonne = put(g, new THREE.Group(), 0, 0.42, 0.241);
  put(sonne, new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 24, 1, false, PI / 2, PI), glatt(b, 'orange')), 0, 0, 0, PI / 2, 0, 0);
  for (let i = 0; i < 9; i++) { const a = grad(12 + i * 19.5), l = i % 2 ? 0.1 : 0.15; put(sonne, rbox(l, 0.016, 0.01, ms, 0), Math.cos(a) * (0.14 + l / 2), Math.sin(a) * (0.14 + l / 2), 0, 0, 0, a); }
  for (const y of [-0.03, -0.055, -0.08]) put(sonne, rbox(0.58 + y * 3, 0.01, 0.01, ms, 0), 0, y, 0);
  // Platte: Schichtstoffspiegel mit Messingader und breiter Kante
  put(g, rbox(w + 0.12, 0.055, 0.72, quer, 0.016), 0, 1.031, 0.02); put(g, rbox(w + 0.126, 0.007, 0.726, ms, 0), 0, 1.02, 0.02);
  for (const [bw, bd, x, z] of [[w - 0.02, 0.005, 0, 0.29], [w - 0.02, 0.005, 0, -0.25], [0.005, 0.54, w / 2 - 0.01, 0.02], [0.005, 0.54, -w / 2 + 0.01, 0.02]] as const) put(g, rbox(bw, 0.002, bd, ms, 0), x, 1.0588, z);
  // Rückseite: drei Schubladenblöcke, dazwischen offene Fächer mit Mappen
  const teile = 4, tw = (w - 0.08) / teile, r = rng(b.id), farben = ['orange', 'petrol', 'cream', 'brown'];
  for (let i = 0; i <= teile; i++) put(g, rbox(0.02, 0.87, 0.42, holz, 0), -w / 2 + 0.04 + i * tw, 0.55, -0.03);
  for (let i = 0; i < teile; i++) {
    const x = -w / 2 + 0.04 + (i + 0.5) * tw;
    if (i % 2 === 0) for (const y of [0.24, 0.5, 0.76]) { put(g, rbox(tw - 0.03, 0.24, 0.018, quer, 0), x, y + 0.01, -0.245); const h = put(g, new THREE.Group(), x, y + 0.06, -0.254, 0, PI, 0); griff(b, h, 0, 0, 0, 0.12); }
    else {
      put(g, rbox(tw - 0.02, 0.018, 0.4, holz, 0), x, 0.54, -0.03);
      for (const y of [0.13, 0.55]) for (let k = 0, q = -tw / 2 + 0.05; q < tw / 2 - 0.07; k++) { const bw = 0.025 + r() * 0.035, bh = 0.24 + r() * 0.09; if (r() > 0.2) put(g, rbox(bw, bh, 0.24, glatt(b, farben[Math.floor(r() * 4)], 0.8), 0), x + q, y + bh / 2 + 0.004, -0.08, 0, 0, r() > 0.85 ? 0.1 : 0); q += bw + 0.004; }
    }
  }
  oben(b, 1.06);
  b.collide(w + 0.1, 0.7, 1.1);
});

registerProp('couchtisch', (b) => {
  // Nierenfreier Clubtisch: runde Platte mit Messingring, Zeitschriftenring darunter, drei schräge Beine
  const r = b.p('r', 0.45), g = b.group, ms = messing(b);
  dreh(g, [[0, 0.445], [r - 0.03, 0.445], [r - 0.008, 0.441], [r, 0.43], [r - 0.006, 0.415], [r - 0.05, 0.405], [0, 0.405]].reverse() as [number, number][], nussQuer(b), 0, 0, 0, 36);
  put(g, new THREE.Mesh(new THREE.RingGeometry(r - 0.062, r - 0.054, 36), ms), 0, 0.4456, 0, -PI / 2);
  dreh(g, [[r * 0.4, 0.375], [r * 0.42, 0.372], [r * 0.42, 0.405]], ms, 0, 0, 0, 20);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.5, c = Math.cos(a), s = Math.sin(a); bein(b, g, [c * r * 0.52, 0.41, s * r * 0.52], [c * r * 0.86, 0, s * r * 0.86], 0.023); stab(g, [0, 0.19, 0], [c * r * 0.68, 0.19, s * r * 0.68], 0.006, ms, 0.006, 6); }
  const k = put(g, new THREE.Mesh(new THREE.TorusGeometry(r * 0.42, 0.006, 5, 24), ms), 0, 0.19, 0, PI / 2); void k;
  oben(b, 0.445);
  b.collide(r * 1.7, r * 1.7, 0.45);
});

registerProp('tisch', (b) => {
  // params: w, d, h, top (Material der Platte)
  const w = b.p('w', 1.4), d = b.p('d', 0.8), h = b.p('h', 0.74), g = b.group, quer = nussQuer(b), top = b.p<string>('top', 'wood'), ms = messing(b), klein = Math.min(w, d) < 0.55, ein = klein ? 0.05 : 0.09;
  // Platte mit gefaster, nach unten eingezogener Kante
  const langX = w >= d, platte = top === 'wood' ? (langX ? quer : nuss(b)) : b.m(top);
  put(g, rbox(w, 0.022, d, platte, 0), 0, h - 0.011, 0); put(g, rbox(w - 0.02, 0.012, d - 0.02, ms, 0), 0, h - 0.027, 0); put(g, rbox(w - 0.05, 0.016, d - 0.05, platte, 0), 0, h - 0.041, 0);
  // Zarge, bei Arbeitstischen mit Schublade
  const zh = Math.min(0.085, h * 0.16), zy = h - 0.049 - zh / 2, zw = w - ein * 2, zd = d - ein * 2;
  for (const s of [-1, 1]) { put(g, rbox(zw, zh, 0.02, quer, 0), 0, zy, s * (zd / 2)); put(g, rbox(0.02, zh, zd, quer, 0), s * (zw / 2), zy, 0); }
  if (h > 0.7 && w > 1.1 && d > 0.55) for (const s of [-1, 1]) { put(g, rbox(Math.min(0.5, zw * 0.42), zh - 0.018, 0.012, quer, 0), s * zw * 0.23, zy, zd / 2 + 0.013); rund(g, 0.011, 0.02, ms, s * zw * 0.23, zy, zd / 2 + 0.027, true); }
  const raus = klein ? 0.02 : 0.045;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bein(b, g, [sx * (zw / 2 - 0.02), h - 0.05, sz * (zd / 2 - 0.02)], [sx * (zw / 2 + raus), 0, sz * (zd / 2 + raus * 0.7)], klein ? 0.021 : 0.028);
  if (w > 1.5) { stab(g, [-zw / 2 - 0.01, h * 0.3, 0], [zw / 2 + 0.01, h * 0.3, 0], 0.013, nuss(b)); for (const s of [-1, 1]) stab(g, [s * (zw / 2 + 0.018), h * 0.3, -zd / 2], [s * (zw / 2 + 0.018), h * 0.3, zd / 2], 0.013, nuss(b)); }
  oben(b, h);
  b.collide(w, d, h);
});

/** Kasten ohne Rückwand und Boden: im Regal sieht sie niemand, bei hunderten Bänden spart das ein Drittel der Dreiecke. */
let ruecken4: THREE.BufferGeometry | null = null;
function band(w: number, h: number, d: number, m: THREE.Material): THREE.Mesh {
  if (!ruecken4) { ruecken4 = new THREE.BoxGeometry(1, 1, 1); const i = [...(ruecken4.index as THREE.BufferAttribute).array]; ruecken4.setIndex([...i.slice(0, 18), ...i.slice(24, 30)]); ruecken4.clearGroups(); }
  const o = new THREE.Mesh(ruecken4, m); o.scale.set(w, h, d); return o;
}
/** Eine Reihe Ordner, Bandkartons oder Bücher von x0 bis x1 auf Höhe y. Vorderkante bei z. */
function fuellung(b: PropBuild, art: string, r: () => number, x0: number, x1: number, y: number, tief: number, z: number, frei: number): void {
  const g = b.group, farben = art === 'akten' ? ['petrol', 'brown', 'black'] : [['orange', 'brown', 'petrol'], ['petrol', 'sun', 'brown'], ['coral', 'brown', 'orange']][b.id.length ? b.id.charCodeAt(b.id.length - 1) % 3 : 0], papier = b.m({ color: 'paper' }), ms = messing(b);
  /** Schild auf dem Rücken: nur eine Fläche, dahinter sieht niemand. */
  const schild = (w: number, h: number, m: THREE.Material, x: number, yy: number, zz: number): void => { put(g, new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), x, yy, zz); };
  let x = x0, farbe = farben[Math.floor(r() * farben.length)];
  while (x < x1 - 0.05) {
    if (r() < 0.07) { x += 0.05 + r() * 0.08; continue; }
    if (r() > 0.55) farbe = farben[Math.floor(r() * farben.length)]; // gleiche Farben stehen oft beisammen
    if (art === 'akten') {
      // Ordner: Rückenschild und Griffloch mit Metallring
      const bw = r() > 0.35 ? 0.074 : 0.05, bh = Math.min(0.31, frei - 0.03);
      if (x + bw > x1) break;
      const m = glatt(b, farbe, 0.7), schief = r() > 0.93 && x + bw + 0.05 < x1 ? 0.12 : 0;
      put(g, band(bw - 0.003, bh, tief, m), x + bw / 2 + schief * bh * 0.5, y + bh / 2, z - tief / 2, 0, 0, -schief);
      if (!schief) { schild(bw * 0.72, bh * 0.42, papier, x + bw / 2, y + bh * 0.62, z + 0.0012); schild(bw * 0.72, 0.01, m, x + bw / 2, y + bh * 0.76, z + 0.0016); put(g, new THREE.Mesh(new THREE.RingGeometry(0.008, 0.014, 8), ms), x + bw / 2, y + bh * 0.2, z + 0.001); }
      x += bw + schief * bh;
    } else if (r() < 0.1 && x + 0.28 < x1) {
      // Liegender Stapel mit einer Spule obenauf
      const n = 2 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) put(g, rbox(0.262, 0.026, Math.min(tief, 0.26), glatt(b, farben[Math.floor(r() * farben.length)], 0.75), 0), x + 0.135, y + 0.014 + i * 0.028, z - 0.13, 0, (r() - 0.5) * 0.12);
      for (const [q, dy, m] of [[0.1, 0.005, ms], [0.085, 0.013, glatt(b, 'brown', 0.75)], [0.1, 0.021, ms]] as const) rund(g, q, 0.005, m, x + 0.135, y + n * 0.028 + dy, z - 0.13, false, 12);
      x += 0.28;
    } else {
      // Bandkarton: Etikett mit Farbstreifen
      const bw = 0.03 + (r() > 0.6 ? 0.012 : 0), bh = Math.min(r() > 0.25 ? 0.27 : 0.19, frei - 0.03), zurueck = r() * 0.02;
      if (x + bw > x1) break;
      put(g, band(bw - 0.002, bh, Math.min(tief, 0.27), glatt(b, farbe, 0.75)), x + bw / 2, y + bh / 2, z - zurueck - Math.min(tief, 0.27) / 2);
      if (r() > 0.2) schild(bw * 0.8, bh * (0.3 + r() * 0.35), papier, x + bw / 2, y + bh * 0.55, z - zurueck + 0.0012);
      x += bw;
    }
  }
}

registerProp('regal', (b) => {
  /** Regalwand in Nussbaum mit Messingstützen. params: w, h, d, fill ('baender' | 'akten' | 'leer') */
  const w = b.p('w', 1.0), h = b.p('h', 1.9), d = b.p('d', 0.34), fill = b.p<string>('fill', 'baender'), g = b.group, holz = nuss(b), quer = holz, ms = messing(b), r = rng(b.id + w);
  for (const s of [-1, 1]) { put(g, rbox(0.032, h - 0.06, d, holz, 0), s * (w / 2 - 0.016), 0.06 + (h - 0.06) / 2, 0); put(g, rbox(0.034, 0.012, d + 0.004, ms, 0), s * (w / 2 - 0.016), 0.066, 0); }
  put(g, rbox(w - 0.05, 0.06, d - 0.06, holz, 0), 0, 0.03, -0.01);
  put(g, rbox(w - 0.06, h - 0.08, 0.012, holz, 0), 0, h / 2 + 0.03, -d / 2 + 0.008);
  put(g, rbox(w + 0.03, 0.032, d + 0.02, quer, 0), 0, h - 0.016, 0.004);
  const ebenen = Math.max(2, Math.round(h / 0.42)), schritt = (h - 0.13) / ebenen;
  for (let i = 0; i < ebenen; i++) {
    const y = 0.085 + i * schritt;
    put(g, rbox(w - 0.064, 0.024, d - 0.03, quer, 0), 0, y, 0.0); put(g, rbox(w - 0.064, 0.006, 0.004, ms, 0), 0, y, d / 2 - 0.014);
    if (fill !== 'leer') fuellung(b, fill, r, -w / 2 + 0.045, w / 2 - 0.045, y + 0.013, d * 0.74, d / 2 - 0.05, schritt - 0.02);
  }
  if (w > 1.3) put(g, rbox(0.022, h - 0.12, d - 0.04, holz, 0), 0, h / 2 + 0.02, 0);
  b.collide(w, d, h);
});

registerProp('kuechenzeile', (b) => {
  /** Küchenzeile: unten Lack mit Griffleisten, oben Schichtstoff und eine Glasvitrine. */
  const w = b.p('w', 2.4), g = b.group, lack = glatt(b, b.p('color', 'sky'), 0.4), front = glatt(b, 'cream', 0.4), holz = nussQuer(b), m = stahl(b), dunkel = glatt(b, 'black', 0.4), n = Math.round(w / 0.6), f = w / n;
  put(g, rbox(w - 0.04, 0.09, 0.5, dunkel, 0), 0, 0.045, -0.02); put(g, rbox(w, 0.77, 0.55, dunkel, 0), 0, 0.475, -0.005);
  for (const s of [-1, 1]) put(g, rbox(0.02, 0.78, 0.58, lack, 0), s * (w / 2 - 0.01), 0.48, 0);
  put(g, rbox(w + 0.03, 0.036, 0.61, holz, 0), 0, 0.882, 0); put(g, rbox(w + 0.034, 0.008, 0.614, m, 0), 0, 0.872, 0);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * f;
    put(g, rbox(f - 0.012, 0.148, 0.02, lack, 0), x, 0.775, 0.282); put(g, rbox(f - 0.012, 0.02, 0.034, holz, 0), x, 0.858, 0.284);
    if (i === n - 1) for (const y of [0.565, 0.4, 0.215]) { put(g, rbox(f - 0.012, y < 0.3 ? 0.21 : 0.155, 0.02, lack, 0), x, y, 0.282); griff(b, g, x, y + 0.045, 0.292, 0.14); }
    else { put(g, rbox(f - 0.012, 0.57, 0.02, lack, 0), x, 0.405, 0.282); put(g, rbox(f - 0.09, 0.49, 0.006, geflechtOderLack(b, i), 0), x, 0.405, 0.294); rund(g, 0.013, 0.024, messing(b), x + (i % 2 ? -1 : 1) * (f / 2 - 0.03), 0.6, 0.302, true); }
    griff(b, g, x, 0.79, 0.292, 0.14);
  }
  // Fliesenspiegel mit Bordüre
  put(g, rbox(w, 0.56, 0.012, b.m({ color: 'cream', pattern: 'tiles', patternColor: 'orange', patternScale: 0.6, roughness: 0.25 } as never), 0), 0, 1.18, -0.29);
  // Spüle: Rand, Becken, Rillen der Abtropffläche, Schwanenhals
  const sx = -w / 2 + 0.45, sp = put(g, new THREE.Group(), sx, 0.901, 0.02);
  put(sp, keder(0.44, 0.38, 0.06, 0.007, m)); put(sp, rbox(0.42, 0.004, 0.36, glatt(b, 'black', 0.3), 0), 0, 0.001, 0); rund(sp, 0.03, 0.006, m, 0, 0.004, 0, false, 16);
  put(sp, rbox(0.36, 0.006, 0.4, m, 0), 0.42, 0.001, 0); for (let i = 0; i < 7; i++) put(sp, rbox(0.32, 0.005, 0.01, m, 0), 0.42, 0.006, -0.15 + i * 0.05);
  rohr(sp, [[0, 0, -0.2], [0, 0.26, -0.2], [0, 0.26, -0.04], [0, 0.2, -0.03]], 0.011, m, 0.07, 9); dreh(sp, [[0.03, 0], [0.026, 0.02], [0.016, 0.03]], m, 0, 0, -0.2, 14);
  for (const s of [-1, 1]) { rund(sp, 0.012, 0.045, m, s * 0.09, 0.022, -0.2); for (let k = 0; k < 2; k++) put(sp, rbox(0.062, 0.012, 0.012, m, 0), s * 0.09, 0.05, -0.2, 0, k * (PI / 2) + 0.4, 0); rund(sp, 0.009, 0.006, glatt(b, s < 0 ? 'coral' : 'petrol'), s * 0.09, 0.059, -0.2); }
  for (let i = 0; i < 5; i++) dreh(g, [[0, 0.004], [0.06, 0.004], [0.095, 0.014], [0.098, 0.017], [0.06, 0.009]], i % 2 ? front : glatt(b, 'sun', 0.35), -w / 2 + 0.92, 0.906 + i * 0.008, -0.05, 20);
  // Geschirrtuch über der Griffleiste
  put(g, kissen(0.22, 0.32, 0.014, b.m({ color: 'cream', pattern: 'stripes', patternColor: 'coral', patternScale: 0.11, patternInObjectSpace: true, roughness: 1 } as never), { r: 0.006, bauch: 0.006 }), -w / 2 + 0.3, 0.7, 0.318);
  // Hängeschränke: Holzkorpus, Schiebetüren, in der Mitte Glas mit Gläsern dahinter
  put(g, rbox(w, 0.022, 0.34, holz, 0), 0, 2.02, -0.13); put(g, rbox(w, 0.022, 0.34, holz, 0), 0, 1.48, -0.13); put(g, rbox(w - 0.02, 0.54, 0.02, holz, 0), 0, 1.75, -0.28);
  for (let i = 0; i <= n; i++) put(g, rbox(0.02, 0.53, 0.33, nuss(b), 0), -w / 2 + 0.01 + (i * (w - 0.02)) / n, 1.75, -0.13);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * f;
    if (i === 1) {
      put(g, rbox(f - 0.03, 0.012, 0.26, holz, 0), x, 1.76, -0.14);
      for (const [y, c] of [[1.492, 'orange'], [1.767, 'petrol']] as const) for (let k = 0; k < 5; k++) dreh(g, [[0, 0.003], [0.024, 0.003], [0.036, 0.075], [0.033, 0.075]], glatt(b, k % 2 ? c : 'cream', 0.3), x - 0.2 + k * 0.1, y, -0.09, 10);
      put(g, rbox(f - 0.026, 0.5, 0.005, b.m('glass'), 0), x, 1.75, 0.02); for (const s of [-1, 1]) rund(g, 0.017, 0.006, messing(b), x + s * (f / 2 - 0.06), 1.75, 0.025, true);
    } else { put(g, rbox(f - 0.026, 0.506, 0.016, front, 0), x, 1.75, 0.028); put(g, rbox(f - 0.026, 0.02, 0.022, holz, 0), x, 1.51, 0.032); rund(g, 0.02, 0.006, holz, x + (i ? -1 : 1) * (f / 2 - 0.06), 1.75, 0.037, true); }
  }
  oben(b, 0.9, 0.05);
  b.collide(w, 0.6, 2.05);
});
function geflechtOderLack(b: PropBuild, i: number): THREE.Material { return i ? glatt(b, 'cream', 0.4) : geflecht(b); }

registerProp('kuehlschrank', (b) => {
  // Bauchiger Kühlschrank mit Hebelgriff und Chromleiste
  const g = b.group, lack = glatt(b, b.p('color', 'mint'), 0.32), m = stahl(b), dunkel = gummi(b), r = rng(b.id);
  put(g, kissen(0.6, 1.46, 0.5, lack, { r: 0.075, bauch: 0 }), 0, 0.79, -0.04); put(g, rbox(0.54, 0.06, 0.46, dunkel, 0), 0, 0.035, -0.03);
  for (let i = 0; i < 9; i++) put(g, rbox(0.03, 0.03, 0.004, m, 0), -0.2 + i * 0.05, 0.035, 0.204);
  // Tür: eigene, leicht gewölbte Platte vor dunkler Dichtung
  put(g, rbox(0.55, 1.36, 0.02, dunkel, 0), 0, 0.79, 0.212); put(g, kissen(0.585, 1.42, 0.07, lack, { r: 0.034, bauch: 0.012, fein: 5 }), 0, 0.79, 0.25);
  put(g, rbox(0.5, 0.014, 0.012, m, 0), 0, 1.17, 0.297); put(g, rbox(0.5, 0.006, 0.01, m, 0), 0, 1.145, 0.297);
  for (const y of [1.36, 0.22]) rund(g, 0.013, 0.05, m, 0.296, y, 0.24);
  rohr(g, [[-0.235, 1.09, 0.29], [-0.235, 1.09, 0.34], [-0.235, 0.86, 0.34], [-0.235, 0.86, 0.29]], 0.012, m, 0.03); for (const y of [1.09, 0.86]) rund(g, 0.02, 0.012, m, -0.235, y, 0.293, true);
  put(g, rbox(0.15, 0.035, 0.008, m, 0), 0.13, 1.33, 0.299); put(g, rbox(0.13, 0.018, 0.01, glatt(b, 'coral'), 0), 0.13, 1.33, 0.3);
  const farben = ['coral', 'sun', 'petrol', 'orange'];
  for (let i = 0; i < 6; i++) { const z = put(g, new THREE.Group(), -0.12 + r() * 0.3, 0.62 + r() * 0.36, 0.2985, 0, 0, (r() - 0.5) * 0.3); if (i < 4) put(z, rbox(0.1, 0.13, 0.001, b.m({ color: i % 2 ? 'paper' : 'white' }), 0), 0, -0.05, 0); rund(z, 0.012, 0.008, glatt(b, farben[i % 4], 0.35), 0, 0, 0.004, true, 10); }
  put(g, b.sign(b.p('text', tr('Milch ist für\ndie Gäste!')), { width: 0.16, aspect: 1.3 }), 0.14, 1.03, 0.3015, 0, 0, 0.06);
  b.collide(0.62, 0.6, 1.55);
});

registerProp('karteischrank', (b) => {
  // Karteikasten mit vielen Schubladen, eine davon offen. params: w, h
  const w = b.p('w', 0.9), h = b.p('h', 1.3), d = 0.42, g = b.group, quer = nussQuer(b), papier = b.m({ color: 'paper' }), ms = messing(b), r = rng(b.id), sockel = 0.14, nx = Math.round(w / 0.18), ny = Math.round((h - sockel - 0.05) / 0.145), sy = (h - sockel - 0.05) / ny;
  put(g, rbox(w - 0.02, h - sockel, d - 0.03, glatt(b, 'black', 0.7), 0), 0, sockel + (h - sockel) / 2 - 0.01, -0.01);
  for (const s of [-1, 1]) put(g, rbox(0.028, h - sockel, d, nuss(b), 0), s * (w / 2 - 0.014), sockel + (h - sockel) / 2, 0);
  put(g, rbox(w + 0.03, 0.03, d + 0.03, quer, 0), 0, h - 0.015, 0.005); put(g, rbox(w, 0.03, d, quer, 0), 0, sockel, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) bein(b, g, [x * (w / 2 - 0.09), sockel, z * 0.14], [x * (w / 2 - 0.05), 0, z * 0.18], 0.022);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const fw = (w - 0.05) / nx, x = -w / 2 + 0.025 + (i + 0.5) * fw, y = sockel + 0.02 + (j + 0.5) * sy, raus = r() < 0.07 ? 0.16 + r() * 0.1 : r() < 0.2 ? 0.02 : 0, z = d / 2 + raus;
    put(g, rbox(fw - 0.01, sy - 0.01, 0.018 + raus, quer, 0), x, y, d / 2 - 0.004 + raus / 2);
    put(g, rbox(0.088, 0.044, 0.004, ms, 0), x, y + 0.024, z + 0.006); put(g, rbox(0.076, 0.03, 0.005, papier, 0), x, y + 0.024, z + 0.0065); put(g, ball(0.011, ms, 6), x, y - 0.03, z + 0.014);
    if (raus > 0.1) for (let k = 0; k < 9; k++) put(g, rbox(0.12, 0.09, 0.002, b.m({ color: k % 3 ? 'paper' : 'sun' }), 0), x, y + 0.055 + r() * 0.02, d / 2 + 0.015 + k * 0.016);
  }
  b.collide(w, d + 0.04, h);
});

registerProp('postfaecher', (b) => {
  // Fächer für die Nummern, in einigen steckt noch Post. params: w, h
  const w = b.p('w', 1.0), h = b.p('h', 0.7), d = 0.2, g = b.group, r = rng(b.id), holz = nuss(b), quer = nussQuer(b), ms = messing(b), nx = Math.round(w / 0.125), ny = Math.round(h / 0.14), farben = ['paper', 'cream', 'sun', 'coral', 'white'];
  put(g, rbox(w, h, 0.012, b.m({ color: 'brown', roughness: 0.9 } as never), 0), 0, 0, 0.006);
  for (let i = 1; i < nx; i++) put(g, rbox(0.009, h, d - 0.012, holz, 0), -w / 2 + (i * w) / nx, 0, d / 2 - 0.004);
  for (let j = 1; j < ny; j++) put(g, rbox(w, 0.009, d - 0.01, quer, 0), 0, -h / 2 + (j * h) / ny, d / 2 - 0.004);
  for (const s of [-1, 1]) { put(g, rbox(0.028, h + 0.056, d + 0.014, holz, 0), s * (w / 2 + 0.014), 0, d / 2); put(g, rbox(w + 0.09, 0.028, d + 0.024, quer, 0), 0, s * (h / 2 + 0.014), d / 2 + 0.004); }
  put(g, rbox(w + 0.094, 0.006, 0.006, ms, 0), 0, h / 2 + 0.014, d + 0.018);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = -w / 2 + ((i + 0.5) * w) / nx, y = -h / 2 + (j * h) / ny;
    put(g, rbox(0.042, 0.016, 0.003, ms, 0), x, y + (j ? 0 : 0.002), d + 0.001);
    if (r() < 0.12) { rund(g, 0.006, 0.02, ms, x, y + 0.115, d - 0.02, true, 6); put(g, rbox(0.026, 0.05, 0.007, glatt(b, 'orange'), 0), x, y + 0.08, d - 0.006, 0, 0, 0.06); } // Schlüssel mit Anhänger
    for (let k = Math.floor(r() * 3.2); k > 0; k--) put(g, rbox(0.004, 0.08 + r() * 0.03, 0.15, b.m({ color: farben[Math.floor(r() * 5)] }), 0), x - 0.03 + k * 0.018, y + 0.055, d / 2 + 0.015, 0, 0, grad(-8 + r() * 5));
  }
});

registerProp('wandbrett', (b) => {
  // String-Regal: Brett in zwei Stahlleitern
  const w = b.p('w', 1.2), g = b.group, m = messing(b);
  put(g, rbox(w, 0.024, 0.24, nussQuer(b), 0), 0, 0.003, 0.125); put(g, rbox(w, 0.005, 0.003, m, 0), 0, 0.003, 0.246);
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.07); rohr(g, [[x, 0.16, 0.012], [x, -0.2, 0.012], [x, -0.012, 0.235], [x, 0.06, 0.235]], 0.0055, m, 0.02, 6); for (const y of [0.12, -0.16]) rund(g, 0.012, 0.012, m, x, y, 0.006, true, 10); }
});

registerProp('nachttisch', (b) => {
  // Klinik-Nachttisch: emailliertes Blech auf Rollen, Reling, offenes Fach
  const g = b.group, email = b.m({ color: 'clay', grime: 1.7, roughness: 0.42 } as never), lack = glatt(b, 'petrol'), m = stahl(b), dunkel = gummi(b);
  for (const s of [-1, 1]) put(g, rbox(0.014, 0.46, 0.36, email, 0), s * 0.193, 0.32, 0);
  put(g, rbox(0.38, 0.46, 0.012, email, 0), 0, 0.32, -0.174); for (const y of [0.095, 0.375]) put(g, rbox(0.374, 0.012, 0.34, email, 0), 0, y, 0);
  put(g, kissen(0.41, 0.022, 0.37, email, { r: 0.01, bauch: 0, fein: 1, grob: true }), 0, 0.562, 0); put(g, keder(0.38, 0.34, 0.03, 0.005, m), 0, 0.6, 0); for (const x of [-0.18, 0.18]) for (const z of [-0.15, 0.15]) stab(g, [x, 0.57, z], [x, 0.6, z], 0.004, m, 0.004, 5);
  put(g, kissen(0.365, 0.15, 0.03, lack, { r: 0.01, bauch: 0, fein: 1, grob: true }), 0, 0.465, 0.168); griff(b, g, 0, 0.485, 0.182, 0.1);
  // Im Fach: Emailleschale und gefaltetes Handtuch
  dreh(g, [[0, 0.004], [0.07, 0.004], [0.1, 0.05], [0.105, 0.052], [0.1, 0.045]], email, -0.06, 0.1, 0.03, 18); put(g, kissen(0.14, 0.05, 0.2, glatt(b, 'orange', 0.8), { r: 0.02, bauch: 0.006, fein: 1, grob: true }), 0.1, 0.126, 0.02);
  for (const x of [-0.17, 0.17]) for (const z of [-0.14, 0.14]) { stab(g, [x, 0.04, z], [x, 0.095, z], 0.008, m, 0.008, 6); rund(g, 0.024, 0.016, dunkel, x, 0.024, z).rotation.z = PI / 2; }
  if (b.p('glas', true)) { dreh(g, [[0, 0.004], [0.026, 0.004], [0.032, 0.1], [0.029, 0.1]], b.m('glass'), 0.09, 0.573, 0.02, 14); const x = -0.08, y = 0.58; dreh(g, [[0, 0.03], [0.012, 0.03], [0.016, 0.024], [0.016, 0], [0, 0]].reverse() as [number, number][], glatt(b, 'orange'), x, y - 0.004, 0.06, 12); put(g, rbox(0.1, 0.02, 0.05, glatt(b, 'orange'), 0), -0.07, 0.584, -0.03, 0, 0.4); }
  b.collide(0.4, 0.36, 0.6);
});

registerProp('rollwagen', (b) => {
  // Instrumentenwagen: Emaillewannen, Rohrgestell, Rollen in Gabeln
  const g = b.group, m = stahl(b), wanne = b.m({ color: 'clay', grime: 1.5, roughness: 0.4 } as never), blau = glatt(b, 'petrol', 0.4), dunkel = gummi(b), r = rng(b.id);
  for (const y of [0.25, 0.8]) { put(g, rbox(0.73, 0.012, 0.43, wanne, 0), 0, y, 0); for (const s of [-1, 1]) { put(g, rbox(0.73, 0.04, 0.008, wanne, 0), 0, y + 0.02, s * 0.215); put(g, rbox(0.008, 0.04, 0.43, wanne, 0), s * 0.365, y + 0.02, 0); } put(g, keder(0.74, 0.44, 0.03, 0.005, blau), 0, y + 0.041, 0); }
  for (const s of [-1, 1]) {
    rohr(g, [[s * 0.375, 0.09, -0.2], [s * 0.375, 0.98, -0.2], [s * 0.375, 0.98, 0.2], [s * 0.375, 0.09, 0.2]], 0.011, m, 0.08);
    for (const z of [-0.2, 0.2]) { for (const q of [-1, 1]) put(g, rbox(0.004, 0.06, 0.02, m, 0), s * 0.375 + q * 0.014, 0.055, z); rund(g, 0.035, 0.018, dunkel, s * 0.375, 0.035, z, false, 14).rotation.z = PI / 2; }
  }
  // Oben: Flaschen mit Stopfen, Nierenschale mit Besteck. Unten: Tuchstapel
  for (let i = 0; i < 5; i++) { const h = 0.09 + r() * 0.08, q = 0.02 + r() * 0.008, x = -0.29 + i * 0.075, z = (r() - 0.5) * 0.2; dreh(g, [[0, 0], [q, 0], [q, h * 0.62], [q * 0.4, h * 0.78], [q * 0.4, h]], glatt(b, ['brown', 'petrol', 'brown', 'clay'][i % 4], 0.22), x, 0.807, z, 12); rund(g, q * 0.5, 0.012, dunkel, x, 0.807 + h + 0.004, z, false, 8); put(g, rbox(q * 1.5, h * 0.3, 0.001, b.m({ color: 'paper' }), 0), x, 0.807 + h * 0.32, z + q); }
  const schale = dreh(g, [[0, 0.004], [0.06, 0.004], [0.085, 0.04], [0.09, 0.042], [0.085, 0.036]], m, 0.2, 0.807, 0.02, 20); schale.scale.x = 1.5; for (let i = 0; i < 3; i++) stab(g, [0.13 + i * 0.03, 0.82, -0.03], [0.21 + i * 0.03, 0.85, 0.1], 0.003, m, 0.003, 5);
  for (let i = 0; i < 4; i++) put(g, kissen(0.3, 0.035, 0.26, stoff(b, i % 2 ? 'cream' : 'clay', 'petrol'), { r: 0.016, bauch: 0.004, fein: 1, grob: true }), 0.1, 0.276 + i * 0.035, 0, 0, (r() - 0.5) * 0.12);
  b.collide(0.75, 0.45, 0.95);
});

registerProp('schminkplatz', (b) => {
  /** Schminktisch mit Lampenspiegel. Der Spiegel zeigt nichts, nur einen matten Schimmer. api.setText schreibt in den Belag. */
  const g = b.group, lack = glatt(b, 'orange', 0.45), hell = b.m({ color: 'clay', roughness: 0.45, grime: 1.3 } as never), ms = messing(b), quer = nussQuer(b), broken = b.p('broken', false), r = rng(b.id);
  put(g, kissen(1.32, 0.045, 0.48, quer, { r: 0.018, bauch: 0, fein: 1, grob: true }), 0, 0.762, 0.24); put(g, rbox(1.24, 0.004, 0.38, hell, 0), 0, 0.786, 0.235);
  for (const s of [-1, 1]) {
    put(g, rbox(0.32, 0.55, 0.42, nuss(b), 0.01), s * 0.48, 0.46, 0.22);
    for (let i = 0; i < 3; i++) { const y = 0.285 + i * 0.176; put(g, kissen(0.285, 0.162, 0.022, lack, { r: 0.008, bauch: 0, fein: 1, grob: true }), s * 0.48, y, 0.436); rund(g, 0.02, 0.006, ms, s * 0.48, y, 0.449, true, 14); rund(g, 0.01, 0.02, ms, s * 0.48, y, 0.456, true, 10); }
    for (const x of [-1, 1]) for (const z of [0.06, 0.38]) bein(b, g, [s * 0.48 + x * 0.12, 0.19, z], [s * 0.48 + x * 0.14, 0, z + (z > 0.2 ? 0.02 : -0.01)], 0.018);
  }
  // Spiegel mit runden Ecken in lackiertem Rahmen, Birnen in Messingfassungen
  put(g, kissen(1.22, 0.96, 0.05, lack, { r: 0.022, bauch: 0, fein: 1, grob: true }), 0, 1.4, 0.026); put(g, keder(0.955, 0.755, 0.05, 0.009, ms), 0, 1.4, 0.053).rotation.x = PI / 2;
  put(g, rbox(0.94, 0.74, 0.012, b.m({ color: 'sky', roughness: 0.2, metalness: 0.85, grime: 1.5 } as never), 0), 0, 1.4, 0.052);
  if (broken) for (let i = 0; i < 11; i++) { const a = i * 0.57 + r() * 0.3, l = 0.16 + r() * 0.22, m2 = glatt(b, 'black'); const x = 0.1 + Math.cos(a) * l * 0.5, y = 1.45 + Math.sin(a) * l * 0.5; stab(g, [0.1, 1.45, 0.06], [x, y, 0.06], 0.0022, m2, 0.0022, 3); stab(g, [x, y, 0.06], [0.1 + Math.cos(a + 0.18) * l, 1.45 + Math.sin(a + 0.18) * l * 0.85, 0.06], 0.0016, m2, 0.0016, 3); }
  const birne: [number, number][] = [[0.012, 0], [0.014, 0.012], [0.034, 0.036], [0.036, 0.05], [0.026, 0.07], [0, 0.079]];
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const y = 1.05 + i * 0.175, tot = broken && !((i + (s > 0 ? 1 : 0)) % 3);
    const sockel = put(g, new THREE.Group(), s * 0.545, y, 0.05, PI / 2); dreh(sockel, [[0.032, 0], [0.03, 0.006], [0.018, 0.01], [0.016, 0.022]], ms, 0, 0, 0, 8);
    if (!tot) schein(b, g, { color: 'sun', emissive: 'sun', emissiveIntensity: 1.9, grime: 0 } as never, { color: 'cream', grime: 0.4, roughness: 0.3 } as never, (m, z) => { dreh(z, birne, m, s * 0.545, y, 0.07, 8).rotation.x = PI / 2; });
  }
  const writing = put(g, part('schrift'), 0, 1.4, 0.066);
  let text: THREE.Mesh | null = null;
  b.api('setText', ((t: string) => { if (!text) text = put(writing, b.sign(t, { width: 0.8, aspect: 2.4, bg: '#8fb0bb', fg: '#a02c1c', font: '"Segoe Script", "Comic Sans MS", cursive' })); text.visible = !!t; text.userData.setText(t); }) as never);
  if (b.p('text', '')) (b.inst.api.setText as unknown as (t: string) => void)(b.p('text', ''));
  // Tiegel, Flakons mit Kugelstopfen, Lippenstifte, Pinsel im Glas
  const farben = ['coral', 'petrol', 'lilac', 'orange', 'sun', 'brown'];
  for (let i = 0; i < 9; i++) {
    const x = -0.56 + (i / 8) * 1.1 + (r() - 0.5) * 0.05, z = 0.1 + r() * 0.16, m = glatt(b, farben[i % 6], 0.3), art = i % 3, y = 0.788;
    if (art === 0) { const h = 0.07 + r() * 0.05; dreh(g, [[0, 0], [0.024, 0], [0.028, h * 0.4], [0.02, h * 0.75], [0.008, h * 0.85], [0.008, h]], m, x, y, z, 8); put(g, ball(0.013, ms, 6), x, y + h + 0.008, z); }
    else if (art === 1) { dreh(g, [[0, 0], [0.034, 0], [0.036, 0.022], [0.03, 0.028]], hell, x, y, z, 10); dreh(g, [[0.037, 0.024], [0.037, 0.036], [0.028, 0.042], [0, 0.042]], m, x, y, z, 10); }
    else { rund(g, 0.01, 0.045, glatt(b, 'black', 0.3), x, y + 0.022, z, false, 10); rund(g, 0.0085, 0.02, ms, x, y + 0.054, z, false, 10); rund(g, 0.007, 0.016, glatt(b, 'coral', 0.4), x, y + 0.07, z, false, 8); }
  }
  dreh(g, [[0, 0], [0.036, 0], [0.04, 0.085], [0.036, 0.085]], glatt(b, 'petrol', 0.3), 0.42, 0.788, 0.34, 14); for (let i = 0; i < 5; i++) { const a = i * 1.26, x = 0.42 + Math.cos(a) * 0.045, z = 0.34 + Math.sin(a) * 0.045; stab(g, [0.42 + Math.cos(a) * 0.015, 0.8, 0.34 + Math.sin(a) * 0.015], [x, 0.93, z], 0.0035, i % 2 ? ms : nuss(b), 0.0035, 5); put(g, capsule(0.009, 0.02, glatt(b, 'brown', 0.9)), x + Math.cos(a) * 0.004, 0.945, z + Math.sin(a) * 0.004); }
  dreh(g, [[0, 0.004], [0.055, 0.004], [0.062, 0.018], [0.058, 0.02], [0, 0.014]], hell, 0.12, 0.788, 0.36, 18); stab(g, [-0.2, 0.795, 0.4], [-0.04, 0.796, 0.35], 0.006, nuss(b)); put(g, kissen(0.09, 0.022, 0.045, nuss(b), { r: 0.01, bauch: 0.002, fein: 1, grob: true }), -0.25, 0.8, 0.415, 0, 0.3);
  b.collide(1.3, 0.5, 1.9, { cz: 0.25 });
});

registerProp('garderobe', (b) => {
  // Bugholz-Garderobe mit geschwungenen Haken, Mantel, Schal und Hut
  const g = b.group, holz = nuss(b), ms = messing(b);
  dreh(g, [[0.03, 0.12], [0.034, 0.16], [0.026, 0.24], [0.023, 1.0], [0.028, 1.45], [0.024, 1.7], [0.034, 1.73], [0.028, 1.77], [0, 1.79]], holz, 0, 0, 0, 12);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + 0.4, c = Math.cos(a), s = Math.sin(a), p = (r: number, y: number): [number, number, number] => [c * r, y, s * r];
    rohr(g, [p(0.02, 0.34), p(0.13, 0.27), p(0.13, 0.08), p(0.25, 0.012)], 0.014, holz, 0.09); put(g, ball(0.02, gummi(b), 8), c * 0.25, 0.014, s * 0.25);
    rohr(g, [p(0.02, 1.46), p(0.13, 1.44), p(0.15, 1.62), p(0.22, 1.68)], 0.011, holz, 0.08); put(g, ball(0.018, ms, 8), c * 0.22, 1.68, s * 0.22);
  }
  dreh(g, [[0.1, 0.262], [0.112, 0.27], [0.1, 0.278]], ms, 0, 0, 0, 20);
  if (b.p('coat', true)) {
    const tuch = cord(b, b.p('color', 'brown')), a = 0.4, x = Math.cos(a) * 0.13, z = Math.sin(a) * 0.13, m = put(g, new THREE.Group(), x, 1.44, z, 0, PI / 2 - a, 0);
    // Mantel an der Schlaufe: schmale Schultern, unten fallen Falten
    const f = new THREE.CylinderGeometry(0.075, 0.2, 0.98, 24, 5, true), p = f.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const w = Math.atan2(p.getZ(i), p.getX(i)), t = 0.5 - p.getY(i) / 0.98, q = 1 + Math.sin(w * 7) * 0.13 * t; p.setXYZ(i, p.getX(i) * q, p.getY(i), p.getZ(i) * q * 0.5); }
    f.computeVertexNormals();
    put(m, new THREE.Mesh(f, tuch), 0, -0.49, 0.02); put(m, ball(0.076, tuch, 12), 0, -0.01, 0.02).scale.set(1, 0.5, 0.55);
    for (const s of [-1, 1]) put(m, capsule(0.042, 0.52, tuch), s * 0.145, -0.38, 0.03, 0, 0, s * 0.12);
    for (let i = 0; i < 4; i++) rund(m, 0.012, 0.008, ms, 0.02, -0.2 - i * 0.14, 0.075 + i * 0.009, true, 8);
    for (const s of [-1, 1]) put(m, kissen(0.05, 0.62, 0.02, stoff(b, 'coral', 'cream'), { r: 0.009, bauch: 0.003 }), s * 0.045, -0.3, 0.085 + 0.006 * s, grad(-4), 0, s * -0.04);
    const h = put(g, new THREE.Group(), -Math.cos(a) * 0.2, 1.7, -Math.sin(a) * 0.2, 0.1, 0, 0.16), filz = glatt(b, 'petrol', 1); dreh(h, [[0.17, 0.006], [0.172, 0], [0.1, 0.004], [0.092, 0.03], [0.086, 0.1], [0.06, 0.118], [0, 0.104]], filz, 0, 0, 0, 22); dreh(h, [[0.097, 0.008], [0.094, 0.036]], glatt(b, 'black', 0.8), 0, 0, 0, 22);
  }
  b.collide(0.4, 0.4, 1.75);
});

registerProp('textpult', (b) => {
  // Notenständer mit dem Satz, der nachgesprochen wird. api.setText
  const g = b.group, m = stahl(b), ms = messing(b), dunkel = glatt(b, 'black', 0.55);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + PI / 2, c = Math.cos(a), s = Math.sin(a); rohr(g, [[c * 0.012, 0.3, s * 0.012], [c * 0.1, 0.17, s * 0.1], [c * 0.21, 0.014, s * 0.21]], 0.009, m, 0.06); put(g, ball(0.014, gummi(b), 8), c * 0.21, 0.014, s * 0.21); }
  rund(g, 0.015, 0.52, m, 0, 0.42, 0, false, 12); rund(g, 0.01, 0.5, m, 0, 0.84, 0, false, 10); dreh(g, [[0.014, 0], [0.022, 0.006], [0.022, 0.04], [0.014, 0.048]], dunkel, 0, 0.66, 0, 14); rund(g, 0.007, 0.05, ms, 0.035, 0.684, 0).rotation.z = PI / 2;
  const top = put(g, new THREE.Group(), 0, 1.12, 0, grad(-25));
  put(top, rbox(0.48, 0.35, 0.012, nussQuer(b), 0), 0, 0, 0.002); put(top, keder(0.485, 0.355, 0.012, 0.005, ms), 0, 0, 0.004).rotation.x = PI / 2;
  put(top, rbox(0.48, 0.014, 0.055, nussQuer(b), 0), 0, -0.172, 0.03); put(top, rbox(0.48, 0.026, 0.006, ms, 0), 0, -0.162, 0.057);
  put(top, rbox(0.06, 0.16, 0.02, dunkel, 0), 0, -0.03, -0.012); rund(top, 0.018, 0.09, ms, 0, -0.06, -0.03).rotation.z = PI / 2;
  for (const s of [-1, 1]) { put(top, rbox(0.03, 0.012, 0.01, ms, 0), s * 0.13, 0.158, 0.014); } // Blattklemmen
  const t = put(top, b.sign(b.p('text', ''), { width: 0.4, aspect: 1.5 }), 0, 0.01, 0.012);
  b.anchor('text', t);
  b.api('setText', ((s: string) => t.userData.setText(s)) as never);
  b.collide(0.3, 0.3, 1.3);
});

registerProp('papierkorb', (b) => {
  // Gelochter Blechkorb mit Bördelrand, daneben ein Blatt, das nicht getroffen hat
  const g = b.group, r = rng(b.id), lack = glatt(b, b.p('color', 'orange'), 0.5), papier = b.m({ color: 'paper', roughness: 1, flat: true } as never), dunkel = glatt(b, 'black', 0.8);
  dreh(g, [[0, 0.006], [0.105, 0.006], [0.112, 0], [0.118, 0.012], [0.148, 0.29], [0.156, 0.304], [0.156, 0.314], [0.148, 0.318], [0.142, 0.306], [0.12, 0.05]], lack, 0, 0, 0, 22);
  rund(g, 0.139, 0.004, dunkel, 0, 0.26, 0, false, 18);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 18; i++) { const a = ((i + (j % 2) * 0.5) / 18) * PI * 2, y = 0.09 + j * 0.05, q = 0.1185 + ((y - 0.012) / 0.278) * 0.03; const l = put(g, rbox(0.012, 0.028, 0.002, dunkel, 0), Math.sin(a) * q, y, Math.cos(a) * q, 0, a, 0); l.rotation.order = 'YXZ'; l.rotation.x = 0.107; }
  const knuell = (x: number, y: number, z: number, q: number): void => { const k = new THREE.IcosahedronGeometry(q, 1), p = k.getAttribute('position'), nr = new Map<string, number>(); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join(); let f = nr.get(key); if (f === undefined) nr.set(key, (f = 0.72 + r() * 0.4)); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } k.computeVertexNormals(); put(g, new THREE.Mesh(k, papier), x, y, z, r() * 3, r() * 3); };
  for (let i = 0; i < 6; i++) { const a = i * 1.1; knuell(Math.cos(a) * 0.07, 0.29 + r() * 0.03, Math.sin(a) * 0.07, 0.045 + r() * 0.012); }
  knuell(0.25, 0.034, 0.1, 0.042);
});

registerProp('standascher', (b) => {
  const g = b.group, ms = messing(b), dunkel = glatt(b, 'black', 0.4);
  dreh(g, [[0.15, 0], [0.152, 0.01], [0.13, 0.022], [0.05, 0.035], [0.02, 0.06], [0.013, 0.1], [0.013, 0.26], [0.022, 0.275], [0.026, 0.29], [0.022, 0.305], [0.013, 0.32], [0.013, 0.5], [0.03, 0.54], [0.09, 0.565], [0.122, 0.595], [0.128, 0.62], [0.122, 0.628], [0.112, 0.618], [0.1, 0.6]], ms, 0, 0, 0, 24);
  rund(g, 0.108, 0.006, dunkel, 0, 0.603, 0, false, 20); rohr(g, [[-0.1, 0.61, 0], [-0.1, 0.72, 0], [0.1, 0.72, 0], [0.1, 0.61, 0]], 0.005, ms, 0.08, 6); put(g, ball(0.012, ms, 8), 0, 0.722, 0);
  for (let i = 0; i < 5; i++) { const a = i * 1.9, x = Math.cos(a) * 0.055, z = Math.sin(a) * 0.055, k = put(g, new THREE.Group(), x, 0.616, z, 0.9, i, 0.5); rund(k, 0.005, 0.03, b.m({ color: 'paper' }), 0, 0.01, 0, false, 6); rund(k, 0.0052, 0.016, glatt(b, 'orange', 0.8), 0, -0.012, 0, false, 6); }
  b.collide(0.26, 0.26, 0.65);
});

registerProp('heizkoerper', (b) => {
  // Gussradiator: gerundete Glieder, Ventil mit gerippter Kappe
  const w = b.p('w', 1.0), h = b.p('h', 0.6), g = b.group, m = b.m({ color: 'cream', grime: 1.5, roughness: 0.45 } as never), n = Math.round(w / 0.062), ms = messing(b);
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n); for (const z of [0.05, 0.11]) { rund(g, 0.02, h - 0.06, m, x, 0.12 + h / 2, z, false, 7); } for (const y of [0.15, 0.09 + h]) rund(g, 0.028, 0.12, m, x, y, 0.08, true, 8); }
  for (const s of [-1, 1]) rund(g, 0.026, 0.02, m, s * (w / 2 + 0.008), 0.15, 0.08).rotation.z = PI / 2;
  rohr(g, [[w / 2, 0.09 + h, 0.08], [w / 2 + 0.08, 0.09 + h, 0.08], [w / 2 + 0.08, 0, 0.08]], 0.012, m, 0.03); dreh(g, [[0.026, 0], [0.024, 0.006], [0.014, 0.01]], m, w / 2 + 0.08, 0, 0.08, 14);
  const v = put(g, new THREE.Group(), w / 2 + 0.05, 0.09 + h, 0.08); rund(v, 0.017, 0.05, ms, 0, 0, 0).rotation.z = PI / 2; const k = put(v, new THREE.Group(), 0.0, 0.0, 0.02, PI / 2); dreh(k, [[0.02, 0], [0.028, 0.006], [0.027, 0.036], [0.018, 0.044], [0, 0.044]], glatt(b, 'black', 0.5), 0, 0, 0, 14, 8);
  b.collide(w, 0.16, h + 0.15, { cz: 0.08 });
});

registerProp('schirmstaender', (b) => {
  // Keramikrohr mit umlaufenden Ringen, darin Stockschirme mit gerollten Bahnen
  const g = b.group, r = rng(b.id), glasur = glatt(b, 'orange', 0.35), farben = ['petrol', 'coral', 'brown', 'sun'];
  dreh(g, [[0, 0.004], [0.1, 0.004], [0.106, 0], [0.112, 0.02], [0.108, 0.1], [0.114, 0.11], [0.108, 0.12], [0.112, 0.24], [0.119, 0.25], [0.112, 0.26], [0.118, 0.38], [0.125, 0.39], [0.118, 0.4], [0.122, 0.45], [0.13, 0.46], [0.122, 0.468], [0.112, 0.458]], glasur, 0, 0, 0, 24); rund(g, 0.113, 0.004, glatt(b, 'black', 0.8), 0, 0.43, 0, false, 18);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + r() * 0.6, s = put(g, new THREE.Group(), Math.cos(a) * 0.045, 0.1, Math.sin(a) * 0.045, Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14); s.rotation.y = r() * 0.4;
    dreh(s, [[0.012, 0.05], [0.03, 0.3], [0.034, 0.55], [0.02, 0.66], [0.008, 0.68]], glatt(b, farben[i], 0.95), 0, 0, 0, 12, 7); rund(s, 0.033, 0.014, messing(b), 0, 0.5, 0, false, 12); rund(s, 0.007, 0.12, nuss(b), 0, 0.73, 0, false, 8);
    rohr(s, [[0, 0.78, 0], [0, 0.86, 0], [0.07, 0.86, 0], [0.07, 0.8, 0]], 0.009, nuss(b), 0.034);
  }
});

registerProp('kiste', (b) => {
  // Transportkiste aus genagelten Brettern: Eckleisten, Deckel mit Spalt, Stahlband, Seilgriffe
  const w = b.p('w', 0.5), h = b.p('h', 0.4), d = b.p('d', 0.4), g = b.group, holz = b.p<string>('color', 'wood') === 'wood' ? nussQuer(b) : glatt(b, b.p('color', 'wood'), 0.8), leiste = nuss(b), m = stahl(b), dunkel = gummi(b), n = Math.max(2, Math.round(h / 0.12)), r = rng(b.id + w);
  put(g, rbox(w - 0.05, h - 0.03, d - 0.05, dunkel, 0), 0, h / 2 - 0.01, 0);
  for (let i = 0; i < n; i++) { const e = (h - 0.03) / n, y = e * (i + 0.5) + 0.004; for (const s of [-1, 1]) { put(g, rbox(w - 0.02, e - 0.007, 0.014, holz, 0), 0, y, s * (d / 2 - 0.018), 0, 0, (r() - 0.5) * 0.008); put(g, rbox(0.014, e - 0.007, d - 0.02, holz, 0), s * (w / 2 - 0.018), y, 0); } }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { put(g, rbox(0.045, h - 0.025, 0.012, leiste, 0), x * (w / 2 - 0.0225), h / 2 - 0.0125, z * (d / 2 - 0.006)); for (const y of [0.05, h * 0.5, h - 0.075]) rund(g, 0.004, 0.003, m, x * (w / 2 - 0.022), y, z * (d / 2 + 0.001), true, 6); }
  const bretter = Math.max(2, Math.round(d / 0.13)); for (let i = 0; i < bretter; i++) { const e = d / bretter; put(g, rbox(w, 0.016, e - 0.006, holz, 0), 0, h - 0.009, -d / 2 + e * (i + 0.5), 0, (r() - 0.5) * 0.012); }
  for (const s of [-1, 1]) { put(g, rbox(0.022, 0.003, d + 0.006, m, 0), s * w * 0.26, h, 0); for (const z of [-1, 1]) put(g, rbox(0.022, h * 0.3, 0.003, m, 0), s * w * 0.26, h * 0.85, z * (d / 2 + 0.001)); }
  for (const s of [-1, 1]) rohr(g, [[s * (w / 2 - 0.01), h * 0.66, -0.06], [s * (w / 2 + 0.03), h * 0.5, -0.045], [s * (w / 2 + 0.03), h * 0.5, 0.045], [s * (w / 2 - 0.01), h * 0.66, 0.06]], 0.008, b.m({ color: 'cream', roughness: 1, grime: 1.4 } as never), 0.03, 5);
  b.collide(w, d, h);
});
