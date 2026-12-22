import * as THREE from 'three';
import { ball, cyl, label, put, rbox } from '../build/shapes';
import { blende, gedreht, lack, ring, schrauben, stahl } from './geraet';
import { registerProp } from './registry';
import { rod } from './rooms2';

/** Bauteile der Fassade und des Vorplatzes. Ursprung an der Wand am Boden, +Z zeigt zur Straße. Alle kommen über die `sammlung` des Vorplatzes ins Bild und teilen sich deshalb wenige Lacke (`lack`): Jede weitere Farbe kostet dort einen Zeichenaufruf. */

registerProp('fassadenband', (b) => {
  /** Klinkersockel mit Abdeckung und darüber drei umlaufende Farbstreifen. params: w */
  const w = b.p('w', 4), klinker = b.m({ color: 'brown', pattern: 'ziegel', patternColor: 'black', grime: 1.4 } as never), stein = lack(b, 'clay');
  put(b.group, rbox(w, 0.27, 0.05, klinker, 0), 0, 0.135, 0.025);
  put(b.group, rbox(w, 0.035, 0.075, stein, 0), 0, 0.285, 0.035);
  ['brown', 'coral', 'sun'].forEach((c, k) => put(b.group, rbox(w, 0.062, 0.008, lack(b, c), 0), 0, 0.4 + k * 0.074, 0.002));
});

registerProp('markise', (b) => {
  /** Kurz ausgefahrene Fenstermarkise mit gestreiftem Tuch und Volant. Bleibt so flach, dass man von der Straße unter ihr durch ins Fenster sieht. params: w, y, color */
  const w = b.p('w', 2.0), y = b.p('y', 2.56), bunt = lack(b, b.p('color', 'coral')), hell = lack(b, 'cream'), blech = lack(b, 'brown');
  const n = Math.round(w / 0.16) | 1, s = w / n, tief = 0.36, fall = 0.17, lang = Math.hypot(tief - 0.08, fall), neigung = Math.atan2(fall, tief - 0.08);
  put(b.group, rbox(w + 0.1, 0.11, 0.12, blech, 0.012), 0, y, 0.06);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * s, tuch = i % 2 ? hell : bunt;
    put(b.group, rbox(s, 0.006, lang, tuch, 0), x, y - fall / 2, 0.08 + (tief - 0.08) / 2, neigung);
    put(b.group, rbox(s, 0.075, 0.006, tuch, 0), x, y - fall - 0.045, tief);
    put(b.group, cyl(s / 2, s / 2, 0.0055, tuch, 14), x, y - fall - 0.082, tief, Math.PI / 2);
  }
  put(b.group, cyl(0.016, 0.016, w + 0.06, blech, 8), 0, y - fall, tief, 0, 0, Math.PI / 2);
  for (const q of [-1, 1]) rod(b.group, [q * (w / 2 + 0.02), y - 0.32, 0.02], [q * (w / 2 + 0.02), y - fall, tief], 0.009, blech, 6);
});

registerProp('kugelleuchte', (b) => {
  /** Außenleuchte am Eingang: Opalglaskugel auf Messingarm. Nur Bild, keine Lichtquelle. params: y */
  const y = b.p('y', 2.05), m = lack(b, 'sun');
  put(b.group, cyl(0.055, 0.055, 0.02, m, 18), 0, y, 0.01, Math.PI / 2);
  rod(b.group, [0, y, 0.01], [0, y, 0.13], 0.011, m, 8); rod(b.group, [0, y, 0.13], [0, y + 0.04, 0.13], 0.011, m, 8);
  put(b.group, cyl(0.045, 0.06, 0.03, m, 18), 0, y + 0.05, 0.13);
  put(b.group, ball(0.095, b.m('glow'), 18), 0, y + 0.145, 0.13);
});

registerProp('regenrohr', (b) => {
  /** Fallrohr mit Schellen und Standrohr. params: h */
  const h = b.p('h', 2.8), zink = lack(b, 'clay'), eisen = lack(b, 'brown');
  rod(b.group, [0, h, 0.24], [0, h - 0.22, 0.075], 0.036, zink, 12); rod(b.group, [0, h - 0.22, 0.075], [0, 0.7, 0.075], 0.036, zink, 12);
  put(b.group, cyl(0.045, 0.045, 0.72, eisen, 12), 0, 0.36, 0.075);
  for (const y of [0.72, 1.5, h - 0.4]) { put(b.group, cyl(0.047, 0.047, 0.025, zink, 12), 0, y, 0.075); put(b.group, rbox(0.02, 0.02, 0.07, zink, 0), 0, y, 0.035); }
});

registerProp('sprechstelle', (b) => {
  /** Gegensprechanlage neben der Haustür: Lautsprecher, Kameraauge, Klingelknopf. Hier schaut man freundlich hinein. params: y */
  const y = b.p('y', 1.67), g = put(b.group, new THREE.Group(), 0, y, 0), petrol = lack(b), dunkel = blende(b), chrom = stahl(b);
  put(g, rbox(0.25, 0.37, 0.018, chrom, 0.006), 0, 0, 0.009);
  put(g, rbox(0.23, 0.35, 0.045, petrol, 0.012), 0, 0, 0.03);
  schrauben(b, g, 0.2, 0.32, 0.053, 0.007);
  // Kameraauge mit Sonnenblende
  gedreht(g, [[0.058, 0], [0.058, 0.012], [0.046, 0.02], [0.044, 0.008]], chrom, 0, 0.085, 0.052, 24);
  gedreht(g, [[0.044, 0], [0.03, 0.004], [0.022, 0.012], [0, 0.018]], dunkel, 0, 0.085, 0.056, 20);
  ring(g, 0.03, 0.0022, lack(b, 'sun'), 0, 0.085, 0.062);
  put(g, rbox(0.13, 0.008, 0.05, petrol, 0.003), 0, 0.152, 0.072, 0.12);
  // Lautsprecher: Schlitze im schwarzen Feld
  put(g, rbox(0.15, 0.09, 0.006, dunkel, 0.004), 0, -0.035, 0.054);
  for (let i = 0; i < 6; i++) put(g, rbox(0.13, 0.005, 0.006, chrom, 0), 0, -0.069 + i * 0.0136, 0.058);
  gedreht(g, [[0.024, 0], [0.024, 0.006], [0.017, 0.007], [0.016, 0.012], [0, 0.0135]], lack(b, 'coral'), -0.045, -0.125, 0.053, 18);
  put(g, rbox(0.09, 0.024, 0.004, lack(b, 'cream'), 0.002), 0.04, -0.125, 0.054);
});

registerProp('hausnummer', (b) => {
  /** Emailschild mit der Hausnummer. params: text */
  put(b.group, rbox(0.23, 0.23, 0.012, lack(b, 'cream'), 0.004), 0, 0, 0.006);
  put(b.group, label(b.p('text', '7'), { width: 0.21, aspect: 1, bg: '#1d3f6e', fg: '#f4efdf', font: 'Helvetica, Arial, sans-serif' }), 0, 0, 0.0135);
});

registerProp('plattenweg', (b) => {
  /** Weg aus Waschbetonplatten, Moos in den Fugen, Kantensteine. params: w, d */
  const w = b.p('w', 1.6), d = b.p('d', 4.9), n = 3, reihen = Math.round(d / 0.49), s = (w - 0.16) / n, t = d / reihen;
  const arten = [1.5, 2.2].map((grime) => b.m({ color: 'cream', pattern: 'estrich', patternScale: 0.8, roughness: 0.95, grime } as never)), moos = b.m({ color: 'laub', roughness: 1, grime: 1.6 } as never), kante = b.m({ color: 'clay', roughness: 0.95, grime: 2 } as never);
  put(b.group, rbox(w, 0.008, d, moos, 0), 0, 0.004, 0);
  for (let r = 0; r < reihen; r++) for (let i = 0; i < n; i++) put(b.group, rbox(s - 0.022, 0.016, t - 0.022, arten[(r * 7 + i * 5 + ((r * i) % 3)) % 2], 0), (i - 1) * s, 0.008, -d / 2 + (r + 0.5) * t);
  for (const q of [-1, 1]) for (let r = 0; r < reihen / 2; r++) put(b.group, rbox(0.06, 0.05, t * 2 - 0.012, kante, 0), q * (w / 2 - 0.035), 0.02, -d / 2 + (r + 0.5) * t * 2);
});
