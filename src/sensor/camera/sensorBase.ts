/** Shared plumbing for the webcam and the mock sensor. */
import type {
  CalibrationProfile,
  CalibrationSession,
  CalibrationStepId,
  CameraEventMap,
  CameraEventName,
  CameraFeatures,
  CameraSensor,
  CameraSignals,
  CameraSourceKind,
  CameraStatus,
} from './types';
import type { FaceDetail } from './analysis/face';
import { CameraSignalProcessor, type CameraTuning, type FrameObservation } from './processor';
import { CalibrationRun, DEFAULT_CALIBRATION_STEPS, loadCalibration, saveCalibration } from './calibration';

export interface SensorOptions {
  tuning?: Partial<CameraTuning>;
  /** Initial calibration; defaults to the one stored in localStorage. */
  calibration?: CalibrationProfile;
  /** Persist new calibrations to localStorage. Default true. */
  persistCalibration?: boolean;
  features?: Partial<CameraFeatures>;
}

type Listener = (p: unknown) => void;

export abstract class SensorBase implements CameraSensor {
  abstract readonly source: CameraSourceKind;
  protected readonly processor: CameraSignalProcessor;
  protected features: CameraFeatures;
  private listeners = new Map<CameraEventName, Set<Listener>>();
  private calibrationRun: CalibrationRun | null = null;
  private persist: boolean;

  constructor(source: CameraSourceKind, opts: SensorOptions = {}) {
    this.persist = opts.persistCalibration ?? true;
    const cal = opts.calibration ?? (typeof localStorage !== 'undefined' ? loadCalibration() : undefined);
    this.processor = new CameraSignalProcessor(source, (e, p) => this.emit(e, p), opts.tuning, cal);
    this.features = { face: true, hands: false, ...opts.features };
    this.processor.setHandTracking(this.features.hands);
  }

  get signals(): Readonly<CameraSignals> {
    return this.processor.signals;
  }

  /** Thresholds; mutate via setTuning. */
  get tuning(): Readonly<CameraTuning> {
    return this.processor.tuning;
  }

  setTuning(t: Partial<CameraTuning>): void {
    this.processor.tuning = { ...this.processor.tuning, ...t };
    this.processor.rebuildDebouncers();
  }

  abstract start(): Promise<CameraStatus>;
  abstract stop(): void;
  abstract getVideo(): HTMLVideoElement | null;
  abstract captureStill(maxWidth?: number): HTMLCanvasElement | null;
  abstract getFaceDetail(): FaceDetail | null;

  on<K extends CameraEventName>(event: K, cb: (payload: CameraEventMap[K]) => void): () => void {
    let set = this.listeners.get(event);
    if (!set) this.listeners.set(event, (set = new Set()));
    set.add(cb as Listener);
    return () => set!.delete(cb as Listener);
  }

  protected emit<K extends CameraEventName>(event: K, payload: CameraEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const cb of [...set]) {
      try {
        cb(payload);
      } catch (err) {
        console.error(`[camera] listener for "${event}" threw`, err);
      }
    }
  }

  learnNeutral(): void { this.processor.learnNeutral(); }

  setFeatures(f: Partial<CameraFeatures>): void {
    this.features = { ...this.features, ...f };
    this.processor.setHandTracking(this.features.hands);
    this.onFeaturesChanged();
  }

  protected onFeaturesChanged(): void {}

  getCalibration(): CalibrationProfile {
    return { ...this.processor.calibration };
  }

  setCalibration(p: CalibrationProfile): void {
    this.processor.calibration = { ...p };
    if (this.persist) saveCalibration(p);
  }

  calibrate(steps: CalibrationStepId[] = DEFAULT_CALIBRATION_STEPS): CalibrationSession {
    this.calibrationRun?.cancel();
    const run = new CalibrationRun(steps, this.getCalibration(), (p) => this.setCalibration(p));
    this.calibrationRun = run;
    return run;
  }

  protected setStatus(s: CameraStatus): void {
    this.processor.setStatus(s);
  }

  /** Feed one observation through processor and calibration. */
  protected ingest(o: FrameObservation): void {
    this.processor.update(o);
    const run = this.calibrationRun;
    if (run) {
      run.feed(o, this.processor.signals);
      if (run.isFinished) this.calibrationRun = null;
    }
  }
}
