import '@fontsource/vt323/400.css';
import '@fontsource/alfa-slab-one/400.css';
import '@fontsource/special-elite/400.css';
import './styles.css';
import type { Consent, DamageKind, FailReport, HudState, Settings, SlotView, Ui, UiCallbacks, Widgets } from './types';
import { btn, el } from './dom';
import { setLang, t, formatTime } from './i18n';
import { applyStreamRules, loadSettings, saveSettings } from './settings';
import { cardToBlob, drawFailCard } from './failcard';
import { noticeSeconds, pageSeconds, paginate, readSeconds, PAGE_CHARS } from './captions';

export * from './types';
export { t, setLang, formatTime } from './i18n';
export { loadSettings, saveSettings, sanitize, defaultSettings } from './settings';

export { el, btn } from './dom';

export function createUi(host: HTMLElement, cb: UiCallbacks, initial?: Settings): Ui {
  let settings = applyStreamRules(initial ?? loadSettings());
  setLang(settings.lang);

  const root = el('div', 'ui-root');
  host.append(root);
  const screens = { main: el('div', 'screen'), consent: el('div', 'screen'), settings: el('div', 'screen'), slots: el('div', 'screen'), pause: el('div', 'screen'), fail: el('div', 'screen fail') };
  const hud = el('div', 'hud');
  root.append(screens.main, screens.consent, screens.settings, screens.slots, screens.pause, screens.fail, hud);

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
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  /** Bis dahin wird ein längerer Hinweis gelesen: kurze Schadensmeldungen verdrängen ihn nicht. */
  let toastReadUntil = 0;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (fn: () => void, ms: number) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };

  function show(name: keyof typeof screens | null): void {
    menuOpen = name !== null;
    root.classList.toggle('menu-open', menuOpen);
    document.body.classList.toggle('menu-open', menuOpen);
    (Object.keys(screens) as (keyof typeof screens)[]).forEach((k) => screens[k].classList.toggle('on', k === name));
    if (name) { select(focusables(screens[name])[0], true, true); screens[name].querySelectorAll('.panel').forEach((n) => { n.scrollTop = 0; }); } else (document.activeElement as HTMLElement | null)?.blur?.();
  }
  const hints = (): string => t(cb.input?.device() === 'pad' ? 'osd.hintsPad' : 'osd.hints');
  /** Rahmen jeder Menüseite: Anzeige eines Videorekorders (Status oben, Tastenhinweise unten) um Liste oder Tafel. */
  function frame(kind: 'list' | 'panel', status: string, body: HTMLElement, corner = ''): HTMLElement {
    const f = el('div', `osd-frame lay-${kind}`);
    if (status) f.append(el('div', 'osd-c osd-tl', status));
    if (corner) f.append(el('div', 'osd-c osd-tr', corner));
    f.append(body, el('div', 'osd-c osd-bl', hints()));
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
  root.addEventListener('focusin', (e) => { const n = e.target as HTMLElement; if (n.matches?.(FOCUSABLE)) select(n, false); });
  // Nur echte Mausbewegung wählt aus: Wechselt die Seite unter einem ruhenden Zeiger, bleibt die Auswahl von Tastatur und Gamepad stehen.
  let mouseAt = '';
  root.addEventListener('mousemove', (e) => {
    const at = `${e.clientX},${e.clientY}`, moved = mouseAt !== '' && at !== mouseAt;
    mouseAt = at;
    const n = moved ? (e.target as HTMLElement).closest?.<HTMLElement>('button:not(:disabled)') : null;
    if (n && !n.classList.contains('sel') && activeScreen()?.contains(n)) select(n, true, true);
  });
  function moveSelection(dir: 1 | -1): void {
    const scr = activeScreen();
    if (!scr) return;
    const list = focusables(scr);
    if (!list.length) return;
    const i = list.indexOf(document.activeElement as HTMLElement);
    select(list[i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length]);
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
    for (const z of ['m', 'l', 'xl']) root.classList.toggle(`sub-${z}`, settings.subtitleSize === z);
    root.style.setProperty('--sub-bg', String(settings.streamSafe ? 1 : settings.subtitleBackdrop));
    overlay.classList.toggle('on', settings.showStreamOverlay && hudOn);
  }

  // ---------- Hauptmenü ----------
  function renderMain(): void {
    const p = el('div', 'menu-col');
    const info = cb.menuInfo?.() ?? {};
    const logo = el('h1', 'logo', t('title'));
    logo.dataset.text = t('title');
    p.append(el('div', 'brand', t('brand.presents')), logo, el('p', 'tag', t('tagline')));
    const list = el('div', 'menu-list');
    const start = () => (settings.consent.given || cb.skipConsentGate ? cb.onStart() : (renderConsent(), show('consent')));
    // Liegt schon ein Spielstand im Rekorder, erst fragen, welche Kassette bespielt wird.
    const begin = () => (hasSave && cb.slots ? (renderSlots(), show('slots')) : start());
    if (cb.onContinue && hasSave) list.append(withInfo(btn(t('menu.continue'), '', () => cb.onContinue!()), info.continue));
    list.append(btn(t('menu.start'), '', begin));
    if (cb.slots) { const all = cb.slots.list(); if (all.some((x) => x.used)) list.append(withInfo(btn(t('menu.slots'), '', () => { renderSlots(); show('slots'); }), `${all.filter((x) => x.used).length}/${all.length}`)); }
    if (cb.buildAchievements) list.append(withInfo(btn(t('menu.achievements'), '', () => openAchievements('main')), info.achievements));
    list.append(btn(t('menu.settings'), '', () => { settingsReturn = 'main'; ui.showSettings(); }));
    if (cb.onExit) list.append(btn(t('menu.exit'), '', () => cb.onExit!()));
    p.append(list);
    if (cb.playable?.() === false) p.append(el('p', 'hint warn', t('menu.noKeyboard')));
    screens.main.replaceChildren(frame('list', '▶ PLAY', p));
  }

  /** Kleine Zusatzangabe rechts im Menüeintrag (per CSS, der Knopftext bleibt unverändert). */
  function withInfo(b: HTMLButtonElement, info?: string): HTMLButtonElement { if (info) b.dataset.info = info; return b; }

  // ---------- Spielstände: drei Kassetten ----------
  function slotLine(x: SlotView): string { return x.used ? `${x.where} · ${x.percent} % · SP ${x.time} · ${x.date}` : t('slot.empty'); }
  /** Knopf, der erst beim zweiten Druck wirkt (Überspielen, Löschen). */
  function sure(label: string, ask: string, cls: string, run: () => void): HTMLButtonElement {
    let armed = false;
    const b = btn(label, cls, () => { if (armed) run(); else { armed = true; b.textContent = ask; b.classList.add('danger'); } });
    b.addEventListener('blur', () => { armed = false; b.textContent = label; if (!cls.includes('danger')) b.classList.remove('danger'); });
    return b;
  }
  function renderSlots(): void {
    const p = el('div', 'panel wide slots');
    p.append(el('h2', '', t('menu.slots')));
    for (const x of cb.slots!.list()) {
      const row = el('div', `slot${x.active ? ' active' : ''}`, el('div', 'slot-name', t('slot.name', { n: x.slot })), el('div', 'slot-info', slotLine(x)));
      const keys = el('div', 'btnrow');
      if (x.used) {
        keys.append(btn(t('slot.continue'), '', () => cb.slots!.play(x.slot, 'continue')));
        keys.append(sure(t('slot.new'), t('slot.new.sure'), 'ghost', () => cb.slots!.play(x.slot, 'new')));
        keys.append(sure(t('slot.delete'), t('slot.delete.sure'), 'ghost', () => { cb.slots!.remove(x.slot); if (x.active) hasSave = false; renderSlots(); show('slots'); }));
      } else keys.append(btn(t('slot.start'), '', () => cb.slots!.play(x.slot, 'new')));
      row.append(keys);
      p.append(row);
    }
    p.append(back(() => ui.showMainMenu()));
    screens.slots.replaceChildren(frame('panel', '⏏ EJECT', p));
  }

  // ---------- Einwilligung ----------
  function renderConsent(): void {
    const p = el('div', 'panel wide');
    p.append(el('h2', '', t('consent.title')), el('p', '', t('consent.lead')));
    p.append(el('div', 'safe', t('consent.local')));
    p.append(el('p', '', t('consent.rec')));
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
  function slider(label: string, value: number, min: number, max: number, step: number, on: (v: number) => void, hint?: string): Node[] {
    const input = el('input');
    input.type = 'range'; input.min = String(min); input.max = String(max); input.step = String(step); input.value = String(value);
    input.setAttribute('aria-label', label);
    const pct = (v: number) => `${Math.round(((v - min) / (max - min)) * 100)}`.padStart(3, ' ');
    const val = el('span', 'val', pct(value));
    input.addEventListener('input', () => { val.textContent = pct(Number(input.value)); on(Number(input.value)); });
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
    return el('div', 'row', el('label', '', label), s);
  }
  /** Probezeile unter den Untertitel-Reglern: zeigt Größe und Hintergrund sofort. */
  function captionPreview(): HTMLElement {
    const box = el('div', 'caption on spk spk-juna preview', el('div', 'cap-head', el('span', 'cap-name', 'Juna')), el('div', 'cap-text', t('set.subPreview')));
    return el('div', 'cap-stage', box);
  }
  const extra = cb.extraTabs ?? [];
  const TABS: string[] = ['general', ...extra.map((x) => x.id), 'sound', 'subs', 'sensors', 'comfort', 'stream'];
  let tab = 'general';
  const widgets: Widgets = { slider, check, select: select$, redraw: (keep, note) => { renderSettings(keep); if (note) flash(note, 'dmg'); } };
  function renderSettings(keep?: string): void {
    const p = el('div', 'panel wide settings');
    p.append(el('h2', '', t('set.title')));
    const tabs = el('div', 'tabs');
    tabs.setAttribute('role', 'tablist');
    for (const id of TABS) {
      const ex = extra.find((x) => x.id === id);
      const b = btn(ex ? ex.label() : t(`set.tab.${id}`), `tab${id === tab ? ' cur' : ''}`, () => { extra.find((x) => x.id === tab)?.leave?.(); tab = id; renderSettings(`tab:${id}`); });
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === tab)); b.dataset.keep = `tab:${id}`;
      tabs.append(b);
    }
    const body = el('div', 'tabbody');
    const again = (label: string) => renderSettings(label);
    const own = extra.find((x) => x.id === tab);
    const hint = el('p', 'hint', t(`set.graphics.${settings.graphics}.hint`));
    const graphicsRow = () => [select$(t('set.graphics'), settings.graphics, (['auto', 'ultra', 'high', 'medium', 'low'] as const).map((q) => [q, t(`set.graphics.${q}`)]), (v) => { commit({ graphics: v as Settings['graphics'] }); hint.textContent = t(`set.graphics.${v}.hint`); }), hint];
    if (own) body.append(...(own.id === 'display' ? graphicsRow() : []), ...own.build(widgets));
    else if (tab === 'general') {
      body.append(select$(t('set.language'), settings.lang, [['de', 'Deutsch'], ['en', 'English']], (v) => { commit({ lang: v as Settings['lang'] }); renderAll(); show('settings'); }));
      body.append(...slider(t('set.uiScale'), settings.uiScale, 0.8, 1.4, 0.05, (v) => commit({ uiScale: v })));
      if (!extra.some((x) => x.id === 'display')) body.append(...graphicsRow());
    } else if (tab === 'sound') {
      body.append(...slider(t('set.volume'), settings.masterVolume, 0, 1, 0.05, (v) => commit({ masterVolume: v })));
      body.append(...slider(t('set.voiceVol'), settings.voiceVolume, 0, 1, 0.05, (v) => commit({ voiceVolume: v })));
      body.append(...slider(t('set.musicVol'), settings.musicVolume, 0, 1, 0.05, (v) => commit({ musicVolume: v })));
      body.append(...slider(t('set.sfxVol'), settings.sfxVolume, 0, 1, 0.05, (v) => commit({ sfxVolume: v })));
      body.append(...check(t('set.voiceover'), settings.voiceover, (v) => commit({ voiceover: v }), t('set.voiceover.hint')));
    } else if (tab === 'subs') {
      body.append(...check(t('set.dialogSubs'), settings.dialogSubtitles, (v) => commit({ dialogSubtitles: v })));
      body.append(...check(t('set.subtitles'), settings.subtitles, (v) => commit({ subtitles: v })));
      body.append(select$(t('set.subSize'), settings.subtitleSize, [['m', t('set.subSize.m')], ['l', t('set.subSize.l')], ['xl', t('set.subSize.xl')]], (v) => commit({ subtitleSize: v as Settings['subtitleSize'] })));
      body.append(select$(t('set.subPace'), String(settings.subtitlePace), [['1', t('set.subPace.1')], ['1.35', t('set.subPace.2')], ['1.8', t('set.subPace.3')]], (v) => commit({ subtitlePace: Number(v) })), el('p', 'hint', t('set.subPace.hint')));
      body.append(...slider(t('set.subBg'), settings.subtitleBackdrop, 0.4, 1, 0.05, (v) => commit({ subtitleBackdrop: v })));
      body.append(captionPreview());
    } else if (tab === 'sensors') {
      body.append(...check(t('set.useCamera'), settings.useCamera, (v) => { commit({ useCamera: v }); again(t('set.useCamera')); }, t(settings.useCamera ? 'set.useCamera.hint' : 'set.useCamera.off')));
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
      body.append(...check(t('set.flashes'), settings.reduceFlashes, (v) => commit({ reduceFlashes: v })));
    } else {
      body.append(...check(t('set.stream'), settings.streamSafe, (v) => { commit({ streamSafe: v, dmcaSafeAudio: v ? true : settings.dmcaSafeAudio }); again(t('set.stream')); }, t('set.stream.hint')));
      body.append(...check(t('set.dmca'), settings.dmcaSafeAudio, (v) => commit({ dmcaSafeAudio: v })));
      body.append(...check(t('set.overlay'), settings.showStreamOverlay, (v) => commit({ showStreamOverlay: v })));
    }
    p.append(tabs, body);
    p.append(back(() => (settingsExternal && cb.onSettingsBack ? cb.onSettingsBack() : settingsReturn === 'pause' ? ui.showPause() : ui.showMainMenu())));
    screens.settings.replaceChildren(frame('panel', '■ MENU', p));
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
    if (cb.onPauseRestart) list.append(btn(t('menu.restart'), '', () => cb.onPauseRestart!()));
    list.append(btn(t('menu.quit'), '', () => cb.onQuitToMenu()));
    p.append(list);
    screens.pause.replaceChildren(frame('list', '❚❚ PAUSE', p, info.pause));
  }

  // ---------- HUD ----------
  const tasksBox = el('div', 'tasks');
  const sensBox = el('div', 'sens');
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
  const fader = el('div', 'fader');
  let capTimer: ReturnType<typeof setTimeout> | undefined;
  hud.append(tasksBox, sensBox, cellsBox, promptBox, timerBox, lockBox);
  root.append(caption, toast, ipt, overlay, fader);

  function meter(v: number, hot: boolean): HTMLElement {
    const i = el('i', hot ? 'hot' : '');
    i.style.width = `${Math.round(Math.min(1, Math.max(0, v)) * 100)}%`;
    return el('div', 'meter', i);
  }
  function sensorRow(label: string, st: 'ok' | 'lost' | 'sim'): HTMLElement {
    return el('div', '', el('span', '', label), el('span', st === 'lost' ? 'lost' : '', t(`hud.sensor.${st}`)));
  }
  function renderHud(s: HudState): void {
    const decay = Math.min(1, Math.max(0, s.decay));
    root.style.setProperty('--decay', String(decay));
    const list = el('div');
    let corrupted = corruptStrength;
    for (const task of s.tasks) {
      let state = task.state, key = task.textKey;
      if (state === 'open' && corrupted > 0) { state = 'corrupted'; key = corrupted > 0.6 ? 'task.corrupt2' : 'task.corrupt1'; corrupted = 0; }
      list.append(el('div', `task ${state}`, t(key)));
    }
    const o = s.objective;
    const objBox: Node[] = [];
    if (o) {
      const box = el('div', 'obj');
      box.append(el('div', 'obj-tag', t('hud.now')), el('div', 'obj-text', o.text));
      if (o.detail) box.append(el('div', 'obj-detail', o.detail));
      if (o.key) box.append(el('div', 'obj-key', `${t('hud.dryKey')}: ${o.key}`));
      if (o.hint) box.append(el('div', 'obj-hint', o.hint));
      objBox.push(box);
    }
    if (o && o.id !== lastObjId) {
      lastObjId = o.id;
      tasksBox.classList.remove('fresh'); void tasksBox.offsetWidth; tasksBox.classList.add('fresh');
    }
    tasksBox.classList.toggle('hinted', !!o?.hint);
    tasksBox.classList.toggle('empty', !s.tasks.length && !o);
    tasksBox.replaceChildren(el('h3', '', t('hud.tasks')), list, ...objBox);
    sensBox.replaceChildren(
      sensorRow(t('hud.cam'), s.sensors.cam),
      sensorRow(t('hud.mic'), s.sensors.mic),
      meter(s.sensors.micLevel, s.sensors.micLevel > 0.7),
      el('div', '', el('span', '', t('hud.eyes')), el('span', '', s.sensors.eyesClosed ? t('hud.eyesClosed') : t('hud.eyesOpen')))
    );
    // Im Stream-Modus zeigt die UI nie Gerätenamen oder Vorschau; hier gibt es sowieso keine.
    const pct = Math.round(Math.min(100, Math.max(0, s.completeness)));
    const bar = el('i'); bar.style.width = `${pct}%`;
    cellsBox.classList.toggle('high', pct >= 70);
    cellsBox.replaceChildren(el('div', '', `${t('hud.complete')}: ${pct} ${t('hud.completeSuffix')}`), el('div', 'meter', bar));
    promptBox.textContent = s.promptKey ? t(s.promptKey) : '';
    if (s.timer) {
      const i = el('i'); i.style.width = `${Math.round((s.timer.remainingMs / Math.max(1, s.timer.totalMs)) * 100)}%`;
      timerBox.replaceChildren(el('div', '', `${t(s.timer.labelKey)} ${formatTime(s.timer.remainingMs)}`), el('div', 'meter', i));
    } else timerBox.replaceChildren();
    lockBox.classList.toggle('on', !!s.warningKey);
    lockBox.textContent = s.warningKey ? t(s.warningKey) : '';
    if (settings.showStreamOverlay) {
      overlay.replaceChildren(el('div', '', `${t('hud.mic')}: ${Math.round(s.sensors.micLevel * 100)}%`), meter(s.sensors.micLevel, s.sensors.micLevel > 0.7),
        el('div', '', `${t('hud.eyes')}: ${s.sensors.eyesClosed ? t('hud.eyesClosed') : t('hud.eyesOpen')}`), el('div', '', `${t('hud.complete')}: ${pct} %`));
    }
  }
  function flash(text: string, cls = '', minor = false): void {
    const now = performance.now();
    if (minor && now < toastReadUntil) return;
    const secs = noticeSeconds(text) * settings.subtitlePace;
    toastReadUntil = minor || secs <= 2.5 ? 0 : now + secs * 1000;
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
    p.append(el('h2', '', t('fail.title')), el('div', 'cause', t(r.causeKey)));
    if (r.detail) p.append(el('p', 'hint', r.detail));
    if (r.completeness !== undefined) p.append(el('p', 'hint', t('fail.percent', { n: Math.round(r.completeness) })));
    if (r.protocol.length) {
      p.append(el('p', 'hint', t('fail.gave')));
      p.append(el('ol', '', ...r.protocol.map((e) => el('li', '', `${formatTime(e.tMs)}  ${t(e.kindKey)}${e.gave !== 0 ? `  ${e.gave > 0 ? '+' : '−'}${Math.abs(Math.round(e.gave))} %` : ''}`))));
    }
    const canvas = el('canvas');
    drawFailCard(canvas, r, failAttempt);
    p.append(canvas);
    const row = el('div', 'btnrow');
    row.append(btn(t('fail.again'), '', () => cb.onRestart()));
    row.append(btn(t('fail.share'), 'ghost', async () => {
      const blob = await cardToBlob(canvas);
      if (!blob) return;
      const file = new File([blob], 'schicht-karte.png', { type: 'image/png' });
      try {
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
        if (navigator.clipboard && 'write' in navigator.clipboard && typeof ClipboardItem !== 'undefined') {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          flash(t('fail.copied')); return;
        }
      } catch { /* Abgebrochen oder nicht erlaubt: auf Download zurückfallen */ }
      download(blob);
    }));
    row.append(btn(t('fail.download'), 'ghost', async () => { const b = await cardToBlob(canvas); if (b) download(b); }));
    row.append(btn(t('fail.menu'), 'ghost', () => cb.onQuitToMenu()));
    p.append(row);
    screens.fail.replaceChildren(frame('panel', '■ STOP', p));
  }
  function download(blob: Blob): void {
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'schicht-karte.png';
    a.click();
    later(() => URL.revokeObjectURL(a.href), 2000);
  }

  function renderAll(): void { renderMain(); renderConsent(); renderSettings(); renderPause(); if (lastHud) renderHud(lastHud); }

  // ---------- Tasten ----------
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && cb.handleEscape !== false && hudOn && !failOn) { pausedOn ? cb.onResume() : ui.showPause(); }
    if (menuOpen && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const typing = (e.target as HTMLElement | null)?.matches?.('input[type=text]') ?? false;
      const dir = e.code === 'ArrowDown' || (!typing && e.code === 'KeyS') ? 1 : e.code === 'ArrowUp' || (!typing && e.code === 'KeyW') ? -1 : 0;
      if (dir) { e.preventDefault(); moveSelection(dir); }
    }
    if (e.code === (cb.clipKey ?? 'Insert') && hudOn) { e.preventDefault(); cb.onClipMarker?.(performance.now()); flash(t('hud.clip')); }
  };
  document.addEventListener('keydown', onKey);

  const ui: Ui = {
    showMainMenu() { hudOn = false; pausedOn = false; failOn = false; hud.classList.remove('on'); renderMain(); show('main'); applyGlobal(); },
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
    showPrompt(text) { ipt.textContent = text ? `[${cb.input?.label('interact') ?? 'E'}] ${text}` : ''; },
    subtitle(text, opts = {}) {
      // Namensschild (wer), Rolle, Quelle und Richtung (woher), darunter der Text.
      const who = speakerInfo(opts.speaker);
      if (capTimer) clearTimeout(capTimer);
      if (!text) { caption.classList.remove('on'); capSrc.dataset.line = ''; return; }
      caption.className = `caption on ${who ? `spk spk-${who.cls}` : 'sound'}`;
      // Lange Zeilen in Häppchen von höchstens zwei Zeilen, im Tempo der Stimme.
      const pages = paginate(text, PAGE_CHARS[settings.subtitleSize]);
      const total = Math.max(opts.duration ?? 4, readSeconds(text)) * (who ? settings.subtitlePace : 1);
      const spoken = opts.duration ?? total;
      const times = pageSeconds(pages, spoken, total);
      const showPage = (i: number): void => {
        capText.textContent = pages[i];
        capTimer = setTimeout(() => {
          if (i + 1 < pages.length) { showPage(i + 1); return; }
          caption.classList.remove('on'); capSrc.dataset.line = '';
        }, times[i] * 1000);
      };
      capName.textContent = who?.name ?? '';
      capRole.textContent = who?.role ?? '';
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
      capSrc.textContent = sourceText(v.kind, v.dir);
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
        case 'flicker': oneShotClass('dmg-flicker', 1200); flash(t('dmg.flicker'), 'dmg', true); break;
        case 'distort': root.classList.add('dmg-distort'); break;
        case 'blackout': oneShotClass('dmg-blackout', settings.reduceFlashes ? 2000 : 900); break;
        case 'completenessUp': flash(t('dmg.up', { n: Math.max(1, Math.round(k * 10)) }), 'dmg', true); break;
        case 'taskCorrupt': corruptStrength = Math.max(corruptStrength, k); if (lastHud) renderHud(lastHud); break;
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
    refreshHints() { root.querySelectorAll('.osd-bl').forEach((n) => { n.textContent = hints(); }); },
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
  '???': { cls: 'nachhall', role: 'spk.nachhall' },
  nachhall: { cls: 'nachhall', name: '???', role: 'spk.nachhall' },
  durchsage: { cls: 'haus', role: 'spk.haus' },
  announcement: { cls: 'haus', role: 'spk.haus' },
  '0417': { cls: 'andenken', role: 'spk.andenken' },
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

function sourceText(kind: string, dir: string | null): string {
  const where = kind === 'none' ? '' : t(`src.${kind}`);
  const arrow = dir ? t(`dir.${dir}`) : '';
  if (kind === 'all') return where;
  return [where, arrow].filter(Boolean).join(' · ');
}
