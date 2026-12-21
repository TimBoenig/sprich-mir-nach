/**
 * Fotoautomat am Empfang: vier Bilder mit der Webcam, als Streifen wie aus einem Automaten von 1979.
 * Auf dem vierten Bild steht jemand ohne Gesicht hinter dir.
 * Die Bilder bleiben im Arbeitsspeicher und verschwinden beim Schließen. Nichts wird gespeichert oder gesendet.
 */
import { et } from './lines';

export interface BoothHost {
  /** Aktuelles Webcam-Bild (gespiegelt) oder null ohne echte Kamera / im Streamer-Modus. */
  grab(): HTMLCanvasElement | null;
  flash(): void;
  tick(): void;
  /** Einstellung „Blitze abschwächen“. */
  softFlash?: boolean;
}

const W = 240, H = 180;

/** Wie ein Automatenfoto: schwarzweiß mit warmem Stich, harter Kontrast, etwas Korn. */
export function boothTone(c: HTMLCanvasElement, seed: number): void {
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return;
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
    const v = Math.max(0, Math.min(255, (l - 128) * 1.35 + 128 + (rnd() - 0.5) * 26));
    d[i] = Math.min(255, v * 1.06 + 6); d[i + 1] = v; d[i + 2] = v * 0.86;
  }
  g.putImageData(img, 0, 0);
}

/** Bild ohne Kamera: Testbild mit Rauschen. */
function noSignal(seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const bars = ['#c9c9c9', '#c9c93a', '#3ac9c9', '#3ac93a', '#c93ac9', '#c93a3a', '#3a3ac9'];
  bars.forEach((col, i) => { g.fillStyle = col; g.fillRect((i * W) / 7, 0, W / 7 + 1, H * 0.7); });
  g.fillStyle = '#111'; g.fillRect(0, H * 0.7, W, H * 0.3);
  let s = seed;
  for (let i = 0; i < 900; i++) { s = (s * 1664525 + 1013904223) >>> 0; g.fillStyle = `rgba(255,255,255,${(s % 100) / 260})`; g.fillRect(s % W, (s >>> 8) % H, 2, 1); }
  g.fillStyle = '#eee'; g.font = 'bold 18px "Courier New", monospace'; g.textAlign = 'center';
  g.fillText(et('photo.nocam'), W / 2, H * 0.88);
  return c;
}

/** Die Gestalt: Kopf und Schultern hinter dir, glattes Gesicht ohne Züge, halb im Dunkeln. */
export function drawWatcher(g: CanvasRenderingContext2D, w: number, h: number, side: 1 | -1): void {
  const cx = w / 2 + side * w * 0.3, cy = h * 0.42, r = h * 0.17;
  g.save();
  g.filter = 'blur(1.2px)';
  const shade = g.createLinearGradient(cx - r * 2, 0, cx + r * 2, 0);
  shade.addColorStop(0, 'rgba(20,18,16,0)'); shade.addColorStop(0.5, 'rgba(20,18,16,0.55)'); shade.addColorStop(1, 'rgba(20,18,16,0)');
  g.fillStyle = shade; g.fillRect(cx - r * 2.2, 0, r * 4.4, h);
  // Schultern
  g.fillStyle = 'rgba(46,42,38,0.92)';
  g.beginPath(); g.ellipse(cx, cy + r * 2.4, r * 1.9, r * 1.3, 0, Math.PI, 0); g.fill();
  g.fillRect(cx - r * 1.9, cy + r * 2.4, r * 3.8, h);
  // Hals und Kopf
  g.fillRect(cx - r * 0.35, cy + r * 0.7, r * 0.7, r * 1.2);
  const face = g.createRadialGradient(cx - side * r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r * 1.1);
  face.addColorStop(0, 'rgba(176,168,154,0.9)'); face.addColorStop(0.7, 'rgba(118,110,100,0.88)'); face.addColorStop(1, 'rgba(46,42,38,0.9)');
  g.fillStyle = face;
  g.beginPath(); g.ellipse(cx, cy, r * 0.82, r, 0, 0, Math.PI * 2); g.fill();
  // nur die Andeutung von Augenhöhlen
  g.fillStyle = 'rgba(70,64,58,0.22)';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * r * 0.3, cy - r * 0.08, r * 0.17, r * 0.09, 0, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

/** Startet den Automaten. Löst auf, wenn der Streifen eingesteckt ist. true = es gab echte Kamerabilder. */
export function runPhotoBooth(host: BoothHost): Promise<boolean> {
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'egg-booth';
    const head = document.createElement('div'); head.className = 'egg-booth-head'; head.textContent = et('photo.title');
    const view = document.createElement('canvas'); view.width = W * 2; view.height = H * 2; view.className = 'egg-booth-view';
    const info = document.createElement('div'); info.className = 'egg-booth-info'; info.textContent = et('photo.ready');
    const flash = document.createElement('div'); flash.className = host.softFlash ? 'egg-booth-flash soft' : 'egg-booth-flash';
    root.append(head, view, info, flash);
    document.body.appendChild(root);
    const vg = view.getContext('2d')!;
    const side: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const shots: HTMLCanvasElement[] = [];
    let live = false;
    let count = 0;
    let raf = 0;
    let done = false;
    let stripShown = false;

    const preview = () => {
      const f = host.grab();
      if (f) { live = true; vg.drawImage(f, 0, 0, view.width, view.height); }
      else vg.drawImage(noSignal(Math.floor(performance.now() / 90)), 0, 0, view.width, view.height);
      if (count > 0) {
        vg.fillStyle = 'rgba(255,240,200,0.9)'; vg.font = 'bold 120px "Courier New", monospace'; vg.textAlign = 'center';
        vg.fillText(String(count), view.width / 2, view.height / 2 + 40);
      }
      if (!stripShown) raf = requestAnimationFrame(preview);
    };
    raf = requestAnimationFrame(preview);

    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const take = (i: number) => {
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d')!;
      const f = host.grab();
      g.drawImage(f ?? noSignal(i * 977 + 1), 0, 0, W, H);
      if (i === 3) drawWatcher(g, W, H, side);
      boothTone(c, i * 31 + 7);
      shots.push(c);
      host.flash();
      flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
    };

    const showStrip = () => {
      stripShown = true;
      cancelAnimationFrame(raf);
      view.remove();
      const strip = document.createElement('canvas');
      const pad = 12;
      strip.width = W + pad * 2; strip.height = (H + pad) * 4 + pad + 26;
      strip.className = 'egg-booth-strip';
      const g = strip.getContext('2d')!;
      g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, strip.width, strip.height);
      shots.forEach((s, i) => g.drawImage(s, pad, pad + i * (H + pad)));
      const d = new Date();
      const date = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.1979`;
      g.fillStyle = '#6b5a48'; g.font = 'bold 12px "Courier New", monospace'; g.textAlign = 'center';
      g.fillText(et('photo.cap', { date }), strip.width / 2, strip.height - 10);
      root.insertBefore(strip, info);
      info.textContent = et('photo.close');
      root.classList.add('strip');
    };

    const finish = () => {
      if (done || !stripShown) return;
      done = true;
      window.removeEventListener('keydown', onKey, true);
      root.classList.add('off');
      setTimeout(() => root.remove(), 300);
      resolve(live);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (['KeyE', 'Escape', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); finish(); }
    };
    window.addEventListener('keydown', onKey, true);

    void (async () => {
      await wait(1200);
      for (let i = 0; i < 4; i++) {
        info.textContent = et('photo.n', { n: i + 1 });
        for (count = 3; count > 0; count--) { host.tick(); await wait(650); }
        take(i);
        await wait(i === 2 ? 1400 : 700);
      }
      info.textContent = et('photo.done');
      await wait(2200);
      showStrip();
    })();
  });
}
