import { MicAnalyzer } from './analyzer';
import { MicCalibration, CalOptions } from './calibration';
import { VoiceRecorder } from './recorder';
import { MelodyTracker } from './melody';
import { MicEvent, MicProfile, MicSignals, MicSource } from './types';

type Handler<T extends MicEvent['type']> = (e: Extract<MicEvent, { type: T }>) => void;

/** Fassade für das Spiel: Quelle → Analyse → Signale/Events, Kalibrierung, Stimmaufnahme. */
export class MicSystem {
  readonly analyzer: MicAnalyzer;
  readonly recorder: VoiceRecorder;
  readonly melody = new MelodyTracker();
  calibration: MicCalibration | null = null;
  private handlers = new Map<string, Set<(e: any) => void>>();
  private rawHandlers = new Set<(x: Float32Array, sr: number) => void>();
  private frameHandlers = new Set<(s: MicSignals) => void>();
  private staleTimer: any = null;
  private clock: () => number;

  constructor(public source: MicSource, o: { profile?: MicProfile; recorder?: VoiceRecorder; clock?: () => number } = {}) {
    this.analyzer = new MicAnalyzer({ profile: o.profile, simulated: source.kind === 'keyboard' });
    this.recorder = o.recorder ?? new VoiceRecorder();
    this.clock = o.clock ?? (() => performance.now() / 1000);
  }

  get signals(): MicSignals | null { return this.analyzer.signals; }
  get profile(): MicProfile { return this.analyzer.profile; }

  async start() {
    await this.source.start((x, sr) => this.onFrame(x, sr), (s) => this.analyzer.setSourceState(s));
    this.staleTimer = setInterval(() => { const s = this.analyzer.tick(this.clock()); if (s) this.dispatch(); }, 500);
  }
  stop() { clearInterval(this.staleTimer); this.source.stop(); }

  /**
   * Zeit nach gehörten Samples statt nach Uhr: Ruckelt das Bild, kommen mehrere Tonstücke auf einmal an und hätten
   * sonst alle dieselbe Zeit. Töne wären dann zu kurz. Läuft beides auseinander (Pause, Gerätewechsel), gilt die Uhr.
   */
  private audioT = -Infinity;
  private audioTime(dt: number): number {
    const now = this.clock(), next = this.audioT + dt;
    return (this.audioT = Math.abs(now - next) > 0.6 ? now : next);
  }

  /** Für Tests und manuelles Treiben (Quelle ohne Timer). */
  onFrame(x: Float32Array, sr: number, t = this.audioTime(x.length / sr)) {
    const sig = this.analyzer.push(x, sr, t);
    this.recorder.feed(x, sr, sig);
    this.melody.feed(sig);
    this.rawHandlers.forEach((h) => h(x, sr));
    const cal = this.calibration;
    if (cal && !cal.profile) {
      cal.feed(sig);
      if (cal.profile) this.analyzer.setProfile(cal.profile);
    }
    this.frameHandlers.forEach((h) => h(sig));
    this.dispatch();
  }
  private dispatch() { for (const e of this.analyzer.drainEvents()) this.handlers.get(e.type)?.forEach((h) => h(e)); }

  on<T extends MicEvent['type']>(type: T, h: Handler<T>) { if (!this.handlers.has(type)) this.handlers.set(type, new Set()); this.handlers.get(type)!.add(h); return () => this.handlers.get(type)!.delete(h); }
  /** Rohframes mitlesen (z. B. für recordClip). */
  onRaw(h: (x: Float32Array, sr: number) => void) { this.rawHandlers.add(h); return () => this.rawHandlers.delete(h); }
  onSignals(h: (s: MicSignals) => void) { this.frameHandlers.add(h); return () => this.frameHandlers.delete(h); }

  startCalibration(o?: CalOptions) { this.calibration = new MicCalibration(o); return this.calibration; }
  /** Profil aus früherem Lauf wiederherstellen. */
  setProfile(p: MicProfile) { this.analyzer.setProfile(p); }
}
