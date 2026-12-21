/**
 * Game bootstrap + main loop.
 * Frame order: input -> sensors (real time) -> recorder -> [if not paused: timers -> director -> modules.update
 * -> player -> interaction -> modules.lateUpdate] -> render -> input.endFrame
 */
import * as THREE from 'three';
import { getLang } from '../i18n/lang';
import { Completeness } from './completeness';
import { Director } from './director';
import { EventBus } from './events';
import { Input } from './input';
import { InteractionSystem } from './interaction';
import { PlayerController } from './player';
import { Recorder } from './recorder';
import { RenderHost } from './render';
import { Flags, SaveManager } from './save';
import { Scheduler } from './scheduler';
import { SensorHub } from './sensors';
import { ServiceRegistry } from './services';
import type { GameContext, GameTime } from './context';
import type { GameModule } from './types';
import { installStubs } from './stubs';
import { registerBootPhases, FIRST_STORY_PHASE } from './boot';
import { DebugOverlay, MockKeyHelp } from './debug';
import { runOptIn } from './boot';
import { CrashGuard } from './crash';
import { AutoQuality } from './quality';

/** So lange (und mindestens so viele Bilder) darf ein Kernteil am Stück scheitern, bevor der Neustart kommt. */
const FATAL_SECONDS = 2;
const FATAL_FRAMES = 8;
/** So lange darf die Grafikkarte weg sein (Treiber-Neustart dauert meist ein, zwei Sekunden). */
const CONTEXT_TIMEOUT_MS = 8000;

export interface GameOptions {
  container: HTMLElement;
  uiRoot: HTMLElement;
  modules: GameModule[];
  /** URL search params for dev: ?phase=act2.blind&mock=1&debug=1&fresh=1 */
  params?: URLSearchParams;
}

export class Game {
  readonly ctx: GameContext;
  private modules: GameModule[] = [];
  private last = 0;
  private running = false;
  private debugOverlay: DebugOverlay | null = null;
  private keyHelp: MockKeyHelp | null = null;
  private startPhaseOverride: string | null = null;
  readonly crash = new CrashGuard();
  private auto: AutoQuality;
  private failures = new Map<string, { row: number; since: number; total: number; fatal: boolean }>();

  constructor(private opts: GameOptions) {
    const bus = new EventBus();
    const input = new Input();
    const render = new RenderHost(opts.container);
    const save = new SaveManager(bus);
    const params = opts.params ?? new URLSearchParams();
    if (params.has('fresh')) { save.reset(true); }
    save.load();
    const sensors = new SensorHub(bus, input);
    const time: GameTime = { now: 0, dt: 0, realNow: 0, realDt: 0, scale: 1, paused: false, frame: 0 };
    const director = new Director();
    const timers = new Scheduler();
    const player = new PlayerController(render.camera);
    const recorder = new Recorder();
    const services = new ServiceRegistry();
    const game = this;

    const ctx: GameContext = {
      bus, director, timers, input, player, sensors, save, render, recorder, time, services,
      interaction: new InteractionSystem(),
      flags: new Flags(save, bus),
      completeness: null as unknown as Completeness,
      get settings() { return save.settings; },
      debug: params.has('debug') || save.settings.debug || import.meta.env?.DEV === true,
      pause(reason) {
        if (time.paused) return;
        time.paused = true;
        bus.emit('game:pause', { reason });
      },
      resume() {
        if (!time.paused) return;
        time.paused = false;
        bus.emit('game:resume', {});
      },
      lockPointer() {
        const c = render.canvas;
        if (document.pointerLockElement !== c) {
          try {
            const p = c.requestPointerLock() as unknown as Promise<void> | undefined;
            p?.catch?.(() => {});
          } catch { /* not allowed without gesture */ }
        }
      },
      unlockPointer() {
        if (document.pointerLockElement) document.exitPointerLock();
      },
      killPlayer(cause, explanation) { game.handleDeath(cause, explanation); },
      respawn() { game.respawn(); },
      startGame(newGame) { game.startGame(newGame); },
    };
    ctx.completeness = new Completeness(ctx.flags, bus, () => save.settings, () => time.realNow * 1000);
    this.ctx = ctx;
    director.attach(ctx);
    sensors.devOverrides = ctx.debug;
    if (params.get('mock') === '1') { sensors.setMode('mock'); }
    this.startPhaseOverride = params.get('phase');
    input.attach(window, render.canvas);
    bus.onAny((type) => recorder.mark(type));
    this.modules = [...opts.modules].sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50));
    (window as unknown as { __game?: GameContext }).__game = ctx;
    if (ctx.debug) this.debugOverlay = new DebugOverlay(ctx, opts.uiRoot);
    this.keyHelp = new MockKeyHelp(ctx, opts.uiRoot);
    this.auto = new AutoQuality(ctx.settings.graphicsAuto);
    this.applyQuality();
    const gpu = render.gpuName();
    this.crash.info = () => `Grafik: ${gpu} · Stufe ${render.quality} · ${render.width}x${render.height} @${window.devicePixelRatio}\nBrowser: ${navigator.userAgent}`;
    this.wireFlow();
    this.wireRecovery();
  }

  async start(): Promise<void> {
    const ctx = this.ctx;
    installStubs(ctx, this.opts.uiRoot);
    registerBootPhases(ctx);
    for (const m of this.modules) {
      try {
        await m.init(ctx);
        console.info(`[game] module "${m.id}" ready`);
      } catch (e) {
        console.error(`[game] module "${m.id}" failed to init`, e);
      }
    }
    if (ctx.sensors.mode === 'live' && ctx.settings.sensorMode === 'mock') ctx.sensors.setMode('mock');
    ctx.bus.emit('game:ready', {});
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
    const jump = this.startPhaseOverride;
    if (jump && ctx.director.has(jump)) {
      // dev jump: skip menus, mock sensors unless live already chosen
      if (!ctx.settings.sensorConsent) ctx.sensors.setMode('mock');
      this.teleportToPhase(jump);
      ctx.bus.emit('game:start', { newGame: false });
      ctx.input.enabled = true;
      ctx.director.goto(jump);
    } else if (this.offerResume()) {
      // Tafel ist offen, weiter geht es per Klick
    } else {
      if (jump) console.warn(`[game] ?phase=${jump} unknown`);
      ctx.director.goto('boot.title');
    }
  }

  private frame = (t: number): void => {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    const ctx = this.ctx;
    const time = ctx.time;
    const rawDt = Math.max(0, (t - this.last) / 1000);
    const realDt = Math.min(0.1, rawDt);
    this.last = t;
    this.measure(rawDt);
    time.realDt = realDt;
    time.realNow += realDt;
    time.frame++;
    const dt = time.paused ? 0 : realDt * time.scale;
    time.dt = dt;

    this.guard('sensors', () => {
      ctx.sensors.update(realDt);
      ctx.recorder.update(realDt, time.realNow, ctx.director.current, ctx.sensors);
    }, true);

    if (!time.paused) {
      time.now += dt;
      ctx.save.data.stats.playTime += dt;
      ctx.timers.update(dt);
      ctx.director.update(dt);
      for (const m of this.modules) {
        if (!m.update) continue;
        this.guard(`${m.id}.update`, () => m.update!(dt, ctx));
      }
      this.guard('player', () => {
        const world = ctx.services.get('world');
        ctx.player.update(dt, ctx.input, ctx.settings, world.getColliders(), world.getFloorHeight?.bind(world));
      }, true);
      this.guard('interaction', () => ctx.interaction.update(ctx), true);
      for (const m of this.modules) {
        if (!m.lateUpdate) continue;
        this.guard(`${m.id}.lateUpdate`, () => m.lateUpdate!(dt, ctx));
      }
    }
    if (!this.crash.open) this.syncPointer();
    // P öffnet die Pause auch bei gesperrter Maus (Esc gibt der Browser selbst frei).
    if (ctx.input.enabled && ctx.input.wasKeyPressed('KeyP') && ctx.input.locked) ctx.unlockPointer();
    if (ctx.debug && ctx.input.wasKeyPressed('F2')) ctx.director.advance();
    this.debugOverlay?.update();
    this.keyHelp?.update();
    this.guard('render', () => ctx.render.render(dt), true);
    ctx.input.endFrame();
  };

  /**
   * Führt einen Teil des Bildes aus, ohne dass ein Fehler die übrigen Teile mitreißt.
   * Meldet nur den ersten und jeden 600. Fehler (sonst läuft die Konsole voll). Ein Kernteil,
   * der dauerhaft scheitert, würde ein stehendes Spiel bedeuten: dann kommt die Neustart-Tafel.
   */
  private guard(name: string, fn: () => void, core = false): void {
    const f = this.failures.get(name);
    try {
      fn();
      if (f) f.row = 0;
    } catch (e) {
      const n = f ?? { row: 0, since: 0, total: 0, fatal: false };
      this.failures.set(name, n);
      if (n.row++ === 0) n.since = this.last;
      if (n.total++ % 600 === 0) { console.error(`[game] ${name}`, e); this.crash.note(name, e); }
      if (core && !n.fatal && n.row >= FATAL_FRAMES && this.last - n.since > FATAL_SECONDS * 1000) {
        n.fatal = true;
        this.abort('loop', e);
      }
    }
  }

  private applyQuality(): void {
    const { ctx } = this;
    const level = ctx.settings.graphics === 'auto' ? this.auto.level : ctx.settings.graphics;
    if (level === ctx.render.quality) return;
    ctx.render.setQuality(level);
    ctx.bus.emit('graphics:quality', { level });
  }

  private measure(rawDt: number): void {
    const { ctx } = this;
    if (ctx.settings.graphics !== 'auto' || ctx.time.paused || ctx.director.act === 'boot' || ctx.render.contextLost) return;
    const level = this.auto.frame(rawDt);
    if (!level) return;
    console.info(`[game] Grafik-Automatik: ${level}`);
    ctx.save.updateSettings({ graphicsAuto: level }); // löst settings:change und damit applyQuality aus
  }

  private abort(reason: 'graphics' | 'loop' | 'story', err: unknown, resume?: () => void): void {
    const { ctx } = this;
    ctx.pause('crash');
    ctx.input.enabled = false;
    this.crash.fatal(reason, err, resume);
  }

  /** Grafik-Aussetzer, hängende Story und Sitzungsende. */
  private wireRecovery(): void {
    const { ctx } = this;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pausedHere = false;
    ctx.render.onContextLost = () => {
      this.crash.note('graphics', 'WebGL context lost');
      pausedHere = !ctx.time.paused;
      if (pausedHere) ctx.pause('graphics');
      timer = setTimeout(() => this.abort('graphics', 'WebGL context not restored'), CONTEXT_TIMEOUT_MS);
    };
    ctx.render.onContextRestored = () => {
      clearTimeout(timer);
      if (this.crash.open) return; // Tafel steht schon: der Neustart räumt sauber auf
      this.auto.unsettle();
      if (pausedHere) ctx.resume();
      pausedHere = false;
    };
    ctx.bus.on('phase:change', ({ to, act }) => {
      this.auto.unsettle();
      this.crash.setPhase(act === 'boot' ? null : to);
    });
    ctx.bus.on('game:stuck', ({ phase, error }) => {
      if (ctx.director.current !== phase) return; // der Abschnitt ist schon vorbei
      const again = this.stuckIn === phase;
      this.stuckIn = phase;
      // Zweimal an derselben Stelle: eine Station zurück, sonst dreht sich der Spieler im Kreis.
      if (again && ctx.save.data.checkpoint) ctx.save.autosave(ctx.save.data.checkpoint);
      this.abort('story', error, () => { ctx.timers.cancelAll(); this.startGame(false); });
    });
  }
  private stuckIn: string | null = null;

  /** Nach einem Abbruch direkt „Weiterspielen“ anbieten statt des Titels. */
  private offerResume(): boolean {
    const { ctx } = this;
    const cut = this.crash.takeInterrupted();
    if (!cut || !this.resumePoint()) return false;
    ctx.input.enabled = false;
    this.crash.show(cut.reason, () => {
      void runOptIn(ctx).then(() => this.startGame(false)).catch((e) => { console.error('[game] Weiterspielen', e); ctx.director.goto('boot.title'); });
    }, () => ctx.director.goto('boot.title'));
    return true;
  }

  private resumePoint(): string | null {
    const { resume, checkpoint } = this.ctx.save.data;
    for (const id of [resume, checkpoint]) if (id && this.ctx.director.has(id)) return id;
    return null;
  }

  /** True, solange etwas Klickbares offen ist (Menü, Formular, Minispiel, Mappe, Album, Pause, Titel). */
  private pointerFree(): boolean {
    const ctx = this.ctx;
    return ctx.time.paused || ctx.director.act === 'boot' || !!ctx.services.tryGet('ui')?.isMenuOpen();
  }
  private wasFree = true;
  private needLock = false;
  /**
   * Zentrale Zeigerregel, jedes Bild geprüft: Ist ein Menü oder Overlay offen, wird die Maus sofort freigegeben;
   * schließt es, fängt das Spiel sie wieder ein. So muss kein Menü selbst daran denken.
   */
  private syncPointer(): void {
    if (typeof document === 'undefined') return;
    const ctx = this.ctx;
    const free = this.pointerFree();
    if (free) {
      this.needLock = false;
      if (document.pointerLockElement) document.exitPointerLock?.();
    } else if (this.wasFree) {
      this.needLock = true;
      ctx.lockPointer();
    }
    this.wasFree = free;
  }

  /** Pointer-lock loss during gameplay -> pause menu. */
  private wireFlow(): void {
    const ctx = this.ctx;
    // Lehnt der Browser das Einfangen ab (z. B. kurz nach Esc), holt es die nächste Taste oder der nächste Klick nach.
    const retry = (e: Event): void => {
      if (document.pointerLockElement === ctx.render.canvas) { this.needLock = false; return; }
      if (!this.needLock || this.pointerFree()) return;
      const code = (e as KeyboardEvent).code;
      if (code === 'Escape' || code === 'KeyP') { this.needLock = false; void this.openPause(); return; }
      ctx.lockPointer();
    };
    document.addEventListener('mousedown', retry, true);
    document.addEventListener('keydown', retry, true);
    let wasLocked = false;
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === ctx.render.canvas;
      const ui = ctx.services.tryGet('ui');
      if (wasLocked && !locked && !ctx.time.paused && ctx.director.act !== 'boot' && ui && !ui.isMenuOpen()) {
        void this.openPause();
      }
      wasLocked = locked;
    });
    ctx.bus.on('settings:change', ({ settings }) => {
      // Sprachwechsel: Welt, Schilder und Ziele entstehen in der Startsprache, daher sauber neu starten (Einstellungen sind schon gespeichert).
      if (settings.language !== getLang() && typeof location !== 'undefined' && !ctx.debug) { location.reload(); return; }
      ctx.sensors.devOverrides = ctx.debug || settings.debug;
      this.applyQuality();
    });
  }

  private async openPause(): Promise<void> {
    const ctx = this.ctx;
    ctx.pause('menu');
    ctx.input.enabled = false;
    const res = await ctx.services.get('ui').openMenu('pause');
    ctx.input.enabled = true;
    if (res === 'quit') {
      ctx.save.write();
      ctx.resume();
      ctx.director.goto('boot.title');
      return;
    }
    ctx.resume();
    ctx.lockPointer();
  }

  private teleportToPhase(phaseId: string): void {
    const def = this.ctx.director.get(phaseId);
    const sp = this.ctx.services.get('world').getSpawn(def?.spawn);
    this.ctx.player.teleport(sp.position, sp.yaw);
  }

  startGame(newGame: boolean): void {
    const ctx = this.ctx;
    if (newGame) ctx.save.reset(false);
    ctx.save.data.stats.runs = Math.max(1, ctx.save.data.stats.runs);
    const target = (newGame ? null : this.resumePoint()) ?? FIRST_STORY_PHASE;
    ctx.bus.emit('game:start', { newGame });
    this.teleportToPhase(target);
    ctx.input.enabled = true;
    ctx.resume();
    ctx.lockPointer();
    ctx.director.goto(target);
  }

  private dying = false;
  private async handleDeath(cause: string, explanation: string): Promise<void> {
    const ctx = this.ctx;
    if (this.dying) return;
    this.dying = true;
    ctx.save.data.stats.deaths++;
    ctx.bus.emit('player:death', { cause, explanation });
    ctx.pause('death');
    ctx.input.enabled = false;
    ctx.unlockPointer();
    const replay = ctx.recorder.last(8);
    const res = await ctx.services.get('ui').openMenu('death', { cause, explanation, replay, deaths: ctx.save.data.stats.deaths });
    this.dying = false;
    ctx.input.enabled = true;
    ctx.resume();
    if (res === 'quit') { ctx.director.goto('boot.title'); return; }
    this.respawn();
  }

  respawn(): void {
    const ctx = this.ctx;
    const cp = ctx.save.data.checkpoint && ctx.director.has(ctx.save.data.checkpoint) ? ctx.save.data.checkpoint : FIRST_STORY_PHASE;
    ctx.timers.cancelAll();
    ctx.sensors.resetLoss();
    this.teleportToPhase(cp);
    ctx.bus.emit('player:respawn', { checkpoint: cp });
    ctx.lockPointer();
    ctx.director.goto(cp);
  }

  stop(): void {
    this.running = false;
    for (const m of this.modules) m.dispose?.();
    this.ctx.input.dispose();
    this.ctx.sensors.stopLive();
  }
}

export { THREE };
