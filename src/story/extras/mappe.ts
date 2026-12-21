/**
 * „Mappe 0417“ (Taste M): was der Spieler erfahren hat, in Klartext, und die Fundstücke.
 * Dazu das große Blatt, wenn man ein Fundstück ansieht. Beides hält das Spiel an, damit niemand unter Druck lesen muss.
 * Texte: docs/story-lines.json (MAPPE_*, NOTIZ_*, FUND_*). Gespeichert wird nur, welche Notizen es gibt (Flags).
 */
import type { GameContext } from '@core';
import { hasLine } from '../lines';
import { T } from './text';

/** Alle Fundstücke in der Reihenfolge der Mappe. */
export const FUNDE = ['01', '02', '03', '05', '06', '07', '13', '09', '10', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'B1', 'B2', 'B3', 'B4', 'B5'] as const;

export interface Mappe {
  /** Notiz NOTIZ_<id> aufnehmen. true, wenn sie neu ist. */
  note(id: string): boolean;
  /** Fundstück FUND_<id> aufnehmen. true, wenn es neu ist. */
  fund(id: string): boolean;
  hasFund(id: string): boolean;
  notes(): string[];
  funde(): string[];
  /** Blatt groß zeigen; fertig, wenn der Spieler weiterdrückt. */
  showDoc(title: string, text: string): Promise<void>;
  readonly isOpen: boolean;
  close(): void;
}

const CSS = `
#story-mappe{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(20,14,10,.72);font-family:'Courier New',ui-monospace,monospace;color:#3d2e22}
#story-mappe.on{display:flex}
#story-mappe .blatt{width:min(680px,92vw);max-height:86vh;display:flex;flex-direction:column;background:#f6ecd6;border:3px solid #c9772e;border-radius:6px;box-shadow:0 14px 0 rgba(0,0,0,.35),inset 0 0 60px rgba(160,110,50,.18);transform:rotate(-.6deg)}
#story-mappe .kopf{display:flex;align-items:baseline;gap:18px;padding:16px 26px 10px;border-bottom:2px dashed #c9772e}
#story-mappe h2{margin:0;font-size:1.35em;letter-spacing:.08em;color:#b3561c;text-transform:uppercase}
#story-mappe .reiter{font-size:.9em;opacity:.55}
#story-mappe .reiter.an{opacity:1;font-weight:700;text-decoration:underline}
#story-mappe .inhalt{padding:14px 26px 8px;overflow:auto;font-size:1.05em;line-height:1.5}
#story-mappe .inhalt p{margin:0 0 .75em}
#story-mappe .inhalt p.neu{background:rgba(255,154,60,.22)}
#story-mappe .inhalt p.offen{opacity:.4}
#story-mappe .inhalt b{color:#b3561c}
#story-mappe .dok{font-size:1.25em;line-height:1.6;padding:26px 30px;white-space:pre-line}
#story-mappe .fuss{padding:8px 26px 14px;font-size:.85em;opacity:.7;text-align:right}
`;

export function createMappe(ctx: GameContext): Mappe {
  const list = (key: string): string[] => String(ctx.flags.get(key, '') ?? '').split(',').filter(Boolean);
  const add = (key: string, id: string): boolean => {
    const l = list(key);
    if (l.includes(id)) return false;
    l.push(id);
    ctx.flags.set(key, l.join(','));
    return true;
  };
  const notice = (text: string): void => { try { ctx.services.get('ui').notice(text, 'info'); } catch { /* UI fehlt */ } };
  const hasDom = typeof document !== 'undefined';

  let root: HTMLDivElement | null = null;
  let open = false;
  let tab = 0;
  let docDone: (() => void) | null = null;
  let openedAt = 0;
  let inputWas = true;
  let pausedByUs = false;
  const fresh = new Set<string>();
  let hinted = false;

  const esc = (s: string): string => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

  const ensure = (): HTMLDivElement | null => {
    if (!hasDom) return null;
    if (root) return root;
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    root = document.createElement('div');
    root.id = 'story-mappe';
    root.addEventListener('click', () => { if (docDone) finishDoc(); });
    document.body.appendChild(root);
    return root;
  };

  /** Tastennamen in den Hinweiszeilen: eigene Belegung und Gamepad. */
  const footer = (id: string): string => {
    const pad = ctx.input.device === 'pad';
    const text = T(id);
    if (id === 'MAPPE_09') return text.replace(/^E:/, `${pad ? 'A' : 'E'}:`);
    if (id === 'MAPPE_07') return text.replace(/^M:/, `${ctx.input.label('folder')}:`);
    return pad ? text.replace('A / D', '◀ / ▶').replace('W / S', '▲ / ▼').replace(/\bM:/, 'B:') : text.replace(/\bM:/, `${ctx.input.label('folder')}:`);
  };
  const isFolderKey = (code: string): boolean => ctx.input.getBinding('folder').includes(code);

  const show = (html: string): void => {
    const r = ensure();
    if (!r) return;
    r.innerHTML = html;
    r.classList.add('on');
    if (!open) {
      open = true;
      openedAt = performance.now();
      inputWas = ctx.input.enabled;
      ctx.input.enabled = false;
      pausedByUs = !ctx.time.paused;
      if (pausedByUs) ctx.pause('mappe');
    }
  };

  const hide = (): void => {
    if (!open) return;
    open = false;
    root?.classList.remove('on');
    ctx.input.enabled = inputWas;
    if (pausedByUs) ctx.resume();
    pausedByUs = false;
    fresh.clear();
    if (hasDom && !ctx.services.get('ui').isMenuOpen()) ctx.lockPointer();
  };

  const finishDoc = (): void => {
    const d = docDone;
    docDone = null;
    hide();
    d?.();
  };

  const render = (): void => {
    const notes = list('mappe_notes'), funde = list('mappe_funde');
    let body = '';
    if (tab === 0) {
      body = notes.length
        ? notes.map((n) => `<p class="${fresh.has('N' + n) ? 'neu' : ''}">· ${esc(T(`NOTIZ_${n}`))}</p>`).join('')
        : `<p class="offen">${esc(T('MAPPE_04'))}</p>`;
    } else {
      body = `<p><b>${esc(T('MAPPE_12', { n: funde.length, max: FUNDE.length }))}</b></p>` + FUNDE.map((f) => funde.includes(f)
        ? `<p class="${fresh.has('F' + f) ? 'neu' : ''}"><b>${esc(T(`FUND_${f}_T`))}</b><br>${esc(T(`FUND_${f}_N`))}</p>`
        : '<p class="offen">· · ·</p>').join('');
    }
    show(`<div class="blatt"><div class="kopf"><h2>${esc(T('MAPPE_01'))}</h2><span class="reiter ${tab === 0 ? 'an' : ''}">${esc(T('MAPPE_02'))}</span><span class="reiter ${tab === 1 ? 'an' : ''}">${esc(T('MAPPE_03'))}</span></div><div class="inhalt">${body}</div><div class="fuss">${esc(footer('MAPPE_08'))}</div></div>`);
  };

  const inGame = (): boolean => ['act1', 'act2', 'act3', 'act4'].includes(ctx.director.act);

  if (hasDom) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (docDone) {
        if ((['KeyE', 'Enter', 'Space', 'Escape'].includes(e.code) || isFolderKey(e.code)) && performance.now() - openedAt > 350) { e.preventDefault(); finishDoc(); }
        return;
      }
      if (open) {
        if (['KeyE', 'Escape', 'Enter'].includes(e.code) || isFolderKey(e.code)) { e.preventDefault(); hide(); }
        else if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) { e.preventDefault(); tab = 1 - tab; render(); }
        else if (['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown'].includes(e.code)) root?.querySelector('.inhalt')?.scrollBy(0, ['KeyW', 'ArrowUp'].includes(e.code) ? -90 : 90);
        return;
      }
      if (isFolderKey(e.code) && inGame() && !ctx.time.paused && !ctx.services.get('ui').isMenuOpen()) { e.preventDefault(); tab = fresh.size && ![...fresh].some((f) => f[0] === 'N') ? 1 : 0; render(); }
    });
  }
  ctx.bus.on('phase:change', () => { if (open && !docDone && !inGame()) hide(); });

  const hint = (): void => { if (!hinted) { hinted = true; setTimeout(() => notice(footer('MAPPE_07')), 4500); } };

  return {
    note(id) {
      if (!hasLine(`NOTIZ_${id}`) || !add('mappe_notes', id)) return false;
      fresh.add('N' + id);
      notice(T('MAPPE_05', { text: T(`NOTIZ_${id}`) }));
      hint();
      return true;
    },
    fund(id) {
      if (!hasLine(`FUND_${id}_T`) || !add('mappe_funde', id)) return false;
      fresh.add('F' + id);
      notice(T('MAPPE_06', { n: list('mappe_funde').length, max: FUNDE.length, titel: T(`FUND_${id}_T`) }));
      ctx.flags.set('funde', list('mappe_funde').length);
      hint();
      return true;
    },
    hasFund: (id) => list('mappe_funde').includes(id),
    notes: () => list('mappe_notes'),
    funde: () => list('mappe_funde'),
    showDoc(title, text) {
      if (!hasDom) return Promise.resolve();
      return new Promise<void>((resolve) => {
        docDone = resolve;
        show(`<div class="blatt"><div class="kopf"><h2>${esc(title)}</h2></div><div class="inhalt dok">${esc(text).replace(/\. (?=\d\. )/g, '.\n')}</div><div class="fuss">${esc(footer('MAPPE_09'))}</div></div>`);
      });
    },
    get isOpen() { return open; },
    close: hide,
  };
}
