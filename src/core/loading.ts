import { tr } from '../i18n/lang';

/** Ladeanzeige aus index.html (#laden). Sie steht schon, bevor das Spiel geladen ist; hier nur Fortschritt und Ende. */
const root = (): HTMLElement | null => (typeof document === 'undefined' ? null : document.getElementById('laden'));

/** Fortschritt 0 bis 1. */
export function loadingProgress(k: number): void { root()?.style.setProperty('--k', String(k)); }

let box: HTMLElement | null = null;
export function loadingDone(): void { const el = root(); if (el) { box = el; el.remove(); } }

/** Die Anzeige noch einmal zeigen: Jemand war schneller durchs Menü, als das Haus fertig wurde. */
export function loadingAgain(): void {
  if (!box || root()) return;
  document.body.append(box);
  const span = box.querySelector('span');
  if (span) span.textContent = tr('Der erste Start dauert länger, danach geht es schneller.');
}

/** Dem Browser ein Bild gönnen, bevor er lange rechnet. Im Hintergrund-Tab gibt es keine Bilder, daher die Frist. */
export function nextPaint(): Promise<void> {
  return new Promise((done) => {
    requestAnimationFrame(() => setTimeout(done, 0));
    setTimeout(done, 100);
  });
}

/** Es dauert: sagen, dass nichts hängt. */
export function loadingPatience(): void {
  const span = root()?.querySelector('span');
  if (span) span.textContent = tr('Der erste Start dauert länger, danach geht es schneller.');
}

/** Wartet auf `work`, solange `count` wächst. False: `stallMs` lang tat sich nichts, oder `maxMs` sind um. */
export async function whileMoving(work: Promise<unknown>, count: () => number, stallMs: number, maxMs: number, stepMs = 100): Promise<boolean> {
  const start = performance.now();
  let best = -1, moved = start, done = false;
  const end = work.then(() => { done = true; });
  while (!done) {
    await Promise.race([end, new Promise((r) => setTimeout(r, stepMs))]);
    const now = performance.now(), n = count();
    if (n > best) { best = n; moved = now; }
    if (!done && (now - moved > stallMs || now - start > maxMs)) return false;
  }
  return true;
}
