import * as THREE from 'three';
import { ball, capsule, cyl, part, put, rbox } from '../build/shapes';
import { gipsmaske } from '../style/gestalten';
import { bandEtikett, blatt, druck, einband, etikett, HAND, papierGrund, seite, sonne } from './druck';
import { band, blende, gedreht, knopf, lack, rahmen, ring, schlauch, schrauben, skala, stahl, type P3 } from './geraet';
import { tasse } from './gegenstaende';
import { registerProp, type PropBuild } from './registry';
import { rng, rod, useEvent } from './rooms2';
import { talkIndicator } from './talk';
import { tr } from '../../i18n/lang';

/** Kleinkram auf Tischen, Borden und am Boden (docs/art.md, „Gegenstände“). Kommt oft vor, darum sparsam mit Dreiecken und Materialien. */
const deg = THREE.MathUtils.degToRad, PI2 = Math.PI * 2;
type B = PropBuild;
const mat = (b: B, color: string, roughness = 0.5, more: object = {}): THREE.Material => b.m({ color, roughness, ...more } as never);
const messing = (b: B): THREE.Material => mat(b, 'sun', 0.42, { metalness: 0.55, grime: 1.1 });
const topf = (p: THREE.Object3D, profil: [number, number][], m: THREE.Material, x = 0, y = 0, z = 0, seg = 16): THREE.Mesh => put(p, new THREE.Mesh(new THREE.LatheGeometry(profil.map(([r, h]) => new THREE.Vector2(r, h)), seg), m), x, y, z);

// ---------------------------------------------------------------- Bandkartons, Koffer

registerProp('stapel', (b) => {
  // Bandkartons mit beschrifteten Rücken, dazwischen Archivkisten mit Griffloch. params: n
  const n = b.p('n', 5), rnd = rng(b.id), cols: [string, string][] = [['petrol', '#28595d'], ['orange', '#a8551d'], ['brown', '#6d3a1a'], ['cream', '#a89a6d'], ['cloth', '#3a3632']], dark = blende(b);
  let y = 0;
  for (let i = 0; i < n; i++) {
    const kiste = rnd() > 0.45, h = kiste ? 0.2 + rnd() * 0.05 : 0.13 + rnd() * 0.02, w = kiste ? 0.42 : 0.36, d = kiste ? 0.33 : 0.3, g = put(b.group, new THREE.Group(), (rnd() - 0.5) * 0.05, y, (rnd() - 0.5) * 0.05, 0, (rnd() - 0.5) * 0.3, 0);
    if (kiste) {
      const m = einband(b, i % 2 ? '#6b4a2c' : '#8a6d45'); put(g, rbox(w - 0.014, h - 0.05, d - 0.014, m, 0), 0, (h - 0.05) / 2, 0); put(g, rbox(w, 0.055, d, m, 0), 0, h - 0.0275, 0);
      put(g, rbox(0.085, 0.026, 0.002, dark, -0.001), 0, h - 0.085, d / 2 - 0.0065); etikett(g, 0.14, 0.0875, bandEtikett(b, `${100 + Math.floor(rnd() * 4) * 100} ff.`), -w * 0.26, h * 0.36, d / 2 - 0.0062, 0, 0, (rnd() - 0.5) * 0.06);
      put(g, rbox(w + 0.001, 0.0008, 0.05, mat(b, 'sun', 0.35, { opacity: 0.55 }), 0), 0, h + 0.0004, 0); put(g, rbox(0.0008, 0.09, 0.05, mat(b, 'sun', 0.35, { opacity: 0.55 }), 0), w / 2 + 0.0006, h - 0.045, 0);
    } else {
      // Vier bis sechs flache Kartons übereinander, der Rücken schaut nach vorn
      const k = 4 + Math.floor(rnd() * 2), t = h / k;
      for (let j = 0; j < k; j++) { const [c, f] = cols[Math.floor(rnd() * 5)], q = put(g, new THREE.Group(), (rnd() - 0.5) * 0.014, t * j, (rnd() - 0.5) * 0.012); put(q, rbox(0.29, t - 0.0016, 0.29, c === 'cream' ? einband(b, '#a08d62') : mat(b, c, 0.85, { grime: 1.3 }), 0), 0, t / 2, 0); etikett(q, 0.13, t * 0.72, ruecken(b, Math.floor(rnd() * 5), f), (rnd() - 0.5) * 0.02 - 0.05, t / 2, 0.1457); }
    }
    y += h;
  }
  b.collide(0.46, 0.42, y);
});
const RUECKEN = ['0388 · Wut', '0402 · Summen', '0409 · Schlaf', '0411 · Nein', '0416 · Ja'];
const ruecken = (b: B, i: number, farbe: string): THREE.Material => druck(b, `ruecken${i}${farbe}`, 256, 40, (g, W, H, r) => { papierGrund(g, W, H, r); g.fillStyle = farbe; g.fillRect(0, 0, W * 0.09, H); g.fillStyle = '#22304a'; g.font = `${H * 0.68}px ${HAND}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(RUECKEN[i].slice(0, 4), W * 0.14, H * 0.54); g.fillStyle = '#2b211a'; for (let x = 0.42; x < 0.92; x += 0.07) if (r() > 0.2) g.fillRect(W * x, H * 0.5, W * 0.055, H * 0.09); });

registerProp('koffer', (b) => {
  // Koffer der Gäste, jeder mit Nummer. params: n (gestapelt), tags
  const r = rng(b.id), cols = ['brown', 'petrol', 'coral', 'wood', 'cloth', 'brown'], n = b.p('n', 3), tags = b.p<string[]>('tags', []), gold = messing(b), dark = blende(b), riemen = mat(b, 'wood', 0.6, { pattern: 'carpet', patternScale: 0.05 }); let y = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.62 - i * 0.05 - r() * 0.05, d = 0.4 - i * 0.02, h = 0.17 + r() * 0.05, c = mat(b, cols[Math.floor(r() * 6)], 0.6, { grime: 1.6, pattern: 'carpet', patternScale: 0.09, bump: 0.5 }), g = put(b.group, new THREE.Group(), (r() - 0.5) * 0.05, y, (r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.4, 0);
    put(g, rbox(w, h, d, c, -0.022), 0, h / 2, 0);
    // Blechkante und Naht rundum, Ecken aus Leder, zwei Riemen mit Schnalle
    put(g, rbox(w + 0.003, 0.012, d + 0.003, gold, 0), 0, h * 0.58, 0); put(g, rbox(w + 0.005, 0.003, d + 0.005, dark, 0), 0, h * 0.58, 0);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) put(g, ball(0.034, riemen, 8), sx * (w / 2 - 0.022), h / 2 + sy * (h / 2 - 0.022), sz * (d / 2 - 0.022));
    for (const s of [-1, 1]) {
      put(g, rbox(0.032, h + 0.005, d + 0.007, riemen, 0), s * w * 0.31, h / 2, 0); const f = put(g, rahmen(0.046, 0.034, 0.03, 0.018, 0.006, gold, 0.002, 0.003), s * w * 0.31, h * 0.36, d / 2 + 0.003); f.name = ''; put(g, rbox(0.003, 0.022, 0.004, gold, 0), s * w * 0.31, h * 0.36, d / 2 + 0.008);
      put(g, rbox(0.03, 0.042, 0.007, gold, -0.002), s * w * 0.16, h * 0.56, d / 2 + 0.003); put(g, rbox(0.018, 0.012, 0.005, dark, 0), s * w * 0.16, h * 0.56, d / 2 + 0.007);
      ring(g, 0.0085, 0.002, gold, s * 0.06, h * 0.7, d / 2 + 0.006);
    }
    schlauch(g, [[-0.06, h * 0.69, d / 2 + 0.008], [-0.045, h * 0.66, d / 2 + 0.03], [0.045, h * 0.66, d / 2 + 0.03], [0.06, h * 0.69, d / 2 + 0.008]], 0.0075, riemen, 14);
    if (r() > 0.35) etikett(g, 0.085, 0.053, aufkleber(b, Math.floor(r() * 3)), -w * 0.09 + r() * w * 0.12, h * 0.27, d / 2 + 0.0008, 0, 0, (r() - 0.5) * 0.7);
    if (tags[i]) { const t = put(g, new THREE.Group(), 0.062, h * 0.66, d / 2 + 0.017, 0.12, 0, 0.16); put(t, rbox(0.0016, 0.03, 0.0016, mat(b, 'cream', 1), 0), 0, -0.01, 0); put(t, rbox(0.112, 0.062, 0.002, mat(b, 'wood', 0.9), 0), 0, -0.052, 0); etikett(t, 0.104, 0.054, druck(b, `anhaenger${tags[i]}`, 192, 100, (q, W, H, e) => { papierGrund(q, W, H, e); q.strokeStyle = '#8f2f1c'; q.lineWidth = 5; q.strokeRect(6, 6, W - 12, H - 12); q.fillStyle = '#24160e'; q.font = `800 ${H * 0.6}px Helvetica, Arial, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(tags[i], W / 2, H * 0.55); }), 0, -0.052, 0.0014); }
    y += h;
  }
  b.collide(0.62, 0.42, y);
});
const aufkleber = (b: B, i: number): THREE.Material => druck(b, `reise${i}`, 160, 100, (g, W, H) => { const [f, t, w] = ([['#28595d', '#d3bf8c', 'NORDSEE'], ['#a8551d', '#e0cf9c', 'HARZ'], ['#8f2f1c', '#d8c08a', 'ALPEN']] as const)[i]; g.fillStyle = t; g.fillRect(0, 0, W, H); g.fillStyle = f; g.fillRect(5, 5, W - 10, H - 10); if (i) { g.fillStyle = t; g.beginPath(); g.moveTo(W * 0.1, H * 0.68); g.lineTo(W * 0.35, H * 0.2); g.lineTo(W * 0.52, H * 0.5); g.lineTo(W * 0.68, H * 0.28); g.lineTo(W * 0.9, H * 0.68); g.fill(); } else sonne(g, W / 2, H * 0.58, W * 0.2, t); g.fillStyle = t; g.font = `800 ${H * 0.2}px Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.fillText(w, W / 2, H * 0.89); });

// ---------------------------------------------------------------- Büro

registerProp('stempel', (b) => {
  // Stempelkarussell mit Stempelkissen
  const m = stahl(b), dark = blende(b), holz = mat(b, 'wood', 0.45);
  topf(b.group, [[0, 0.018], [0.02, 0.018], [0.05, 0.012], [0.062, 0.006], [0.062, 0]], dark, 0, 0, 0, 24); put(b.group, cyl(0.0045, 0.0045, 0.17, m, 8), 0, 0.09, 0); put(b.group, ball(0.01, m, 10), 0, 0.178, 0); ring(b.group, 0.052, 0.0028, m, 0, 0.152, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI2, g = put(b.group, new THREE.Group(), Math.cos(a) * 0.052, 0, Math.sin(a) * 0.052, 0, -a); topf(g, [[0.011, 0.085], [0.007, 0.094], [0.006, 0.112], [0.0105, 0.13], [0.009, 0.142], [0, 0.146]], holz, 0, 0, 0, 10); put(g, rbox(0.016, 0.014, 0.034, holz, 0), 0, 0.079, 0); put(g, rbox(0.014, 0.004, 0.032, mat(b, 'coral', 0.8), 0), 0, 0.07, 0); rod(b.group, [0, 0.152, 0], [Math.cos(a) * 0.052, 0.152, Math.sin(a) * 0.052], 0.0018, m, 5); }
  const k = put(b.group, new THREE.Group(), 0.125, 0, 0.02, 0, -0.25); put(k, rbox(0.1, 0.01, 0.07, m, 0), 0, 0.005, 0); put(k, rbox(0.086, 0.004, 0.056, mat(b, 'petrol', 1, { pattern: 'carpet' }), 0), 0, 0.011, 0); put(k, rbox(0.1, 0.006, 0.07, m, 0), 0, 0.036, -0.058, deg(-65));
});

registerProp('klappe', (b) => {
  // Regieklappe mit Kreideschrift. params: text
  const g = put(b.group, new THREE.Group(), 0, 0.12, 0, deg(-14)), k = blende(b), m = stahl(b);
  put(g, rbox(0.3, 0.22, 0.01, mat(b, 'wood', 0.6), 0)); put(g, rahmen(0.3, 0.22, 0.28, 0.19, 0.014, mat(b, 'wood', 0.5), 0.002, 0.004), 0, 0, -0.006);
  put(g, b.sign(b.p('text', tr('ROLLE 0417\nEINSTELLUNG 3')), { width: 0.278, aspect: 1.48, bg: '#1d1a18', fg: '#cfc6b0', font: HAND }), 0, 0, 0.0056);
  const streifen = druck(b, 'klappstreifen', 300, 26, (c, W, H) => { c.fillStyle = '#1d1a18'; c.fillRect(0, 0, W, H); c.fillStyle = '#b9ab86'; for (let x = -20; x < W; x += 50) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 25, H); c.lineTo(x + 45, 0); c.lineTo(x + 20, 0); c.fill(); } });
  for (const [y, z] of [[0.124, 0], [0.152, 0.2]]) { const s = put(g, new THREE.Group(), -0.15, y, 0, 0, 0, z); put(s, rbox(0.3, 0.026, 0.013, k, 0), 0.15, 0, 0); etikett(s, 0.3, 0.026, streifen, 0.15, 0, 0.0068); }
  put(g, cyl(0.011, 0.011, 0.018, m, 14), -0.138, 0.137, 0, Math.PI / 2); put(g, cyl(0.0045, 0.0045, 0.045, mat(b, 'cream', 1), 8), 0.1, -0.112, 0.018, 0, 0, Math.PI / 2 - 0.1); schrauben(b, g, 0.284, 0.204, 0.008, 0.004);
});

registerProp('textpult', (b) => {
  // Notenständer mit dem Satz, der nachgesprochen wird. api.setText
  const m = stahl(b), dark = blende(b), gold = messing(b);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI2 + 0.5; schlauch(b.group, [[0, 0.2, 0], [Math.cos(a) * 0.08, 0.14, Math.sin(a) * 0.08], [Math.cos(a) * 0.17, 0.035, Math.sin(a) * 0.17], [Math.cos(a) * 0.21, 0.012, Math.sin(a) * 0.21]], 0.0085, dark, 14); put(b.group, cyl(0.014, 0.016, 0.014, dark, 10), Math.cos(a) * 0.212, 0.008, Math.sin(a) * 0.212); }
  put(b.group, cyl(0.013, 0.013, 0.55, dark, 12), 0, 0.42, 0); put(b.group, cyl(0.0085, 0.0085, 0.5, m, 10), 0, 0.86, 0); put(b.group, cyl(0.019, 0.019, 0.05, dark, 14), 0, 0.69, 0); knopf(b, b.group, 0.014, 0, 0.69, 0.018, { kappe: 'orange', rippen: 10 });
  const top = put(b.group, new THREE.Group(), 0, 1.12, 0, deg(-25)); put(top, rbox(0.47, 0.35, 0.01, lack(b), 0), 0, 0, -0.004); put(top, rahmen(0.48, 0.36, 0.452, 0.332, 0.012, m, 0.004, 0.012), 0, 0, -0.008); put(top, rbox(0.48, 0.012, 0.05, dark, 0), 0, -0.172, 0.024); put(top, rbox(0.48, 0.02, 0.004, m, 0), 0, -0.164, 0.05); put(top, cyl(0.022, 0.022, 0.05, dark, 14), 0, -0.02, -0.03, Math.PI / 2);
  // Blätter unter dem gültigen, Klammern halten sie
  put(top, rbox(0.4, 0.27, 0.0015, mat(b, 'clay', 0.9), 0), 0.006, 0.004, 0.0025, 0, 0, 0.018); put(top, rbox(0.4, 0.27, 0.0015, mat(b, 'cream', 0.9), 0), -0.004, 0.008, 0.0038, 0, 0, -0.012);
  const t = put(top, b.sign(b.p('text', ''), { width: 0.4, aspect: 1.5, bg: '#a3956e' }), 0, 0.01, 0.0056); for (const s of [-1, 1]) put(top, rbox(0.006, 0.05, 0.004, gold, 0), s * 0.17, -0.13, 0.008);
  b.anchor('text', t); b.api('setText', ((s: string) => t.userData.setText(s)) as never); b.collide(0.3, 0.3, 1.3);
});

registerProp('radio', (b) => {
  // Kofferradio: Holzkorpus, Stoff vor dem Lautsprecher, hinterleuchtete Senderskala
  const holz = b.m('wood'), dark = blende(b), m = stahl(b), g = b.group;
  put(g, rbox(0.4, 0.22, 0.13, holz, -0.016), 0, 0.122, 0); put(g, rbox(0.374, 0.194, 0.006, lack(b, 'brown'), 0), 0, 0.122, 0.0645); put(g, rahmen(0.386, 0.206, 0.372, 0.192, 0.01, messing(b), 0.006, 0.012), 0, 0.122, 0.062); for (const x of [-0.15, 0.15]) for (const z of [-0.04, 0.04]) put(g, cyl(0.012, 0.014, 0.014, dark, 10), x, 0.007, z);
  const stoff = put(g, rbox(0.176, 0.166, 0.004, mat(b, 'wood', 1, { pattern: 'carpet', patternScale: 0.03, bump: 1.2 }), 0), -0.09, 0.122, 0.0685); for (let i = 0; i < 6; i++) put(g, rbox(0.176, 0.0035, 0.004, messing(b), 0), -0.09, 0.055 + i * 0.027, 0.0725);
  put(g, rahmen(0.162, 0.078, 0.146, 0.062, 0.008, dark, 0.004, 0.006), 0.098, 0.168, 0.066);
  put(g, skala(0.148, 0.064, (c, W, H) => { const q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#f0c56e'); q.addColorStop(1, '#a8641f'); c.fillStyle = q; c.fillRect(0, 0, W, H); c.fillStyle = c.strokeStyle = '#2a1a10'; c.textAlign = 'center'; c.font = `700 ${H * 0.16}px Helvetica, Arial, sans-serif`; ['88', '92', '96', '100', '104'].forEach((t, i) => c.fillText(t, W * (0.1 + i * 0.2), H * 0.25)); c.lineWidth = 1.5; for (let i = 0; i <= 40; i++) { c.beginPath(); c.moveTo(W * (0.05 + i * 0.0225), H * 0.34); c.lineTo(W * (0.05 + i * 0.0225), H * (i % 5 ? 0.42 : 0.5)); c.stroke(); } c.font = `600 ${H * 0.13}px Helvetica, Arial, sans-serif`; ['Hamburg', 'Bremen', 'Morgenrot'].forEach((t, i) => c.fillText(t, W * (0.18 + i * 0.32), H * (0.68 + (i % 2) * 0.17))); c.fillStyle = '#b02a18'; c.fillRect(W * 0.7, H * 0.28, W * 0.014, H * 0.7); }, 0.62), 0.098, 0.168, 0.0685);
  knopf(b, g, 0.021, 0.055, 0.085, 0.067, { kappe: 'orange', dreh: 0.7 }); knopf(b, g, 0.021, 0.145, 0.085, 0.067, { kappe: 'cream', dreh: -1 }); for (let i = 0; i < 3; i++) put(g, rbox(0.018, 0.01, 0.01, i ? mat(b, 'cream', 0.5) : mat(b, 'coral', 0.5), 0), 0.078 + i * 0.022, 0.046, 0.07); band(b, g, 'MORGENROT', 0.06, 0.1, 0.115, 0.0682);
  schlauch(g, [[-0.17, 0.225, 0], [-0.14, 0.265, 0], [0.14, 0.265, 0], [0.17, 0.225, 0]], 0.0085, mat(b, 'brown', 0.6), 18); rod(g, [0.17, 0.22, -0.045], [0.25, 0.52, -0.05], 0.0028, m, 6); put(g, ball(0.005, m, 8), 0.25, 0.522, -0.05);
  const sp = new THREE.Object3D(); put(g, sp, -0.09, 0.122, 0.08); b.anchor('speaker', sp);
  talkIndicator(b, { x: -0.09, y: 0.122, z: 0.0735, radius: 0.078, cones: [stoff], led: [0.245, -0.076, 0] });
  useEvent(b, 'radio', b.p('prompt', 'Radio'));
});

// ---------------------------------------------------------------- Küche

registerProp('kuechenkram', (b) => {
  // Kaffeemaschine, Dosen, Brotkasten, Tassen auf der Arbeitsplatte. params: teile
  const met = stahl(b), dark = blende(b); let x = 0;
  for (const p of b.p<string[]>('teile', ['kaffee', 'dosen'])) {
    const g = put(b.group, new THREE.Group(), x, 0, 0);
    if (p === 'kaffee') {
      const c = lack(b, 'orange'); put(g, rbox(0.18, 0.035, 0.25, c, -0.008), 0, 0.0175, 0); put(g, rbox(0.17, 0.3, 0.085, c, -0.008), 0, 0.17, -0.078); put(g, rbox(0.18, 0.075, 0.235, c, -0.012), 0, 0.325, -0.002); put(g, rbox(0.182, 0.008, 0.237, dark, 0), 0, 0.286, -0.002);
      put(g, cyl(0.07, 0.07, 0.005, dark, 24), 0, 0.037, 0.04); topf(g, [[0.058, 0.286], [0.052, 0.25], [0.02, 0.215], [0, 0.215]], dark, 0, 0, 0.042, 20);
      topf(g, [[0.05, 0.04], [0.063, 0.05], [0.066, 0.09], [0.052, 0.15], [0.048, 0.165], [0.054, 0.172]], b.m('glass'), 0, 0, 0.042, 22); topf(g, [[0, 0.043], [0.049, 0.043], [0.061, 0.052], [0.0635, 0.09], [0, 0.0902]], mat(b, 'black', 0.12), 0, 0, 0.042, 22); ring(g, 0.0515, 0.004, met, 0, 0.158, 0.042, Math.PI / 2); topf(g, [[0.052, 0.172], [0.04, 0.184], [0.012, 0.186], [0.01, 0.196], [0, 0.198]], dark, 0, 0, 0.042, 18);
      schlauch(g, [[0.05, 0.158, 0.042], [0.095, 0.15, 0.06], [0.098, 0.09, 0.062], [0.062, 0.075, 0.05]], 0.007, dark, 14); put(g, rbox(0.03, 0.016, 0.008, mat(b, 'coral', 0.4), -0.002), -0.05, 0.325, 0.117); ring(g, 0.007, 0.0016, met, -0.015, 0.325, 0.117); band(b, g, 'MORGENROT', 0.07, 0.045, 0.325, 0.1162); x += 0.3;
    } else if (p === 'dosen') {
      const namen = [tr('Mehl'), tr('Kaffee'), tr('Tee'), tr('Salz')], c = ['orange', 'petrol', 'sun', 'brown'], hex = ['#a8551d', '#28595d', '#a8812f', '#6d3a1a'];
      c.forEach((f, i) => { const h = 0.16 - i * 0.022, r = 0.046; topf(g, [[0, 0], [r, 0], [r, h - 0.012], [r + 0.002, h - 0.012], [r + 0.002, h], [r - 0.004, h + 0.006], [0, h + 0.007]], mat(b, f, 0.4), i * 0.104, 0, 0, 22); put(g, ball(0.009, met, 10), i * 0.104, h + 0.014, 0);
        put(g, new THREE.Mesh(DOSE, druck(b, `dose${i}`, 512, 128, (q, W, H) => { q.fillStyle = hex[i]; q.fillRect(0, 0, W, H); q.fillStyle = '#c9b98d'; q.fillRect(0, H * 0.06, W, H * 0.04); q.fillRect(0, H * 0.9, W, H * 0.04); for (const u of [0, 0.5, 1]) { q.beginPath(); q.ellipse(W * u, H / 2, W * 0.13, H * 0.3, 0, 0, 7); q.fill(); } q.fillStyle = '#2b1a10'; q.font = `700 ${H * 0.28}px Georgia, serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; for (const u of [0, 0.5, 1]) q.fillText(namen[i], W * u, H / 2); }, { rauh: 0.4 })), i * 0.104, h * 0.45, 0).scale.y = h / 0.16; }); x += 0.5;
    } else if (p === 'brot') { const c = lack(b); put(g, capsule(0.09, 0.2, c), 0, 0.09, 0, 0, 0, Math.PI / 2); put(g, rbox(0.38, 0.09, 0.18, c, 0), 0, 0.045, 0); put(g, rbox(0.38, 0.006, 0.184, met, 0), 0, 0.09, 0); put(g, rbox(0.07, 0.014, 0.022, b.m('wood'), -0.004), 0, 0.105, 0.096); band(b, g, tr('BROT'), 0.09, 0, 0.05, 0.0905); x += 0.45; }
    else { ['sun', 'orange', 'petrol'].forEach((f, i) => { const t = put(g, new THREE.Group(), (i % 2) * 0.12, 0, i > 1 ? 0.11 : 0, 0, i * 1.9 + 0.4); tasse(b, t, f, i !== 1); }); const u = put(g, new THREE.Group(), 0.13, 0.006, 0.12); topf(u, [[0, 0.001], [0.03, 0], [0.066, 0.011], [0.0675, 0.0125], [0.03, 0.004], [0, 0.004]], mat(b, 'cream', 0.4), 0, -0.005, 0, 24); put(u, capsule(0.0028, 0.07, met), 0.02, 0.006, 0.01, Math.PI / 2, 0, 0.8); const l = put(u, ball(0.0095, met, 10), -0.012, 0.007, -0.016); l.scale.set(0.8, 0.35, 1.3); l.rotation.y = 0.8; x += 0.25; }
  }
});
const DOSE = new THREE.CylinderGeometry(0.0466, 0.0466, 0.11, 24, 1, true, Math.PI);

registerProp('gewuerzbord', (b) => {
  const cols = ['coral', 'sun', 'mint', 'brown', 'orange'], w = 0.6, wood = b.m('wood');
  for (const y of [0, 0.17]) {
    put(b.group, rbox(w, 0.014, 0.09, wood, 0), 0, y, 0.045); rod(b.group, [-w / 2, y + 0.035, 0.083], [w / 2, y + 0.035, 0.083], 0.0035, messing(b), 6);
    for (let i = 0; i < 7; i++) { const x = -w / 2 + 0.06 + i * 0.08; topf(b.group, [[0, 0.007], [0.025, 0.007], [0.027, 0.012], [0.027, 0.062], [0.02, 0.072], [0.019, 0.078]], b.m('glass'), x, y, 0.042, 12); put(b.group, cyl(0.0235, 0.0235, 0.032 + ((i * 7) % 3) * 0.009, mat(b, cols[(i + (y ? 2 : 0)) % 5], 1), 12), x, y + 0.026 + ((i * 7) % 3) * 0.0045, 0.042); topf(b.group, [[0.0225, 0.076], [0.0235, 0.08], [0.0225, 0.092], [0.008, 0.095], [0.0085, 0.102], [0, 0.104]], wood, x, y, 0.042, 12); etikett(b.group, 0.03, 0.019, bandEtikett(b, [tr('Kümmel'), tr('Salbei'), tr('Nelken')][(i + (y ? 1 : 0)) % 3]), x, y + 0.036, 0.0697); }
  }
  for (const s of [-1, 1]) put(b.group, rbox(0.015, 0.31, 0.094, wood, 0), s * w / 2, 0.135, 0.046);
});

registerProp('milchflaschen', (b) => {
  const g = b.m('glass'), m = stahl(b), milch = mat(b, 'white', 0.4);
  for (let i = 0; i < 4; i++) { const x = (i % 2) * 0.1 - 0.05, z = Math.floor(i / 2) * 0.1 - 0.05, voll = i !== 2; topf(b.group, [[0, 0.012], [0.034, 0.012], [0.037, 0.02], [0.037, 0.13], [0.03, 0.16], [0.018, 0.195], [0.017, 0.22], [0.02, 0.224], [0.02, 0.234]], g, x, 0, z, 16); if (voll) topf(b.group, [[0, 0.016], [0.0335, 0.016], [0.035, 0.022], [0.035, 0.128], [0.028, 0.158], [0.0165, 0.19], [0, 0.19]], milch, x, 0, z, 16); if (i !== 2) topf(b.group, [[0.0215, 0.224], [0.0215, 0.236], [0.018, 0.239], [0, 0.237]], mat(b, i ? 'petrol' : 'coral', 0.35), x, 0, z, 14); }
  for (const y of [0.012, 0.09]) for (const s of [-1, 1]) { rod(b.group, [s * 0.1, y, -0.1], [s * 0.1, y, 0.1], 0.0032, m, 5); rod(b.group, [-0.1, y, s * 0.1], [0.1, y, s * 0.1], 0.0032, m, 5); } for (const s of [-1, 1]) { rod(b.group, [s * 0.1, 0.01, 0], [s * 0.1, 0.28, 0], 0.0032, m, 5); for (const t of [-1, 1]) rod(b.group, [s * 0.1, 0.01, t * 0.1], [s * 0.1, 0.09, t * 0.1], 0.0032, m, 5); }
  rod(b.group, [-0.1, 0.28, 0], [0.1, 0.28, 0], 0.006, mat(b, 'wood'), 8); rod(b.group, [-0.1, 0.012, 0], [0.1, 0.012, 0], 0.0032, m, 5); blatt(b.group, 0.07, 0.09, seite(b, 3), 0.002, 0.004, 1).position.set(0.15, 0.002, 0.05);
});

// ---------------------------------------------------------------- Geräuschkammer, Kinderecke, Schuhe

registerProp('krimskrams', (b) => {
  // Tisch voller Dinge, die nach etwas anderem klingen: Kokosnüsse, Hupe, Glocken, Regenrohr, Rassel
  const top = 0.8, wood = b.m('wood'), brass = messing(b), dark = blende(b);
  put(b.group, rbox(1.7, 0.05, 0.65, wood, 0), 0, top - 0.025, 0); for (const x of [-0.78, 0.78]) for (const z of [-0.26, 0.26]) put(b.group, rbox(0.06, top - 0.05, 0.06, wood, 0), x, (top - 0.05) / 2, z); put(b.group, rbox(1.6, 0.03, 0.55, wood, 0), 0, 0.2, 0);
  put(b.group, rbox(1.5, 0.004, 0.5, mat(b, 'cloth', 1, { pattern: 'carpet' }), 0), 0, top + 0.002, 0.02);
  const hh = top + 0.004, schale = mat(b, 'brown', 1, { pattern: 'carpet', patternScale: 0.04, bump: 1.4 }), innen = mat(b, 'cream', 0.7);
  for (const s of [0, 1]) { const k = put(b.group, new THREE.Group(), -0.6 + s * 0.18, hh + (s ? 0.072 : 0), 0.1, s ? Math.PI - 0.35 : 0); topf(k, [[0, 0.074], [0.03, 0.069], [0.058, 0.048], [0.073, 0.018], [0.075, 0]], schale, 0, 0, 0, 18); topf(k, [[0.075, 0], [0.068, -0.001], [0.052, 0.042], [0.026, 0.06], [0, 0.064]], innen, 0, 0, 0, 18); }
  for (let i = 0; i < 4; i++) { const r = 0.026 + i * 0.011, g = put(b.group, new THREE.Group(), -0.2 + i * 0.13, hh, -0.12); topf(g, [[r, 0], [r * 1.02, r * 0.12], [r * 0.72, r * 0.7], [r * 0.6, r * 1.3], [r * 0.4, r * 1.6], [0, r * 1.68]], brass, 0, 0, 0, 20); topf(g, [[0.004, r * 1.6], [0.007, r * 1.6 + 0.015], [0.009, r * 1.6 + 0.05], [0, r * 1.6 + 0.056]], wood, 0, 0, 0, 10); }
  // Regenrohr mit Ringen
  const rohr = put(b.group, new THREE.Group(), 0.52, hh + 0.043, 0.1, 0, 0.18, Math.PI / 2); topf(rohr, [[0, -0.26], [0.04, -0.26], [0.042, -0.25], [0.042, 0.25], [0.04, 0.26], [0, 0.26]], mat(b, 'wood', 0.5), 0, 0, 0, 16); for (const y of [-0.2, -0.17, 0, 0.17, 0.2]) ring(rohr, 0.042, 0.003, mat(b, y ? 'coral' : 'sun', 0.6), 0, y, 0, Math.PI / 2);
  // Hupe mit Gummiball
  const hupe = put(b.group, new THREE.Group(), -0.07, hh + 0.05, 0.17, 0, 0.25, -Math.PI / 2); topf(hupe, [[0.007, -0.03], [0.008, 0.04], [0.013, 0.09], [0.024, 0.13], [0.05, 0.158], [0.052, 0.16], [0.047, 0.158], [0.02, 0.124]], brass, 0, 0, 0, 22); topf(hupe, [[0, -0.12], [0.022, -0.114], [0.036, -0.09], [0.034, -0.062], [0.014, -0.038], [0.011, -0.02]], mat(b, 'coral', 0.6), 0, 0, 0, 18);
  // Rassel, Schleifpapierklötze
  const rassel = put(b.group, new THREE.Group(), 0.2, hh + 0.034, 0.21, 0, -0.5, Math.PI / 2); topf(rassel, [[0, -0.12], [0.009, -0.118], [0.0075, 0], [0.009, 0.02], [0.03, 0.045], [0.034, 0.07], [0.024, 0.096], [0, 0.104]], mat(b, 'sun', 0.45), 0, 0, 0, 16);
  for (const s of [0, 1]) { put(b.group, rbox(0.09, 0.03, 0.055, wood, 0), -0.36 + s * 0.02, hh + 0.017 + s * 0.034, 0.17, 0, s * 0.5); put(b.group, rbox(0.091, 0.003, 0.056, mat(b, 'clay', 1), 0), -0.36 + s * 0.02, hh + 0.0015 + s * 0.034, 0.17, 0, s * 0.5); }
  for (let i = 0; i < 3; i++) { const g = put(b.group, new THREE.Group(), -0.55 + i * 0.5, 0.215, 0, 0, i * 0.2 - 0.15), m = einband(b, ['#6b4a2c', '#7d4a22', '#8a6d45'][i]); put(g, rbox(0.31, 0.2, 0.3, m, 0), 0, 0.1, 0); put(g, rbox(0.32, 0.05, 0.31, m, 0), 0, 0.2, 0); put(g, rbox(0.08, 0.025, 0.002, dark, 0), 0, 0.13, 0.151); etikett(g, 0.13, 0.081, bandEtikett(b, [tr('Regen'), tr('Schritte'), tr('Türen')][i]), 0, 0.066, 0.1512, 0, 0, 0.03); }
  b.collide(1.7, 0.65, 0.95);
});

registerProp('spielzeug', (b) => {
  const r = rng(b.id), cols = ['petrol', 'coral', 'sky', 'mint', 'orange', 'sun'], wood = mat(b, 'wood', 0.6), g = b.group;
  // Ringpyramide, Glockenspiel mit Schlägel, Ball, Klötze, Kreisel
  put(g, cyl(0.075, 0.08, 0.014, wood, 24), 0, 0.007, 0); put(g, cyl(0.008, 0.008, 0.17, wood, 10), 0, 0.09, 0); for (let i = 0; i < 6; i++) { const q = 0.056 - i * 0.006; put(g, new THREE.Mesh(new THREE.TorusGeometry(q - 0.008, 0.0125, 8, 22), mat(b, cols[i], 0.45)), 0, 0.027 + i * 0.0225, 0, Math.PI / 2); } put(g, ball(0.017, mat(b, 'coral', 0.4), 12), 0, 0.176, 0);
  for (let i = 0; i < 8; i++) { const l = 0.19 - i * 0.014; put(g, rbox(0.027, 0.006, l, mat(b, cols[i % 6], 0.35), 0), 0.21 + i * 0.034, 0.033, 0.1); for (const s of [-1, 1]) put(g, ball(0.0035, stahl(b), 6), 0.21 + i * 0.034, 0.037, 0.1 + s * (0.06 - i * 0.004)); } for (const s of [-1, 1]) put(g, rbox(0.29, 0.024, 0.012, wood, 0), 0.33, 0.017, 0.1 + s * 0.05, 0, s * 0.09); rod(g, [0.2, 0.045, 0.2], [0.4, 0.012, 0.23], 0.0035, wood, 6); put(g, ball(0.013, mat(b, 'coral', 0.4), 10), 0.4, 0.013, 0.23);
  put(g, new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), druck(b, 'ball', 256, 128, (c, W, H) => { ['#8f2f1c', '#c9b98d', '#28595d', '#c9b98d', '#a8551d', '#c9b98d'].forEach((f, i) => { c.fillStyle = f; c.fillRect((W * i) / 6, 0, W / 6 + 1, H); }); c.fillStyle = '#8f2f1c'; c.fillRect(0, 0, W, H * 0.13); c.fillRect(0, H * 0.87, W, H * 0.13); }, { rauh: 0.4 })), -0.22, 0.075, 0.12, 0.7, 0.4, 0.5);
  const kr = put(g, new THREE.Group(), 0.09, 0.034, 0.36, 0.42, 0, 0.5); topf(kr, [[0, -0.05], [0.004, -0.04], [0.03, -0.012], [0.05, 0.004]], mat(b, 'coral', 0.35), 0, 0, 0, 20); topf(kr, [[0.05, 0.004], [0.034, 0.018], [0.006, 0.024], [0.0045, 0.06], [0.008, 0.066], [0, 0.07]], mat(b, 'sun', 0.35), 0, 0, 0, 20);
  for (let i = 0; i < 4; i++) put(g, rbox(0.06, 0.06, 0.06, mat(b, cols[Math.floor(r() * 6)], 0.55), -0.005), -0.14 + r() * 0.16, 0.03, 0.27 + r() * 0.12, 0, r() * 3, 0);
});

/** Leisten eines Schuhs: Sohle und Oberteil aus Schnitten, vorn rund, hinten offen. Zeigt nach +Z. */
function schuhForm(hoch: number, seite: number): THREE.BufferGeometry {
  const key = `${hoch}|${seite}`; const da = SCHUHE.get(key); if (da) return da;
  const L = [-0.13, -0.12, -0.08, -0.02, 0.05, 0.1, 0.126, 0.134], W = [0.018, 0.031, 0.034, 0.033, 0.041, 0.038, 0.024, 0.006], H = [0.04, 0.052, 0.05, 0.046, 0.036, 0.028, 0.02, 0.012], seg = 10, pos: number[] = [], ix: number[] = [];
  L.forEach((z, i) => { for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI, c = Math.cos(a), s = Math.sin(a); pos.push(c * W[i] + (i > 3 ? 0.004 * seite : 0), 0.014 + Math.pow(s, 0.65) * H[i] * hoch, z); } });
  for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, c = a + seg + 1; if (i > 0 && i < 3 && k > 1 && k < seg - 2) continue; ix.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 === 0 ? [pos[i], pos[i + 2]] : [])), 2)); g.setIndex(ix); g.computeVertexNormals(); SCHUHE.set(key, g); return g;
}
const SCHUHE = new Map<string, THREE.BufferGeometry>();
function schuh(b: B, p: THREE.Object3D, m: THREE.Material, x: number, z: number, s: number, gross: number, hoch: number, sohle = 0.014): THREE.Group {
  const g = put(p, new THREE.Group(), x, 0, z); g.scale.setScalar(gross); const dark = blende(b);
  put(g, new THREE.Mesh(schuhForm(hoch, s), m)); put(g, rbox(0.066, sohle, 0.2, dark, 0), 0.001, sohle / 2, -0.028); put(g, cyl(0.041, 0.041, sohle, dark, 14), 0.004 * s, sohle / 2, 0.088); put(g, rbox(0.05, 0.002, 0.14, mat(b, 'wood', 0.95), 0), 0, 0.017, -0.06);
  return g;
}

registerProp('schuhe', (b) => {
  // Schuhe, paarweise, ordentlich: Halbschuhe mit Schnürung, Slipper, Kinderschuhe. params: pairs, cols
  const pairs = b.p('pairs', 6), cols = b.p('cols', 6), colors = ['cloth', 'brown', 'wood', 'petrol', 'coral', 'black'];
  for (let i = 0; i < pairs; i++) {
    const x = (i % cols) * 0.34, z = Math.floor(i / cols) * 0.42, m = b.m({ color: colors[(i * 5 + 2) % 6], roughness: 0.42, grime: 1.7, doubleSided: true } as never), gross = 0.78 + ((i * 7) % 5) * 0.07, kreide = mat(b, 'cream', 1);
    for (const s of [-1, 1]) { const g = schuh(b, b.group, m, x + s * 0.058, z, s, gross, i % 3 === 1 ? 0.85 : 1.15); if (i % 3 !== 1) for (let k = 0; k < 3; k++) put(g, rbox(0.03, 0.0025, 0.004, kreide, 0), 0.003, 0.0665 - k * 0.0085, 0.006 + k * 0.017, 0.5); else put(g, rbox(0.05, 0.004, 0.012, messing(b), 0), 0.003, 0.05, 0.03, 0.4); }
  }
});

registerProp('hausschuhe', (b) => {
  // Karierte Pantoffeln mit Filzsohle und Fellkante. params: color, n
  const c = b.m({ color: b.p('color', 'coral'), pattern: 'checker', patternColor: 'brown', patternScale: 0.05, roughness: 1, grime: 1.4, doubleSided: true, patternInObjectSpace: true } as never), fell = mat(b, 'clay', 1, { pattern: 'carpet' }), n = b.p('n', 1), r = rng(b.id);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const g = schuh(b, b.group, c, s * 0.06 + i * 0.26, s * 0.02 * r(), s, 0.95, 1.05, 0.012); g.rotation.y = (r() - 0.5) * 0.35; schlauch(g, [[-0.034, 0.03, -0.03], [-0.03, 0.055, -0.018], [0, 0.066, -0.008], [0.03, 0.055, -0.018], [0.034, 0.03, -0.03]], 0.007, fell, 10); }
});

// ---------------------------------------------------------------- Masken

let quelle: { geo: THREE.BufferGeometry; zu: THREE.Material | THREE.Material[]; geoOffen: THREE.BufferGeometry; offen: THREE.Material | THREE.Material[] } | null = null;
let stil: unknown = null;
/** Form und Gips der Maske, einmal je Stil gebaut. */
function maske(b: B): NonNullable<typeof quelle> {
  if (!quelle || stil !== b.ctx.style) {
    const c = gipsmaske(b.ctx.style.materials, false), o = gipsmaske(b.ctx.style.materials, true);
    quelle = { geo: c.geo, zu: c.mat, geoOffen: o.geo, offen: o.mat }; stil = b.ctx.style;
  }
  return quelle;
}

registerProp('gipsmaske', (b) => {
  /**
   * Gipsabdruck eines Spenders im Schaukasten, mit Nummer. Schaut man weg oder blinzelt, sind die Augen einen Moment offen.
   * params: nr (0 ohne Schild), scale. api: setOpen(true | false | null), setText
   */
  const s = b.p('scale', 1.95), nr = b.p('nr', 0), src = maske(b), gold = messing(b), rand = blende(b), zufall = rng(b.id);
  const g = put(b.group, part('maske'), 0, 0.03, 0.02); g.scale.setScalar(s);
  const closed = put(g, new THREE.Mesh(src.geo, src.zu), 0, 0, -0.035), open = put(g, new THREE.Mesh(src.geoOffen, src.offen), 0, 0, -0.035);
  closed.castShadow = open.castShadow = true; open.visible = false;
  // Schaukasten: schwarzer Lackrahmen, innen Messingkante und gespannter Stoff mit Ziernägeln
  put(b.group, rbox(0.4, 0.5, 0.008, rand, 0), 0, 0, 0.004); put(b.group, rahmen(0.43, 0.53, 0.375, 0.475, 0.052, rand, 0.004, 0.008), 0, 0, 0); put(b.group, rahmen(0.379, 0.479, 0.366, 0.466, 0.044, gold, 0.004, 0.004), 0, 0, 0);
  put(b.group, rbox(0.38, 0.48, 0.004, b.m({ color: 'cloth', pattern: 'carpet', grime: 1.6, roughness: 1 } as never), 0), 0, 0, 0.012);
  for (let i = 0; i < 9; i++) for (const y of [-1, 1]) put(b.group, ball(0.0042, gold, 6), -0.168 + i * 0.042, y * 0.222, 0.0155); for (let i = 1; i < 11; i++) for (const x of [-1, 1]) put(b.group, ball(0.0042, gold, 6), x * 0.168, -0.222 + i * 0.0404, 0.0155);
  let plate: THREE.Mesh | null = null;
  if (nr) {
    put(b.group, rbox(0.17, 0.056, 0.004, mat(b, 'wood'), 0), 0, -0.238, 0.054); put(b.group, rahmen(0.174, 0.06, 0.15, 0.042, 0.006, gold, 0.003, 0.004), 0, -0.238, 0.054); schrauben(b, b.group, 0.162, 0, 0.06, 0.003, 0, -0.238);
    plate = put(b.group, b.sign(String(nr).padStart(4, '0'), { width: 0.15, aspect: 3.5, bg: '#a3956e', fg: '#24160e' }), 0, -0.238, 0.0565);
    // Anhänger an der Kordel, mit dem Datum des Abdrucks
    const t = put(b.group, new THREE.Group(), 0.12, 0.2, 0.05, 0, 0, 0.1 + zufall() * 0.2); schlauch(t, [[0, 0.04, -0.005], [0.004, 0.02, 0.003], [0, -0.004, 0]], 0.0012, mat(b, 'coral', 1), 6); etikett(t, 0.036, 0.056, druck(b, 'abdruck', 96, 150, (c, W, H, r) => { papierGrund(c, W, H, r, '#a8946a'); c.fillStyle = '#17120f'; c.beginPath(); c.arc(W / 2, H * 0.09, W * 0.06, 0, 7); c.fill(); c.fillStyle = '#22304a'; c.font = `${H * 0.13}px ${HAND}`; c.textAlign = 'center'; c.fillText('Nov.', W / 2, H * 0.4); c.fillText('1979', W / 2, H * 0.58); c.strokeStyle = '#8f2f1c'; c.lineWidth = 4; c.beginPath(); c.moveTo(W * 0.2, H * 0.72); c.lineTo(W * 0.45, H * 0.86); c.lineTo(W * 0.82, H * 0.66); c.stroke(); }, { seiten2: true }), 0, -0.03, 0.001);
  }
  b.api('setText', ((t: string) => plate?.userData.setText(t)) as never);
  const rnd = rng(b.id + 'x'), wp = new THREE.Vector3(), cam = new THREE.Vector3(), dir = new THREE.Vector3();
  let forced: boolean | null = null, hold = 0, away = 0;
  b.onUpdate((dt) => {
    const decay = (b.ctx.style as { decay?: number }).decay ?? 0;
    b.ctx.camera.getWorldPosition(cam); b.ctx.camera.getWorldDirection(dir); g.getWorldPosition(wp);
    const to = wp.sub(cam), dist = to.length(), seen = !b.ctx.eyesClosed && to.dot(dir) / Math.max(dist, 0.01) > 0.72;
    if (decay > 0.3) { if (!seen) { away += dt; if (away > 1 + rnd()) hold = 0.12 + rnd() * 0.35; } else { away = 0; hold -= dt; } }
    const o = forced ?? (decay > 0.3 && (!seen || hold > 0));
    if (o !== open.visible) { open.visible = o; closed.visible = !o; }
    // Dreht sich im Rücken des Spielers ein Stück zu ihm hin
    if (!seen && decay > 0.3 && dist < 7) { b.group.updateWorldMatrix(true, false); const l = b.group.worldToLocal(cam.clone()); g.rotation.y = THREE.MathUtils.clamp(Math.atan2(l.x, l.z), -0.5, 0.5) * Math.min(1, (decay - 0.3) * 2); }
  });
  b.api('setOpen', ((v: boolean | null) => { forced = v; }) as never);
  b.anchor('face', g);
  useEvent(b, 'gipsmaske', b.p('prompt', null as string | null));
});

/** Was auf dem Schminktisch steht: Tiegel, Puderdose, Lippenstifte, Pinsel im Glas, Bürste. `y` ist die Tischhöhe. */
export function schminkzeug(b: B, g: THREE.Object3D, y: number): void {
  const gold = messing(b), dark = blende(b), glas = b.m('glass'), t = (x: number, z: number, ry = 0): THREE.Group => put(g, new THREE.Group(), x, y, z, 0, ry);
  for (const [x, z, c, k] of [[-0.52, 0.17, 'petrol', 1.1], [-0.44, 0.26, 'coral', 0.8], [0.5, 0.18, 'orange', 1.15], [0.4, 0.3, 'cream', 0.85]] as const) { const q = t(x, z); q.scale.setScalar(k); topf(q, [[0, 0], [0.033, 0], [0.036, 0.004], [0.036, 0.03], [0.032, 0.034]], mat(b, c, 0.35), 0, 0, 0, 18); topf(q, [[0.037, 0.032], [0.038, 0.035], [0.038, 0.046], [0.034, 0.05], [0, 0.051]], gold, 0, 0, 0, 18); }
  for (const [x, z, h] of [[-0.35, 0.16, 0.13], [-0.3, 0.2, 0.1]] as const) { const q = t(x, z); topf(q, [[0, 0], [0.024, 0], [0.026, 0.006], [0.026, h * 0.55], [0.009, h * 0.72], [0.009, h * 0.86]], glas, 0, 0, 0, 14); put(q, cyl(0.022, 0.022, h * 0.32, mat(b, 'orange', 0.2), 14), 0, h * 0.19, 0); topf(q, [[0.012, h * 0.84], [0.013, h], [0, h * 1.03]], dark, 0, 0, 0, 12); }
  const p = t(0.12, 0.35); topf(p, [[0, 0], [0.052, 0], [0.055, 0.005], [0.055, 0.016], [0.05, 0.02], [0.05, 0.014], [0, 0.014]], gold, 0, 0, 0, 26); put(p, cyl(0.048, 0.048, 0.003, mat(b, 'clay', 1), 24), 0, 0.0155, 0); const q = put(p, new THREE.Group(), 0.03, 0.019, -0.01, 0.3); topf(q, [[0, 0], [0.032, 0.001], [0.036, 0.009], [0.028, 0.018], [0, 0.02]], mat(b, 'coral', 1, { pattern: 'carpet' }), 0, 0, 0, 16);
  for (let i = 0; i < 3; i++) { const l = t(0.24 + i * 0.035, 0.36 - i * 0.02); if (i === 2) { l.rotation.z = Math.PI / 2; l.position.y += 0.009; } put(l, cyl(0.009, 0.009, 0.036, dark, 12), 0, 0.018, 0); put(l, cyl(0.0075, 0.0075, 0.014, gold, 12), 0, 0.043, 0); put(l, cyl(0.0035, 0.006, 0.016, mat(b, ['coral', 'brown', 'coral'][i], 0.4), 10), 0, 0.057, 0); }
  const gl = t(-0.18, 0.2); topf(gl, [[0, 0], [0.03, 0], [0.033, 0.075]], glas, 0, 0, 0, 16); for (let i = 0; i < 5; i++) { const a = i * 1.3, s: P3 = [Math.cos(a) * 0.012, 0.004, Math.sin(a) * 0.012], e: P3 = [Math.cos(a) * 0.036, 0.14 + (i % 3) * 0.012, Math.sin(a) * 0.036]; rod(gl, s, e, 0.0028, mat(b, 'wood'), 6); const f = put(gl, cyl(0.011, 0.005, 0.03, mat(b, i % 2 ? 'brown' : 'clay', 1), 10), e[0] * 1.08, e[1] + 0.012, e[2] * 1.08); f.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2); }
  const bu = t(-0.1, 0.38, 0.35); put(bu, rbox(0.1, 0.012, 0.042, mat(b, 'wood', 0.4), -0.005), -0.03, 0.022, 0); put(bu, rbox(0.1, 0.012, 0.018, mat(b, 'wood', 0.4), -0.005), 0.06, 0.022, 0); put(bu, rbox(0.088, 0.016, 0.034, mat(b, 'cloth', 1, { pattern: 'carpet' }), 0), -0.03, 0.009, 0);
  const wa = t(0.34, 0.4); gedreht(wa, [[0.02, 0], [0.02, 0.05]], mat(b, 'coral', 0.7), 0, 0.02, -0.025, 14);
}
