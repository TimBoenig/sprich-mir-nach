import { clamp, decimate, foldOctave, HighPass, levelStats, percentile, toDb, voicing } from './dsp';
import { ClearHearing } from './clear';
import { SpeakerLeak, VoiceEvidence } from './evidence';
import { DEFAULT_PROFILE, MicEvent, MicProfile, MicSignals, SensorState, SourceState, VoiceClass } from './types';

export interface Thresholds { quietRel: number; silentRel: number; breathMaxRel: number; speechMinRel: number; shoutMinRel: number; }

/** `sensitivityDb` > 0: quieter voices count (setting "microphone sensitivity"). */
export function thresholdsFor(p: MicProfile, sensitivityDb = 0): Thresholds {
  const whisperRel = p.whisperDb - p.floorDb, speechRel = p.speechDb - p.floorDb;
  // Uncalibrated: the default profile guesses a loud speaker. Real laptop/headset mics are often much
  // quieter, so speech counts from 15 dB over the (adaptive) room floor instead of the guess.
  const speechMin = p.confidence > 0 ? Math.max((whisperRel + speechRel) / 2, 14) : 15;
  return {
    quietRel: clamp(3 + p.floorSpreadDb, 4, 8),
    silentRel: clamp(1.5 + p.floorSpreadDb, 2.5, 4),
    breathMaxRel: Math.max(Math.max(whisperRel - 4, 9) - sensitivityDb, 5),
    speechMinRel: Math.max(speechMin - sensitivityDb, 8),
    shoutMinRel: Math.max(speechRel + 10, 30) - sensitivityDb,
  };
}

export interface AnalyzerOptions {
  profile?: MicProfile;
  /** Sekunden exakte Stille bis "muted". Echte Mikros rauschen immer > -100 dBFS. */
  muteAfterS?: number;
  simulated?: boolean;
}

const VOCAL: VoiceClass[] = ['whisper', 'speech', 'shout'];
const RANK: Record<VoiceClass, number> = { silent: 0, breath: 1, noise: 1, whisper: 2, speech: 3, shout: 4 };

/** Rauschsperren liefern zwischen den Worten digitale Stille. Für den Raumpegel zählt sie als so leise. */
const GATE_ROOM_DB = -68;
/** So lange gilt ein ununterbrochener Ton als Stimme (Summen) und nicht als neues Raumgeräusch (Lüfter, Netzbrumm). */
const TONE_IS_VOICE_S = 12;
/** Ab so viel gehörter Stimme richtet sich die Schrei-Schwelle nach dem Spieler. */
const VOICE_LEARN_S = 1.5;
/** Bevor so viel Stimme zu hören war, gibt es keinen Schrei: Wie laut ein Mikrofon normales Sprechen liefert, schwankt um 60 dB. */
const SHOUT_LEARN_S = 0.5;
/** So viel lauter als die eigene Stimme ist ein Schrei (dB); bei einem übersteuerten Mikrofon, das nicht lauter kann, weniger. */
const SHOUT_OVER = 8, SHOUT_OVER_HOT = 6;
/** Lauter muss niemand schreien: Mikrofone mit Pegelautomatik kommen kaum darüber. */
const SHOUT_CAP_DB = -14;
/** So stark darf die Tonhöhe beim Summen in 0,3 s wackeln (Halbtöne). Laien summen mit Vibrato und Schwankungen. */
const HUM_SPREAD = 1.5;

/** Ab so vielen Lücken gilt das Mikrofon als eines mit Rauschsperre; stumm ist es dann erst nach dieser Zeit. */
const GATE_AFTER = 4;
const GATE_MAX_S = 25;

/** Unruhiger Raum (Straße, Mitbewohner): Diese Zeitspanne wird betrachtet, und so viel Nachsicht gibt es höchstens (dB). */
const UNREST_S = 30, UNREST_MAX = 10;
/** Ein gleichmäßiger Raum schwankt schon von selbst um so viel. */
const UNREST_FREE = 4;
/** Wer so viel leiser spricht als der Spieler sonst, sitzt nicht am Mikrofon: erst nur noch „Flüstern“, dann Geräusch (dB). */
const FAR_VOICE = 14, OTHER_VOICE = 20;
/** Tiefer, starrer Ton: Netzbrummen, Kühlschrank, Lüfter. So starr und tief summt kein Mensch. */
const MACHINE_HZ = 130, MACHINE_SPREAD = 0.2, MACHINE_S = 1.5;

/** Stimmenähnliches im Hintergrund (Fernseher, Musik, Mitbewohner): so weit zurück, und so lange muss es zu hören gewesen sein. */
const MURMUR_S = 15, MURMUR_MIN_S = 2, MURMUR_FROM = 4;

/** Klicken der eigenen Tasten: Tastatur und Mikrofon melden sich nicht gleich schnell, deshalb wartet ein Knall einen Augenblick. */
const TAP_S = 0.3, SPIKE_WAIT_S = 0.08;
const CLATTER_S = 30, CLATTER_N = 4, CLATTER_OVER = 8;

export class MicAnalyzer {
  profile: MicProfile;
  th: Thresholds;
  private muteAfterS: number;
  simulated: boolean;
  private events: MicEvent[] = [];
  private source: SourceState = {};
  private lastSensor: SensorState = 'idle';
  private lastFrameT = -Infinity;

  private levelDb = -100; private slowDb = -100; private envDb = 0;
  private cls: VoiceClass = 'silent'; private pending: VoiceClass | null = null; private pendingN = 0;
  /** Schneller Pegel für die Einordnung: Nach einem Knall oder Satzende ist er sofort wieder unten. */
  private fastDb = -100; private pauseFor = 0;
  private heardS = 0; private voicedRun = 0; private unvoicedRun = 0;
  private voiceDb = NaN; private voiceS = 0;
  private quietFor = 0; private silentFor = 0; private vocalFor = 0; private mutedFor = 0; private lowFor = 0;
  private covered = false; private lastSpikeT = -Infinity;
  private voiceBuf = new Float32Array(512); private vSr = 12000;
  private vocalPeak: VoiceClass = 'silent'; private vocalStartT = 0;
  private bMax = 0; private bMin = 0; private bMaxT = 0; private lastBreathT = -Infinity; private breaths: number[] = [];
  private lastTickT = Infinity; private stalledT = -Infinity;
  private last: MicSignals | null = null; private pitchHist: { t: number; st: number }[] = [];
  /**
   * Adaptive room floor (dBFS), used while the profile is uncalibrated: the 15th percentile of the
   * frame levels of the last ~6 s, moving at most 4 dB/s up and 3 dB/s down. Every mic and room
   * then works without a "be quiet now" step, and speech pauses keep it honest.
   */
  private floorDb: number; private floorHist: number[] = []; private floorTarget: number; private floorAcc = 0;
  /** Very slow floor (drops 0.3 dB/s) for the "mic covered" check, so covering is not learned as the new room. */
  private refFloor: number;

  constructor(opts: AnalyzerOptions = {}) {
    this.profile = opts.profile ?? DEFAULT_PROFILE;
    this.th = thresholdsFor(this.profile);
    this.muteAfterS = opts.muteAfterS ?? 1.2;
    this.simulated = opts.simulated ?? false;
    this.floorDb = this.floorTarget = this.refFloor = this.profile.floorDb;
  }

  private evidence = new VoiceEvidence();
  private leak = new SpeakerLeak();
  /** Dasselbe Urteil noch einmal, aber am Klang des Raums vorbeigehört: für Stimmen, die im Lüfter untergehen. */
  private clear = new ClearHearing(); private clearEvidence = new VoiceEvidence();
  /** Pegel (dBFS), den das Spiel gerade selbst ausgibt. Was davon aus den Lautsprechern zurückkommt, zählt nicht als Spieler. */
  setPlayback(db: number) { this.leak.playing(db); }

  /** Pegel ohne Rumpeln und Netzbrummen, die sonst jeden Abstand zum Raum auffressen. */
  private level = new HighPass();
  private lowPitch: number[] = [];
  private unrestHist: number[] = []; private unrestAcc = 0; private unrestDb = 0;
  /** So stark schwankt der Raum von selbst (dB, 0 = gleichmäßig). Mechaniken, die Stille verlangen, ziehen das ab. */
  get unrest(): number { return this.unrestDb; }
  /** So lange (s) kann noch das Klicken einer Taste ankommen, die der Spieler gerade gedrückt hat. */
  private tapLeft = 0;
  /** Eigene Taste oder Maustaste: Ihr Klicken ist kein Geräusch des Spielers. Sonst zahlt, wer ein Mikrofon neben der Tastatur hat, fürs Laufen. */
  tap() {
    this.tapLeft = TAP_S; this.pendingSpike = null;
    // Kam der Klang vor der Tastenmeldung an, ist der Pegel schon oben und fiele nur langsam.
    if (!this.evidence.voiced && this.before.length) { this.levelDb = Math.min(this.levelDb, this.before[0]); this.fastDb = Math.min(this.fastDb, this.before[0]); }
  }
  /** Pegel der letzten Zehntelsekunde. */
  private before: number[] = [];
  private pendingSpike: { at: number; relDb: number } | null = null;
  private spikes: { t: number; rel: number }[] = [];
  /** Klappert es ohnehin dauernd (jemand tippt nebenan, Regen am Fenster), zählt nur noch, was deutlich lauter ist. */
  private usualSpike(t: number, rel: number): boolean {
    this.spikes = this.spikes.filter((s) => t - s.t < CLATTER_S);
    const usual = this.spikes.length >= CLATTER_N && rel < percentile(this.spikes.map((s) => s.rel), 0.8) + CLATTER_OVER;
    this.spikes.push({ t, rel });
    return usual;
  }
  /** Abstand zur eigenen Stimme, alle Zehntelsekunde: nur Stimmenähnliches, sonst null. */
  private chat: (number | null)[] = []; private chatAcc = 0; private murmurDb: number | null = null;
  private trackMurmur(below: number | null, dt: number) {
    if ((this.chatAcc += dt) < 0.1) return;
    this.chatAcc = 0;
    this.chat.push(below); if (this.chat.length > MURMUR_S * 10) this.chat.shift();
    const far = this.chat.filter((b): b is number => b !== null && b >= MURMUR_FROM);
    this.murmurDb = far.length < MURMUR_MIN_S * 10 ? null : percentile(far, 0.1);
  }
  private recentPeak: { t: number; db: number }[] = [];

  /** Lücken aus digitaler Stille, nach denen wieder etwas zu hören war. */
  private gaps = 0;
  private sensitivityDb = 0;
  setSensitivity(db: number) { this.sensitivityDb = db; this.th = thresholdsFor(this.profile, db); }
  setProfile(p: MicProfile) { this.profile = p; this.th = thresholdsFor(p, this.sensitivityDb); this.floorDb = this.floorTarget = this.refFloor = p.floorDb; this.evidence.reset(); this.floorHist = []; this.voiceDb = NaN; this.voiceS = 0; this.unrestHist = []; this.unrestDb = 0; this.chat = []; this.murmurDb = null; }
  /** Room floor in use (dBFS): calibrated, or learned from the last seconds. */
  get floor(): number { return this.profile.confidence > 0 ? this.profile.floorDb : this.floorDb; }

  /** Gelernte normale Sprechlautstärke (dBFS) oder null, solange zu wenig zu hören war. */
  /** Das Mikrofon hört das Spiel aus den Lautsprechern mit. */
  get speakers(): boolean { return this.leak.audible; }
  get voiceLevel(): number | null { return this.voiceS >= VOICE_LEARN_S ? this.voiceDb : null; }
  /** Schrei-Schwelle über dem Raum: 8 dB über der eigenen Stimme, sobald die bekannt ist, vorher nie. */
  get shoutRel(): number {
    if (this.profile.confidence > 0) return this.th.shoutMinRel;
    if (this.voiceS < SHOUT_LEARN_S) return Infinity;
    const v = this.voiceDb, over = this.voiceLevel === null ? SHOUT_OVER + 4 : SHOUT_OVER;
    const at = Math.max(Math.min(v + over, SHOUT_CAP_DB), v + SHOUT_OVER_HOT);
    return Math.max(at - this.floor - this.sensitivityDb, 14);
  }

  /** Sprechlautstärke aus einer früheren Sitzung mit demselben Mikrofon. */
  seedVoice(db: number) { if (Number.isFinite(db) && this.voiceS < VOICE_LEARN_S) { this.voiceDb = clamp(db, -90, 0); this.voiceS = VOICE_LEARN_S; } }
  /** Anderes Gerät: Raum, Stimme und Lautsprecher neu lernen, so schnell wie am Anfang. */
  newDevice() {
    this.floorHist = []; this.heardS = 0; this.voiceDb = NaN; this.voiceS = 0; this.unrestHist = []; this.unrestDb = 0; this.chat = []; this.murmurDb = null;
    this.gaps = 0; this.mutedFor = 0; this.lowFor = 0; this.recentPeak = []; this.level = new HighPass(); this.leak = new SpeakerLeak(); this.evidence.reset(); this.clear.reset(); this.clearEvidence.reset();
    this.refFloor = this.floorDb;
  }

  private trackFloor(rawDb: number, dt: number, ok: boolean) {
    if (this.profile.confidence > 0) return;
    // Gehaltene Töne sind der Spieler, nicht der Raum, sonst verschwindet langes Summen in seinem eigenen Ruhepegel.
    if (ok && (this.machine() || !(this.voicedRun > 0 && this.voicedRun < TONE_IS_VOICE_S))) {
      this.floorHist.push(Math.max(rawDb, GATE_ROOM_DB - 22 * Number(rawDb > -95)));
      const keep = Math.round(6 / dt);
      if (this.floorHist.length > keep) this.floorHist.splice(0, this.floorHist.length - keep);
    }
    this.floorAcc += dt;
    if (this.floorAcc >= 0.25 && this.floorHist.length >= Math.round(1 / dt)) {
      this.floorAcc = 0;
      const sorted = [...this.floorHist].sort((a, b) => a - b);
      this.floorTarget = clamp(sorted[Math.floor(sorted.length * 0.15)], -90, -30);
    }
    const d = this.floorTarget - this.floorDb;
    // Am Anfang ist der Raum nur geraten: schnell einpegeln, sonst fehlt an leisen Mikrofonen der erste Satz.
    this.heardS += dt;
    const fast = this.heardS < 5;
    this.floorDb += d > 0 ? Math.min(d, (fast ? 12 : 4) * dt) : Math.max(d, -(fast ? 40 : 10) * dt);
    this.refFloor = this.floorDb > this.refFloor ? this.floorDb : Math.max(this.floorDb, this.refFloor - 0.3 * dt);
  }
  private machine(): boolean {
    const n = this.lowPitch.length;
    return n > 0 && this.voicedRun >= MACHINE_S && percentile(this.lowPitch, 0.9) - percentile(this.lowPitch, 0.1) < MACHINE_SPREAD;
  }

  /** Was der Raum in der letzten halben Minute an Unruhe hatte, während der Spieler nicht sprach. */
  private trackUnrest(relDb: number, dt: number) {
    this.unrestAcc += dt;
    if (this.unrestAcc < 0.1) return;
    this.unrestAcc = 0;
    this.unrestHist.push(relDb);
    if (this.unrestHist.length > UNREST_S * 10) this.unrestHist.shift();
    if (this.unrestHist.length < 30) return;
    // Die eigene Stimme muss über der Nachsicht bleiben, sonst wäre Sprechen erlaubt, wo Stille verlangt ist.
    const room = Math.min(UNREST_MAX, (this.voiceLevel ?? this.floor + 28) - this.floor - 16);
    this.unrestDb = clamp(percentile(this.unrestHist, 0.88) - UNREST_FREE, 0, Math.max(0, room));
  }

  setSourceState(s: SourceState) { this.source = { ...this.source, ...s }; if (s.simulated !== undefined) this.simulated = s.simulated; }
  drainEvents(): MicEvent[] { const e = this.events; this.events = []; return e; }
  get signals(): MicSignals | null { return this.last; }

  private emit(e: MicEvent) { this.events.push(e); }

  private sensorState(): SensorState {
    const s = this.source;
    if (s.permission === 'denied') return 'denied';
    if (s.ended) return 'lost';
    if (s.trackMuted || s.trackEnabled === false) return 'muted';
    if (this.mutedFor >= (this.gaps >= GATE_AFTER ? GATE_MAX_S : this.muteAfterS)) return 'muted';
    return 'ok';
  }

  /** Ohne neue Frames (Gerät weg, Tab im Hintergrund): regelmäßig aufrufen. */
  tick(now: number): MicSignals | null {
    // Stand die ganze Seite (Laden, Tab im Hintergrund), warten die Frames noch in der Schlange: kein Ausfall des Mikrofons.
    if (now - this.lastTickT > 0.75) this.stalledT = now;
    this.lastTickT = now;
    if (now - this.stalledT < 0.5) return this.last;
    if (this.last && now - this.lastFrameT > 1.0 && this.last.sensor === 'ok') {
      this.setSensor(now, 'lost');
      this.last = { ...this.last, sensor: 'lost', t: now };
    }
    return this.last;
  }

  private setSensor(t: number, to: SensorState) {
    if (to !== this.lastSensor) { this.emit({ type: 'sensor', t, from: this.lastSensor, to }); this.lastSensor = to; }
  }

  push(samples: Float32Array, sr: number, t: number): MicSignals {
    const n = samples.length, dt = n / sr;
    this.lastFrameT = t;
    const st = levelStats(samples);
    const clean = this.level.run(samples, sr);
    const heardDb = toDb(levelStats(clean).rms), peakDb = toDb(st.peak);
    const th = this.th;

    // Mute: digitale Stille
    // Manche Geräte und Treiber (Rauschsperre im Headset, Stimmisolation) liefern zwischen den Worten selbst digitale
    // Stille. Wer nach solchen Lücken immer wieder zu hören ist, ist nicht stumm, sondern hat so ein Mikrofon.
    if (st.rms >= 1e-5 && this.mutedFor >= 0.4 && !this.source.trackMuted && this.mutedFor < GATE_MAX_S) this.gaps++;
    this.mutedFor = st.rms < 1e-5 ? this.mutedFor + dt : 0;
    const sensor = this.sensorState();
    this.trackFloor(heardDb, dt, sensor === 'ok');
    const floor = this.floor;
    this.setSensor(t, sensor);

    // Das Spiel selbst aus den Lautsprechern: für alles Weitere so still wie der Raum. Eine Stimme in üblicher Lautstärke kommt immer durch.
    const echo = heardDb < this.leak.push(heardDb, floor, dt, (this.voiceLevel ?? floor + 32) - 9);

    const factor = Math.max(1, Math.round(sr / 12000));
    const dec = decimate(clean, factor); this.vSr = sr / factor;
    if (dec.length >= this.voiceBuf.length) this.voiceBuf.set(dec.subarray(dec.length - this.voiceBuf.length));
    else { this.voiceBuf.copyWithin(0, dec.length); this.voiceBuf.set(dec, this.voiceBuf.length - dec.length); }
    // Stimmhaftigkeit (nur wenn überhaupt Energie da ist)
    let v = { strength: 0, f0: null as number | null };
    if (!echo && heardDb - floor > 6 && sensor === 'ok') v = voicing(this.voiceBuf, this.vSr);

    this.tapLeft = Math.max(0, this.tapLeft - dt);
    const click = this.tapLeft > 0 && v.strength < 0.6 && !this.evidence.voiced && !this.evidence.whispered;
    const rawDb = echo || click ? Math.min(heardDb, floor) : heardDb;

    // Pegelglättung
    const tau = rawDb > this.levelDb ? 0.04 : 0.35;
    this.levelDb += (1 - Math.exp(-dt / tau)) * (rawDb - this.levelDb);
    this.before.push(this.levelDb); if (this.before.length > SPIKE_WAIT_S / dt + 1) this.before.shift();
    const relDb = this.levelDb - floor;
    const rawRel = rawDb - floor;

    const ftau = rawDb > this.fastDb ? 0.025 : 0.1;
    this.fastDb += (1 - Math.exp(-dt / ftau)) * (Math.max(rawDb, -100) - this.fastDb);
    const fastRel = this.fastDb - floor;

    const voicedNow = v.strength >= 0.6 && rawRel > 6;
    if (voicedNow) { this.voicedRun += dt; this.unvoicedRun = 0; } else if ((this.unvoicedRun += dt) > 0.3) this.voicedRun = 0;

    // Ohne messbare Tonhöhe liegt der Ton unter jeder Stimme (Netzbrummen mit 50 Hz).
    if (voicedNow && (v.f0 ?? 0) < MACHINE_HZ) { this.lowPitch.push(v.f0 ? 12 * Math.log2(v.f0 / 440) : 0); if (this.lowPitch.length > MACHINE_S / dt) this.lowPitch.shift(); }
    else if (this.unvoicedRun > 0.1 || voicedNow) this.lowPitch = [];

    // Tonhöhenverlauf → Summen / Ton halten
    let semitone = v.f0 && v.strength >= 0.6 ? 12 * Math.log2(v.f0 / 440) : null;
    if (semitone !== null) {
      // Oktavsprünge der Tonhöhenmessung gehören zum selben Ton
      if (this.pitchHist.length >= 3) semitone = foldOctave(semitone, percentile(this.pitchHist.map((p) => p.st), 0.5));
      this.pitchHist.push({ t, st: semitone });
    } else if (v.strength < 0.5) this.pitchHist = [];
    this.pitchHist = this.pitchHist.filter((p) => t - p.t <= 0.3);
    let humming = false;
    if (this.pitchHist.length >= Math.min(6, Math.floor(0.25 / dt)) && semitone !== null) {
      const sts = this.pitchHist.map((p) => p.st);
      humming = percentile(sts, 0.9) - percentile(sts, 0.1) < HUM_SPREAD && fastRel >= th.quietRel;
    }

    this.evidence.push(clean, sr, { dt, rel: sensor === 'ok' ? rawRel : 0, voicing: v.strength, semitone, f0: v.f0 });
    const { voiced, whispered } = this.evidence;
    const c = this.clear.push(clean, sr, this.voiceBuf, this.vSr, dt, this.voicedRun > 0 && !this.machine());
    this.clearEvidence.push(clean, sr, { dt, rel: sensor === 'ok' && !echo ? c.rel : 0, voicing: c.voicing, semitone: c.f0 && c.voicing >= 0.6 ? 12 * Math.log2(c.f0 / 440) : null, f0: c.f0 }, c);

    // Klassifikation pro Frame
    let cand: VoiceClass;
    const shoutRel = this.shoutRel;
    // In einem lauten Raum (Lüfter) hebt sich eine normale Stimme nur wenig ab. Ist sie am Klang belegt, reicht das.
    const voiceRel = voiced ? Math.max(5, th.breathMaxRel - clamp((floor + 52) / 3, 0, 4)) : th.breathMaxRel;
    this.recentPeak = this.recentPeak.filter((p) => t - p.t < 1);
    this.recentPeak.push({ t, db: this.fastDb });
    const below = this.voiceLevel === null ? 0 : this.voiceLevel - this.recentPeak.reduce((m, p) => Math.max(m, p.db), -100);
    if (sensor !== 'ok' || fastRel < th.quietRel) cand = 'silent';
    else if (v.strength >= 0.5) cand = fastRel >= shoutRel ? 'shout' : fastRel >= th.speechMinRel ? 'speech' : fastRel >= voiceRel ? 'whisper' : 'breath';
    // Zischlaute (s, sch, f) mitten im Satz sind laut und stimmlos: Sie gehören zur Stimme davor.
    else if (this.vocalFor > 0 && fastRel >= voiceRel) cand = this.cls === 'shout' && fastRel < shoutRel ? 'speech' : this.cls;
    else cand = fastRel >= th.breathMaxRel ? 'whisper' : 'breath';
    // Laut genug heißt noch nicht Stimme: Ohne Beleg in der letzten Sekunde ist es ein Geräusch.
    if (VOCAL.includes(cand) && !voiced) cand = whispered ? 'whisper' : 'noise';
    else if (cand === 'breath' && whispered && fastRel >= 6) cand = 'whisper';

    // Fernseher oder Mitbewohner: eine echte Stimme, aber viel leiser als die des Spielers.
    if (voiced && VOCAL.includes(cand) && below > FAR_VOICE) cand = below > OTHER_VOICE ? 'noise' : 'whisper';

    // Spike: plötzlich, laut, unstimmhaft
    let spike = false;
    if (sensor === 'ok' && rawDb - this.slowDb > 14 && rawRel > 12 && v.strength < 0.5 && t - this.lastSpikeT > 0.35) {
      this.lastSpikeT = t;
      if (!this.usualSpike(t, rawRel)) this.pendingSpike = { at: t, relDb: rawRel };
    }
    if (this.pendingSpike && t - this.pendingSpike.at >= SPIKE_WAIT_S) {
      spike = true;
      this.emit({ type: 'spike', t, relDb: this.pendingSpike.relDb });
      this.pendingSpike = null;
    }
    this.slowDb += (1 - Math.exp(-dt / 0.6)) * (rawDb - this.slowDb);

    // Entprellen
    if (cand !== this.cls) {
      if (cand === this.pending) this.pendingN++;
      // Der Anfang eines Satzes springt zwischen Flüstern und Sprechen. Beides ist Stimme, also nicht neu zählen.
      else if (this.pending && VOCAL.includes(cand) && VOCAL.includes(this.pending)) { this.pending = cand; this.pendingN++; }
      else { this.pending = cand; this.pendingN = 1; }
      const need = cand === 'silent' ? Math.ceil(0.25 / dt) : cand === 'shout' ? 1 : Math.ceil(0.06 / dt);
      if (this.pendingN >= need) {
        const from = this.cls;
        this.cls = cand; this.pending = null; this.pendingN = 0;
        this.emit({ type: 'class', t, from, to: cand });
        if (cand === 'shout') this.emit({ type: 'shout', t, relDb });
      }
    } else { this.pending = null; this.pendingN = 0; }
    if (sensor !== 'ok') this.cls = 'silent';

    const vocal = VOCAL.includes(this.cls);
    if (vocal) {
      if (this.vocalFor === 0) { this.vocalStartT = t; this.vocalPeak = this.cls; this.emit({ type: 'vocal-start', t, cls: this.cls }); }
      // Der Beleg braucht einen Augenblick. Diese Zeit hat der Spieler schon gesprochen.
      this.vocalFor += this.vocalFor === 0 ? Math.max(dt, this.evidence.since) : dt;
      if (RANK[this.cls] > RANK[this.vocalPeak]) this.vocalPeak = this.cls;
    } else if (this.vocalFor > 0) {
      this.emit({ type: 'vocal-end', t, durationS: this.vocalFor, peakCls: this.vocalPeak });
      this.vocalFor = 0;
    }

    // Was das Spiel selbst sein kann, ist keine Stimmprobe: Sonst gilt eine Figur aus lauten Boxen als Spieler und danach immer wieder.
    if (vocal && voicedNow && heardDb >= this.leak.reach && this.cls !== 'whisper' && (fastRel < shoutRel || this.voiceLevel === null)) {
      // Was deutlich leiser ist, ist oft gar nicht der Spieler (Fernseher): Es zieht den Wert nur sehr langsam herunter.
      // Eher die lauten Silben merken als den Durchschnitt, sonst gilt ein betontes Wort als Schrei.
      this.voiceS += dt;
      this.voiceDb = Number.isNaN(this.voiceDb) ? rawDb : this.voiceDb + (1 - Math.exp(-dt / (rawDb > this.voiceDb ? 0.4 : rawDb > this.voiceDb - 4 ? 8 : 120))) * (rawDb - this.voiceDb);
    }
    // Sprechpause ohne die Trägheit der Einordnung: ein Satz ist zu Ende, sobald der Pegel wirklich weg ist.
    this.pauseFor = rawRel >= th.breathMaxRel || (voicedNow && rawRel > 6) ? 0 : this.pauseFor + dt;

    if (sensor === 'ok' && this.cls !== 'speech' && this.cls !== 'shout') this.trackUnrest(relDb, dt);

    // Stille-Zähler (Spikes/Stimme setzen zurück)
    const loud = relDb >= th.quietRel + this.unrestDb || spike;
    this.quietFor = loud ? 0 : this.quietFor + dt;
    this.silentFor = relDb >= th.silentRel || spike ? 0 : this.silentFor + dt;

    // Abdeckung: Pegel klar unter Ruhepegel
    const coverRef = this.profile.confidence > 0 ? floor : this.refFloor;
    this.lowFor = sensor === 'ok' && this.levelDb - coverRef < -10 ? this.lowFor + dt : 0;
    const covered = this.lowFor > 3;
    if (covered !== this.covered) { this.covered = covered; this.emit({ type: 'covered', t, covered }); }

    this.detectBreath(t, dt, relDb, vocal && this.cls !== 'whisper', sensor === 'ok');
    this.breaths = this.breaths.filter((b) => t - b <= 30);
    const bpm = this.breaths.length >= 3 ? ((this.breaths.length - 1) / (this.breaths[this.breaths.length - 1] - this.breaths[0])) * 60 : null;

    const buried = this.clearEvidence.voiced || this.clearEvidence.whispered;
    this.trackMurmur(this.voiceLevel !== null && (vocal || buried || this.evidence.toneish) ? below : null, dt);

    const range = Math.max(this.profile.shoutDb - floor, 10);
    const sig: MicSignals = {
      t, dt, rawDb, levelDb: this.levelDb, peakDb, relDb, overRoom: relDb - this.unrestDb,
      loudness: clamp(relDb / range, 0, 1),
      voicing: v.strength, f0: v.f0, zcr: st.zcr,
      cls: this.cls, vocal, voiceSeen: voiced, whisperish: this.evidence.whisperish, toneish: this.evidence.toneish, buried, below: Math.max(0, below), murmur: this.murmurDb, noisyRoom: this.voiceLevel === null || this.voiceLevel - floor < 20, buriedHint: this.clearEvidence.maybeWhisper, quietFor: this.quietFor, silentFor: this.silentFor, vocalFor: this.vocalFor, pauseFor: this.pauseFor,
      humming, semitone, spike, sinceBreath: t - this.lastBreathT, breathsPerMin: bpm && isFinite(bpm) ? bpm : null,
      sensor, mutedFor: this.mutedFor, coveredSuspect: this.covered, clipping: st.peak >= 0.99,
      calibrated: this.profile.confidence > 0, simulated: this.simulated,
    };
    this.last = sig;
    return sig;
  }

  /** Atemzug = lokales Maximum der langsamen Hüllkurve im Atem-Pegelband, danach ≥2,5 dB Abfall. */
  private detectBreath(t: number, dt: number, relDb: number, voiced: boolean, ok: boolean) {
    this.envDb += (1 - Math.exp(-dt / 0.25)) * (relDb - this.envDb);
    if (!ok || voiced) { this.bMax = this.bMin = this.envDb; return; }
    if (this.envDb < this.bMin) this.bMin = this.envDb;
    if (this.envDb > this.bMax) { this.bMax = this.envDb; this.bMaxT = t; }
    const rise = this.bMax - this.bMin;
    const fall = this.bMax - this.envDb;
    if (fall >= 2.5 && rise >= 3 && this.bMax >= 3 && this.bMax <= this.th.breathMaxRel + 4 && this.bMaxT - this.lastBreathT > 0.8) {
      this.lastBreathT = this.bMaxT; this.breaths.push(this.bMaxT); this.bMin = this.envDb;
      this.emit({ type: 'breath', t: this.bMaxT, relDb: this.bMax });
    }
    if (fall >= 2.5) { this.bMax = this.envDb; this.bMin = Math.min(this.bMin, this.envDb); }
    if (this.envDb < 1) this.bMax = this.envDb;
  }
}
