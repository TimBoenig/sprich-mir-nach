import type { AudioEngine } from './engine';
import { smoothstep } from './synth';

/**
 * Eine Schleife mit weichem Ein- und Ausblenden. `set(level)` genügt: Geladen wird erst, wenn sie
 * hörbar werden soll, und nach einer Weile Stille gibt sie ihren Speicher wieder frei.
 */
export class LoopLayer {
  readonly gain: GainNode;
  private src: AudioBufferSourceNode | null = null;
  private loading = false;
  private level = 0;
  private silentFor = 0;
  private closed = false;

  /** Bandgeschwindigkeit: `base` stellt die Story, `sag` ist, wie weit der Klang mit der Spannung absackt. */
  private base = 1;

  constructor(private engine: AudioEngine, readonly name: string, dest: AudioNode, private sag = 0) {
    this.gain = engine.ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(dest);
  }

  get playing(): boolean { return this.src !== null; }

  set(level: number, seconds = 2): void {
    if (this.closed) return;
    if (level > 0.001) { this.silentFor = 0; if (!this.src) void this.open(); }
    if (Math.abs(level - this.level) < 0.002) return;
    this.level = level;
    this.gain.gain.setTargetAtTime(level, this.engine.ctx.currentTime, Math.max(0.02, seconds / 3));
  }

  private async open(): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    const clip = await this.engine.samples.loop(this.name);
    this.loading = false;
    if (!clip || this.closed || this.src || this.level <= 0.001) return;
    const src = this.engine.ctx.createBufferSource();
    src.buffer = clip.buffer;
    src.loop = true;
    src.loopStart = clip.start;
    src.loopEnd = clip.end;
    src.playbackRate.value = this.rate();
    src.connect(this.gain);
    // Nicht immer dieselbe Stelle, wenn man in den Raum zurückkommt.
    src.start(0, clip.start + (this.name.startsWith('mus_') ? 0 : Math.random() * (clip.end - clip.start)));
    this.src = src;
  }

  private rate(): number {
    const t = this.engine.tension, k = this.sag * smoothstep(0.3, 0.95, t);
    return this.base * (1 - k * (1 + 0.12 * Math.sin(this.engine.ctx.currentTime * 0.9)));
  }

  setSpeed(v: number, seconds = 1): void {
    this.base = Math.max(0.05, v);
    this.src?.playbackRate.setTargetAtTime(this.rate(), this.engine.ctx.currentTime, Math.max(0.02, seconds / 3));
  }

  /** Bandstopp: Die Schleife läuft hörbar aus. Danach `close`. */
  wind(seconds = 1.6): void {
    this.src?.playbackRate.setTargetAtTime(0.04, this.engine.ctx.currentTime, seconds / 3);
  }

  update(dt: number): void {
    if (this.sag && this.src) this.src.playbackRate.setTargetAtTime(this.rate(), this.engine.ctx.currentTime, 0.5);
    if (this.level > 0.001 || !this.src) return;
    this.silentFor += dt;
    if (this.silentFor > 25) this.release();
  }

  private release(): void {
    try { this.src?.stop(); } catch { /* lief noch nicht */ }
    this.src?.disconnect();
    this.src = null;
  }

  close(fade = 1): void {
    if (this.closed) return;
    this.gain.gain.setTargetAtTime(0, this.engine.ctx.currentTime, Math.max(0.02, fade / 3));
    this.closed = true;
    this.engine.clock.after(fade * 1500 + 100, () => { this.release(); this.gain.disconnect(); });
  }
}
