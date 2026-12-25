import type { AudioEngine } from './engine';
import { Vec3, VOWELS, chance, mtof, noiseBurst, noiseSource, pick, rand, tone } from './synth';

export type Surface = 'tile' | 'wood' | 'carpet' | 'concrete' | 'metal' | 'grass' | 'gravel';

/** Gerechnet von tools/sound/figuren.py. Ohne Datei bleiben sie stumm, dann klingt die Figur wie früher. */
export const FIGUR_KLAENGE = [
  'fig_kopie_atem', 'fig_kopie_zaehne', 'fig_schluessel', 'fig_schloss', 'fig_stativ', 'fig_filmlauf', 'fig_papier', 'fig_riss', 'fig_summen', 'fig_tasten',
  'fig_schluchzen', 'fig_nass', 'fig_messing', 'fig_horchen', 'fig_muender', 'fig_bandschritt', 'fig_haut', 'fig_kette', 'fig_pfeifatem', 'fig_nachziehen',
] as const;
export type FigurName = (typeof FIGUR_KLAENGE)[number];

export type SfxName =
  // Menü
  | 'ui_hover' | 'ui_click' | 'ui_confirm' | 'ui_back' | 'ui_error' | 'system_error'
  // Fröhliche Welt
  | 'task_ok' | 'task_fail' | 'chime_happy' | 'pickup' | 'bird' | 'clock_tick'
  // Objekte und Räume
  | 'switch' | 'door_open' | 'door_close' | 'door_slam' | 'door_locked' | 'door_creak'
  | 'drawer' | 'keys' | 'creak' | 'drip' | 'knock' | 'scratch' | 'footstep'
  // Körper und Stimmen
  | 'breath' | 'gasp' | 'whisper' | 'child_laugh' | 'lullaby' | 'hum' | 'morgenlied'
  // Sensorik/UI des Spiels
  | 'cam_on' | 'cam_blip' | 'scan' | 'rec_start' | 'sensor_fail' | 'lockdown'
  | 'gesture_ok' | 'gesture_fail' | 'signal_ok' | 'band_lauf' | 'eyes_close' | 'eyes_open'
  // Fassung 3: Hörspiel-Geräusche, Kessel, Schlafsaal
  | 'foley_stairs' | 'foley_gravel' | 'foley_thunder' | 'thunder_near' | 'thunder_far' | 'boiler_roar' | 'boiler_hush' | 'valve' | 'pipes_scream' | 'bed_creak' | 'clap'
  // Horror-Texturen
  | 'barefoot_step' | 'tape_stop' | 'gong' | 'kettle' | 'camera_flash' | 'printer' | 'breath_headphones' | 'barefoot_circle' | 'glass_crack' | 'dial_tone' | 'tape_play' | 'phone_ring' | 'doorbell'
  | 'flicker' | 'power_down' | 'power_up' | 'glitch' | 'static_burst' | 'sub_boom'
  // Das Haus arbeitet: ferne Geräusche ohne sichtbare Ursache
  | 'far_slam' | 'upstairs' | 'drag' | 'chair' | 'groan' | 'pipe_hit' | 'tape_garble' | 'riser'
  // Handgriffe
  | 'door_heavy' | 'door_lock' | 'item_pickup' | 'item_drop' | 'torch' | 'page_turn' | 'book_open'
  // Dinge zum Anfassen (src/anfassen) und Stationen
  | 'tischklingel' | 'glas_klopfen' | 'automat' | 'flasche_faellt' | 'windkurbel' | 'stuhl_dreht' | 'bild_rueckt' | 'wasser_siedet' | 'giessen' | 'regler_raste' | 'hoerer'
  // Figuren (figuren.ts): jede hat ihr eigenes Geräusch
  | FigurName
  // Schocks (shocks.ts legt Bass und Nachklang darunter)
  | 'shock_hit' | 'shock_scream' | 'shock_screech' | 'shock_static';

/** Aufnahme zu einem Klang: Name in public/sound, Pegel, Streuung der Tonhöhe. Alle Aufnahmen sind auf dieselbe Lautheit gebracht. */
interface Take { s: string; g: number; vary?: number }
const TAKES: Partial<Record<SfxName, Take>> = {
  switch: { s: 'switch', g: 0.5 }, torch: { s: 'switch', g: 0.35 },
  door_open: { s: 'door_open', g: 0.6 }, door_close: { s: 'door_close', g: 0.8 }, door_slam: { s: 'door_slam', g: 3 },
  door_locked: { s: 'door_locked', g: 0.6 }, door_creak: { s: 'door_creak', g: 0.35 }, door_heavy: { s: 'door_heavy', g: 1 },
  keys: { s: 'keys', g: 0.4 }, creak: { s: 'creak', g: 0.4, vary: 0.12 }, drip: { s: 'drip', g: 0.4, vary: 0.12 }, scratch: { s: 'scratch', g: 0.4 },
  foley_stairs: { s: 'foley_stairs', g: 1.2 }, foley_thunder: { s: 'foley_thunder', g: 1.6 }, boiler_roar: { s: 'boiler_roar', g: 1.6 },
  thunder_near: { s: 'thunder_near', g: 2.4, vary: 0.08 }, thunder_far: { s: 'thunder_far', g: 1.6, vary: 0.1 },
  valve: { s: 'valve', g: 0.6 }, pipes_scream: { s: 'pipes_scream', g: 1.1 }, bed_creak: { s: 'bed_creak', g: 0.34 },
  gasp: { s: 'gasp', g: 0.45 }, breath: { s: 'breath', g: 0.36 }, whisper: { s: 'whisper', g: 0.42 }, child_laugh: { s: 'child_laugh', g: 0.4 },
  tape_stop: { s: 'tape_stop', g: 0.6 }, tape_play: { s: 'tape_play', g: 0.5 }, gong: { s: 'gong', g: 0.9, vary: 0 }, kettle: { s: 'kettle', g: 0.5, vary: 0 },
  camera_flash: { s: 'camera_flash', g: 0.7 }, printer: { s: 'printer', g: 0.3 }, glass_crack: { s: 'glass_crack', g: 0.9 }, phone_ring: { s: 'phone_ring', g: 0.35, vary: 0 }, doorbell: { s: 'doorbell', g: 0.7, vary: 0 },
  power_down: { s: 'power_down', g: 1 }, power_up: { s: 'power_up', g: 0.7 }, sub_boom: { s: 'sub_boom', g: 2.6 },
  far_slam: { s: 'far_slam', g: 0.9 }, upstairs: { s: 'upstairs', g: 0.6 }, drag: { s: 'drag', g: 0.6 }, chair: { s: 'chair', g: 0.5 }, groan: { s: 'groan', g: 0.5 },
  pipe_hit: { s: 'pipe_hit', g: 0.6 }, tape_garble: { s: 'tape_garble', g: 0.5 }, riser: { s: 'riser', g: 1.2 },
  fig_kopie_atem: { s: 'fig_kopie_atem', g: 0.6, vary: 0.02 }, fig_kopie_zaehne: { s: 'fig_kopie_zaehne', g: 0.5, vary: 0.05 },
  fig_schluessel: { s: 'fig_schluessel', g: 0.55, vary: 0.05 }, fig_schloss: { s: 'fig_schloss', g: 0.9 }, fig_stativ: { s: 'fig_stativ', g: 0.6, vary: 0.05 }, fig_filmlauf: { s: 'fig_filmlauf', g: 0.45 },
  fig_papier: { s: 'fig_papier', g: 0.6, vary: 0.08 }, fig_riss: { s: 'fig_riss', g: 0.5, vary: 0.08 }, fig_summen: { s: 'fig_summen', g: 0.5, vary: 0.02 }, fig_tasten: { s: 'fig_tasten', g: 0.55, vary: 0.06 },
  fig_schluchzen: { s: 'fig_schluchzen', g: 0.55 }, fig_nass: { s: 'fig_nass', g: 0.6, vary: 0.06 }, fig_messing: { s: 'fig_messing', g: 0.45, vary: 0.05 }, fig_horchen: { s: 'fig_horchen', g: 0.55 },
  fig_muender: { s: 'fig_muender', g: 0.55, vary: 0.05 }, fig_bandschritt: { s: 'fig_bandschritt', g: 0.55, vary: 0.06 }, fig_haut: { s: 'fig_haut', g: 0.55 }, fig_kette: { s: 'fig_kette', g: 0.55, vary: 0.05 },
  fig_pfeifatem: { s: 'fig_pfeifatem', g: 0.5 }, fig_nachziehen: { s: 'fig_nachziehen', g: 0.4, vary: 0.08 },
  shock_hit: { s: 'hit', g: 2.4 }, shock_scream: { s: 'scream', g: 2.4 }, shock_screech: { s: 'screech', g: 2.2 }, shock_static: { s: 'static_hit', g: 1.8 },
};
const STEP_TAKE: Record<Surface, string> = { tile: 'steps_tile', wood: 'steps_wood', carpet: 'steps_carpet', concrete: 'steps_concrete', metal: 'steps_concrete', grass: 'steps_gravel', gravel: 'steps_gravel' };
/** Teppich schluckt, Kies ist laut. */
const STEP_LEVEL: Record<Surface, number> = { tile: 0.42, wood: 0.5, carpet: 0.27, concrete: 0.4, metal: 0.45, grass: 0.34, gravel: 0.38 };

export interface SfxOpts {
  /** Weltposition; ohne Angabe: im Kopf (nicht räumlich). */
  at?: Vec3;
  gain?: number;
  /** Verzögerung in Sekunden */
  delay?: number;
  surface?: Surface;
  count?: number;
  /** Schrecken: läuft über `engine.hard`. */
  hard?: boolean;
  /** So weit (Meter) trägt der Klang in voller Lautstärke, Standard 1. */
  reach?: number;
  /** Schon übersetzt: Kein Nachfragen mehr, welche Figur dort steht. */
  raw?: boolean;
  /** 'in' | 'out' bei breath; 'real' | 'fake' bei morgenlied */
  variant?: string;
}

type Fn = (d: AudioNode, t: number, o: SfxOpts) => number;

const LULLABY = [64, 67, 71, 69, 67, 64, 62, 64]; // e-Moll-Wiegenlied
const VOICE_FORMANT_Q = 8;
/** Das Summen ist eine Spielregel: Es gehört zu den Stimmen und trägt weiter als Geräusche (8 m: halb so laut statt ein Zehntel). */
const HUM_SPACE = { bus: 'voice', refDistance: 3, rolloff: 0.7 } as const;
const HUM_GAIN = 0.24;

export class Sfx {
  private ctx: AudioContext;
  private table: Record<SfxName, Fn>;

  constructor(private engine: AudioEngine) {
    this.ctx = engine.ctx;
    this.table = this.build();
  }

  /** Spielt einen Klang. Gibt die ungefähre Dauer zurück. */
  play(name: SfxName, opts: SfxOpts = {}): number {
    const fn = this.table[name];
    if (!fn) return 0;
    // Steht dort eine Figur, klingt ihr Schritt oder Atem nach ihr (figuren.ts)
    const own = opts.at && !opts.raw ? this.engine.figur?.(name, opts.at) : null;
    if (own) return Math.max(...own.map(([n, g]) => this.play(n, { ...opts, raw: true, gain: (opts.gain ?? 1) * g })));
    const t = this.ctx.currentTime + (opts.delay ?? 0);
    let dest: AudioNode = opts.hard ? this.engine.hard : this.engine.buses.sfx.input;
    let emitter;
    if (opts.at) {
      emitter = this.engine.createEmitter(opts.at, name === 'morgenlied' ? HUM_SPACE : { hard: opts.hard, refDistance: opts.reach });
      dest = emitter.input;
    } else if (name === 'morgenlied') dest = this.engine.buses.voice.input;
    const g = opts.gain ?? 1;
    let out = dest;
    if (g !== 1) {
      const gn = this.ctx.createGain();
      gn.gain.value = g;
      gn.connect(dest);
      out = gn;
    }
    this.lastAt.set(name, t);
    const dur = this.take(name, out, t, opts) ?? fn(out, t, opts);
    if (name === 'morgenlied') this.engine.attend((opts.delay ?? 0) + dur);
    if (emitter) emitter.disposeAfter(dur + (opts.delay ?? 0) + 4);
    return dur;
  }

  /** Uhr der Klänge in Sekunden. */
  get now(): number { return this.ctx.currentTime; }

  private lastAt = new Map<string, number>();
  /** Lief einer dieser Klänge in den letzten `seconds`? Damit Welt und Story nicht dasselbe doppelt melden. */
  recent(names: readonly SfxName[], seconds: number): boolean {
    return names.some((n) => this.ctx.currentTime - (this.lastAt.get(n) ?? -99) < seconds);
  }

  /** Spielt die Aufnahme. null: es gibt (noch) keine, dann kommt der erzeugte Klang. */
  private take(name: SfxName, d: AudioNode, t: number, o: SfxOpts): number | null {
    const steps = (sample: string, n: number, gap: number, g: number): number | null => {
      if (!this.engine.samples.has(sample)) return null;
      let end = 0;
      for (let i = 0; i < n; i++) end = i * gap + this.playShot(sample, d, t + i * gap * rand(0.95, 1.05), g * rand(0.85, 1.1), 0.05);
      return end;
    };
    switch (name) {
      case 'footstep': return steps(STEP_TAKE[o.surface ?? 'wood'], 1, 0, STEP_LEVEL[o.surface ?? 'wood']);
      case 'barefoot_step': return steps('steps_barefoot', 1, 0, 0.55);
      case 'barefoot_circle': return steps('steps_barefoot', 8, 0.62, 0.45);
      case 'foley_gravel': return steps('steps_gravel', 5, 0.42, 1);
      case 'knock': return steps('knock', o.count ?? 3, rand(0.24, 0.34), 0.7);
    }
    const k = TAKES[name];
    if (!k || !this.engine.samples.has(k.s)) return null;
    return this.playShot(k.s, d, t, k.g, k.vary ?? 0.03);
  }

  private playShot(sample: string, d: AudioNode, t: number, gain: number, vary: number): number {
    const shot = this.engine.samples.shot(sample);
    if (!shot) return 0;
    const src = this.ctx.createBufferSource();
    src.buffer = shot.buffer;
    const rate = 1 + rand(-vary, vary);
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(d);
    src.start(t, shot.offset, shot.duration);
    src.onended = () => { src.disconnect(); g.disconnect(); };
    return shot.duration / rate;
  }

  // ------------------------------------------------------------------------

  /** Formant-Stimme (Klangfarbe eines gesungenen Vokals). */
  vocal(d: AudioNode, t: number, f0: number, vowel: string, dur: number, gain: number, o: { vibrato?: number; breath?: number; f0End?: number; wobble?: number } = {}): void {
    const ctx = this.ctx;
    const [f1, f2, f3] = VOWELS[vowel] ?? VOWELS.a;
    const src = ctx.createOscillator();
    src.type = 'sawtooth';
    src.frequency.setValueAtTime(f0, t);
    if (o.f0End) src.frequency.linearRampToValueAtTime(o.f0End, t + dur);
    const vib = ctx.createOscillator();
    vib.frequency.value = rand(4.5, 6);
    const vg = ctx.createGain();
    vg.gain.value = f0 * (o.vibrato ?? 0.012);
    vib.connect(vg).connect(src.frequency);
    if (o.wobble) {
      const slow = ctx.createOscillator();
      slow.frequency.value = rand(0.3, 0.9);
      const sg = ctx.createGain();
      sg.gain.value = f0 * o.wobble;
      slow.connect(sg).connect(src.frequency);
      slow.start(t);
      slow.stop(t + dur + 0.1);
    }
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(gain, t + Math.min(0.08, dur * 0.3));
    env.gain.setValueAtTime(gain, t + Math.max(0.05, dur - 0.1));
    env.gain.linearRampToValueAtTime(0.0001, t + dur);
    const sum = ctx.createGain();
    [[f1, 1], [f2, 0.5], [f3, 0.25]].forEach(([f, g]) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = VOICE_FORMANT_Q;
      const gg = ctx.createGain();
      gg.gain.value = g;
      src.connect(bp).connect(gg).connect(sum);
    });
    sum.connect(env).connect(d);
    const br = o.breath ?? 0.3;
    if (br > 0) noiseBurst(ctx, env, { kind: 'pink', t, dur, gain: br * 0.4, filter: 'bandpass', freq: f2, q: 1.5, decay: false });
    src.start(t);
    vib.start(t);
    src.stop(t + dur + 0.05);
    vib.stop(t + dur + 0.05);
  }

  /**
   * Ein gesummter Ton des Morgenlieds, Mund zu. Obertöne sind einzeln gesetzt statt durch Vokalfilter geformt:
   * So ist jeder Ton gleich laut, und die Melodie bleibt auch auf Laptop-Lautsprechern erkennbar.
   * Die Fälschung schwebt (zweite, verstimmte Stimme) und ist hauchiger.
   */
  private humTone(d: AudioNode, t: number, f0: number, dur: number, fake: boolean): void {
    const ctx = this.ctx;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(HUM_GAIN, t + 0.05);
    env.gain.setTargetAtTime(HUM_GAIN * 0.8, t + 0.05, 0.2);
    env.gain.setTargetAtTime(0, t + dur - 0.09, 0.025);
    env.connect(d);
    const vib = ctx.createOscillator(), depth = ctx.createGain();
    vib.frequency.value = 5.2;
    // Vibrato erst, wenn der Ton steht: Die Tonhöhe ist sofort klar.
    depth.gain.setValueAtTime(0, t + 0.2);
    depth.gain.linearRampToValueAtTime(fake ? 4 : 14, t + 0.5);
    vib.connect(depth);
    const wave = ctx.createPeriodicWave(new Float32Array(8), new Float32Array(fake ? [0, 1, 0.3, 0.3, 0.05, 0.08, 0, 0] : [0, 1, 0.55, 0.3, 0.16, 0.08, 0.04, 0.02]));
    const oscs = (fake ? [-9, 9] : [0]).map((cents) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.setPeriodicWave(wave);
      o.frequency.value = f0;
      o.detune.value = cents;
      depth.connect(o.detune);
      g.gain.value = fake ? 0.6 : 1;
      o.connect(g).connect(env);
      return o;
    });
    noiseBurst(ctx, env, { kind: 'pink', t, dur, gain: fake ? 0.3 : 0.06, attack: 0.05, filter: 'bandpass', freq: f0 * 3, q: 1.2, decay: false });
    for (const o of [vib, ...oscs]) { o.start(t); o.stop(t + dur + 0.06); }
    oscs[0].onended = () => env.disconnect();
  }

  private build(): Record<SfxName, Fn> {
    const ctx = this.ctx;
    const ui = (f: number, dur: number, gain: number, type: OscillatorType = 'sine') => (d: AudioNode, t: number) => {
      tone(ctx, d, { type, freq: f, t, dur, gain, attack: 0.002, decay: true });
      return dur;
    };
    const chime = (d: AudioNode, t: number, midi: number, gain: number, len = 1.2) => {
      for (const [r, g] of [[1, 1], [2.76, 0.25], [5.4, 0.1]]) tone(ctx, d, { freq: mtof(midi) * r, t, dur: len / r ** 0.4, gain: gain * g, attack: 0.002, decay: true });
    };
    const click = (d: AudioNode, t: number, g = 0.3, f = 3500) => noiseBurst(ctx, d, { t, dur: 0.02, gain: g, filter: 'highpass', freq: f, q: 0.5 });
    const thump = (d: AudioNode, t: number, f = 110, g = 0.5, dur = 0.18) => {
      tone(ctx, d, { freq: f, freqEnd: f * 0.45, t, dur, gain: g, attack: 0.002, decay: true });
      noiseBurst(ctx, d, { kind: 'brown', t, dur: dur * 0.7, gain: g * 0.8, filter: 'lowpass', freq: f * 5 });
    };
    const creak = (d: AudioNode, t: number, dur: number, base: number, gain: number) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      const pts = new Float32Array(24);
      let f = base;
      for (let i = 0; i < pts.length; i++) {
        f = Math.max(base * 0.6, Math.min(base * 2.4, f * rand(0.82, 1.22)));
        pts[i] = f;
      }
      o.frequency.setValueCurveAtTime(pts, t, dur);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = base * 5;
      bp.Q.value = 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + dur * 0.2);
      g.gain.linearRampToValueAtTime(gain * 0.6, t + dur * 0.7);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(bp).connect(g).connect(d);
      o.start(t);
      o.stop(t + dur + 0.05);
      return dur;
    };
    const step = (d: AudioNode, t: number, surface: Surface, gain = 1) => {
      const j = rand(0.85, 1.15);
      switch (surface) {
        case 'tile':
          click(d, t, 0.22 * gain, 2200);
          thump(d, t, 140 * j, 0.22 * gain, 0.08);
          break;
        case 'wood':
          thump(d, t, 120 * j, 0.32 * gain, 0.12);
          noiseBurst(ctx, d, { t, dur: 0.07, gain: 0.1 * gain, filter: 'bandpass', freq: 900 * j, q: 1.2 });
          if (chance(0.12)) creak(d, t + 0.02, rand(0.25, 0.5), rand(140, 220), 0.06 * gain);
          break;
        case 'carpet':
          noiseBurst(ctx, d, { kind: 'brown', t, dur: 0.1, gain: 0.3 * gain, filter: 'lowpass', freq: 400 * j });
          break;
        case 'concrete':
          thump(d, t, 100 * j, 0.25 * gain, 0.1);
          noiseBurst(ctx, d, { kind: 'pink', t, dur: 0.12, gain: 0.12 * gain, filter: 'bandpass', freq: 1400 * j, q: 0.8 });
          break;
        case 'metal':
          thump(d, t, 150 * j, 0.25 * gain, 0.1);
          tone(ctx, d, { freq: 620 * j, t, dur: 0.5, gain: 0.05 * gain, decay: true });
          tone(ctx, d, { freq: 1480 * j, t, dur: 0.35, gain: 0.03 * gain, decay: true });
          break;
        case 'grass':
        case 'gravel':
          noiseBurst(ctx, d, { kind: 'pink', t, dur: 0.14, gain: 0.14 * gain, filter: 'bandpass', freq: 2500 * j, q: 0.4 });
          break;
      }
    };
    const buzzFlicker = (d: AudioNode, t: number, n: number, gain: number) => {
      let tt = t;
      for (let i = 0; i < n; i++) {
        const len = rand(0.03, 0.14);
        tone(ctx, d, { type: 'sawtooth', freq: 100, t: tt, dur: len, gain: gain * 0.25, attack: 0.002 });
        noiseBurst(ctx, d, { t: tt, dur: len, gain: gain * 0.15, filter: 'bandpass', freq: 2400, q: 2, decay: false });
        tt += len + rand(0.02, 0.2);
      }
      click(d, tt, 0.4 * gain, 1200);
      return tt - t + 0.2;
    };

    return {
      // ---------- Menü
      ui_hover: ui(1100, 0.04, 0.05),
      ui_click: (d, t) => { tone(ctx, d, { freq: 520, t, dur: 0.09, gain: 0.12, decay: true }); click(d, t, 0.1); return 0.15; },
      ui_confirm: (d, t) => { chime(d, t, 72, 0.12, 0.8); chime(d, t + 0.09, 79, 0.12, 0.9); return 1; },
      ui_back: (d, t) => { chime(d, t, 74, 0.1, 0.5); chime(d, t + 0.08, 67, 0.1, 0.6); return 0.7; },
      ui_error: (d, t) => { tone(ctx, d, { type: 'sawtooth', freq: 130, t, dur: 0.12, gain: 0.12 }); tone(ctx, d, { type: 'sawtooth', freq: 123, t: t + 0.15, dur: 0.18, gain: 0.12 }); return 0.4; },

      // ---------- Fröhliche Welt
      task_ok: (d, t) => { [72, 76, 79, 84].forEach((m, i) => chime(d, t + i * 0.08, m, 0.14, 1.3)); return 1.8; },
      task_fail: (d, t) => { [67, 63, 58].forEach((m, i) => tone(ctx, d, { type: 'triangle', freq: mtof(m), t: t + i * 0.14, dur: 0.5, gain: 0.14, decay: true })); return 0.9; },
      chime_happy: (d, t) => { [76, 79, 83, 88].forEach((m, i) => chime(d, t + i * 0.12, m, 0.1, 1.6)); return 2.2; },
      pickup: (d, t) => { chime(d, t, 79, 0.14, 0.9); chime(d, t + 0.07, 86, 0.1, 1); return 1.2; },
      bird: (d, t) => {
        const n = 2 + Math.floor(rand(0, 4));
        let tt = t;
        const base = rand(2800, 4200);
        for (let i = 0; i < n; i++) {
          const o = ctx.createOscillator();
          o.frequency.setValueAtTime(base, tt);
          o.frequency.exponentialRampToValueAtTime(base * rand(1.2, 1.6), tt + 0.05);
          o.frequency.exponentialRampToValueAtTime(base * rand(0.8, 1.1), tt + 0.1);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, tt);
          g.gain.linearRampToValueAtTime(0.06, tt + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.11);
          o.connect(g).connect(d);
          o.start(tt);
          o.stop(tt + 0.13);
          tt += rand(0.09, 0.16);
        }
        return tt - t + 0.2;
      },
      clock_tick: (d, t) => {
        for (let i = 0; i < 6; i++) {
          noiseBurst(ctx, d, { t: t + i, dur: 0.03, gain: 0.18, filter: 'bandpass', freq: i % 2 ? 2400 : 2000, q: 3 });
          tone(ctx, d, { freq: i % 2 ? 1400 : 1700, t: t + i, dur: 0.05, gain: 0.04, decay: true });
        }
        return 6;
      },

      // ---------- Objekte
      switch: (d, t) => { click(d, t, 0.35, 2500); tone(ctx, d, { type: 'square', freq: 1800, t, dur: 0.015, gain: 0.05 }); click(d, t + 0.07, 0.2, 2000); return 0.2; },
      door_open: (d, t) => { click(d, t, 0.25, 1500); thump(d, t + 0.02, 90, 0.2, 0.08); creak(d, t + 0.08, 0.9, 190, 0.1); return 1.2; },
      door_close: (d, t) => { thump(d, t, 80, 0.55, 0.22); click(d, t + 0.04, 0.3, 1800); return 0.5; },
      door_slam: (d, t) => { thump(d, t, 60, 1, 0.5); noiseBurst(ctx, d, { t, dur: 0.6, gain: 0.5, filter: 'lowpass', freq: 3000, freqEnd: 200 }); return 1; },
      door_locked: (d, t) => { for (let i = 0; i < 3; i++) { click(d, t + i * 0.09, 0.3, 1400); thump(d, t + i * 0.09, 160, 0.12, 0.05); } return 0.5; },
      door_creak: (d, t) => creak(d, t, rand(1.4, 2.4), rand(120, 190), 0.12),
      drawer: (d, t) => { noiseBurst(ctx, d, { kind: 'pink', t, dur: 0.5, gain: 0.12, filter: 'bandpass', freq: 600, freqEnd: 900, q: 0.8, decay: false }); thump(d, t + 0.5, 140, 0.3, 0.08); return 0.7; },
      keys: (d, t) => { for (let i = 0; i < 9; i++) tone(ctx, d, { freq: rand(2600, 6000), t: t + i * rand(0.02, 0.06), dur: 0.2, gain: 0.04, decay: true }); return 0.7; },
      // ---------- Geräuschkammer
      foley_stairs: (d, t) => { for (let i = 0; i < 6; i++) step(d, t + i * 0.24 + rand(0, 0.03), 'wood', 1.5 - i * 0.12); return 1.6; },
      foley_gravel: (d, t) => {
        for (let i = 0; i < 4; i++) {
          const tt = t + i * 0.36;
          for (let k = 0; k < 7; k++) noiseBurst(ctx, d, { t: tt + k * rand(0.012, 0.03), dur: rand(0.02, 0.06), gain: rand(0.08, 0.24), filter: 'bandpass', freq: rand(1800, 5200), q: 1.4 });
          noiseBurst(ctx, d, { kind: 'brown', t: tt, dur: 0.12, gain: 0.3, filter: 'lowpass', freq: 380 });
        }
        return 1.6;
      },
      foley_thunder: (d, t) => {
        // Ein Blech, das geschüttelt wird: tiefes Rollen mit metallischem Flattern.
        noiseBurst(ctx, d, { t, dur: 0.2, gain: 0.4, filter: 'bandpass', freq: 1200, q: 0.7 });
        for (let i = 0; i < 7; i++) noiseBurst(ctx, d, { kind: 'brown', t: t + i * rand(0.16, 0.26), dur: rand(0.4, 0.8), gain: 0.75 - i * 0.08, filter: 'lowpass', freq: rand(140, 420) });
        for (let i = 0; i < 9; i++) tone(ctx, d, { type: 'triangle', freq: rand(90, 210), t: t + i * 0.16, dur: 0.22, gain: 0.07, decay: true });
        return 2.4;
      },
      thunder_near: (d, t) => {
        noiseBurst(ctx, d, { t, dur: 0.35, gain: 0.8, filter: 'highpass', freq: 700 });
        for (let i = 0; i < 9; i++) noiseBurst(ctx, d, { kind: 'brown', t: t + 0.1 + i * rand(0.3, 0.5), dur: rand(0.9, 1.6), gain: 0.95 - i * 0.09, filter: 'lowpass', freq: rand(90, 320) });
        return 6;
      },
      thunder_far: (d, t) => {
        for (let i = 0; i < 8; i++) noiseBurst(ctx, d, { kind: 'brown', t: t + i * rand(0.45, 0.7), dur: rand(1.2, 2), gain: 0.4 - Math.abs(i - 2) * 0.05, filter: 'lowpass', freq: rand(70, 150) });
        return 6.5;
      },
      // ---------- Heizungskeller
      boiler_roar: (d, t) => {
        const dur = 7;
        const swell = ctx.createGain();
        swell.gain.setValueAtTime(0.0001, t);
        swell.gain.linearRampToValueAtTime(1, t + 0.8);
        swell.gain.setValueAtTime(1, t + dur - 0.9);
        swell.gain.linearRampToValueAtTime(0.0001, t + dur);
        swell.connect(d);
        noiseBurst(ctx, swell, { kind: 'brown', t, dur, gain: 0.9, filter: 'lowpass', freq: 260, decay: false });
        noiseBurst(ctx, swell, { kind: 'pink', t, dur, gain: 0.12, filter: 'bandpass', freq: 700, q: 0.7, decay: false });
        for (const f of [41, 55.5, 83]) tone(ctx, swell, { type: 'sawtooth', freq: f, t, dur, gain: 0.05 });
        for (let i = 0; i < 9; i++) thump(swell, t + 0.6 + i * 0.68, rand(60, 85), 0.35, 0.2);
        return dur;
      },
      // Der Kessel wird still: Dampf entweicht, der Druck fällt hörbar ab
      boiler_hush: (d, t) => { noiseBurst(ctx, d, { kind: 'pink', t, dur: 1.1, gain: 0.3, filter: 'highpass', freq: 1800 }); thump(d, t, 70, 0.5, 0.4); return 1.2; },
      valve: (d, t) => { creak(d, t, 0.55, rand(420, 560), 0.16); click(d, t + 0.55, 0.2, 1500); return 0.7; },
      pipes_scream: (d, t) => {
        for (let i = 0; i < 7; i++) this.vocal(d, t + rand(0, 0.5), rand(240, 620), pick(['a', 'i', 'e']), rand(1.8, 3.2), 0.075, { wobble: 0.04, breath: 0.5, f0End: rand(180, 520) });
        for (let i = 0; i < 8; i++) tone(ctx, d, { freq: rand(400, 1900), t: t + i * 0.3, dur: 0.7, gain: 0.03, decay: true });
        return 3.6;
      },
      // ---------- Schlafsaal und Saal
      bed_creak: (d, t) => { for (let i = 0; i < 3; i++) creak(d, t + i * rand(0.2, 0.34), rand(0.18, 0.36), rand(260, 420), 0.07); return 1.1; },
      clap: (d, t) => { noiseBurst(ctx, d, { t, dur: 0.045, gain: 0.7, filter: 'bandpass', freq: 1300, q: 0.9 }); noiseBurst(ctx, d, { t: t + 0.008, dur: 0.09, gain: 0.3, filter: 'bandpass', freq: 700, q: 0.8 }); return 0.3; },
      creak: (d, t) => creak(d, t, rand(0.5, 1.4), rand(70, 160), 0.09),
      drip: (d, t) => { tone(ctx, d, { freq: rand(1100, 1800), freqEnd: 500, t, dur: 0.07, gain: 0.12, decay: true }); tone(ctx, d, { freq: 2600, t, dur: 0.02, gain: 0.04, decay: true }); return 0.3; },
      knock: (d, t, o) => { const n = o.count ?? 3; for (let i = 0; i < n; i++) thump(d, t + i * rand(0.2, 0.32), 170, 0.5, 0.1); return n * 0.35; },
      scratch: (d, t) => {
        const src = noiseSource(ctx, 'white');
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = rand(2500, 4000);
        bp.Q.value = 4;
        const g = ctx.createGain();
        const dur = rand(0.7, 1.4);
        g.gain.setValueAtTime(0, t);
        for (let i = 0; i < 14; i++) g.gain.linearRampToValueAtTime(rand(0.02, 0.2), t + (i / 14) * dur);
        g.gain.linearRampToValueAtTime(0, t + dur);
        src.connect(bp).connect(g).connect(d);
        src.start(t);
        src.stop(t + dur + 0.05);
        return dur;
      },
      footstep: (d, t, o) => { step(d, t, o.surface ?? 'wood'); return 0.6; },

      // ---------- Körper
      breath: (d, t, o) => {
        const inhale = o.variant !== 'out';
        const exhale = o.variant !== 'in';
        let tt = t;
        const one = (rise: number, fall: number, g: number, f0: number, f1: number) => {
          const src = noiseSource(ctx, 'pink');
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 0.9;
          bp.frequency.setValueAtTime(f0, tt);
          bp.frequency.linearRampToValueAtTime(f1, tt + rise + fall);
          const gn = ctx.createGain();
          gn.gain.setValueAtTime(0.0001, tt);
          gn.gain.linearRampToValueAtTime(g, tt + rise);
          gn.gain.linearRampToValueAtTime(0.0001, tt + rise + fall);
          src.connect(bp).connect(gn).connect(d);
          src.start(tt, Math.random() * 2);
          src.stop(tt + rise + fall + 0.05);
          tt += rise + fall;
        };
        if (inhale) one(0.5, 0.25, 0.28, 700, 1500);
        if (inhale && exhale) tt += 0.15;
        if (exhale) one(0.18, 0.9, 0.22, 1200, 500);
        return tt - t + 0.3;
      },
      gasp: (d, t) => { noiseBurst(ctx, d, { kind: 'pink', t, dur: 0.35, gain: 0.45, filter: 'bandpass', freq: 1800, freqEnd: 900, q: 1, attack: 0.04 }); return 0.5; },
      whisper: (d, t, o) => {
        const n = 3 + Math.floor(rand(0, 5));
        let tt = t;
        for (let i = 0; i < n; i++) {
          const v = pick(Object.keys(VOWELS));
          const [f1, f2] = VOWELS[v];
          const dur = rand(0.08, 0.28);
          const src = noiseSource(ctx, 'white');
          const b1 = ctx.createBiquadFilter();
          b1.type = 'bandpass'; b1.frequency.value = f1 * 1.6; b1.Q.value = 4;
          const b2 = ctx.createBiquadFilter();
          b2.type = 'bandpass'; b2.frequency.value = f2 * 1.2; b2.Q.value = 5;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass'; hp.frequency.value = 600;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, tt);
          g.gain.linearRampToValueAtTime(0.5, tt + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, tt + dur);
          src.connect(b1).connect(g);
          src.connect(b2).connect(g);
          g.connect(hp).connect(d);
          src.start(tt, Math.random());
          src.stop(tt + dur + 0.05);
          tt += dur + rand(0.02, 0.12) + (chance(0.2) ? 0.25 : 0);
        }
        return tt - t + 0.3;
      },
      child_laugh: (d, t) => {
        const n = 3 + Math.floor(rand(0, 3));
        let f = rand(520, 640);
        for (let i = 0; i < n; i++) {
          this.vocal(d, t + i * 0.19, f, 'a', 0.12, 0.2, { breath: 0.5, f0End: f * 0.9 });
          f *= 0.94;
        }
        return n * 0.2 + 0.3;
      },
      lullaby: (d, t, o) => {
        const slow = 0.9;
        LULLABY.forEach((m, i) => {
          const wrong = this.engine.tension > 0.5 && chance(0.3) ? pick([1, -1, 6]) : 0;
          this.vocal(d, t + i * slow, mtof(m - 12 + wrong) * 2, i % 2 ? 'o' : 'u', slow * 0.95, 0.22, { vibrato: 0.01 + this.engine.tension * 0.02, wobble: 0.01 * this.engine.tension, breath: 0.4 });
        });
        return LULLABY.length * slow + 1;
      },
      // Juna summt echt: Sol Mi Do („Mor-gen-rot“, src/story/hum.ts). Die Fälschung des Nachhalls fällt
      // am Ende zu tief (Sol Mi Sib) und klingt schief. 'broken' bricht nach zwei Tönen ab.
      morgenlied: (d, t, o) => {
        const fake = o.variant === 'fake' || o.variant === 'wrong';
        const two = o.variant === 'two';
        const broken = o.variant === 'broken';
        const notes = two || broken ? [67, 64] : [67, 64, fake ? 58 : 60];
        // Zusammen mit den Pausen so lang wie humSeconds in src/story/hum.ts
        const lens = two ? [0.5, 0.56] : broken ? [0.52, 0.25] : [0.64, 0.64, 1.4];
        let tt = t;
        notes.forEach((m, i) => {
          this.humTone(d, tt, mtof(m), lens[i], fake);
          tt += lens[i] + 0.06;
        });
        return tt - t;
      },
      hum: (d, t, o) => { this.vocal(d, t, mtof(pick([52, 55, 59])), 'u', rand(1.2, 2.5), 0.25, { breath: 0.5, wobble: 0.02 }); return 3; },

      // ---------- Sensorik
      cam_on: (d, t) => { tone(ctx, d, { type: 'square', freq: 600, t, dur: 0.06, gain: 0.04 }); tone(ctx, d, { type: 'square', freq: 900, t: t + 0.08, dur: 0.08, gain: 0.04 }); click(d, t + 0.18, 0.15); return 0.35; },
      cam_blip: ui(1250, 0.05, 0.05, 'square'),
      scan: (d, t) => { tone(ctx, d, { freq: 300, freqEnd: 1800, t, dur: 0.9, gain: 0.06, attack: 0.05 }); tone(ctx, d, { freq: 305, freqEnd: 1820, t, dur: 0.9, gain: 0.04, attack: 0.05 }); return 1; },
      rec_start: (d, t) => { tone(ctx, d, { type: 'square', freq: 780, t, dur: 0.07, gain: 0.04 }); tone(ctx, d, { type: 'square', freq: 1170, t: t + 0.12, dur: 0.1, gain: 0.04 }); return 0.3; },
      // Fehlerton eines Betriebssystems, das es nicht gibt (act4.song, falscher Absturz)
      system_error: (d, t) => { for (const [f, w] of [[523, 0], [392, 0.13]] as const) for (const k of [1, 2, 3]) tone(ctx, d, { freq: f * k, t: t + w, dur: 0.7, gain: 0.16 / k ** 1.5, attack: 0.004, decay: true }); return 0.9; },
      sensor_fail: (d, t) => { for (let i = 0; i < 4; i++) tone(ctx, d, { type: 'square', freq: i % 2 ? 330 : 440, t: t + i * 0.22, dur: 0.18, gain: 0.1 }); thump(d, t, 55, 0.5, 0.4); return 1.1; },
      lockdown: (d, t) => {
        for (let i = 0; i < 3; i++) tone(ctx, d, { type: 'sawtooth', freq: 380, freqEnd: 760, t: t + i * 0.7, dur: 0.65, gain: 0.12, attack: 0.1 });
        thump(d, t, 48, 0.8, 0.6);
        return 2.3;
      },
      // „Geschafft“ für alle, die gerade nichts sehen: zwei warme Töne aus der Gegensprechanlage, leise und ohne Glocke
      signal_ok: (d, t) => { [69, 74].forEach((m, i) => { tone(ctx, d, { freq: mtof(m), t: t + i * 0.2, dur: 0.9 - i * 0.1, gain: 0.1, attack: 0.012, decay: true }); tone(ctx, d, { type: 'triangle', freq: mtof(m) / 2, t: t + i * 0.2, dur: 0.6, gain: 0.035, attack: 0.02, decay: true }); }); return 1.3; },
      // Ein Schritt „Band löschen“: Rauschen des Laufwerks, darin ein Ton, der von Schritt zu Schritt steigt. Weich und leise, damit ihn das Mikrofon über Boxen nicht für den Spieler hält
      band_lauf: (d, t, o) => {
        const f = mtof(50 + Math.min(12, Number(o.variant ?? 0) * 1.7));
        noiseBurst(ctx, d, { kind: 'pink', t, dur: 1.15, gain: 0.02, filter: 'bandpass', freq: 2600, q: 0.5, attack: 0.25, decay: false });
        tone(ctx, d, { freq: f, freqEnd: f * 1.03, t, dur: 1.1, gain: 0.045, attack: 0.3 });
        return 1.2;
      },
      gesture_ok: (d, t) => { [76, 80, 83].forEach((m, i) => chime(d, t + i * 0.07, m, 0.1, 0.9)); return 1.2; },
      gesture_fail: (d, t) => { tone(ctx, d, { type: 'sawtooth', freq: 110, t, dur: 0.25, gain: 0.14 }); thump(d, t, 70, 0.4, 0.2); return 0.5; },
      eyes_close: (d, t) => { noiseBurst(ctx, d, { kind: 'pink', t, dur: 0.35, gain: 0.2, filter: 'lowpass', freq: 3000, freqEnd: 200 }); thump(d, t + 0.05, 70, 0.3, 0.2); return 0.5; },
      eyes_open: (d, t) => { noiseBurst(ctx, d, { kind: 'pink', t, dur: 0.3, gain: 0.2, filter: 'lowpass', freq: 200, freqEnd: 4000, attack: 0.2 }); return 0.4; },

      // ---------- Horror-Texturen
      flicker: (d, t) => buzzFlicker(d, t, 3 + Math.floor(rand(0, 6)), 1),
      power_down: (d, t) => {
        tone(ctx, d, { type: 'sawtooth', freq: 220, freqEnd: 28, t, dur: 1.6, gain: 0.2, attack: 0.01 });
        noiseBurst(ctx, d, { kind: 'brown', t, dur: 1.6, gain: 0.3, filter: 'lowpass', freq: 800, freqEnd: 60 });
        thump(d, t + 1.55, 40, 0.5, 0.4);
        return 2;
      },
      power_up: (d, t) => {
        tone(ctx, d, { type: 'sawtooth', freq: 40, freqEnd: 240, t, dur: 1.2, gain: 0.14, attack: 0.3 });
        click(d, t + 1.2, 0.4, 800);
        return 1.5;
      },
      glitch: (d, t) => {
        for (let i = 0; i < 8; i++) {
          const tt = t + i * rand(0.02, 0.06);
          tone(ctx, d, { type: 'square', freq: rand(100, 4000), t: tt, dur: rand(0.01, 0.05), gain: 0.08 });
          noiseBurst(ctx, d, { t: tt, dur: 0.03, gain: 0.15, filter: 'highpass', freq: rand(1000, 6000) });
        }
        return 0.5;
      },
      static_burst: (d, t, o) => {
        const dur = rand(0.2, 0.6) * (o.count ?? 1);
        const src = noiseSource(ctx, 'white');
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass'; hp.frequency.value = 1500;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        for (let i = 0; i < 12; i++) g.gain.linearRampToValueAtTime(chance(0.4) ? 0 : rand(0.1, 0.4), t + (i / 12) * dur);
        g.gain.linearRampToValueAtTime(0, t + dur);
        src.connect(hp).connect(g).connect(d);
        src.start(t);
        src.stop(t + dur + 0.05);
        return dur;
      },
      gong: (d, t) => { for (const [r, g] of [[1, 1], [1.5, 0.5], [2.4, 0.4], [3.1, 0.25]]) tone(ctx, d, { freq: 130 * r, t, dur: 5, gain: 0.18 * g, attack: 0.01, decay: true }); noiseBurst(ctx, d, { t, dur: 0.4, gain: 0.2, filter: 'bandpass', freq: 800, q: 1 }); return 5; },
      kettle: (d, t) => { noiseBurst(ctx, d, { kind: 'pink', t, dur: 3, gain: 0.12, filter: 'highpass', freq: 3500, attack: 1.5, decay: false }); tone(ctx, d, { type: 'sine', freq: 2200, freqEnd: 2900, t: t + 2, dur: 1.2, gain: 0.04, attack: 0.5 }); click(d, t + 3.1, 0.3, 1500); return 3.5; },
      camera_flash: (d, t) => { click(d, t, 0.4, 1500); tone(ctx, d, { freq: 3800, freqEnd: 500, t: t + 0.03, dur: 0.9, gain: 0.05, decay: true }); return 1; },
      printer: (d, t) => { for (let i = 0; i < 14; i++) noiseBurst(ctx, d, { t: t + i * 0.09, dur: 0.06, gain: 0.12, filter: 'bandpass', freq: 1800, q: 2 }); return 1.5; },
      breath_headphones: (d, t, o) => { const e = this.engine; e.sfx.play('breath', { at: e.behind(0.15, -0.1, 0.2), delay: t - ctx.currentTime, gain: 1.2 * (o.gain ?? 1) }); void d; return 3; },
      barefoot_step: (d, t) => { noiseBurst(ctx, d, { kind: 'brown', t, dur: 0.13, gain: 0.5, filter: 'lowpass', freq: 480 }); noiseBurst(ctx, d, { kind: 'pink', t: t + 0.03, dur: 0.05, gain: 0.08, filter: 'highpass', freq: 1500 }); return 0.3; },
      tape_stop: (d, t) => { click(d, t, 0.35, 700); thump(d, t + 0.02, 80, 0.25, 0.12); return 0.4; },
      barefoot_circle: (d, t) => { for (let i = 0; i < 8; i++) noiseBurst(ctx, d, { kind: 'brown', t: t + i * 0.62, dur: 0.12, gain: 0.25, filter: 'lowpass', freq: 500 }); return 5.5; },
      glass_crack: (d, t) => { noiseBurst(ctx, d, { t, dur: 0.15, gain: 0.5, filter: 'highpass', freq: 3000 }); for (let i = 0; i < 6; i++) tone(ctx, d, { freq: rand(3000, 8000), t: t + i * 0.04, dur: 0.4, gain: 0.05, decay: true }); return 1; },
      dial_tone: (d, t) => { tone(ctx, d, { freq: 350, t, dur: 3, gain: 0.06, attack: 0.05 }); tone(ctx, d, { freq: 440, t, dur: 3, gain: 0.06, attack: 0.05 }); return 3; },
      tape_play: (d, t) => { click(d, t, 0.3, 800); thump(d, t, 90, 0.2, 0.1); noiseBurst(ctx, d, { kind: 'pink', t: t + 0.1, dur: 1.2, gain: 0.05, filter: 'bandpass', freq: 5000, q: 0.6 }); return 1.5; },
      phone_ring: (d, t) => { for (let i = 0; i < 2; i++) for (let k = 0; k < 16; k++) tone(ctx, d, { freq: k % 2 ? 480 : 440, t: t + i * 1.6 + k * 0.025, dur: 0.03, gain: 0.07 }); return 3.2; },
      doorbell: (d, t) => { [659, 523].forEach((freq, i) => tone(ctx, d, { freq, t: t + i * 0.55, dur: 1.4, gain: 0.12, decay: true })); return 2.2; },
      // ---------- Dinge zum Anfassen (docs/anfassen.md)
      // Tischglocke: harter Anschlag, die Schale schwingt in unharmonischen Teiltönen und schwebt leicht
      tischklingel: (d, t) => {
        click(d, t, 0.12, 3200);
        for (const [f, g, s] of [[2093, 0.1, 2.4], [2099, 0.06, 2.6], [4310, 0.045, 1.2], [6890, 0.022, 0.6], [9640, 0.01, 0.3]]) tone(ctx, d, { freq: f, t: t + 0.004, dur: s, gain: g, attack: 0.001, decay: true });
        return 2.6;
      },
      glas_klopfen: (d, t, o) => {
        const n = o.count ?? 2;
        for (let i = 0; i < n; i++) { const tt = t + i * 0.19; thump(d, tt, 240, 0.16, 0.05); for (const [f, g] of [[610, 0.09], [1420, 0.04], [2380, 0.018]]) tone(ctx, d, { freq: f * rand(0.98, 1.02), t: tt, dur: 0.16, gain: g, attack: 0.001, decay: true }); }
        return n * 0.19 + 0.2;
      },
      // Relais, Motor läuft an, Fach klappt
      automat: (d, t) => {
        click(d, t, 0.25, 900);
        tone(ctx, d, { type: 'sawtooth', freq: 48, freqEnd: 61, t: t + 0.12, dur: 1.15, gain: 0.05, attack: 0.15, release: 0.12 });
        noiseBurst(ctx, d, { kind: 'brown', t: t + 0.12, dur: 1.15, gain: 0.22, filter: 'bandpass', freq: 180, q: 0.8, attack: 0.15, decay: false });
        click(d, t + 1.3, 0.3, 600); thump(d, t + 1.31, 120, 0.3, 0.09);
        return 1.5;
      },
      flasche_faellt: (d, t) => {
        [0, 0.13, 0.22, 0.28].forEach((x, i) => { const g = 1 / (1 + i * 1.3); thump(d, t + x, 190, 0.24 * g, 0.06); for (const f of [1730, 2960, 4480]) tone(ctx, d, { freq: f * rand(0.97, 1.03), t: t + x, dur: 0.2, gain: 0.04 * g, attack: 0.001, decay: true }); });
        return 0.6;
      },
      // Latten unter gespanntem Tuch: Wind, der mit der Kurbel steigt und fällt
      windkurbel: (d, t) => {
        noiseBurst(ctx, d, { kind: 'pink', t, dur: 1.6, gain: 0.75, filter: 'bandpass', freq: 260, freqEnd: 940, q: 1.6, attack: 0.9, decay: false });
        noiseBurst(ctx, d, { kind: 'pink', t: t + 1.5, dur: 2, gain: 0.75, filter: 'bandpass', freq: 940, freqEnd: 210, q: 1.6, attack: 0.1 });
        for (let i = 0; i < 9; i++) creak(d, t + 0.1 + i * 0.3, 0.12, 230, 0.03);
        return 3.6;
      },
      stuhl_dreht: (d, t) => {
        noiseBurst(ctx, d, { kind: 'brown', t, dur: 1.5, gain: 0.7, filter: 'bandpass', freq: 420, freqEnd: 170, q: 1.2, attack: 0.06 });
        creak(d, t + 0.25, 0.35, 320, 0.05); creak(d, t + 1.05, 0.4, 250, 0.045);
        return 1.7;
      },
      bild_rueckt: (d, t) => { noiseBurst(ctx, d, { kind: 'pink', t, dur: 0.3, gain: 0.09, filter: 'bandpass', freq: 900, freqEnd: 1500, q: 1.1, attack: 0.06 }); thump(d, t + 0.3, 210, 0.14, 0.05); return 0.45; },
      // Ein Körnchen Sieden. Die Station schickt viele davon, mit steigender Lautstärke (house.ts).
      wasser_siedet: (d, t) => {
        noiseBurst(ctx, d, { kind: 'pink', t, dur: 0.6, gain: 0.26, filter: 'bandpass', freq: rand(700, 1100), q: 0.6, attack: 0.2 });
        for (let i = 0; i < 4; i++) { const f = rand(240, 520); tone(ctx, d, { freq: f, freqEnd: f * 1.7, t: t + rand(0.05, 0.45), dur: 0.06, gain: 0.035, decay: true }); }
        return 0.7;
      },
      giessen: (d, t) => {
        noiseBurst(ctx, d, { kind: 'white', t, dur: 0.6, gain: 0.05, filter: 'highpass', freq: 2600, attack: 0.15 });
        for (let i = 0; i < 6; i++) { const f = rand(500, 1300); tone(ctx, d, { freq: f, freqEnd: f * 1.4, t: t + rand(0, 0.5), dur: 0.05, gain: 0.03, decay: true }); }
        return 0.7;
      },
      regler_raste: (d, t) => { click(d, t, 0.09, 2100); return 0.05; },
      hoerer: (d, t) => { thump(d, t, 260, 0.18, 0.05); click(d, t + 0.015, 0.14, 1500); click(d, t + 0.09, 0.07, 1900); return 0.25; },
      // ---------- Ersatz, bis die Aufnahme geladen ist
      far_slam: (d, t) => { thump(d, t, 48, 0.5, 0.7); return 1; },
      upstairs: (d, t) => { for (let i = 0; i < 4; i++) thump(d, t + i * 0.65, 75, 0.25, 0.1); return 2.8; },
      drag: (d, t) => { noiseBurst(ctx, d, { kind: 'brown', t, dur: 1.8, gain: 0.3, filter: 'bandpass', freq: 220, freqEnd: 160, attack: 0.3 }); return 2; },
      chair: (d, t) => creak(d, t, 0.5, 210, 0.1),
      groan: (d, t) => { this.vocal(d, t, 82, 'u', 2.2, 0.12, { f0End: 66, breath: 0.6, wobble: 0.03 }); return 2.4; },
      pipe_hit: (d, t) => { for (const [f, g] of [[410, 0.16], [1130, 0.07], [2270, 0.03]]) tone(ctx, d, { freq: f, t, dur: 1.2, gain: g, attack: 0.002, decay: true }); return 1.3; },
      tape_garble: (d, t) => { for (let i = 0; i < 5; i++) this.vocal(d, t + i * 0.22, rand(90, 180), pick(['a', 'o', 'u']), 0.2, 0.12, { f0End: rand(60, 220), breath: 0.4 }); return 1.4; },
      riser: (d, t) => { noiseBurst(ctx, d, { t, dur: 1.1, gain: 0.4, filter: 'bandpass', freq: 300, freqEnd: 9000, q: 1.2, attack: 1, decay: false }); return 1.1; },
      door_heavy: (d, t) => { thump(d, t, 58, 0.7, 0.35); click(d, t + 0.12, 0.3, 900); return 0.8; },
      door_lock: (d, t) => { click(d, t, 0.3, 1300); thump(d, t + 0.03, 130, 0.16, 0.06); click(d, t + 0.09, 0.2, 900); return 0.25; },
      item_pickup: (d, t) => { noiseBurst(ctx, d, { kind: 'pink', t, dur: 0.11, gain: 0.09, filter: 'bandpass', freq: 1900, q: 0.7, attack: 0.02 }); click(d, t + 0.05, 0.06, 1600); return 0.2; },
      item_drop: (d, t) => { thump(d, t, 170, 0.22, 0.07); click(d, t + 0.01, 0.12, 1100); return 0.2; },
      // Blatt: anheben (dünn, steigend), durch die Luft (breit), auflegen (dumpf)
      page_turn: (d, t) => {
        noiseBurst(ctx, d, { kind: 'pink', t, dur: 0.2, gain: 0.07, filter: 'bandpass', freq: rand(1700, 2300), freqEnd: 4600, q: 0.8, attack: 0.05 });
        noiseBurst(ctx, d, { kind: 'pink', t: t + 0.16, dur: 0.34, gain: 0.1, filter: 'bandpass', freq: rand(3000, 3800), freqEnd: 1200, q: 0.6, attack: 0.12 });
        for (let i = 0; i < 4; i++) click(d, t + rand(0.03, 0.42), rand(0.015, 0.04), rand(2500, 5000));
        noiseBurst(ctx, d, { kind: 'brown', t: t + 0.5, dur: 0.09, gain: 0.16, filter: 'lowpass', freq: 700 });
        return 0.7;
      },
      book_open: (d, t) => {
        thump(d, t, 150, 0.14, 0.08);
        noiseBurst(ctx, d, { kind: 'pink', t: t + 0.08, dur: 0.42, gain: 0.08, filter: 'bandpass', freq: 900, freqEnd: 2600, q: 0.7, attack: 0.16 });
        thump(d, t + 0.62, 105, 0.26, 0.12);
        return 0.9;
      },
      torch: (d, t) => { click(d, t, 0.2, 2600); return 0.1; },
      // Schocks bestehen ohne Aufnahme allein aus shocks.ts.
      ...(Object.fromEntries(FIGUR_KLAENGE.map((n) => [n, () => 0])) as unknown as Record<FigurName, Fn>),
      shock_hit: () => 0, shock_scream: () => 0, shock_screech: () => 0, shock_static: () => 0,
      sub_boom: (d, t) => { thump(d, t, 55, 0.9, 0.9); return 1.5; },
    };
  }
}
