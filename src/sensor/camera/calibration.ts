/**
 * Calibration routine. It only measures; how it is dressed up (a cheerful
 * "Profilfoto" / wellness check in act 1) is up to ui/ and story.
 *
 * Driven by raw observations from the sensor loop, so it works the same with
 * the mock sensor (useful for tests).
 */
import type { CalibrationProfile, CalibrationSession, CalibrationStepId, CalibrationStepState, CameraSignals } from './types';
import type { FrameObservation } from './processor';
import { DEFAULT_CALIBRATION } from './processor';

/** Good-sample time needed per step, in ms. */
const STEP_MS: Record<CalibrationStepId, number> = {
  neutral: 2000,
  eyesClosed: 1200,
  smile: 800,
  lookLeft: 600,
  lookRight: 600,
};

export const DEFAULT_CALIBRATION_STEPS: CalibrationStepId[] = ['neutral', 'eyesClosed', 'smile'];

function median(xs: number[]): number {
  if (!xs.length) return NaN;
  const a = [...xs].sort((p, q) => p - q);
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

export class CalibrationRun implements CalibrationSession {
  readonly steps: readonly CalibrationStepId[];
  current: CalibrationStepState | null;
  readonly done: Promise<CalibrationProfile>;

  private idx = 0;
  private goodMs = 0;
  private lastT = -1;
  private listeners = new Set<(s: CalibrationStepState | null) => void>();
  private resolve!: (p: CalibrationProfile) => void;
  private reject!: (e: Error) => void;
  private finished = false;

  // samples
  private open: number[] = [];
  private yaw: number[] = [];
  private pitch: number[] = [];
  private roll: number[] = [];
  private gx: number[] = [];
  private gy: number[] = [];
  private bright: number[] = [];
  private noise: number[] = [];
  private size: number[] = [];
  private closed: number[] = [];
  private smile: number[] = [];

  constructor(
    steps: CalibrationStepId[],
    private base: CalibrationProfile,
    private apply: (p: CalibrationProfile) => void,
  ) {
    this.steps = steps.length ? steps : DEFAULT_CALIBRATION_STEPS;
    this.current = { id: this.steps[0], progress: 0, problem: null };
    this.done = new Promise((res, rej) => {
      this.resolve = res;
      this.reject = rej;
    });
    // Avoid unhandled-rejection noise if the caller never awaits a cancelled run.
    this.done.catch(() => {});
  }

  onProgress(cb: (s: CalibrationStepState | null) => void): () => void {
    this.listeners.add(cb);
    cb(this.current);
    return () => this.listeners.delete(cb);
  }

  skip(): void {
    if (!this.finished) this.next();
  }

  cancel(): void {
    if (this.finished) return;
    this.finished = true;
    this.current = null;
    this.reject(new Error('calibration cancelled'));
    this.notify();
  }

  get isFinished(): boolean {
    return this.finished;
  }

  /** Called by the sensor for every analysed frame. */
  feed(o: FrameObservation, s: Readonly<CameraSignals>): void {
    if (this.finished || !this.current) return;
    const dt = this.lastT < 0 ? 0 : Math.min(100, Math.max(0, o.t - this.lastT));
    this.lastT = o.t;
    const cur = this.current;
    const f = o.face;
    let problem: CalibrationStepState['problem'] = null;

    if (s.health === 'covered' || s.health === 'lost' || s.health === 'frozen') problem = 'covered';
    else if (s.health === 'dark') problem = 'too_dark';
    else if (!f || o.faceCount < 1) problem = 'no_face';
    else if (f.size < 0.08) problem = 'too_far';

    if (!problem && f) {
      const blink = (f.blinkL + f.blinkR) / 2;
      switch (cur.id) {
        case 'neutral': {
          if (s.head.speed > 25 || blink > 0.45) {
            problem = 'moving';
            break;
          }
          this.open.push(blink);
          this.yaw.push(f.yaw);
          this.pitch.push(f.pitch);
          this.roll.push(f.roll);
          this.gx.push(f.gazeX);
          this.gy.push(f.gazeY);
          if (o.stats) {
            this.bright.push(o.stats.brightness);
            this.noise.push(o.stats.diff);
          }
          this.size.push(f.size);
          break;
        }
        case 'eyesClosed': {
          const open = this.open.length ? median(this.open) : this.base.eyeOpen;
          if (blink < open + 0.15) {
            problem = 'eyes_open';
            break;
          }
          this.closed.push(blink);
          break;
        }
        case 'smile': {
          if (f.smile < 0.3) {
            problem = 'not_smiling';
            break;
          }
          this.smile.push(f.smile);
          break;
        }
        case 'lookLeft':
          if (f.yaw > -15) problem = 'moving';
          break;
        case 'lookRight':
          if (f.yaw < 15) problem = 'moving';
          break;
      }
    }

    if (!problem) this.goodMs += dt;
    cur.problem = problem;
    cur.progress = Math.min(1, this.goodMs / STEP_MS[cur.id]);
    if (cur.progress >= 1) this.next();
    else this.notify();
  }

  private next(): void {
    this.idx++;
    this.goodMs = 0;
    if (this.idx >= this.steps.length) {
      this.finished = true;
      this.current = null;
      const p = this.build();
      this.apply(p);
      this.notify();
      this.resolve(p);
      return;
    }
    this.current = { id: this.steps[this.idx], progress: 0, problem: null };
    this.notify();
  }

  private notify(): void {
    for (const l of this.listeners) l(this.current);
  }

  build(): CalibrationProfile {
    const b = this.base;
    const pick = (xs: number[], fallback: number) => (xs.length >= 5 ? median(xs) : fallback);
    const eyeOpen = pick(this.open, b.eyeOpen);
    // Use the upper half of the closed samples: the player is still closing at the start.
    const closedSorted = [...this.closed].sort((p, q) => p - q);
    const eyeClosedRaw = closedSorted.length >= 5 ? median(closedSorted.slice(closedSorted.length >> 1)) : Math.max(b.eyeClosed, eyeOpen + 0.3);
    const eyeClosed = Math.max(eyeOpen + 0.15, eyeClosedRaw);
    const noise = this.noise.filter((x) => x > 0);
    return {
      version: 1,
      createdAt: Date.now(),
      eyeOpen,
      eyeClosed,
      neutralYaw: pick(this.yaw, b.neutralYaw),
      neutralPitch: pick(this.pitch, b.neutralPitch),
      neutralRoll: pick(this.roll, b.neutralRoll),
      neutralGazeX: pick(this.gx, b.neutralGazeX),
      neutralGazeY: pick(this.gy, b.neutralGazeY),
      roomBrightness: pick(this.bright, b.roomBrightness),
      motionNoise: noise.length >= 5 ? median(noise) : b.motionNoise,
      faceSize: pick(this.size, b.faceSize),
      smile: pick(this.smile, this.smile.length ? median(this.smile) : 0),
    };
  }
}

const STORAGE_KEY = 'die-schicht.camera.calibration.v1';

/** Loads a stored profile (numbers only) or returns the defaults. */
export function loadCalibration(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): CalibrationProfile {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CALIBRATION };
    const p = JSON.parse(raw) as CalibrationProfile;
    if (p.version !== 1) return { ...DEFAULT_CALIBRATION };
    return { ...DEFAULT_CALIBRATION, ...p };
  } catch {
    return { ...DEFAULT_CALIBRATION };
  }
}

export function saveCalibration(p: CalibrationProfile, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* storage full or disabled: calibration just won't persist */
  }
}
