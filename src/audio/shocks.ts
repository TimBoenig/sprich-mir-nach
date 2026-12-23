import type { AudioEngine } from './engine';
import type { SfxName } from './sfx';
import { Vec3, clamp, makeCurve, noiseBurst, rand, tone } from './synth';

export type ShockKind = 'hit' | 'scream' | 'screech' | 'slam' | 'static' | 'reverse' | 'drop' | 'close_whisper';

export interface ShockOpts {
  /** 0..1 (Standard 1) */
  intensity?: number;
  /** Position für räumliche Schocks (z. B. hinter dem Spieler). */
  at?: Vec3;
  /** Kurze Totenstille direkt vor dem Schlag, Sekunden (0 = aus). */
  gap?: number;
  /** Ohrenklingeln und Dämpfung danach (Standard an). */
  aftermath?: boolean;
}

/** Welche Schläge zu welcher Stärke passen. Der Zufall wechselt ab, damit sich kein Schreck abnutzt. */
export function scareKinds(intensity: number): readonly ShockKind[] {
  return intensity > 0.9 ? ['scream', 'screech', 'hit'] : intensity > 0.7 ? ['hit', 'slam', 'screech'] : ['static', 'drop'];
}

/** Harte Schock-Akzente. Jeder Schock hinterlässt eine "Quittung": Klingeln, Dämpfung, Herzschlag-Aussetzer. */
export class Shocks {
  private ctx: AudioContext;
  private shaper: WaveShaperNode;
  private lastScare: ShockKind | null = null;
  constructor(private engine: AudioEngine) {
    this.ctx = engine.ctx;
    this.shaper = this.ctx.createWaveShaper();
    this.shaper.curve = makeCurve(25);
    this.shaper.oversample = '2x';
    const g = this.ctx.createGain();
    g.gain.value = 0.9;
    this.shaper.connect(g).connect(engine.hard);
  }

  /**
   * Schreck passend zum Bild: Die Stille davor ist nur ein Wimpernschlag, damit Ton und Bild zusammen treffen.
   * Nie zweimal derselbe Klang hintereinander.
   */
  scare(intensity: number, at?: Vec3): Promise<void> {
    const kinds = scareKinds(intensity).filter((k) => k !== this.lastScare);
    this.lastScare = kinds[Math.floor(Math.random() * kinds.length)];
    return this.trigger(this.lastScare, { intensity, at, gap: 0.09 });
  }

  /** Löst einen Schock aus. Löst nach dem Schlag auf. */
  trigger(kind: ShockKind, o: ShockOpts = {}): Promise<void> {
    const ctx = this.ctx;
    const soft = this.engine.softShocks;
    // Sanfter: kein Schrei, kein Kreischen, halbe Wucht, kein Klingeln im Ohr.
    if (soft && kind !== 'close_whisper') kind = 'drop';
    const i = clamp(o.intensity ?? 1) * (soft ? 0.45 : 1);
    const gap = o.gap ?? (kind === 'close_whisper' ? 2.5 : 0.35);
    const now = ctx.currentTime;
    const t = now + gap + 0.02;

    // Stille vor dem Schlag
    const duck = this.engine.duck.gain;
    duck.cancelScheduledValues(now);
    if (gap > 0) {
      duck.setTargetAtTime(0, now, 0.012);
      duck.setValueAtTime(0.0001, t - 0.002);
    }
    duck.setValueAtTime(1, t);
    if (kind === 'close_whisper') this.closeWhisper(t, o.at);
    else this.play(kind, t, i, o.at);

    if (o.aftermath !== false && !soft && kind !== 'close_whisper') this.aftermath(t, i);
    return new Promise((r) => this.engine.clock.after((gap + 1.5) * 1000, r));
  }

  private out(at?: Vec3): AudioNode {
    if (at) {
      const e = this.engine.createEmitter(at, { refDistance: 2, hard: true });
      e.disposeAfter(8);
      return e.input;
    }
    return this.shaper;
  }

  private play(kind: ShockKind, t: number, full: number, at?: Vec3): void {
    const ctx = this.ctx;
    const d = this.out(at);
    // Die Aufnahme trägt den Schlag, der erzeugte Klang liefert den Bass darunter und springt ein, wenn sie fehlt.
    const sfx = this.engine.sfx;
    const delay = t - ctx.currentTime;
    const take = ({ hit: 'shock_hit', slam: 'shock_hit', scream: 'shock_scream', screech: 'shock_screech', static: 'shock_static', drop: 'sub_boom' } as Partial<Record<ShockKind, SfxName>>)[kind];
    const real = kind !== 'drop' && !!take && sfx.play(take, { at, delay, hard: true, gain: 0.55 + 0.45 * full }) > 0;
    const i = full * (real ? 0.45 : 1);
    const hit = () => {
      noiseBurst(ctx, d, { t, dur: 0.9, gain: 0.9 * i, filter: 'lowpass', freq: 14000, freqEnd: 250, attack: 0.001 });
      tone(ctx, d, { freq: 78, freqEnd: 26, t, dur: 1.4, gain: 1.0 * i, attack: 0.002, decay: true });
      for (const f of [233, 247, 466, 494, 932, 987, 1865]) {
        tone(ctx, d, { type: 'sawtooth', freq: f * rand(0.99, 1.01), t, dur: 1.7, gain: 0.07 * i, attack: 0.001, decay: true });
      }
    };
    switch (kind) {
      case 'hit':
        hit();
        break;
      case 'drop':
        tone(ctx, d, { freq: 60, freqEnd: 18, t, dur: 2.5, gain: 1.1 * i, attack: 0.002, decay: true });
        noiseBurst(ctx, d, { kind: 'brown', t, dur: 1.6, gain: 0.8 * i, filter: 'lowpass', freq: 400, freqEnd: 40 });
        break;
      case 'slam':
        hit();
        this.engine.sfx.play('door_slam', { delay, at, hard: true, gain: 1.3 * full });
        break;
      case 'screech':
        for (let k = 0; k < 4; k++) {
          const base = rand(1800, 2600);
          tone(ctx, d, { type: 'sawtooth', freq: base, freqEnd: base * rand(1.4, 2), t, dur: 1.1, gain: 0.12 * i, attack: 0.002, detune: rand(-40, 40) });
        }
        noiseBurst(ctx, d, { t, dur: 1.0, gain: 0.5 * i, filter: 'bandpass', freq: 5000, q: 1, decay: true });
        tone(ctx, d, { freq: 70, freqEnd: 30, t, dur: 0.8, gain: 0.7 * i, decay: true });
        break;
      case 'scream':
        for (let k = 0; k < 3; k++) {
          this.engine.sfx.vocal(d, t, rand(620, 760) * (1 + k * 0.01), 'a', 1.3, 0.35 * i, { f0End: rand(1150, 1500), breath: 0.9, vibrato: 0.03 });
        }
        noiseBurst(ctx, d, { t, dur: 1.2, gain: 0.35 * i, filter: 'bandpass', freq: 2400, q: 0.8, decay: true });
        tone(ctx, d, { freq: 70, freqEnd: 28, t, dur: 0.9, gain: 0.8 * i, decay: true });
        break;
      case 'static':
        noiseBurst(ctx, d, { t, dur: 1.4, gain: 0.9 * i, filter: 'highpass', freq: 800, attack: 0.001, decay: false });
        tone(ctx, d, { freq: 50, t, dur: 1.4, gain: 0.5 * i, attack: 0.001 });
        break;
      case 'reverse': {
        // Rückwärts-Schwell, dann der Schlag
        const swell = 1.1;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(1, t + swell);
        g.connect(d);
        noiseBurst(ctx, g, { t, dur: swell, gain: 0.6 * i, filter: 'bandpass', freq: 300, freqEnd: 9000, q: 1.2, decay: false, attack: 0.1 });
        tone(ctx, g, { type: 'sawtooth', freq: 80, freqEnd: 900, t, dur: swell, gain: 0.2 * i, release: 0.02 });
        this.play('hit', t + swell, full, at);
        break;
      }
    }
  }

  /** Leiser Schock: Totenstille, dann ein Atem und ein Flüstern direkt am Ohr. */
  private closeWhisper(t: number, at?: Vec3): void {
    const pos = at ?? this.engine.behind(0.25, -0.12, 0.2);
    this.engine.sfx.play('breath', { at: pos, delay: t - this.ctx.currentTime, variant: 'out', gain: 1.4 });
    this.engine.sfx.play('whisper', { at: pos, delay: t - this.ctx.currentTime + 0.9, gain: 1.6 });
  }

  /** Klingeln, Dämpfung, Herzschlag setzt kurz aus. */
  private aftermath(t: number, i: number): void {
    const ctx = this.ctx;
    this.engine.muffleBurst(0.55 * i, 2.5 + 3 * i);
    // Danach ist das Haus still. Der Schreck wirkt erst in dem Loch, das er reißt.
    if (i > 0.6) this.engine.clock.after((t - ctx.currentTime) * 1000, () => this.engine.still(3 + 3 * i, 0.3));
    this.engine.ambience.skipBeat();
    const ring = ctx.createGain();
    ring.gain.setValueAtTime(0.0001, t + 0.05);
    ring.gain.linearRampToValueAtTime(0.045 * i, t + 0.3);
    ring.gain.exponentialRampToValueAtTime(0.0001, t + 3 + 5 * i);
    ring.connect(this.engine.pulse);
    tone(ctx, ring, { freq: 6800, t: t + 0.05, dur: 3.5 + 5 * i, gain: 1, attack: 0.1 });
    tone(ctx, ring, { freq: 7320, t: t + 0.05, dur: 3.5 + 5 * i, gain: 0.6, attack: 0.1 });
    this.engine.clock.after((t - ctx.currentTime + 9) * 1000, () => ring.disconnect());
  }
}
