import * as THREE from 'three';
import { ball, cyl, picture, put, rbox } from '../build/shapes';
import { bildnis, kratzer, landschaft } from '../build/gemalt';
import { bildFlaeche } from '../build/bilder';
import { blatt, blattGeo, druck, etikett, papierGrund, seite, sonne } from './druck';
import { blende, rahmen, ring, schrauben, stahl } from './geraet';
import { registerProp, wechselBild, type PropBuild } from './registry';
import { rng } from './rooms2';
import { tr } from '../../i18n/lang';

/** Alles aus Papier, das liegt oder an der Wand hängt (docs/art.md, „Gegenstände“). */
const deg = THREE.MathUtils.degToRad;
type B = PropBuild;
const messing = (b: B): THREE.Material => b.m({ color: 'sun', roughness: 0.42, metalness: 0.55, grime: 1.1 } as never);
const kopf = (b: B, p: THREE.Object3D, x: number, y: number, z: number, farbe: string): void => { put(p, cyl(0.0065, 0.0045, 0.006, b.m({ color: farbe, roughness: 0.35 } as never), 10), x, y, z + 0.003, Math.PI / 2); put(p, ball(0.0068, b.m({ color: farbe, roughness: 0.35 } as never), 9), x, y, z + 0.0075).scale.z = 0.6; };

registerProp('papiere', (b) => {
  // Lose Blätter: Briefe, Sprechprotokolle, Noten, Notizen. params: n, spread
  const r = rng(b.id), n = b.p('n', 5), s = b.p('spread', 0.12);
  for (let i = 0; i < n; i++) {
    const g = put(b.group, new THREE.Group(), (r() - 0.5) * s * 2, 0.002 + i * 0.0022, (r() - 0.5) * s * 2, 0, (r() - 0.5) * (0.4 + s * 5), 0);
    if (s > 0.45 && r() < 0.16) { // zerknüllt
      const k = put(g, new THREE.Mesh(KNAEUEL, seite(b, i)), 0, 0.034, 0, r() * 6, r() * 6); k.scale.setScalar(0.85 + r() * 0.3); continue;
    }
    const m = blatt(g, 0.21, 0.297, seite(b, Math.floor(r() * 5)), 0, s > 0.25 ? 0.009 : 0.004, i); if (r() < 0.12) m.rotation.z = Math.PI, m.position.y = 0.012; // Rückseite nach oben
  }
});
const KNAEUEL = ((): THREE.BufferGeometry => {
  const g = new THREE.IcosahedronGeometry(0.036, 1), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const k = 0.78 + 0.34 * Math.abs(Math.sin(p.getX(i) * 311 + p.getY(i) * 173 + p.getZ(i) * 97)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
})();

/** Kleine Zettel für die Pinnwand: Einkaufszettel, Karte, Dienstplan, Foto, Telefonzettel. */
const NOTIZ: [number, number, (g: CanvasRenderingContext2D, W: number, H: number, r: () => number) => void][] = [
  [0.1, 0.13, (g, W, H, r) => { papierGrund(g, W, H, r, '#b5a468'); schrift(g, W, H, r, 6); }],
  [0.15, 0.11, (g, W, H, r) => { papierGrund(g, W, H, r); g.fillStyle = '#28595d'; g.fillRect(0, 0, W, H * 0.2); g.strokeStyle = '#2b211a'; g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { g.strokeRect(W * (0.05 + i * 0.15), H * 0.28, W * 0.15, H * 0.62); g.beginPath(); g.moveTo(W * 0.05, H * (0.28 + i * 0.124)); g.lineTo(W * 0.95, H * (0.28 + i * 0.124)); g.stroke(); if (r() > 0.4) { g.fillStyle = '#8f2f1c'; g.fillRect(W * (0.06 + i * 0.15), H * (0.3 + Math.floor(r() * 5) * 0.124), W * 0.13, H * 0.09); } } }],
  [0.11, 0.09, (g, W, H, r) => { papierGrund(g, W, H, r, '#9fae9f'); schrift(g, W, H, r, 4); }],
  [0.1, 0.115, (g, W, H, r) => { papierGrund(g, W, H, r); g.save(); g.beginPath(); g.rect(W * 0.07, H * 0.07, W * 0.86, H * 0.7); g.clip(); bildnis(g, W * 0.07, H * 0.07, W * 0.86, H * 0.7, 23, 'leer'); g.restore(); g.fillStyle = 'rgba(14,9,5,0.3)'; g.fillRect(W * 0.07, H * 0.07, W * 0.86, H * 0.7); }],
  [0.09, 0.14, (g, W, H, r) => { papierGrund(g, W, H, r, '#b08d7c'); sonne(g, W / 2, H * 0.2, W * 0.2, '#6d2416'); schrift(g, W, H * 1, r, 5, 0.35); }],
];
function schrift(g: CanvasRenderingContext2D, W: number, H: number, r: () => number, n: number, y0 = 0.16): void {
  g.strokeStyle = '#22304a'; g.lineWidth = W * 0.014; g.lineCap = 'round';
  for (let i = 0; i < n; i++) { const y = y0 + (i * (0.92 - y0)) / n, e = 0.55 + r() * 0.33; let x = 0.1; g.beginPath(); g.moveTo(W * x, H * y); while (x < e) { x += 0.035; g.quadraticCurveTo(W * (x - 0.025), H * (y - 0.02 - r() * 0.05), W * x, H * (y - r() * 0.012)); } g.stroke(); }
}

registerProp('pinnwand', (b) => {
  const w = b.p('w', 0.9), h = b.p('h', 0.6), r = rng(b.id), text = b.p('text', ''), nadel = ['coral', 'petrol', 'sun', 'cream'];
  const kork = druck(b, 'kork', 256, 256, (g, W, H, q) => { g.fillStyle = '#7d5a34'; g.fillRect(0, 0, W, H); for (let i = 0; i < 1500; i++) { g.fillStyle = ['rgba(52,32,16,0.5)', 'rgba(160,122,76,0.45)', 'rgba(104,72,40,0.6)'][i % 3]; g.beginPath(); g.ellipse(q() * W, q() * H, 1 + q() * 4, 1 + q() * 2.4, q() * 3, 0, 7); g.fill(); } }, { rauh: 1 });
  put(b.group, rbox(w, h, 0.012, b.m('wood'), 0), 0, 0, 0.006); etikett(b.group, w - 0.03, h - 0.03, kork, 0, 0, 0.0135); put(b.group, rahmen(w, h, w - 0.05, h - 0.05, 0.026, b.m('wood'), 0.002, 0.004), 0, 0, 0); schrauben(b, b.group, w - 0.025, h - 0.025, 0.026, 0.004);
  const n = Math.round(w * 13);
  for (let i = 0; i < n; i++) {
    const nr = Math.floor(r() * NOTIZ.length), [pw, ph, male] = NOTIZ[nr], x0 = (r() - 0.5) * (w - 0.2), x = text ? Math.sign(x0 || 1) * Math.max(Math.abs(x0), Math.min(0.24, w / 2 - 0.08)) : x0, y = (r() - 0.5) * (h - 0.2), g = put(b.group, new THREE.Group(), x, y, 0.0145 + i * 0.0007, 0, 0, (r() - 0.5) * 0.35);
    put(g, new THREE.Mesh(blattGeo(pw, ph, 0.006, i), druck(b, `notiz${nr}`, 192, Math.round((192 * ph) / pw), male, { seiten2: true })), 0, 0, 0, Math.PI / 2);
    kopf(b, g, 0, ph / 2 - 0.012, 0.002, nadel[Math.floor(r() * 4)]);
  }
  // Der Zettel zum Lesen hängt obenauf
  if (text) { const g = put(b.group, new THREE.Group(), 0, 0, 0.0155 + n * 0.0007, 0, 0, deg(-3)); put(g, rbox(0.31, 0.207, 0.0012, b.m({ color: 'cream' }), 0), 0, 0, 0); put(g, b.sign(text, { width: 0.3, aspect: 1.5, bg: '#a3956e' }), 0, 0, 0.0012); for (const s of [-1, 1]) kopf(b, g, s * 0.14, 0.09, 0.001, 'coral'); }
});

const GRUPPEN = ['technik', 'ausflug', 'chor', 'weihnacht'];

registerProp('foto', (b) => {
  /** Gerahmtes Foto. params: w, art ('gruppe' | 'bildnis' | 'landschaft'), mode ('heil' | 'leer' | 'zerkratzt'), nr, stand (steht auf einem Tisch), bild (Verweis aus build/bilder.ts, sonst aus art und nr) */
  const w = b.p('w', 0.34), h = w * b.p('ratio', 0.75), art = b.p<string>('art', 'gruppe'), mode = b.p<'heil' | 'leer' | 'zerkratzt'>('mode', 'heil'), nr = b.p('nr', 7), stand = b.p('stand', false);
  const g = put(b.group, new THREE.Group(), 0, stand ? h / 2 + 0.02 : 0, 0, stand ? deg(-12) : 0, 0, deg(b.p('schief', 0))), holz = b.m(b.p('frame', 'wood'));
  // Leiste mit Stufe und Goldkante, dahinter das Passepartout
  const W0 = w + 0.07, H0 = h + 0.07; put(g, rbox(W0 - 0.01, H0 - 0.01, 0.006, holz, 0), 0, 0, 0.003); put(g, rahmen(W0, H0, W0 - 0.034, H0 - 0.034, 0.026, holz, 0.001, 0.002), 0, 0, 0); put(g, rahmen(W0 - 0.032, H0 - 0.032, W0 - 0.044, H0 - 0.044, 0.02, messing(b), 0.001, 0.001), 0, 0, 0);
  put(g, rbox(W0 - 0.04, H0 - 0.04, 0.003, b.m({ color: 'cream', grime: 0.8 }), 0), 0, 0, 0.0085);
  if (stand) put(g, rbox(0.03, h * 0.8, 0.004, holz, 0), 0, -0.02, -0.03, 0.4);
  // Feld 8 des Gästebogens bleibt frei (Postbote mit Horn auf der Mütze)
  const ref = b.p('bild', art === 'landschaft' ? 'landschaft' : art === 'bildnis' ? `${mode === 'leer' ? 'gaeste_leer' : 'gaeste'}:${nr % 8}` : GRUPPEN[nr % GRUPPEN.length]);
  const flaeche = put(g, bildFlaeche(w - 0.02, h - 0.02, ref, (c, W, H) => {
    if (art === 'landschaft') { landschaft(c, W, H, nr); return; }
    if (art === 'bildnis') { bildnis(c, 0, 0, W, H, nr, mode); return; }
    c.fillStyle = '#8b7a5c'; c.fillRect(0, 0, W, H);
    const n = 5;
    for (let row = 0; row < 2; row++) for (let i = 0; i < n + row; i++) bildnis(c, (W / (n + row)) * (i - 0.12), H * (row ? 0.34 : 0.05), (W / (n + row)) * 1.25, H * 0.72, nr * 13 + row * 7 + i, mode === 'leer' && (row * n + i) % 9 === nr % 9 ? 'heil' : mode, false);
  }, { darueber: mode !== 'zerkratzt' ? undefined : art === 'bildnis' ? (c, W, H) => kratzer(c, W * 0.5, H * 0.4, W * 0.2, H * 0.22)
    : (c, W, H) => { for (let i = 0; i < 6; i++) kratzer(c, W * (0.12 + i * 0.15), H * (i % 2 ? 0.28 : 0.55), W * 0.06, H * 0.12); } }), 0, 0, 0.0108);
  if (mode === 'zerkratzt') sprung(b, g, w, h, 0.0135, nr);
  wechselBild(b, flaeche, ref);
});
/** Gesprungenes Glas: Strahlen von einem Einschlag aus. */
function sprung(b: B, g: THREE.Object3D, w: number, h: number, z: number, nr: number): void {
  const m = b.m({ color: 'white', opacity: 0.5, roughness: 0.1, grime: 0 } as never), r = rng(`sprung${nr}`), x0 = (r() - 0.5) * w * 0.3, y0 = (r() - 0.2) * h * 0.4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.28 + r() * 0.6; let x = x0, y = y0;
    for (let k = 0; k < 3; k++) { const l = w * (0.06 + r() * 0.12), q = a + (r() - 0.5) * 0.7, nx = THREE.MathUtils.clamp(x + Math.cos(q) * l, -w / 2, w / 2), ny = THREE.MathUtils.clamp(y + Math.sin(q) * l, -h / 2, h / 2); put(g, rbox(Math.max(0.002, Math.hypot(nx - x, ny - y)), 0.0009 * (3 - k) * 0.6, 0.0004, m, 0), (x + nx) / 2, (y + ny) / 2, z, 0, 0, Math.atan2(ny - y, nx - x)); x = nx; y = ny; }
  }
}

registerProp('goldplatte', (b) => {
  const w = 0.4, gold = messing(b), dark = blende(b);
  put(b.group, rbox(w - 0.02, 0.48, 0.012, dark, 0), 0, 0, 0.006); put(b.group, rahmen(w, 0.5, w - 0.044, 0.456, 0.034, dark, 0.002, 0.004), 0, 0, 0); put(b.group, rahmen(w - 0.042, 0.458, w - 0.054, 0.446, 0.027, gold, 0.001, 0.001), 0, 0, 0);
  put(b.group, rbox(w - 0.05, 0.45, 0.004, b.m({ color: b.p('color', 'cloth'), pattern: 'carpet', roughness: 1 } as never), 0), 0, 0, 0.014);
  // Pressung mit Rillen, Glanzkeile und Etikett sind gemalt
  const platte = druck(b, 'goldrillen', 512, 512, (g, W) => {
    const c = W / 2; g.fillStyle = '#7e5a22'; g.fillRect(0, 0, W, W);
    for (let q = c; q > W * 0.17; q -= 1.6) { g.strokeStyle = Math.floor(q) % 26 < 3 ? '#4d3413' : Math.floor(q / 1.6) % 2 ? '#8f6828' : '#6e4d1b'; g.lineWidth = 1.7; g.beginPath(); g.arc(c, c, q, 0, 7); g.stroke(); }
    for (const a of [0.6, 0.6 + Math.PI]) for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(232,196,112,${0.045})`; g.beginPath(); g.moveTo(c, c); g.arc(c, c, c, a - 0.02 * i, a + 0.02 * i); g.fill(); }
    g.fillStyle = '#8f2f1c'; g.beginPath(); g.arc(c, c, W * 0.165, 0, 7); g.fill(); sonne(g, c, c - W * 0.03, W * 0.075, '#d8c08a'); g.fillStyle = '#d8c08a'; g.textAlign = 'center'; g.font = `800 ${W * 0.03}px Helvetica, Arial, sans-serif`; g.fillText('MORGENROT', c, c + W * 0.075); g.fillStyle = '#120d08'; g.beginPath(); g.arc(c, c + W * 0.008, W * 0.012, 0, 7); g.fill();
  }, { rauh: 0.38 });
  put(b.group, new THREE.Mesh(SCHEIBE, platte), 0, 0.05, 0.0195); ring(b.group, 0.15, 0.0022, gold, 0, 0.05, 0.0175);
  put(b.group, rahmen(0.264, 0.068, 0.24, 0.052, 0.005, gold, 0.003, 0.003), 0, -0.175, 0.016); schrauben(b, b.group, 0.251, 0, 0.0205, 0.0028, 0, -0.175);
  put(b.group, b.sign(b.p('text', tr('Für 100 Stimmen')), { width: 0.24, aspect: 4.5, bg: '#17120f', fg: '#e8d29a' }), 0, -0.175, 0.0175);
});
const SCHEIBE = new THREE.CircleGeometry(0.15, 40);

registerProp('kalender', (b) => {
  // Abreißkalender mit Pappdeckel. api.setText
  const w = 0.34, dark = stahl(b);
  put(b.group, rbox(w, 0.46, 0.006, b.m({ color: 'brown', roughness: 0.7 } as never), 0), 0, 0, 0.003); for (let i = 0; i < 4; i++) put(b.group, rbox(w - 0.03, 0.27, 0.0025, b.m({ color: i % 2 ? 'cream' : 'clay' }), 0), (i % 2) * 0.002, -0.062, 0.0075 + i * 0.0027, 0, 0, (i - 2) * 0.004);
  etikett(b.group, w - 0.03, 0.135, druck(b, 'kalenderkopf', 512, 224, (g, W, H, r) => { papierGrund(g, W, H, r, '#a8551d'); for (let i = 0; i < 5; i++) { g.fillStyle = ['#8f2f1c', '#a8551d', '#b98a3e', '#c9b27a', '#d3bf8c'][i]; g.beginPath(); g.arc(W / 2, H, H * (1.35 - i * 0.24), Math.PI, 0); g.fill(); } g.fillStyle = '#3a1d0c'; g.textAlign = 'center'; g.font = `800 ${H * 0.13}px Helvetica, Arial, sans-serif`; g.fillText('STUDIO MORGENROT', W / 2, H * 0.93); }), 0, 0.148, 0.0065);
  for (const s of [-1, 1]) ring(b.group, 0.011, 0.0016, dark, s * 0.09, 0.076, 0.014, 0, Math.PI / 2); put(b.group, rbox(w - 0.026, 0.012, 0.012, dark, 0), 0, 0.076, 0.012); ring(b.group, 0.012, 0.002, dark, 0, 0.236, 0.006);
  const t = put(b.group, b.sign(b.p('text', tr('November\n1979')), { width: 0.3, aspect: 1.2, bg: '#a3956e' }), 0, -0.062, 0.0195);
  b.api('setText', ((s: string) => t.userData.setText(s)) as never);
});

registerProp('aushang', (b) => {
  /**
   * Bedrucktes Blatt mit Bild: Zeitungsausschnitt, Akte, Kontaktbogen. params: text (erste Zeile ist die Überschrift), w, ratio (Höhe zu Breite),
   * bild (Verweis aus build/bilder.ts), bildH (Anteil der Höhe), grau (Zeitungsdruck).
   */
  const w = b.p('w', 0.4), h = w * b.p('ratio', 1.3), [titel, ...rest] = b.p('text', '').split('\n'), bh = b.p('bildH', 0.55), grau = b.p('grau', false);
  if (grau) put(b.group, rbox(w, h, 0.004, b.m({ color: 'cream', grime: 1.6 }), 0), 0, 0, 0.002, 0, 0, deg(1.2)); // zweite Lage schaut hervor
  else put(b.group, rbox(w + 0.05, h + 0.05, 0.004, b.m({ color: 'wood', roughness: 0.9, grime: 1.4 } as never), 0), 0, 0, 0.002, 0, 0, deg(-0.7)); // Aktendeckel
  const satz = (g: CanvasRenderingContext2D, W: number, H: number): void => {
    papierGrund(g, W, H, rng(b.id), grau ? '#8d8469' : '#a3946f');
    g.fillStyle = '#160d07'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const zeile = (t: string, y: number, size: number): void => { g.font = `700 ${size}px Georgia, serif`; g.fillText(t, W / 2, y, W * 0.9); };
    zeile(titel, H * 0.07, H * 0.058);
    rest.forEach((t, i) => zeile(t, H * (0.17 + bh + i * 0.07), H * 0.052));
    // Kleingedrucktes in zwei Spalten
    const r = rng(`${b.id}s`); g.fillStyle = 'rgba(30,18,10,0.62)';
    for (const x of [0.07, 0.525]) for (let y = 0.17 + bh + rest.length * 0.07; y < 0.95; y += 0.02) { let q = x; const e = x + 0.405 * (r() < 0.15 ? 0.6 : 1); while (q < e - 0.01) { const l = Math.min(e - q, 0.02 + r() * 0.06); g.fillRect(W * q, H * y, W * l, Math.max(1, H * 0.0065)); q += l + 0.011; } }
    if (!grau) { g.save(); g.translate(W * 0.78, H * 0.93); g.rotate(-0.16); g.strokeStyle = g.fillStyle = 'rgba(143,47,28,0.8)'; g.lineWidth = H * 0.005; g.font = `800 ${H * 0.034}px Helvetica, Arial, sans-serif`; g.strokeRect(-W * 0.14, -H * 0.03, W * 0.28, H * 0.06); g.fillText('MORGENROT', 0, 0, W * 0.25); g.restore(); }
  };
  put(b.group, picture(w - 0.01, h - 0.01, satz, 512), 0, 0, 0.0065);
  const foto = b.p('bild', '');
  if (foto) { const y = h * (0.5 - 0.125 - bh / 2); put(b.group, bildFlaeche(w * 0.86, h * bh, foto, (g, W, H) => { g.fillStyle = '#6d6350'; g.fillRect(0, 0, W, H); }, { px: 512, darueber: grau ? zeitungsdruck : undefined }), 0, y, 0.0085); }
  if (grau) for (const [x, y, a] of [[-1, 1, 0.8], [1, 1, -0.8], [-1, -1, -0.8], [1, -1, 0.8]]) put(b.group, rbox(0.07, 0.022, 0.0006, b.m({ color: 'sun', opacity: 0.5, roughness: 0.25 } as never), 0), x * w * 0.48, y * h * 0.485, 0.0095, 0, 0, a);
  else { put(b.group, rbox(0.11, 0.012, 0.004, stahl(b), 0), 0, h / 2 + 0.006, 0.008); put(b.group, rbox(0.035, 0.03, 0.007, stahl(b), 0), 0, h / 2 + 0.014, 0.008); }
});

/** Macht aus dem Farbfoto einen Zeitungsdruck: grau und mit Punktraster. */
function zeitungsdruck(g: CanvasRenderingContext2D, W: number, H: number): void {
  g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#b3a988'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(30,22,14,0.22)';
  for (let y = 0; y < H; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < W; x += 4) g.fillRect(x, y, 1.6, 1.6);
}

registerProp('platzkarte', (b) => {
  // Reservierungskarte auf einem Klappstuhl des Saals: gefaltet, mit Kordel. Der Ursprung ist der Sitzplatz.
  const g = put(b.group, new THREE.Group(), 0, 0.78, -0.14, deg(-8));
  put(g, rbox(0.21, 0.11, 0.003, b.m({ color: 'coral', roughness: 0.8 } as never), 0), 0, 0, -0.002); put(g, b.sign(b.p('text', '0417'), { width: 0.19, aspect: 2.1, bg: '#a3956e', fg: '#24160e' }), 0, 0, 0.0005);
  for (const s of [-1, 1]) { ring(g, 0.005, 0.0014, messing(b), s * 0.088, 0.044, 0.001); put(g, rbox(0.0022, 0.07, 0.0022, b.m({ color: 'coral' }), 0), s * 0.078, 0.076, -0.004, -0.15, 0, s * 0.3); }
});
