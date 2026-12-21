/**
 * Public types of the camera sensor module.
 *
 * Everything here is plain data: no DOM types, no MediaPipe types. Game code
 * (core/, horror/, ui/, world/) should only ever import from
 * `src/sensor/camera/index.ts`, which re-exports these.
 *
 * Coordinate conventions (all from the PLAYER's point of view, not the image):
 *  - "left"/"right"  = the player's own left/right (the image is mirrored for you).
 *  - yaw   > 0  = player turns head to their RIGHT.
 *  - pitch > 0  = player tilts head UP.
 *  - roll  > 0  = player tilts head towards their RIGHT shoulder.
 *  - gaze.x > 0 = eyes look to the player's right, gaze.y > 0 = eyes look up.
 *  - positions (face.x/y, hand.x/y) are 0..1 in a MIRRORED frame, so they match
 *    what the player sees in a selfie preview: x=0 is the player's left side.
 */

export type CameraSourceKind = 'webcam' | 'mock';

/** Lifecycle of the sensor. */
export type CameraStatus =
  | 'idle' // created, not started
  | 'requesting' // waiting for the browser permission prompt
  | 'loading' // permission granted, loading MediaPipe models
  | 'running' // frames are being analysed
  | 'denied' // the player refused camera access
  | 'unavailable' // no camera / not a secure context / init failed
  | 'stopped';

/**
 * Health of the video signal itself while running. Anything other than 'ok'
 * means "the sensor cannot be trusted right now" and is the hook for the
 * anti-cheat lockdown.
 *  - covered: image almost black AND flat (lens covered, privacy shutter)
 *  - dark:    room too dark for face tracking, but not covered
 *  - frozen:  image does not change at all (static virtual camera / paused feed)
 *  - lost:    the video track ended or was muted (unplugged, OS revoked access)
 */
export type CameraHealth = 'ok' | 'covered' | 'dark' | 'frozen' | 'lost';

export type EyeState = 'open' | 'closed' | 'unknown';

export type LookDirection = 'center' | 'left' | 'right' | 'up' | 'down';

export type GestureName =
  | 'none'
  | 'open_palm'
  | 'fist'
  | 'point_up'
  | 'victory'
  | 'thumbs_up'
  | 'thumbs_down'
  | 'i_love_you';

/** Face "grimaces" that the player can hold on purpose (the exit door, A4.5). */
export type GrimaceName = 'none' | 'wink' | 'kiss' | 'cheekPuff' | 'browsUp' | 'mouthOpen';

export interface CameraSignals {
  /** performance.now() of the last processed frame. */
  t: number;
  source: CameraSourceKind;
  status: CameraStatus;
  health: CameraHealth;
  /** ms the current health value has lasted. */
  healthForMs: number;
  /** Analysed frames per second (rolling). */
  fps: number;

  scene: {
    /** 0..1 smoothed mean brightness of the picture. */
    brightness: number;
    /** 0..1 contrast (luma standard deviation, scaled). */
    contrast: number;
    /** 0..1 smoothed amount of change between frames (whole picture). */
    motion: number;
  };

  face: {
    /** Debounced: true once a face was seen for ~150 ms, false after ~600 ms without. */
    present: boolean;
    /** Number of faces currently detected (debounced, max 3). >1 = someone else is there. */
    count: number;
    presentForMs: number;
    absentForMs: number;
    /** Face centre, 0..1 in the mirrored (selfie) frame. */
    x: number;
    y: number;
    /** Face width relative to frame width; a rough distance proxy (bigger = closer). */
    size: number;
  };

  eyes: {
    state: EyeState;
    /** 0 = eyes as open as during calibration, 1 = as closed as during calibration. */
    closure: number;
    /** ms in the current closed state (0 when open/unknown). */
    closedForMs: number;
    openForMs: number;
    /** Blinks per minute over the last 60 s. */
    blinkRate: number;
    /** Monotonic count of every eye closure (blinks AND longer closures). */
    blinkCount: number;
  };

  head: {
    /** Degrees, relative to the calibrated neutral pose. */
    yaw: number;
    pitch: number;
    roll: number;
    /** Angular speed of the head in deg/s (smoothed). */
    speed: number;
    /** 0..1, 1 = completely still for the last second. */
    stillness: number;
  };

  gaze: {
    /** Combined head + eye direction, -1..1 (≈ ±40°), relative to calibration. */
    x: number;
    y: number;
    /** Debounced "is the player looking at the screen". false when no face. */
    onScreen: boolean;
    offScreenForMs: number;
    direction: LookDirection;
  };

  /** 0..1 blendshape-based expressions (lightly smoothed). */
  expression: {
    smile: number;
    /** Current smile threshold (adapts to the resting face); smile above it counts as smiling. */
    smileThreshold: number;
    /** Debounced smile, relative to the calibrated smile. */
    smiling: boolean;
    smilingForMs: number;
    mouthOpen: number;
    /** Inner brows raised: surprise / fear. */
    browUp: number;
    frown: number;
    cheekPuff: number;
    /** Kiss mouth. */
    pucker: number;
    /** One eye closed, the other open. 'left' = the player's own left eye is closed. */
    wink: 'none' | 'left' | 'right';
    /** Debounced current grimace and how long it has been held. */
    grimace: GrimaceName;
    grimaceForMs: number;
  };

  hand: {
    /** Hand tracking is off by default (expensive). Enable with setFeatures({ hands: true }). */
    tracking: boolean;
    present: boolean;
    count: number;
    /** Debounced gesture of the most confident hand. */
    gesture: GestureName;
    gestureForMs: number;
    /** Number of extended fingers 0..5 (debounced). */
    fingers: number;
    /** Wrist above the player's chin line / upper 40% of the frame. */
    raised: boolean;
    /** Hand centre 0..1 in the mirrored frame. */
    x: number;
    y: number;
  };
}

/** Events. Payloads are small plain objects. */
export interface CameraEventMap {
  status: { status: CameraStatus; prev: CameraStatus };
  health: { health: CameraHealth; prev: CameraHealth };
  faceFound: Record<string, never>;
  faceLost: Record<string, never>;
  /** A second (third) face appeared and stayed for ~0.4 s. */
  extraFace: { count: number };
  extraFaceGone: Record<string, never>;
  /** Eyes have been closed for at least `eyesClosedMinMs` (default 350 ms) — not a blink. */
  eyesClosed: Record<string, never>;
  /** Fired only after an `eyesClosed`. */
  eyesOpened: { closedForMs: number };
  blink: Record<string, never>;
  smileStart: Record<string, never>;
  smileEnd: { smiledForMs: number };
  /** A grimace was held for `grimaceHoldMs` (default 1000 ms). Fires once per hold. */
  grimace: { grimace: GrimaceName };
  lookAway: { direction: LookDirection };
  lookBack: { awayForMs: number };
  gesture: { gesture: GestureName; fingers: number };
  handRaised: Record<string, never>;
  handLowered: Record<string, never>;
  /** Sudden change of room light (lamp switched on/off). delta = brightness change. */
  lightChange: { direction: 'on' | 'off'; delta: number };
  /** Short burst of picture-wide motion (someone walked by, camera bumped, player jerked). */
  motionSpike: { motion: number };
  /** Fast head movement (startle / flinch). */
  flinch: { speed: number };
}

export type CameraEventName = keyof CameraEventMap;

/** Per-player calibration, plain numbers only. Safe to keep in localStorage. */
export interface CalibrationProfile {
  version: 1;
  createdAt: number;
  /** Mean eyeBlink blendshape score with eyes open / closed. */
  eyeOpen: number;
  eyeClosed: number;
  /** Neutral head pose in degrees (raw, i.e. before calibration). */
  neutralYaw: number;
  neutralPitch: number;
  neutralRoll: number;
  /** Neutral raw eye-gaze (blendshape units). */
  neutralGazeX: number;
  neutralGazeY: number;
  /** Room brightness while calibrating (0..1). */
  roomBrightness: number;
  /** Typical frame-diff noise of this camera when nothing moves. */
  motionNoise: number;
  /** Face size during calibration (distance proxy). */
  faceSize: number;
  /** Smile score when asked to smile (0 if the step was skipped). */
  smile: number;
}

export type CalibrationStepId = 'neutral' | 'eyesClosed' | 'smile' | 'lookLeft' | 'lookRight';

export interface CalibrationStepState {
  id: CalibrationStepId;
  /** 0..1 progress of the current step (good samples collected / needed). */
  progress: number;
  /** Why no samples are being collected right now, for the UI to nudge the player. */
  problem: null | 'no_face' | 'too_dark' | 'covered' | 'too_far' | 'eyes_open' | 'not_smiling' | 'moving';
}

export interface CalibrationSession {
  readonly steps: readonly CalibrationStepId[];
  /** Current step (null when finished). */
  readonly current: CalibrationStepState | null;
  /** Subscribe to progress; returns unsubscribe. */
  onProgress(cb: (s: CalibrationStepState | null) => void): () => void;
  /** Skip the current step (uses defaults for it). */
  skip(): void;
  cancel(): void;
  /** Resolves with the profile when all steps are done (also applied to the sensor). */
  readonly done: Promise<CalibrationProfile>;
}

export interface CameraFeatures {
  /** Face mesh + blendshapes. Default true. */
  face: boolean;
  /** Hand gestures. Default false (costs ~1.5x CPU/GPU). */
  hands: boolean;
}

export interface CameraSensor {
  readonly source: CameraSourceKind;
  /** Asks for permission (webcam) or installs keyboard handlers (mock). Never throws: check status. */
  start(): Promise<CameraStatus>;
  stop(): void;
  /** Latest smoothed signals. The same object is mutated in place — copy it if you need a snapshot. */
  readonly signals: Readonly<CameraSignals>;
  on<K extends CameraEventName>(event: K, cb: (payload: CameraEventMap[K]) => void): () => void;
  setFeatures(f: Partial<CameraFeatures>): void;
  getCalibration(): CalibrationProfile;
  setCalibration(p: CalibrationProfile): void;
  /** Starts the (disguisable) calibration routine. */
  calibrate(steps?: CalibrationStepId[]): CalibrationSession;
  /**
   * Latest detailed face data (all blendshapes + eye/mouth rects in the mirrored
   * frame) for effects: the delayed mimic, eyes/mouth cropped onto monitors.
   * null when no face. Same object reused per frame.
   */
  getFaceDetail(): import('./analysis/face').FaceDetail | null;
  /** The live <video> element (webcam only), e.g. for an in-world mirror texture. Never uploaded. */
  getVideo(): HTMLVideoElement | null;
  /** Grabs a downscaled still of the player into a new canvas (mirrored). Stays in memory, never uploaded. */
  captureStill(maxWidth?: number): HTMLCanvasElement | null;
}
