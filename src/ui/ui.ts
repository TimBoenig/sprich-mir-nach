import '@fontsource/vt323/400.css';
import '@fontsource/alfa-slab-one/400.css';
import '@fontsource/special-elite/400.css';
import './styles.css';
import { codeLabel } from '@core/input';
import { DIFFICULTIES, RECOMMENDED } from '@core/difficulty';
import type { Consent, DamageKind, FailReport, HudObjective, HudState, Settings, SlotView, Ui, UiCallbacks, Widgets } from './types';
import { btn, el } from './dom';
import { reportButton } from './device-tabs';
import { buildAbout } from './about';
import { percent, setLang, t, formatTime } from './i18n';
import { applyStreamRules, defaultSettings, loadSettings, saveSettings } from './settings';
import { cardToBlob, drawFailCard } from './failcard';
import { noticeSeconds, pageSeconds, paginate, readSeconds, pageChars } from './captions';

export * from './types';
export { t, setLang, formatTime } from './i18n';
export { loadSettings, saveSettings, sanitize, defaultSettings } from './settings';

export { el, btn } from './dom';

export function createUi(host: HTMLElement, cb: UiCallbacks, initial?: Settings): Ui {
  let settings = applyStreamRules(initial ?? loadSettings());
  setLang(settings.lang);

  const root = el('div', 'ui-root');
  host.append(root);
  const screens = { main: el('div', 'screen'), consent: el('div', 'screen'), settings: el('div', 'screen'), slots: el('div', 'screen'), grade: el('div', 'screen'), pause: el('div', 'screen'), fail: el('div', 'screen fail') };
  const hud = el('div', 'hud');
  root.append(screens.main, screens.consent, screens.settings, screens.slots, screens.grade, screens.pause, screens.fail, hud);

  let settingsReturn: 'main' | 'pause' = 'main';
  let settingsExternal = false;
  let menuOpen = false;
  let hasSave = false;
  let hudOn = false;
  let pausedOn = false;
  let failOn = false;
  let lastHud: HudState | null = null;
  let lastObjId = -1;
  let failAttempt = 1;
  let corruptStrength = 0;
  /** Bis dahin steht der verfälschte Tagesplan im Bild, und bis dahin der Pegel nach einem lauten Geräusch. */
  let corruptUntil = 0, loudUntil = 0;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (fn: () => void, ms: number) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };

  function show(name: keyof typeof screens | null): void {
    menuOpen = name !== null;
    root.classList.toggle('menu-open', menuOpen);
    document.body.classList.toggle('menu-open', menuOpen);
    (Object.keys(screens) as (keyof typeof screens)[]).forEach((k) => screens[k].classList.toggle('on', k === name));
    root.classList.toggle('menu-sub', menuOpen && name !== 'main');
    holdCaption();
    if (name) { select(screens[name].querySelector<HTMLElement>('.tab.cur, [data-first]') ?? focusables(screens[name])[0], true, true); screens[name].querySelectorAll('.panel').forEach((n) => { n.scrollTop = 0; }); } else (document.activeElement as HTMLElement | null)?.blur?.();
  }
  const hints = (body: ParentNode): string => cb.input?.device() === 'pad' ? t('osd.hintsPad', { ok: codeLabel('Pad0'), back: codeLabel('Pad1'), tabs: `${codeLabel('Pad4')}/${codeLabel('Pad5')}` })
    : [t('osd.hints'), body.querySelector('.tab') ? t('osd.hintsTabs') : '', body.querySelector('[data-back]') ? t('osd.hintsBack') : ''].filter(Boolean).join('   ');
  /** Rahmen jeder Menüseite: Anzeige eines Videorekorders (Status oben, Tastenhinweise unten) um Liste oder Tafel. */
  function frame(kind: 'list' | 'panel', status: string, body: HTMLElement, corner = ''): HTMLElement {
    const f = el('div', `osd-frame lay-${kind}`);
    if (status) f.append(el('div', 'osd-c osd-tl', status));
    if (corner) f.append(el('div', 'osd-c osd-tr', corner));
    f.append(body, el('div', 'osd-c osd-bl', hints(body)));
    // Vor allem für Mac-Tastaturen, wo F11 dem System gehört.
    if (kind === 'list' && cb.onFullscreen) f.append(btn(t('set.window.full'), 'osd-c osd-full', () => cb.onFullscreen!()));
    return f;
  }
  /** „Zurück“: am Gamepad auch mit B. */
  function back(run: () => void): HTMLButtonElement { const b = btn(t('menu.back'), 'ghost', run); b.dataset.back = '1'; return b; }
  // ---------- Auswahl mit Tastatur und Maus: genau ein markierter Eintrag ----------
  const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select:not(:disabled)';
  function focusables(scope: ParentNode): HTMLElement[] { return [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)]; }
  function activeScreen(): HTMLElement | null { return root.querySelector<HTMLElement>('.screen.on'); }
  function select(target: HTMLElement | undefined, focus = true, still = false): void {
    root.querySelectorAll('.sel').forEach((n) => n.classList.remove('sel'));
    if (!target) return;
    (target.closest<HTMLElement>('.row, .check') ?? target).classList.add('sel');
    if (focus && document.activeElement !== target) target.focus({ preventScroll: still });
  }
  // ---------- Geräusche: Klick auf Knöpfe, Tick beim Wandern und Verstellen ----------
  root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest?.<HTMLElement>('.screen.on button:not(:disabled)'); if (b) cb.sound?.(b.dataset.back ? 'back' : 'ok'); }, true);
  root.addEventListener('input', () => cb.sound?.('change'));
  root.addEventListener('change', (e) => { if ((e.target as HTMLElement).matches?.('input[type=checkbox], select')) cb.sound?.('ok'); });
  root.addEventListener('focusin', (e) => { const n = e.target as HTMLElement; if (n.matches?.(FOCUSABLE)) select(n, false); });
  // Nur echte Mausbewegung wählt aus: Wechselt die Seite unter einem ruhenden Zeiger, bleibt die Auswahl von Tastatur und Gamepad stehen.
  let mouseAt = '';
  root.addEventListener('mousemove', (e) => {
    const at = `${e.clientX},${e.clientY}`, moved = mouseAt !== '' && at !== mouseAt;
    mouseAt = at;
    const n = moved ? (e.target as HTMLElement).closest?.<HTMLElement>('button:not(:disabled)') : null;
    if (n && !n.classList.contains('sel') && activeScreen()?.contains(n)) { select(n, true, true); cb.sound?.('move'); }
  });
  function moveSelection(dir: 1 | -1): void {
    const scr = activeScreen();
    if (!scr) return;
    const list = focusables(scr);
    if (!list.length) return;
    cb.sound?.('move');
    const at = document.activeElement as HTMLElement;
    // Reiter und Seite sind zwei Spalten: hoch/runter bleibt in der Spalte, der Reiter wechselt dabei gleich mit.
    const tabs = list.filter((n) => n.classList.contains('tab'));
    if (tabs.includes(at)) { tabs[(tabs.indexOf(at) + dir + tabs.length) % tabs.length].click(); return; }
    if (tabs.length) list.splice(0, list.length, ...list.filter((n) => !tabs.includes(n)));
    const i = list.indexOf(at);
    select(list[i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length]);
  }
  /** Links/rechts: vom Reiter in die Seite und zurück. Regler und Listen behalten ihre Pfeiltasten. */
  function crossColumns(dir: 1 | -1): boolean {
    const scr = activeScreen(), at = document.activeElement as HTMLElement | null;
    const cur = scr?.querySelector<HTMLElement>('.tab.cur');
    if (!scr || !cur || !at) return false;
    if (at.classList.contains('tab')) { if (dir > 0) select(focusables(scr).find((n) => !n.classList.contains('tab'))); return dir > 0; }
    if (dir > 0 || at.matches('input[type=range], input[type=text], select')) return false;
    select(cur);
    return true;
  }
  function commit(patch: Partial<Settings>): void {
    settings = applyStreamRules({ ...settings, ...patch });
    setLang(settings.lang);
    saveSettings(settings);
    applyGlobal();
    cb.onSettingsChange(settings);
  }
  function applyGlobal(): void {
    root.style.setProperty('--scale', String(settings.uiScale * (settings.streamSafe ? 1.1 : 1)));
    root.classList.toggle('stream', settings.streamSafe);
    root.classList.toggle('reduce-flashes', settings.reduceFlashes);
    root.classList.toggle('subtitles', settings.subtitles);
    root.classList.toggle('no-crosshair', !settings.crosshair);
    document.body.classList.toggle('plain-font', settings.plainFont);
    root.style.setProperty('--sub-scale', String(settings.subtitleScale));
    root.style.setProperty('--sub-bg', String(settings.streamSafe ? 1 : settings.subtitleBackdrop));
    overlay.classList.toggle('on', settings.showStreamOverlay && hudOn);
  }

  // ---------- Hauptmenü ----------
  function renderMain(): void {
    const p = el('div', 'menu-col');
    const info = cb.menuInfo?.() ?? {};
    const logo = el('h1', 'logo', t('title'));
    logo.dataset.text = t('title');
    p.append(el('div', 'brand', t('brand.presents')), logo, ...(cb.demo ? [el('div', 'demo-badge', t('demo.badge'))] : []), el('p', 'tag', t('tagline')));
    const list = el('div', 'menu-list');
    const start = () => (settings.consent.given || cb.skipConsentGate ? (renderGrade((d) => cb.onStart(d), () => ui.showMainMenu()), show('grade')) : (renderConsent(), show('consent')));
    // Liegt schon ein Spielstand im Rekorder, erst fragen, welche Kassette bespielt wird.
    const begin = () => (hasSave && cb.slots ? (renderSlots(), show('slots')) : start());
    if (cb.onContinue && hasSave) list.append(withInfo(btn(t('menu.continue'), '', () => cb.onContinue!()), info.continue));
    list.append(btn(t('menu.start'), '', begin));
    if (cb.slots) { const all = cb.slots.list(); if (all.some((x) => x.used)) list.append(withInfo(btn(t('menu.slots'), '', () => { renderSlots(); show('slots'); }), `${all.filter((x) => x.used).length}/${all.length}`)); }
    if (cb.buildChoices && info.choices) list.append(withInfo(btn(t('menu.choices'), '', () => ui.showCustom(cb.buildChoices!(() => ui.showMainMenu(), () => cb.onContinue?.()))), info.choices));
    if (cb.buildAchievements) list.append(withInfo(btn(t('menu.achievements'), '', () => openAchievements('main')), info.achievements));
    list.append(btn(t('menu.settings'), '', () => { settingsReturn = 'main'; ui.showSettings(); }));
    list.append(btn(t('menu.about'), '', () => ui.showCustom(buildAbout(back(() => ui.showMainMenu())))));
    if (cb.onExit) list.append(btn(t('menu.exit'), '', () => cb.onExit!()));
    p.append(list);
    if (cb.playable?.() === false) p.append(el('p', 'hint warn', t('menu.noKeyboard')));
    const f = frame('list', '▶ PLAY', p);
    // Oben rechts die jeweils andere Sprache, in dieser Sprache geschrieben: Wer die falsche vor sich hat, findet sie sofort.
    const other = settings.lang === 'de' ? 'en' : 'de';
    f.append(btn(other === 'en' ? 'English' : 'Deutsch', 'lang', () => { commit({ lang: other }); renderAll(); show('main'); }));
    screens.main.replaceChildren(f);
  }

  /** Kleine Zusatzangabe rechts im Menüeintrag (per CSS, der Knopftext bleibt unverändert). */
  function withInfo(b: HTMLButtonElement, info?: string): HTMLButtonElement { if (info) b.dataset.info = info; return b; }

  // ---------- Schwierigkeit: vor jedem neuen Spiel, der empfohlene Grad ist vorgewählt ----------
  function renderGrade(pick: (d: Settings['difficulty']) => void, cancel: () => void): void {
    const p = el('div', 'panel wide grades');
    p.append(el('h2', '', t('set.difficulty')));
    for (const d of DIFFICULTIES) {
      const b = btn(t(`grade.${d}`), 'grade', () => pick(d));
      if (d === RECOMMENDED) { b.dataset.first = '1'; b.append(el('span', 'grade-tag', t('grade.recommended'))); }
      b.append(el('span', 'grade-text', t(`grade.${d}.hint`)));
      p.append(b);
    }
    p.append(el('p', 'hint', t('grade.later')), back(cancel));
    screens.grade.replaceChildren(frame('panel', '● REC', p));
  }

  // ---------- Spielstände: drei Kassetten ----------
  function slotLine(x: SlotView): string { return x.used ? `${x.where} · ${percent(x.percent / 100)} · ${t(`grade.${x.difficulty}`)} · SP ${x.time} · ${x.date}` : t('slot.empty'); }
  /** Knopf, der erst beim zweiten Druck wirkt (Überspielen, Löschen). */
  function sure(label: string, ask: string, cls: string, run: () => void): HTMLButtonElement {
    let armed = false;
    const b = btn(label, cls, () => { if (armed) run(); else { armed = true; b.textContent = ask; b.classList.add('danger'); } });
    b.addEventListener('blur', () => { armed = false; b.textContent = label; if (!cls.includes('danger')) b.classList.remove('danger'); });
    return b;
  }
  function renderSlots(): void {
    const fresh = (slot: number) => { renderGrade((d) => cb.slots!.play(slot, 'new', d), () => { renderSlots(); show('slots'); }); show('grade'); };
    const p = el('div', 'panel wide slots');
    p.append(el('h2', '', t('menu.slots')));
    for (const x of cb.slots!.list()) {
      const row = el('div', `slot${x.active ? ' active' : ''}`, el('div', 'slot-name', t('slot.name', { n: x.slot })), el('div', 'slot-info', slotLine(x)));
      const keys = el('div', 'btnrow');
      if (x.used) {
        keys.append(btn(t('slot.continue'), '', () => cb.slots!.play(x.slot, 'continue')));
        keys.append(sure(t('slot.new'), t('slot.new.sure'), 'ghost', () => fresh(x.slot)));
        keys.append(sure(t('slot.delete'), t('slot.delete.sure'), 'ghost', () => { cb.slots!.remove(x.slot); if (x.active) hasSave = false; renderSlots(); show('slots'); }));
      } else keys.append(btn(t('slot.start'), '', () => fresh(x.slot)));
      row.append(keys);
      p.append(row);
    }
    p.append(back(() => ui.showMainMenu()));
    screens.slots.replaceChildren(frame('panel', '⏏ EJECT', p));
  }

  // ---------- Einwilligung ----------
  function renderConsent(): void {
    const p = el('div', 'panel wide consent');
    p.append(el('h2', '', t('consent.title')), el('p', '', t('consent.lead')));
    p.append(el('div', 'safe', t('consent.local')));
    p.append(el('p', '', t('consent.rec')), el('p', 'content-note', t('consent.content')));
    p.append(el('ul', 'facts', ...[t('consent.cam'), t('consent.mic')].map((s) => el('li', '', s))));
    if (settings.streamSafe) p.append(el('p', 'hint', t('consent.stream')));
    p.append(btn(t('consent.allow'), '', () => {
      const c: Consent = { given: true, camera: true, mic: true, at: Date.now() };
      commit({ consent: c, useCamera: true });
      cb.onConsent(c);
      cb.onStart();
    }));
    p.append(btn(t('consent.micOnly'), 'ghost', () => {
      const c: Consent = { given: true, camera: false, mic: true, at: Date.now() };
      commit({ consent: c, useCamera: false });
      cb.onConsent(c);
      cb.onStart();
    }));
    p.append(el('p', 'hint', t('consent.micOnlyHint')));
    p.append(back(() => (cb.onConsentBack ? cb.onConsentBack() : ui.showMainMenu())));
    screens.consent.replaceChildren(frame('panel', '● REC ?', p));
  }

  // ---------- Einstellungen ----------
  function slider(label: string, value: number, min: number, max: number, step: number, on: (v: number) => void, hint?: string, show = (v: number) => percent((v - min) / (max - min))): Node[] {
    const input = el('input');
    input.type = 'range'; input.min = String(min); input.max = String(max); input.step = String(step); input.value = String(value);
    input.setAttribute('aria-label', label);
    const val = el('span', 'val', show(value));
    const fill = () => input.style.setProperty('--fill', `${((Number(input.value) - min) / (max - min)) * 100}%`);
    fill();
    input.addEventListener('input', () => { val.textContent = show(Number(input.value)); fill(); on(Number(input.value)); });
    const out: Node[] = [el('div', 'row', el('label', '', label), input, val)];
    if (hint) out.push(el('p', 'hint', hint));
    return out;
  }
  function check(label: string, value: boolean, on: (v: boolean) => void, hint?: string): Node[] {
    const input = el('input');
    input.type = 'checkbox'; input.checked = value;
    input.setAttribute('aria-label', label);
    input.addEventListener('change', () => on(input.checked));
    const out: Node[] = [el('div', 'row', el('label', '', label), input)];
    if (hint) out.push(el('p', 'hint', hint));
    return out;
  }
  function select$(label: string, value: string, opts: [string, string][], on: (v: string) => void): Node {
    const s = el('select');
    s.setAttribute('aria-label', label);
    for (const [v, text] of opts) { const o = el('option', '', text); o.value = v; o.selected = v === value; s.append(o); }
    s.addEventListener('change', () => on(s.value));
    // Kein Aufklappfenster des Betriebssystems über dem Spiel: Klick, Enter und Pfeile blättern durch die Werte.
    const turn = (by: number) => {
      if (s.options.length < 2) return;
      s.selectedIndex = (s.selectedIndex + by + s.options.length) % s.options.length;
      s.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const box = el('span', 'step', el('i', '', '◀'), s, el('i', '', '▶'));
    s.addEventListener('mousedown', (e) => e.preventDefault());
    s.addEventListener('keydown', (e) => {
      const by = e.code === 'ArrowLeft' ? -1 : ['ArrowRight', 'Enter', 'Space', 'NumpadEnter'].includes(e.code) ? 1 : 0;
      if (by) { e.preventDefault(); e.stopPropagation(); turn(by); }
    });
    box.addEventListener('click', (e) => { select(s); const r = box.getBoundingClientRect(); turn(e.clientX && e.clientX < r.left + r.width / 3 ? -1 : 1); });
    return el('div', 'row', el('label', '', label), box);
  }
  /** Probezeile direkt unter der Schriftgröße: zeigt Größe und Hintergrund sofort. */
  function captionPreview(): HTMLElement {
    const box = el('div', 'caption on spk spk-juna preview', el('div', 'cap-head', el('span', 'cap-name', 'Juna')), el('div', 'cap-text', t('set.subPreview')));
    return el('div', 'cap-stage', box);
  }
  const extra = cb.extraTabs ?? [];
  const TABS: string[] = ['general', ...extra.map((x) => x.id), 'sound', 'subs', 'sensors', 'comfort', 'stream'];
  /** Was „Zurücksetzen“ auf den eigenen Reitern betrifft. Sprache und Schwierigkeit bleiben. */
  const RESET: Record<string, (keyof Settings)[]> = {
    general: ['uiScale', 'plainFont', 'crosshair', 'hudPinned'],
    sound: ['masterVolume', 'voiceVolume', 'musicVolume', 'sfxVolume', 'voiceover'],
    subs: ['dialogSubtitles', 'subtitles', 'subtitleScale', 'subtitlePace', 'subtitleBackdrop'],
    comfort: ['dreadScale', 'reduceFlashes'],
  };
  let tab = 'general';
  const widgets: Widgets = { slider, check, select: select$, redraw: (keep, note) => { renderSettings(keep); if (note) flash(note, 'dmg'); } };
  function renderSettings(keep?: string): void {
    const old = screens.settings.querySelector<HTMLElement>('.tabbody');
    const scroll = old?.dataset.tab === tab ? old.scrollTop : 0;
    const p = el('div', 'panel wide settings');
    p.append(el('h2', '', t('set.title')));
    const tabs = el('div', 'tabs');
    tabs.setAttribute('role', 'tablist');
    for (const id of TABS) {
      const ex = extra.find((x) => x.id === id);
      const b = btn(ex ? ex.label() : t(`set.tab.${id}`), `tab${id === tab ? ' cur' : ''}`, () => {
        // Noch einmal auf den offenen Reiter: hinein in die Seite.
        if (id === tab) { crossColumns(1); return; }
        extra.find((x) => x.id === tab)?.leave?.(); tab = id; renderSettings(`tab:${id}`); });
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === tab)); b.dataset.keep = `tab:${id}`;
      tabs.append(b);
    }
    const body = el('div', 'tabbody');
    body.dataset.tab = tab;
    const again = (label: string) => renderSettings(label);
    const own = extra.find((x) => x.id === tab);
    const hint = el('p', 'hint', t(`set.graphics.${settings.graphics}.hint`));
    const graphicsRow = () => [select$(t('set.graphics'), settings.graphics, (['auto', 'ultra', 'high', 'medium', 'low'] as const).map((q) => [q, t(`set.graphics.${q}`)]), (v) => { commit({ graphics: v as Settings['graphics'] }); hint.textContent = t(`set.graphics.${v}.hint`); }), hint];
    if (own) body.append(...own.build(widgets), ...(own.id === 'display' ? graphicsRow() : []));
    else if (tab === 'general') {
      const grade = el('p', 'hint', t(`grade.${settings.difficulty}.hint`));
      body.append(select$(t('set.difficulty'), settings.difficulty, DIFFICULTIES.map((d) => [d, `${t(`grade.${d}`)}${d === RECOMMENDED ? ` (${t('grade.recommended')})` : ''}`]), (v) => { commit({ difficulty: v as Settings['difficulty'] }); grade.textContent = t(`grade.${v}.hint`); }), grade);
      body.append(select$(t('set.language'), settings.lang, [['de', 'Deutsch'], ['en', 'English']], (v) => { commit({ lang: v as Settings['lang'] }); renderAll(); show('settings'); }));
      body.append(...slider(t('set.uiScale'), settings.uiScale, 0.8, 1.4, 0.05, (v) => commit({ uiScale: v }), undefined, percent));
      body.append(...check(t('set.plainFont'), settings.plainFont, (v) => commit({ plainFont: v }), t('set.plainFont.hint')));
      body.append(...check(t('set.crosshair'), settings.crosshair, (v) => commit({ crosshair: v })));
      body.append(...check(t('set.hudPinned'), settings.hudPinned, (v) => commit({ hudPinned: v }), t('set.hudPinned.hint', { key: cb.input?.label('hint') ?? 'Q' })));
      if (!extra.some((x) => x.id === 'display')) body.append(...graphicsRow());
    } else if (tab === 'sound') {
      body.append(...slider(t('set.volume'), settings.masterVolume, 0, 1, 0.05, (v) => commit({ masterVolume: v })));
      body.append(...slider(t('set.voiceVol'), settings.voiceVolume, 0, 1, 0.05, (v) => commit({ voiceVolume: v })));
      body.append(...slider(t('set.musicVol'), settings.musicVolume, 0, 1, 0.05, (v) => commit({ musicVolume: v })));
      body.append(...slider(t('set.sfxVol'), settings.sfxVolume, 0, 1, 0.05, (v) => commit({ sfxVolume: v })));
      body.append(...check(t('set.voiceover'), settings.voiceover, (v) => commit({ voiceover: v }), t('set.voiceover.hint')));
    } else if (tab === 'subs') {
      const any = settings.dialogSubtitles || settings.subtitles;
      body.append(...check(t('set.subsOn'), any, (v) => { commit({ dialogSubtitles: v, subtitles: v }); again(t('set.subsOn')); }, t('set.subsOn.hint')));
      if (any) {
        body.append(...check(t('set.dialogSubs'), settings.dialogSubtitles, (v) => { commit({ dialogSubtitles: v }); again(t('set.dialogSubs')); }));
        body.append(...check(t('set.subtitles'), settings.subtitles, (v) => { commit({ subtitles: v }); again(t('set.subtitles')); }));
      }
      body.append(...slider(t('set.subSize'), settings.subtitleScale, 0.5, 2, 0.1, (v) => commit({ subtitleScale: v }), undefined, percent));
      body.append(captionPreview());
      body.append(select$(t('set.subPace'), String(settings.subtitlePace), [['1', t('set.subPace.1')], ['1.35', t('set.subPace.2')], ['1.8', t('set.subPace.3')]], (v) => commit({ subtitlePace: Number(v) })), el('p', 'hint', t('set.subPace.hint')));
      body.append(...slider(t('set.subBg'), settings.subtitleBackdrop, 0.4, 1, 0.05, (v) => commit({ subtitleBackdrop: v }), undefined, percent));
    } else if (tab === 'sensors') {
      body.append(...check(t('set.useCamera'), settings.useCamera, (v) => { commit({ useCamera: v }); again(t('set.useCamera')); }, t(settings.useCamera ? 'set.useCamera.hint' : 'set.useCamera.off', { key: cb.input?.label('help') ?? 'F1' })));
      if (cb.sensorRows) body.append(...cb.sensorRows(widgets));
      body.append(...slider(t('set.micSens'), settings.micSensitivity, 0, 1, 0.05, (v) => commit({ micSensitivity: v })));
      if (settings.consent.given) {
        body.append(btn(t('set.revoke'), 'danger', () => {
          commit({ consent: { given: false, camera: false, mic: false, at: null } });
          cb.onConsent({ given: false, camera: false, mic: false, at: null });
          again('tab:sensors');
        }));
      }
    } else if (tab === 'comfort') {
      body.append(...slider(t('set.dread'), settings.dreadScale, 0, 1, 0.05, (v) => commit({ dreadScale: v }), t('set.dread.hint')));
      body.append(...check(t('set.flashes'), settings.reduceFlashes, (v) => commit({ reduceFlashes: v }), t('set.flashes.hint')));
      if (cb.comfortRows) body.append(...cb.comfortRows(widgets));
    } else {
      body.append(...check(t('set.stream'), settings.streamSafe, (v) => { commit({ streamSafe: v, dmcaSafeAudio: v ? true : settings.dmcaSafeAudio }); again(t('set.stream')); }, t('set.stream.hint')));
      body.append(...check(t('set.dmca'), settings.dmcaSafeAudio, (v) => commit({ dmcaSafeAudio: v })));
      body.append(...check(t('set.overlay'), settings.showStreamOverlay, (v) => commit({ showStreamOverlay: v })));
    }
    if (own?.reset || RESET[tab]) body.append(sure(t('set.reset'), t('set.reset.sure'), 'ghost reset', () => {
      own?.reset?.();
      const d = cb.defaults?.() ?? defaultSettings();
      if (RESET[tab]) commit(Object.fromEntries(RESET[tab].map((k) => [k, d[k]])));
      if (tab === 'comfort') cb.resetComfort?.();
      renderSettings(`tab:${tab}`);
    }));
    p.append(tabs, body);
    p.append(back(() => (settingsExternal && cb.onSettingsBack ? cb.onSettingsBack() : settingsReturn === 'pause' ? ui.showPause() : ui.showMainMenu())));
    screens.settings.replaceChildren(frame('panel', '■ MENU', p));
    body.scrollTop = scroll;
    if (keep && screens.settings.classList.contains('on')) {
      const again$ = focusables(screens.settings).find((n) => n.dataset.keep === keep || n.getAttribute('aria-label') === keep);
      select(again$);
    }
  }

  // ---------- Erfolge ----------
  function openAchievements(from: 'main' | 'pause'): void {
    const node = cb.buildAchievements!(() => (from === 'pause' ? ui.showPause() : ui.showMainMenu()));
    ui.showCustom(node);
  }

  // ---------- Pause ----------
  function renderPause(): void {
    const p = el('div', 'menu-col');
    const info = cb.menuInfo?.() ?? {};
    p.append(el('h2', 'pause-title', t('pause.title')), el('p', 'tag', t('pause.sub')));
    const list = el('div', 'menu-list');
    list.append(btn(t('menu.resume'), '', () => cb.onResume()));
    if (cb.buildAchievements) list.append(withInfo(btn(t('menu.achievements'), '', () => openAchievements('pause')), info.achievements));
    list.append(btn(t('menu.settings'), '', () => { settingsReturn = 'pause'; ui.showSettings(); }));
    if (cb.onPauseRestart && cb.canRestart?.() !== false) list.append(sure(t('menu.restart'), t('menu.restart.sure'), '', () => cb.onPauseRestart!()));
    list.append(btn(t('menu.quit'), '', () => cb.onQuitToMenu()));
    p.append(list);
    if (cb.copyReport) p.append(reportButton(cb.copyReport, 'leise'));
    p.append(el('p', 'hint saved', t('pause.saved')));
    // Was die Prozentzahl bedeutet, stand im Spiel nur einmal kurz da.
    if ((lastHud?.act ?? 0) >= 2) p.append(el('p', 'tag percent', `${t('hud.complete')}: ${percent(lastHud!.completeness / 100)} ${t('hud.completeSuffix')}. ${t('hud.completeTold')}`));
    const f = frame('list', '❚❚ PAUSE', p, info.pause);
    const side = pauseSide();
    if (side) p.after(side);
    screens.pause.replaceChildren(f);
  }

  /** Rechts in der Pause: was gerade zu tun ist und welche Taste was macht. */
  function pauseSide(): HTMLElement | null {
    const o = lastHud?.objective;
    const keys = cb.controls?.() ?? [];
    if (!keys.length && !o) return null;
    const side = el('div', o?.rule || o?.why ? 'pause-side full' : 'pause-side');
    if (o && !o.quiet) side.append(el('div', 'obj-tag', t('hud.now')), el('div', 'side-goal', o.text), ...(o.why ? [el('p', 'hint', o.why)] : []), ...(o.rule ? [ruleCard(o.rule)] : []), ...(o.hint ?? (o.rule ? undefined : o.detail) ? [el('p', 'hint', o.hint ?? o.detail!)] : []));
    // Im Spiel steht das nicht mehr dauernd da: Hier lässt sich nachsehen, ob Kamera und Mikrofon laufen.
    if (lastHud) side.append(el('p', 'hint sensors', `${t('hud.cam')}: ${t(`hud.sensor.${lastHud.sensors.cam}`)} · ${t('hud.mic')}: ${t(`hud.sensor.${lastHud.sensors.mic}`)}`));
    if (keys.length) side.append(el('div', 'side-head', t('set.tab.controls')), el('div', 'side-keys', ...keys.flatMap((k) => [el('span', 'side-key', ...k.keys.map((x) => el('kbd', '', x))), el('span', '', k.text)])));
    return side;
  }

  // ---------- HUD ----------
  const tasksBox = el('div', 'tasks');
  /** Ziel, Sensor-Anzeige und Tagesplan stehen in einer Spalte: nur eine Stelle zum Hinsehen. */
  const nowBox = el('div', 'now');
  const planBox = el('div', 'plan');
  const coachSlot = el('div', 'coach-slot');
  const loudBox = el('div', 'loud');
  const cellsBox = el('div', 'complete');
  const promptBox = el('div', 'prompt');
  const timerBox = el('div', 'timer');
  const lockBox = el('div', 'lockdown');
  const toast = el('div', 'toast');
  const caption = el('div', 'caption');
  const capName = el('span', 'cap-name');
  const capRole = el('span', 'cap-role');
  const capSrc = el('span', 'cap-src');
  const capWave = el('span', 'cap-wave', el('i'), el('i'), el('i'), el('i'));
  const capHead = el('div', 'cap-head', capWave, capName, capRole, capSrc);
  const capText = el('div', 'cap-text');
  caption.append(capHead, capText);
  const overlay = el('div', 'overlay');
  const ipt = el('div', 'ipt');
  const aim = el('div', 'crosshair');
  const ringEl = el('div', 'hold-ring');
  const saved = el('div', 'saved', el('i'), el('i'));
  let promptNow = '';
  const fader = el('div', 'fader');
  let capTimer: ReturnType<typeof setTimeout> | undefined;
  // Der Untertitel hält mit an, wenn das Spiel anhält (Pause, Mappe): Die Zeile steht danach noch da.
  let capNext: (() => void) | null = null;
  let capLeft = 0, capSince = 0, capHeld = false, gamePaused = false;
  function capAfter(ms: number, fn: () => void): void {
    if (capTimer) clearTimeout(capTimer);
    capTimer = undefined;
    capNext = fn; capLeft = ms; capSince = performance.now();
    if (!capHeld) capTimer = setTimeout(() => { capTimer = undefined; capNext = null; fn(); }, ms);
  }
  function capStop(): void { if (capTimer) clearTimeout(capTimer); capTimer = undefined; capNext = null; }
  function holdCaption(): void {
    const hold = hudOn && gamePaused;
    if (hold === capHeld) return;
    capHeld = hold;
    if (!capNext) return;
    if (hold) { if (capTimer) clearTimeout(capTimer); capTimer = undefined; capLeft = Math.max(400, capLeft - (performance.now() - capSince)); } else capAfter(capLeft, capNext);
  }
  /** Wer zuletzt sprach: Rolle und Quelle stehen nur beim Wechsel da, sonst liest man bei jedem Satz dasselbe. */
  let lastWho = '', lastWhoAt = -Infinity;
  nowBox.append(planBox, tasksBox, coachSlot);
  hud.append(nowBox, loudBox, cellsBox, promptBox, timerBox, lockBox);
  root.append(caption, toast, aim, ringEl, saved, ipt, overlay, fader);

  function meter(v: number, hot: boolean): HTMLElement {
    const i = el('i', hot ? 'hot' : '');
    i.style.width = `${Math.round(Math.min(1, Math.max(0, v)) * 100)}%`;
    return el('div', 'meter', i);
  }
  const ruleCard = (r: { yes: string; no: string; short?: boolean }, all = true): HTMLElement => el('div', 'obj-rule', el('div', 'yes', r.yes), ...(all || !r.short ? [el('div', 'no', r.no)] : []));
  function renderHud(s: HudState): void {
    const decay = Math.min(1, Math.max(0, s.decay));
    root.style.setProperty('--decay', String(decay));
    const now = performance.now();
    root.classList.toggle('hush', !!s.hush);
    // Was ausblendet, behält seinen Text: Erst wenn es wieder kommt, wird neu geschrieben.
    const planOn = s.tasks.length > 0 && (!!s.planOn || now < corruptUntil);
    planBox.classList.toggle('on', planOn);
    if (planOn) {
      let corrupted = corruptStrength;
      planBox.replaceChildren(el('h3', '', t('hud.tasks')), ...s.tasks.map((task) => {
        let state = task.state, key = task.textKey;
        if (state === 'open' && corrupted > 0) { state = 'corrupted'; key = corrupted > 0.6 ? 'task.corrupt2' : 'task.corrupt1'; corrupted = 0; }
        return el('div', `task ${state}`, t(key));
      }));
    }
    const o = s.objective, objOn = !!o && o.on !== false;
    tasksBox.classList.toggle('on', objOn);
    if (o && objOn) {
      const has = (x: NonNullable<HudObjective['extras']>[number], old: boolean): boolean => (o.extras ? o.extras.includes(x) : old);
      const box = el('div', 'obj');
      if (!o.quiet || o.asked) box.append(el('div', 'obj-text', o.text, ...(o.count ? [' ', el('span', 'obj-count', `(${o.count})`)] : [])));
      if (o.key) box.append(el('div', 'obj-key', el('kbd', '', o.key)));
      if (o.sign && has('sign', true)) box.append(el('div', 'obj-sign', o.sign));
      if (o.why && has('why', !!o.whyOn)) box.append(el('div', 'obj-why', o.why));
      if (o.rule && has('rule', !!o.ruleOn)) box.append(ruleCard(o.rule, !!o.asked));
      if (o.detail && has('detail', true)) box.append(el('div', 'obj-detail', o.detail));
      if (o.hint && has('hint', true)) box.append(el('div', 'obj-hint', o.hint));
      tasksBox.replaceChildren(box);
      tasksBox.classList.toggle('quiet', !!o.quiet);
      if (!o.quiet && o.id !== lastObjId) {
        lastObjId = o.id;
        tasksBox.classList.remove('fresh'); void tasksBox.offsetWidth; tasksBox.classList.add('fresh');
      }
    }
    // Nachts verrät ein kurzer Ausschlag, dass man gerade zu laut war. Sonst zeigt das Spiel den Pegel nur bei Mikro-Aufgaben.
    if (s.act >= 2 && !s.coached && s.sensors.mic !== 'lost' && s.sensors.micLevel > 0.7) loudUntil = now + 1500;
    const loud = now < loudUntil;
    loudBox.classList.toggle('on', loud);
    if (loud) loudBox.replaceChildren(el('span', '', t('hud.mic')), meter(s.sensors.micLevel, s.sensors.micLevel > 0.7));
    const pct = Math.round(Math.min(100, Math.max(0, s.completeness)));
    // Am Anfang sagt „0 %“ niemandem etwas: Die Zahl kommt erst, wenn sie zählt.
    const pctOn = s.percentOn !== false && !(pct === 0 && s.act === 1);
    cellsBox.classList.toggle('on', pctOn);
    if (pctOn) {
      const bar = el('i'); bar.style.width = `${pct}%`;
      cellsBox.classList.toggle('high', pct >= 70);
      const ch = s.change;
      const reason = ch ? [el('div', `change ${ch.n > 0 ? 'up' : 'down'}`, ch.n ? el('b', '', `${ch.n > 0 ? '+' : '−'}${percent(Math.abs(ch.n) / 100)}`) : '', el('span', '', ch.text))] : [];
      cellsBox.replaceChildren(...reason, el('div', 'sum', `${t('hud.complete')}: ${percent(pct / 100)}`), el('div', 'meter', bar));
    }
    promptBox.textContent = s.promptKey ? t(s.promptKey) : '';
    if (s.timer) {
      const i = el('i'); i.style.width = `${Math.round((s.timer.remainingMs / Math.max(1, s.timer.totalMs)) * 100)}%`;
      timerBox.replaceChildren(el('div', '', `${t(s.timer.labelKey)} ${formatTime(s.timer.remainingMs)}`), el('div', 'meter', i));
    } else timerBox.replaceChildren();
    lockBox.classList.toggle('on', !!s.warningKey);
    lockBox.textContent = s.warningKey ? t(s.warningKey) : '';
    if (settings.showStreamOverlay) {
      overlay.replaceChildren(el('div', '', `${t('hud.mic')}: ${percent(s.sensors.micLevel)}`), meter(s.sensors.micLevel, s.sensors.micLevel > 0.7),
        el('div', '', `${t('hud.eyes')}: ${s.sensors.eyesClosed ? t('hud.eyesClosed') : t('hud.eyesOpen')}`), el('div', '', `${t('hud.complete')}: ${percent(pct / 100)}`));
    }
  }
  function flash(text: string, cls = ''): void {
    const secs = noticeSeconds(text) * settings.subtitlePace;
    toast.textContent = text;
    toast.className = `toast on ${cls}`.trim();
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('on'), secs * 1000);
  }
  function oneShotClass(cls: string, ms: number): void {
    root.classList.remove(cls);
    void root.offsetWidth; // Animation neu starten
    root.classList.add(cls);
    later(() => root.classList.remove(cls), ms);
  }

  // ---------- Scheitern ----------
  function renderFail(r: FailReport): void {
    const p = el('div', 'panel wide');
    const left = el('div', 'fail-why', el('h2', '', t('fail.title')), el('div', 'cause', t(r.causeKey)));
    if (r.detail) left.append(el('p', 'fail-tip', r.detail));
    // Nur die letzten Einträge: Was eben passiert ist, zählt. Der Rest steht im Abspann.
    const gave = r.protocol.slice(-4);
    if (gave.length) left.append(el('p', 'hint', t('fail.gave')), el('ol', '', ...gave.map((e) => el('li', '', el('span', '', formatTime(e.tMs)), el('span', '', t(e.kindKey)), el('b', e.gave > 0 ? 'up' : 'down', e.gave ? `${e.gave > 0 ? '+' : '−'}${percent(Math.abs(e.gave) / 100)}` : '')))));
    if (r.completeness !== undefined) {
      const bar = el('i'); bar.style.width = `${Math.min(100, Math.max(0, r.completeness))}%`;
      left.append(el('div', 'fail-sum', el('span', '', t('fail.percent', { n: Math.round(r.completeness) })), el('div', 'meter', bar)));
    }
    left.append(el('div', 'btnrow main', btn(t('fail.again'), '', () => cb.onRestart()), btn(t('fail.menu'), 'ghost', () => cb.onQuitToMenu())));
    const canvas = el('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', t(r.causeKey));
    const draw = (): void => drawFailCard(canvas, r, failAttempt);
    draw();
    // Beim ersten Mal sind die Schriften vielleicht noch unterwegs.
    void document.fonts?.load?.('20px VT323').then(() => document.fonts.load('20px "Alfa Slab One"')).then(draw, () => { /* Ersatzschrift */ });
    const share = el('div', 'btnrow');
    share.append(btn(t('fail.share'), 'ghost', async () => {
      const blob = await cardToBlob(canvas);
      if (!blob) return;
      const file = new File([blob], cardName(), { type: 'image/png' });
      try {
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
        if (navigator.clipboard && 'write' in navigator.clipboard && typeof ClipboardItem !== 'undefined') {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          flash(t('fail.copied')); return;
        }
      } catch { /* Abgebrochen oder nicht erlaubt: auf Download zurückfallen */ }
      download(blob);
    }));
    share.append(btn(t('fail.download'), 'ghost', async () => { const b = await cardToBlob(canvas); if (b) download(b); }));
    p.append(left, el('div', 'fail-card', canvas, share));
    screens.fail.replaceChildren(frame('panel', '■ STOP', p, t('fail.attempt', { n: failAttempt })));
  }
  const cardName = (): string => `${t('title').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  function download(blob: Blob): void {
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = cardName();
    a.click();
    later(() => URL.revokeObjectURL(a.href), 2000);
  }

  function renderAll(): void { renderMain(); renderConsent(); renderSettings(); renderPause(); if (lastHud) renderHud(lastHud); }

  // ---------- Tasten ----------
  const onKey = (e: KeyboardEvent): void => {
    if (menuOpen && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const typing = (e.target as HTMLElement | null)?.matches?.('input[type=text]') ?? false;
      const dir = e.code === 'ArrowDown' || (!typing && e.code === 'KeyS') ? 1 : e.code === 'ArrowUp' || (!typing && e.code === 'KeyW') ? -1 : 0;
      if (dir) { e.preventDefault(); moveSelection(dir); }
      const side = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0;
      const at = document.activeElement;
      if (side && (crossColumns(side) || (at?.matches('.btnrow button') && (moveSelection(side), true)))) e.preventDefault();
      // Esc geht auf Unterseiten eine Seite zurück, statt gleich ins Spiel zu springen.
      const up = e.key === 'Escape' || e.code === 'Escape' ? activeScreen()?.querySelector<HTMLElement>('[data-back]') : null;
      if (up) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) up.click(); return; }
    }
    if (e.key === 'Escape' && cb.handleEscape !== false && hudOn && !failOn) { pausedOn ? cb.onResume() : ui.showPause(); }
    if (e.code === (cb.clipKey ?? 'Insert') && hudOn) { e.preventDefault(); cb.onClipMarker?.(performance.now()); flash(t('hud.clip')); }
  };
  document.addEventListener('keydown', onKey);

  const ui: Ui = {
    showMainMenu() { hudOn = false; pausedOn = false; failOn = false; hud.classList.remove('on'); aim.classList.remove('on'); renderMain(); show('main'); applyGlobal(); },
    showPause() { pausedOn = true; renderPause(); show('pause'); },
    hidePause() { pausedOn = false; show(null); },
    showSettings(external = false) { settingsExternal = external; renderSettings(); show('settings'); },
    showConsent() { renderConsent(); show('consent'); },
    showGeneric(title, body, buttons, onPick) {
      const p = el('div', 'panel');
      p.append(el('h2', '', title), el('p', '', body));
      for (const b of buttons) p.append(btn(b.label, '', () => onPick(b.value)));
      screens.pause.replaceChildren(frame('panel', '', p));
      show('pause');
    },
    hideAll() { show(null); },
    achievement(title, text) { flash(`${t('ach.title')}: ${title}${text ? ' · ' + text : ''}`, 'ach'); },
    showCustom(node) { screens.pause.replaceChildren(frame('panel', '', node)); show('pause'); },
    setHasSave(v) { hasSave = v; },
    isMenuOpen() { return menuOpen; },
    showPrompt(text) {
      // Kommt jedes Bild: nur anfassen, wenn sich etwas geändert hat.
      const key = cb.input?.label('interact') ?? 'E', now = text ? `${key}|${text}` : '';
      if (now === promptNow) return;
      promptNow = now;
      ipt.replaceChildren(...(text ? [el('kbd', '', key), ` ${text}`] : []));
      ipt.classList.toggle('on', !!text);
      aim.classList.toggle('hot', !!text);
    },
    holdRing(p) {
      ringEl.classList.toggle('on', p !== null && hudOn);
      if (p !== null) ringEl.style.setProperty('--p', String(Math.max(0, Math.min(1, p))));
    },
    savedHint() {
      if (!hudOn) return;
      // Neu anstoßen, falls die Spulen vom letzten Mal noch laufen
      saved.classList.remove('on'); void saved.offsetWidth; saved.classList.add('on');
    },
    setAiming(on) { aim.classList.toggle('on', on && hudOn); },
    setPaused(v) { gamePaused = v; holdCaption(); },
    subtitle(text, opts = {}) {
      // Namensschild (wer), Rolle, Quelle und Richtung (woher), darunter der Text.
      const who = speakerInfo(opts.speaker);
      capStop();
      if (!text) { caption.classList.remove('on'); capSrc.dataset.line = ''; return; }
      caption.className = `caption on ${who ? `spk spk-${who.cls}` : 'sound'}`;
      // Lange Zeilen in Häppchen von höchstens zwei Zeilen, im Tempo der Stimme.
      const pages = paginate(text, pageChars(settings.subtitleScale));
      const total = Math.max(opts.duration ?? 4, readSeconds(text)) * (who ? settings.subtitlePace : 1);
      const spoken = opts.duration ?? total;
      const times = pageSeconds(pages, spoken, total);
      const showPage = (i: number): void => {
        capText.textContent = pages[i];
        capAfter(times[i] * 1000, () => {
          if (i + 1 < pages.length) { showPage(i + 1); return; }
          caption.classList.remove('on'); capSrc.dataset.line = '';
        });
      };
      capName.textContent = who?.name ?? '';
      capRole.textContent = who?.role ?? '';
      if (who) {
        const at = performance.now();
        caption.classList.toggle('again', who.name === lastWho && at - lastWhoAt < 25000);
        lastWho = who.name; lastWhoAt = at + total * 1000;
      }
      capHead.hidden = !who;
      // Die Welt meldet die Quelle kurz vor dem Untertitel (voice:source).
      if (!who || !capSrc.dataset.fresh || performance.now() - Number(capSrc.dataset.fresh) > 250) { capSrc.textContent = ''; capSrc.dataset.line = ''; }
      capSrc.dataset.fresh = '';
      showPage(0);
    },
    voiceSource(v) {
      if (v.update && capSrc.dataset.line !== v.line) return;
      capSrc.dataset.line = v.line;
      if (!v.update) capSrc.dataset.fresh = String(performance.now());
      const where = v.kind === 'none' ? '' : t(`src.${v.kind}`), arrow = v.kind !== 'all' && v.dir ? t(`dir.${v.dir}`) : '';
      capSrc.replaceChildren(...(where ? [el('span', 'src-where', where)] : []), ...(where && arrow ? [el('span', 'src-where', ' · ')] : []), arrow);
      capSrc.classList.toggle('no-dir', !arrow);
    },
    notice(text, kind = 'info') { flash(text, kind === 'warn' ? 'dmg' : ''); },
    fade(to, seconds, color = '#000') {
      fader.style.background = color;
      fader.style.transition = `opacity ${seconds}s linear`;
      fader.style.opacity = String(to);
      return new Promise((r) => later(r, seconds * 1000));
    },
    startHud() { hudOn = true; pausedOn = false; failOn = false; show(null); hud.classList.add('on'); ui.clearDamage(); applyGlobal(); },
    updateHud(s) { lastHud = s; if (hudOn) renderHud(s); },
    applyDamage(kind: DamageKind, intensity: number) {
      const k = Math.min(1, Math.max(0, intensity)) * settings.dreadScale;
      if (k <= 0) return;
      switch (kind) {
        case 'flicker': oneShotClass('dmg-flicker', 1200); break;
        case 'distort': root.classList.add('dmg-distort'); break;
        case 'blackout': oneShotClass('dmg-blackout', settings.reduceFlashes ? 2000 : 900); break;
        case 'completenessUp': cellsBox.classList.remove('bump'); void cellsBox.offsetWidth; cellsBox.classList.add('bump'); break;
        case 'taskCorrupt': corruptStrength = Math.max(corruptStrength, k); corruptUntil = performance.now() + 3500; if (lastHud) renderHud(lastHud); break;
        case 'tapeTear': {
          // Waagerechter Riss wie bei kaputtem Magnetband, wächst mit der Stärke.
          const d = el('div', 'tear'); d.style.top = `${10 + Math.random() * 80}%`; d.style.height = `${Math.ceil(k * 14)}px`; hud.append(d);
          later(() => d.remove(), settings.reduceFlashes ? 1500 : 500);
          break;
        }
      }
    },
    clearDamage() {
      root.classList.remove('dmg-flicker', 'dmg-distort', 'dmg-blackout');
      corruptStrength = 0;
      hud.querySelectorAll('.tear').forEach((n) => n.remove());
    },
    showFail(r) { failOn = true; failAttempt = r.deaths; renderFail(r); show('fail'); },
    hideFail() { failOn = false; show(null); },
    setSettings(p) { commit(p); renderAll(); },
    getSettings() { return settings; },
    refreshHints() { root.querySelectorAll('.osd-bl').forEach((n) => { n.textContent = hints(n.parentElement!); }); },
    destroy() {
      document.removeEventListener('keydown', onKey);
      timers.forEach(clearTimeout);
      if (toastTimer) clearTimeout(toastTimer);
      root.remove();
    }
  };

  applyGlobal();
  renderAll();
  ui.showMainMenu();
  return ui;
}

// ---------- Wer spricht ----------
/** Sprecher-Etikett aus dem Untertitel: Name, Rolle, Farbklasse. Die falsche Juna sieht aus wie Juna. */
const SPEAKERS: Record<string, { cls: string; name?: string; role: string }> = {
  juna: { cls: 'juna', name: 'Juna', role: 'spk.juna' },
  '???': { cls: 'nachhall', role: 'spk.unbekannt' },
  nachhall: { cls: 'nachhall', role: 'spk.nachhall' },
  'the echo': { cls: 'nachhall', role: 'spk.nachhall' },
  durchsage: { cls: 'haus', role: 'spk.haus' },
  announcement: { cls: 'haus', role: 'spk.haus' },
  '0417': { cls: 'andenken', role: 'spk.andenken' },
  'deine kopie': { cls: 'andenken', role: 'spk.andenken' },
  'your copy': { cls: 'andenken', role: 'spk.andenken' },
  du: { cls: 'du', role: 'spk.du' },
  you: { cls: 'du', role: 'spk.du' },
  'dr. morgenroth': { cls: 'morgenroth', role: 'spk.morgenroth' },
  radio: { cls: 'radio', role: 'spk.radio' },
  'margit (0416)': { cls: 'margit', role: 'spk.margit' },
  'du bist dran': { cls: 'turn', role: 'spk.turn' },
  'your turn': { cls: 'turn', role: 'spk.turn' },
};

function speakerInfo(label?: string): { cls: string; name: string; role: string } | null {
  if (!label || label === 'system') return null;
  const hit = SPEAKERS[label.toLowerCase()];
  if (!hit) return { cls: 'other', name: label, role: '' };
  return { cls: hit.cls, name: hit.name ?? label, role: t(hit.role) };
}
