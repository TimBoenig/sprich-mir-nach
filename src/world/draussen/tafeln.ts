import * as THREE from 'three';
import { tr } from '../../i18n/lang';
import { lazyTexture } from '../build/lazyTexture';
import { AUTOS } from './plan';

/**
 * Alles Bedruckte der Straße auf einem einzigen Bild: Plakate der Litfaßsäule, Straßenschild, Haltestelle, Kennzeichen, Beschriftung des Busses.
 * Ein Zeichenaufruf. Die Plakate gibt es zweimal: heil, und so, wie sie mit dem Verfall aussehen.
 */
type G = CanvasRenderingContext2D;
interface Zelle { x: number; y: number; w: number; h: number }
const PX = 1024;
/** Lage auf dem Bild in Bildpunkten. */
const Z = {
  p0: { x: 0, y: 0, w: 200, h: 290 }, p1: { x: 204, y: 0, w: 200, h: 290 }, p2: { x: 408, y: 0, w: 200, h: 290 }, p3: { x: 612, y: 0, w: 200, h: 290 }, p4: { x: 816, y: 0, w: 200, h: 290 },
  q0: { x: 0, y: 294, w: 200, h: 290 }, q1: { x: 204, y: 294, w: 200, h: 290 }, q2: { x: 408, y: 294, w: 200, h: 290 }, q3: { x: 612, y: 294, w: 200, h: 290 }, q4: { x: 816, y: 294, w: 200, h: 290 },
  strasse: { x: 0, y: 590, w: 420, h: 84 }, halte: { x: 430, y: 590, w: 160, h: 160 }, plan: { x: 600, y: 590, w: 150, h: 200 }, tel: { x: 760, y: 590, w: 250, h: 60 }, post: { x: 760, y: 656, w: 120, h: 80 },
  bus: { x: 0, y: 680, w: 420, h: 100 }, wand: { x: 0, y: 800, w: 640, h: 220 }, k: { x: 660, y: 800, w: 176, h: 38 },
} satisfies Record<string, Zelle>;
export type Tafel = Exclude<keyof typeof Z, 'k'> | `k${number}`;
const zelle = (t: Tafel): Zelle => { const n = /^k(\d)$/.exec(t); return n ? { ...Z.k, x: Z.k.x + (+n[1] % 2) * 180, y: Z.k.y + Math.floor(+n[1] / 2) * 42 } : Z[t as keyof typeof Z]; };

const KREME = '#ead9b0', TINTE = '#2a1a10', ROT = '#b8402c', ORANGE = '#c96f2a', PETROL = '#2f6f74', SONNE = '#e2b04a';

function male(g: G): void {
  g.fillStyle = '#d9d0b8'; g.fillRect(0, 0, PX, PX);
  const in_ = (t: Tafel, bg: string, fn: (w: number, h: number) => void): void => {
    const z = zelle(t);
    g.save(); g.translate(z.x, z.y); g.beginPath(); g.rect(0, 0, z.w, z.h); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, z.w, z.h); fn(z.w, z.h); g.restore();
  };
  const text = (s: string, x: number, y: number, px: number, farbe: string, breit = 188, fett = 800): void => {
    g.fillStyle = farbe; g.textAlign = 'center'; g.textBaseline = 'middle';
    s.split('\n').forEach((l, i) => { g.font = `${fett} ${px}px "Helvetica Neue", Helvetica, Arial, sans-serif`; const m = g.measureText(l).width; if (m > breit) g.font = `${fett} ${Math.floor((px * breit) / m)}px "Helvetica Neue", Helvetica, Arial, sans-serif`; g.fillText(l, x, y + i * px * 1.05); });
  };
  const kreis = (x: number, y: number, r: number, f: string, a = 0, b = 7): void => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, a, b); g.fill(); };
  const strahlen = (cx: number, cy: number, r: number, f: string, n: number): void => { g.fillStyle = f; for (let i = 0; i < n; i++) { const a = Math.PI + ((i + 0.5) / n) * Math.PI, d = 0.045; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a - d) * r, cy + Math.sin(a - d) * r); g.lineTo(cx + Math.cos(a + d) * r, cy + Math.sin(a + d) * r); g.fill(); } };
  const kopf = (x: number, y: number, r: number, f: string): void => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, r * 0.78, r, 0, 0, 7); g.fill(); g.fillRect(x - r * 0.28, y + r * 0.7, r * 0.56, r * 0.8); g.beginPath(); g.ellipse(x, y + r * 2.25, r * 1.6, r * 1.05, 0, Math.PI, 0); g.fill(); };
  // Knitter, Regenläufer und Kleisterwellen über allem Papier
  const alt = (w: number, h: number, stark: number): void => {
    for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(${i % 2 ? '60,40,20' : '255,245,215'},${0.05 * stark})`; const x = (i * 71) % w; g.fillRect(x, 0, 3 + ((i * 13) % 9), h); }
    for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(50,30,15,${0.16 * stark})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo((i * 53) % w, 0); g.lineTo((i * 91 + 40) % w, h); g.stroke(); }
  };

  for (const v of [0, 1]) {
    const p = (n: number): Tafel => `${v ? 'q' : 'p'}${n}` as Tafel;
    in_(p(0), v ? '#1c1512' : ORANGE, (w, h) => { // Studio
      strahlen(w / 2, h * 0.62, 220, v ? '#3a1a12' : SONNE, 9); kreis(w / 2, h * 0.62, 52, v ? ROT : KREME, Math.PI, 0);
      g.fillStyle = v ? '#0c0908' : TINTE; g.fillRect(0, h * 0.62, w, h);
      text(tr('Stimmen,\ndie bleiben.'), w / 2, h * 0.71, 30, v ? ROT : KREME); text('STUDIO MORGENROT', w / 2, h * 0.94, 16, SONNE); alt(w, h, 1);
    });
    in_(p(1), v ? '#8d8877' : KREME, (w, h) => { // Tanztee
      text(tr('TANZTEE'), w / 2, 34, 40, PETROL); for (const s of [-1, 1]) { kreis(w / 2 + s * 30, 120, 22, v ? '#1c1512' : ROT); g.fillStyle = v ? '#1c1512' : s < 0 ? PETROL : ORANGE; g.beginPath(); g.moveTo(w / 2 + s * 30, 138); g.lineTo(w / 2 + s * 66, 232); g.lineTo(w / 2 + s * 2, 232); g.fill(); }
      text(v ? tr('SIE TANZEN NOCH') : tr('jeden Sonntag\nim Gasthof Linde'), w / 2, 250, 17, TINTE); alt(w, h, 1.6);
    });
    in_(p(2), v ? KREME : PETROL, (w, h) => { // Suche nach Stimmen, später nach Menschen
      if (v) { text(tr('VERMISST'), w / 2, 36, 38, ROT); g.fillStyle = '#b9ad90'; g.fillRect(40, 64, 120, 140); kopf(w / 2, 116, 32, '#5a5046'); text('0416', w / 2, 224, 24, TINTE); text(tr('Wer kennt diese Stimme?'), w / 2, 260, 15, TINTE); } else {
        text(tr('WIR SUCHEN\nIHRE STIMME'), w / 2, 40, 28, KREME); for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? SONNE : ORANGE; g.lineWidth = 7; g.beginPath(); g.arc(46, 178, 22 + i * 16, -0.7, 0.7); g.stroke(); } kreis(46, 178, 16, KREME); text(tr('Aufnahmetag, 9 bis 18 Uhr'), w / 2, 268, 15, KREME);
      }
      alt(w, h, 1.2);
    });
    in_(p(3), v ? '#26201c' : SONNE, (w, h) => { // Kirmes
      const cx = w / 2, cy = 138; g.strokeStyle = v ? '#7a6a52' : ROT; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 68, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 68, cy + Math.sin(a) * 68); g.stroke(); if (v) kopf(cx + Math.cos(a) * 68, cy + Math.sin(a) * 68 - 4, 8, '#cfc4a4'); else kreis(cx + Math.cos(a) * 68, cy + Math.sin(a) * 68, 11, i % 2 ? PETROL : ORANGE); }
      text(tr('HERBSTKIRMES'), cx, 34, 30, v ? '#cfc4a4' : ROT); text(v ? tr('ES DREHT SICH WEITER') : tr('Festwiese, bis 4. November'), cx, 262, 15, v ? '#cfc4a4' : TINTE); alt(w, h, 1.4);
    });
    in_(p(4), v ? ROT : '#e4ded0', (w, h) => { // Hörspiel
      kopf(w / 2, 128, 46, v ? '#120c0a' : '#7a3a22'); g.fillStyle = v ? KREME : ORANGE; g.beginPath(); g.ellipse(w / 2, 150, v ? 20 : 11, v ? 26 : 5, 0, 0, 7); g.fill();
      text(v ? tr('SPRICH\nMIR NACH') : tr('DAS HÖRSPIEL'), w / 2, v ? 30 : 34, 32, v ? KREME : '#7a3a22'); text(v ? '' : tr('Mittwoch, 20 Uhr 15'), w / 2, 266, 16, TINTE); alt(w, h, 1);
    });
  }
  in_('strasse', '#e9e4d4', (w, h) => { g.strokeStyle = '#1d1b1a'; g.lineWidth = 6; g.strokeRect(7, 7, w - 14, h - 14); text('Morgenrotweg', w / 2, h / 2 + 3, 52, '#1d1b1a', w - 40, 700); });
  in_('halte', '#e2b04a', (w) => { kreis(w / 2, w / 2, 79, '#2e6a48'); kreis(w / 2, w / 2, 68, SONNE); text('H', w / 2, w / 2 + 6, 120, '#2e6a48'); });
  in_('plan', '#e4ded0', (w, h) => { g.fillStyle = PETROL; g.fillRect(0, 0, w, 34); text('17', w / 2, 18, 26, KREME); g.fillStyle = '#5a5046'; for (let y = 48; y < h - 10; y += 11) { g.fillRect(12, y, 18, 4); for (let k = 0; k < 5; k++) if ((y * 7 + k * 13) % 5 > 0) g.fillRect(40 + k * 21, y, 13, 4); } });
  in_('tel', '#e2b04a', (w, h) => text(tr('Fernsprecher'), w / 2, h / 2 + 2, 36, '#1d1b1a', w - 20, 700));
  in_('post', '#f0e6c8', (w, h) => { text(tr('Leerung'), w / 2, 20, 19, TINTE, w - 8); text(tr('17 Uhr'), w / 2, 48, 26, ROT, w - 8); g.strokeStyle = TINTE; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); });
  in_('bus', ORANGE, (w, h) => { kreis(56, h * 0.7, 34, SONNE, Math.PI, 0); g.fillStyle = KREME; g.fillRect(12, h * 0.7, 88, 5); text('STUDIO MORGENROT', w / 2 + 48, 38, 31, KREME, w - 120); text(tr('Wir kommen zu Ihnen'), w / 2 + 48, 74, 20, KREME, w - 120, 600); });
  in_('wand', '#cfc09a', (w, h) => text(tr('SAAL'), w / 2, h / 2, 150, '#7a3a22', w - 40));
  AUTOS.forEach((_, i) => in_(`k${i}`, '#ece7d8', (w, h) => { g.strokeStyle = '#1d1b1a'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); text(`MR·${'KHSATUL'[i]} ${[417, 82, 209, 1979, 311, 56, 640][i]}`, w / 2, h / 2 + 1, 28, '#1d1b1a', w - 16, 700); }));
}

/** Sammelt Rechtecke mit Bildausschnitt. */
export class Tafeln {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uv: number[] = [];
  /** Eckpunkte der Plakate, für den Wechsel mit dem Verfall. */
  private readonly plakate: { start: number; count: number; n: number }[] = [];
  private bogen = 0;

  /** Tafel mit Mitte (x, y, z), Vorderseite nach `ry`. `rund`: um eine Säule mit diesem Radius gebogen, (x, z) ist dann deren Achse. */
  add(t: Tafel, x: number, y: number, z: number, w: number, h: number, ry = 0, rund = 0, rz = 0): void {
    const c = zelle(t), start = this.pos.length / 3, n = rund ? 5 : 1;
    const eck = (u: number, v: number): void => {
      const lx = (u - 0.5) * w, ly = (v - 0.5) * h, ax = lx * Math.cos(rz) - ly * Math.sin(rz), ay = lx * Math.sin(rz) + ly * Math.cos(rz), a = rund ? ry + ax / rund : ry;
      this.pos.push(rund ? x + Math.sin(a) * rund : x + Math.cos(ry) * ax, y + ay, rund ? z + Math.cos(a) * rund : z - Math.sin(ry) * ax);
      this.nor.push(Math.sin(a), 0, Math.cos(a));
      this.uv.push((c.x + 1 + u * (c.w - 2)) / PX, 1 - (c.y + 1 + (1 - v) * (c.h - 2)) / PX);
    };
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; eck(a, 0); eck(b, 0); eck(b, 1); eck(a, 0); eck(b, 1); eck(a, 1); }
    if (/^p\d$/.test(t)) this.plakate.push({ start, count: this.pos.length / 3 - start, n: this.bogen++ });
  }

  build(): { geo: THREE.BufferGeometry; map: THREE.Texture | null; verfallen(ab: number): void } {
    const geo = new THREE.BufferGeometry(), uv = new THREE.Float32BufferAttribute(this.uv, 2);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); geo.setAttribute('uv', uv);
    const map = typeof document === 'undefined' ? null : lazyTexture(PX, PX, (g) => male(g)).texture;
    if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
    let jetzt = 0;
    const heil = Float32Array.from(this.uv);
    return { geo, map, verfallen: (zahl) => {
      if (zahl === jetzt) return;
      jetzt = zahl;
      const weit = -(Z.q0.y - Z.p0.y) / PX;
      for (const p of this.plakate) for (let i = p.start; i < p.start + p.count; i++) uv.setY(i, heil[i * 2 + 1] + (p.n < zahl ? weit : 0));
      uv.needsUpdate = true;
    } };
  }
  get zahl(): number { return this.bogen; }
}
