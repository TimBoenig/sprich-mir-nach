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
  const PLAY = "'VT323', 'Courier New', monospace", BIG = "'Alfa Slab One', 'Rockwell Extra Bold', Georgia, serif";
  // Standbild eines Videorekorders: dunkel, in der Mitte etwas heller, Farbsäume an der Schrift
  const glow = g.createRadialGradient(CARD_W * 0.4, CARD_H * 0.35, 40, CARD_W * 0.5, CARD_H * 0.5, CARD_W * 0.7);
  glow.addColorStop(0, '#2a1a14'); glow.addColorStop(1, '#070508');
  g.fillStyle = glow;
  g.fillRect(0, 0, CARD_W, CARD_H);
  const osd = (text: string, x: number, y: number, size: number, color = '#f2ead8', font = PLAY, right = false): void => {
    g.font = `400 ${size}px ${font}`;
    g.textAlign = right ? 'right' : 'left';
    const d = Math.max(1.5, size / 26);
    g.fillStyle = 'rgba(255,50,50,.6)'; g.fillText(text, x + d, y);
    g.fillStyle = 'rgba(50,210,255,.5)'; g.fillText(text, x - d, y);
    g.fillStyle = color; g.fillText(text, x, y);
  };
  osd('■ STOP', 48, 62, 34, '#ff4a3d');
  osd(t('title'), CARD_W - 48, 62, 34, '#f2ead8', PLAY, true);
  // Oben, was passiert ist. Es darf zwei Zeilen lang sein und wird dafür kleiner.
  const cause = t(r.causeKey);
  let size = 58;
  const fits = (n: number): boolean => { g.font = `400 ${n}px ${BIG}`; return lines(g, cause, CARD_W - 96).length <= 2; };
  while (size > 34 && !fits(size)) size -= 4;
  g.font = `400 ${size}px ${BIG}`;
  const rows = lines(g, cause, CARD_W - 96).slice(0, 2);
  rows.forEach((row, i) => osd(row, 48, 140 + i * size * 1.08 - (rows.length - 1) * 8, size, '#fff3d6', BIG));
  osd([t('fail.cardHeadline', { time: formatTime(r.runMs) }), r.completeness !== undefined ? t('fail.percent', { n: Math.round(r.completeness) }) : ''].filter(Boolean).join('   '), 48, 268, 32, '#ffb24a');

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
  // Legende in den Farben der Kurven
  g.font = `400 26px ${PLAY}`;
  g.textAlign = 'left';
  let lx = x0;
  for (const [key, color] of [['mic', '#ffd36e'], ['eyes', '#7896ff'], ['gaze', '#7ee0a1']] as const) {
    g.fillStyle = color; g.fillRect(lx, y0 + h + 17, 16, 16);
    g.fillStyle = '#cfc6b4'; g.fillText(t(`fail.legend.${key}`), lx + 26, y0 + h + 33);
    lx += 26 + g.measureText(t(`fail.legend.${key}`)).width + 36;
  }

  const sector = r.sectorKey ? t(r.sectorKey) : '–';
  osd(t('fail.stats', { act: r.act, sector, time: formatTime(r.runMs), n: attempt }), 48, 612, 32);
  g.fillStyle = '#8d8472';
  g.font = `400 24px ${PLAY}`;
  g.fillText(t('fail.cardFoot'), 48, 648);
  // Bildzeilen
  g.fillStyle = 'rgba(0,0,0,.2)';
  for (let y = 0; y < CARD_H; y += 4) g.fillRect(0, y, CARD_W, 1.5);
}

/** Zeilenumbruch in der gerade gesetzten Schrift. */
function lines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(' ')) {
    const test = line ? `${line} ${w}` : w;
    if (line && g.measureText(test).width > maxW) { out.push(line); line = w; } else line = test;
  }
  if (line) out.push(line);
  return out;
}

export async function cardToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((res) => canvas.toBlob((b) => res(b), 'image/png'));
}
