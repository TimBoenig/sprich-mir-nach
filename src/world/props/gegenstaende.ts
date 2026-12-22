import * as THREE from 'three';
import { bake, ball, cyl, part, put, rbox } from '../build/shapes';
import { bildFlaeche } from '../build/bilder';
import type { CarryItem } from '../interact/types';
import { bandEtikett, blatt, blattGeo, druck, einband, etikett, HAND, papierGrund, schnitt, sonne } from './druck';
import { band, blende, gedreht, gestanzt, lack, rahmen, ring, rundeSkala, schlauch, schrauben, spule, stahl, tafel, type P3 } from './geraet';
import { registerProp, type PropBuild } from './registry';
import { rng, useEvent } from './rooms2';
import { tr } from '../../i18n/lang';

/**
 * Was man in die Hand nimmt oder aus der Nähe ansieht (docs/art.md, „Gegenstände“). Gleiche Teile wie die Geräte (geraet.ts),
 * Papier und Etiketten aus druck.ts. Tragbares liegt mit dem Ursprung auf der Tischplatte, +Z zeigt zum Betrachter.
 */
const deg = THREE.MathUtils.degToRad, PI2 = Math.PI * 2;
type B = PropBuild;
/** Material, das am Gegenstand hängt: Beim Tragen wandert das Muster sonst durch die Welt. */
const mat = (b: B, color: string, roughness = 0.55, more: object = {}): THREE.Material => b.m({ color, roughness, patternInObjectSpace: true, ...more } as never);
const leder = (b: B, color = 'brown'): THREE.Material => mat(b, color, 0.62, { pattern: 'carpet', patternScale: 0.05, bump: 0.5, grime: 1.3 });
const messing = (b: B): THREE.Material => mat(b, 'sun', 0.42, { metalness: 0.55, grime: 1.1 });
/** Drehkörper mit Achse nach oben. */
const topf = (p: THREE.Object3D, profil: [number, number][], m: THREE.Material, x = 0, y = 0, z = 0, seg = 28): THREE.Mesh => put(p, new THREE.Mesh(new THREE.LatheGeometry(profil.map(([r, h]) => new THREE.Vector2(r, h)), seg), m), x, y, z);

// ---------------------------------------------------------------- Geschirr

/** Steinguttasse mit Randstreifen, Morgensonne und einem Rest Tee. */
export function tasse(b: B, g: THREE.Object3D, farbe: string, voll = true): void {
  const glasur = mat(b, farbe, 0.32, { grime: 0.8 }), innen = mat(b, 'cream', 0.4), rand = mat(b, 'brown', 0.4);
  topf(g, [[0, 0.004], [0.028, 0.004], [0.03, 0], [0.034, 0.002], [0.038, 0.01], [0.043, 0.03], [0.044, 0.078], [0.0455, 0.084]], glasur);
  topf(g, [[0.0455, 0.084], [0.0445, 0.0865], [0.0425, 0.084]], rand); topf(g, [[0.0425, 0.084], [0.0405, 0.06], [0.036, 0.02], [0, 0.014]], innen);
  if (voll) { put(g, cyl(0.041, 0.041, 0.001, mat(b, 'brown', 0.12, { grime: 0.2 }), 28), 0, 0.071, 0); topf(g, [[0.0408, 0.074], [0.0412, 0.0715]], rand); }
  schlauch(g, [[0.042, 0.071, 0], [0.06, 0.074, 0], [0.073, 0.06, 0], [0.07, 0.036, 0], [0.055, 0.024, 0], [0.04, 0.026, 0]], 0.0055, glasur, 18);
  // Aufdruck: schmiegt sich an die Wölbung
  const motiv = druck(b, `tasse|${farbe}`, 512, 160, (c, W, H) => {
    c.fillStyle = farbe === 'orange' ? '#8f4a1c' : farbe === 'petrol' ? '#25585c' : '#ab8233'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#5a2c12'; c.fillRect(0, H * 0.02, W, H * 0.09); c.fillRect(0, H * 0.89, W, H * 0.09); c.fillStyle = '#d3bf8c'; c.fillRect(0, H * 0.14, W, H * 0.03); c.fillRect(0, H * 0.83, W, H * 0.03);
    for (const x of [0.25, 0.75]) sonne(c, W * x, H * 0.66, H * 0.3, '#d3bf8c');
  }, { rauh: 0.35 });
  put(g, new THREE.Mesh(TASSENBAND, motiv), 0, 0.052, 0);
}
const TASSENBAND = new THREE.CylinderGeometry(0.0447, 0.0442, 0.044, 28, 1, true);

/** Kanne aus Emaille mit langem Hals und Brause. */
function giesskanne(b: B, g: THREE.Object3D): void {
  const email = mat(b, 'petrol', 0.38, { grime: 1.2 }), rand = blende(b), hell = mat(b, 'cream', 0.4);
  topf(g, [[0, 0.004], [0.088, 0.004], [0.096, 0], [0.1, 0.008], [0.098, 0.02], [0.088, 0.125], [0.072, 0.155], [0.07, 0.17]], email); topf(g, [[0.07, 0.17], [0.073, 0.174], [0.069, 0.176], [0.066, 0.17], [0.066, 0.14], [0, 0.13]], rand);
  put(g, cyl(0.0985, 0.0995, 0.008, hell, 28), 0, 0.022, 0); put(g, cyl(0.0905, 0.092, 0.005, hell, 28), 0, 0.1, 0);
  const hals = new THREE.CatmullRomCurve3([[0.085, 0.04, 0], [0.15, 0.06, 0], [0.19, 0.13, 0], [0.235, 0.215, 0]].map((p) => new THREE.Vector3(...(p as P3))));
  put(g, new THREE.Mesh(new THREE.TubeGeometry(hals, 16, 0.0115, 9), email)); const brause = put(g, new THREE.Group(), 0.244, 0.232, 0, 0, 0, deg(-32)); topf(brause, [[0.011, -0.012], [0.027, 0.012], [0.027, 0.016], [0, 0.02]], messing(b), 0, 0, 0, 20);
  schlauch(g, [[-0.084, 0.05, 0], [-0.14, 0.07, 0], [-0.15, 0.13, 0], [-0.11, 0.18, 0], [-0.068, 0.165, 0]], 0.0075, email, 20); schlauch(g, [[-0.062, 0.17, 0], [-0.03, 0.225, 0], [0.03, 0.225, 0], [0.062, 0.17, 0]], 0.0065, email, 18); put(g, cyl(0.0105, 0.0105, 0.05, mat(b, 'wood', 0.6), 12), 0, 0.2235, 0, 0, 0, Math.PI / 2);
}

// ---------------------------------------------------------------- Bänder

/** Diktatband: Spule in der aufgeklappten Pappschachtel, Etikett mit Nummer. */
function diktatband(b: B, g: THREE.Object3D, nr: string): void {
  const pappe = mat(b, 'petrol', 0.85, { grime: 1.3 }), innen = mat(b, 'wood', 0.95), s = 0.196;
  put(g, rbox(s, 0.004, s, pappe, 0), 0, 0.002, 0); put(g, rbox(s - 0.006, 0.001, s - 0.006, innen, 0), 0, 0.0045, 0);
  for (const k of [-1, 1]) { put(g, rbox(s, 0.022, 0.003, pappe, 0), 0, 0.013, k * (s / 2 - 0.0015)); put(g, rbox(0.003, 0.022, s, pappe, 0), k * (s / 2 - 0.0015), 0.013, 0); }
  const rolle = put(g, new THREE.Group(), 0, 0.006, 0, -Math.PI / 2, 0, 0.6); spule(b, rolle, 0.086, 0.85);
  // Deckel steht hinten offen, innen das Etikett
  const deckel = put(g, new THREE.Group(), 0, 0.024, -s / 2, deg(-14)); put(deckel, rbox(s + 0.004, s, 0.004, pappe, 0), 0, s / 2, 0); put(deckel, rbox(s - 0.004, s - 0.008, 0.001, innen, 0), 0, s / 2, 0.0025); for (const k of [-1, 1]) put(deckel, rbox(0.003, s, 0.014, pappe, 0), k * (s / 2 + 0.0005), s / 2, 0.007); put(deckel, rbox(s, 0.003, 0.014, pappe, 0), 0, s - 0.0015, 0.007);
  etikett(deckel, 0.16, 0.1, bandEtikett(b, nr), 0, s * 0.52, 0.0045, 0, 0, deg(-1.5));
  // loses Bandende
  schlauch(g, [[0.07, 0.016, 0.05], [0.1, 0.03, 0.09], [0.11, 0.012, 0.125], [0.085, 0.004, 0.15], [0.05, 0.003, 0.142]], 0.0016, mat(b, 'brown', 0.2), 20);
}

/** Diktiergerät: Blechgehäuse, zwei Spulen unter Glas, Tastenreihe, Aussteuerung. Liefert die Spulen und die Aufnahmelampe. */
function diktiergeraet(b: B, g: THREE.Object3D, farbe: string, schild: string): { reels: THREE.Group[]; lampe: THREE.Mesh; an: THREE.Material; aus: THREE.Material } {
  const w = 0.2, d = 0.135, h = 0.046, gehaeuse = lack(b, farbe), dark = blende(b), steel = stahl(b), t = put(g, new THREE.Group(), 0, h, 0, -Math.PI / 2);
  put(g, rbox(w, h - 0.006, d, gehaeuse, -0.008), 0, h / 2 + 0.003, 0); put(g, rbox(w - 0.012, 0.012, d - 0.012, dark, 0), 0, 0.006, 0);
  // Oben (lokale Ebene: +Y ist hinten): Bandfach
  const fach = put(t, rahmen(0.13, 0.076, 0.116, 0.062, 0.005, steel, 0.012, 0.008), -0.026, 0.019, 0); fach.position.z = 0; put(t, rbox(0.118, 0.064, 0.001, dark, 0), -0.026, 0.019, 0.0006);
  const reels = [-1, 1].map((s) => { const r = put(t, part('spule'), -0.026 + s * 0.029, 0.022, 0.0008); r.scale.set(1, 1, 0.32); spule(b, r, 0.026, s < 0 ? 0.9 : 0.35); bake(r); return r; });
  for (const s of [-1, 1]) put(t, cyl(0.0022, 0.0022, 0.004, steel, 8), -0.026 + s * 0.05, -0.006, 0.002, Math.PI / 2); put(t, rbox(0.1, 0.0012, 0.0015, mat(b, 'brown', 0.25), 0), -0.026, -0.0085, 0.003);
  // Tasten vorn, eine davon rot
  put(t, rbox(0.128, 0.03, 0.002, dark, 0), -0.026, -0.0435, 0.0005); for (let i = 0; i < 5; i++) { const k = put(t, rbox(0.021, 0.024, 0.009, i ? mat(b, 'cream', 0.5) : mat(b, 'coral', 0.5), -0.002), -0.077 + i * 0.0255, -0.0435, i === 1 ? 0.003 : 0.0055); k.rotation.x = 0.1; }
  // Rechts: Lautsprecherschlitze, Rad, Zeiger
  for (let i = 0; i < 7; i++) put(t, rbox(0.038, 0.0022, 0.001, dark, 0), 0.068, 0.046 - i * 0.006, 0.0002);
  put(t, rahmen(0.042, 0.026, 0.035, 0.019, 0.004, steel, 0.003, 0.003), 0.068, -0.016, 0); etikett(t, 0.036, 0.02, druck(b, 'pegel', 128, 72, (c, W, H) => { c.fillStyle = '#b98a3e'; c.fillRect(0, 0, W, H); c.strokeStyle = '#2a1a10'; c.lineWidth = 4; c.beginPath(); c.arc(W / 2, H * 1.25, H * 0.95, -2.35, -1.2); c.stroke(); c.strokeStyle = '#8f2f1c'; c.lineWidth = 9; c.beginPath(); c.arc(W / 2, H * 1.25, H * 0.95, -1.2, -0.8); c.stroke(); c.strokeStyle = '#1a1208'; c.lineWidth = 3; c.beginPath(); c.moveTo(W / 2, H); c.lineTo(W * 0.3, H * 0.3); c.stroke(); }), 0.068, -0.016, 0.0012);
  const rad = put(g, cyl(0.013, 0.013, 0.012, dark, 20), w / 2 - 0.002, h * 0.6, 0.01); for (let i = 0; i < 16; i++) { const a = (i / 16) * PI2; put(g, rbox(0.0016, 0.012, 0.0016, steel, 0), rad.position.x + Math.cos(a) * 0.0132, rad.position.y, 0.01 + Math.sin(a) * 0.0132, 0, -a); }
  const aus = mat(b, 'brown', 0.3), an = b.glow('coral', 2.4); ring(t, 0.0055, 0.0014, steel, 0.068, -0.046, 0.0008); const lh = put(t, part('lampe'), 0.068, -0.046, 0.001), lampe = put(lh, ball(0.0045, aus, 10));
  // Vorderkante: Schild; Trageschlaufe links
  if (schild) etikett(g, 0.074, 0.026, druck(b, `diktat|${schild}`, 256, 90, (c, W, H, r) => { papierGrund(c, W, H, r, '#b3a57e'); c.fillStyle = '#22304a'; c.font = `${H * 0.72}px ${HAND}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(schild, W / 2, H * 0.55); }), -0.03, h * 0.52, d / 2 + 0.0006, 0, 0, deg(1.5));
  schrauben(b, g, w - 0.024, h - 0.026, d / 2, 0.0026, 0, h / 2 + 0.003);
  schlauch(g, [[-w / 2 + 0.003, h * 0.6, -0.045], [-w / 2 - 0.026, h * 0.35, -0.03], [-w / 2 - 0.034, 0.006, 0.01], [-w / 2 - 0.018, 0.005, 0.045], [-w / 2 + 0.003, h * 0.6, 0.045]], 0.0032, leder(b), 22);
  return { reels, lampe, an, aus };
}

registerProp('diktiergeraet', (b) => {
  /** Morgenroths Diktiergerät (Story, act3.decoy). api.run(true): Spulen drehen, Lampe brennt. */
  const g = put(b.group, new THREE.Group()); g.scale.setScalar(1.18);
  const { reels, lampe, an, aus } = diktiergeraet(b, g, 'petrol', 'Dr. M.'); let on = false;
  b.api('run', ((v: boolean) => { on = v; lampe.material = v ? an : aus; }) as never);
  b.onUpdate((dt) => { if (on) for (const r of reels) r.rotation.z -= dt * 3; });
});

registerProp('spule', (b) => {
  // Einzelne Tonbandspule, angelehnt oder liegend. params: flat, text, size
  const flat = b.p('flat', false), g = put(b.group, new THREE.Group(), 0, flat ? 0.002 : 0.13, 0, flat ? -Math.PI / 2 : deg(-16)), text = b.p('text', '');
  spule(b, g, 0.13, 0.55 + rng(b.id)() * 0.4, -0.006);
  if (text) {
    // Dunkles Kärtchen vor der Spule: auf hellem Blech überstrahlt die Taschenlampe jede Schrift
    put(g, rbox(0.256, 0.09, 0.006, b.m('wood'), 0), 0, -0.07, 0.03); put(g, rahmen(0.262, 0.096, 0.236, 0.07, 0.005, messing(b), 0.004, 0.006), 0, -0.07, 0.032); schrauben(b, g, 0.246, 0, 0.036, 0.003, 0, -0.07);
    put(g, b.sign(text, { width: 0.236, aspect: 3.37, fg: '#f1e6c8', bg: '#17120f' }), 0, -0.07, 0.0335);
  }
  b.group.scale.setScalar(b.p('size', 1));
  useEvent(b, 'spule', b.p('prompt', null as string | null));
});

// ---------------------------------------------------------------- Bücher, Hefte, Schlüssel

/** Gebundenes Buch, liegt flach. Rücken links. Gibt die Höhe des Deckels zurück. */
export function buch(b: B, g: THREE.Object3D, w: number, d: number, h: number, deckel: THREE.Material, ecken = true): number {
  const t = 0.0035, blk = schnitt(b);
  put(g, rbox(w, t, d, deckel, 0), 0, t / 2, 0); put(g, rbox(w, t, d, deckel, 0), 0, h - t / 2, 0, 0, 0.006);
  put(g, rbox(w - 0.012, h - 2 * t, d - 0.01, blk, 0), -0.002, h / 2, 0);
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(h / 2, h / 2, d, 10, 1, false, Math.PI, Math.PI), deckel), -w / 2 + 0.001, h / 2, 0, Math.PI / 2, 0, 0).scale.x = 0.7;
  if (ecken) for (const z of [-1, 1]) put(g, rbox(0.016, t + 0.0016, 0.016, messing(b), 0), w / 2 - 0.0075, h - t / 2, z * (d / 2 - 0.0075));
  return h;
}

registerProp('heft', (b) => {
  // Akte oder Buch zum Lesen, liegt flach. params: text, w, aspect, color ('paper': dünnes Heft, sonst gebunden)
  const w = b.p('w', 0.22), a = b.p('aspect', 0.75), d = w / a, farbe = b.p('color', 'paper'), g = b.group, titel = b.p('text', '');
  if (farbe === 'paper') {
    blatt(g, w, d, druck(b, 'heftblatt', 64, 64, (c, W, H, r) => papierGrund(c, W, H, r), { seiten2: true }), 0.001, 0.003, 1).rotation.y = 0.05;
    put(g, rbox(w - 0.004, 0.003, d - 0.004, schnitt(b), 0), 0, 0.003, 0);
    for (const z of [-0.25, 0.25]) put(g, rbox(0.0012, 0.0012, 0.014, stahl(b), 0), -w / 2 + 0.004, 0.007, z * d);
    put(g, b.sign(titel, { width: w, aspect: a, bg: '#b9ab86' }), 0, 0.0062, 0, -Math.PI / 2);
  } else {
    const h = buch(b, g, w, d, 0.026, leder(b, farbe === 'coral' ? 'brown' : 'petrol'));
    put(g, rbox(w * 0.76, 0.0012, d * 0.36, messing(b), 0), 0.004, h + 0.0004, -d * 0.1); put(g, b.sign(titel, { width: w * 0.73, aspect: (w * 0.73) / (d * 0.335), bg: '#b9ab86' }), 0.004, h + 0.0015, -d * 0.1, -Math.PI / 2);
    // Leseband, herausstehende Zettel
    put(g, rbox(0.007, 0.0008, 0.05, mat(b, 'coral', 0.8), 0), 0.02, 0.012, d / 2 + 0.018, 0.25); const r = rng(b.id);
    for (let i = 0; i < 3; i++) put(g, rbox(0.022, 0.0006, 0.016, mat(b, ['sun', 'cream', 'sky'][i], 0.9), 0), w / 2 + 0.002, 0.008 + i * 0.004, -d * 0.32 + i * d * 0.26 + r() * 0.02);
  }
  useEvent(b, 'heft', b.p('prompt', tr('Lesen')));
});

function tagebuch(b: B, g: THREE.Object3D): void {
  const w = 0.125, d = 0.17, h = buch(b, g, w, d, 0.03, einband(b, '#7a2a1c')), m = messing(b);
  etikett(g, 0.074, 0.05, druck(b, 'tagebuch', 192, 130, (c, W, H, r) => { papierGrund(c, W, H, r, '#b3a57e'); c.strokeStyle = '#5a2c12'; c.lineWidth = 4; c.strokeRect(W * 0.05, H * 0.07, W * 0.9, H * 0.86); c.fillStyle = '#22304a'; c.font = `${H * 0.42}px ${HAND}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Juna', W / 2, H * 0.53); }), 0.002, h + 0.0012, -0.025, -Math.PI / 2);
  // Lasche mit Schlösschen, aufgebrochen
  put(g, rbox(0.05, 0.002, 0.024, einband(b, '#7a2a1c'), 0), w / 2 - 0.016, h + 0.0022, 0.045); put(g, rbox(0.002, h, 0.024, einband(b, '#7a2a1c'), 0), w / 2 + 0.008, h / 2, 0.045, 0, 0, -0.12); put(g, cyl(0.0095, 0.0095, 0.004, m, 18), w / 2 - 0.022, h + 0.004, 0.045); put(g, rbox(0.002, 0.001, 0.006, blende(b), 0), w / 2 - 0.022, h + 0.0062, 0.045);
  put(g, rbox(0.006, 0.0008, 0.05, mat(b, 'sun', 0.8), 0), 0, 0.012, d / 2 + 0.02, 0.2);
}

function schluessel(b: B, g: THREE.Object3D): void {
  const m = messing(b), s = new THREE.Shape(), l = new THREE.Path(); s.absellipse(0, 0, 0.019, 0.0155, 0, PI2, false, 0); l.absellipse(0, 0, 0.012, 0.009, 0, PI2, true, 0); s.holes.push(l);
  const k = put(g, new THREE.Group(), 0, 0.004, 0, -Math.PI / 2); put(k, gestanzt(s, 0.005, m, 0.0012, 14)); put(k, cyl(0.0036, 0.0036, 0.066, m, 10), 0, -0.048, 0.0025); for (const y of [-0.019, -0.026]) put(k, cyl(0.0055, 0.0055, 0.004, m, 12), 0, y, 0.0025);
  for (const [y, w] of [[-0.066, 0.017], [-0.072, 0.012], [-0.078, 0.018]] as const) put(k, rbox(w, 0.0042, 0.003, m, 0), w / 2, y, 0.0025);
  schlauch(g, [[0, 0.005, -0.012], [-0.02, 0.012, -0.03], [-0.045, 0.006, -0.026]], 0.0012, mat(b, 'cream', 1), 10); put(g, rbox(0.045, 0.003, 0.024, mat(b, 'coral', 0.5), -0.0014), -0.066, 0.004, -0.02, 0, 0.3); etikett(g, 0.034, 0.016, bandEtikett(b, '0417', '#8f2f1c'), -0.066, 0.0062, -0.02, -Math.PI / 2, 0, 0.3);
}

registerProp('gegenstand', (b) => {
  /**
   * Tragbarer Gegenstand. form: 'tasse' | 'band' | 'geraet' | 'schluessel' | 'tagebuch' | 'giesskanne' | 'teebeutel' | 'zeitschrift' | 'postkarte'.
   * params: tags[], name, color, nr (Aufschrift auf Band und Gerät), bild und titel (Zeitschrift, Postkarte)
   */
  const form = b.p<string>('form', 'tasse'), g = b.group;
  if (form === 'tasse') tasse(b, g, b.p('color', 'sun'));
  else if (form === 'band') diktatband(b, g, b.p('nr', '0417'));
  else if (form === 'geraet') diktiergeraet(b, g, b.p('color', 'orange'), b.p('nr', '0416'));
  else if (form === 'schluessel') schluessel(b, g);
  else if (form === 'giesskanne') giesskanne(b, g);
  else if (form === 'teebeutel') {
    put(g, rbox(0.046, 0.012, 0.058, mat(b, 'wood', 1, { pattern: 'carpet' }), -0.005), 0, 0.006, 0); schlauch(g, [[0, 0.01, -0.028], [0.02, 0.005, -0.05], [0.05, 0.003, -0.03], [0.058, 0.004, 0.01]], 0.0008, mat(b, 'cream', 1), 12);
    etikett(g, 0.03, 0.03, druck(b, 'teebeutel', 96, 96, (c, W, H) => { c.fillStyle = '#8f4a1c'; c.fillRect(0, 0, W, H); sonne(c, W / 2, H * 0.62, W * 0.34, '#d3bf8c'); }), 0.058, 0.0035, 0.022, -Math.PI / 2);
  } else if (form === 'zeitschrift' || form === 'postkarte') {
    // Liegt flach, Bild nach oben
    const heft = form === 'zeitschrift', w = heft ? 0.21 : 0.15, d = heft ? 0.28 : 0.1, titel = b.p('titel', ''), hoch = heft ? 0.009 : 0.0012, well = heft ? 0.0035 : 0.002;
    if (heft) { put(g, rbox(w - 0.003, 0.006, d - 0.004, schnitt(b), 0), 0, 0.003, 0); for (const z of [-0.07, 0.07]) put(g, rbox(0.0014, 0.0014, 0.014, stahl(b), 0), -w / 2 + 0.002, 0.01, z); }
    const bild = put(g, bildFlaeche(w, d, b.p('bild', 'titel'), (c, W, H) => { c.fillStyle = '#7a2f14'; c.fillRect(0, 0, W, H); }, { px: 448, darueber: (c, W, H) => {
      if (!titel) { c.strokeStyle = '#c4b68e'; c.lineWidth = W * 0.045; c.strokeRect(0, 0, W, H); return; }
      c.fillStyle = '#f2e3bd'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${H * 0.085}px "Alfa Slab One", Georgia, serif`; c.fillText(titel, W / 2, H * 0.1, W * 0.88);
      c.fillStyle = '#8f2f1c'; c.fillRect(0, H * 0.93, W, H * 0.07); c.fillStyle = '#f2e3bd'; c.font = `700 ${H * 0.028}px Helvetica, Arial, sans-serif`; c.fillText('STUDIO MORGENROT · 1979', W / 2, H * 0.967);
    } }), 0, hoch, 0);
    bild.geometry = blattGeo(w, d, well, 1);
    if (!heft) put(g, new THREE.Mesh(blattGeo(w, d, well, 1), druck(b, 'kartenrand', 32, 32, (c, W, H, r) => papierGrund(c, W, H, r), { seiten2: true })), 0, 0.0004, 0);
  } else tagebuch(b, g);
  const names: Record<string, string> = { tasse: tr('Tasse'), band: tr('Tonband'), schluessel: tr('Schlüssel'), karte: tr('Karte'), giesskanne: tr('Gießkanne'), teebeutel: tr('Teebeutel') };
  const item: CarryItem = { id: b.id, tags: b.p<string[]>('tags', [form]), name: b.p('name', names[form] ?? tr('Gegenstand')), object: g };
  b.inst.item = item;
  b.interact({
    id: b.id, kind: 'item', object: g, enabled: true, range: 2,
    prompt: (c) => (c.held ? null : `${item.name} nehmen`),
    use: (c) => { if (c.held) return; b.ctx.detach(b.id); b.ctx.takeItem(item); },
  });
});

registerProp('schluesselbrett', (b) => {
  // Hakenbrett voller Schlüssel mit Anhängern. api.jingle()
  const rnd = rng(b.id), brass = messing(b), iron = stahl(b), wood = b.m('wood'), cols = ['coral', 'petrol', 'sun', 'cream'];
  put(b.group, rbox(0.7, 0.42, 0.018, wood, 0), 0, 0, 0.009); put(b.group, rahmen(0.74, 0.46, 0.68, 0.4, 0.03, b.m({ color: 'brown', roughness: 0.5 } as never), 0.004, 0.012), 0, 0, 0); schrauben(b, b.group, 0.705, 0.425, 0.03, 0.006);
  put(b.group, rbox(0.66, 0.018, 0.004, blende(b), 0), 0, 0.168, 0.019); put(b.group, rbox(0.66, 0.018, 0.004, blende(b), 0), 0, -0.012, 0.019);
  // Alle Nummern einer Reihe stehen auf einem Streifen: ein Zeichenaufruf statt sieben
  for (const r of [0, 1]) etikett(b.group, 0.62, 0.0142, druck(b, `hakenreihe${r}`, 1024, 24, (g, W, H) => { g.fillStyle = '#17120f'; g.fillRect(0, 0, W, H); g.font = `700 ${H * 0.8}px Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 7; i++) { const x = W * (0.5 + (i - 3) * 0.1565); g.fillStyle = '#b9ab86'; g.fillRect(x - 28, 2, 56, H - 4); g.fillStyle = '#24160e'; g.fillText(String(401 + r * 7 + i).padStart(4, '0'), x, H * 0.55); } }), 0, 0.168 - r * 0.18, 0.0215);
  const hang = put(b.group, part('schluessel')), list: THREE.Group[] = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) {
    const x = -0.29 + i * 0.097, y = 0.14 - r * 0.18; schlauch(b.group, [[x, y + 0.004, 0.018], [x, y, 0.045], [x, y + 0.012, 0.052]], 0.0028, brass, 6);
    if (r === 1 && i === 4) continue; // einer fehlt
    const k = put(hang, new THREE.Group(), x, y - 0.005, 0.045); list.push(k); const m = rnd() > 0.5 ? brass : iron;
    ring(k, 0.0135, 0.0032, m, 0, -0.016, 0); put(k, cyl(0.0034, 0.0034, 0.07, m, 8), 0, -0.064, 0); put(k, cyl(0.0055, 0.0055, 0.005, m, 10), 0, -0.034, 0); put(k, rbox(0.017, 0.005, 0.004, m, 0), 0.0085, -0.09, 0); put(k, rbox(0.013, 0.005, 0.004, m, 0), 0.0065, -0.098, 0);
    const an = put(k, new THREE.Group(), -0.004, -0.028, 0.007, 0, 0, 0.12 - rnd() * 0.24); put(an, rbox(0.018, 0.034, 0.003, mat(b, cols[Math.floor(rnd() * 4)], 0.5), -0.0014), 0, -0.024, 0);
  }
  list.forEach((k) => bake(k));
  let amp = 0; b.onUpdate((dt, t) => { if (amp <= 0) return; amp = Math.max(0, amp - dt * 0.6); list.forEach((k, i) => { k.rotation.z = Math.sin(t * 14 + i * 2) * 0.5 * amp; }); });
  b.api('jingle', (() => { amp = 1; }) as never); b.api('play', (() => { amp = 1; }) as never);
  useEvent(b, 'geraeusch', b.p('prompt', tr('Mit den Schlüsseln klappern')), () => { amp = 1; });
});

// ---------------------------------------------------------------- Sofortbildkamera, Zettel, Zahlenschloss

registerProp('sofortbildkamera', (b) => {
  const g = b.group, haut = lack(b), dark = blende(b), steel = stahl(b), fell = leder(b);
  // Gehäuse: unten der Schacht für die Bilder, darüber der schräge Kopf
  put(g, rbox(0.176, 0.05, 0.138, dark, -0.007), 0, 0.027, 0); put(g, rbox(0.18, 0.012, 0.142, haut, -0.004), 0, 0.054, 0);
  const kopf = new THREE.Shape(); kopf.moveTo(-0.066, 0); kopf.lineTo(0.05, 0); kopf.lineTo(0.036, 0.074); kopf.lineTo(-0.012, 0.082); kopf.lineTo(-0.066, 0.03); kopf.closePath();
  put(g, gestanzt(kopf, 0.166, haut, 0.003), 0.083, 0.058, 0, 0, -Math.PI / 2); // Profil liegt in Z und Y
  const f = put(g, new THREE.Group(), 0, 0.097, 0.047, deg(-10.7)); // Vorderseite des Kopfes
  put(f, gestanzt(tafel(0.15, 0.064, 0.008), 0.003, dark, 0.001), 0, 0, -0.001); put(f, rahmen(0.156, 0.07, 0.148, 0.062, 0.004, steel, 0.008, 0.01), 0, 0, -0.001);
  gedreht(f, [[0.031, 0], [0.031, 0.012], [0.029, 0.014], [0.029, 0.02], [0.026, 0.023], [0.021, 0.0225], [0.0165, 0.012]], dark, 0.012, -0.002, 0.001, 32); ring(f, 0.0295, 0.0013, steel, 0.012, -0.002, 0.016); ring(f, 0.022, 0.0011, steel, 0.012, -0.002, 0.0235);
  for (let i = 0; i < 28; i++) { const a = (i / 28) * PI2; put(f, rbox(0.0022, 0.0018, 0.009, steel, 0), 0.012 + Math.cos(a) * 0.0315, -0.002 + Math.sin(a) * 0.0315, 0.0075, 0, 0, a); }
  // Linse: gemalte Vergütung, schimmert auch im Dunkeln
  put(f, rundeSkala(0.0175, (c, W) => { const q = c.createRadialGradient(W * 0.42, W * 0.36, 0, W / 2, W / 2, W * 0.52); q.addColorStop(0, '#5e6f9a'); q.addColorStop(0.25, '#2b2350'); q.addColorStop(0.6, '#120c1e'); q.addColorStop(1, '#050405'); c.fillStyle = q; c.fillRect(0, 0, W, W); c.fillStyle = 'rgba(214,226,235,0.8)'; c.beginPath(); c.ellipse(W * 0.36, W * 0.29, W * 0.085, W * 0.05, -0.7, 0, 7); c.fill(); c.fillStyle = 'rgba(196,120,60,0.45)'; c.beginPath(); c.ellipse(W * 0.66, W * 0.7, W * 0.1, W * 0.045, -0.7, 0, 7); c.fill(); }, 0.7, 128), 0.012, -0.002, 0.0135);
  // Sucher, Blitzbirne mit Reflektor, Auslöser, Farbstreifen
  put(f, rahmen(0.03, 0.02, 0.022, 0.012, 0.006, steel, 0.002, 0.003), -0.052, 0.016, 0.001); put(f, rbox(0.024, 0.014, 0.001, mat(b, 'sky', 0.12, { grime: 0.2 }), 0), -0.052, 0.016, 0.0025);
  gedreht(f, [[0.0125, 0.006], [0.011, 0.006], [0.004, 0.0015], [0, 0.0015]], steel, 0.06, 0.014, 0.001, 20); put(f, ball(0.0042, mat(b, 'cream', 0.15), 10), 0.06, 0.014, 0.0055);
  put(f, cyl(0.0085, 0.0085, 0.008, mat(b, 'coral', 0.4), 18), -0.052, -0.016, 0.005, Math.PI / 2); ring(f, 0.0105, 0.0014, steel, -0.052, -0.016, 0.0025);
  ['coral', 'orange', 'sun', 'mint', 'petrol'].forEach((c, i) => put(g, rbox(0.0062, 0.0008, 0.05, mat(b, c, 0.5), 0), 0.0375 + i * 0.0062, 0.1375 + (i - 2) * 0, 0.0125, deg(9.5)));
  // Schlitz, aus dem ein Abzug schaut
  put(g, rbox(0.13, 0.007, 0.003, steel, 0), 0, 0.03, 0.0695); put(g, rbox(0.12, 0.0035, 0.004, dark, 0), 0, 0.03, 0.0705);
  const abzug = put(g, new THREE.Group(), 0.002, 0.0295, 0.102, 0.09); blatt(abzug, 0.108, 0.07, druck(b, 'abzug', 256, 166, (c, W, H, r) => { papierGrund(c, W, H, r, '#b9ae90'); c.fillStyle = '#1a211d'; c.fillRect(W * 0.07, 0, W * 0.86, H * 0.68); const q = c.createRadialGradient(W * 0.56, H * 0.3, 0, W * 0.56, H * 0.3, W * 0.3); q.addColorStop(0, 'rgba(120,128,96,0.75)'); q.addColorStop(1, 'rgba(120,128,96,0)'); c.fillStyle = q; c.fillRect(W * 0.07, 0, W * 0.86, H * 0.68); }, { seiten2: true }), 0, 0.002);
  band(b, g, 'MORGENROT 600', 0.07, -0.04, 0.0135, 0.0702);
  // Trageriemen
  for (const s of [-1, 1]) ring(g, 0.006, 0.0014, steel, s * 0.092, 0.075, -0.03, 0, Math.PI / 2); schlauch(g, [[-0.094, 0.07, -0.03], [-0.13, 0.03, -0.01], [-0.15, 0.005, 0.05], [-0.1, 0.004, 0.12], [-0.02, 0.004, 0.15], [0.08, 0.004, 0.14], [0.135, 0.005, 0.07], [0.125, 0.03, 0], [0.094, 0.07, -0.03]], 0.0036, fell, 48);
  useEvent(b, 'kamera', b.p('prompt', null as string | null));
});

registerProp('notizzettel', (b) => {
  const w = b.p('w', 0.17), h = w * 1.25, g = put(b.group, new THREE.Group(), 0, 0, 0.003, 0, 0, deg(-3)), text = b.p('text', '');
  const zettel = put(g, new THREE.Mesh(blattGeo(w, h, 0.009, 2), druck(b, `zettel|${text}`, 384, 480, (c, W, H, r) => {
    papierGrund(c, W, H, r); c.strokeStyle = 'rgba(60,110,130,0.35)'; c.lineWidth = 1.5; for (let y = 0.16; y < 1; y += 0.085) { c.beginPath(); c.moveTo(0, H * y); c.lineTo(W, H * y); c.stroke(); }
    c.fillStyle = '#1f2c48'; c.textAlign = 'center'; c.textBaseline = 'middle'; const l = text.split('\n'); let s = H * 0.13; c.font = `${s}px ${HAND}`; s = Math.min(s, (s * W * 0.86) / Math.max(1, ...l.map((t) => c.measureText(t).width))); c.font = `${s}px ${HAND}`;
    l.forEach((t, i) => { c.save(); c.translate(W / 2, H * 0.52 + (i - (l.length - 1) / 2) * s * 1.4); c.rotate(-0.02 + r() * 0.02); c.fillText(t, 0, 0); c.restore(); });
  }, { seiten2: true })), 0, 0, 0, Math.PI / 2); zettel.castShadow = true;
  // Zwei Streifen Klebeband
  for (const s of [-1, 1]) put(g, rbox(0.055, 0.02, 0.0008, b.m({ color: 'sun', opacity: 0.5, roughness: 0.25 } as never), 0), s * w * 0.36, h * 0.47, 0.009, 0, 0, s * -0.5);
});

registerProp('zahlenschloss', (b) => {
  // Kasten mit vier Walzen. api.setOpen(true): Lämpchen grün.
  const g = b.group, dark = blende(b), steel = stahl(b);
  put(g, rbox(0.22, 0.15, 0.012, dark, 0), 0, 0, 0.006); put(g, rbox(0.208, 0.138, 0.042, lack(b), -0.006), 0, 0, 0.029); schrauben(b, g, 0.186, 0.116, 0.05, 0.0055);
  put(g, rahmen(0.176, 0.07, 0.158, 0.05, 0.008, steel, 0.005, 0.008), 0, 0.01, 0.05); put(g, rbox(0.16, 0.052, 0.002, dark, 0), 0, 0.01, 0.0505);
  const ziffern = druck(b, 'walze', 128, 1024, (c, W, H) => { c.fillStyle = '#17120f'; c.fillRect(0, 0, W, H); c.fillStyle = '#cdbd92'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${H * 0.075}px Helvetica, Arial, sans-serif`; for (let i = 0; i < 10; i++) c.fillText(String(i), W / 2, H * ((i + 0.5) / 10)); }, { rauh: 0.45 });
  for (let i = 0; i < 4; i++) {
    const w = put(g, new THREE.Group(), -0.06 + i * 0.04, 0.01, 0.043, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) { put(w, cyl(0.0265, 0.0265, 0.0035, steel, 28), 0, s * 0.0145, 0); for (let k = 0; k < 14; k++) { const a = (k / 14) * PI2; put(w, rbox(0.0022, 0.0035, 0.003, dark, 0), Math.cos(a) * 0.0265, s * 0.0145, Math.sin(a) * 0.0265, 0, -a); } }
    // Bild läuft um den Umfang: gedreht, sodass eine Ziffer genau vorn steht
    const mantel = put(w, new THREE.Mesh(WALZE, ziffern)); mantel.rotation.y = (((i * 3 + 4) % 10) / 10) * PI2;
  }
  const red = b.glow('coral', 1.4), green = b.glow('mint', 1.6); ring(g, 0.0095, 0.0022, steel, 0, -0.045, 0.051); const lamp = put(g, part('lampe'), 0, -0.045, 0.051), bulb = put(lamp, ball(0.0075, red, 12));
  band(b, g, 'MORGENROT', 0.05, -0.062, -0.046, 0.0508);
  b.api('setOpen', ((on: boolean) => { bulb.material = on ? green : red; }) as never);
});
/** Walzenmantel, Bildbreite entlang der Achse: Ziffern stehen aufrecht, wenn die Walze quer liegt. */
const WALZE = ((): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(0.0255, 0.0255, 0.026, 40, 1, true), uv = g.getAttribute('uv'), t = 1 / 10 / 2;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i) + t);
  return g;
})();
