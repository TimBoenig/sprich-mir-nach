import type { AudioEngine } from './engine';
import { chance, clamp, noiseBurst, noiseSource, pick, rand, smoothstep, tone } from './synth';

export type Scene = 'outdoor' | 'interior' | 'corridor' | 'basement' | 'void';

interface SceneCfg {
  tone: number; // Raumrauschen
  air: number; // Luftzug
  hum: number; // Neon/Kühlschrank
  wind: number;
  room: 'closet' | 'room' | 'corridor' | 'hall' | 'basement' | 'void';
  /** Ereignisse pro Minute bei Spannung 0 und 1 */
  rate: [number, number];
}

const SCENES: Record<Scene, SceneCfg> = {
  outdoor: { tone: 0.0, air: 0.02, hum: 0, wind: 0.07, room: 'hall', rate: [10, 14] },
  interior: { tone: 0.05, air: 0.03, hum: 0.025, wind: 0, room: 'room', rate: [9, 16] },
  corridor: { tone: 0.04, air: 0.05, hum: 0.05, wind: 0, room: 'corridor', rate: [7, 16] },
  basement: { tone: 0.06, air: 0.05, hum: 0.03, wind: 0, room: 'basement', rate: [6, 18] },
  void: { tone: 0.02, air: 0.0, hum: 0, wind: 0, room: 'void', rate: [2, 6] },
};

/** Raumklang, zufällige Ereignisse (Spannungs-abhängig) und Herzschlag. */
export class Ambience {
  private ctx: AudioContext;
  private out: GainNode;
  private toneG!: GainNode;
  private airG!: GainNode;
  private humG!: GainNode;
  private windG!: GainNode;
  private humNodes: OscillatorNode[] = [];
  private src: AudioScheduledSourceNode[] = [];
  private running = false;
  private scene: Scene = 'interior';
  private eventTimer = 3;
  private attention = false;
  private nextBeat = 0;
  private heartbeatOn = true;
  private birdsSilenced = false;
  private heartGain: GainNode;

  constructor(private engine: AudioEngine) {
    this.ctx = engine.ctx;
    this.out = this.ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(engine.buses.ambience.input);
    this.heartGain = this.ctx.createGain();
    this.heartGain.gain.value = 0;
    this.heartGain.connect(engine.buses.voice.input);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    const ctx = this.ctx;
    this.out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);

    const layer = (kind: 'brown' | 'pink', filt: BiquadFilterType, f: number, q = 0.7) => {
      const s = noiseSource(ctx, kind, true);
      const bf = ctx.createBiquadFilter();
      bf.type = filt;
      bf.frequency.value = f;
      bf.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      s.connect(bf).connect(g).connect(this.out);
      s.start();
      this.src.push(s);
      return { g, bf };
    };
    const tl = layer('brown', 'lowpass', 220);
    this.toneG = tl.g;
    const al = layer('pink', 'bandpass', 900, 0.6);
    this.airG = al.g;
    const wl = layer('pink', 'bandpass', 420, 0.5);
    this.windG = wl.g;
    // Luft und Wind atmen langsam
    for (const [target, depth, rate] of [[al.bf.frequency, 500, 0.07], [wl.g.gain, 0.03, 0.13]] as const) {
      const o = ctx.createOscillator();
      o.frequency.value = rate;
      const d = ctx.createGain();
      d.gain.value = depth;
      o.connect(d).connect(target);
      o.start();
      this.src.push(o);
    }
    this.humG = ctx.createGain();
    this.humG.gain.value = 0;
    const humLp = ctx.createBiquadFilter();
    humLp.type = 'lowpass';
    humLp.frequency.value = 600;
    humLp.connect(this.humG).connect(this.out);
    for (const [f, type] of [[50, 'sine'], [100, 'sawtooth'], [150, 'sine']] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = type === 'sawtooth' ? 0.25 : 1;
      o.connect(g).connect(humLp);
      o.start();
      this.humNodes.push(o);
      this.src.push(o);
    }
    this.applyScene(2);
    this.nextBeat = ctx.currentTime + 1;
  }

  stop(fade = 1.5): void {
    if (!this.running) return;
    this.running = false;
    this.out.gain.setTargetAtTime(0, this.ctx.currentTime, Math.max(0.01, fade / 3));
    const s = this.src.splice(0);
    window.setTimeout(() => s.forEach((n) => { try { n.stop(); } catch { /* egal */ } }), fade * 1000 + 300);
  }

  setScene(scene: Scene, rampSeconds = 3): void {
    this.scene = scene;
    this.engine.setRoom(SCENES[scene].room);
    if (this.running) this.applyScene(rampSeconds);
  }

  private applyScene(ramp: number) {
    const c = SCENES[this.scene];
    const t = this.ctx.currentTime;
    const k = Math.max(0.01, ramp / 3);
    this.toneG.gain.setTargetAtTime(c.tone, t, k);
    this.airG.gain.setTargetAtTime(c.air, t, k);
    this.humG.gain.setTargetAtTime(c.hum, t, k);
    this.windG.gain.setTargetAtTime(c.wind, t, k);
  }

  /** Herzschlag ein/aus (z. B. aus während einer Dialogszene). */
  setHeartbeat(on: boolean): void {
    this.heartbeatOn = on;
  }

  /** Blind-Phase: häufigere, leisere Details und lauterer Herzschlag. */
  setAttention(on: boolean): void {
    this.attention = on;
  }

  update(dt: number): void {
    if (!this.running) return;
    const t = this.engine.tension;
    const cfg = SCENES[this.scene];
    // Neon/Brummen wird mit Spannung instabil
    const wob = 1 + (Math.sin(this.ctx.currentTime * 7.3) * 0.5 + Math.sin(this.ctx.currentTime * 2.1)) * 0.04 * t;
    this.humNodes.forEach((o, i) => o.frequency.setTargetAtTime([50, 100, 150][i] * wob, this.ctx.currentTime, 0.1));
    // Raumrauschen wird bei höchster Spannung fast hörbar "leer"
    this.toneG.gain.setTargetAtTime(cfg.tone * (1 - smoothstep(0.85, 1, t) * 0.6), this.ctx.currentTime, 0.5);

    if (!this.birdsSilenced && this.scene === 'outdoor' && t > 0.3) {
      this.birdsSilenced = true;
    }
    this.eventTimer -= dt;
    if (this.eventTimer <= 0) {
      const perMin = cfg.rate[0] + (cfg.rate[1] - cfg.rate[0]) * t;
      this.eventTimer = rand(0.4, 1.6) * (60 / (perMin * (this.attention ? 1.8 : 1)));
      this.randomEvent(t);
    }
    if (this.heartbeatOn) this.heartbeat(t);
  }

  // ----------------------------------------------------------------------

  private randomEvent(t: number): void {
    const sfx = this.engine.sfx;
    const e = this.engine;
    const happy = 1 - smoothstep(0.12, 0.35, t);
    const mid = smoothstep(0.15, 0.4, t);
    const high = smoothstep(0.55, 0.9, t);
    const table: [number, () => void][] = [];
    const far = () => e.around(rand(-180, 180), rand(6, 16), rand(-0.5, 1));
    const near = () => e.around(rand(-180, 180), rand(1.5, 4), rand(-0.6, 0.6));
    if (this.scene === 'outdoor' || this.scene === 'interior') {
      table.push([happy * (this.birdsSilenced ? 0 : 3), () => sfx.play('bird', { at: e.around(rand(-120, 120), rand(5, 14), rand(2, 6)) })]);
    }
    if (this.scene === 'interior') table.push([happy * 1.5, () => sfx.play('clock_tick', { at: e.around(rand(60, 120), 4, 0.5) })]);
    table.push([0.3 + mid * 1.5, () => sfx.play('creak', { at: far() })]);
    table.push([mid * 1.2, () => sfx.play('drip', { at: far() })]);
    table.push([mid * 0.9, () => sfx.play('knock', { at: far(), count: 1 + Math.floor(rand(0, 3)) })]);
    table.push([mid * 0.7, () => sfx.play('footstep', { at: e.around(rand(-180, 180), rand(8, 14), 3), surface: 'wood' })]);
    table.push([mid * 0.6 + high * 1, () => sfx.play('whisper', { at: far(), gain: 0.4 })]);
    table.push([high * 1.6, () => sfx.play('scratch', { at: near() })]);
    table.push([high * 1.2, () => sfx.play('breath', { at: e.behind(rand(0.6, 1.5), rand(-0.6, 0.6)) })]);
    table.push([high * 0.8, () => sfx.play('child_laugh', { at: far() })]);
    table.push([high * 0.8, () => sfx.play('flicker')]);
    const total = table.reduce((s, [w]) => s + w, 0);
    if (total <= 0) return;
    let r = Math.random() * total;
    for (const [w, fn] of table) {
      r -= w;
      if (r <= 0) {
        fn();
        return;
      }
    }
  }

  private heartbeat(t: number): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const level = smoothstep(0.3, 1, t) * (this.attention ? 1.4 : 1);
    this.heartGain.gain.setTargetAtTime(level * 0.9, now, 0.3);
    if (level < 0.02) {
      this.nextBeat = now + 0.5;
      return;
    }
    if (this.nextBeat < now - 0.5) this.nextBeat = now;
    const bpm = 58 + t * 92 + (this.attention ? 14 : 0);
    const period = 60 / bpm;
    while (this.nextBeat < now + 0.12) {
      const b = this.nextBeat;
      const thump = (when: number, f: number, g: number) => {
        tone(ctx, this.heartGain, { type: 'sine', freq: f, freqEnd: f * 0.55, t: when, dur: 0.14, gain: g, attack: 0.005, decay: true });
        noiseBurst(ctx, this.heartGain, { kind: 'brown', t: when, dur: 0.09, gain: g * 0.6, filter: 'lowpass', freq: 150 });
      };
      thump(b, 62, 0.5);
      thump(b + Math.min(0.22, period * 0.3), 52, 0.34);
      this.nextBeat += period;
    }
  }

  /** Von außen: sofortiger Herzschlag-Doppelschlag (z. B. bei Schreck). */
  skipBeat(): void {
    this.nextBeat = this.ctx.currentTime + 1.2;
  }

  /** Zufälliges einzelnes Geräusch auslösen. */
  pokeEvent(): void {
    this.randomEvent(Math.max(this.engine.tension, 0.5));
  }

  // kleine Helfer für andere Module
  static choose<T>(a: readonly T[]): T {
    return pick(a);
  }
  static roll(p: number): boolean {
    return chance(clamp(p));
  }
}
