/** Oberfläche: Übersicht der Entscheidungen (Hauptmenü und nach dem Ende), Rücklauf und die Texttafel „Zu zweit“. */
import { WEICHEN, MOEGLICH } from './defs';
import { UI, WEICHEN_TEXTE, wx, type Lang } from './lines';
import type { Gedaechtnis } from './store';

const CSS = `
.wn-sum { margin: 0 0 .2em; font-weight: 700; }
.wn-bar { height: 8px; background: rgba(242,234,216,.18); overflow: hidden; margin: 4px 0 10px; }
.wn-bar > i { display: block; height: 100%; background: var(--osd-hot, #ff9a3c); }
.wn-row { padding: 8px 12px 10px; margin: 0 0 8px; background: rgba(242,234,216,.06); border: 2px solid rgba(242,234,216,.3); }
.wn-row.zu { opacity: .5; }
.wn-row h3 { margin: 0 0 4px; font-size: 1em; letter-spacing: .02em; }
.wn-row h3 b { opacity: .55; margin-right: .6em; font-weight: 700; }
.wn-weg { display: grid; grid-template-columns: 1.3em 1fr; padding: 2px 0; line-height: 1.3; }
.wn-weg.neu { opacity: .62; font-style: italic; }
.wn-weg.jetzt .wn-tat { color: var(--osd-hot, #ff9a3c); }
.wn-tat { font-weight: 700; }
.wn-folge { opacity: .85; }
.wn-tag { font-size: .78em; letter-spacing: .08em; opacity: .8; margin-left: .6em; font-weight: 400; }
.wn-row .btn { margin: .45em 0 0; font-size: 1em; }
.wn-hin { margin: .5em 0 0; opacity: .85; }
.wn-voll { position: fixed; inset: 0; z-index: 1200; background: #080706; color: #e9e1cf; display: grid; place-items: center; font-family: 'Courier New', ui-monospace, monospace; }
.wn-spul { background: repeating-linear-gradient(#0c0b0a 0 3px, #15130f 3px 6px); }
.wn-spul::before { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(transparent 0 46px, rgba(233,225,207,.32) 46px 50px, transparent 50px 97px); animation: wn-lauf .32s linear infinite; }
.wn-spul p { position: absolute; top: 5vh; left: 5vw; margin: 0; font-size: clamp(24px, 3.4vw, 46px); letter-spacing: .1em; text-shadow: 3px 0 rgba(255,60,60,.6), -3px 0 rgba(60,200,255,.5); }
.wn-spul p + p { top: auto; bottom: 5vh; }
.wn-ruhig::before { animation: none; }
.wn-tafel { white-space: pre-line; text-align: center; font-size: clamp(18px, 2.1vw, 30px); line-height: 1.6; padding: 8vw; animation: wn-ein 1.6s ease-out both; }
.wn-tafel h2 { font-weight: normal; letter-spacing: .14em; margin: 0 0 .8em; }
@keyframes wn-lauf { to { transform: translateY(97px); } }
@keyframes wn-ein { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .wn-spul::before { animation: none; } }
`;
let styled = false;
function stil(): void {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style'); s.dataset.area = 'weichen'; s.textContent = CSS; document.head.append(s);
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

export interface Uebersicht {
  lang: Lang;
  mem: Gedaechtnis;
  enden: number;
  /** Entscheidungen des gerade beendeten Durchgangs. Fehlt im Hauptmenü. */
  jetzt?: Record<string, string>;
  /** Abschnitte, an die man zurückspulen kann. */
  stellen: Set<string>;
  spule(phase: string): void;
  zurueck(): void;
}

export function uebersicht(o: Uebersicht): HTMLElement {
  stil();
  const L = o.lang, p = el('div', 'panel wide');
  const a = Object.values(o.mem.gesehen).reduce((n, g) => n + g.length, 0);
  p.append(el('h2', '', wx(L, o.jetzt ? UI.now : UI.title)), el('p', 'wn-sum', `${wx(L, UI.count, { a, b: MOEGLICH })} · ${wx(L, UI.endings, { a: o.enden })}`));
  const bar = el('div', 'wn-bar'), fill = el('i'); fill.style.width = `${Math.round((a / MOEGLICH) * 100)}%`; bar.append(fill); p.append(bar);
  if (!o.jetzt) p.append(el('p', 'hint', wx(L, UI.lead)));
  WEICHEN.forEach((w, i) => {
    const gesehen = o.mem.gesehen[w.id] ?? [], zuletzt = o.jetzt ? o.jetzt[w.id] : o.mem.zuletzt[w.id], tx = WEICHEN_TEXTE[w.id];
    if (o.jetzt && !zuletzt) return; // dieser Durchgang kam hier nicht vorbei
    const row = el('div', `wn-row${gesehen.length ? '' : ' zu'}`), h = el('h3'), nr = el('b', '', String(i + 1).padStart(2, '0'));
    h.append(nr, document.createTextNode(gesehen.length ? wx(L, tx.titel) : '???'));
    row.append(h);
    if (!gesehen.length) { row.append(el('div', 'wn-folge', wx(L, UI.locked))); p.append(row); return; }
    for (const weg of tx.wege) {
      const da = gesehen.includes(weg.id), z = el('div', `wn-weg${da ? '' : ' neu'}${weg.id === zuletzt ? ' jetzt' : ''}`), body = el('div');
      if (da) {
        const tat = el('div', 'wn-tat', wx(L, weg.tat));
        if (weg.id === zuletzt && !o.jetzt && gesehen.length > 1) tat.append(el('span', 'wn-tag', wx(L, UI.last)));
        body.append(tat, el('div', 'wn-folge', wx(L, weg.folge)));
      } else { body.title = wx(L, UI.unseen); body.append(el('div', 'wn-folge', wx(L, weg.wink))); }
      z.append(el('div', '', da ? '■' : '□'), body);
      row.append(z);
    }
    if (o.stellen.has(w.phase)) row.append(sicher(wx(L, UI.rewind), wx(L, UI.sure), () => o.spule(w.phase)));
    p.append(row);
  });
  if (o.jetzt) p.append(el('p', 'wn-hin', wx(L, UI.after)), el('p', 'wn-hin', wx(L, UI.after2)));
  const back = el('button', 'btn ghost', wx(L, o.jetzt ? UI.on : UI.back));
  back.type = 'button'; back.dataset.back = '1'; // Gamepad: B
  if (o.jetzt) back.dataset.first = '1';
  back.addEventListener('click', o.zurueck);
  p.append(back);
  return p;
}

/** Wirkt erst beim zweiten Druck, wie „Überspielen“ bei den Spielständen. */
function sicher(label: string, frage: string, tu: () => void): HTMLButtonElement {
  const b = el('button', 'btn ghost', label);
  let scharf = false;
  b.type = 'button';
  b.addEventListener('click', () => { if (scharf) tu(); else { scharf = true; b.textContent = frage; b.classList.add('danger'); } });
  b.addEventListener('blur', () => { scharf = false; b.textContent = label; b.classList.remove('danger'); });
  return b;
}

/** Bildsuchlauf rückwärts, danach geht es an der alten Stelle weiter. */
export function ruecklauf(L: Lang, ziel: string, ruhig: boolean): Promise<void> {
  stil();
  const n = el('div', `wn-voll wn-spul${ruhig ? ' wn-ruhig' : ''}`);
  n.append(el('p', '', wx(L, UI.spool)), el('p', '', ziel));
  document.body.append(n);
  return new Promise((r) => setTimeout(() => { setTimeout(() => n.remove(), 500); r(); }, 1600));
}

/** Schwarze Tafel nach Ende A mit Begleitung. Taste oder Klick beendet sie früher. */
export function tafel(titel: string, text: string, sekunden: number): Promise<void> {
  stil();
  const n = el('div', 'wn-voll'), t = el('div', 'wn-tafel');
  t.append(el('h2', '', titel), document.createTextNode(text)); n.append(t);
  document.body.append(n);
  return new Promise((r) => {
    const ab = performance.now() + 1200;
    const zu = (): void => { clearTimeout(uhr); removeEventListener('keydown', frueh); removeEventListener('pointerdown', frueh); setTimeout(() => { n.remove(); r(); }, 400); };
    // Derselbe Tastendruck darf nicht auch noch den ersten Knopf der nächsten Seite auslösen, deshalb die kurze Pause.
    const frueh = (e: Event): void => { if (performance.now() > ab) { e.preventDefault(); zu(); } };
    const uhr = setTimeout(zu, sekunden * 1000);
    addEventListener('keydown', frueh); addEventListener('pointerdown', frueh);
  });
}
