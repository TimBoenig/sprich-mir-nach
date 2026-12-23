/** Menüs, die die Story öffnet: Einverständnisformular, Namenseingabe, Abspann. Texte aus docs/story-lines.json. */
import lines from '../../docs/story-lines.json';
import { codeLabel } from '@core/input';
import { el, btn } from './ui';
import { t, formatTime } from './i18n';
import { storyText } from '../i18n/lang';
import type { ProtocolEntry } from './types';
import { statLines, type StatsView } from './stats-report';

interface Line { id: string; text: string }
const byId = new Map<string, string>((lines as { lines: Line[] }).lines.map((l) => [l.id, storyText(l.id, l.text)]));
export const lineText = (id: string): string => byId.get(id) ?? id;

/** Achievement-Text "Titel · Beschreibung" in zwei Teile. */
export function splitAchievement(id: string): { title: string; text: string } {
  const [title, ...rest] = lineText(id).split(' · ');
  return { title, text: rest.join(' · ') };
}

export function buildConsentForm(ids: string[], onDone: () => void): HTMLElement {
  const p = el('div', 'panel wide form');
  const boxes: HTMLInputElement[] = [];
  let signBtn: HTMLButtonElement | null = null;
  const refresh = () => { if (signBtn) signBtn.disabled = !boxes.every((b) => b.checked); };
  for (const id of ids) {
    const txt = lineText(id);
    if (id.endsWith('09')) { signBtn = btn(txt || t('form.sign'), '', () => { p.querySelectorAll('input').forEach((i) => (i.disabled = true)); signBtn!.disabled = true; later(); }); signBtn.disabled = true; continue; }
    if (id.endsWith('10')) continue; // Dank-Zeile erst nach der Unterschrift
    if (txt.startsWith('☐')) {
      const cb = el('input'); cb.type = 'checkbox'; cb.id = `f-${id}`;
      cb.addEventListener('change', refresh);
      boxes.push(cb);
      const lab = el('label', 'check', cb, ' ' + txt.replace(/^☐\s*/, '')); lab.htmlFor = cb.id;
      p.append(lab);
    } else if (id.endsWith('08')) {
      const [feld, wert = ''] = txt.split(/:\s*/);
      p.append(el('div', 'row', el('span', '', `${feld}:`), el('span', 'blank', wert)));
    } else if (id.endsWith('07')) {
      p.append(el('div', 'stamp', txt));
    } else p.append(el(id.endsWith('01') ? 'div' : id.endsWith('02') ? 'h2' : 'p', id.endsWith('01') ? 'brand' : '', txt));
  }
  if (signBtn) p.append(signBtn);
  function later() {
    const thanks = ids.find((i) => i.endsWith('10'));
    if (thanks) p.append(el('p', 'tag', lineText(thanks)));
    setTimeout(onDone, 1400);
  }
  return p;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ -';
/** Ein Schritt am Steuerkreuz: hoch/runter dreht den letzten Buchstaben, rechts hängt einen an, links löscht. */
export function dialName(name: string, dir: string, max = 24): string {
  if (dir === 'ArrowLeft') return name.slice(0, -1);
  if (dir === 'ArrowRight') return name.length < max ? `${name}A` : name;
  if (!name) return dir === 'ArrowUp' ? 'A' : LETTERS.slice(-3, -2);
  const at = LETTERS.indexOf(name.slice(-1).toUpperCase());
  const by = dir === 'ArrowUp' ? 1 : -1;
  return name.slice(0, -1) + LETTERS[at < 0 ? 0 : (at + by + LETTERS.length) % LETTERS.length];
}
export function buildNameEntry(lineId: string | undefined, onDone: (name: string) => void): HTMLElement {
  const p = el('div', 'panel');
  p.append(el('h2', '', lineId ? lineText(lineId) : ''));
  const inp = el('input'); inp.type = 'text'; inp.maxLength = 24; inp.placeholder = t('name.placeholder');
  inp.setAttribute('aria-label', t('name.placeholder'));
  inp.className = 'text';
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') onDone(inp.value.trim()); }); // Tasten gehören hier dem Feld
  // Gamepad: Buchstaben mit dem Steuerkreuz wie am Spielautomaten. Seine Tasten sind nachgemacht (isTrusted = false).
  const pad = el('p', 'hint name-pad', t('name.pad', { ok: codeLabel('Pad0'), back: codeLabel('Pad1') }));
  inp.addEventListener('keydown', (e) => {
    if (e.isTrusted || !/^Arrow/.test(e.code)) return;
    e.preventDefault();
    inp.value = dialName(inp.value, e.code, inp.maxLength);
  });
  const skip = btn(t('name.skip'), 'ghost', () => onDone(''));
  skip.dataset.back = '1';
  p.append(inp, pad, btn(t('name.ok'), '', () => onDone(inp.value.trim())), skip);
  setTimeout(() => inp.focus(), 0);
  return p;
}

export function buildCredits(d: { ending?: string; lines?: string[]; completeness?: number; protocol?: ProtocolEntry[]; stats?: StatsView }, onDone: () => void): HTMLElement {
  const p = el('div', 'panel wide');
  const end = String(d.ending ?? '').toLowerCase();
  if (['a', 'b', 'c', 'd'].includes(end)) p.append(el('h2', '', t(`credits.end.${end}`)));
  if (d.completeness !== undefined) p.append(el('p', 'hint', t('credits.completeness', { n: Math.round(d.completeness) })));
  for (const id of d.lines ?? []) p.append(el('p', id === 'ABS_01' ? 'brand' : '', lineText(id)));
  if (d.stats) p.append(buildStatsReport(d.stats));
  const prot = (d.protocol ?? []).filter((e) => e.gave !== 0);
  if (prot.length) {
    p.append(el('p', 'hint', t('credits.protocol')));
    p.append(el('ol', '', ...prot.map((e) => el('li', '', `${formatTime(e.tMs)}  ${t(e.kindKey)}  ${e.gave > 0 ? '+' : '−'}${Math.abs(Math.round(e.gave))} %`))));
  }
  p.append(btn(t('credits.back'), '', onDone));
  return p;
}

/** Abschlussprotokoll: Zeilen erscheinen nacheinander wie auf dem Videoband; Klick zeigt alles sofort. */
export function buildStatsReport(stats: StatsView, stepMs = 1100): HTMLElement {
  const box = el('section', 'statsreport');
  box.append(el('h3', 'statstitle', t('stats.title')), el('p', 'hint', t('stats.intro')));
  if (stats.mock) box.append(el('p', 'hint', t('stats.mock')));
  const list = el('ol', 'statlines');
  const rows = statLines(stats).map((txt) => el('li', 'statline', txt));
  list.append(...rows);
  box.append(list);
  let shown = 0;
  const reveal = (n: number) => { while (shown < Math.min(n, rows.length)) rows[shown++].classList.add('on'); };
  const skip = btn(t('stats.skip'), 'ghost', () => { reveal(rows.length); skip.remove(); clearInterval(timer); });
  const timer = setInterval(() => { reveal(shown + 1); if (shown >= rows.length) { clearInterval(timer); skip.remove(); } }, stepMs);
  reveal(1);
  box.append(skip);
  return box;
}
