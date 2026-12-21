import type { FailReport, ReplaySample } from './types';
import { t, formatTime } from './i18n';

export const CARD_W = 1200;
export const CARD_H = 675;

/** Reduziert Messpunkte auf n Spalten (Maximum Pegel, Augen/Blick per Mehrheit, erstes Ereignis). */
export function bucketSamples(samples: ReplaySample[], n: number): ReplaySample[] {
  if (samples.length === 0 || n <= 0) return [];
  const sorted = [...samples].sort((a, b) => a.t - b.t);
  const t0 = sorted[0].t;
  const span = Math.max(1, sorted[sorted.length - 1].t - t0);
  const out: ReplaySample[] = [];
  for (let i = 0; i < n; i++) {
    const lo = t0 + (span * i) / n;
    const hi = t0 + (span * (i + 1)) / n;
    const inB = sorted.filter((s) => s.t >= lo && (i === n - 1 ? s.t <= hi : s.t < hi));
    if (inB.length === 0) { out.push(out[i - 1] ? { ...out[i - 1], t: lo, eventKey: undefined } : { t: lo, micLevel: 0, eyesClosed: false, gazeOnTarget: false }); continue; }
    out.push({
      t: lo,
      micLevel: Math.max(...inB.map((s) => s.micLevel)),
      eyesClosed: inB.filter((s) => s.eyesClosed).length * 2 >= inB.length,
      gazeOnTarget: inB.filter((s) => s.gazeOnTarget).length * 2 >= inB.length,
      eventKey: inB.find((s) => s.eventKey)?.eventKey
    });
  }
  return out;
}

/** Zeichnet die teilbare Karte. Enthält nie Kamerabild, Gerätenamen oder Nutzernamen. */
export function drawFailCard(canvas: HTMLCanvasElement, r: FailReport, attempt: number): void {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.fillStyle = '#0b0a0d';
  g.fillRect(0, 0, CARD_W, CARD_H);
  // Warmer Rand als Erinnerung an den fröhlichen Anfang, rissig am Ende.
  g.fillStyle = '#FF9A3C';
  g.fillRect(0, 0, CARD_W, 10);
  g.fillStyle = '#ff8a7a';
  g.fillRect(CARD_W * 0.62, 0, CARD_W * 0.38, 10);

  g.fillStyle = '#f4efe6';
  g.font = '700 26px system-ui, sans-serif';
  g.fillText(`${t('brand')} · ${t('fail.title')}`, 48, 62);
  g.font = '800 64px system-ui, sans-serif';
  g.fillText(r.completeness !== undefined ? t('fail.percent', { n: Math.round(r.completeness) }) : t('fail.cardHeadline', { time: formatTime(r.runMs) }), 48, 150);
  g.fillStyle = '#ff8a7a';
  g.font = '600 30px system-ui, sans-serif';
  wrap(g, t(r.causeKey), 48, 205, CARD_W - 96, 38);
  g.fillStyle = '#b9b2a6';
  g.font = '500 22px system-ui, sans-serif';
  g.fillText(t('fail.cardHeadline', { time: formatTime(r.runMs) }), 48, 262);

  // Zeitleiste
  const x0 = 48, y0 = 300, w = CARD_W - 96, h = 220;
  g.fillStyle = '#16141a';
  g.fillRect(x0, y0, w, h);
  const cols = bucketSamples(r.samples, 120);
  const cw = w / Math.max(1, cols.length);
  cols.forEach((c, i) => {
    const x = x0 + i * cw;
    if (c.eyesClosed) { g.fillStyle = 'rgba(120,150,255,0.28)'; g.fillRect(x, y0, cw + 0.5, h); }
    g.fillStyle = c.micLevel > 0.7 ? '#e8665f' : '#ffd36e';
    const bh = c.micLevel * (h - 40);
    g.fillRect(x + 1, y0 + h - 30 - bh, Math.max(1, cw - 2), bh);
    g.fillStyle = c.gazeOnTarget ? '#7ee0a1' : '#3a3640';
    g.fillRect(x, y0 + h - 22, cw + 0.5, 10);
    if (c.eventKey) {
      g.fillStyle = '#fff';
      g.fillRect(x, y0, 2, h);
    }
  });
  g.font = '500 20px system-ui, sans-serif';
  g.fillStyle = '#b9b2a6';
  g.fillText(`${t('fail.legend.mic')}  ·  ${t('fail.legend.eyes')}  ·  ${t('fail.legend.gaze')}`, x0, y0 + h + 32);

  g.fillStyle = '#f4efe6';
  g.font = '500 24px system-ui, sans-serif';
  const sector = r.sectorKey ? t(r.sectorKey) : '–';
  g.fillText(t('fail.stats', { act: r.act, sector, time: formatTime(r.runMs), n: attempt }), 48, 600);
  g.fillStyle = '#7d7668';
  g.font = '500 20px system-ui, sans-serif';
  g.fillText(t('fail.cardFoot'), 48, 640);
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number): void {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y); line = w; y += lh; } else line = test;
  }
  if (line) g.fillText(line, x, y);
}

export async function cardToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((res) => canvas.toBlob((b) => res(b), 'image/png'));
}
