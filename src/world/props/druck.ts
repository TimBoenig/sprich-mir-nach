import * as THREE from 'three';
import { lazyTexture } from '../build/lazyTexture';
import { put } from '../build/shapes';
import { tr } from '../../i18n/lang';
import type { PropBuild } from './registry';
import { rng } from './rooms2';

/**
 * Bedrucktes für alles, was man in die Hand nimmt (docs/art.md, „Gegenstände“): gewellte Blätter, Etiketten, Buchdeckel.
 * Jeder Druck ist ein geteiltes Material. So bleiben auch zwanzig lose Blätter ein einziger Zeichenaufruf je Motiv.
 */
type G = CanvasRenderingContext2D;
type Maler = (g: G, w: number, h: number, r: () => number) => void;

/** Papierton. Reines Weiß brennt im Taschenlicht aus. */
export const PAPIER = '#b9ab86';
const TINTE = '#2b211a', ROT = '#8f2f1c', MASCHINE = '"Courier New", ui-monospace, monospace', SCHILD = 'Helvetica, Arial, sans-serif';
export const HAND = '"Segoe Print", "Bradley Hand", "Gill Sans", "Trebuchet MS", sans-serif';

const lager = new WeakMap<object, Map<string, THREE.Material>>();
/** Geteiltes Material mit gemaltem Bild. Gleicher `key` heißt gleiches Bild. */
export function druck(b: PropBuild, key: string, w: number, h: number, male: Maler, o: { rauh?: number; seiten2?: boolean } = {}): THREE.Material {
  if (typeof document === 'undefined') return b.m({ color: 'cream', doubleSided: true } as never);
  let m = lager.get(b.ctx.style);
  if (!m) lager.set(b.ctx.style, (m = new Map()));
  let mat = m.get(key);
  if (!mat) {
    const map = lazyTexture(w, h, (g, W, H) => male(g, W, H, rng(key))).texture;
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.wrapT = THREE.RepeatWrapping;
    m.set(key, (mat = b.ctx.style.materials.make({ color: 'white', map, grime: 0.35, roughness: o.rauh ?? 0.9, doubleSided: o.seiten2 ?? false } as never)));
  }
  return mat;
}

const geos = new Map<string, THREE.BufferGeometry>();
/** Blatt, das liegt (Bild nach oben, Oberkante nach -Z). `well` hebt Ecken und Mitte, `art` wählt eine von vier Formen. */
export function blattGeo(w: number, d: number, well = 0.006, art = 0): THREE.BufferGeometry {
  const key = `${w}|${d}|${well}|${art % 4}`;
  let g = geos.get(key);
  if (g) return g;
  g = new THREE.PlaneGeometry(w, d, well ? 5 : 1, well ? 5 : 1).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position'), sx = art & 1 ? -1 : 1, sz = art & 2 ? -1 : 1;
  if (well) for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) / w) * 2 * sx, v = (p.getZ(i) / d) * 2 * sz, ecke = Math.max(0, u + v - 0.7) / 1.3, knick = Math.max(0, -u - v * 0.4 - 0.75);
    p.setY(i, well * (2.6 * ecke * ecke + 2 * knick * knick + 0.22 * (1 + Math.sin(u * 2.4 + v * 1.7))));
  }
  g.computeVertexNormals();
  geos.set(key, g);
  return g;
}
export function blatt(parent: THREE.Object3D, w: number, d: number, mat: THREE.Material, y = 0, well = 0.006, art = 0): THREE.Mesh {
  return put(parent, new THREE.Mesh(blattGeo(w, d, well, art), mat), 0, y, 0);
}
/** Bild auf einer stehenden Fläche, schaut nach +Z. */
export function etikett(parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const key = `e|${w.toFixed(3)}|${h.toFixed(3)}`;
  let g = geos.get(key);
  if (!g) geos.set(key, (g = new THREE.PlaneGeometry(w, h)));
  return put(parent, new THREE.Mesh(g, mat), x, y, z, rx, ry, rz);
}

// ---------------------------------------------------------------- Motive

export function papierGrund(g: G, W: number, H: number, r: () => number, ton = PAPIER): void {
  g.fillStyle = ton; g.fillRect(0, 0, W, H);
  // Vergilbter Rand, Stockflecken, Faltkanten
  for (const [x0, y0, x1, y1] of [[0, 0, W * 0.12, 0], [W, 0, W * 0.88, 0], [0, 0, 0, H * 0.1], [0, H, 0, H * 0.9]]) {
    const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, 'rgba(96,58,20,0.32)'); f.addColorStop(1, 'rgba(96,58,20,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H);
  }
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(92,56,22,${0.04 + r() * 0.1})`; g.beginPath(); g.arc(r() * W, r() * H, W * (0.004 + r() * r() * 0.05), 0, 7); g.fill(); }
}
export function falte(g: G, W: number, H: number, y: number): void {
  g.fillStyle = 'rgba(60,40,20,0.22)'; g.fillRect(0, y, W, Math.max(1, H * 0.003)); g.fillStyle = 'rgba(255,245,215,0.25)'; g.fillRect(0, y + H * 0.004, W, Math.max(1, H * 0.003));
}
/** Die Morgensonne des Studios: halbe Sonne mit Strahlen über einer Linie. */
export function sonne(g: G, x: number, y: number, r: number, farbe: string): void {
  g.fillStyle = g.strokeStyle = farbe; g.lineWidth = r * 0.16;
  g.beginPath(); g.arc(x, y, r * 0.55, Math.PI, 0); g.fill();
  for (let i = 0; i < 7; i++) { const a = Math.PI + ((i + 0.5) / 7) * Math.PI; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
  g.fillRect(x - r, y + r * 0.1, r * 2, r * 0.13);
}
/** Maschinenschrift aus erfundenen Wörtern: aus der Nähe echte Zeilen, aber nichts, was man für wichtig hält. */
function zeilen(g: G, W: number, H: number, r: () => number, y0: number, y1: number, x0 = 0.12, x1 = 0.88, size = 0.02): void {
  const S = H * size; g.font = `${S}px ${MASCHINE}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = TINTE;
  const w = 'aeiounrstlmdhg';
  for (let y = y0 * H; y < y1 * H; y += S * 1.65) {
    if (r() < 0.12) continue;
    let t = ''; const ende = r() < 0.2 ? 0.55 : 1, n = Math.floor(((x1 - x0) * W * ende) / (S * 0.6));
    while (t.length < n - 6) { const l = 2 + Math.floor(r() * 8); for (let i = 0; i < l; i++) t += w[Math.floor(r() * w.length)]; t += ' '; }
    g.globalAlpha = 0.72 + r() * 0.28; g.fillText(t, x0 * W, y);
  }
  g.globalAlpha = 1;
}
function stempel(g: G, x: number, y: number, s: number, text: string, dreh: number): void {
  g.save(); g.translate(x, y); g.rotate(dreh); g.globalAlpha = 0.72; g.strokeStyle = g.fillStyle = ROT; g.lineWidth = s * 0.09;
  g.font = `800 ${s}px ${SCHILD}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(text).width + s * 0.8; g.strokeRect(-w / 2, -s * 0.8, w, s * 1.6); g.fillText(text, 0, s * 0.05); g.restore();
}

const MOTIVE: Maler[] = [
  // Brief mit Kopf
  (g, W, H, r) => { papierGrund(g, W, H, r); sonne(g, W * 0.5, H * 0.1, W * 0.075, '#a8551d'); g.fillStyle = '#a8551d'; g.textAlign = 'center'; g.font = `800 ${H * 0.026}px ${SCHILD}`; g.fillText('STUDIO MORGENROT', W / 2, H * 0.145); zeilen(g, W, H, r, 0.22, 0.8); falte(g, W, H, H / 3); falte(g, W, H, (H * 2) / 3); g.strokeStyle = '#24416a'; g.lineWidth = W * 0.006; g.beginPath(); g.moveTo(W * 0.14, H * 0.88); for (let i = 1; i < 12; i++) g.quadraticCurveTo(W * (0.12 + i * 0.026), H * (0.85 + r() * 0.06), W * (0.14 + i * 0.027), H * (0.865 + r() * 0.03)); g.stroke(); },
  // Sprechprotokoll: Tabelle mit Häkchen
  (g, W, H, r) => {
    papierGrund(g, W, H, r); g.fillStyle = '#28595d'; g.fillRect(W * 0.08, H * 0.06, W * 0.84, H * 0.07); g.fillStyle = '#d2c49b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${H * 0.032}px ${SCHILD}`; g.fillText(tr('SPRECHPROTOKOLL'), W / 2, H * 0.097);
    g.strokeStyle = TINTE; g.lineWidth = 1.4; for (let i = 0; i <= 14; i++) { const y = H * (0.17 + i * 0.05); g.beginPath(); g.moveTo(W * 0.08, y); g.lineTo(W * 0.92, y); g.stroke(); }
    for (const x of [0.08, 0.22, 0.7, 0.81, 0.92]) { g.beginPath(); g.moveTo(W * x, H * 0.17); g.lineTo(W * x, H * 0.87); g.stroke(); }
    g.font = `${H * 0.022}px ${MASCHINE}`; for (let i = 0; i < 14; i++) { const y = H * (0.195 + i * 0.05); g.fillStyle = TINTE; g.textAlign = 'left'; g.fillText(String(404 + i).padStart(4, '0'), W * 0.1, y); g.fillRect(W * 0.25, y, W * (0.12 + r() * 0.28), H * 0.004); g.strokeStyle = ROT; g.lineWidth = W * 0.007; const x = W * (r() > 0.25 ? 0.735 : 0.845); g.beginPath(); g.moveTo(x, y); g.lineTo(x + W * 0.015, y + H * 0.01); g.lineTo(x + W * 0.045, y - H * 0.015); g.stroke(); }
    stempel(g, W * 0.7, H * 0.93, H * 0.03, tr('VOLLSTÄNDIG'), -0.12);
  },
  // Notenblatt
  (g, W, H, r) => {
    papierGrund(g, W, H, r); g.strokeStyle = g.fillStyle = TINTE;
    for (let s = 0; s < 7; s++) { const y = H * (0.12 + s * 0.118), d = H * 0.011; g.lineWidth = 1.2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(W * 0.08, y + i * d); g.lineTo(W * 0.92, y + i * d); g.stroke(); } for (let i = 0; i < 13; i++) { const x = W * (0.16 + i * 0.058), q = y + Math.floor(r() * 9) * d * 0.5; g.beginPath(); g.ellipse(x, q, d * 0.72, d * 0.5, -0.35, 0, 7); g.fill(); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + d * 0.65, q); g.lineTo(x + d * 0.65, q - d * 3); g.stroke(); } }
    g.strokeStyle = ROT; g.lineWidth = W * 0.008; g.beginPath(); g.ellipse(W * 0.6, H * 0.5, W * 0.16, H * 0.04, 0.05, 0, 7); g.stroke();
  },
  // Handschrift, zur Hälfte durchgestrichen
  (g, W, H, r) => {
    papierGrund(g, W, H, r); g.strokeStyle = 'rgba(60,110,130,0.35)'; g.lineWidth = 1; for (let y = 0.1; y < 0.95; y += 0.05) { g.beginPath(); g.moveTo(0, H * y); g.lineTo(W, H * y); g.stroke(); }
    g.strokeStyle = '#263a58'; g.lineCap = 'round'; for (let y = 0.1; y < 0.9; y += 0.05) { g.lineWidth = W * 0.0055; g.beginPath(); let x = 0.1; g.moveTo(W * x, H * y); const e = 0.55 + r() * 0.35; while (x < e) { const l = 0.012 + r() * 0.014; g.quadraticCurveTo(W * (x + l * 0.3), H * (y - 0.008 - r() * 0.022), W * (x + l), H * (y - r() * 0.006)); x += l; if (r() < 0.16) { x += 0.02; g.moveTo(W * x, H * y); } } g.stroke(); if (y > 0.4 && r() < 0.6) { g.lineWidth = W * 0.012; g.beginPath(); g.moveTo(W * 0.09, H * (y - 0.006)); g.lineTo(W * (e + 0.02), H * (y - 0.012)); g.stroke(); } }
  },
  // Tonprotokoll mit Schwingung
  (g, W, H, r) => {
    papierGrund(g, W, H, r, '#a9a184'); g.fillStyle = TINTE; g.font = `700 ${H * 0.03}px ${MASCHINE}`; g.textAlign = 'left'; g.fillText('0417', W * 0.1, H * 0.09); zeilen(g, W, H, r, 0.13, 0.2);
    for (let s = 0; s < 4; s++) { const y = H * (0.32 + s * 0.17); g.strokeStyle = 'rgba(40,90,95,0.5)'; g.lineWidth = 1; g.strokeRect(W * 0.08, y - H * 0.065, W * 0.84, H * 0.13); g.strokeStyle = s === 2 ? ROT : TINTE; g.lineWidth = 1.5; for (let x = 0.09; x < 0.91; x += 0.006) { const a = H * 0.055 * Math.abs(Math.sin(x * 19 + s * 2)) * (0.2 + r() * 0.8); g.beginPath(); g.moveTo(W * x, y - a); g.lineTo(W * x, y + a); g.stroke(); } }
  },
];
/** Loses Blatt mit einem der gemalten Motive (0 Brief, 1 Protokoll, 2 Noten, 3 Handschrift, 4 Schwingung). */
export const seite = (b: PropBuild, nr: number): THREE.Material => druck(b, `seite${nr % MOTIVE.length}`, 384, 543, MOTIVE[nr % MOTIVE.length], { seiten2: true });

/** Schnittkante eines Papierstapels: feine Linien statt einer glatten Fläche. */
export const schnitt = (b: PropBuild): THREE.Material => druck(b, 'schnitt', 64, 64, (g, W, H, r) => {
  g.fillStyle = '#b5a67e'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(${r() < 0.5 ? '60,42,22' : '214,200,162'},${0.08 + r() * 0.2})`; g.fillRect(0, y, W, 1); }
});

/** Etikett eines Bandkartons: Farbstreifen, Titel, handgeschriebene Nummer. */
export const bandEtikett = (b: PropBuild, nr: string, farbe = '#a8551d'): THREE.Material => druck(b, `etikett|${nr}|${farbe}`, 256, 160, (g, W, H, r) => {
  papierGrund(g, W, H, r, '#bcae88'); g.fillStyle = farbe; g.fillRect(0, 0, W, H * 0.24); sonne(g, W * 0.12, H * 0.17, H * 0.12, '#d8c99c');
  g.fillStyle = '#d8c99c'; g.font = `800 ${H * 0.13}px ${SCHILD}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('MORGENROT', W * 0.24, H * 0.13);
  g.strokeStyle = 'rgba(43,33,26,0.6)'; g.lineWidth = 1.5; for (const y of [0.66, 0.86]) { g.beginPath(); g.moveTo(W * 0.07, H * y); g.lineTo(W * 0.93, H * y); g.stroke(); }
  g.fillStyle = '#22304a'; g.font = `${H * 0.3}px ${HAND}`; g.textAlign = 'center'; g.fillText(nr, W / 2, H * 0.5, W * 0.88);
});

/** Pappe, Leder, Bucheinband in einem gedeckten Ton, den die Farbtafel nicht hat (deren helle Töne überstrahlen auf großen Flächen im Taschenlicht). */
export const einband = (b: PropBuild, ton: string, rauh = 0.85): THREE.Material => druck(b, `einband${ton}`, 128, 128, (g, W, H, r) => {
  g.fillStyle = ton; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,10,4,0.1)' : 'rgba(255,225,170,0.07)'; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1); }
}, { rauh });
