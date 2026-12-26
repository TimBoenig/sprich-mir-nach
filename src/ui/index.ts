/**
 * Andockpunkt des UI-Bereichs: implementiert UiApi aus @core/types und stellt die Menüs
 * title / optin / pause / settings / death bereit (Verträge siehe docs/architecture.md).
 * Die eigentliche Oberfläche steckt in ./ui.ts und kennt den Kern nicht.
 */
import { buildMicGate } from './mic-gate';
import { DEFAULT_SETTINGS, defineModule, type GameContext, type RecorderSample, type Settings as CoreSettings, type UiApi, type MenuId } from '@core';
import { createUi, type DamageKind, type HudState, type HudTask, type FailReport, type Settings, type Ui } from './ui';
import type { HudObjective } from './types';
import { defaultSettings, hasStoredSettings, loadSettings, sanitize } from './settings';
import { comfortRows, controlsTab, deviceRows, displayTab } from './device-tabs';
import { createMenuSound } from './menu-sound';
import { getDesktop } from '../platform/desktop';
import { DEMO } from '../platform/demo';
import { buildDemoEnd } from './demo-end';
import { setLang, t } from './i18n';
import { buildConsentForm, buildCredits, buildNameEntry } from './story-menus';

// Zusätzliche Methoden für andere Bereiche (Story, Horror). Erreichbar über ctx.services.get('ui').
declare module '@core/types' {
  interface UiApi {
    /** Ablauf-Liste des Tages (harmloser Anfang). textKey ist ein i18n-Schlüssel oder Klartext. */
    setTasks?(tasks: HudTask[]): void;
    /** Teilweise HUD-Daten setzen (completeness wird ignoriert, es zählt ctx.completeness): decay (0..1), promptKey, timer, warningKey. */
    setHud?(patch: Partial<Pick<HudState, 'completeness' | 'decay' | 'promptKey' | 'timer' | 'warningKey' | 'act' | 'change' | 'hush' | 'planOn' | 'percentOn' | 'coached'>>): void;
    /** Schaden an der Anzeige nach Schocks. */
    applyDamage?(kind: DamageKind, intensity: number): void;
    clearDamage?(): void;
    /** Eintrag im Abgleichsprotokoll („Das haben Sie ihm gegeben“), kindKey z. B. 'give.eyesOpen'. */
    logGive?(kindKey: string, gave: number): void;
    /** Ursache und Raum für das nächste Scheitern (i18n-Schlüssel), sonst wird aus killPlayer abgeleitet. */
    setRoom?(sectorKey: string): void;
    /** Aktuelles Ziel im Ablauf-Kasten (src/guide), null = keins. */
    setObjective?(o: HudObjective | null): void;
  }
}

const ACT_NUM = { boot: 1, act1: 1, act2: 2, act3: 3, act4: 4, ending: 4 } as const;
const ACT_DECAY = { boot: 0, act1: 0, act2: 0.5, act3: 0.75, act4: 1, ending: 1 } as const;
const ACT_ROOM = { boot: 'room.reception', act1: 'room.booth', act2: 'room.house', act3: 'room.house', act4: 'room.archive', ending: 'room.archive' } as const;

interface Extras { dreadScale: number; dmcaSafeAudio: boolean; showStreamOverlay: boolean; uiScale: number; micSensitivity: number }

/** Reiner Abbildungs-Code, getrennt testbar. */
export function fromCore(c: CoreSettings, extras: Partial<Extras> = {}): Settings {
  const d = defaultSettings();
  return sanitize({
    ...d,
    ...extras,
    lang: c.language,
    masterVolume: c.masterVolume,
    musicVolume: c.musicVolume,
    voiceVolume: c.voiceVolume,
    sfxVolume: c.sfxVolume,
    useCamera: c.useCamera,
    streamSafe: c.streamerMode,
    reduceFlashes: c.reduceFlashes,
    graphics: c.graphics,
    difficulty: c.difficulty,
    subtitles: c.subtitles,
    voiceover: c.voiceover,
    dialogSubtitles: c.dialogSubtitles,
    subtitleScale: c.subtitleScale,
    subtitleBackdrop: c.subtitleBackdrop,
    subtitlePace: c.subtitlePace,
    crosshair: c.crosshair,
    hudPinned: c.hudPinned,
    plainFont: c.plainFont,
    consent: { given: c.sensorConsent, camera: c.sensorConsent && c.useCamera, mic: c.sensorConsent, at: null },
  });
}
export function toCore(s: Settings): Partial<CoreSettings> {
  return {
    language: s.lang,
    masterVolume: s.masterVolume,
    musicVolume: s.musicVolume,
    voiceVolume: s.voiceVolume,
    sfxVolume: s.sfxVolume,
    useCamera: s.useCamera,
    streamerMode: s.streamSafe,
    reduceFlashes: s.reduceFlashes,
    graphics: s.graphics,
    difficulty: s.difficulty,
    subtitles: s.subtitles,
    voiceover: s.voiceover,
    dialogSubtitles: s.dialogSubtitles,
    subtitleScale: s.subtitleScale,
    subtitleBackdrop: s.subtitleBackdrop,
    subtitlePace: s.subtitlePace,
    crosshair: s.crosshair,
    hudPinned: s.hudPinned,
    plainFont: s.plainFont,
    sensorConsent: s.consent.given,
  };
}
export function extrasOf(s: Settings): Extras {
  return { dreadScale: s.dreadScale, dmcaSafeAudio: s.dmcaSafeAudio, showStreamOverlay: s.showStreamOverlay, uiScale: s.uiScale, micSensitivity: s.micSensitivity };
}

/** Wandelt die letzten Sekunden des Kerns in die Replay-Daten der Karte. */
export function convertReplay(replay: RecorderSample[]): { samples: FailReport['samples']; protocol: FailReport['protocol'] } {
  if (!replay.length) return { samples: [], protocol: [] };
  const end = replay[replay.length - 1].t;
  const samples = replay.map((r) => ({
    t: (r.t - end) * 1000,
    micLevel: r.micLevel,
    eyesClosed: r.eyesClosed,
    gazeOnTarget: r.faceVisible,
    eventKey: r.events.find((e) => e.startsWith('horror:') || e.startsWith('sensor:lost')),
  }));
  const protocol: FailReport['protocol'] = [];
  for (const r of replay) for (const e of r.events) {
    if (e === 'horror:scare') protocol.push({ tMs: r.t * 1000, kindKey: 'give.scream', gave: 0 });
    else if (e === 'sensor:lost') protocol.push({ tMs: r.t * 1000, kindKey: 'give.covered', gave: 0 });
  }
  return { samples, protocol };
}

let tick: ((dt: number) => void) | null = null;

export default defineModule({
  id: 'ui',
  priority: 40,
  init(ctx: GameContext) {
    const host = document.getElementById('ui-root') ?? document.body;
    // Anzeige-Einstellungen gelten für alle Spielstände; die Kopie im Spielstand ist nur noch Rückfall für alte Stände.
    let settings = fromCore(ctx.settings, { ...((ctx.save.data.modules.ui as Partial<Extras>) ?? {}), ...(hasStoredSettings() ? extrasOf(loadSettings()) : {}), ...(typeof (ctx.settings as { dreadScale?: number }).dreadScale === 'number' ? { dreadScale: (ctx.settings as { dreadScale?: number }).dreadScale } : {}) });
    let pending: { id: MenuId; resolve: (v: unknown) => void } | null = null;
    let room: string | null = null;
    let hudData: HudState = {
      act: 1, decay: 0, tasks: [], completeness: 0,
      sensors: { cam: 'ok', mic: 'ok', micLevel: 0, eyesClosed: false }, warningKey: undefined,
    };
    let tasksSet = false;
    let acc = 0;

    const settle = (v: unknown, id?: MenuId) => {
      if (!pending || (id && pending.id !== id)) return;
      const p = pending; pending = null; p.resolve(v);
    };

    const pad2 = (n: number) => String(n).padStart(2, '0');
    const tape = (sec: number) => `${Math.floor(sec / 3600)}:${pad2(Math.floor(sec / 60) % 60)}:${pad2(Math.floor(sec) % 60)}`;
    const desktop = getDesktop();
    const ui: Ui = createUi(host, {
      ...(ctx.input && ctx.gamepad ? {
        extraTabs: [controlsTab(ctx), displayTab(ctx)],
        sensorRows: (w) => deviceRows(ctx, w),
        comfortRows: (w) => comfortRows(ctx, w),
        resetComfort: () => ctx.save.updateSettings({ softShocks: DEFAULT_SETTINGS.softShocks, cameraMotion: DEFAULT_SETTINGS.cameraMotion }),
        input: { device: () => ctx.input.device, label: (a) => ctx.input.label(a) },
        copyReport: () => ctx.services.get('report').copy(),
      } : {}),
      ...(ctx.input ? { controls: () => {
        const pad = ctx.input.device === 'pad', k = (a: string) => ctx.input.label(a);
        return [
          { keys: pad ? [t('keys.stickL')] : ['forward', 'left', 'back', 'right'].map(k), text: t('keys.move') },
          { keys: [pad ? t('keys.stickR') : t('keys.mouse')], text: t('keys.look') },
          ...(['interact', 'run', 'crouch', 'flashlight', 'hint', 'folder', 'photo', 'drop'] as const).map((a) => ({ keys: [k(a)], text: t(`act.${a}`) })),
          ...(ctx.sensors.cameraLive || ctx.sensors.mode === 'mock' ? [] : [{ keys: [k('help')], text: t('keys.face') }]),
        ];
      } } : {}),
      slots: {
        list: () => ctx.save.slots().map((s) => ({
          slot: s.slot, used: s.used, active: s.slot === ctx.save.slot,
          where: t('osd.act', { n: s.act === 'ending' ? 4 : ACT_NUM[s.act] }), percent: Math.round(s.completeness), difficulty: s.difficulty, time: tape(s.playTime),
          date: s.updatedAt ? new Date(s.updatedAt).toLocaleDateString(settings.lang === 'en' ? 'en-GB' : 'de-DE') : '',
        })),
        play: (slot, how, difficulty) => { ctx.save.selectSlot(slot); ctx.save.nextDifficulty = difficulty ?? null; settle(how, 'title'); },
        remove: (slot) => ctx.save.deleteSlot(slot),
      },
      skipConsentGate: true,
      defaults: () => ({ ...fromCore({ ...DEFAULT_SETTINGS, language: settings.lang, difficulty: settings.difficulty, useCamera: settings.useCamera }), consent: settings.consent }),
      sound: createMenuSound(() => ctx.settings.masterVolume * ctx.settings.sfxVolume),
      playable: () => typeof matchMedia !== 'function' || matchMedia('(any-pointer: fine)').matches || !matchMedia('(any-pointer: coarse)').matches || ctx.input?.device === 'pad',
      handleEscape: false, // Esc/P gehören dem Kern
      onStart: (difficulty) => { ctx.save.nextDifficulty = difficulty ?? null; settle('new', 'title'); },
      onContinue: () => settle('continue', 'title'),
      onResume: () => { ui.hidePause(); settle('resume', 'pause'); },
      onRestart: () => settle('retry', 'death'),
      onPauseRestart: () => { ui.hidePause(); settle('retry', 'pause'); },
      // Filme und Kamerafahrten räumen sich selbst auf; mittendrin herausspringen ließe sie weiterlaufen.
      canRestart: () => !!ctx.save.data.checkpoint && !['boot', 'ending'].includes(ctx.director.act) && !ctx.services.tryGet?.('film')?.playing && !ctx.services.tryGet?.('kino')?.playing,
      onQuitToMenu: () => { ui.hidePause(); settle('quit'); },
      onSettingsBack: () => settle('back', 'settings'),
      menuInfo: () => {
        const cp = ctx.save.data.resume ?? ctx.save.data.checkpoint ?? '';
        const actNo = /^act(\d)/.exec(cp)?.[1];
        const pct = `${Math.round(ctx.completeness.value)} %`;
        const c = (ctx.services.tryGet?.('achievements') as { counts?: () => { unlocked: number; total: number } } | undefined)?.counts?.();
        const sec = Math.floor(ctx.save.data.stats?.playTime ?? 0);
        return {
          continue: actNo ? `${t('osd.act', { n: actNo })} · ${pct}` : undefined,
          achievements: c ? `${c.unlocked}/${c.total}` : undefined,
          pause: `SP ${tape(sec)}`,
          choices: ctx.services.tryGet?.('weichen')?.info() ?? undefined,
        };
      },
      ...(ctx.services.tryGet?.('browser') ? { onFullscreen: () => ctx.services.get('browser').toggle() } : {}),
      ...(desktop ? { onExit: () => desktop.quit() } : {}),
      ...(DEMO ? { demo: true } : { buildAchievements: (back: () => void) => ctx.services.tryGet('achievements')?.buildOverview(back) ?? document.createElement('div') }),
      buildChoices: (back, play) => ctx.services.get('weichen').build(back, play),
      onSettingsChange: (s) => {
        settings = s;
        // dreadScale reist im Kern-Settings-Objekt mit, damit der Horror-Bereich es über settings:change liest.
        // Extras zuerst: wer auf settings:change hört (Mikro-Empfindlichkeit), soll schon die neuen Werte finden.
        ctx.save.data.modules.ui = extrasOf(s);
        ctx.save.updateSettings({ ...toCore(s), dreadScale: s.dreadScale } as Partial<CoreSettings>);
      },
      onConsent: (c) => {
        // Nur die Optin-Seite fragt; in den Einstellungen bedeutet given:false „widerrufen“.
        if (c.given) settle(c.camera ? 'live' : 'mic', 'optin');
      },
      onConsentBack: () => settle('back', 'optin'),
    }, settings);
    // Der Kern-Klick (Pointer-Lock) darf nicht an der HUD-Wurzel hängen bleiben.
    (host.lastElementChild as HTMLElement | null)?.style.setProperty('pointer-events', 'none');

    // Pause per Taste schließen (Esc, P, Enter, Leertaste), damit man die Maus nicht treffen muss.
    document.addEventListener('keydown', (e) => {
      if (pending?.id !== 'pause' || !ui.isMenuOpen() || e.repeat) return;
      // Einstellungen und Erfolge in der Pause: „P“ soll dort nicht das ganze Menü schließen.
      if (host.querySelector('.screen.on [data-back]')) return;
      const active = document.activeElement;
      if (e.code === 'Escape' || (ctx.input?.getBinding('pause') ?? ['KeyP']).includes(e.code)) { e.preventDefault(); ui.hidePause(); settle('resume', 'pause'); return; }
      if ((e.code === 'Enter' || e.code === 'Space') && (!active || active === document.body)) { e.preventDefault(); ui.hidePause(); settle('resume', 'pause'); }
    });

    const api: UiApi = {
      showPrompt: (text) => ui.showPrompt(text),
      holdRing: (p) => ui.holdRing(p),
      subtitle: (text, opts) => ui.subtitle(text, opts),
      notice: (text, kind) => ui.notice(text, kind),
      isMenuOpen: () => ui.isMenuOpen(),
      closeMenu: () => { ui.hideAll(); ui.hideFail(); settle(undefined); },
      fade: (to, s, c) => ui.fade(to, s, c),
      openMenu(id, data) {
        settle(undefined);
        return new Promise((resolve) => {
          pending = { id, resolve };
          const d = (data ?? {}) as Record<string, any>;
          switch (id) {
            case 'title': ui.setHasSave(!!d.hasSave); ui.showMainMenu(); break;
            case 'optin': ui.showConsent(); break;
            case 'micgate':
              ui.showCustom(buildMicGate(ctx, { lost: d.lost === true, muted: d.muted === true }, (v) => { ui.hideAll(); settle(v, 'micgate'); }));
              break;
            case 'pause': ui.showPause(); break;
            case 'settings': ui.showSettings(true); break;
            case 'achievements': {
              const node = ctx.services.tryGet('achievements')?.buildOverview(() => { ui.hideAll(); settle('ok', 'achievements'); });
              if (node) ui.showCustom(node); else settle('ok', 'achievements');
              break;
            }
            case 'weichen': {
              const node = ctx.services.tryGet('weichen')?.buildEnde(() => { ui.hideAll(); settle('ok', 'weichen'); });
              if (node) ui.showCustom(node); else settle('ok', 'weichen');
              break;
            }
            case 'consentForm':
              // Story-Menüs schließen ihre Ansicht selbst, sonst bleibt das Formular nach dem Resolve offen.
              ui.showCustom(buildConsentForm((d.lines ?? []) as string[], () => { ui.hideAll(); settle('signed', 'consentForm'); }));
              break;
            case 'nameEntry':
              ui.showCustom(buildNameEntry(d.line as string | undefined, (n) => { ui.hideAll(); settle(n, 'nameEntry'); }));
              break;
            case 'demoende':
              ui.showCustom(buildDemoEnd({ completeness: Number(d.completeness) || 0, pick: (v) => { ui.hideAll(); settle(v, 'demoende'); }, ...(desktop ? { exit: () => desktop.quit() } : {}) }));
              break;
            case 'credits':
              ui.showCustom(buildCredits(d as any, () => { ui.hideAll(); settle('ok', 'credits'); }));
              break;
            case 'death': {
              ui.hideAll();
              const rep = convertReplay((d.replay ?? []) as RecorderSample[]);
              const act = ACT_NUM[ctx.director.act];
              const known = typeof d.cause === 'string' && t(d.cause) !== d.cause;
              const prot = ctx.completeness.protocol();
              ui.showFail({
                causeKey: known ? String(d.cause) : String(d.explanation || d.cause || ''),
                detail: known && d.explanation ? String(d.explanation) : undefined,
                protocol: prot.length ? prot : rep.protocol,
                completeness: ctx.completeness.value > 0 ? ctx.completeness.value : undefined,
                act, sectorKey: room ?? ACT_ROOM[ctx.director.act],
                runMs: ctx.time.now * 1000, deaths: Number(d.deaths) || 1, samples: rep.samples,
              });
              break;
            }
            default:
              ui.showGeneric(String(id), '', [{ label: 'OK', value: 'ok' }], (v) => settle(v));
          }
        });
      },
      setTasks: (tasks) => { hudData = { ...hudData, tasks }; tasksSet = true; },
      setHud: (p) => { hudData = { ...hudData, ...p }; },
      applyDamage: (k, i) => ui.applyDamage(k, i),
      clearDamage: () => ui.clearDamage(),
      logGive: (kindKey, gave) => { ctx.completeness.give(kindKey, gave); },
      setRoom: (k) => { room = k; },
      setObjective: (o) => { hudData = { ...hudData, objective: o }; },
    };
    ctx.services.provide('ui', api);

    // Ereignisse anderer Bereiche in Anzeige übersetzen.
    ctx.bus.on('game:start', ({ newGame }) => { ui.hideAll(); ui.hideFail(); ui.startHud(); if (newGame) { ctx.completeness.clearProtocol(); ctx.save.data.modules.ui = extrasOf(settings); } });
    // Nur beim Beginn eines Abschnitts: Statistik und Andenken schreiben auch zwischendurch.
    let savedAt: string | null = null;
    ctx.bus.on('save:written', () => {
      const at = ctx.save.data.resume ?? null, first = savedAt === null;
      if (at === savedAt) return;
      savedAt = at;
      if (at && !first) ui.savedHint();
    });
    ctx.bus.on('game:pause', () => ui.setPaused(true));
    ctx.bus.on('game:resume', () => ui.setPaused(false));
    ctx.bus.on('completeness:change', ({ from, to }) => {
      // Betrag und Grund stehen am Kasten selbst (src/guide/cause.ts).
      if (to - from >= 1) ui.applyDamage('completenessUp', Math.min(1, (to - from) / 10));
      // Beim ersten Zuwachs einmal sagen, was die Zahl bedeutet.
      if (to > from && ctx.director.act !== 'boot' && !ctx.flags.get('ui_percent_told')) {
        ctx.flags.set('ui_percent_told', true);
        void ctx.timers.wait(2.5).then(() => ui.notice(t('hud.completeTold')));
      }
    });
    // Erfolge zeigt src/achievements selbst an (Einblendung + Übersicht).
    ctx.bus.on('player:respawn', () => { ui.hideFail(); ui.hideAll(); ui.startHud(); });
    ctx.bus.on('horror:scare', ({ intensity }) => {
      ui.applyDamage(intensity > 0.7 ? 'tapeTear' : 'flicker', intensity);
      if (intensity > 0.9) ui.applyDamage('blackout', intensity);
    });
    ctx.bus.on('sensor:lost', ({ kind, reason }) => {
      if (kind === 'camera' && ctx.flags.get('camera_free')) return;
      hudData = { ...hudData, warningKey: reason === 'muted' || reason === 'silent-device' ? 'warn.mute' : 'warn.dark' };
      void kind;
    });
    ctx.bus.on('input:device', () => ui.refreshHints());
    ctx.bus.on('voice:source', (v) => ui.voiceSource(v));
    ctx.bus.on('sensor:restored', () => { hudData = { ...hudData, warningKey: undefined }; });
    ctx.bus.on('settings:change', ({ settings: s }) => {
      // Änderungen von außen (z. B. Debug) übernehmen, ohne Schleife.
      const mine = fromCore(s, extrasOf(settings));
      if (JSON.stringify(mine) !== JSON.stringify(settings)) { settings = mine; setLang(mine.lang); ui.setSettings(mine); }
    });
    tick = (dt: number) => {
      acc += dt;
      if (acc < 0.1) return;
      acc = 0;
      ui.setAiming(!!ctx.input?.enabled && ctx.director.act !== 'boot' && !ctx.player?.view && !ctx.player?.lookLocked && !ctx.sensors.camera.eyesClosed);
      const cam = ctx.sensors.camera, mic = ctx.sensors.mic;
      const st = (kind: 'camera' | 'mic') => ((kind === 'camera' ? !ctx.sensors.cameraLive : ctx.sensors.mode === 'mock') ? 'sim' : ctx.sensors.isLost(kind) ? 'lost' : 'ok') as 'ok' | 'lost' | 'sim';
      const act = ACT_NUM[ctx.director.act];
      hudData = {
        ...hudData,
        act,
        completeness: ctx.completeness.value,
        decay: hudData.decay > 0 ? hudData.decay : ACT_DECAY[ctx.director.act],
        tasks: tasksSet ? hudData.tasks : [],
        sensors: { cam: st('camera'), mic: st('mic'), micLevel: mic.level, eyesClosed: cam.eyesClosed, faceInFrame: cam.faceVisible },
      };
      ui.updateHud(hudData);
    };
  },
  // Der Kern ruft update nur bei laufender Spielzeit; Anzeige-Aktualisierung genügt dort.
  update(dt: number) { tick?.(dt); },
});
