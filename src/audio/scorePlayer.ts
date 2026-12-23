import type { AudioEngine } from './engine';

export interface ScoreOpts {
  /** Einblenden in Sekunden. */
  fade?: number;
  volume?: number;
  /** Pegel des Raumtons, solange das Stück läuft (0..1). */
  room?: number;
}

/** Einmalige Stücke für Einleitung, Enden und Abspann (tools/sound/stuecke.py). Solange eins läuft, schweigt die übrige Musik. */
export class ScorePlayer {
  private now: { name: string; src: AudioBufferSourceNode; gain: GainNode; volume: number; start: number } | null = null;
  private turn = 0;

  constructor(private engine: AudioEngine) {}

  /** Sekunde im Stück, null wenn keins läuft. Folgt der Audio-Uhr und steht deshalb in der Pause. */
  get time(): number | null {
    return this.now ? Math.max(0, this.engine.ctx.currentTime - this.now.start) : null;
  }

  /** Was gerade läuft. */
  get name(): string | null { return this.now?.name ?? null; }

  /**
   * Der Ton „hängt“: Ein Splitter wiederholt sich kurz, dann ist es ganz still. Ab Sekunde `until` des Stücks ist es wieder da,
   * als wäre nichts gewesen (es lief stumm weiter).
   */
  jam(until: number, room: number): void {
    const n = this.now;
    if (!n) return;
    const ctx = this.engine.ctx, t = ctx.currentTime, at = t - n.start;
    n.gain.gain.cancelScheduledValues(t);
    n.gain.gain.setTargetAtTime(0, t, 0.003);
    n.gain.gain.setTargetAtTime(n.volume, n.start + Math.max(at + 1, until), 0.5);
    const stuck = ctx.createBufferSource(), g = ctx.createGain();
    stuck.buffer = n.src.buffer;
    stuck.loop = true;
    stuck.loopStart = Math.max(0, at - 0.09);
    stuck.loopEnd = Math.max(0.09, at);
    g.gain.setValueAtTime(n.volume * 1.4, t);
    g.gain.setValueAtTime(0, t + 0.72);
    stuck.connect(g).connect(this.engine.buses.music.input);
    stuck.start(t, stuck.loopStart);
    stuck.stop(t + 0.75);
    stuck.onended = () => g.disconnect();
    this.engine.ambience.setCover(0);
    this.engine.clock.after((until - at) * 1000, () => { if (this.now === n) this.engine.ambience.setCover(room); });
  }

  prepare(name: string): Promise<boolean> {
    return this.engine.samples.score(name).then((b) => b !== null);
  }

  async play(name: string, o: ScoreOpts = {}): Promise<boolean> {
    this.stop(0.2);
    const turn = ++this.turn;
    this.engine.cover(true, o.room ?? 0.25);
    this.engine.endStill(0.05);
    const buffer = await this.engine.samples.score(name);
    if (turn !== this.turn) return false; // inzwischen gestoppt oder etwas anderes gestartet
    if (!buffer || this.engine.ctx.state !== 'running') { this.engine.cover(false); return false; }
    const ctx = this.engine.ctx, t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(o.volume ?? 1, t + Math.max(0.01, o.fade ?? 0.05));
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(gain).connect(this.engine.buses.music.input);
    src.start(t);
    const mine = { name, src, gain, volume: o.volume ?? 1, start: t };
    this.now = mine;
    src.onended = () => {
      gain.disconnect();
      if (this.now !== mine) return;
      this.now = null;
      this.engine.cover(false);
    };
    return true;
  }

  stop(fade = 1): void {
    this.turn++;
    const n = this.now;
    this.now = null;
    this.engine.cover(false);
    if (!n) return;
    const t = this.engine.ctx.currentTime;
    n.gain.gain.cancelScheduledValues(t);
    n.gain.gain.setTargetAtTime(0, t, Math.max(0.01, fade / 3));
    n.src.stop(t + fade * 1.5 + 0.05);
  }
}
