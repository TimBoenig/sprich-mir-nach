/**
 * Extras (Thread "Eigene Ideen"): das Spiel kennt dich, Andenken-Fotoalbum, Titel mit Erinnerung.
 * Hängt sich nur über Bus-Ereignisse und Services an; ändert keine Story-, UI- oder Weltdatei.
 *
 * - Das Spiel kennt dich: echte Uhrzeit, Alt-Tab-Abwesenheit, mitten im Spiel geschlossen,
 *   die eigene Stimme flüstert in Akt 3/4 von hinten, neuer Durchgang nach einem Ende, und
 *   "Woher weiß er das?"-Sätze (Akku, Kopfhörer, zweiter Bildschirm, Blinzeln, Lächeln …, facts.ts).
 * - Zählt pro Durchgang Blinzeln, Augen zu, Wegschauen, Schreie … (stats.ts); Ereignis 'extras:stats'
 *   beim Ende und Service 'playerStats' für die Statistik.
 * - Andenken: Webcam-Standbilder in Schreckmomenten (nur Arbeitsspeicher), Album nach dem Ende.
 * - Titel: "zuletzt gesehen", ein Satz flackert durch (nach Abbruch oder Ende).
 */
import { getLang } from '../i18n/lang';
import { defineModule, type GameContext } from '@core';
import { clock, duration, timeKey, tx, type ExtraKey, type Lang } from './lines';
import { MetaStore, type EndingId } from './meta';
import { Keepsake, caption, grabFrom, showAlbum, stamp } from './keepsake';
import { TitleOverlay } from './title';
import { injectCss } from './styles';
import { StatsTracker, emptyStats, sanitizeStats, type RunStats } from './stats';
import { nextFact, probeDevice, type DeviceProbe } from './facts';

export type { RunStats } from './stats';

declare module '@core/events' {
  interface GameEvents {
    /** Per-run numbers (blinks, eyes closed, screams, …) once an ending is reached; for the end statistics. */
    'extras:stats': { stats: RunStats; ending: string | null };
  }
}
declare module '@core/types' {
  interface Services {
    /** Heimlich aufgenommene Standbilder dieses Durchlaufs, mit Beschriftung. Nur im Arbeitsspeicher. */
    andenken: { shots(max: number): { canvas: HTMLCanvasElement; label: string }[] };
    /** Live per-run numbers measured by camera/mic (copy). */
    playerStats: { snapshot(): RunStats };
  }
}

const PLAY_ACTS = new Set(['act1', 'act2', 'act3', 'act4']);
const DARK_ACTS = new Set(['act2', 'act3', 'act4']);


function storage(): Storage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export interface ExtrasDebug { meta: MetaStore; keepsake: Keepsake; stats(): RunStats; fact(): boolean; album(): Promise<void>; say(key: ExtraKey, vars?: Record<string, string | number>): void }

export default defineModule({
  id: 'extras',
  priority: 70,
  init(ctx: GameContext) {
    injectCss();
    const lang = (): Lang => getLang();
    const meta = new MetaStore(storage());
    const keepsake = new Keepsake(() => grabFrom(ctx.sensors.cameraSource?.getVideo?.()));
    ctx.services.provide('andenken', { shots: (max) => keepsake.album(max).map((s, i, all) => ({ canvas: s.canvas, label: `${stamp(lang(), s.at)}  ${caption(lang(), s, i === all.length - 1)}` })) });
    const title = new TitleOverlay(meta, lang);
    const realNow = () => Date.now();
    /** Last play time from an earlier session, read before this session overwrites it. */
    const previousVisit = meta.data.lastPlayed;

    // ------------------------------------------------------------ per-run numbers
    const loadStats = (): RunStats => {
      const mods = ctx.save.data.modules as Record<string, unknown>;
      const raw = (mods.extras as { stats?: unknown } | undefined)?.stats;
      const st = sanitizeStats(raw, realNow());
      mods.extras = { stats: st };
      return st;
    };
    const tracker = new StatsTracker(loadStats());
    ctx.services.provide('playerStats', { snapshot: () => ({ ...tracker.s }) });
    ctx.bus.on('sensor:blink', () => tracker.blink());
    ctx.bus.on('sensor:scream', () => tracker.scream());
    let device: DeviceProbe | null = null;

    // ------------------------------------------------------------ speaking
    let storyBusyUntil = 0, mechanics = 0;
    ctx.bus.on('story:line', ({ seconds }) => { storyBusyUntil = Math.max(storyBusyUntil, realNow() + seconds * 1000 + 600); });

    /** Eine Story-Szene läuft gerade und will Ruhe. Die Cues tragen den Namen der Szene: 'situation.on:platz' / 'situation.off:platz'. */
    let situation = false;
    /** Nachts nur, wenn der Spieler einfach irgendwohin geht und seit ein paar Sekunden niemand geredet hat. Sonst platzt der Satz in eine Szene. */
    let strolling = false;
    ctx.bus.on('story:goal', (g) => { strolling = !g.clear && g.kind === 'go' && !g.sense && !g.rule; });
    const CALM_MS = 3000;
    const interrupts = () => DARK_ACTS.has(ctx.director.act) && (!strolling || mechanics > 0 || realNow() < storyBusyUntil + CALM_MS);
    const busy = () => situation || interrupts() || realNow() < storyBusyUntil || ctx.time.paused || ctx.services.tryGet('ui')?.isMenuOpen();

    function speakNow(key: ExtraKey, vars: Record<string, string | number> = {}): void {
      const text = tx(lang(), key, vars);
      const seconds = Math.max(1.8, text.split(/\s+/).length * 0.38 + 0.5);
      storyBusyUntil = realNow() + seconds * 1000 + 400;
      const voice = key === 'fact.headphones.brand' ? 'fact.headphones' : key; // derselbe Satz, nur die Marke steht dabei
      ctx.bus.emit('story:line', { id: `extra.${voice}`, speaker: 'NACHHALL', text, seconds });
      if (ctx.settings.dialogSubtitles !== false) ctx.services.tryGet('ui')?.subtitle(text, { speaker: '???', duration: seconds + 0.8 });
    }

    /** Say a line when nothing else is speaking (waits up to `patience` s, else drops it). */
    function say(key: ExtraKey, vars: Record<string, string | number> = {}, delay = 0, patience = 30, when: () => boolean = () => true): void {
      const deadline = realNow() + (delay + patience) * 1000;
      const tryIt = () => {
        if (!PLAY_ACTS.has(ctx.director.act)) return;
        if (busy()) { if (realNow() < deadline) setTimeout(tryIt, 1000); return; }
        if (!when()) return;
        speakNow(key, vars);
      };
      setTimeout(tryIt, delay * 1000);
    }

    // ------------------------------------------------------------ runs, coming back
    ctx.bus.on('game:start', ({ newGame }) => {
      const left = meta.takeAbandoned();
      if (newGame) {
        tracker.s = emptyStats(realNow());
        (ctx.save.data.modules as Record<string, unknown>).extras = { stats: tracker.s };
        keepsake.wipe();
        meta.newRun();
        const back = meta.returnLine();
        if (back) say(back, {}, 28, 40, () => ctx.director.act === 'act1');
      } else {
        tracker.s = loadStats();
      }
      if (!newGame && left) {
        say('back', { dur: duration(lang(), realNow() - left.at) }, 6, 120);
      }
      meta.touch(realNow());
    });

    // closing the window mid-game is remembered
    const onLeave = () => {
      if (PLAY_ACTS.has(ctx.director.act)) meta.leave(realNow(), ctx.director.act);
    };
    if (typeof window !== 'undefined') window.addEventListener('pagehide', onLeave);
    let touchAcc = 0;

    // ------------------------------------------------------------ real clock
    ctx.bus.on('act:change', ({ to }) => {
      if (to === 'act2' && !ctx.flags.get('x_time_said')) {
        ctx.flags.set('x_time_said', true);
        const d = new Date();
        say(timeKey(d.getHours()), { time: clock(lang(), d) }, 45, 180, () => ctx.director.act === 'act2');
      }
      if (to === 'act1') scheduleBefore();
      if (to === 'act2') void probeDevice().then((d) => { device = d; }).catch(() => {});
    });

    // ------------------------------------------------------------ alt-tab / away
    let hiddenAt = -1, lastAway = -1e9;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!DARK_ACTS.has(ctx.director.act)) { hiddenAt = -1; return; }
        if (document.hidden) { hiddenAt = realNow(); return; }
        if (hiddenAt < 0) return;
        const gone = realNow() - hiddenAt;
        hiddenAt = -1;
        tracker.away(gone / 1000);
        const n = Number(ctx.flags.get('x_away', 0));
        if (gone < 4000 || n >= 3 || realNow() - lastAway < 60000) return;
        lastAway = realNow();
        ctx.flags.set('x_away', n + 1);
        const key: ExtraKey = n === 0 ? 'away.1' : n === 1 ? 'away.2' : 'away.3';
        // after the pause menu is closed again
        say(key, { n: Math.round(gone / 1000) }, 1.5, 300, () => { ctx.completeness.give('give.left', 2); return true; });
      });
    }

    // ------------------------------------------------------------ keepsake photos
    const canSnap = () => ctx.sensors.cameraLive && !ctx.settings.streamerMode && !!ctx.sensors.cameraSource?.getVideo?.();
    const snap = (kind: Parameters<Keepsake['take']>[0], score: number, afterMs: number, cond: () => boolean = () => true) => {
      if (!canSnap()) return;
      setTimeout(() => {
        const cam = ctx.sensors.camera;
        if (!canSnap() || cam.covered || !cam.faceVisible || !cond()) return;
        keepsake.take(kind, score);
      }, afterMs);
    };
    function scheduleBefore(): void {
      // a happy picture early in act 1, for contrast
      let tries = 0;
      const tryIt = () => {
        if (keepsake.has('before') || ctx.director.act !== 'act1' || tries++ > 30) return;
        const cam = ctx.sensors.camera;
        if (canSnap() && cam.faceVisible && !cam.covered && (cam.smiling || tries > 8)) { keepsake.take('before', 0); return; }
        setTimeout(tryIt, 3000);
      };
      setTimeout(tryIt, 15000);
    }
    ctx.bus.on('phase:change', () => { mechanics = 0; situation = false; strolling = false; });
    ctx.bus.on('story:cue', ({ id }) => {
      const name = id.split(':')[0];
      if (name === 'situation.on') situation = true;
      else if (name === 'situation.off') situation = false;
    });
    ctx.bus.on('horror:event' as never, ((e: { type: string; id?: string; state?: string; intensity?: number; active?: boolean; reason?: string }) => {
      if (e.type === 'mechanic') mechanics = Math.max(0, mechanics + (e.state === 'started' ? 1 : -1));
      if (e.type === 'shock') snap('shock', 0.5 + (e.intensity ?? 0.5), 320);
      else if (e.type === 'lockdown' && e.active) snap('lockdown', 1.2, 600);
      else if (e.type === 'mechanic' && e.state === 'started' && e.id === 'blind_phase') snap('blind', 1.1, 5000, () => ctx.sensors.camera.eyesClosed);
    }) as never);
    ctx.bus.on('horror:scare', ({ intensity }) => snap('shock', 0.5 + intensity, 320));
    ctx.bus.on('sensor:scream', () => snap('scream', 1.3, 200));

    // ------------------------------------------------------------ endings
    ctx.bus.on('story:ending', ({ id, holds }) => {
      meta.ending(id as EndingId);
      ctx.bus.emit('extras:stats', { stats: { ...tracker.s }, ending: id });
      const shots = keepsake.album(9);
      if (shots.length >= 2) {
        const shown = new Promise<void>((done) => setTimeout(() => { showAlbum(lang(), shots).then(done, done); }, 700));
        if (holds) holds.push(shown); else void shown;
      }
    });

    // ------------------------------------------------------------ title screen memory
    ctx.bus.on('phase:change', ({ to }) => { if (to === 'boot.title') title.show(); else title.hide(); });
    if (ctx.director.current === 'boot.title') title.show();

    // ------------------------------------------------------------ "woher weiß er das?"
    let factIn = 120 + Math.random() * 60;
    function sayFact(): boolean {
      if (busy() || mechanics > 0) return false;
      const f = nextFact({
        lang: lang(), act: ctx.director.act, live: ctx.sensors.cameraLive, now: new Date(), device,
        stats: tracker.s, previousVisit, said: (k) => !!ctx.flags.get(`x_${k}`),
      });
      if (!f) return false;
      ctx.flags.set(`x_${f.key}`, true);
      speakNow(f.key, f.vars);
      return true;
    }

    tick = (dt: number) => {
      touchAcc += dt;
      if (PLAY_ACTS.has(ctx.director.act)) {
        const cam = ctx.sensors.camera, mic = ctx.sensors.mic;
        // Ohne Kamera zählt nur die Stimme: Tastendrücke sind kein Lächeln.
        const seen = ctx.sensors.cameraLive;
        tracker.frame({
          live: ctx.sensors.mode === 'live', act: ctx.director.act, dt,
          eyesClosed: seen && cam.eyesClosed, lookingAway: seen && cam.lookingAway, smiling: seen && cam.smiling, faceVisible: !seen || cam.faceVisible,
          covered: seen && cam.covered, faceCount: seen ? cam.faceCount : 1, db: mic.db,
        });
      }
      if (DARK_ACTS.has(ctx.director.act)) {
        factIn -= dt;
        if (factIn <= 0) {
          const n = Number(ctx.flags.get('x_facts', 0));
          if (n < 7 && sayFact()) { ctx.flags.set('x_facts', n + 1); factIn = 150 + Math.random() * 120; }
          else factIn = 3; // auf den nächsten ruhigen Moment warten
        }
      }
      if (touchAcc > 60) { touchAcc = 0; if (PLAY_ACTS.has(ctx.director.act)) meta.touch(realNow()); }
    };

    if (ctx.debug && typeof window !== 'undefined') {
      (window as unknown as { __extras: ExtrasDebug }).__extras = {
        meta, keepsake, stats: () => ({ ...tracker.s }), fact: () => sayFact(),
        album: () => showAlbum(lang(), keepsake.album(9)),
        say: (key, vars) => speakNow(key, vars),
      };
    }
  },
  update(dt) { tick?.(dt); },
});

let tick: ((dt: number) => void) | null = null;
