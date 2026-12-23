import type { AudioEngine } from './engine';
import { LoopLayer } from './loops';
import { DEFAULT_ROOM, rainIn, type PropSound, type RoomSound, type Trait } from './rooms';
import { type Vec3, chance, clamp, noiseBurst, noiseSource, pick, rand, smoothstep, tone } from './synth';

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

/** `own`: der eigene Klang des Raums. Er tritt zurück, sobald das Mikro zählt. */
export type RoomSource = PropSound & { at: Vec3; own?: boolean };
const OWN_LISTENING = 0.3;

export type HouseEvent =
  | 'bird' | 'creak' | 'drip' | 'knock' | 'upstairs' | 'chair' | 'far_slam' | 'drag' | 'groan' | 'pipe' | 'pipes'
  | 'garble' | 'bed' | 'whisper' | 'scratch' | 'breath' | 'laugh' | 'flicker';

/** Diese Geräusche kommen direkt an den Spieler heran. Beim Hinhören (LISTENING) sind sie gesperrt. */
const CLOSE: ReadonlySet<HouseEvent> = new Set(['scratch', 'breath', 'whisper', 'laugh', 'knock', 'garble']);

/** Was das Haus gerade von sich geben kann, mit Gewicht. `t` = Spannung 0..1. Reine Rechnung, siehe tests/audio.rooms.test.mjs. */
export function houseEvents(traits: readonly Trait[], t: number, o: { birds: boolean; listening: boolean }): [HouseEvent, number][] {
  const is = (x: Trait) => (traits.includes(x) ? 1 : 0);
  const happy = 1 - smoothstep(0.12, 0.35, t);
  const mid = smoothstep(0.15, 0.4, t);
  const high = smoothstep(0.55, 0.9, t);
  const inside = 1 - is('draussen');
  const all: [HouseEvent, number][] = [
    ['bird', o.birds ? happy * (is('draussen') * 4 + is('drinnen') * 1.5) : 0],
    ['creak', inside * (0.2 + mid * (0.5 + is('holz') * 1.2))],
    ['drip', mid * is('wasser') * 1.6 + happy * is('wasser') * 0.6],
    ['knock', inside * mid * 0.6],
    ['upstairs', mid * is('oben') * 1.3],
    ['chair', inside * mid * is('oben') * 0.7],
    ['far_slam', inside * mid * 0.7],
    ['drag', inside * (mid * 0.3 + high * 0.6)],
    ['groan', high * 0.6 + is('keller') * mid * 0.4],
    ['pipe', mid * is('rohre') * 1.4],
    ['pipes', high * is('rohre') * 0.3],
    ['garble', is('technik') * (mid * 0.3 + high * 0.8)],
    ['bed', is('betten') * 1.6],
    ['whisper', inside * (mid * 0.3 + high * 0.8)],
    ['scratch', inside * high * 1.1],
    ['breath', high * 0.9],
    ['laugh', high * 0.45],
    ['flicker', inside * high * 0.6],
  ];
  return all.filter(([id, w]) => w > 0.001 && !(o.listening && CLOSE.has(id)));
}

/**
 * Pegel aller Raumtöne. Sie liegen absichtlich weit unter den Stimmen (gemessen mit tools/sound/mischung.mjs): Nur dann ist
 * ein leises Zimmer wirklich leise und ein Geräusch darin ein Ereignis.
 */
const BED_LEVEL = 0.8;
const RAIN_LEVEL = 1.7;
/** Erzeugtes Rauschen und Neon neben den Aufnahmen. */
const SYNTH_LEVEL = 0.6;

/** Raumklang, zufällige Ereignisse (Spannungs-abhängig) und Herzschlag. */
export class Ambience {
  private ctx: AudioContext;
  private out: GainNode;
  /** Hier läuft alles durch, was in den Atempausen des Hauses verstummt. */
  private room: GainNode;
  private space: RoomSound = DEFAULT_ROOM;
  private beds = new Map<string, LoopLayer>();
  private sources: LoopLayer[] = [];
  /** Regen 0 bis 1 (Welt, `weather:state`). */
  private rain = 0;
  private lastEvent: HouseEvent | null = null;
  /** Sekunden bis zur nächsten Atempause bzw. Rest der laufenden. */
  private hushIn = 70;
  private hushLeft = 0;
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
  private bedTimer = 1;
  private nextBeat = 0;
  private heartbeatOn = true;
  private birdsSilenced = false;
  private cover: GainNode;
  private near: GainNode;
  /** Brennt im Raum Licht? Dann brummt das Neon. */
  private lit = true;
  private heartGain: GainNode;

  constructor(private engine: AudioEngine) {
    this.ctx = engine.ctx;
    this.out = this.ctx.createGain();
    this.out.gain.value = 0;
    this.room = this.ctx.createGain();
    this.cover = this.ctx.createGain();
    this.near = this.ctx.createGain();
    this.out.connect(this.room).connect(this.near).connect(this.cover).connect(engine.buses.ambience.input);
    this.heartGain = this.ctx.createGain();
    this.heartGain.gain.value = 0;
    this.heartGain.connect(engine.pulse);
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
    this.applyBeds(2);
    this.nextBeat = ctx.currentTime + 1;
  }

  stop(fade = 1.5): void {
    if (!this.running) return;
    this.running = false;
    this.out.gain.setTargetAtTime(0, this.ctx.currentTime, Math.max(0.01, fade / 3));
    const s = this.src.splice(0);
    for (const b of this.beds.values()) b.close(fade);
    this.beds.clear();
    for (const l of this.sources.splice(0)) l.close(fade);
    this.engine.clock.after(fade * 1000 + 300, () => s.forEach((n) => { try { n.stop(); } catch { /* egal */ } }));
  }

  setScene(scene: Scene, rampSeconds = 3): void {
    this.scene = scene;
    this.engine.setRoom(SCENES[scene].room);
    if (this.running) this.applyScene(rampSeconds);
  }

  /** Der Spieler ist in einem anderen Raum: Raumton, Hall, Klangquellen. */
  setSpace(space: RoomSound, sources: RoomSource[] = [], ramp = 1.6): void {
    this.space = space;
    this.scene = space.traits.includes('draussen') ? 'outdoor' : space.traits.includes('keller') ? 'basement' : space.reverb === 'corridor' ? 'corridor' : 'interior';
    this.engine.setRoom(space.reverb);
    if (this.swell < 1) this.engine.music.setHush(false);
    this.swell = 1;
    this.sourceLevels = sources.map((s) => s.level);
    this.ownSources = sources.map((s) => !!s.own);
    this.ownBack = this.engine.listening;
    for (const l of this.sources.splice(0)) l.close(1);
    for (const s of sources) {
      const e = this.engine.createEmitter(s.at, { bus: 'ambience', refDistance: s.ref ?? 0.9, rolloff: s.ref ? 1.2 : 1.6 });
      const l = new LoopLayer(this.engine, s.loop, e.input, s.sag);
      l.set(this.sourceLevel(this.sources.length), 1);
      this.sources.push(l);
    }
    if (!this.running) return;
    this.applyScene(ramp);
    this.applyBeds(ramp);
  }

  /** Kessel im Heizungskeller (Story-Cue `boiler:quiet|loud|off`): Still heißt still, sonst geht das Dröhnen im Raumton unter. */
  setSwell(k: number): void {
    if (k === this.swell) return;
    this.engine.music.setHush(k < 1);
    this.swell = k;
    this.applyBeds(1);
    this.sources.forEach((l, i) => l.set(this.sourceLevel(i), 1));
  }
  /**
   * Die Story ändert ein klingendes Ding: Die Bandmaschine wird langsamer, die Schläfer halten den Atem an.
   * `level` 0 bis 1 vom Pegel im Raum, `speed` 1 = normal.
   */
  setSource(loop: string, level: number, speed = 1, seconds = 1): void {
    this.sources.forEach((l, i) => {
      if (l.name !== loop) return;
      l.set(this.sourceLevels[i] * level * this.swell, seconds);
      l.setSpeed(speed, seconds);
    });
  }
  private swell = 1;
  private sourceLevels: number[] = [];
  private ownSources: boolean[] = [];
  private ownBack = false;
  private sourceLevel(i: number): number { return this.sourceLevels[i] * this.swell * (this.ownBack && this.ownSources[i] ? OWN_LISTENING : 1); }

  /**
   * Die Kopie steht da: Der Raum hört um sie herum auf zu klingen, je näher, desto leerer (0 bis 1). So ist sie auch ohne
   * Kopfhörer zu spüren, ganz ohne Richtung.
   */
  setNear(k: number): void { this.near.gain.setTargetAtTime(1 - 0.85 * clamp(k), this.ctx.currentTime, 0.5); }

  /** Solange ein einmaliges Stück läuft (engine.cover). */
  setCover(level: number): void { this.cover.gain.setTargetAtTime(level, this.ctx.currentTime, level < 1 ? 0.2 : 1); }

  /** Licht im Raum an oder aus: Mit dem Licht verstummt das Neon, und man merkt erst dann, dass es gebrummt hat. */
  setLit(on: boolean): void {
    if (on === this.lit) return;
    this.lit = on;
    if (this.running) this.applyScene(on ? 0.6 : 0.12);
  }

  setRain(rain: number): void { this.rain = clamp(rain); }

  /** Hall und Raumton des aktuellen Raums wiederherstellen, z. B. nach dem sicheren Raum. */
  restore(): void { this.engine.setRoom(this.space.reverb); }

  private applyBeds(ramp: number): void {
    const { bed, dark, level } = this.space;
    const want = dark && this.engine.tension > 0.3 ? dark : bed;
    if (!this.beds.has(want)) this.beds.set(want, new LoopLayer(this.engine, want, this.out));
    // Im Regen singt kein Vogel mehr: Der Morgenton draußen tritt zurück
    const dry = this.space.traits.includes('draussen') ? 1 - 0.75 * this.rain : 1;
    const wet = rainIn(this.space, this.rain, this.engine.listening);
    const goal: Record<string, number> = { bed_rain: wet.open, bed_rain_in: wet.inside };
    for (const name of Object.keys(goal)) if (goal[name] > 0 && !this.beds.has(name)) this.beds.set(name, new LoopLayer(this.engine, name, this.out));
    for (const [name, l] of this.beds) l.set((name === want ? level * dry * this.swell * BED_LEVEL : (goal[name] ?? 0) * RAIN_LEVEL), ramp);
  }

  /** Solange die Aufnahme läuft, tritt das erzeugte Rauschen zurück. */
  private get synthShare(): number {
    return [...this.beds.values()].some((b) => b.playing && !b.name.startsWith('bed_rain')) ? 0.25 : 1;
  }

  private applyScene(ramp: number) {
    const c = SCENES[this.scene];
    const share = this.synthShare * SYNTH_LEVEL;
    const t = this.ctx.currentTime;
    const k = Math.max(0.01, ramp / 3);
    this.toneG.gain.setTargetAtTime(c.tone * share, t, k);
    this.airG.gain.setTargetAtTime(c.air * share, t, k);
    // Das Neon ist in keiner Aufnahme drin, es bleibt deshalb neben ihr hörbar.
    this.humG.gain.setTargetAtTime(this.lit ? c.hum * SYNTH_LEVEL * Math.max(this.synthShare, 0.6) : 0, t, k);
    this.windG.gain.setTargetAtTime(c.wind * share, t, k);
  }

  /** Herzschlag ein/aus (z. B. aus während einer Dialogszene). */
  setHeartbeat(on: boolean): void {
    this.heartbeatOn = on;
  }

  /** Blind-Phase: häufigere, leisere Details und lauterer Herzschlag. */
  setAttention(on: boolean): void {
    this.attention = on;
  }

  /** Das Haus hält den Atem an: Raumton und Musik fallen für ein paar Sekunden weg. */
  private hush(dt: number, t: number): void {
    const free = !this.engine.listening && !this.space.dead && !this.engine.speaking;
    if (this.hushLeft > 0) {
      this.hushLeft -= dt;
      if (this.hushLeft > 0) return;
      this.room.gain.setTargetAtTime(1, this.ctx.currentTime, 0.9);
      this.engine.music.setHush(false);
      // Danach ist manchmal etwas näher als vorher.
      if (free && chance(0.45)) this.perform(pick(['creak', 'breath', 'chair', 'knock'] as const));
      return;
    }
    if (t < 0.42 || !free) return;
    this.hushIn -= dt;
    if (this.hushIn > 0) return;
    this.hushIn = rand(75, 160) * (1.25 - t * 0.5);
    this.hushLeft = rand(3, 6);
    this.eventTimer = Math.max(this.eventTimer, this.hushLeft + 2);
    this.room.gain.setTargetAtTime(0.03, this.ctx.currentTime, 0.35);
    this.engine.music.setHush(true);
  }

  update(dt: number): void {
    if (!this.running) return;
    const t = this.engine.tension;
    this.bedTimer -= dt;
    if (this.bedTimer <= 0) { this.bedTimer = 1; this.applyBeds(4); this.applyScene(2); }
    for (const b of this.beds.values()) b.update(dt);
    for (const s of this.sources) s.update(dt);
    if (this.ownBack !== this.engine.listening) {
      this.ownBack = this.engine.listening;
      this.sources.forEach((l, i) => { if (this.ownSources[i]) l.set(this.sourceLevel(i), 0.6); });
    }
    this.hush(dt, t);
    const cfg = SCENES[this.scene];
    // Neon/Brummen wird mit Spannung instabil
    const wob = 1 + (Math.sin(this.ctx.currentTime * 7.3) * 0.5 + Math.sin(this.ctx.currentTime * 2.1)) * 0.04 * t;
    this.humNodes.forEach((o, i) => o.frequency.setTargetAtTime([50, 100, 150][i] * wob, this.ctx.currentTime, 0.1));
    // Raumrauschen wird bei höchster Spannung fast hörbar "leer"
    this.toneG.gain.setTargetAtTime(cfg.tone * this.synthShare * SYNTH_LEVEL * (1 - smoothstep(0.85, 1, t) * 0.6), this.ctx.currentTime, 0.5);

    if (!this.birdsSilenced && this.scene === 'outdoor' && t > 0.3) {
      this.birdsSilenced = true;
    }
    this.eventTimer -= dt;
    if (this.eventTimer <= 0) {
      const perMin = cfg.rate[0] + (cfg.rate[1] - cfg.rate[0]) * t;
      // Beim Hinhören seltener: Jedes falsche Geräusch kostet dort Aufmerksamkeit.
      const pace = this.engine.listening ? 0.4 : this.attention ? 1.8 : 1;
      this.eventTimer = rand(0.4, 1.6) * (60 / (perMin * pace));
      // Wer redet, wird nicht unterbrochen, und eine gesetzte Stille bleibt still.
      if (this.engine.speaking || this.engine.isStill) this.eventTimer = rand(1.5, 4);
      else if (!this.space.dead && this.hushLeft <= 0) this.randomEvent(t);
    }
    if (this.heartbeatOn) this.heartbeat(t);
  }

  // ----------------------------------------------------------------------

  private randomEvent(t: number): void {
    const birds = !this.birdsSilenced && this.rain < 0.15;
    let table = houseEvents(this.space.traits, t, { birds, listening: this.engine.listening });
    if (table.length > 1) table = table.filter(([id]) => id !== this.lastEvent);
    let r = Math.random() * table.reduce((s, [, w]) => s + w, 0);
    for (const [id, w] of table) {
      r -= w;
      if (r > 0) continue;
      this.lastEvent = id;
      this.perform(id);
      return;
    }
  }

  private perform(id: HouseEvent): void {
    const e = this.engine;
    const sfx = e.sfx;
    const far = (h = rand(-0.5, 1)) => e.around(rand(-180, 180), rand(6, 14), h);
    const near = () => e.around(rand(90, 270), rand(1.5, 4), rand(-0.6, 0.6));
    switch (id) {
      case 'bird': sfx.play('bird', { at: e.around(rand(-120, 120), rand(5, 14), rand(2, 6)) }); break;
      case 'creak': sfx.play('creak', { at: far() }); break;
      case 'drip': sfx.play('drip', { at: e.around(rand(-180, 180), rand(3, 8), 0) }); break;
      case 'knock': sfx.play('knock', { at: far(), count: 1 + Math.floor(rand(0, 3)) }); break;
      case 'upstairs': sfx.play('upstairs', { at: e.around(rand(-180, 180), rand(1, 5), 3.4), gain: 1.4 }); break;
      case 'chair': sfx.play('chair', { at: far(chance(0.5) ? 3 : 0) }); break;
      case 'far_slam': sfx.play('far_slam', { at: far(0), gain: 1.6 }); break;
      case 'drag': sfx.play('drag', { at: far(chance(0.5) ? 3 : 0), gain: 1.4 }); break;
      case 'groan': sfx.play('groan', { at: far(0) }); break;
      case 'pipe': sfx.play('pipe_hit', { at: far(1.4) }); break;
      case 'pipes': sfx.play('pipes_scream', { at: e.around(rand(-180, 180), 14, 1.4), gain: 0.5 }); break;
      case 'garble': sfx.play('tape_garble', { at: far(0) }); break;
      case 'bed': sfx.play('bed_creak', { at: e.around(rand(-180, 180), rand(3, 9), -0.6) }); break;
      case 'whisper': sfx.play('whisper', { at: far(), gain: 0.6 }); break;
      case 'scratch': sfx.play('scratch', { at: near() }); break;
      case 'breath': sfx.play('breath', { at: e.behind(rand(0.6, 1.5), rand(-0.6, 0.6)) }); break;
      case 'laugh': sfx.play('child_laugh', { at: far() }); break;
      case 'flicker': sfx.play('flicker', { gain: 0.6 }); break;
    }
  }

  private heartbeat(t: number): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const level = this.engine.tief ? 0 : smoothstep(0.3, 1, t) * (this.attention ? 1.4 : 1);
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
