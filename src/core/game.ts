/**
 * Game bootstrap + main loop.
 * Frame order: input -> sensors (real time) -> recorder -> [if not paused: timers -> director -> modules.update
 * -> player -> interaction -> modules.lateUpdate] -> render -> input.endFrame
 */
import * as THREE from 'three';
import { getLang, tr } from '../i18n/lang';
import { Completeness } from './completeness';
import { isDifficulty } from './difficulty';
import { Director } from './director';
import { EventBus } from './events';
import { FACE_BUTTONS, GamepadDriver } from './gamepad';
import { BrowserShell, fullscreenPossible } from './browser';
import { getDesktop } from '../platform/desktop';
import { Input, loadKeyLayout } from './input';
import { InteractionSystem } from './interaction';
import { PlayerController } from './player';
import { Recorder } from './recorder';
import { RenderHost } from './render';
import { Flags, SaveManager } from './save';
import { Scheduler } from './scheduler';
import { CAMERA_KEYS, MOCK_KEYS, SensorHub } from './sensors';
import { ServiceRegistry } from './services';
import type { GameContext, GameTime } from './context';
import type { GameModule } from './types';
import { installStubs } from './stubs';
import { registerBootPhases, FIRST_STORY_PHASE } from './boot';
import { DebugOverlay, KeyEyelids, MockKeyHelp } from './debug';
import { runOptIn } from './boot';
import { CrashGuard } from './crash';
import { AutoQuality, guessLevel, measuredLevel } from './quality';
import { buildName, copyText, TechReport } from './report';
import { loadingAgain, loadingDone, loadingPatience, loadingProgress, nextPaint, whileMoving } from './loading';

/** So lange (und mindestens so viele Bilder) darf ein Kernteil am Stück scheitern, bevor der Neustart kommt. */
const FATAL_SECONDS = 2;
const FATAL_FRAMES = 8;
/** So lange darf das Mikrofon fehlen (es startet sich selbst neu), bevor das Spiel anhält. */
const MIC_GONE_S = 4;
/** So lange stummgeschaltet: die Seite mit der Tonprobe, statt weiter Prozente zu nehmen. */
const MIC_MUTED_S = 20;
/** So lange darf die Grafikkarte weg sein (Treiber-Neustart dauert meist ein, zwei Sekunden). */
const CONTEXT_TIMEOUT_MS = 8000;
/**
 * Der Start wartet auf die Shader, solange es vorangeht. Kommt so lange keiner dazu oder dauert es insgesamt zu lange, geht es ohne den Rest los,
 * und die Grafikkarte übersetzt ihn beim ersten Blick. Zu früh loszulegen hieße auf langsamen Rechnern ein stehendes Bild.
 */
const SHADER_STALL_MS = 20000, SHADER_MAX_MS = 120000;
/** Dauert das Laden länger, sagt die Anzeige, dass es nur beim ersten Mal so ist. */
const PATIENCE_MS = 6000;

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
  private nextFrame = 0;
  private running = false;
  private debugOverlay: DebugOverlay | null = null;
  private keyHelp: MockKeyHelp | null = null;
  private eyelids: KeyEyelids | null = null;
  private startPhaseOverride: string | null = null;
  private pad!: GamepadDriver;
  readonly crash = new CrashGuard();
  private auto: AutoQuality;
  private report: TechReport;
  /** Wann der Abschnitt begann und wie lange der Start gedauert hat, für den Technik-Bericht. */
  private phaseAt = 0;
  private startInfo = '';
  private failures = new Map<string, { row: number; since: number; total: number; fatal: boolean }>();

  constructor(private opts: GameOptions) {
    const bus = new EventBus();
    const input = new Input();
    const render = new RenderHost(opts.container);
    const save = new SaveManager(bus);
    const params = opts.params ?? new URLSearchParams();
    if (params.has('fresh')) { save.reset(true); }
    const wanted = params.get('difficulty');
    if (isDifficulty(wanted)) save.updateSettings({ difficulty: wanted });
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
      gamepad: null as unknown as GamepadDriver,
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
    if (params.get('mock') === '1') { sensors.devMock = true; sensors.setMode('mock'); }
    this.startPhaseOverride = params.get('phase');
    input.attach(window, render.canvas);
    this.pad = new GamepadDriver(input);
    ctx.gamepad = this.pad;
    void loadKeyLayout();
    bus.onAny((type) => recorder.mark(type));
    this.modules = [...opts.modules].sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50));
    (window as unknown as { __game?: GameContext }).__game = ctx;
    if (ctx.debug) this.debugOverlay = new DebugOverlay(ctx, opts.uiRoot);
    this.keyHelp = new MockKeyHelp(ctx, opts.uiRoot);
    this.eyelids = new KeyEyelids(ctx, opts.container);
    this.auto = new AutoQuality(ctx.settings.graphicsFound ?? guessLevel(render.gpuName()), ctx.settings.graphicsScale);
    this.applyQuality();
    const gpu = render.gpuName();
    this.report = new TechReport(`${buildName()} ${gpu}`);
    this.wireReport(gpu);
    this.crash.info = () => `Grafik: ${gpu} · Stufe ${render.quality} · ${render.width}x${render.height} @${window.devicePixelRatio}\nBrowser: ${navigator.userAgent}`;
    if (!getDesktop()) this.wireBrowser();
    this.wireFlow();
    this.wireRecovery();
    this.wireDevices();
  }

  async start(): Promise<void> {
    const ctx = this.ctx;
    installStubs(ctx, this.opts.uiRoot);
    registerBootPhases(ctx);
    loadingProgress(0.68, 5); // der Bau des Hauses rechnet am Stück, die Anzeige läuft derweil auf das Ziel zu
    await nextPaint();
    for (const m of this.modules) {
      try {
        await m.init(ctx);
        console.info(`[game] module "${m.id}" ready`);
      } catch (e) {
        console.error(`[game] module "${m.id}" failed to init`, e);
      }
    }
    loadingProgress(0.7);
    await nextPaint();
    const built = performance.now(), patience = setTimeout(loadingPatience, PATIENCE_MS);
    // Erst hier stellt sich die Kamera an den Startplatz. Sonst würden die Shader für den falschen Blick übersetzt.
    this.guard('player', () => { const w = ctx.services.get('world'); ctx.player.update(0, ctx.input, ctx.settings, w.getColliders(), w.getFloorHeight?.bind(w)); }, true);
    await this.waitShaders(ctx.render.prepare?.(), 0.7, 0.85);
    await this.findLevel();
    const title = performance.now();
    this.startInfo = `Start: Haus nach ${(built / 1000).toFixed(1)} s, Titelbild nach ${(title / 1000).toFixed(1)} s`;
    const jumping = !!this.startPhaseOverride && ctx.director.has(this.startPhaseOverride), behind = !jumping && ctx.render.parallel;
    /** Der Rest läuft hinter dem Menü, wenn der Browser das kann, ohne stehen zu bleiben. */
    const rest = (): Promise<boolean> => this.waitShaders(ctx.render.prepareRest?.(), behind ? 0 : 0.85, 1).then((all) => {
      this.startInfo += `, ganzes Haus nach ${(performance.now() / 1000).toFixed(1)} s${all ? '' : ' (abgebrochen)'}`;
      this.houseReady = null;
      return all;
    });
    if (!behind) await rest();
    clearTimeout(patience);
    loadingProgress(1);
    ctx.bus.emit('game:ready', {});
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
    const jump = this.startPhaseOverride;
    if (jump && ctx.director.has(jump)) {
      // dev jump: skip menus, no hardware
      ctx.sensors.devMock = true;
      ctx.sensors.setMode('mock');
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
    // Erst wegnehmen, wenn das erste Bild steht, sonst blitzt es schwarz.
    void nextPaint().then(loadingDone);
    if (behind) this.houseReady = nextPaint().then(rest);
  }

  /** Läuft, solange der Rest des Hauses hinter dem Menü vorbereitet wird. */
  private houseReady: Promise<unknown> | null = null;

  /** Wartet auf Shader, solange es vorangeht, und schiebt dabei die Ladeanzeige weiter. */
  private async waitShaders(work: Promise<void> | undefined, from: number, to: number): Promise<boolean> {
    try {
      return await whileMoving(work ?? Promise.resolve(), () => {
        const list = (this.ctx.render.renderer.info.programs ?? []) as unknown as { isReady(): boolean }[];
        const ready = list.filter((p) => p.isReady()).length;
        if (list.length) loadingProgress(from + (to - from) * (ready / list.length));
        return ready;
      }, SHADER_STALL_MS, SHADER_MAX_MS);
    } catch (e) { console.warn('[game] Shader vorab übersetzen', e); return false; }
  }

  /** Nur beim allerersten Start: Das Titelbild ein paar Mal zeichnen und an der Zeit ablesen, ob die geratene Stufe passt. */
  private async findLevel(): Promise<void> {
    const { ctx } = this, gl = ctx.render.renderer.getContext(), pixel = new Uint8Array(4), guess = this.auto.level;
    if (ctx.settings.graphics !== 'auto' || ctx.settings.graphicsFound || this.startPhaseOverride) return;
    let best = Infinity;
    try {
      const start = performance.now();
      for (let i = 0; i < 40 && performance.now() - start < 400; i++) {
        const t = performance.now();
        ctx.render.render(0);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // wartet, bis die Grafikkarte wirklich fertig ist
        if (i > 1) best = Math.min(best, performance.now() - t); // die ersten Bilder laden noch
      }
    } catch (e) { console.warn('[game] Grafikstufe messen', e); return; }
    if (best === Infinity) best = 1000;
    const level = measuredLevel(guess, best);
    this.report.note(`Startstufe: ${guess} geraten, Titelbild ${best.toFixed(1)} ms, genommen ${level}`);
    this.auto = new AutoQuality(level);
    ctx.save.updateSettings({ graphicsFound: level, graphicsScale: 1 }); // löst applyQuality aus
    if (level !== guess) await this.waitShaders(ctx.render.prepare?.(), 0.8, 0.85);
  }

  private frame = (t: number): void => {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    const ctx = this.ctx;
    const time = ctx.time;
    // Bildraten-Grenze: zu frühe Bilder auslassen (halbe Millisekunde Spielraum für den Bildschirmtakt).
    const limit = ctx.settings.fpsLimit;
    if (limit > 0) {
      if (t < this.nextFrame - 0.5) return;
      this.nextFrame = Math.max(this.nextFrame + 1000 / limit, t);
    }
    const began = performance.now();
    const rawDt = Math.max(0, (t - this.last) / 1000);
    const realDt = Math.min(0.1, rawDt);
    this.last = t;
    this.measure(rawDt);
    time.realDt = realDt;
    time.realNow += realDt;
    time.frame++;
    const dt = time.paused ? 0 : realDt * time.scale;
    time.dt = dt;

    const menu = this.pointerFree();
    ctx.input.padEngaged = !menu;
    this.pad.faceKeys = ctx.sensors.faceKeys;
    this.guard('gamepad', () => this.pad.update(realDt, menu));
    this.guard('sensors', () => {
      ctx.sensors.update(realDt);
      ctx.recorder.update(realDt, time.realNow, ctx.director.current, ctx.sensors);
      this.watchMic(realDt);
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
    const pauseKeys = ctx.input.getBinding('pause').filter((c) => c !== 'Escape' && ctx.input.wasKeyPressed(c));
    const film = !!ctx.services.tryGet('film')?.playing || !!ctx.services.tryGet('kino')?.playing; // Filme sperren die Steuerung, anhalten geht trotzdem
    if ((ctx.input.enabled || film) && pauseKeys.length && !this.pointerFree()) {
      if (document.pointerLockElement) ctx.unlockPointer(); // öffnet die Pause über pointerlockchange
      else if (ctx.input.device === 'pad') void this.openPause();
    }
    if (ctx.debug && ctx.input.wasKeyPressed('F2')) ctx.director.advance();
    this.debugOverlay?.update();
    this.keyHelp?.update();
    this.eyelids?.update();
    this.guard('render', () => ctx.render.render(dt), true);
    ctx.input.endFrame();
    const now = performance.now();
    if (time.paused || ctx.director.act === 'boot' || ctx.render.contextLost) this.report.gap();
    else this.report.frame(ctx.director.current ?? '-', rawDt * 1000, now - began, (now - this.phaseAt) / 1000);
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
    const scale = ctx.settings.graphics === 'auto' ? this.auto.scale : 1;
    if (scale !== ctx.render.sceneScale) {
      ctx.render.sceneScale = scale;
      ctx.bus.emit('graphics:scale', { scale });
    }
    if (level === ctx.render.quality) return;
    ctx.render.setQuality(level);
    ctx.bus.emit('graphics:quality', { level });
  }

  private measure(rawDt: number): void {
    const { ctx } = this;
    const { graphics, fpsLimit } = ctx.settings;
    if (fpsLimit > 0 && fpsLimit < 45) return; // selbst gewählte Grenze ist kein Ruckeln
    if (graphics !== 'auto' || ctx.time.paused || ctx.director.act === 'boot' || ctx.render.contextLost) return;
    const step = this.auto.frame(rawDt);
    if (!step) return;
    console.info(`[game] Grafik-Automatik: ${step.level}, Auflösung ${step.scale}`);
    this.report.note(`Automatik: ${step.level}, Szene ${Math.round(step.scale * 100)} % in ${ctx.director.current}`);
    ctx.save.updateSettings({ graphicsFound: step.level, graphicsScale: step.scale }); // löst settings:change und damit applyQuality aus
  }

  private wireReport(gpu: string): void {
    const { ctx } = this;
    const text = (): string => {
      const s = ctx.settings, i = ctx.render.renderer.info, nav = navigator as Navigator & { deviceMemory?: number };
      const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
      const errors = [...this.crash.errors], last = this.crash.report();
      if (last && !errors.length) errors.push(...last.split('\n'));
      return this.report.text([
        `Zeit: ${new Date().toISOString()} · Fassung ${buildName()} · ${getDesktop() ? `Desktop (${getDesktop()!.platform})` : 'Browser'} · Abschnitt ${ctx.director.current ?? '-'}`,
        `Grafikkarte: ${gpu}`,
        `Grafik: ${s.graphics} (jetzt ${ctx.render.quality}, Szene ${Math.round(ctx.render.sceneScale * 100)} %, Auflösung ${Math.round(s.renderScale * 100)} %), Bild ${ctx.render.canvas.width}x${ctx.render.canvas.height}, Fenster ${ctx.render.width}x${ctx.render.height} @${window.devicePixelRatio}, Grenze ${s.fpsLimit || 'keine'}`,
        `Rechner: ${nav.hardwareConcurrency ?? '?'} Kerne, ${nav.deviceMemory ? `mindestens ${nav.deviceMemory} GB` : '? GB'}, Spiel belegt ${heap ? `${Math.round(heap / 1048576)} MB` : '?'}`,
        `Jetzt: ${i.programs?.length ?? 0} Shader, ${i.memory.geometries} Formen, ${i.memory.textures} Bilder auf der Karte`,
        this.startInfo,
        `Kamera ${ctx.sensors.isLive('camera') ? 'an' : 'aus'}, Mikro ${ctx.sensors.isLive('mic') ? 'an' : 'aus'}, Sprache ${getLang()}`,
        `Browser: ${nav.userAgent}`,
      ].filter(Boolean), errors);
    };
    this.crash.tech = text;
    ctx.services.provide('report', { text, copy: () => copyText(text()) });
    ctx.bus.on('report:note', ({ text: t }) => this.report.note(t));
    ctx.bus.on('phase:change', () => { this.phaseAt = performance.now(); this.report.save(); });
    window.addEventListener('pagehide', () => this.report.save());
    document.addEventListener('visibilitychange', () => this.report.gap());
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
      void runOptIn(ctx).then((ok) => { if (ok) this.startGame(false); else ctx.director.goto('boot.title'); }).catch((e) => { console.error('[game] Weiterspielen', e); ctx.director.goto('boot.title'); });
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
      if (!ctx.debug && ctx.director.act !== 'boot') this.shell?.enter();
    }
    this.wasFree = free;
  }

  private shell: BrowserShell | null = null;
  /** Nur im Browser: Kürzel und Zoom sperren, Vollbild, Rückfrage beim Schließen. */
  private wireBrowser(): void {
    const { ctx } = this;
    const inGame = (): boolean => ctx.director.act !== 'boot' && !this.crash.open;
    // Im Debug-Modus stört beides nur (Testspieler, Bilder).
    const shell = this.shell = new BrowserShell({
      playing: () => !ctx.debug && inGame() && !this.pointerFree(),
      running: () => !ctx.debug && this.running && inGame(),
      wanted: () => ctx.settings.fullscreen,
      setWanted: (fullscreen) => ctx.save.updateSettings({ fullscreen }),
      onChange: (on, ours) => {
        if (!inGame() || this.pointerFree()) return;
        if (ours) ctx.lockPointer(); // geht beim Wechsel manchmal verloren
        else if (!on) void this.openPause();
      },
    });
    shell.attach();
    if (fullscreenPossible()) ctx.services.provide('browser', shell);
    ctx.bus.on('phase:change', ({ to }) => { if (to === 'boot.optin' && !ctx.debug) void shell.askForKeys(); });
  }

  /** Pointer-lock loss during gameplay -> pause menu. */
  private wireFlow(): void {
    const ctx = this.ctx;
    // Lehnt der Browser das Einfangen ab (z. B. kurz nach Esc), holt es die nächste Taste oder der nächste Klick nach.
    const retry = (e: Event): void => {
      const code = (e as KeyboardEvent).code;
      if (document.pointerLockElement === ctx.render.canvas) {
        this.needLock = false;
        // Mit Tastatursperre gibt der Browser die Maus bei Esc nicht selbst frei: Pause öffnen, Vollbild bleibt.
        if (code === 'Escape' && !this.pointerFree()) {
          e.preventDefault();
          e.stopImmediatePropagation(); // sonst schließt derselbe Tastendruck das Menü gleich wieder
          void this.openPause();
        }
        return;
      }
      if (!this.needLock || this.pointerFree()) return;
      if (code === 'Escape' || ctx.input.getBinding('pause').includes(code)) { this.needLock = false; void this.openPause(); return; }
      ctx.lockPointer();
    };
    document.addEventListener('mousedown', retry, true);
    document.addEventListener('keydown', retry, true);
    let wasLocked = false;
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === ctx.render.canvas;
      const ui = ctx.services.tryGet('ui');
      if (wasLocked && !locked && !ctx.time.paused && ctx.director.act !== 'boot' && ui && !ui.isMenuOpen()) {
        if (this.shell?.switching) this.needLock = true; // nur der Wechsel ins Vollbild, die nächste Eingabe fängt sie wieder
        else void this.openPause();
      }
      wasLocked = locked;
    });
    // Mit Gamepad ist die Maus oft nicht eingefangen: Fensterwechsel oder ein abgezogenes Pad pausieren trotzdem.
    const pauseIfPlaying = (): void => { if (ctx.input.device === 'pad' && ctx.input.enabled && !this.pointerFree()) void this.openPause(); };
    window.addEventListener('blur', pauseIfPlaying);
    this.pad.onDisconnect = () => { pauseIfPlaying(); ctx.services.tryGet('ui')?.notice(tr('Gamepad getrennt.'), 'warn'); };
    const showDevice = (): void => { document.body.classList.toggle('pad', ctx.input.device === 'pad'); };
    ctx.input.onDevice = (device) => { showDevice(); ctx.bus.emit('input:device', { device }); };
    ctx.bus.on('horror:scare', ({ intensity }) => this.pad.rumble(intensity, 180 + intensity * 420));
    this.applySettings();
    ctx.bus.on('settings:change', ({ settings }) => {
      this.applySettings();
      // Sprachwechsel: Welt, Schilder und Ziele entstehen in der Startsprache, daher sauber neu starten (Einstellungen sind schon gespeichert).
      if (settings.language !== getLang() && typeof location !== 'undefined' && !ctx.debug) { this.shell?.leave(); location.reload(); return; }
      ctx.sensors.devOverrides = ctx.debug || settings.debug;
      this.applyQuality();
    });
  }

  /** Mikrofon mitten im Spiel weg (abgezogen, Erlaubnis entzogen): anhalten, bis es wieder da ist. */
  private wireDevices(): void {
    const { ctx } = this;
    ctx.bus.on('sensor:camera', ({ live, reason }) => {
      this.applySettings();
      if (ctx.director.act === 'boot') return;
      if (reason === 'failed') ctx.services.tryGet('ui')?.notice(tr('Kamera weg. Bis sie zurück ist, helfen die Tasten ({key} zeigt sie).', { key: ctx.input.label('help') }), 'warn');
      else if (reason === 'unseen') ctx.services.tryGet('ui')?.notice(tr('Die Kamera findet kein Gesicht. Solange helfen die Tasten ({key} zeigt sie). Licht von vorn hilft ihr.', { key: ctx.input.label('help') }), 'warn');
      else if (live) ctx.services.tryGet('ui')?.notice(tr('Kamera wieder da.'));
    });
    ctx.bus.on('sensor:assist', () => this.applySettings());
    // Einstellungen: Kamera im laufenden Spiel an- oder abschalten.
    let useCamera = ctx.settings.useCamera;
    ctx.bus.on('settings:change', ({ settings }) => {
      if (settings.useCamera === useCamera) return;
      useCamera = settings.useCamera;
      if (ctx.sensors.mode !== 'live' || ctx.director.act === 'boot') return;
      if (useCamera) void ctx.sensors.startCamera(); else ctx.sensors.dropCamera();
    });
  }

  private micGone = 0;
  private micMuted = 0;
  private watchMic(dt: number): void {
    const { ctx } = this;
    const playing = ctx.sensors.mode === 'live' && !!ctx.sensors.micSource && ctx.input.enabled && !this.pointerFree();
    const st = ctx.sensors.mic.status;
    this.micGone = playing && (st === 'denied' || st === 'error' || st === 'off') ? this.micGone + dt : 0;
    // Stumm am Headset: Erst darf die Geschichte darauf reagieren, dann hält das Spiel an, statt endlos zu strafen.
    this.micMuted = playing && ctx.sensors.mic.muted ? this.micMuted + dt : 0;
    if (this.micGone > MIC_GONE_S || this.micMuted > MIC_MUTED_S) {
      const muted = this.micMuted > MIC_MUTED_S;
      this.micMuted = 0; this.micGone = 0; void this.waitForMic(muted); }
  }

  private async waitForMic(muted: boolean): Promise<void> {
    if (this.pausing) return;
    this.pausing = true;
    const { ctx } = this;
    try {
      ctx.pause('mic');
      ctx.input.enabled = false;
      const res = await ctx.services.get('ui').openMenu('micgate', { lost: true, muted });
      ctx.sensors.resetLoss();
      ctx.input.enabled = true;
      if (res !== 'ok') ctx.save.write();
      ctx.resume();
      if (res === 'ok') ctx.lockPointer(); else ctx.director.goto('boot.title');
    } finally { this.pausing = false; }
  }

  private lastScale = 1;
  private lastToggles = '';
  /** Tasten, Vibration und Auflösung aus den Einstellungen übernehmen. */
  private applySettings(): void {
    const { input, settings: s, render } = this.ctx;
    // Ohne Kamera stehen deren Ersatz-Tasten fest; eigene Tasten, die sie verdecken, ruhen so lange.
    const { sensors } = this.ctx;
    const taken = new Set<string>(sensors.mode === 'mock' ? Object.values(MOCK_KEYS) : !sensors.faceKeys && s.useCamera ? [] : CAMERA_KEYS);
    input.applyBindings(Object.fromEntries(Object.entries(s.keyBindings ?? {}).filter(([, c]) => !taken.has(c))), Object.fromEntries(Object.entries(s.padBindings ?? {}).filter(([, c]) => !taken.size || !FACE_BUTTONS.includes(c))));
    this.pad.vibration = s.padVibration;
    this.pad.dead = Math.min(0.4, Math.max(0.05, Number(s.padDeadzone) || 0.18));
    this.pad.swapSticks = !!s.padSwapSticks;
    const toggles = `${!!s.toggleRun},${!!s.toggleCrouch}`;
    if (toggles !== this.lastToggles) { this.lastToggles = toggles; input.setToggles(!!s.toggleRun, !!s.toggleCrouch); }
    const scale = Math.min(1, Math.max(0.5, Number(s.renderScale) || 1));
    if (scale !== this.lastScale) { this.lastScale = scale; render.setRenderScale(scale); }
  }

  private pausing = false;
  private async openPause(): Promise<void> {
    if (this.pausing) return;
    this.pausing = true;
    try { await this.runPause(); } finally { this.pausing = false; }
  }
  private async runPause(): Promise<void> {
    const ctx = this.ctx;
    ctx.pause('menu');
    const was = ctx.input.enabled;
    ctx.input.enabled = false;
    const res = await ctx.services.get('ui').openMenu('pause');
    ctx.input.enabled = was || res === 'quit' || res === 'retry';
    if (res === 'quit') {
      ctx.save.write();
      ctx.resume();
      ctx.director.goto('boot.title');
      return;
    }
    ctx.resume();
    // Vom letzten Speicherpunkt: derselbe Weg wie nach einem Scheitern, nur ohne Strafe.
    if (res === 'retry') { this.respawn(); return; }
    ctx.lockPointer();
  }

  private teleportToPhase(phaseId: string): void {
    const def = this.ctx.director.get(phaseId);
    const sp = this.ctx.services.get('world').getSpawn(def?.spawn);
    this.ctx.player.teleport(sp.position, sp.yaw);
  }

  private starting = false;
  startGame(newGame: boolean): void {
    const ctx = this.ctx;
    if (this.houseReady) { // schneller geklickt, als das Haus fertig wurde
      if (this.starting) return;
      this.starting = true;
      loadingAgain();
      void this.houseReady.finally(() => { this.starting = false; this.houseReady = null; this.startGame(newGame); void nextPaint().then(loadingDone); });
      return;
    }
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
    this.shell?.dispose();
    this.ctx.input.dispose();
    this.ctx.sensors.stopLive();
  }
}

export { THREE };
