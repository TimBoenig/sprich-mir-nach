/**
 * „Mappe 0417“ (Taste M), ein Buch zum Blättern (`buch.ts`): Überblick, Rückblick, Personen, Notizen in Klartext, Fundstücke
 * und die zuletzt gesprochenen Zeilen. Überall steht das Neueste oben. Wer einen gespeicherten Stand fortsetzt, sieht den
 * Rückblick zuerst. Dazu das große Blatt, wenn man ein Fundstück ansieht. Beides hält das Spiel an, damit niemand unter Druck lesen muss.
 * Texte: docs/story-lines.json (MAPPE_*, NOTIZ_*, FUND_*). Gespeichert wird nur, welche Notizen es gibt und wann sie kamen (Flags).
 */
import type { GameContext } from '@core';
import { hasLine } from '../lines';
import { SPEAKER_LABEL, type Speaker } from '../lines';
import { playHum } from '../hum';
import { goText } from '../../guide/places';
import { bildElement } from '../../world/build/bilder';
import { createBuch, schriften, UMBRUCH, type Buch, type Kapitel } from './buch';
import { recapFor, whoFor, zweckFor } from './recap';
import { T } from './text';

/** Alle Fundstücke in der Reihenfolge der Mappe. */
export const FUNDE = ['01', '02', '03', '05', '06', '07', '13', '09', '10', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6'] as const;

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

/** Registerfarben aus der Palette des Hauses (docs/art.md). */
const FARBEN = { jetzt: '#e2b04a', rueck: '#c96f2a', wer: '#9cc7d8', notizen: '#8fbf9a', funde: '#6aadb0', gesagt: '#a58fb0' };
/** Wie fleckig das Papier ist, je Akt. */
const FLECKEN: Record<string, number> = { act1: 0, act2: 0.35, act3: 0.7, act4: 1 };

/** Stelle, an der eine untergeschobene Notiz landet: jede zwischen echten, nie ganz oben, wo das Neueste steht. */
export function unterschieben(notizen: string[], id: string): string[] {
  const falsche = notizen.filter((n) => /^F\d$/.test(n)).length, at = Math.max(0, notizen.length - 1 - falsche * 2);
  return [...notizen.slice(0, at), id, ...notizen.slice(at)];
}

export function createMappe(ctx: GameContext, fotoVon: (id: string) => string | undefined = () => undefined): Mappe {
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
  let buch: Buch | null = null;
  /** Gerade ist das Buch zu sehen, kein loses Blatt. */
  let imBuch = false;
  let wegT = 0;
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

  const absaetze = (text: string): string => esc(text).replace(/\\n/g, '\n').replace(/\. (?=\d\. )/g, '.\n');

  const ensure = (): HTMLDivElement | null => {
    if (!hasDom) return null;
    if (root) return root;
    root = document.createElement('div');
    root.id = 'story-mappe';
    buch = createBuch({
      deckel: { oben: 'Studio<br>Morgenrot', titel: esc(T('MAPPE_01')) },
      ton: (was) => ctx.services.tryGet('audio')?.play(was === 'auf' ? 'book_open' : 'page_turn'),
      ruhig: () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    root.addEventListener('click', (e) => {
      if (check) {
        const row = (e.target as HTMLElement).closest<HTMLElement>('[data-notiz]');
        if (row) { check.at = Number(row.dataset.notiz); strikeAt(); }
        return;
      }
      if (docDone) { finishDoc(); return; }
      if (imBuch && !buch!.klick(e) && !(e.target as HTMLElement).closest('.fuss')) hide();
    });
    root.addEventListener('wheel', (e) => {
      if (!imBuch || Math.abs(e.deltaY) < 8 || performance.now() - radAt < 260) return;
      radAt = performance.now();
      buch!.blaettern(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });
    document.body.appendChild(root);
    return root;
  };
  let radAt = 0;

  /** Tastennamen in den Hinweiszeilen: eigene Belegung und Gamepad. */
  const footer = (id: string): string => {
    const pad = ctx.input.device === 'pad';
    const text = T(id);
    if (id === 'MAPPE_09') return text.replace(/^E:/, `${pad ? 'A' : 'E'}:`);
    if (id === 'A3_MAP_F') return pad ? text.replace('W / S', '▲ / ▼').replace(/\bE:/, 'A:') : text;
    if (id === 'MAPPE_17') return pad ? text.replace(/^R:/, 'X:') : text; // X kommt in Menüs als Digit1 an
    if (id === 'MAPPE_07') return text.replace(/^M:/, `${ctx.input.label('folder')}:`);
    return pad ? text.replace(/ (oder Klick|or click)/, '').replace('A / D', '◀ / ▶').replace('W / S', '▲ / ▼').replace(/\bM:/, 'B:') : text.replace(/\bM:/, `${ctx.input.label('folder')}:`);
  };
  const isFolderKey = (code: string): boolean => ctx.input.getBinding('folder').includes(code);

  const show = (inhalt: string | HTMLElement[]): void => {
    const r = ensure();
    if (!r) return;
    clearTimeout(wegT);
    r.classList.remove('weg');
    r.classList.add('on');
    document.body.classList.add('mappe-offen');
    imBuch = typeof inhalt !== 'string';
    if (typeof inhalt === 'string') r.innerHTML = inhalt; else r.replaceChildren(...inhalt);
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
    imBuch = false;
    buch?.fertig();
    root?.classList.remove('on');
    document.body.classList.remove('mappe-offen');
    root?.classList.add('weg'); // sinkt noch kurz aus dem Bild, hält aber nichts mehr auf
    wegT = window.setTimeout(() => root?.classList.remove('weg'), 170);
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
    show(`<div class="blatt"><h2>${esc(T('A3_MAP_T'))}</h2><div class="inhalt pruefung">${c.ids.map((id, i) =>
      `<p data-notiz="${i}" class="${i === c.at ? 'wahl ' : ''}${c.struck.has(i) ? 'weg' : ''}">${esc(T(`NOTIZ_${id}`))}</p>`).join('')}</div><div class="fuss">${esc(footer('A3_MAP_F').replace('{n}', String(c.struck.size)))}</div></div>`);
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

  /** Notizen und Fundstücke in der Reihenfolge, in der sie dazukamen, das Neueste zuerst. */
  const neueste = (notes: string[], funde: string[]): string[] => {
    const da = new Set([...notes.map((n) => 'N' + n), ...funde.map((f) => 'F' + f)]);
    const folge = list('mappe_folge').filter((x) => da.has(x));
    // Ältere Spielstände kennen die gemeinsame Reihenfolge nicht: Was fehlt, gilt als älter. Fremdes wird hier nie angekündigt.
    const alt = [...da].filter((x) => !folge.includes(x) && !/^NF\d$/.test(x));
    return [...alt, ...folge].reverse();
  };

  const kapitel = (): Kapitel[] => {
    const phase = ctx.director.current;
    const notes = list('mappe_notes'), funde = list('mappe_funde').filter((f) => hasLine(`FUND_${f}_T`)).reverse();
    const leer = (id: string): string[] => [`<p class="offen">${esc(T(id))}</p>`];
    const stift = (html: string, neu: boolean): string => (neu ? `<mark>${html}</mark>` : html);
    const rede = (l: { who: string; text: string }): string => `<p class="rede"><b>${esc(l.who)}:</b> ${esc(l.text)}</p>`;
    const gesagt = [...said].reverse();
    const gefunden = `<h3>${esc(T('MAPPE_12', { n: funde.length, max: FUNDE.length }))}</h3>`;

    const eintraege = neueste(notes, funde).slice(0, 6).map((x) => {
      const id = x.slice(1), html = x[0] === 'N' ? esc(T(`NOTIZ_${id}`)) : `<b>${esc(T(`FUND_${id}_T`))}</b>`;
      return `<p class="notiz eintrag" data-zu="${x}">${stift(html, fresh.has(x))}</p>`;
    });
    const rueck = recapFor(phase);
    const zweck = zweckFor(phase);
    const jetzt: string[] = [
      ...(zweck ? [`<h3>${esc(T('MAPPE_23'))}</h3><p>${esc(T(zweck))}</p>`] : []),
      ...(now ? [`<p class="jetzt">${esc(T('MAPPE_16', { text: now.text }))}</p>`] : []),
      `<h3>${esc(T('MAPPE_21'))}</h3>`, ...(eintraege.length ? eintraege : leer('MAPPE_04')),
      UMBRUCH,
      ...(rueck.length ? [`<h3>${esc(T('MAPPE_13'))}</h3><p>${esc(T(rueck[rueck.length - 1]))}</p>`] : []),
      `${gefunden}<div class="felder">${FUNDE.map((f) => (funde.includes(f) ? `<span class="da${fresh.has('F' + f) ? ' neu' : ''}" data-zu="F${f}"></span>` : '<span></span>')).join('')}</div>`,
      `<h3>${esc(T('MAPPE_14'))}</h3>`, ...(gesagt.length ? gesagt.slice(0, 5).map(rede) : leer('MAPPE_19')),
    ];

    const wer = whoFor(phase).reverse().map((id) => {
      const [name, ...rest] = T(id).split(': ');
      return `<p class="wer"><b>${esc(name)}:</b> ${esc(rest.join(': '))}</p>`;
    });
    const fund = (f: string): string => {
      const foto = fotoVon(f), band = f[0] === 'M' ? `M416_${f[1]}` : null;
      const text = hasLine(`FUND_${f}_D`) ? T(`FUND_${f}_D`) : band ? (hasLine(band) ? T(band) : [`${band}A`, `${band}B`].filter(hasLine).map((id) => T(id)).join('\n')) : '';
      const beleg = text ? `<div class="beleg${band ? ' band' : ''}">${band ? '<i class="spulen"></i>' : ''}${foto ? `<div class="foto" data-bild="${foto}"></div>` : ''}${absaetze(text)}</div>` : '';
      return `<div class="fund" data-anker="F${f}"><h3>${stift(esc(T(`FUND_${f}_T`)), fresh.has('F' + f))}</h3>${beleg}<p class="merk">${esc(T(`FUND_${f}_N`))}</p></div>`;
    };
    const neu = (art: string): boolean => [...fresh].some((x) => x[0] === art);
    return [
      { id: 'jetzt', titel: esc(T('MAPPE_20')), farbe: FARBEN.jetzt, bloecke: jetzt, fest: true },
      { id: 'rueck', titel: esc(T('MAPPE_13')), farbe: FARBEN.rueck,
        bloecke: rueck.length ? rueck.map((id, i) => `<div class="absatz"><b>${i + 1}</b><span>${esc(T(id))}</span></div>`).reverse() : leer('MAPPE_18') },
      ...(wer.length ? [{ id: 'wer', titel: esc(T('MAPPE_15')), farbe: FARBEN.wer, bloecke: wer }] : []),
      { id: 'notizen', titel: esc(T('MAPPE_02')), farbe: FARBEN.notizen, neu: neu('N'),
        bloecke: notes.length ? [...notes].reverse().map((n) => `<p class="notiz" data-anker="N${n}">${stift(esc(T(`NOTIZ_${n}`)), fresh.has('N' + n))}</p>`) : leer('MAPPE_04') },
      { id: 'funde', titel: esc(T('MAPPE_03')), farbe: FARBEN.funde, neu: neu('F'),
        bloecke: funde.length ? [gefunden, ...funde.map((f) => `<p class="zeile" data-zu="F${f}">${stift(esc(T(`FUND_${f}_T`)), fresh.has('F' + f))}<i></i><span class="z"></span></p>`), UMBRUCH, ...funde.map(fund)] : [gefunden, ...leer('MAPPE_22')] },
      { id: 'gesagt', titel: esc(T('MAPPE_14')), farbe: FARBEN.gesagt, bloecke: gesagt.length ? gesagt.map(rede) : leer('MAPPE_19') },
    ];
  };

  /** Buch aufschlagen. */
  const render = (start: string): void => {
    if (!ensure() || !buch) return;
    root!.style.setProperty('--fleck', String(FLECKEN[ctx.director.act] ?? 0));
    const fuss = document.createElement('div');
    fuss.className = 'fuss';
    fuss.textContent = `${ctx.flags.get('hum_learned') ? `${footer('MAPPE_17')} · ` : ''}${footer('MAPPE_08')}`;
    show([buch.el, fuss]);
    buch.zeige(kapitel(), start);
    buch.auf();
  };

  const inGame = (): boolean => ['act1', 'act2', 'act3', 'act4'].includes(ctx.director.act);

  if (hasDom) {
    void schriften();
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
        else if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { e.preventDefault(); buch?.blaettern(['KeyA', 'ArrowLeft'].includes(e.code) ? -1 : 1); }
        else if (['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) { e.preventDefault(); buch?.kapitel(['KeyW', 'ArrowUp'].includes(e.code) ? -1 : 1); }
        else if ((e.code === 'KeyR' || e.code === 'Digit1') && ctx.flags.get('hum_learned')) { e.preventDefault(); playHum(ctx, 'full'); }
        return;
      }
      if (isFolderKey(e.code) && inGame() && !ctx.time.paused && !ctx.services.get('ui').isMenuOpen()) { e.preventDefault(); render('jetzt'); }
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
      render('rueck');
    });
  });

  const hint = (): void => { if (!hinted) { hinted = true; ctx.timers.after(9.5, () => notice(footer('MAPPE_07'))); } };

  return {
    note(id) {
      if (!hasLine(`NOTIZ_${id}`) || !add('mappe_notes', id)) return false;
      fresh.add('N' + id);
      add('mappe_folge', 'N' + id);
      notice(T('MAPPE_05', { text: T(`NOTIZ_${id}`) }));
      hint();
      return true;
    },
    fund(id) {
      if (!hasLine(`FUND_${id}_T`) || !add('mappe_funde', id)) return false;
      fresh.add('F' + id);
      add('mappe_folge', 'F' + id);
      notice(T('MAPPE_06', { n: list('mappe_funde').length, max: FUNDE.length, titel: T(`FUND_${id}_T`) }));
      ctx.flags.set('funde', list('mappe_funde').length);
      hint();
      return true;
    },
    forge(id) {
      const notes = list('mappe_notes');
      if (hasLine(`NOTIZ_${id}`) && !notes.includes(id)) ctx.flags.set('mappe_notes', unterschieben(notes, id).join(','));
    },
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
        show(`<div class="blatt"><h2>${esc(title)}</h2><div class="inhalt dok">${absaetze(text)}</div><div class="fuss">${esc(footer('MAPPE_09'))}</div></div>`);
        const foto = bild ? bildElement(bild, 720) : null;
        if (foto) { foto.className = 'foto'; root?.querySelector('.dok')?.prepend(foto); }
      });
    },
    get isOpen() { return open; },
    close: hide,
  };
}
