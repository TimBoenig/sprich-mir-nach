import type { AudioEngine } from './engine';
import { LoopLayer } from './loops';
import { type Cue, Presence, cueFor, musicTension } from './score';
import { chance, clamp, lerp, mtof, noiseBurst, pick, rand, smoothstep, tone } from './synth';

const SCALE = [0, 2, 4, 5, 7, 9, 11];
// 4 Takte à 8 Achtel. Zahl = Stufe (7 = eine Oktave höher), null = Pause.
// Takt 1 und 3 spielen das Morgenlied (Sol Mi Do, „Mor-gen-rot“), Takt 2 antwortet, Takt 4 schweigt.
const MOTIF: (number | null)[] = [
  4, null, 2, null, 0, null, null, null,
  2, null, 4, null, 7, null, 4, null,
  4, null, 2, null, 0, null, null, null,
  null, null, null, null, null, null, null, null,
];
// Akkordgrundtöne (MIDI) pro Takt: C, Am, F, G
const ROOTS = [48, 45, 41, 43];
const BASE_MIDI = 72; // C5

/** Hebt die Themen auf den Pegel, den die Spieluhr im laufenden Spiel hatte (gemessen, rund 10 dB unter den Stimmen). */
const THEME_LEVEL = 1.3;

/** Aufgenommene Schichten über der Spieluhr. */
export interface MusicMix { dread: number; tension: number; terror: number; chase: number; safe: number; box: number; theme: number }
/**
 * Welche Schicht wie laut läuft. `box` ist die erzeugte Spieluhr samt Drohne.
 * Im sicheren Raum gibt es nur das Schlaflied, beim Hinhören fast nichts.
 * `theme`: Pegel des Themas aus score.ts. Mit Thema tritt die Spieluhr zurück. `present`: 0, solange die Musik schweigt.
 */
export function musicMix(t: number, o: { safe: boolean; driving: boolean; listening: boolean; theme?: number; present?: number }): MusicMix {
  if (o.safe) return { dread: 0, tension: 0, terror: 0, chase: 0, safe: o.listening ? 0.12 : 0.75, box: 0, theme: 0 };
  const quiet = o.listening ? 0.25 : 1;
  const chase = o.driving && !o.listening ? smoothstep(0.3, 0.7, t) : 0;
  const here = o.present ?? 1, theme = o.theme ?? 0;
  // In den Pausen bleibt nur ein Rest des Grollens, und auch der nur, wenn es ernst ist.
  const rest = quiet * (1 - 0.6 * chase) * (theme > 0 ? 0.6 : 1) * (here + (1 - here) * 0.35 * smoothstep(0.7, 0.95, t));
  return {
    dread: 0.6 * smoothstep(0.28, 0.5, t) * rest,
    tension: 0.65 * smoothstep(0.55, 0.75, t) * (1 - 0.5 * smoothstep(0.88, 1, t)) * rest,
    terror: 0.6 * smoothstep(0.84, 0.98, t) * rest,
    chase: 0.9 * chase,
    safe: 0,
    box: quiet * (1 - 0.35 * smoothstep(0.5, 0.8, t)) * (1 - 0.7 * chase) * here * (theme > 0 ? 0.12 : 1),
    theme: THEME_LEVEL * theme * here * quiet * (1 - 0.8 * chase),
  };
}

/**
 * Generative Spieluhr-/Wohlfühlmusik, die mit steigender Spannung verstimmt,
 * langsamer wird, Töne verliert und schließlich in ein Drohnenfeld kippt.
 */
export class Music {
  private ctx: AudioContext;
  private input: GainNode;
  private wobble: DelayNode;
  private wobbleDepth: GainNode;
  private lowpass: BiquadFilterNode;
  private out: GainNode;
  private timer: number | undefined;
  private nextTime = 0;
  private step = 0;
  private running = false;
  private pausedUntil = 0;
  private drone?: {
    sub: OscillatorNode;
    subG: GainNode;
    clusterG: GainNode;
    shimmerG: GainNode;
    nodes: AudioScheduledSourceNode[];
    clusterOscs: OscillatorNode[];
  };
  private layers: Record<Exclude<keyof MusicMix, 'box' | 'theme'>, LoopLayer>;
  private theme: LoopLayer | null = null;
  /** So lange wird schon auf die Datei des Themas gewartet; danach springt die Spieluhr ein. */
  private themeWait = 0;
  private presence = new Presence();
  private cue: Cue = cueFor(null);
  private coverGain: GainNode;
  private layerOut: GainNode;
  private box: GainNode;
  private hushGain: GainNode;
  /** Sicherer Raum: nur das Schlaflied. */
  safe = false;
  /** Situation, in der die Musik treiben darf (rooms.ts DRIVING). */
  driving = false;
  /** Zusätzlicher Pegel der Musik (0..1), z. B. für Stille vor dem Schock. */
  private level = 1;

  constructor(private engine: AudioEngine) {
    const ctx = engine.ctx;
    this.ctx = ctx;
    this.input = ctx.createGain();
    this.wobble = ctx.createDelay(0.1);
    this.wobble.delayTime.value = 0.02;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.55;
    this.wobbleDepth = ctx.createGain();
    this.wobbleDepth.gain.value = 0;
    lfo.connect(this.wobbleDepth).connect(this.wobble.delayTime);
    lfo.start();
    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 5.3;
    const d2 = ctx.createGain();
    d2.gain.value = 0.0004;
    lfo2.connect(d2).connect(this.wobble.delayTime);
    lfo2.start();
    this.lowpass = ctx.createBiquadFilter();
    this.lowpass.type = 'lowpass';
    this.lowpass.frequency.value = 9000;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.input.connect(this.wobble).connect(this.lowpass).connect(this.out);
    this.box = ctx.createGain();
    this.layerOut = ctx.createGain();
    this.layerOut.gain.value = 0;
    this.hushGain = ctx.createGain();
    this.out.connect(this.box).connect(this.hushGain);
    this.coverGain = ctx.createGain();
    this.layerOut.connect(this.hushGain).connect(this.coverGain).connect(engine.buses.music.input);
    const layer = (name: string) => new LoopLayer(engine, name, this.layerOut);
    this.layers = { dread: layer('lay_dread'), tension: layer('mus_dread'), terror: layer('lay_terror'), chase: layer('mus_chase'), safe: layer('mus_safe') };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(this.level * 0.9, t, 0.4);
    this.layerOut.gain.setTargetAtTime(this.level, t, 0.4);
    this.nextTime = t + 0.1;
    this.step = 0;
    this.buildDrone();
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  stop(fade = 1.5): void {
    if (!this.running) return;
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, t, Math.max(0.01, fade / 3));
    this.layerOut.gain.setTargetAtTime(0, t, Math.max(0.01, fade / 3));
    for (const l of Object.values(this.layers)) l.set(0, fade);
    this.theme?.close(fade);
    this.theme = null;
    const d = this.drone;
    this.drone = undefined;
    if (d) {
      this.engine.clock.after(fade * 1000 + 300, () => d.nodes.forEach((n) => { try { n.stop(); } catch { /* schon gestoppt */ } }));
    }
  }

  /** Musik-Pegel von außen (z. B. 0 für "nur Stille und Atmen"). */
  setLevel(v: number, rampSeconds = 0.5): void {
    this.level = clamp(v, 0, 1.2);
    this.out.gain.setTargetAtTime(this.running ? this.level * 0.9 : 0, this.ctx.currentTime, Math.max(0.01, rampSeconds / 3));
    this.layerOut.gain.setTargetAtTime(this.running ? this.level : 0, this.ctx.currentTime, Math.max(0.01, rampSeconds / 3));
  }

  /** Neuer Abschnitt: Thema wechseln, Einsatz und Pausen nach score.ts. */
  setPhase(phase: string | null): void {
    const next = cueFor(phase);
    if (next === this.cue && this.theme) return;
    const before = this.cue.theme;
    this.cue = next;
    // Läuft dasselbe Thema ohnehin weiter, gibt es keine neue Anlaufpause.
    if (before !== next.theme || !this.presence.level) this.presence.enter(next);
    else this.presence.enter({ ...next, wait: 0 });
  }

  /** Wie gern sich hier der Hausfunk meldet; während Musik spielt gar nicht. */
  get radioChance(): number { return this.presence.level && this.cue.theme ? 0 : this.cue.radio; }

  setCover(on: boolean): void {
    this.coverGain.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, on ? 0.12 : 1.5);
  }

  private swapTheme(): void {
    const want = this.cue.theme;
    if (this.theme?.name === want || (!this.theme && !want)) return;
    // Aus der heilen Welt in die andere: Das Band bleibt stehen, statt höflich auszublenden.
    if (this.theme?.name === 'mus_morgen' && this.cue.heat > 0.3) this.theme.wind();
    this.theme?.close(3);
    this.themeWait = 0;
    this.theme = want ? new LoopLayer(this.engine, want, this.layerOut) : null;
  }

  /** Atempause des Hauses (ambience.ts). */
  setHush(on: boolean): void {
    this.hushGain.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, on ? 0.35 : 1.2);
  }

  /** Bandstopp: Musik fällt in sich zusammen und setzt nach `seconds` zögerlich wieder ein. */
  tapeStop(seconds = 3): void {
    const t = this.ctx.currentTime;
    this.pausedUntil = t + seconds;
    this.lowpass.frequency.cancelScheduledValues(t);
    this.lowpass.frequency.setTargetAtTime(90, t, 0.25);
    this.input.gain.setTargetAtTime(0, t + 0.3, 0.2);
    this.input.gain.setTargetAtTime(1, t + seconds, 0.5);
  }

  // -------------------------------------------------------------------------

  private bpm(t: number): number {
    return lerp(116, 54, Math.pow(t, 0.9));
  }

  private schedule(): void {
    if (!this.running) return;
    const ctx = this.ctx;
    const ahead = ctx.currentTime + 0.25;
    while (this.nextTime < ahead) {
      const t = musicTension(this.engine.tension, this.cue.heat);
      const eighth = 60 / this.bpm(t) / 2;
      if (this.nextTime >= this.pausedUntil) this.playStep(this.nextTime, this.step, eighth, t);
      // Bei hoher Spannung stolpert das Timing
      const jitter = t > 0.3 ? rand(-1, 1) * eighth * 0.35 * smoothstep(0.3, 1, t) : 0;
      this.nextTime += eighth + (chance(0.04 * t) ? eighth * rand(0.5, 2.5) : jitter * 0.3);
      this.step = (this.step + 1) % 32;
    }
  }

  private playStep(time: number, step: number, eighth: number, t: number): void {
    const happy = clamp(1 - t * 3);
    const bar = Math.floor(step / 8);
    const inBar = step % 8;
    const root = ROOTS[bar];

    // Pad zu Beginn jedes Takts
    if (inBar === 0) this.pad(time, root, eighth * 8, t);

    // Bass und Shaker nur im fröhlichen Bereich
    if (happy > 0.02) {
      if (inBar === 0 || inBar === 4) {
        tone(this.ctx, this.input, { type: 'sine', freq: mtof(root - 12), t: time, dur: eighth * 1.6, gain: 0.22 * happy, attack: 0.004, decay: true });
      }
      if (inBar % 2 === 1) {
        noiseBurst(this.ctx, this.input, { t: time, dur: 0.05, gain: 0.05 * happy, filter: 'highpass', freq: 6500, q: 0.5 });
      }
    }

    // Melodie
    const deg = MOTIF[step];
    if (deg === null) return;
    const playProb = 1 - smoothstep(0.5, 1, t) * 0.93;
    if (!chance(playProb)) return;
    let midi = BASE_MIDI + 12 * Math.floor(deg / 7) + SCALE[((deg % 7) + 7) % 7];
    // Schlusston des Morgenlieds fällt zu tief (wie beim Nachhall), je kippiger die Welt ist
    if ((step === 4 || step === 20) && chance(smoothstep(0.3, 0.6, t))) midi -= 2;
    else if (chance(smoothstep(0.1, 0.8, t) * 0.45)) midi += pick([1, -1, 6, -2, 11, -6]);
    if (t > 0.55 && chance(0.4)) midi -= 12;
    const cents = rand(-1, 1) * smoothstep(0.06, 1, t) * 85 + Math.sin(time * 0.7) * 6 * t;
    this.bell(time, mtof(midi), cents, lerp(0.17, 0.12, t), lerp(1.3, 2.6, t));
  }

  /** Spieluhr-Ton: drei inharmonische Teiltöne mit schnellem Abfall. */
  private bell(time: number, f: number, cents: number, gain: number, len: number): void {
    const parts: [number, number][] = [[1, 1], [2.01, 0.3], [3.99, 0.12], [5.4, 0.05]];
    for (const [r, g] of parts) {
      tone(this.ctx, this.input, { type: 'sine', freq: f * r, t: time, dur: len / (1 + r * 0.4), gain: gain * g, attack: 0.002, decay: true, detune: cents });
    }
  }

  private pad(time: number, root: number, dur: number, t: number): void {
    const third = 4 - smoothstep(0.12, 0.5, t) * 1.0 - smoothstep(0.6, 0.9, t) * 1.0;
    const ivs: [number, number][] = [
      [0, 1],
      [7, 0.8 * (1 - smoothstep(0.7, 1, t) * 0.8)],
      [third + 12, 0.7],
      [12, 0.5],
    ];
    const b9 = smoothstep(0.35, 0.8, t);
    const tri = smoothstep(0.55, 1, t);
    if (b9 > 0.01) ivs.push([13, 0.6 * b9], [25, 0.3 * b9]);
    if (tri > 0.01) ivs.push([6, 0.7 * tri], [18, 0.4 * tri]);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lerp(1500, 500, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.1, time + dur * 0.35);
    g.gain.linearRampToValueAtTime(0.0001, time + dur * 1.15);
    f.connect(g).connect(this.input);
    const spread = 6 + t * 40;
    for (const [iv, vol] of ivs) {
      for (const dt of [-spread, spread]) {
        tone(this.ctx, f, { type: 'triangle', freq: mtof(root + iv), t: time, dur: dur * 1.2, gain: (0.2 * vol) / Math.sqrt(ivs.length / 4), attack: 0.3, release: 0.4, detune: dt + rand(-4, 4) * t });
      }
    }
    this.engine.clock.after((dur * 1.3 + 1) * 1000, () => { f.disconnect(); g.disconnect(); });
  }

  private buildDrone(): void {
    if (this.drone) return;
    const ctx = this.ctx;
    const nodes: AudioScheduledSourceNode[] = [];
    const subG = ctx.createGain();
    subG.gain.value = 0;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = 41.2;
    sub.connect(subG).connect(this.out);
    sub.start();
    nodes.push(sub);

    const clusterG = ctx.createGain();
    clusterG.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    lp.Q.value = 3;
    lp.connect(clusterG).connect(this.out);
    const clusterOscs: OscillatorNode[] = [];
    for (const f of [110, 116.5, 164.8, 233, 311]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = rand(-12, 12);
      o.connect(lp);
      o.start();
      nodes.push(o);
      clusterOscs.push(o);
    }
    const slow = ctx.createOscillator();
    slow.frequency.value = 0.09;
    const slowG = ctx.createGain();
    slowG.gain.value = 260;
    slow.connect(slowG).connect(lp.frequency);
    slow.start();
    nodes.push(slow);

    const shimmerG = ctx.createGain();
    shimmerG.gain.value = 0;
    for (const f of [3110, 3128]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(shimmerG);
      o.start();
      nodes.push(o);
    }
    shimmerG.connect(this.out);
    this.drone = { sub, subG, clusterG, shimmerG, nodes, clusterOscs };
  }

  update(dt: number): void {
    if (!this.running) return;
    const t = musicTension(this.engine.tension, this.cue.heat);
    const now = this.ctx.currentTime;
    this.swapTheme();
    const present = this.presence.update(dt, this.driving && !this.engine.listening);
    const paused = this.pausedUntil > now;
    const mix = musicMix(t, { safe: this.safe, driving: this.driving, listening: this.engine.listening, theme: this.cue.theme ? this.cue.level : 0, present });
    for (const [k, l] of Object.entries(this.layers) as [Exclude<keyof MusicMix, 'box' | 'theme'>, LoopLayer][]) {
      l.set(paused ? 0 : mix[k], k === 'chase' ? (mix.chase > 0 ? 1.2 : 4) : 4);
      l.update(dt);
    }
    this.theme?.set(paused ? 0 : mix.theme, present ? 2.5 : 5);
    this.theme?.update(dt);
    this.themeWait = this.theme && !this.theme.playing && present ? this.themeWait + dt : 0;
    // Abschnitte ohne Thema: nur eine leise, zerfallende Spieluhr.
    const box = this.themeWait > 5 ? Math.max(mix.box, 0.6) : this.cue.theme ? mix.box : mix.box * 0.5;
    // Ohne geladenes Schlaflied bleibt die Spieluhr auch im sicheren Raum.
    this.box.gain.setTargetAtTime(this.safe && !this.layers.safe.playing ? 0.6 : box, now, 0.8);
    this.lowpass.frequency.setTargetAtTime(this.pausedUntil > now ? 90 : lerp(9000, 650, Math.pow(t, 0.7)), now, 0.4);
    this.wobbleDepth.gain.setTargetAtTime(smoothstep(0.1, 1, t) * 0.0045, now, 0.5);
    const d = this.drone;
    if (!d) return;
    d.subG.gain.setTargetAtTime(smoothstep(0.2, 0.9, t) * 0.09, now, 0.6);
    d.clusterG.gain.setTargetAtTime(smoothstep(0.38, 0.95, t) * 0.045, now, 0.8);
    d.shimmerG.gain.setTargetAtTime(smoothstep(0.7, 1, t) * 0.012, now, 0.8);
    // Cluster driftet auseinander, je mehr Spannung
    d.clusterOscs.forEach((o, i) => o.detune.setTargetAtTime((i % 2 ? 1 : -1) * t * 35, now, 2));
  }
}
