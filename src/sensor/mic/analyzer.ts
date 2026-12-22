import { clamp, decimate, levelStats, toDb, voicing } from './dsp';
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

/** Ab so vielen Lücken gilt das Mikrofon als eines mit Rauschsperre; stumm ist es dann erst nach dieser Zeit. */
const GATE_AFTER = 4;
const GATE_MAX_S = 25;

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
  private quietFor = 0; private silentFor = 0; private vocalFor = 0; private mutedFor = 0; private lowFor = 0;
  private covered = false; private lastSpikeT = -Infinity;
  private voiceBuf = new Float32Array(512); private vSr = 12000;
  private vocalPeak: VoiceClass = 'silent'; private vocalStartT = 0;
  private bMax = 0; private bMin = 0; private bMaxT = 0; private lastBreathT = -Infinity; private breaths: number[] = [];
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

  /** Lücken aus digitaler Stille, nach denen wieder etwas zu hören war. */
  private gaps = 0;
  private sensitivityDb = 0;
  setSensitivity(db: number) { this.sensitivityDb = db; this.th = thresholdsFor(this.profile, db); }
  setProfile(p: MicProfile) { this.profile = p; this.th = thresholdsFor(p, this.sensitivityDb); this.floorDb = this.floorTarget = this.refFloor = p.floorDb; this.floorHist = []; }
  /** Room floor in use (dBFS): calibrated, or learned from the last seconds. */
  get floor(): number { return this.profile.confidence > 0 ? this.profile.floorDb : this.floorDb; }

  private trackFloor(rawDb: number, dt: number, ok: boolean) {
    if (this.profile.confidence > 0) return;
    if (ok && rawDb > -95) {
      this.floorHist.push(rawDb);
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
    this.floorDb += d > 0 ? Math.min(d, 4 * dt) : Math.max(d, -3 * dt);
    this.refFloor = this.floorDb > this.refFloor ? this.floorDb : Math.max(this.floorDb, this.refFloor - 0.3 * dt);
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
    const rawDb = toDb(st.rms), peakDb = toDb(st.peak);
    const th = this.th;

    // Mute: digitale Stille
    // Manche Geräte und Treiber (Rauschsperre im Headset, Stimmisolation) liefern zwischen den Worten selbst digitale
    // Stille. Wer nach solchen Lücken immer wieder zu hören ist, ist nicht stumm, sondern hat so ein Mikrofon.
    if (st.rms >= 1e-5 && this.mutedFor >= 0.4 && !this.source.trackMuted && this.mutedFor < GATE_MAX_S) this.gaps++;
    this.mutedFor = st.rms < 1e-5 ? this.mutedFor + dt : 0;
    const sensor = this.sensorState();
    this.trackFloor(rawDb, dt, sensor === 'ok');
    const floor = this.floor;
    this.setSensor(t, sensor);

    // Pegelglättung
    const tau = rawDb > this.levelDb ? 0.04 : 0.35;
    this.levelDb += (1 - Math.exp(-dt / tau)) * (rawDb - this.levelDb);
    const relDb = this.levelDb - floor;
    const rawRel = rawDb - floor;

    // Stimmhaftigkeit (nur wenn überhaupt Energie da ist)
    const factor = Math.max(1, Math.round(sr / 12000));
    const dec = decimate(samples, factor); this.vSr = sr / factor;
    if (dec.length >= this.voiceBuf.length) this.voiceBuf.set(dec.subarray(dec.length - this.voiceBuf.length));
    else { this.voiceBuf.copyWithin(0, dec.length); this.voiceBuf.set(dec, this.voiceBuf.length - dec.length); }
    let v = { strength: 0, f0: null as number | null };
    if (rawRel > 6 && sensor === 'ok') v = voicing(this.voiceBuf, this.vSr);

    // Tonhöhenverlauf → Summen / Ton halten
    const semitone = v.f0 && v.strength >= 0.7 ? 12 * Math.log2(v.f0 / 440) : null;
    if (semitone !== null) this.pitchHist.push({ t, st: semitone }); else if (v.strength < 0.5) this.pitchHist = [];
    this.pitchHist = this.pitchHist.filter((p) => t - p.t <= 0.3);
    let humming = false;
    if (this.pitchHist.length >= Math.min(5, Math.floor(0.25 / dt)) && v.strength >= 0.75) {
      const sts = this.pitchHist.map((p) => p.st);
      humming = Math.max(...sts) - Math.min(...sts) < 1.0 && relDb >= th.quietRel;
    }

    // Klassifikation pro Frame
    let cand: VoiceClass;
    if (sensor !== 'ok' || relDb < th.quietRel) cand = 'silent';
    else if (v.strength >= 0.5) cand = relDb >= th.shoutMinRel ? 'shout' : relDb >= th.speechMinRel ? 'speech' : relDb >= th.breathMaxRel ? 'whisper' : 'breath';
    else cand = relDb >= th.speechMinRel ? 'noise' : relDb >= th.breathMaxRel ? 'whisper' : 'breath';

    // Spike: plötzlich, laut, unstimmhaft
    let spike = false;
    if (sensor === 'ok' && rawDb - this.slowDb > 14 && rawRel > 12 && v.strength < 0.5 && t - this.lastSpikeT > 0.35) {
      spike = true; this.lastSpikeT = t;
      this.emit({ type: 'spike', t, relDb: rawRel });
    }
    this.slowDb += (1 - Math.exp(-dt / 0.6)) * (rawDb - this.slowDb);

    // Entprellen
    if (cand !== this.cls) {
      if (cand === this.pending) this.pendingN++; else { this.pending = cand; this.pendingN = 1; }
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
      this.vocalFor += dt;
      if (RANK[this.cls] > RANK[this.vocalPeak]) this.vocalPeak = this.cls;
    } else if (this.vocalFor > 0) {
      this.emit({ type: 'vocal-end', t, durationS: this.vocalFor, peakCls: this.vocalPeak });
      this.vocalFor = 0;
    }

    // Stille-Zähler (Spikes/Stimme setzen zurück)
    const loud = relDb >= th.quietRel || spike;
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

    const range = Math.max(this.profile.shoutDb - floor, 10);
    const sig: MicSignals = {
      t, dt, rawDb, levelDb: this.levelDb, peakDb, relDb,
      loudness: clamp(relDb / range, 0, 1),
      voicing: v.strength, f0: v.f0, zcr: st.zcr,
      cls: this.cls, vocal, quietFor: this.quietFor, silentFor: this.silentFor, vocalFor: this.vocalFor,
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
