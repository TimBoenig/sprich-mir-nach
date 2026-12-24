/**
 * HorrorSystem: die komplette Horror-Logik ohne Browser und ohne Kern.
 * `module.ts` verbindet sie mit dem Spiel; Tests benutzen sie direkt.
 *
 *   const horror = new HorrorSystem({ emit, completeness, seed: 42 });
 *   horror.update(snapshot);                       // jedes Bild
 *   const r = await horror.run(new BlindPhase({ passage: 20, fakes: ['no_hum'] }));
 */
import { AMBIENT } from './ambient';
import { CalibrationTracker, type CalibrationMode } from './calibration';
import { LocalCompleteness, type CompletenessPort } from './completeness';
import { Director, type Act, type ActTuning } from './director';
import type { Mechanic, MechanicContext } from './mechanics';
import { DEFAULT_PROFILE, ProfileRecorder, type PlayerProfile } from './profile';
import { ReplayBuffer } from './replay';
import { Rng } from './rng';
import { Senses } from './senses';
import { SignalInterpreter, type Signals, type SignalTuning } from './signals';
import { Strain, type StrainConfig } from './strain';
import type { HorrorEvent, SensorSnapshot, VoiceClipId } from './types';

export type MechanicResult = 'passed' | 'failed' | 'aborted';

export interface HorrorSystemOptions {
  emit(e: HorrorEvent): void;
  completeness?: CompletenessPort;
  seed?: number;
  profile?: Partial<PlayerProfile>;
  signalTuning?: SignalTuning;
  strain?: StrainConfig;
  acts?: Record<Act, ActTuning>;
}

interface Running { m: Mechanic; resolve: (r: MechanicResult) => void }

export class HorrorSystem {
  readonly profile: PlayerProfile;
  readonly recorder = new ProfileRecorder();
  readonly signals: SignalInterpreter;
  readonly director: Director;
  readonly strain: Strain;
  readonly replay = new ReplayBuffer();
  readonly senses: Senses;
  readonly rng: Rng;
  readonly calibration: CalibrationTracker;
  readonly completeness: CompletenessPort;
  last: Signals | null = null;
  private running: Running[] = [];
  private ctx: MechanicContext;
  private emitFn: (e: HorrorEvent) => void;
  private erasedHere = false;

  constructor(o: HorrorSystemOptions) {
    this.emitFn = o.emit;
    const emit = (e: HorrorEvent) => this.emitFn(e);
    this.rng = new Rng(o.seed ?? 1);
    this.profile = { ...DEFAULT_PROFILE, ...o.profile, voiceClips: [...(o.profile?.voiceClips ?? [])], facts: { ...(o.profile?.facts ?? {}) } };
    this.completeness = o.completeness ?? new LocalCompleteness('donation', () => (this.last?.t ?? 0) * 1000);
    this.signals = new SignalInterpreter(this.profile, o.signalTuning);
    this.strain = new Strain(o.strain);
    this.director = new Director({ emit, rng: this.rng, profile: this.profile, replay: this.replay, strain: this.strain, completeness: this.completeness, ambient: AMBIENT, acts: o.acts });
    this.senses = new Senses(emit, this.director, this.profile);
    this.calibration = new CalibrationTracker(this.recorder, emit);
    this.ctx = { emit, director: this.director, profile: this.profile, rng: this.rng };
  }

  /** Laufende Situationen. */
  get active(): Mechanic[] { return this.running.map(r => r.m); }
  get current(): Mechanic | null { return this.running[0]?.m ?? null; }

  /** Fröhliches Minispiel beginnt/endet (siehe calibration.ts). */
  calibrate(mode: CalibrationMode | null, clip?: VoiceClipId, seconds?: number) { this.calibration.set(mode, this.last?.t ?? 0, clip, seconds); }

  /** Übernimmt die Messwerte aus dem Aufnahmetag. Ab jetzt richtet sich alles nach dem Spieler. */
  finishCalibration(): PlayerProfile {
    const built = this.recorder.build();
    Object.assign(this.profile, built, {
      voiceClips: [...new Set([...this.profile.voiceClips, ...built.voiceClips])],
      facts: { ...this.profile.facts, ...built.facts },
    });
    return this.profile;
  }

  /** Merker aus dem Aufnahmetag, z. B. remember('expressionsGiven', 'smile'). */
  remember(key: string, value: string | number | boolean) { this.recorder.fact(key, value); this.profile.facts[key] = value; }
  /** Eine Stimmaufnahme ist vorhanden (Mikro-Modul hält den Puffer). */
  hasClip(id: VoiceClipId) { if (!this.profile.voiceClips.includes(id)) this.profile.voiceClips.push(id); }
  dropClip(id: VoiceClipId) { this.profile.voiceClips = this.profile.voiceClips.filter((c) => c !== id); }

  setAct(act: Act) { this.director.setAct(act); }

  /** Story-Schock (z. B. Kipp-Moment am Ende von Akt 1). */
  scriptedShock(id: string, intensity = 1) { this.director.scriptedShock(id, intensity); }

  /** Sichere Kabine betreten/verlassen: Bild erholt sich, Band löschen einmal je Besuch. */
  enterSafeRoom() { this.director.safeRoom = true; this.erasedHere = false; }
  leaveSafeRoom() { this.director.safeRoom = false; }
  get canErase() { return this.director.safeRoom && !this.erasedHere; }
  markErased() { this.erasedHere = true; }

  /**
   * Startet eine Situation. Mehrere dürfen gleichzeitig laufen (Akt 4: Lauschen im
   * Blinzel-Raum). `exclusive` beendet vorher alle anderen.
   */
  run(m: Mechanic, exclusive = false): Promise<MechanicResult> {
    if (exclusive) this.abortAll();
    m.start(this.ctx, this.last?.t ?? 0);
    this.senses.attach(m);
    this.director.mechanicStarted(Math.max(m.load, ...this.active.map(a => a.load)));
    this.emitFn({ type: 'mechanic', id: m.id, state: 'started' });
    return new Promise(resolve => this.running.push({ m, resolve }));
  }

  abort(m: Mechanic) { const r = this.running.find(x => x.m === m); if (r) { m.stop?.(this.ctx); this.end(r, 'aborted'); } }
  abortAll() { for (const r of [...this.running]) { r.m.stop?.(this.ctx); this.end(r, 'aborted'); } }

  /** Einmal pro Bild aufrufen. */
  update(snap: SensorSnapshot): Signals {
    const s = this.signals.update(snap);
    this.last = s;
    this.replay.record(s);
    this.calibration.update(snap, s);
    this.director.update(s);
    const full = this.senses.update(s, this.current);
    for (const r of [...this.running]) {
      if (!this.running.includes(r)) continue; // in diesem Bild schon beendet: darf Lid und Anzeigen nicht wieder setzen
      const st = full ? 'failed' : r.m.update(s, this.ctx);
      // Auch wer scheitert, bekommt das Bild zurück (Lid, Anzeigen). Beim Bestehen räumt die Situation selbst auf.
      if (st === 'failed' && this.running.includes(r)) r.m.stop?.(this.ctx);
      if (st !== 'running') this.end(r, st);
    }
    this.strain.update(s.dt);
    return s;
  }

  private end(r: Running, result: MechanicResult) {
    const i = this.running.indexOf(r);
    if (i < 0) return;
    this.running.splice(i, 1);
    if (!this.running.length) this.director.mechanicEnded();
    this.emitFn({ type: 'mechanic', id: r.m.id, state: result });
    r.resolve(result);
    // Tod (Rohling erreicht) beendet alles, was sonst noch läuft.
    if (result === 'failed') for (const o of [...this.running]) { o.m.stop?.(this.ctx); this.end(o, 'aborted'); }
  }
}
