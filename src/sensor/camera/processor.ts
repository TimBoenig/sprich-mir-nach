/**
 * Turns raw per-frame observations into smoothed, debounced CameraSignals and
 * events. Pure logic with injected time: both the webcam and the mock sensor
 * feed it, so mechanics behave the same with and without a camera.
 */
import type { CalibrationProfile, CameraEventMap, CameraEventName, CameraSignals, CameraSourceKind, GestureName, GrimaceName, LookDirection } from './types';
import type { FrameStats } from './analysis/frameStats';
import type { FaceRaw } from './analysis/face';
import type { HandRaw } from './analysis/hand';
import { clamp, Debounced, DebouncedBool, ema, RestLevel, WindowCounter } from './analysis/filters';

export interface FrameObservation {
  /** performance.now() in ms. Must increase. */
  t: number;
  /** Whole-picture stats; null if no frame could be read. */
  stats: FrameStats | null;
  /** Faces found this frame; -1 when face tracking did not run this frame. */
  faceCount: number;
  /** The largest / most central face, if any. */
  face: FaceRaw | null;
  /** Hands found this frame; null when hand tracking did not run this frame. */
  hands: HandRaw[] | null;
  /** The video track ended or is muted. */
  trackLost?: boolean;
}

/** All thresholds in one place so the horror thread can tune them. */
export const DEFAULT_TUNING = {
  // --- health ---
  coveredBrightness: 0.07,
  coveredContrast: 0.05,
  /** Picture flat enough to count as covered even if not dark (finger / tape over the lens), when no face is visible. */
  flatContrast: 0.025,
  /** A dark picture only counts as covered if it is clearly darker than while the face was visible (share of that brightness). */
  coveredDrop: 0.78,
  coveredOnMs: 400,
  coveredOffMs: 300,
  darkBrightness: 0.1,
  darkOnMs: 1000,
  darkOffMs: 500,
  /** A stuck camera repeats the same picture exactly. Smoothing drivers and still sitters come down to about 0.0002, that is not frozen. */
  frozenDiff: 0.00005,
  frozenOnMs: 2000,
  frozenOffMs: 200,
  // --- scene ---
  lightChangeDelta: 0.12,
  lightChangeRelative: 0.35,
  lightChangeCooldownMs: 3000,
  lightChangeConfirmMs: 600,
  motionScale: 0.08,
  motionSpike: 0.55,
  motionSpikeCooldownMs: 1500,
  // --- face ---
  faceOnMs: 150,
  faceOffMs: 600,
  extraFaceOnMs: 400,
  extraFaceOffMs: 1000,
  // --- eyes ---
  /** Calibrated closure above which eyes count as closed / below which as open again. */
  eyesCloseAt: 0.62,
  eyesOpenAt: 0.4,
  /**
   * Weak pictures (dark room, reflections on glasses, dirty lens) show closed eyes only half as clearly. The player's own
   * blinks tell how far the value really goes, and the thresholds sink to that share of it, never below eyesCloseMin.
   */
  eyesCloseShare: 0.72,
  eyesCloseMin: 0.36,
  /** Until enough blinks were seen: brightness below which the threshold sinks (to eyesCloseMin at 0.05). */
  eyesDimBelow: 0.11,
  /** Frames above the threshold needed to count as closed (0 = first frame, keeps short blinks). */
  eyesCloseDebounceMs: 0,
  eyesOpenDebounceMs: 40,
  /** A closure shorter than this is a blink; longer fires eyesClosed. */
  eyesClosedMinMs: 350,
  /** Looking down makes eyes look closed. Per degree of downward pitch beyond 10°, raise the close threshold by this. */
  eyesPitchCompensation: 0.012,
  /** A big smile squints the eyes (eyeBlink ≈ 0.25). Raise the close threshold by smile × this. */
  eyesSmileCompensation: 0.15,
  /** Lid gap (share of the player's own open eyes) that counts as fully closed. */
  lidClosedShare: 0.12,
  // --- expressions ---
  /**
   * Smiling when smile > threshold. The threshold follows the player's own resting face:
   * resting smile (learned) + smileDelta, never below smileMin and normally not above
   * max(smileMin, calibrated smile * smileRelative). Measured with test faces: a friendly neutral face
   * reaches 0.25 to 0.38, a small closed-lip smile already 0.7. Faces with a "friendly" resting mouth and
   * faces that smile only a little both work without an explicit calibration.
   */
  smileMin: 0.28,
  smileDelta: 0.22,
  smileRelative: 0.6,
  /** Smile must drop below the threshold for this long before smiling ends (tolerance for twitches). */
  smileOnMs: 150,
  smileOffMs: 450,
  winkClosed: 0.7,
  winkOpen: 0.4,
  puckerAt: 0.55,
  cheekPuffAt: 0.3,
  browsUpAt: 0.55,
  mouthOpenAt: 0.45,
  grimaceOnMs: 150,
  grimaceOffMs: 200,
  grimaceHoldMs: 1000,
  // --- head / gaze ---
  /** Degrees of combined head+eye direction that still count as "on screen". */
  onScreenYaw: 28,
  onScreenPitchUp: 22,
  onScreenPitchDown: 30,
  /** So far (degrees) the learned middle may sit beside the camera. */
  gazeRestMax: 35,
  /** Degrees per blendshape unit of eye gaze. */
  eyeGazeGain: 40,
  lookAwayOnMs: 350,
  /** When the face simply vanishes, wait longer: it may be a hand over the lens (→ health 'covered'). */
  lookAwayNoFaceMs: 1000,
  lookBackOnMs: 200,
  /** deg/s (fast-smoothed) that count as a flinch. */
  flinchSpeed: 200,
  flinchCooldownMs: 1000,
  // --- hands ---
  gestureHoldMs: 200,
  handRaisedY: 0.5,
  handOnMs: 150,
  handOffMs: 400,
};
export type CameraTuning = typeof DEFAULT_TUNING;

export const DEFAULT_CALIBRATION: CalibrationProfile = {
  version: 1,
  createdAt: 0,
  eyeOpen: 0.08,
  eyeClosed: 0.66,
  neutralYaw: 0,
  neutralPitch: 0,
  neutralRoll: 0,
  neutralGazeX: 0,
  neutralGazeY: 0,
  roomBrightness: 0.4,
  motionNoise: 0.004,
  faceSize: 0.3,
  smile: 0.6,
};

export function createSignals(source: CameraSourceKind): CameraSignals {
  return {
    t: 0,
    source,
    status: 'idle',
    health: 'ok',
    healthForMs: 0,
    fps: 0,
    scene: { brightness: 0, contrast: 0, motion: 0 },
    face: { present: false, count: 0, presentForMs: 0, absentForMs: 0, x: 0.5, y: 0.5, size: 0 },
    eyes: { state: 'unknown', closure: 0, closedForMs: 0, openForMs: 0, blinkRate: 0, blinkCount: 0 },
    head: { yaw: 0, pitch: 0, roll: 0, speed: 0, stillness: 0 },
    gaze: { x: 0, y: 0, onScreen: false, offScreenForMs: 0, direction: 'center' },
    expression: {
      smile: 0, smileThreshold: DEFAULT_TUNING.smileMin, smiling: false, smilingForMs: 0, mouthOpen: 0, browUp: 0, frown: 0,
      cheekPuff: 0, pucker: 0, wink: 'none', grimace: 'none', grimaceForMs: 0,
    },
    hand: { tracking: false, present: false, count: 0, gesture: 'none', gestureForMs: 0, fingers: 0, raised: false, x: 0.5, y: 0.5 },
  };
}

type Emit = <K extends CameraEventName>(e: K, p: CameraEventMap[K]) => void;

export class CameraSignalProcessor {
  readonly signals: CameraSignals;
  tuning: CameraTuning;
  calibration: CalibrationProfile;

  private lastT = -1;
  // health
  private covered = new DebouncedBool(0, 0);
  private dark = new DebouncedBool(0, 0);
  private frozen = new DebouncedBool(0, 0);
  private health = new Debounced<CameraSignals['health']>('ok', 0);
  // scene
  private fastBright = NaN;
  private slowBright = NaN;
  private lastLightChange = -1e9;
  private pendingLight: { t: number; delta: number; from: number } | null = null;
  private lastCoveredAt = -1e9;
  private offScreenNoFace = false;
  private lastMotionSpike = -1e9;
  // face
  private facePresent = new DebouncedBool(0, 0);
  private extraFace = new DebouncedBool(0, 0);
  private lastMultiCount = 2;
  private rawFaceLastSeen = -1e9;
  // eyes
  private eyesRawClosed = new DebouncedBool(0, 0);
  private eyeState: CameraSignals['eyes']['state'] = 'unknown';
  private eyeStateSince = 0;
  private eyesClosedFired = false;
  private blinks = new WindowCounter(60_000);
  /** Where this player usually looks: a camera beside the monitor or on the laptop next to it sees everybody from the side. */
  private gazeRestX = new RestLevel(60_000, 0.5);
  private gazeRestY = new RestLevel(60_000, 0.5);
  /** Peaks of the last short closures: how "closed" this player's eyes get in this picture. */
  private blinkPeaks: number[] = [];
  private dip: { from: number; peak: number } | null = null;
  /** Brightness of the picture while a face was visible. */
  private litLevel = NaN;
  // expressions
  private smiling = new DebouncedBool(0, 0);
  /** Resting smile: low percentile of the last minute and a half, so no smile task can become the new "rest". */
  private smileRest = new RestLevel(90_000, 0.2);
  private smileBase = -1;
  /** Smile value the player calls neutral (learnNeutral). Replaces the learned one if that is lower. */
  private smileNeutral = 0;
  /** The player's own open eyes, learned while they are open: blink score and lid gap. */
  private blinkRest = new RestLevel(30_000, 0.4);
  private lidRest = new RestLevel(30_000, 0.6);
  private grimace = new Debounced<GrimaceName>('none', 0);
  private grimaceFired = false;
  private browOuter = 0;
  // head
  private prevRawPose: { yaw: number; pitch: number; roll: number } | null = null;
  private lastFlinch = -1e9;
  private fastSpeed = 0;
  private stillAvg = 0;
  // gaze
  private onScreen = new Debounced<boolean>(false, 0);
  private lookAwayFired = false;
  private offScreenSince = 0;
  private lastDirection: LookDirection = 'right';
  // hands
  private handPresent = new DebouncedBool(0, 0);
  private handRaised = new DebouncedBool(0, 0);
  private gesture = new Debounced<GestureName>('none', 0);
  private fingers = new Debounced<number>(0, 0);

  constructor(
    source: CameraSourceKind,
    private emit: Emit,
    tuning: Partial<CameraTuning> = {},
    calibration: CalibrationProfile = DEFAULT_CALIBRATION,
  ) {
    this.signals = createSignals(source);
    this.tuning = { ...DEFAULT_TUNING, ...tuning };
    this.calibration = calibration;
    this.rebuildDebouncers();
  }

  /** Re-create debouncers after tuning changed. */
  rebuildDebouncers(): void {
    const k = this.tuning;
    this.covered = new DebouncedBool(k.coveredOnMs, k.coveredOffMs);
    this.dark = new DebouncedBool(k.darkOnMs, k.darkOffMs);
    this.frozen = new DebouncedBool(k.frozenOnMs, k.frozenOffMs);
    this.facePresent = new DebouncedBool(k.faceOnMs, k.faceOffMs);
    this.extraFace = new DebouncedBool(k.extraFaceOnMs, k.extraFaceOffMs);
    this.eyesRawClosed = new DebouncedBool(k.eyesCloseDebounceMs, k.eyesOpenDebounceMs);
    this.smiling = new DebouncedBool(k.smileOnMs, k.smileOffMs);
    this.grimace = new Debounced<GrimaceName>('none', (next) => (next === 'none' ? k.grimaceOffMs : k.grimaceOnMs));
    this.onScreen = new Debounced<boolean>(false, (next) =>
      next ? k.lookBackOnMs : this.offScreenNoFace ? k.lookAwayNoFaceMs : k.lookAwayOnMs,
    );
    this.handPresent = new DebouncedBool(k.handOnMs, k.handOffMs);
    this.handRaised = new DebouncedBool(k.handOnMs, k.handOffMs);
    this.gesture = new Debounced<GestureName>('none', k.gestureHoldMs);
    this.fingers = new Debounced<number>(0, k.gestureHoldMs);
  }

  setHandTracking(on: boolean): void {
    const h = this.signals.hand;
    h.tracking = on;
    if (!on) {
      if (h.raised) this.emit('handLowered', {});
      h.present = false;
      h.count = 0;
      h.gesture = 'none';
      h.fingers = 0;
      h.raised = false;
      h.gestureForMs = 0;
      this.handPresent.set(false, this.signals.t);
      this.handRaised.set(false, this.signals.t);
      this.gesture.set('none', this.signals.t);
      this.fingers.set(0, this.signals.t);
    }
  }

  update(o: FrameObservation): void {
    const s = this.signals;
    const k = this.tuning;
    const cal = this.calibration;
    const t = o.t;
    const dt = this.lastT < 0 ? 33 : Math.max(0, t - this.lastT);
    this.lastT = t;
    s.t = t;
    if (dt > 0) s.fps = s.fps === 0 ? 1000 / dt : ema(s.fps, 1000 / dt, dt, 1000);

    // ---------------- scene + health ----------------
    const st = o.stats;
    const rawFace = o.faceCount > 0 && o.face !== null;
    if (rawFace) this.rawFaceLastSeen = t;
    const faceRecently = t - this.rawFaceLastSeen < 1000;

    if (st) {
      s.scene.brightness = ema(s.scene.brightness || st.brightness, st.brightness, dt, 250);
      s.scene.contrast = ema(s.scene.contrast || st.contrast, st.contrast, dt, 250);
      const m = clamp((st.diff - cal.motionNoise * 1.5) / k.motionScale, 0, 1);
      s.scene.motion = ema(s.scene.motion, m, dt, 150);

      // A face in the picture is proof enough: a very dark room with the player in it is not a covered lens.
      const seenNow = rawFace || (t - this.rawFaceLastSeen < 400 && !(st.brightness < this.litLevel * 0.5));
      if (rawFace) this.litLevel = ema(this.litLevel, st.brightness, dt, 2000);
      const dropped = !(st.brightness > this.litLevel * k.coveredDrop);
      const isCovered =
        (st.brightness < k.coveredBrightness && st.contrast < k.coveredContrast && !seenNow && dropped) ||
        (st.contrast < k.flatContrast && !faceRecently && (dropped || st.brightness > k.darkBrightness));
      this.covered.update(isCovered, t);
      this.dark.update(st.brightness < k.darkBrightness && !this.covered.value, t);
      this.frozen.update(st.diff < k.frozenDiff, t);

      // light switched on/off: fast vs slow brightness average
      this.fastBright = ema(this.fastBright, st.brightness, dt, 150);
      this.slowBright = ema(this.slowBright, st.brightness, dt, 3000);
      const delta = this.fastBright - this.slowBright;
      if (this.covered.value || o.trackLost) {
        this.lastCoveredAt = t;
        this.slowBright = this.fastBright;
        this.pendingLight = null;
      }
      if (
        t - this.lastCoveredAt > 1500 &&
        !this.pendingLight &&
        Math.abs(delta) > k.lightChangeDelta &&
        Math.abs(delta) / Math.max(0.05, this.slowBright) > k.lightChangeRelative &&
        t - this.lastLightChange > k.lightChangeCooldownMs &&
        s.status === 'running'
      ) {
        this.lastLightChange = t;
        this.pendingLight = { t, delta, from: this.slowBright };
        this.slowBright = this.fastBright;
      }
      // Confirm after a moment: covering the lens is not "the light went off".
      const pl = this.pendingLight;
      if (pl && t - pl.t >= k.lightChangeConfirmMs) {
        this.pendingLight = null;
        const still = Math.abs(this.fastBright - pl.from) > k.lightChangeDelta * 0.7;
        if (still && !this.covered.value && !o.trackLost) {
          this.emit('lightChange', { direction: pl.delta > 0 ? 'on' : 'off', delta: this.fastBright - pl.from });
        }
      }
      if (m > k.motionSpike && t - this.lastMotionSpike > k.motionSpikeCooldownMs && s.status === 'running') {
        this.lastMotionSpike = t;
        this.emit('motionSpike', { motion: m });
      }
    }

    const rawHealth: CameraSignals['health'] = o.trackLost
      ? 'lost'
      : this.covered.value
        ? 'covered'
        : this.frozen.value
          ? 'frozen'
          : this.dark.value
            ? 'dark'
            : 'ok';
    const prevHealth = this.health.value;
    this.health.update(rawHealth, t);
    if (this.health.value !== prevHealth) this.emit('health', { health: this.health.value, prev: prevHealth });
    s.health = this.health.value;
    s.healthForMs = this.health.forMs(t);

    // ---------------- face ----------------
    const faceTracked = o.faceCount >= 0;
    const prevPresent = this.facePresent.value;
    const present = faceTracked ? this.facePresent.update(rawFace && s.health !== 'lost', t) : prevPresent;
    if (present !== prevPresent) this.emit(present ? 'faceFound' : 'faceLost', {});
    s.face.present = present;
    s.face.presentForMs = present ? this.facePresent.forMs(t) : 0;
    s.face.absentForMs = present ? 0 : this.facePresent.forMs(t);

    if (faceTracked) {
      if (o.faceCount >= 2) this.lastMultiCount = Math.min(3, o.faceCount);
      const prevExtra = this.extraFace.value;
      const extra = this.extraFace.update(o.faceCount >= 2, t);
      if (extra && !prevExtra) this.emit('extraFace', { count: this.lastMultiCount });
      if (!extra && prevExtra) this.emit('extraFaceGone', {});
    }
    s.face.count = this.extraFace.value ? this.lastMultiCount : present ? 1 : 0;

    const f = rawFace ? o.face! : null;
    if (f) {
      s.face.x = ema(s.face.x, f.x, dt, 100);
      s.face.y = ema(s.face.y, f.y, dt, 100);
      s.face.size = ema(s.face.size || f.size, f.size, dt, 200);

      // head
      const yaw = f.yaw - cal.neutralYaw;
      const pitch = f.pitch - cal.neutralPitch;
      const roll = f.roll - cal.neutralRoll;
      if (this.prevRawPose && dt > 0 && dt < 250) {
        const ang = Math.hypot(yaw - this.prevRawPose.yaw, pitch - this.prevRawPose.pitch, roll - this.prevRawPose.roll);
        const speed = (ang * 1000) / dt;
        s.head.speed = ema(s.head.speed, speed, dt, 120);
        this.fastSpeed = ema(this.fastSpeed, speed, dt, 50);
        if (this.fastSpeed > k.flinchSpeed && t - this.lastFlinch > k.flinchCooldownMs) {
          this.lastFlinch = t;
          this.emit('flinch', { speed: this.fastSpeed });
        }
      }
      this.prevRawPose = { yaw, pitch, roll };
      s.head.yaw = ema(s.head.yaw, yaw, dt, 80);
      s.head.pitch = ema(s.head.pitch, pitch, dt, 80);
      s.head.roll = ema(s.head.roll, roll, dt, 80);

      // eyes (calibrated closure)
      // Without a calibration the open value is learned: glasses, eye shape and a camera above the screen shift it.
      const open = cal.createdAt > 0 ? cal.eyeOpen : clamp(this.blinkRest.value ?? cal.eyeOpen, 0.02, 0.6);
      const span = Math.max(0.2, cal.eyeClosed - open);
      const cL = (f.blinkL - open) / span;
      const cR = (f.blinkR - open) / span;
      // Weighted towards the more open eye, so a wink does not count as "eyes closed".
      let closure = clamp(0.7 * Math.min(cL, cR) + 0.3 * Math.max(cL, cR), 0, 1.2);
      if (f.lidGap !== undefined) {
        // Two witnesses: the blink score and the measured gap between the lids. Looking down fools the first one.
        const gapOpen = clamp(this.lidRest.value ?? 0.3, 0.05, 0.45);
        const byLid = clamp((1 - f.lidGap / gapOpen) / (1 - k.lidClosedShare), 0, 1.1);
        closure = (closure + byLid) / 2;
      }
      this.watchBlink(closure, t);
      // The first second teaches the open eyes in any case: through a dirty lens they look half closed from the start.
      const learning = this.blinkRest.value === null || this.lidRest.value === null;
      if (learning || (this.eyeState !== 'closed' && closure < 0.5)) {
        this.blinkRest.add((f.blinkL + f.blinkR) / 2, t);
        if (f.lidGap !== undefined && Math.abs(yaw) < 20) this.lidRest.add(f.lidGap, t);
      }
      s.eyes.closure = ema(s.eyes.closure, closure, dt, 25);
      s.expression.wink =
        cL > k.winkClosed && cR < k.winkOpen ? 'left' : cR > k.winkClosed && cL < k.winkOpen ? 'right' : 'none';

      // gaze
      // Closed lids read as "looking down": then only the head counts, or closing the eyes would be looking away too.
      const eyesShut = this.eyeState === 'closed' || closure > 0.4;
      const gx = (eyesShut ? 0 : (f.gazeX - cal.neutralGazeX) * k.eyeGazeGain) + yaw;
      const gy = (eyesShut ? 0 : (f.gazeY - cal.neutralGazeY) * k.eyeGazeGain) + pitch;
      s.gaze.x = ema(s.gaze.x, clamp(gx / 40, -1, 1), dt, 100);
      s.gaze.y = ema(s.gaze.y, clamp(gy / 40, -1, 1), dt, 100);

      if (!eyesShut) { this.gazeRestX.add(gx, t); this.gazeRestY.add(gy, t); }

      // expressions
      s.expression.smile = ema(s.expression.smile, f.smile, dt, 100);
      s.expression.mouthOpen = ema(s.expression.mouthOpen, f.mouthOpen, dt, 80);
      s.expression.browUp = ema(s.expression.browUp, f.browUp, dt, 100);
      s.expression.frown = ema(s.expression.frown, f.frown, dt, 100);
      s.expression.cheekPuff = ema(s.expression.cheekPuff, f.cheekPuff, dt, 100);
      s.expression.pucker = ema(s.expression.pucker, f.pucker, dt, 100);
      this.browOuter = ema(this.browOuter, f.browOuterUp, dt, 100);
    } else if (faceTracked) {
      this.prevRawPose = null;
      this.fastSpeed = 0;
      s.head.speed = ema(s.head.speed, 0, dt, 300);
      if (!present) {
        // Let expressions fade so nobody reads a stale smile while the face is gone.
        const ex = s.expression;
        ex.smile = ema(ex.smile, 0, dt, 300);
        ex.mouthOpen = ema(ex.mouthOpen, 0, dt, 300);
        ex.browUp = ema(ex.browUp, 0, dt, 300);
        ex.frown = ema(ex.frown, 0, dt, 300);
        ex.cheekPuff = ema(ex.cheekPuff, 0, dt, 300);
        ex.pucker = ema(ex.pucker, 0, dt, 300);
        ex.wink = 'none';
      }
    }
    // stillness: 1 when head speed stays low for ~1 s; 0 without a face
    const stillNow = present ? clamp(1 - s.head.speed / 40, 0, 1) : 0;
    this.stillAvg = ema(this.stillAvg, stillNow, dt, 400);
    s.head.stillness = this.stillAvg;

    // ---------------- eye state machine ----------------
    let eyeState: CameraSignals['eyes']['state'];
    if (!present || s.health === 'covered' || s.health === 'lost' || s.health === 'frozen') {
      eyeState = 'unknown';
    } else {
      const comp = Math.max(0, -s.head.pitch - 10) * k.eyesPitchCompensation + s.expression.smile * k.eyesSmileCompensation;
      const base = this.closeThreshold();
      const closeAt = base + comp;
      const openAt = base * (k.eyesOpenAt / k.eyesCloseAt) + comp;
      const rawClosed = this.eyesRawClosed.value ? s.eyes.closure > openAt : s.eyes.closure > closeAt;
      eyeState = this.eyesRawClosed.update(rawClosed, t) ? 'closed' : 'open';
    }
    if (eyeState !== this.eyeState) {
      const prev = this.eyeState;
      const dur = t - this.eyeStateSince;
      if (prev === 'closed' && eyeState === 'open') {
        if (this.eyesClosedFired) this.emit('eyesOpened', { closedForMs: dur });
        else {
          this.blinks.add(t);
          this.emit('blink', {});
        }
      }
      if (prev === 'closed') this.eyesClosedFired = false;
      if (eyeState === 'closed' && prev === 'open') s.eyes.blinkCount++;
      this.eyeState = eyeState;
      this.eyeStateSince = t;
    }
    if (eyeState === 'closed' && !this.eyesClosedFired && t - this.eyeStateSince >= k.eyesClosedMinMs) {
      this.eyesClosedFired = true;
      this.emit('eyesClosed', {});
    }
    s.eyes.state = eyeState;
    s.eyes.closedForMs = eyeState === 'closed' ? t - this.eyeStateSince : 0;
    s.eyes.openForMs = eyeState === 'open' ? t - this.eyeStateSince : 0;
    s.eyes.blinkRate = this.blinks.ratePerMinute(t);

    // ---------------- smile + grimaces ----------------
    const ex = s.expression;
    const faceOk = present && eyeState !== 'unknown';
    const calAt = Math.max(k.smileMin, cal.smile * k.smileRelative);
    if (faceOk && f) this.smileRest.add(f.smile, t);
    const rest = this.smileRest.value;
    // Never above 0.4: a player who smiles from the first second on must not teach us that this is neutral.
    this.smileBase = rest === null ? -1 : Math.max(this.smileNeutral, Math.min(0.4, rest));
    const smileAt = this.smileBase < 0 ? calAt : Math.min(Math.max(calAt, this.smileBase + k.smileDelta * 0.7), Math.max(k.smileMin, this.smileBase + k.smileDelta));
    ex.smileThreshold = smileAt;
    const prevSmiling = this.smiling.value;
    const smiling = this.smiling.update(faceOk && ex.smile > smileAt, t);
    if (smiling && !prevSmiling) {
      this.smileStartedAt = t;
      this.emit('smileStart', {});
    }
    if (!smiling && prevSmiling) this.emit('smileEnd', { smiledForMs: this.smilingPrevFor(t) });
    ex.smiling = smiling;
    ex.smilingForMs = smiling ? this.smiling.forMs(t) : 0;

    let rawGrimace: GrimaceName = 'none';
    if (faceOk) {
      if (ex.wink !== 'none') rawGrimace = 'wink';
      else if (ex.pucker > k.puckerAt) rawGrimace = 'kiss';
      else if (ex.cheekPuff > k.cheekPuffAt) rawGrimace = 'cheekPuff';
      else if ((ex.browUp + this.browOuter) / 2 > k.browsUpAt) rawGrimace = 'browsUp';
      else if (ex.mouthOpen > k.mouthOpenAt) rawGrimace = 'mouthOpen';
    }
    const prevG = this.grimace.value;
    const gr = this.grimace.update(rawGrimace, t);
    if (gr !== prevG) this.grimaceFired = false;
    ex.grimace = gr;
    ex.grimaceForMs = gr === 'none' ? 0 : this.grimace.forMs(t);
    if (gr !== 'none' && !this.grimaceFired && ex.grimaceForMs >= k.grimaceHoldMs) {
      this.grimaceFired = true;
      this.emit('grimace', { grimace: gr });
    }

    // ---------------- gaze on screen ----------------
    // A calibration has set the middle already. Without one it follows the habit of the last minute.
    const learnt = cal.createdAt > 0 || s.source === 'mock' ? 0 : 1;
    const gxDeg = s.gaze.x * 40 - learnt * clamp(this.gazeRestX.value ?? 0, -k.gazeRestMax, k.gazeRestMax);
    const gyDeg = s.gaze.y * 40 - learnt * clamp(this.gazeRestY.value ?? 0, -k.gazeRestMax, k.gazeRestMax);
    const rawOn =
      present && Math.abs(gxDeg) < k.onScreenYaw && gyDeg < k.onScreenPitchUp && gyDeg > -k.onScreenPitchDown;
    const prevOn = this.onScreen.value;
    this.offScreenNoFace = !rawFace;
    const on = this.onScreen.update(rawOn, t);
    s.gaze.direction = directionOf(gxDeg / k.onScreenYaw, gyDeg / (gyDeg > 0 ? k.onScreenPitchUp : k.onScreenPitchDown), present);
    const trustworthy = s.health === 'ok' || s.health === 'dark';
    if (prevOn && !on) {
      this.offScreenSince = t;
      // A covered / frozen / lost camera is reported via `health`, not as looking away.
      if (trustworthy) {
        this.lookAwayFired = true;
        this.emit('lookAway', { direction: present && s.gaze.direction !== 'center' ? s.gaze.direction : this.lastDirection });
      }
    } else if (!prevOn && on && this.lookAwayFired) {
      this.lookAwayFired = false;
      this.emit('lookBack', { awayForMs: t - this.offScreenSince });
    }
    if (present && s.gaze.direction !== 'center') this.lastDirection = s.gaze.direction;
    s.gaze.onScreen = on;
    s.gaze.offScreenForMs = on ? 0 : this.onScreen.forMs(t);

    // ---------------- hands ----------------
    if (o.hands && s.hand.tracking) {
      const best = o.hands.length ? o.hands.reduce((a, b) => (b.score > a.score ? b : a)) : null;
      const prevPresentH = this.handPresent.value;
      const hp = this.handPresent.update(!!best, t);
      s.hand.present = hp;
      s.hand.count = o.hands.length;
      if (best) {
        s.hand.x = ema(s.hand.x, best.x, dt, 80);
        s.hand.y = ema(s.hand.y, best.y, dt, 80);
      }
      const prevRaised = this.handRaised.value;
      const raisedLine = present ? Math.min(k.handRaisedY, s.face.y + s.face.size * 0.6) : k.handRaisedY;
      const raised = this.handRaised.update(!!best && best.wristY < raisedLine, t);
      if (raised && !prevRaised) this.emit('handRaised', {});
      if (!raised && prevRaised) this.emit('handLowered', {});
      s.hand.raised = raised;

      const prevG = this.gesture.value;
      const g = this.gesture.update(best ? best.gesture : 'none', t);
      this.fingers.update(best ? best.fingers : 0, t);
      if (g !== prevG && g !== 'none') this.emit('gesture', { gesture: g, fingers: this.fingers.value });
      s.hand.gesture = g;
      s.hand.gestureForMs = this.gesture.forMs(t);
      s.hand.fingers = this.fingers.value;
      if (!hp && prevPresentH) s.hand.count = 0;
    } else if (s.hand.tracking) {
      s.hand.gestureForMs = this.gesture.forMs(t);
    }
  }

  /** Notes how far the eyes close during short dips (blinks). Long ones could be a look at the keyboard and teach nothing. */
  private watchBlink(closure: number, t: number): void {
    if (!this.dip) {
      if (closure > 0.25) this.dip = { from: t, peak: closure };
      return;
    }
    this.dip.peak = Math.max(this.dip.peak, closure);
    if (closure > 0.15) return;
    if (t - this.dip.from < 450) {
      this.blinkPeaks.push(this.dip.peak);
      if (this.blinkPeaks.length > 12) this.blinkPeaks.shift();
    }
    this.dip = null;
  }

  /** The player was asked for a neutral face, tries for a while and still counts as smiling: then this face is the neutral one. */
  learnNeutral(): void { this.smileNeutral = clamp(this.signals.expression.smile, 0, 0.7); }

  /** Closure above which the eyes count as closed, for this player in this picture. */
  closeThreshold(): number {
    const k = this.tuning, full = k.eyesCloseAt;
    if (this.blinkPeaks.length >= 3) {
      const sorted = [...this.blinkPeaks].sort((a, b) => a - b);
      return clamp(sorted[Math.floor((sorted.length - 1) * 0.7)] * k.eyesCloseShare, Math.min(full, k.eyesCloseMin), full);
    }
    const dim = clamp((k.eyesDimBelow - this.signals.scene.brightness) / (k.eyesDimBelow - 0.05), 0, 1);
    return this.signals.source === 'mock' ? full : full - Math.max(0, full - k.eyesCloseMin) * dim;
  }

  private smileStartedAt = 0;
  private smilingPrevFor(t: number): number {
    return t - this.smileStartedAt;
  }

  /** Lifecycle status is owned by the sensor; this keeps the event in one place. */
  setStatus(status: CameraSignals['status']): void {
    const prev = this.signals.status;
    if (prev === status) return;
    this.signals.status = status;
    this.emit('status', { status, prev });
  }
}

function directionOf(nx: number, ny: number, present: boolean): LookDirection {
  if (!present) return 'center';
  const ax = Math.abs(nx), ay = Math.abs(ny);
  if (ax < 1 && ay < 1) return 'center';
  if (ax >= ay) return nx > 0 ? 'right' : 'left';
  return ny > 0 ? 'up' : 'down';
}
