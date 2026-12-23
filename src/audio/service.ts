import type { AudioApi, SoundHandle, SoundOptions } from '@core/types';
import { AudioEngine, wake } from './engine';
import type { Scene } from './ambience';
import type { Surface, SfxName } from './sfx';
import type { ShockKind, ShockOpts } from './shocks';
import type { VoiceMode } from './voice';
import type { Speech } from './speech';
import type { Lippen } from '../world/style/lippen';
import { PauseMusic } from './pauseMusic';
import type { ScoreOpts } from './scorePlayer';

const SCENES: readonly string[] = ['outdoor', 'interior', 'corridor', 'basement', 'void'];
const STAGE_BY_ACT = { boot: 0, act1: 0, act2: 0.45, act3: 0.7, act4: 0.88, ending: 0.1 } as const;

const EFFECT_TO_MODE: Record<string, VoiceMode> = {
  plain: 'plain', whisper: 'whisper', reverse: 'reverse', demon: 'demon', stutter: 'stutter', child: 'child',
  ring: 'demon', tape: 'mimic', 'whisper-left': 'whisper', echo: 'mimic', crush: 'stutter', mimic: 'mimic', choir: 'choir',
};

const NOOP_HANDLE: SoundHandle = { stop() {}, setVolume() {}, playing: false };

/**
 * Implementiert `AudioApi` des Kerns und legt die ganze Horror-Steuerung dazu:
 * `setTension`, `shock`, `silence`, `setEyesClosed`, `stalker`, `voice`, `engine`.
 */
export class AudioService implements AudioApi {
  engine: AudioEngine | null = null;
  speech: Speech | null = null;
  surface: Surface = 'wood';
  private pendingTension = 0;
  private pendingScene: Scene | null = null;
  private pendingMusic = true;
  private pendingSoft = false;
  private starting?: Promise<void>;
  /** Woher die Aufnahmen kommen (Pfad der Seite). */
  base = './';

  get context(): AudioContext | null {
    return this.engine?.ctx ?? null;
  }

  /** Aus einer Nutzergeste aufrufen (Klick auf dem Titelbildschirm / Opt-in). */
  async resume(): Promise<void> {
    if (this.held) return;
    if (this.engine) {
      if (this.engine.ctx.state !== 'running') await wake(this.engine.ctx);
      return;
    }
    this.starting ??= (async () => {
      const e = await AudioEngine.create({ base: this.base });
      e.softShocks = this.pendingSoft;
      this.engine = e;
      e.setTension(this.pendingTension, 0);
      if (this.pendingScene) e.ambience.setScene(this.pendingScene, 0.1);
      e.start();
      if (!this.pendingMusic) e.music.setLevel(0, 0);
      this.onReady?.(e);
    })();
    await this.starting;
  }

  onReady?: (e: AudioEngine) => void;

  /** Steht der Ton des Spiels gerade (Pausenmenü)? */
  held = false;
  private pauseMusic: PauseMusic | null = null;
  private pauseVolume = 1;

  /** Pausenmenü: Ton des Spiels anhalten, dafür (mit `music`) die Wartemusik. */
  hold(on: boolean, music = true): void {
    this.held = on;
    this.engine?.hold(on);
    if (on && music && this.engine) {
      this.pauseMusic ??= new PauseMusic(this.base);
      this.pauseMusic.setVolume(this.pauseVolume);
      this.pauseMusic.start();
    } else this.pauseMusic?.stop();
  }

  setPauseVolume(v: number): void { this.pauseVolume = v; this.pauseMusic?.setVolume(v); }

  /** Pegel (dBFS), den das Spiel gerade ausgibt. */
  outputDb(): number { return this.engine?.outputDb() ?? -100; }

  dispose(): void { this.speech?.stop(); this.pauseMusic?.dispose(); this.engine?.dispose(); }

  /** Spricht gerade eine Figur (Aufnahme)? Die Story wartet darauf. */
  voiceBusy(): boolean { return !!this.speech?.busy; }
  voiceLips(): Lippen | null { return this.speech?.lippen() ?? null; }
  echoLips(): Lippen | null { return this.engine?.voice.lippen() ?? null; }
  stopVoice(): void { this.speech?.stop(); }
  /** Wie lange die Stimme für diese Zeile etwa braucht, oder null ohne echte Stimme. */
  voiceEstimate(req: { id: string; text: string; speaker: string; lang: 'de' | 'en' }): number | null {
    return this.speech?.busy ? this.speech.estimate(req) : null;
  }

  // ------------------------------------------------------------ AudioApi

  play(id: string, opts: SoundOptions = {}): SoundHandle | null {
    const e = this.engine;
    if (!e) return null;
    if (this.held) return NOOP_HANDLE; // sonst käme alles auf einmal, wenn es weitergeht
    const p = opts.position;
    id = id.replace(/^sfx:/, '').replace('phone.ring', 'phone_ring');
    let variant: string | undefined;
    if (id.startsWith('hum.')) {
      variant = id.slice(4);
      id = 'morgenlied';
    }
    const dur = e.sfx.play(id as SfxName, {
      variant,
      at: p ? { x: p.x, y: p.y, z: p.z } : undefined,
      gain: opts.volume,
      surface: id === 'footstep' ? this.surface : undefined,
    });
    if (!dur) return NOOP_HANDLE;
    const t0 = performance.now();
    return {
      stop() {},
      setVolume() {},
      get playing() {
        return performance.now() - t0 < dur * 1000;
      },
    };
  }

  /** Story-Cues: Raum-Umschaltung und Sonderfälle. Gibt true zurück, wenn behandelt. */
  cue(id: string): boolean {
    const e = this.engine;
    if (!e) return false;
    if (id === 'safe.enter') { e.setRoom('closet'); e.music.safe = true; e.ambience.setHeartbeat(false); e.duckBuses(0.5, 1); return true; }
    if (id === 'safe.leave') { e.ambience.restore(); e.music.safe = false; e.ambience.setHeartbeat(true); return true; }
    if (id === 'headphones.on') { e.sfx.play('breath_headphones'); return true; }
    if (id === 'headphones.off') { e.setMuffle(0, 0.2); return true; }
    if (id.startsWith('boiler:')) { e.ambience.setSwell(id === 'boiler:quiet' ? 0.2 : 1); return true; }
    // Totenstille vor einem großen Moment: `stille:4` für vier Sekunden, `stille:0` bricht sie ab
    if (id.startsWith('stille:')) { const n = Number(id.slice(7)); if (n > 0) e.still(n, 0.25, true); else e.endStill(); return true; }
    // Die Story lässt den Spieler auf ein Zeichen hören (Der Blick: Gong). Musik und Zufall treten zurück.
    if (id === 'listen.on' || id === 'listen.off') { this.listenCue = id === 'listen.on'; this.onListenCue?.(); return true; }
    // Junas Lied (tools/sound/stuecke.py, `lied`). Der falsche Absturz reißt es vor dem Schlusston ab, danach bringt sie es leise zu Ende.
    if (id === 'juna.song:start') { void e.score.play('mus_lied', { room: 0.15, fade: 0.8 }); return true; }
    if (id === 'fake.crash') { e.score.jam(53.8, 0.15); e.sfx.play('system_error', { delay: 0.95 }); return true; }
    if (id.startsWith('ambience:')) return true; // Szene setzt die Story über setAmbience
    if (id.startsWith('radio.on')) { e.sfx.play('static_burst', { gain: 0.5 }); return true; }
    this.play(id);
    return true;
  }

  /** `id` ist ein Szenenname (outdoor, interior, corridor, basement, void) oder null. */
  setAmbience(id: string | null, fade = 3): void {
    if (id === null) {
      this.pendingScene = 'void';
    } else if (SCENES.includes(id)) {
      this.pendingScene = id as Scene;
    } else return;
    this.engine?.ambience.setScene(this.pendingScene, fade);
  }

  /** `null` = Musik aus, jede andere ID = Musik ein (die Musik ist generativ und folgt der Spannung). */
  setMusic(id: string | null, fade = 2): void {
    this.pendingMusic = id !== null;
    this.engine?.music.setLevel(id === null ? 0 : 1, fade);
  }

  /** Hört der Spieler gerade auf ein Zeichen der Story? */
  listenCue = false;
  onListenCue?: () => void;

  /** Einmaliges Stück (mus_einleitung, mus_ende_*, mus_abspann*) vorladen. */
  prepareScore(name: string): Promise<boolean> {
    return this.engine?.score.prepare(name) ?? Promise.resolve(false);
  }
  /** Spielt es ab. Löst auf, sobald es wirklich läuft; false: nicht abspielbar, dann mit eigener Uhr weitermachen. */
  playScore(name: string, opts?: ScoreOpts): Promise<boolean> {
    return this.engine?.score.play(name, opts) ?? Promise.resolve(false);
  }
  stopScore(fade?: number): void { this.engine?.score.stop(fade); }
  /** Laufende Sekunde des Stücks, null ohne Stück. Steht in der Pause. */
  get scoreTime(): number | null { return this.engine?.score.time ?? null; }

  duck(amount: number, seconds: number): void {
    this.engine?.duckBuses(amount, seconds);
  }

  /** Spielerstimme verfremdet abspielen. `effect`: whisper, reverse, demon, stutter, child, ring, echo, crush, mimic, choir. */
  playBuffer(buffer: AudioBuffer, opts: SoundOptions & { effect?: string } = {}): SoundHandle | null {
    const e = this.engine;
    if (!e) return null;
    const mode = EFFECT_TO_MODE[opts.effect ?? 'mimic'] ?? 'mimic';
    const p = opts.position;
    const ok = e.voice.playBack(
      { mode, gain: opts.volume, sampleRate: buffer.sampleRate, at: p ? { x: p.x, y: p.y, z: p.z } : undefined },
      buffer.getChannelData(0),
    );
    return ok ? NOOP_HANDLE : null;
  }

  // ----------------------------------------------------- Horror-Steuerung

  /** 0 = fröhlich, 1 = Terror. Wirkt auf Musik, Raumklang, Herzschlag, Zufallsgeräusche. */
  setTension(v: number, rampSeconds = 4): void {
    this.pendingTension = v;
    this.engine?.setTension(v, rampSeconds);
  }

  setStage(stage: Parameters<AudioEngine['setStage']>[0], rampSeconds = 6): void {
    this.engine?.setStage(stage, rampSeconds);
  }

  shock(kind: ShockKind, opts?: ShockOpts): Promise<void> {
    return this.engine?.shocks.trigger(kind, opts) ?? Promise.resolve();
  }

  /** Schreck der Horror-Schicht: sucht selbst einen passenden, wechselnden Schlag aus. */
  scare(intensity: number): Promise<void> {
    return this.engine?.shocks.scare(intensity) ?? Promise.resolve();
  }

  /** Einstellung „sanftere Schrecken“. */
  setSoftShocks(on: boolean): void {
    this.pendingSoft = on;
    if (this.engine) this.engine.softShocks = on;
  }

  silence(seconds: number): Promise<void> {
    return this.engine?.silence(seconds) ?? Promise.resolve();
  }

  setEyesClosed(closed: boolean): void {
    this.engine?.setEyesClosed(closed);
  }

  setSurface(s: Surface): void {
    this.surface = s;
  }

  static actTension(act: keyof typeof STAGE_BY_ACT): number {
    return STAGE_BY_ACT[act];
  }
}
