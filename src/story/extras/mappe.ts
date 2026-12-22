/**
 * „Mappe 0417“ (Taste M): Rückblick („Was bisher geschah“, „Wer ist wer“), Notizen in Klartext, Fundstücke und die
 * zuletzt gesprochenen Zeilen. Wer einen gespeicherten Stand fortsetzt, sieht den Rückblick zuerst.
 * Dazu das große Blatt, wenn man ein Fundstück ansieht. Beides hält das Spiel an, damit niemand unter Druck lesen muss.
 * Texte: docs/story-lines.json (MAPPE_*, NOTIZ_*, FUND_*). Gespeichert wird nur, welche Notizen es gibt (Flags).
 */
import type { GameContext } from '@core';
import { hasLine } from '../lines';
import { SPEAKER_LABEL, type Speaker } from '../lines';
import { playHum } from '../hum';
import { goText } from '../../guide/places';
import { bildElement } from '../../world/build/bilder';
import { recapFor, whoFor } from './recap';
import { T } from './text';

/** Alle Fundstücke in der Reihenfolge der Mappe. */
export const FUNDE = ['01', '02', '03', '05', '06', '07', '13', '09', '10', '14', '15', '16', '17', '18', '19', '20', '21', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6'] as const;

export interface Mappe {
  /** Notiz NOTIZ_<id> aufnehmen. true, wenn sie neu ist. */
  note(id: string): boolean;
  /** Fundstück FUND_<id> aufnehmen. true, wenn es neu ist. */
  fund(id: string): boolean;
  /** Notiz unterschieben: keine Einblendung, keine Markierung. So schreibt das Haus in die Mappe. */
  forge(id: string): void;
  /** Notiz entfernen (herausgestrichen). */
  strike(id: string): void;
  /** Prüfblatt: Der Spieler streicht `count` der gezeigten Notizen. Gibt die gestrichenen zurück. */
  audit(ids: string[], count: number): Promise<string[]>;
  hasFund(id: string): boolean;
  notes(): string[];
  funde(): string[];
  /** Blatt groß zeigen, mit Foto (Verweis aus world/build/bilder.ts), wenn es eines gibt; fertig, wenn der Spieler weiterdrückt. */
  showDoc(title: string, text: string, bild?: string): Promise<void>;
  readonly isOpen: boolean;
  close(): void;
}

/** Reiter in Anzeige-Reihenfolge: Rückblick, Notizen, Fundstücke, Gesagtes. */
const TABS = ['MAPPE_13', 'MAPPE_02', 'MAPPE_03', 'MAPPE_14'];

const CSS = `
#story-mappe{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(20,14,10,.72);font-family:'Courier New',ui-monospace,monospace;color:#3d2e22}
#story-mappe.on{display:flex}
#story-mappe .blatt{font-size:max(17px,1.9vh);width:min(46em,92vw);max-height:86vh;display:flex;flex-direction:column;background:#f6ecd6;border:3px solid #c9772e;border-radius:6px;box-shadow:0 14px 0 rgba(0,0,0,.35),inset 0 0 60px rgba(160,110,50,.18);transform:rotate(-.6deg)}
#story-mappe .kopf{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 18px;padding:16px 26px 10px;border-bottom:2px dashed #c9772e}
#story-mappe h2{flex-basis:100%;margin:0;font-size:1.35em;letter-spacing:.08em;color:#b3561c;text-transform:uppercase}
#story-mappe .reiter{font-size:.9em;opacity:.7;cursor:pointer}
#story-mappe .wer{color:#b3561c;font-size:1em;letter-spacing:.06em;text-transform:uppercase;margin:1.1em 0 .5em}
#story-mappe .jetzt{padding:.4em .7em;border-left:4px solid #b3561c;background:rgba(255,154,60,.22);font-weight:700}
#story-mappe .reiter.an{opacity:1;font-weight:700;text-decoration:underline}
#story-mappe .inhalt{padding:14px 26px 8px;overflow:auto;font-size:1.05em;line-height:1.5}
#story-mappe .inhalt p{margin:0 0 .75em}
#story-mappe .inhalt p.neu{background:rgba(255,154,60,.22)}
#story-mappe .inhalt p.offen{opacity:.4}
#story-mappe .inhalt b{color:#b3561c}
#story-mappe .dok{font-size:1.25em;line-height:1.6;padding:26px 30px;white-space:pre-line}
#story-mappe .foto{float:right;width:min(46%,38vh);margin:.2em 0 1em 1.2em;border:8px solid #efe6cf;border-bottom-width:22px;box-shadow:0 3px 10px rgba(0,0,0,.4);transform:rotate(1.6deg)}
#story-mappe .foto[hidden]{display:none}
#story-mappe .pruefung p{padding:.45em .7em;border-left:4px solid transparent;cursor:pointer}
#story-mappe .pruefung p.wahl{border-left-color:#b3561c;background:rgba(255,154,60,.22)}
#story-mappe .pruefung p.weg{text-decoration:line-through;text-decoration-thickness:.16em;opacity:.55;cursor:default}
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
  /** Zuletzt gesprochene Zeilen (nur dieser Durchgang, nicht gespeichert). */
  const said: { who: string; text: string }[] = [];
  let now: { id: number; text: string } | null = null;
  let docDone: (() => void) | null = null;
  /** Laufendes Prüfblatt (audit). */
  let check: { ids: string[]; count: number; at: number; struck: Set<number>; done: (ids: string[]) => void } | null = null;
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
    root.addEventListener('click', (e) => {
      if (check) {
        const row = (e.target as HTMLElement).closest<HTMLElement>('[data-notiz]');
        if (row) { check.at = Number(row.dataset.notiz); strikeAt(); }
        return;
      }
      if (docDone) { finishDoc(); return; }
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]');
      if (t) { tab = Number(t.dataset.tab); render(); } else if (e.target === root) hide();
    });
    document.body.appendChild(root);
    return root;
  };

  /** Tastennamen in den Hinweiszeilen: eigene Belegung und Gamepad. */
  const footer = (id: string): string => {
    const pad = ctx.input.device === 'pad';
    const text = T(id);
    if (id === 'MAPPE_09') return text.replace(/^E:/, `${pad ? 'A' : 'E'}:`);
    if (id === 'A3_MAP_F') return pad ? text.replace('W / S', '▲ / ▼').replace(/\bE:/, 'A:') : text;
    if (id === 'MAPPE_17') return pad ? text.replace(/^R:/, 'X:') : text; // X kommt in Menüs als Digit1 an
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

  const renderCheck = (): void => {
    if (!check) return;
    const c = check;
    show(`<div class="blatt"><div class="kopf"><h2>${esc(T('A3_MAP_T'))}</h2></div><div class="inhalt pruefung">${c.ids.map((id, i) =>
      `<p data-notiz="${i}" class="${i === c.at ? 'wahl ' : ''}${c.struck.has(i) ? 'weg' : ''}">· ${esc(T(`NOTIZ_${id}`))}</p>`).join('')}</div><div class="fuss">${esc(footer('A3_MAP_F').replace('{n}', String(c.struck.size)))}</div></div>`);
    root?.querySelector('.wahl')?.scrollIntoView({ block: 'nearest' });
  };
  const strikeAt = (): void => {
    if (!check || check.struck.has(check.at) || performance.now() - openedAt < 350) return;
    check.struck.add(check.at);
    const c = check;
    if (c.struck.size < c.count) { renderCheck(); return; }
    renderCheck();
    check = null;
    hide();
    c.done([...c.struck].map((i) => c.ids[i]));
  };

  const render = (): void => {
    const notes = list('mappe_notes'), funde = list('mappe_funde');
    const phase = ctx.director.current;
    let body = '';
    if (tab === 0) {
      const story = recapFor(phase), who = whoFor(phase);
      body = (now ? `<p class="jetzt">${esc(T('MAPPE_16', { text: now.text }))}</p>` : '')
        + (story.length ? story.map((id) => `<p>${esc(T(id))}</p>`).join('') : `<p class="offen">${esc(T('MAPPE_18'))}</p>`)
        + (who.length ? `<h3 class="wer">${esc(T('MAPPE_15'))}</h3>` + who.map((id) => {
          const [name, ...rest] = T(id).split(': ');
          return `<p><b>${esc(name)}:</b> ${esc(rest.join(': '))}</p>`;
        }).join('') : '');
    } else if (tab === 3) {
      body = said.length
        ? said.map((l) => `<p><b>${esc(l.who)}:</b> ${esc(l.text)}</p>`).join('')
        : `<p class="offen">${esc(T('MAPPE_19'))}</p>`;
    } else if (tab === 1) {
      body = notes.length
        ? notes.map((n) => `<p class="${fresh.has('N' + n) ? 'neu' : ''}">· ${esc(T(`NOTIZ_${n}`))}</p>`).join('')
        : `<p class="offen">${esc(T('MAPPE_04'))}</p>`;
    } else {
      body = `<p><b>${esc(T('MAPPE_12', { n: funde.length, max: FUNDE.length }))}</b></p>` + FUNDE.map((f) => funde.includes(f)
        ? `<p class="${fresh.has('F' + f) ? 'neu' : ''}"><b>${esc(T(`FUND_${f}_T`))}</b><br>${esc(T(`FUND_${f}_N`))}</p>`
        : '<p class="offen">· · ·</p>').join('');
    }
    show(`<div class="blatt"><div class="kopf"><h2>${esc(T('MAPPE_01'))}</h2>${TABS.map((id, i) => `<span class="reiter ${tab === i ? 'an' : ''}" data-tab="${i}">${esc(T(id))}</span>`).join('')}</div><div class="inhalt">${body}</div><div class="fuss">${ctx.flags.get('hum_learned') ? `${esc(footer('MAPPE_17'))} · ` : ''}${esc(footer('MAPPE_08'))}</div></div>`);
    // Das Neueste steht unten: gleich dorthin rollen.
    if (tab === 3) { const box = root?.querySelector('.inhalt'); if (box) box.scrollTop = box.scrollHeight; }
  };

  const inGame = (): boolean => ['act1', 'act2', 'act3', 'act4'].includes(ctx.director.act);

  if (hasDom) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (check) {
        const step = ['KeyW', 'ArrowUp'].includes(e.code) ? -1 : ['KeyS', 'ArrowDown'].includes(e.code) ? 1 : 0;
        if (step) { check.at = (check.at + step + check.ids.length) % check.ids.length; renderCheck(); }
        else if (['KeyE', 'Enter', 'Space'].includes(e.code)) strikeAt();
        e.preventDefault();
        return;
      }
      if (docDone) {
        if ((['KeyE', 'Enter', 'Space', 'Escape'].includes(e.code) || isFolderKey(e.code)) && performance.now() - openedAt > 350) { e.preventDefault(); finishDoc(); }
        return;
      }
      if (open) {
        if (['KeyE', 'Escape', 'Enter'].includes(e.code) || isFolderKey(e.code)) { e.preventDefault(); hide(); }
        else if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) { e.preventDefault(); tab = (tab + (['KeyA', 'ArrowLeft'].includes(e.code) ? TABS.length - 1 : 1)) % TABS.length; render(); }
        else if ((e.code === 'KeyR' || e.code === 'Digit1') && ctx.flags.get('hum_learned')) { e.preventDefault(); playHum(ctx, 'full'); }
        else if (['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown'].includes(e.code)) root?.querySelector('.inhalt')?.scrollBy(0, ['KeyW', 'ArrowUp'].includes(e.code) ? -90 : 90);
        return;
      }
      if (isFolderKey(e.code) && inGame() && !ctx.time.paused && !ctx.services.get('ui').isMenuOpen()) { e.preventDefault(); tab = !fresh.size ? 0 : [...fresh].some((f) => f[0] === 'N') ? 1 : 2; render(); }
    });
  }
  ctx.bus.on('phase:change', () => { if (open && !docDone && !inGame()) { check = null; hide(); } });

  ctx.bus.on('story:line' as never, ((e: { speaker: Speaker; text: string }) => {
    const who = SPEAKER_LABEL[e.speaker];
    if (!who || !/[\p{L}\d]/u.test(e.text)) return;
    said.push({ who, text: e.text });
    if (said.length > 40) said.shift();
  }) as never);
  ctx.bus.on('story:goal' as never, ((g: { id: number; clear?: boolean; text?: string; kind?: string; target?: string; prompt?: string }) => {
    if (g.clear) { if (now?.id === g.id) now = null; return; }
    const text = g.text ?? (g.kind === 'go' && g.target ? goText(g.target) : g.prompt);
    now = text ? { id: g.id, text } : null;
  }) as never);
  // Fortgesetzter Spielstand: erst der Rückblick, dann das Haus.
  let recapPending = false;
  const devJump = typeof location !== 'undefined' && new URLSearchParams(location.search).has('phase');
  ctx.bus.on('game:start', ({ newGame }) => { said.length = 0; now = null; fresh.clear(); recapPending = !newGame && !devJump; });
  ctx.bus.on('phase:change', ({ to }) => {
    if (!recapPending || !inGame()) return;
    recapPending = false;
    if (!recapFor(to).length) return;
    void ctx.timers.wait(0.6).then(() => {
      if (open || ctx.time.paused || !inGame() || ctx.services.get('ui').isMenuOpen()) return;
      tab = 0;
      render();
    });
  });

  const hint = (): void => { if (!hinted) { hinted = true; setTimeout(() => notice(footer('MAPPE_07')), 9500); } };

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
    forge(id) { if (hasLine(`NOTIZ_${id}`)) add('mappe_notes', id); },
    strike(id) { ctx.flags.set('mappe_notes', list('mappe_notes').filter((n) => n !== id).join(',')); },
    audit(ids, count) {
      if (!hasDom) return Promise.resolve([]);
      return new Promise((done) => { check = { ids, count, at: 0, struck: new Set(), done }; renderCheck(); });
    },
    hasFund: (id) => list('mappe_funde').includes(id),
    notes: () => list('mappe_notes'),
    funde: () => list('mappe_funde'),
    showDoc(title, text, bild) {
      if (!hasDom) return Promise.resolve();
      return new Promise<void>((resolve) => {
        docDone = resolve;
        show(`<div class="blatt"><div class="kopf"><h2>${esc(title)}</h2></div><div class="inhalt dok">${esc(text).replace(/\\n/g, '\n').replace(/\. (?=\d\. )/g, '.\n')}</div><div class="fuss">${esc(footer('MAPPE_09'))}</div></div>`);
        const foto = bild ? bildElement(bild, 720) : null;
        if (foto) { foto.className = 'foto'; root?.querySelector('.dok')?.prepend(foto); }
      });
    },
    get isOpen() { return open; },
    close: hide,
  };
}
