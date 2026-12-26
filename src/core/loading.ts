import { tr } from '../i18n/lang';

/** Ladeanzeige aus index.html (#laden). Sie steht schon, bevor das Spiel geladen ist; hier nur Fortschritt und Ende. */
const root = (): HTMLElement | null => (typeof document === 'undefined' ? null : document.getElementById('laden'));

let box: HTMLElement | null = null;
let fading: ReturnType<typeof setTimeout> | undefined;
let shown = 0;
const FADE_MS = 450; // wie die Blende in index.html

/** Fortschritt 0 bis 1, nie rückwärts. `seconds`: so lange braucht die Anzeige dorthin. Sie läuft auch weiter, während das Spiel am Stück rechnet. */
export function loadingProgress(k: number, seconds = 0.6): void {
  if (k < shown) return; // unterwegs kommen neue Shader dazu, der Anteil kann kurz sinken
  shown = k;
  const style = root()?.style;
  style?.setProperty('--t', `${seconds}s`);
  style?.setProperty('--k', String(k));
}

/** Weich ausblenden und wegnehmen. */
export function loadingDone(): void {
  const el = root();
  if (!el) return;
  box = el;
  el.classList.add('weg');
  clearTimeout(fading);
  fading = setTimeout(() => el.remove(), FADE_MS);
}

/** Die Anzeige noch einmal zeigen: Jemand war schneller durchs Menü, als das Haus fertig wurde. */
export function loadingAgain(): void {
  if (!box) return;
  clearTimeout(fading);
  box.classList.remove('weg');
  box.classList.add('wach');
  if (!root()) document.body.append(box);
  const span = box.querySelector('span'), words = box.querySelector('.worte');
  if (span) span.textContent = tr('Gleich geht es los …');
  if (words) words.innerHTML = '';
  const line = document.createElement('p');
  line.textContent = tr('Du hast es aber eilig. Wir bereiten nur noch dein Zimmer vor.');
  line.style.cssText = 'animation: none; opacity: 1';
  words?.append(line);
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
