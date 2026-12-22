import type { AudioEngine, Emitter } from './engine';
import { type Vec3, rand } from './synth';

export interface Speaker { id: string; room: string; at: Vec3 }

/** Nur ein Lautsprecher in einem Nachbarraum kommt in Frage: Man soll ihn hören und nicht wissen, wer ihn angemacht hat. */
export function pickSpeaker(all: readonly Speaker[], here: string | null, neighbours: readonly string[], ear: Vec3, random = Math.random): Speaker | null {
  const fit = all.filter((s) => s.room !== here && neighbours.includes(s.room) && Math.hypot(s.at.x - ear.x, s.at.z - ear.z) < 16);
  return fit.length ? fit[Math.floor(random() * fit.length)] : null;
}

/**
 * Hausfunk: In einem Nachbarraum läuft auf einmal wieder die Musik vom Morgen, zu langsam und zu tief.
 * Kommt man hinein, bleibt das Band stehen.
 */
export class HouseRadio {
  private wait = rand(35, 70);
  private left = 0;
  private now: { speaker: Speaker; src: AudioBufferSourceNode; gain: GainNode; emitter: Emitter } | null = null;
  private loading = false;

  constructor(private engine: AudioEngine) {}

  get playing(): boolean { return this.now !== null; }

  update(dt: number, o: { chance: number; allowed: boolean; here: string | null; find: () => Speaker | null }): void {
    if (this.now) {
      this.left -= dt;
      if (o.here === this.now.speaker.room) this.halt(true);
      else if (!o.allowed || this.left <= 0) this.halt(false);
      return;
    }
    if (!o.allowed || o.chance <= 0 || this.loading) return;
    this.wait -= dt * o.chance;
    if (this.wait > 0) return;
    const speaker = o.find();
    this.wait = speaker ? rand(110, 210) : 10;
    if (speaker) void this.start(speaker);
  }

  private async start(speaker: Speaker): Promise<void> {
    this.loading = true;
    const clip = await this.engine.samples.loop('mus_hausfunk');
    this.loading = false;
    if (!clip || this.now) return;
    const ctx = this.engine.ctx, t = ctx.currentTime;
    // Durch die Wand dumpf, durch die offene Tür klarer (engine.occlusion)
    const emitter = this.engine.createEmitter(speaker.at, { bus: 'ambience', refDistance: 3, rolloff: 0.8 });
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(2.2, t + 2.5);
    const src = ctx.createBufferSource();
    src.buffer = clip.buffer;
    src.loop = true;
    src.loopStart = clip.start;
    src.loopEnd = clip.end;
    // Das Band läuft an
    src.playbackRate.setValueAtTime(0.35, t);
    src.playbackRate.linearRampToValueAtTime(1, t + 1.8);
    src.connect(gain).connect(emitter.input);
    src.start(t, clip.start + Math.random() * (clip.end - clip.start));
    this.left = rand(22, 40);
    this.now = { speaker, src, gain, emitter };
  }

  /** `caught`: Der Spieler steht im Raum. Dann bleibt das Band hörbar stehen, sonst wird es leise. */
  halt(caught: boolean): void {
    const n = this.now;
    if (!n) return;
    this.now = null;
    const t = this.engine.ctx.currentTime, d = caught ? 0.9 : 2.5;
    if (caught) {
      n.src.playbackRate.cancelScheduledValues(t);
      n.src.playbackRate.setTargetAtTime(0.05, t, 0.28);
    }
    n.gain.gain.cancelScheduledValues(t);
    n.gain.gain.setTargetAtTime(0, t + (caught ? 0.45 : 0), d / 4);
    n.src.stop(t + d + 1);
    n.emitter.disposeAfter(d + 1);
  }
}
