/**
 * "Dein Andenken": In Schreckmomenten nimmt das Spiel heimlich ein Webcam-Standbild auf und zeigt
 * am Ende alle als verrauschte Videokassetten-Fotos. NUR IM ARBEITSSPEICHER: nichts wird gespeichert
 * oder gesendet. Aus im Streamer-Modus und ohne echte Kamera.
 */
import { tx, type ExtraKey, type Lang } from './lines';

export type ShotKind = 'before' | 'shock' | 'scream' | 'blind' | 'lockdown';

export interface Shot { kind: ShotKind; at: number; score: number; canvas: HTMLCanvasElement }

export const SHOT_W = 320;
export const SHOT_H = 240;

/** Keep the best `max` shots (by score), shown in time order. "before" is always kept. */
export function pickShots<T extends { kind: ShotKind; at: number; score: number }>(shots: T[], max: number): T[] {
  const before = shots.filter((s) => s.kind === 'before').slice(0, 1);
  const rest = shots.filter((s) => s.kind !== 'before').sort((a, b) => b.score - a.score || a.at - b.at).slice(0, Math.max(0, max - before.length));
  return [...before, ...rest.sort((a, b) => a.at - b.at)];
}

/** Turn a raw frame into a worn VHS still: muted colours, colour bleed, scanlines, noise. */
export function vhsify(c: HTMLCanvasElement, seed = 1): void {
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return;
  const { width: w, height: h } = c;
  const img = g.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const d = img.data;
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < h; y++) {
    const line = y % 2 === 0 ? 1 : 0.82;
    const jitter = rnd() < 0.03 ? Math.round((rnd() - 0.5) * 8) : 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const xr = Math.min(w - 1, Math.max(0, x + 2 + jitter)), xb = Math.min(w - 1, Math.max(0, x - 2 + jitter));
      const r = src[(y * w + xr) * 4], gg = src[i + 1], b = src[(y * w + xb) * 4 + 2];
      const lum = 0.3 * r + 0.59 * gg + 0.11 * b;
      const n = (rnd() - 0.5) * 34;
      // halb entsättigt, leicht warm, harter Kontrast
      const k = (v: number) => Math.max(0, Math.min(255, ((v * 0.45 + lum * 0.55) - 128) * 1.25 + 128 + n));
      d[i] = k(r + 10) * line; d[i + 1] = k(gg + 2) * line; d[i + 2] = k(b - 8) * line;
    }
  }
  g.putImageData(img, 0, 0);
  // Vignette
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
}

const CAPTION: Record<ShotKind, ExtraKey> = { before: 'cap.before', shock: 'cap.shock', scream: 'cap.scream', blind: 'cap.blind', lockdown: 'cap.lockdown' };

export function stamp(lang: Lang, at: number): string {
  const d = new Date(at);
  const t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  return lang === 'de' ? `▶ ${t}` : `▶ ${t}`;
}

export function caption(lang: Lang, s: { kind: ShotKind }, last: boolean): string {
  return tx(lang, last && s.kind !== 'before' ? 'cap.after' : CAPTION[s.kind]);
}

/** One picture with everything burnt in (for the download). */
export function contactSheet(lang: Lang, shots: Shot[]): HTMLCanvasElement {
  const cols = Math.min(3, shots.length), rows = Math.ceil(shots.length / cols);
  const pad = 24, head = 70, capH = 30;
  const c = document.createElement('canvas');
  c.width = pad + cols * (SHOT_W + pad);
  c.height = head + rows * (SHOT_H + capH + pad) + pad;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0c0b0a'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#e9e1cf'; g.font = 'bold 22px monospace';
  g.fillText(tx(lang, 'album.title'), pad, 42);
  shots.forEach((s, i) => {
    const x = pad + (i % cols) * (SHOT_W + pad), y = head + Math.floor(i / cols) * (SHOT_H + capH + pad);
    g.drawImage(s.canvas, x, y);
    g.fillStyle = '#e9e1cf'; g.font = '15px monospace';
    g.fillText(`${caption(lang, s, i === shots.length - 1)}  ${stamp(lang, s.at)}`, x, y + SHOT_H + 21);
  });
  return c;
}

export class Keepsake {
  private shots: Shot[] = [];
  private lastAt = -1e9;
  /** Minimum real ms between two pictures (not for "before"). */
  gapMs = 15000;
  max = 16;

  constructor(private grab: () => HTMLCanvasElement | null, private now: () => number = () => Date.now()) {}

  get count(): number { return this.shots.length; }
  has(kind: ShotKind): boolean { return this.shots.some((s) => s.kind === kind); }

  take(kind: ShotKind, score: number): boolean {
    const t = this.now();
    if (kind === 'before' ? this.has('before') : t - this.lastAt < this.gapMs) return false;
    const c = this.grab();
    if (!c) return false;
    vhsify(c, t);
    this.shots.push({ kind, at: t, score, canvas: c });
    if (kind !== 'before') this.lastAt = t;
    if (this.shots.length > this.max) this.shots = pickShots(this.shots, this.max);
    return true;
  }

  album(max = 9): Shot[] { return pickShots(this.shots, max); }
  wipe(): void { this.shots = []; this.lastAt = -1e9; }
}

/** Grab the current camera frame mirrored like a selfie. */
export function grabFrom(video: HTMLVideoElement | null | undefined): HTMLCanvasElement | null {
  if (!video || !video.videoWidth || video.readyState < 2) return null;
  const c = document.createElement('canvas');
  c.width = SHOT_W; c.height = SHOT_H;
  const g = c.getContext('2d');
  if (!g) return null;
  const vw = video.videoWidth, vh = video.videoHeight;
  const scale = Math.max(SHOT_W / vw, SHOT_H / vh);
  const dw = vw * scale, dh = vh * scale;
  g.translate(SHOT_W, 0); g.scale(-1, 1);
  g.drawImage(video, (SHOT_W - dw) / 2, (SHOT_H - dh) / 2, dw, dh);
  return c;
}

/** Album overlay. Resolves when the player continues. */
export function showAlbum(lang: Lang, shots: Shot[]): Promise<void> {
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'xa-album';
    root.dataset.padScroll = '1';
    root.setAttribute('role', 'dialog');
    const h = document.createElement('h2'); h.textContent = tx(lang, 'album.title');
    const lead = document.createElement('p'); lead.className = 'xa-lead'; lead.textContent = tx(lang, 'album.lead');
    const grid = document.createElement('div'); grid.className = 'xa-grid';
    shots.forEach((s, i) => {
      const f = document.createElement('figure');
      f.style.setProperty('--tilt', `${((i * 37) % 7) - 3}deg`);
      f.style.animationDelay = `${0.35 + i * 0.45}s`;
      const img = document.createElement('img');
      img.src = s.canvas.toDataURL('image/jpeg', 0.85);
      img.alt = caption(lang, s, i === shots.length - 1);
      const cap = document.createElement('figcaption');
      cap.textContent = `${caption(lang, s, i === shots.length - 1)}  ${stamp(lang, s.at)}`;
      f.append(img, cap);
      grid.append(f);
    });
    const local = document.createElement('p'); local.className = 'xa-local'; local.textContent = tx(lang, 'album.local');
    const row = document.createElement('div'); row.className = 'xa-row';
    const save = document.createElement('button'); save.className = 'xa-btn ghost'; save.textContent = tx(lang, 'album.save');
    save.addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = contactSheet(lang, shots).toDataURL('image/png');
      a.download = lang === 'de' ? 'andenken-0417.png' : 'keepsake-0417.png';
      document.body.append(a); a.click(); a.remove();
    });
    const next = document.createElement('button'); next.className = 'xa-btn'; next.textContent = tx(lang, 'album.next');
    const close = () => {
      root.classList.add('out');
      window.removeEventListener('keydown', onKey, true);
      setTimeout(() => { root.remove(); resolve(); }, 400);
    };
    const onKey = (e: KeyboardEvent) => { 
      if (/^Arrow/.test(e.code)) { e.preventDefault(); e.stopPropagation(); (document.activeElement === next ? save : next).focus(); return; }
      if (e.key === 'Enter' && document.activeElement === save) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) save.click(); return; }
      if (e.key === 'Escape' || e.key === 'Enter') { e.stopPropagation(); close(); }
    };
    next.addEventListener('click', close);
    window.addEventListener('keydown', onKey, true);
    row.append(save, next);
    root.append(h, lead, grid, local, row);
    document.body.append(root);
    requestAnimationFrame(() => next.focus());
  });
}
