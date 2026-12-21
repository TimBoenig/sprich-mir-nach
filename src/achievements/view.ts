/**
 * Oberfläche der Erfolge: Einblendung beim Freischalten (Kamera-Anzeige wie ein Camcorder / Videorekorder)
 * und die Übersicht im Menü. Eigene Klassen mit Präfix `ach-`, eigenes Stylesheet.
 */
import type { Lang } from './defs';
import type { AchievementSystem } from './system';

const TX = {
  de: { title: 'Erfolge', back: 'Zurück', unlocked: 'ERFOLG FREIGESCHALTET', hidden: 'Versteckter Erfolg', locked: 'Noch gesperrt', count: (a: number, b: number) => `${a} von ${b} freigeschaltet`, rec: 'AUFNAHME' },
  en: { title: 'Achievements', back: 'Back', unlocked: 'ACHIEVEMENT UNLOCKED', hidden: 'Hidden achievement', locked: 'Still locked', count: (a: number, b: number) => `${a} of ${b} unlocked`, rec: 'REC' },
} as const;

const CSS = `
.ach-toasts { position: fixed; right: 24px; bottom: 24px; display: flex; flex-direction: column; gap: 10px; align-items: flex-end; pointer-events: none; z-index: 60; font-family: 'Courier New', ui-monospace, monospace; }
.ach-toast { position: relative; width: min(380px, 86vw); padding: 10px 14px 12px; color: #fff8e6; background: linear-gradient(rgba(255,255,255,.05) 50%, rgba(0,0,0,.18) 50%) 0 0 / 100% 4px, rgba(14,10,8,.9); border: 2px solid #fff8e6; box-shadow: 0 0 0 2px #000, 0 6px 18px rgba(0,0,0,.6); text-shadow: 0 0 6px rgba(255,154,60,.7); animation: ach-in .5s steps(6) both, ach-out .6s ease-in 4.6s forwards; }
.ach-toast .ach-top { display: flex; align-items: center; gap: 8px; font-size: 11px; letter-spacing: .18em; opacity: .9; }
.ach-toast .ach-rec { width: 9px; height: 9px; border-radius: 50%; background: #ff3b30; animation: ach-blink 1s steps(2) infinite; }
.ach-toast .ach-name { margin-top: 5px; font-size: 19px; font-weight: 700; letter-spacing: .03em; line-height: 1.15; }
.ach-toast .ach-desc { margin-top: 3px; font-size: 13px; opacity: .85; line-height: 1.3; }
.ach-toast svg { width: 22px; height: 15px; flex: none; }
.ach-toast::after { content: ''; position: absolute; left: 0; right: 0; height: 3px; background: rgba(255,255,255,.25); top: 0; animation: ach-track 2.4s linear infinite; }
@keyframes ach-in { from { transform: translateX(40px); opacity: 0; filter: blur(2px); } to { transform: none; opacity: 1; } }
@keyframes ach-out { to { opacity: 0; transform: translateY(8px); } }
@keyframes ach-blink { 50% { opacity: 0; } }
@keyframes ach-track { from { top: 0; } to { top: 100%; } }
.ach-calm .ach-toast, .ach-calm .ach-toast::after, .ach-calm .ach-rec { animation: none; }
.ach-calm .ach-toast { animation: ach-out .6s ease-in 4.6s forwards; }
@media (prefers-reduced-motion: reduce) { .ach-toast, .ach-toast::after, .ach-rec { animation: none !important; } }
.ach-list { margin: 10px 0 14px; display: flex; flex-direction: column; gap: 8px; }
.ach-sum { font-weight: 800; margin: 0 0 4px; }
.ach-bar { height: 8px; background: rgba(242,234,216,.18); overflow: hidden; margin: 4px 0; }
.ach-bar > i { display: block; height: 100%; background: var(--c-orange, #ff9a3c); }
.ach-row { display: grid; grid-template-columns: 54px 1fr; gap: 12px; align-items: center; padding: 8px 10px; background: rgba(242,234,216,.06); border: 2px solid rgba(242,234,216,.3); }
.ach-row.on { background: rgba(255,154,60,.18); border-color: var(--c-orange, #ff9a3c); }
.ach-row:not(.on) { opacity: .6; }
.ach-tape { font: 700 12px 'Courier New', monospace; text-align: center; padding: 6px 0; background: #1d1612; color: #fff8e6; border: 2px solid #000; }
.ach-row.on .ach-tape { box-shadow: inset 0 0 0 2px var(--c-orange, #ff9a3c); }
.ach-rname { font-weight: 800; }
.ach-rdesc { font-size: .85em; opacity: .85; }
.ach-rprog { font: 700 .75em 'Courier New', monospace; opacity: .8; }
`;

let styled = false;
function ensureStyle(): void {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

const CASSETTE = 'http://www.w3.org/2000/svg';
function cassetteIcon(): SVGElement {
  const s = document.createElementNS(CASSETTE, 'svg');
  s.setAttribute('viewBox', '0 0 22 15');
  s.innerHTML = '<rect x="1" y="1" width="20" height="13" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="7" cy="7" r="2.2" fill="none" stroke="currentColor"/><circle cx="15" cy="7" r="2.2" fill="none" stroke="currentColor"/><path d="M5 12h12" stroke="currentColor"/>';
  return s;
}

export class AchievementView {
  private box: HTMLElement | null = null;

  constructor(private sys: AchievementSystem, private lang: () => Lang, private calm: () => boolean) {}

  toast(id: string): void {
    if (typeof document === 'undefined') return;
    ensureStyle();
    const item = this.sys.list().find((x) => x.def.id === id);
    if (!item) return;
    const L = this.lang();
    if (!this.box) { this.box = el('div', 'ach-toasts'); document.body.append(this.box); }
    this.box.classList.toggle('ach-calm', this.calm());
    const t = el('div', 'ach-toast');
    t.setAttribute('role', 'status');
    const top = el('div', 'ach-top');
    top.append(el('span', 'ach-rec'), cassetteIcon(), el('span', '', TX[L].unlocked));
    t.append(top, el('div', 'ach-name', item.def.title[L]), el('div', 'ach-desc', item.def.text[L]));
    this.box.append(t);
    while (this.box.children.length > 3) this.box.firstElementChild?.remove();
    setTimeout(() => t.remove(), 5400);
  }

  overview(onBack: () => void): HTMLElement {
    ensureStyle();
    const L = this.lang();
    const p = el('div', 'panel wide');
    const { unlocked, total } = this.sys.counts();
    p.append(el('h2', '', TX[L].title), el('p', 'ach-sum', TX[L].count(unlocked, total)));
    const bar = el('div', 'ach-bar'); const fill = el('i'); fill.style.width = `${Math.round((unlocked / total) * 100)}%`; bar.append(fill); p.append(bar);
    const list = el('div', 'ach-list');
    this.sys.list().forEach(({ def, unlocked: on, current }, i) => {
      const row = el('div', `ach-row${on ? ' on' : ''}`);
      row.append(el('div', 'ach-tape', String(i + 1).padStart(2, '0')));
      const body = el('div');
      const secret = def.hidden && !on;
      body.append(el('div', 'ach-rname', secret ? '???' : def.title[L]), el('div', 'ach-rdesc', secret ? TX[L].hidden : def.text[L]));
      if (def.progress && !on && !secret) body.append(el('div', 'ach-rprog', `${current} / ${def.progress.goal}`));
      row.append(body);
      list.append(row);
    });
    p.append(list);
    const back = el('button', 'btn ghost', TX[L].back);
    back.type = 'button';
    back.dataset.back = '1'; // Gamepad: B
    back.addEventListener('click', onBack);
    p.append(back);
    return p;
  }
}
