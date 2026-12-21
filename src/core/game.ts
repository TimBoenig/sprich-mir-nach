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
    this.wireFlow();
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
    const realDt = Math.min(0.1, Math.max(0, (t - this.last) / 1000));
    this.last = t;
    time.realDt = realDt;
    time.realNow += realDt;
    time.frame++;
    const dt = time.paused ? 0 : realDt * time.scale;
    time.dt = dt;

    ctx.sensors.update(realDt);
    ctx.recorder.update(realDt, time.realNow, ctx.director.current, ctx.sensors);

    if (!time.paused) {
      time.now += dt;
      ctx.save.data.stats.playTime += dt;
      ctx.timers.update(dt);
      ctx.director.update(dt);
      for (const m of this.modules) {
        if (!m.update) continue;
        try { m.update(dt, ctx); } catch (e) { console.error(`[game] ${m.id}.update`, e); }
      }
      const world = ctx.services.get('world');
      ctx.player.update(dt, ctx.input, ctx.settings, world.getColliders(), world.getFloorHeight?.bind(world));
      ctx.interaction.update(ctx);
      for (const m of this.modules) {
        if (!m.lateUpdate) continue;
        try { m.lateUpdate(dt, ctx); } catch (e) { console.error(`[game] ${m.id}.lateUpdate`, e); }
      }
    }
    this.syncPointer();
    // P öffnet die Pause auch bei gesperrter Maus (Esc gibt der Browser selbst frei).
    if (ctx.input.enabled && ctx.input.wasKeyPressed('KeyP') && ctx.input.locked) ctx.unlockPointer();
    if (ctx.debug && ctx.input.wasKeyPressed('F2')) ctx.director.advance();
    this.debugOverlay?.update();
    this.keyHelp?.update();
    ctx.render.render(dt);
    ctx.input.endFrame();
  };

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
    const target = (!newGame && ctx.save.data.checkpoint && ctx.director.has(ctx.save.data.checkpoint)) ? ctx.save.data.checkpoint : FIRST_STORY_PHASE;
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
