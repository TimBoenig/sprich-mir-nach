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
  private now: { src: AudioBufferSourceNode; gain: GainNode; start: number } | null = null;
  private turn = 0;

  constructor(private engine: AudioEngine) {}

  /** Sekunde im Stück, null wenn keins läuft. Folgt der Audio-Uhr und steht deshalb in der Pause. */
  get time(): number | null {
    return this.now ? Math.max(0, this.engine.ctx.currentTime - this.now.start) : null;
  }

  prepare(name: string): Promise<boolean> {
    return this.engine.samples.score(name).then((b) => b !== null);
  }

  async play(name: string, o: ScoreOpts = {}): Promise<boolean> {
    this.stop(0.2);
    const turn = ++this.turn;
    this.engine.cover(true, o.room ?? 0.25);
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
    const mine = { src, gain, start: t };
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
