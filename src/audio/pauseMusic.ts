import { Samples } from './samples';

/**
 * Wartemusik im Pausenmenü (mus_pause, gerechnet in tools/sound/musik.py). Eigener AudioContext, weil der des
 * Spiels in der Pause steht.
 */
export class PauseMusic {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private on = false;
  private volume = 1;
  private loading = false;
  private playing = false;

  constructor(private base: string) {}

  setVolume(v: number): void {
    this.volume = v;
    if (this.on) this.ramp(v, 0.05);
  }

  start(): void {
    if (this.on) return;
    this.on = true;
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      this.ctx = new AudioContext({ latencyHint: 'playback' });
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(this.ctx.destination);
    }
    void this.ctx.resume().catch(() => {});
    if (this.playing) this.ramp(this.volume, 0.4);
    else void this.load();
  }

  stop(): void {
    if (!this.on) return;
    this.on = false;
    this.ramp(0, 0.05);
    setTimeout(() => { if (!this.on) void this.ctx?.suspend().catch(() => {}); }, 250);
  }

  dispose(): void { this.on = false; void this.ctx?.close().catch(() => {}); this.ctx = null; }

  private ramp(v: number, seconds: number): void {
    if (!this.ctx || !this.gain) return;
    this.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.gain.gain.setTargetAtTime(v, this.ctx.currentTime, seconds);
  }

  private async load(): Promise<void> {
    if (this.loading || !this.ctx || !this.gain) return;
    this.loading = true;
    const ctx = this.ctx;
    const clip = await new Samples(ctx, this.base).loop('mus_pause');
    this.loading = false;
    if (!clip || this.ctx !== ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = clip.buffer;
    src.loop = true; src.loopStart = clip.start; src.loopEnd = clip.end;
    src.connect(this.gain);
    src.start(0, clip.start);
    this.playing = true;
    if (this.on) this.ramp(this.volume, 0.4);
  }
}
