import { Vec3, clamp, lerp, makeImpulse } from './synth';
import { Music } from './music';
import { Ambience } from './ambience';
import { Sfx, type SfxName } from './sfx';
import { Samples } from './samples';
import { Shocks } from './shocks';
import { Stalker } from './stalker';
import { VoiceEcho } from './voice';
import { Clock } from './clock';
import { ScorePlayer } from './scorePlayer';
import { HouseRadio } from './radio';

export type BusName = 'music' | 'ambience' | 'sfx' | 'voice';
export type RoomPreset = 'booth' | 'closet' | 'room' | 'tiled' | 'studio' | 'corridor' | 'concrete' | 'hall' | 'basement' | 'outside' | 'void';

export interface Bus {
  input: GainNode;
  /** Pegel der Hall-Sendung */
  send: GainNode;
}

/** `size`: Weg zur nächsten Wand in Metern (erste Rückwürfe). `wet` gilt für Geräusche, `voice` für Stimmen: Zu viel Hall macht sie unverständlich. */
const ROOMS: Record<RoomPreset, { seconds: number; damping: number; size: number; wet: number; voice: number }> = {
  /** Schalltot: man hört sich selbst. */
  booth: { seconds: 0.12, damping: 0.9, size: 0.8, wet: 0.04, voice: 0.02 },
  closet: { seconds: 0.35, damping: 0.8, size: 1.2, wet: 0.14, voice: 0.08 },
  room: { seconds: 0.9, damping: 0.6, size: 2.5, wet: 0.2, voice: 0.12 },
  tiled: { seconds: 1.1, damping: 0.2, size: 1.8, wet: 0.3, voice: 0.16 },
  studio: { seconds: 1.5, damping: 0.75, size: 5, wet: 0.28, voice: 0.16 },
  corridor: { seconds: 1.8, damping: 0.4, size: 1.4, wet: 0.32, voice: 0.17 },
  concrete: { seconds: 2.2, damping: 0.3, size: 3, wet: 0.38, voice: 0.18 },
  outside: { seconds: 0.7, damping: 0.85, size: 12, wet: 0.05, voice: 0.04 },
  hall: { seconds: 3.4, damping: 0.35, size: 9, wet: 0.42, voice: 0.22 },
  basement: { seconds: 2.4, damping: 0.55, size: 4, wet: 0.36, voice: 0.18 },
  void: { seconds: 6, damping: 0.2, size: 20, wet: 0.5, voice: 0.3 },
};

/**
 * DynamicsCompressorNode hebt von sich aus alles an, je stärker er eingestellt ist. Das macht Leises so laut wie Stimmen.
 * Der Faktor nimmt es zurück (gleiche Formel wie im Standard), damit unterhalb der Schwelle nichts lauter wird.
 */
function unmakeup(c: DynamicsCompressorNode): number {
  const th = c.threshold.value, knee = c.knee.value, r = c.ratio.value;
  const lin = (db: number): number => 10 ** (db / 20), toDb = (v: number): number => 20 * Math.log10(v);
  const t0 = lin(th), curve = (x: number, k: number): number => (x < t0 ? x : t0 + (1 - Math.exp(-k * (x - t0))) / k);
  const slope = (x: number, k: number): number => (toDb(curve(x * 1.001, k)) - toDb(curve(x, k))) / (toDb(x * 1.001) - toDb(x));
  const end = lin(th + knee);
  let lo = 0.1, hi = 10000, k = 5;
  for (let i = 0; i < 15; i++) { if (slope(end, k) < 1 / r) hi = k; else lo = k; k = Math.sqrt(lo * hi); }
  const full = knee > 0 ? lin(toDb(curve(end, k)) + (0 - (th + knee)) / r) : lin(th - th / r);
  return full ** 0.6;
}

/** Geräusche gegenüber Raumton und Musik. */
const SFX_TRIM = 1.4;

/**
 * Zentrale Audio-Engine. Muss nach einer Nutzergeste erzeugt/fortgesetzt werden
 * (`await AudioEngine.create()`), danach lässt sich alles über `setTension` steuern.
 */
/** resume() kann ohne Tonausgabe oder ohne Klick ewig warten (Firefox, Safari). Der Spielstart darf daran nie hängen. */
export function wake(ctx: AudioContext): Promise<void> {
  return Promise.race([ctx.resume().catch(() => {}), new Promise<void>((r) => setTimeout(r, 1500))]);
}

export class AudioEngine {
  readonly ctx: AudioContext;
  readonly buses: Record<BusName, Bus>;
  readonly master: GainNode;
  /** Wird für Stille, Ohrenklingeln und "Augen zu" abgesenkt. */
  readonly duck: GainNode;
  readonly muffleFilter: BiquadFilterNode;
  readonly reverbIn: GainNode;
  /** Zwei Hallräume: Beim Wechsel klingt der alte aus, während der neue schon antwortet. */
  private halls: { feed: GainNode; conv: ConvolverNode }[];
  private hall = 0;
  /** Dumpf wie `muffleFilter`, aber nur halb: Stimmen bleiben auch dann verständlich. */
  private voiceMuffle: BiquadFilterNode;
  /** Kerbe im Sprachbereich von allem, was keine Stimme ist, solange jemand spricht. */
  private carve: BiquadFilterNode;
  /** Stille nach einem Satz (`still`): schaltet Raum und Musik ab, nicht die Geräusche. */
  private stillGain: Record<'music' | 'ambience', GainNode>;
  private limiter: DynamicsCompressorNode;
  /** Letzter Regler vor dem Ausgang: zu, solange das Pausenmenü offen ist. */
  private gate: GainNode;
  private meter: AnalyserNode;
  private meterBuf: Float32Array<ArrayBuffer>;
  /** Wartezeiten, die in der Pause mit anhalten. */
  readonly clock = new Clock();
  held = false;

  /** Musik und Raumton treten zurück, solange jemand spricht. */
  private speechDuck: Record<BusName, GainNode | null> = { music: null, ambience: null, sfx: null, voice: null };
  private impulses = new Map<RoomPreset, AudioBuffer>();

  /** Schrecken: an der Sammelbremse und der Dämpfung vorbei, sonst wären sie so laut wie alles andere. */
  readonly hard: GainNode;
  /** Herzschlag: gehört dem Spieler, also ohne Hall und unabhängig vom Regler der Stimmen. */
  readonly pulse: GainNode;

  readonly samples: Samples;
  readonly music: Music;
  readonly ambience: Ambience;
  readonly sfx: Sfx;
  readonly shocks: Shocks;
  readonly stalker: Stalker;
  readonly voice: VoiceEcho;
  readonly score: ScorePlayer;
  readonly radio: HouseRadio;

  /** Aktuelle (geglättete) Spannung 0..1. 0 = fröhlich, 1 = Terror. */
  tension = 0;
  private tensionTarget = 0;
  private tensionRate = 0.1; // pro Sekunde
  private listenerPos: Vec3 = { x: 0, y: 1.7, z: 0 };
  private listenerFwd: Vec3 = { x: 0, y: 0, z: -1 };
  private listenerUp: Vec3 = { x: 0, y: 1, z: 0 };
  private room: RoomPreset = 'room';
  private eyesClosed = false;
  private muffleBase = 0;
  private tickTimer: number | undefined;
  private lastTick = 0;
  private tensionListeners = new Set<(t: number) => void>();
  /** Vom Modul gesetzt: wie viel Wand zwischen Quelle und Ohr liegt (0..1). */
  occlusion: ((at: Vec3) => number) | null = null;
  /** Situation zum Hinhören (rooms.ts LISTENING): Musik zurück, nichts wird verschluckt, kein Zufall in der Nähe. */
  listening = false;
  /** Einstellung „sanftere Schrecken“. Gilt für jeden Schock, egal wer ihn auslöst. */
  softShocks = false;
  /** Multiplikator für räumliche Quellen (Augen zu = schärferes Hören). */
  spatialBoost = 1;

  static async create(opts: { context?: AudioContext; base?: string } = {}): Promise<AudioEngine> {
    const ctx = opts.context ?? new AudioContext({ latencyHint: 'interactive' });
    if (ctx.state !== 'running') await wake(ctx);
    return new AudioEngine(ctx, opts.base);
  }

  constructor(ctx: AudioContext, base = './') {
    this.ctx = ctx;
    this.samples = new Samples(ctx, base);
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.duck = ctx.createGain();
    this.muffleFilter = ctx.createBiquadFilter();
    this.muffleFilter.type = 'lowpass';
    this.muffleFilter.frequency.value = 20000;
    this.muffleFilter.Q.value = 0.5;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -2;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.001;
    this.limiter.release.value = 0.08;

    this.gate = ctx.createGain();
    // Alles außer den Stimmen: gemeinsam zusammengehalten, damit es nicht über sie hinauswächst.
    const sum = ctx.createGain();
    this.carve = ctx.createBiquadFilter();
    this.carve.type = 'peaking';
    this.carve.frequency.value = 1900;
    this.carve.Q.value = 0.5;
    this.carve.gain.value = 0;
    const flat = ctx.createGain();
    flat.gain.value = unmakeup(comp);
    sum.connect(this.muffleFilter).connect(this.carve).connect(comp).connect(flat).connect(this.duck);
    // Stimmen laufen an der Sammelbremse vorbei: Ein Schlag oder die Musik drückt sie nicht mehr weg.
    this.voiceMuffle = ctx.createBiquadFilter();
    this.voiceMuffle.type = 'lowpass';
    this.voiceMuffle.frequency.value = 20000;
    this.voiceMuffle.Q.value = 0.5;
    const voiceComp = ctx.createDynamicsCompressor();
    voiceComp.threshold.value = -24;
    voiceComp.knee.value = 10;
    voiceComp.ratio.value = 2.5;
    voiceComp.attack.value = 0.006;
    voiceComp.release.value = 0.2;
    const voiceFlat = ctx.createGain();
    voiceFlat.gain.value = unmakeup(voiceComp) * 1.25;
    const voiceIn = ctx.createGain();
    voiceIn.connect(this.voiceMuffle).connect(voiceComp).connect(voiceFlat).connect(this.duck);
    this.pulse = ctx.createGain();
    this.pulse.connect(this.duck);
    this.hard = ctx.createGain();
    this.hard.connect(this.duck);
    const trim = ctx.createGain();
    trim.gain.value = unmakeup(this.limiter);
    this.duck.connect(this.limiter).connect(trim).connect(this.master).connect(this.gate).connect(ctx.destination);
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 2048;
    this.meterBuf = new Float32Array(this.meter.fftSize);
    // Wie im Mikrofon ohne Rumpeln gemessen (HighPass in dsp.ts), sonst rechnet es bei tiefem Raumton mit zu viel oder zu wenig Echo.
    const cut = ctx.createBiquadFilter(); cut.type = 'highpass'; cut.frequency.value = 110; cut.Q.value = -3.01;
    this.gate.connect(cut).connect(this.meter);

    // Hall
    this.reverbIn = ctx.createGain();
    this.halls = [0, 1].map((i) => {
      const feed = ctx.createGain(), conv = ctx.createConvolver();
      feed.gain.value = i === 0 ? 1 : 0;
      this.reverbIn.connect(feed).connect(conv).connect(sum);
      return { feed, conv };
    });
    this.halls[0].conv.buffer = this.impulse('room');

    const still = this.stillGain = { music: ctx.createGain(), ambience: ctx.createGain() };
    const mk = (name: BusName, sendLevel: number): Bus => {
      const input = ctx.createGain();
      const send = ctx.createGain();
      send.gain.value = sendLevel;
      let out = input;
      if (name !== 'voice') { out = this.speechDuck[name] = ctx.createGain(); input.connect(out); }
      if (name === 'music' || name === 'ambience') { const s = still[name]; out.connect(s); out = s; }
      if (name === 'sfx') { const g = ctx.createGain(); g.gain.value = SFX_TRIM; out.connect(g); out = g; }
      out.connect(name === 'voice' ? voiceIn : sum);
      out.connect(send).connect(this.reverbIn);
      return { input, send };
    };
    this.buses = { music: mk('music', 0.12), ambience: mk('ambience', 0.2), sfx: mk('sfx', ROOMS.room.wet), voice: mk('voice', ROOMS.room.voice) };

    const smack = ctx.createGain();
    smack.gain.value = 0.25;
    this.hard.connect(smack).connect(this.reverbIn);

    this.music = new Music(this);
    this.ambience = new Ambience(this);
    this.sfx = new Sfx(this);
    this.shocks = new Shocks(this);
    this.stalker = new Stalker(this);
    this.voice = new VoiceEcho(this);
    this.score = new ScorePlayer(this);
    this.radio = new HouseRadio(this);

    this.lastTick = performance.now();
    this.tickTimer = window.setInterval(() => this.tick(), 40);
  }

  // ---------------------------------------------------------------- Spannung

  /**
   * Hauptschalter von außen. 0 = fröhlicher Anfang, ~0.25 = erstes Unbehagen,
   * ~0.5 = Dread, ~0.8 = Terror, 1 = Höhepunkt.
   * @param rampSeconds Zeit, bis der Wert erreicht ist (0 = sofort).
   */
  setTension(value: number, rampSeconds = 4): void {
    this.tensionTarget = clamp(value);
    if (rampSeconds <= 0) {
      this.tension = this.tensionTarget;
      this.emitTension();
    } else {
      this.tensionRate = Math.abs(this.tensionTarget - this.tension) / rampSeconds;
    }
  }

  get targetTension(): number {
    return this.tensionTarget;
  }

  /** Ein einmaliges Stück läuft: Musik des Spiels weg, Raumton auf `room`. */
  covered = false;
  /** Wer dort steht, klingt nach sich selbst: übersetzt Schritt und Atem in den Klang der Figur (figuren.ts). */
  figur: ((name: SfxName, at: Vec3) => [SfxName, number][] | null) | null = null;
  cover(on: boolean, room = 1): void {
    this.covered = on;
    this.music.setCover(on);
    this.ambience.setCover(on ? room : 1);
  }

  /** Benannte Stufen für Story-Akte. */
  setStage(stage: 'happy' | 'off' | 'uneasy' | 'dread' | 'terror' | 'climax', rampSeconds = 6): void {
    const v = { happy: 0, off: 0.2, uneasy: 0.4, dread: 0.62, terror: 0.82, climax: 1 }[stage];
    this.setTension(v, rampSeconds);
  }

  onTension(cb: (t: number) => void): () => void {
    this.tensionListeners.add(cb);
    return () => this.tensionListeners.delete(cb);
  }

  private emitTension() {
    for (const cb of this.tensionListeners) cb(this.tension);
  }

  // --------------------------------------------------------------- Start/Stopp

  /** Startet Musik, Raumklang und Herzschlag-Logik. */
  start(): void {
    void this.samples.start();
    this.music.start();
    this.ambience.start();
  }

  stop(fade = 1.5): void {
    this.music.stop(fade);
    this.ambience.stop(fade);
    this.stalker.stop();
  }

  /**
   * Pausenmenü: Der ganze Ton des Spiels friert ein (Musik, Stimmen, Geräusche) und läuft bei `false` genau dort
   * weiter. Der Regler blendet kurz aus, damit nichts knackt.
   */
  hold(on: boolean): void {
    if (on === this.held) return;
    this.held = on;
    const g = this.gate.gain;
    if (on) {
      this.clock.hold();
      g.setTargetAtTime(0, this.ctx.currentTime, 0.012);
      window.setTimeout(() => { if (this.held) void this.ctx.suspend().catch(() => {}); }, 60);
    } else {
      this.clock.release();
      this.lastTick = performance.now();
      void this.ctx.resume().catch(() => {});
      g.cancelScheduledValues(this.ctx.currentTime);
      g.setTargetAtTime(1, this.ctx.currentTime, 0.03);
    }
  }

  /** Lautstärken der Busse (0..1) für Optionsmenü. */
  setVolume(bus: BusName | 'master', v: number): void {
    if (bus !== 'master') this.baseVol[bus] = clamp(v, 0, 1.5);
    const p = bus === 'master' ? this.master.gain : this.buses[bus].input.gain;
    p.setTargetAtTime(clamp(v, 0, 1.5), this.ctx.currentTime, 0.05);
  }

  private baseVol: Record<BusName, number> = { music: 1, ambience: 1, sfx: 1, voice: 1 };

  /** Senkt Musik, Ambience und Effekte um `amount` (0..1) für `seconds`. Die Stimme bleibt. */
  duckBuses(amount: number, seconds: number): void {
    const t = this.ctx.currentTime;
    for (const b of ['music', 'ambience', 'sfx'] as const) {
      const p = this.buses[b].input.gain;
      p.cancelScheduledValues(t);
      p.setTargetAtTime(this.baseVol[b] * (1 - clamp(amount)), t, 0.08);
      p.setTargetAtTime(this.baseVol[b], t + seconds, 0.4);
    }
  }

  speaking = false;
  /** Spricht jemand? Dann treten Musik (8 dB), Raumton (6 dB) und Geräusche (3 dB) zurück, schnell hin, langsam wieder her. */
  setSpeaking(on: boolean): void {
    if (on === this.speaking) return;
    this.speaking = on;
    this.makeRoom();
  }

  private humming: (() => void) | null = null;
  /** Junas Summen: so lange treten Musik (16 dB) und Raumton (10 dB) noch weiter zurück als beim Sprechen. */
  attend(seconds: number): void {
    this.humming?.();
    this.humming = this.clock.after(seconds * 1000, () => { this.humming = null; this.makeRoom(); });
    this.makeRoom();
  }

  private echoing: (() => void) | null = null;
  /** Die eigene Stimme des Spielers kommt aus dem Haus: Für sie wird genauso Platz gemacht wie für eine Figur. */
  yieldToEcho(seconds: number): void {
    this.echoing?.();
    this.echoing = this.clock.after(seconds * 1000, () => { this.echoing = null; this.makeRoom(); });
    this.makeRoom();
  }

  private makeRoom(): void {
    const spoken = this.speaking || !!this.echoing;
    const t = this.ctx.currentTime;
    for (const [b, talking, hummed] of [['music', 0.4, 0.16], ['ambience', 0.5, 0.32], ['sfx', 0.7, 0.7]] as const) {
      const p = this.speechDuck[b]!.gain;
      const low = this.humming ? hummed : spoken ? talking : 1;
      p.cancelScheduledValues(t);
      p.setTargetAtTime(low, t, low < 1 ? 0.08 : 0.6);
    }
    const talk = spoken || !!this.humming;
    this.carve.gain.cancelScheduledValues(t);
    this.carve.gain.setTargetAtTime(talk ? -5 : 0, t, talk ? 0.08 : 0.6);
  }

  private stillEnd: (() => void) | null = null;
  /** Läuft gerade eine gesetzte Stille? Dann schweigt auch der Zufall. */
  get isStill(): boolean { return this.stillEnd !== null; }
  /**
   * Stille mit Absicht: Raumton und Musik gehen für `seconds` ganz weg, Geräusche und Stimmen bleiben. Jeder Schritt klingt
   * dann nackt. Beginnt sie neu, während sie läuft, zählt das spätere Ende. `tief`: Auch das eigene Herz setzt aus
   * (vor den großen Schlägen, score.ts `VOR_DEM_SCHLAG`).
   */
  still(seconds: number, fade = 1.2, tief = false): void {
    this.tief ||= tief;
    const until = this.ctx.currentTime + seconds;
    if (this.stillEnd && until <= this.stillUntil) return;
    this.stillUntil = until;
    this.stillEnd?.();
    this.setStill(0, fade / 3);
    this.stillEnd = this.clock.after(seconds * 1000, () => this.endStill());
  }
  private stillUntil = 0;
  tief = false;
  /** Bricht eine gesetzte Stille ab, etwa weil ein einmaliges Stück beginnt. */
  endStill(fade = 4): void {
    if (!this.stillEnd) return;
    this.stillEnd();
    this.stillEnd = null;
    this.tief = false;
    this.setStill(1, fade / 3);
  }
  private setStill(v: number, k: number): void {
    const t = this.ctx.currentTime;
    for (const g of Object.values(this.stillGain)) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, Math.max(0.004, k)); }
  }

  /** Übernimmt Werte aus dem Einstellungsmenü (ui/settings.ts). */
  applySettings(s: { masterVolume?: number; musicVolume?: number; sfxVolume?: number; voiceVolume?: number }): void {
    if (s.voiceVolume !== undefined) this.setVolume('voice', s.voiceVolume);
    if (s.masterVolume !== undefined) this.setVolume('master', s.masterVolume);
    if (s.musicVolume !== undefined) this.setVolume('music', s.musicVolume);
    if (s.sfxVolume !== undefined) {
      this.setVolume('sfx', s.sfxVolume); this.setVolume('ambience', s.sfxVolume);
      this.hard.gain.setTargetAtTime(s.sfxVolume, this.ctx.currentTime, 0.05);
      this.pulse.gain.setTargetAtTime(s.sfxVolume, this.ctx.currentTime, 0.05);
    }
  }

  /** Pegel (dBFS), der gerade wirklich ausgegeben wird. Damit erkennt das Mikrofon den Ton des Spiels aus den Lautsprechern wieder. */
  outputDb(): number {
    if (this.ctx.state !== 'running') return -100;
    this.meter.getFloatTimeDomainData(this.meterBuf);
    let e = 0;
    for (const v of this.meterBuf) e += v * v;
    return Math.max(-100, 10 * Math.log10(e / this.meterBuf.length + 1e-12));
  }

  dispose(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.music.stop(0);
    this.ambience.stop(0);
    this.voice.detach();
    void this.ctx.close();
  }

  // ------------------------------------------------------------------ Hörer

  /** Jeden Frame aus der Spielwelt aufrufen (Kamera-Position und Blickrichtung). */
  setListener(pos: Vec3, forward: Vec3, up: Vec3 = { x: 0, y: 1, z: 0 }): void {
    this.listenerPos = pos;
    this.listenerFwd = forward;
    this.listenerUp = up;
    const l = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(pos.x, t, 0.02);
      l.positionY.setTargetAtTime(pos.y, t, 0.02);
      l.positionZ.setTargetAtTime(pos.z, t, 0.02);
      l.forwardX.setTargetAtTime(forward.x, t, 0.02);
      l.forwardY.setTargetAtTime(forward.y, t, 0.02);
      l.forwardZ.setTargetAtTime(forward.z, t, 0.02);
      l.upX.setTargetAtTime(up.x, t, 0.02);
      l.upY.setTargetAtTime(up.y, t, 0.02);
      l.upZ.setTargetAtTime(up.z, t, 0.02);
    } else {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  getListener(): { pos: Vec3; fwd: Vec3; up: Vec3 } {
    return { pos: this.listenerPos, fwd: this.listenerFwd, up: this.listenerUp };
  }

  /** Punkt `distance` Meter hinter dem Spieler (Standard-Gruselposition). */
  behind(distance = 1.2, side = 0, height = 0): Vec3 {
    const f = this.listenerFwd;
    const len = Math.hypot(f.x, f.z) || 1;
    const fx = f.x / len, fz = f.z / len;
    const rx = -fz, rz = fx; // rechts
    return {
      x: this.listenerPos.x - fx * distance + rx * side,
      y: this.listenerPos.y + height - 0.4,
      z: this.listenerPos.z - fz * distance + rz * side,
    };
  }

  /** Punkt vor/neben dem Spieler in Weltkoordinaten (Winkel 0 = vorn, + = rechts). */
  around(angleDeg: number, distance: number, height = 0): Vec3 {
    const f = this.listenerFwd;
    const base = Math.atan2(f.x, -f.z);
    const a = base + (angleDeg * Math.PI) / 180;
    return {
      x: this.listenerPos.x + Math.sin(a) * distance,
      y: this.listenerPos.y + height - 0.4,
      z: this.listenerPos.z - Math.cos(a) * distance,
    };
  }

  /** Erzeugt einen räumlichen Ausgang (HRTF-Panner → sfx-Bus). */
  createEmitter(at: Vec3, opts: { bus?: BusName; hard?: boolean; refDistance?: number; rolloff?: number; maxDistance?: number } = {}): Emitter {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = opts.refDistance ?? 1;
    p.rolloffFactor = opts.rolloff ?? 1.3;
    p.maxDistance = opts.maxDistance ?? 60;
    const g = this.ctx.createGain();
    g.gain.value = this.spatialBoost;
    const bus = opts.bus ?? 'sfx';
    let wall: BiquadFilterNode | undefined;
    // Durch Wände und geschlossene Türen kommt nur das Dumpfe. Was direkt am Spieler ist, bleibt klar, Stimmen immer.
    const near = Math.hypot(at.x - this.listenerPos.x, at.z - this.listenerPos.z) < 2.5;
    const o = bus === 'voice' || near || this.eyesClosed || this.listening ? 0 : clamp(this.occlusion?.(at) ?? 0);
    if (o > 0.02) {
      wall = this.ctx.createBiquadFilter();
      wall.type = 'lowpass';
      wall.Q.value = 0.4;
      wall.frequency.value = 9000 * Math.pow(420 / 9000, o);
      g.gain.value *= 1 - 0.35 * o;
      g.connect(wall).connect(p);
    } else g.connect(p);
    p.connect(opts.hard ? this.hard : this.buses[bus].input);
    const e = new Emitter(this, p, g, wall);
    e.setPosition(at);
    return e;
  }

  // ----------------------------------------------------------------- Räume

  private impulse(room: RoomPreset): AudioBuffer {
    let b = this.impulses.get(room);
    if (!b) this.impulses.set(room, (b = makeImpulse(this.ctx, ROOMS[room])));
    return b;
  }

  setRoom(room: RoomPreset): void {
    if (room === this.room) return;
    this.room = room;
    const cfg = ROOMS[room];
    const t = this.ctx.currentTime;
    // Nur die Zuleitung wechselt. Was im alten Raum schon hallt, klingt dort aus, statt an der Türschwelle abzureißen.
    const old = this.halls[this.hall];
    this.hall = 1 - this.hall;
    const next = this.halls[this.hall];
    old.feed.gain.cancelScheduledValues(t);
    old.feed.gain.setTargetAtTime(0, t, 0.08);
    next.conv.buffer = this.impulse(room);
    next.feed.gain.cancelScheduledValues(t);
    next.feed.gain.setTargetAtTime(1, t, 0.08);
    this.buses.sfx.send.gain.setTargetAtTime(cfg.wet, t, 0.1);
    this.buses.voice.send.gain.setTargetAtTime(cfg.voice, t, 0.1);
  }

  // ------------------------------------------------- Stille, Dämpfung, Augen

  /**
   * Lange unangenehme Stille. Alles bis auf (optional) ein winziges Restrauschen
   * wird abgesenkt. Gibt ein Promise zurück, das nach der Stille auflöst.
   */
  silence(seconds: number, opts: { fadeOut?: number; fadeIn?: number; floor?: number } = {}): Promise<void> {
    const t = this.ctx.currentTime;
    const out = opts.fadeOut ?? 0.12;
    const floor = opts.floor ?? 0.0;
    this.duck.gain.cancelScheduledValues(t);
    this.duck.gain.setTargetAtTime(floor, t, out / 3);
    const back = t + seconds;
    this.duck.gain.setTargetAtTime(1, back, (opts.fadeIn ?? 1.2) / 3);
    return new Promise((r) => this.clock.after(seconds * 1000, r));
  }

  /** 0 = klar, 1 = stark gedämpft (unter Wasser/Ohren zu). */
  setMuffle(amount: number, rampSeconds = 0.3): void {
    this.muffleBase = clamp(amount);
    this.applyMuffle(rampSeconds);
  }

  private applyMuffle(ramp: number, extra = 0) {
    const m = clamp(this.muffleBase + extra);
    const f = 20000 * Math.pow(350 / 20000, m);
    this.muffleFilter.frequency.cancelScheduledValues(this.ctx.currentTime);
    this.muffleFilter.frequency.setTargetAtTime(f, this.ctx.currentTime, Math.max(0.01, ramp / 3));
    this.voiceMuffle.frequency.setTargetAtTime(Math.max(f, 5000), this.ctx.currentTime, Math.max(0.01, ramp / 3));
  }

  /** Kurzzeitige Dämpfung nach einem Schock, erholt sich von selbst. */
  muffleBurst(amount: number, recoverSeconds: number): void {
    const t = this.ctx.currentTime;
    const f = 20000 * Math.pow(350 / 20000, clamp(amount));
    const p = this.muffleFilter.frequency;
    p.cancelScheduledValues(t);
    p.setValueAtTime(f, t);
    const base = 20000 * Math.pow(350 / 20000, this.muffleBase);
    p.setTargetAtTime(base, t + 0.2, recoverSeconds / 3);
  }

  /** Blind-Phase: Augen sind zu. Dämpft Höhen leicht und macht Räumliches deutlicher. */
  setEyesClosed(closed: boolean): void {
    if (closed === this.eyesClosed) return;
    this.eyesClosed = closed;
    this.spatialBoost = closed ? 1.6 : 1;
    this.setMuffle(closed ? 0.22 : 0, 0.25);
    this.ambience.setAttention(closed);
    this.sfx.play(closed ? 'eyes_close' : 'eyes_open');
  }

  // -------------------------------------------------------------- Hauptschleife

  private tick(): void {
    if (this.held) return;
    const now = performance.now();
    const dt = Math.min(0.25, (now - this.lastTick) / 1000);
    this.lastTick = now;
    if (this.tension !== this.tensionTarget) {
      const step = this.tensionRate * dt;
      this.tension =
        Math.abs(this.tensionTarget - this.tension) <= step
          ? this.tensionTarget
          : this.tension + Math.sign(this.tensionTarget - this.tension) * step;
      this.emitTension();
    }
    this.music.update(dt);
    this.ambience.update(dt);
    this.stalker.update(dt);
  }

  /** Hilfsfunktion für Module: linear über Spannung interpolieren. */
  byTension(a: number, b: number): number {
    return lerp(a, b, this.tension);
  }
}

/** Räumliche Klangquelle. */
export class Emitter {
  constructor(
    private engine: AudioEngine,
    readonly panner: PannerNode,
    /** Hier einspeisen. */
    readonly input: GainNode,
    private wall?: BiquadFilterNode,
  ) {}

  setPosition(p: Vec3, smooth = 0.03): void {
    const t = this.engine.ctx.currentTime;
    if (this.panner.positionX) {
      this.panner.positionX.setTargetAtTime(p.x, t, smooth);
      this.panner.positionY.setTargetAtTime(p.y, t, smooth);
      this.panner.positionZ.setTargetAtTime(p.z, t, smooth);
    } else {
      this.panner.setPosition(p.x, p.y, p.z);
    }
  }

  /** Nach `seconds` abbauen. */
  disposeAfter(seconds: number): void {
    this.engine.clock.after(seconds * 1000 + 100, () => {
      this.input.disconnect();
      this.wall?.disconnect();
      this.panner.disconnect();
    });
  }
}
