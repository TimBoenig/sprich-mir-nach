/**
 * Docks the camera sensor onto the game core.
 *
 *  - Registers a core `CameraSource` (ctx.sensors.camera.* keeps working as in architecture.md).
 *  - Provides the rich service `ctx.services.get('camera')` (CameraApi) with all signals.
 *  - Forwards every camera event to the bus as `camera:<name>` (see GameEvents below).
 *  - In mock mode the rich signals come from MockCameraSensor, fed from the core keyboard
 *    mock (C = eyes closed, F6 = covered, F8 = no face, G = hand) plus a few extra keys
 *    (Z smile, X look away, N grimace, T next grimace, Alt+E second face, ...).
 */
import { defineModule, type CalibrationData, type CameraSource as CoreCameraSource, type CameraState, type GameContext, type Settings } from '@core';
import { defaultCameraState } from '@core';
import type {
  CalibrationProfile,
  CalibrationSession,
  CalibrationStepId,
  CameraEventMap,
  CameraEventName,
  CameraFeatures,
  CameraSignals,
  CameraStatus,
  GestureName,
  GrimaceName,
  LookDirection,
} from './types';
import type { FaceDetail } from './analysis/face';
import { WebcamSensor } from './webcamSensor';
import { MockCameraSensor, type MockKeys } from './mockSensor';
import { DEFAULT_CALIBRATION, DEFAULT_TUNING, type CameraTuning } from './processor';
import type { SensorBase } from './sensorBase';

// ------------------------------------------------------------------ public API (service)

export type CameraDifficulty = Settings['difficulty'];

export interface CameraApi {
  /** Rich, smoothed signals of the ACTIVE sensor (webcam when live, keyboard mock otherwise). */
  readonly signals: Readonly<CameraSignals>;
  /** True when the signals come from a real, running webcam. */
  readonly isLive: boolean;
  /** Direct subscription (same events as on the bus, camelCase names). */
  on<K extends CameraEventName>(event: K, cb: (p: CameraEventMap[K]) => void): () => void;
  /** All blendshapes + eye/mouth rects of the current frame, or null. */
  getFaceDetail(): FaceDetail | null;
  /** Live webcam video (null in mock mode). Respect settings.streamerMode before showing it. */
  getVideo(): HTMLVideoElement | null;
  /** Mirrored still of the player (memory only, never stored or sent). null in mock mode. */
  captureStill(maxWidth?: number): HTMLCanvasElement | null;
  setFeatures(f: Partial<CameraFeatures>): void;
  /** Full calibration (neutral, eyes closed, smile …); the profile is saved with the game. */
  calibrate(steps?: CalibrationStepId[]): CalibrationSession;
  /** The current face is this player's neutral one (a "stop smiling" task does not get through). */
  learnNeutral(): void;
  readonly calibration: Readonly<CalibrationProfile>;
  readonly tuning: Readonly<CameraTuning>;
  setTuning(t: Partial<CameraTuning>): void;
  /** Story difficulty presets (story.md §12): smiles and looks are easier on 'visit'. Never stricter than normal. */
  setDifficulty(d: CameraDifficulty): void;
  /** The keyboard stand-in (for debug UIs and scripted tests). */
  readonly mock: MockCameraSensor;
}

declare module '@core/types' {
  interface Services {
    camera: CameraApi;
  }
}

/** Erkennungsrate je Grafikstufe. Blinzeln dauert 0,1 bis 0,3 s, 20 Bilder reichen dafür noch. */
const FPS_BY_QUALITY = { low: 20, medium: 30, high: 30, ultra: 30 } as const;

/** Bus names of the camera events (kebab-case of CameraEventMap keys). */
export const CAMERA_BUS_EVENTS = {
  status: 'camera:status',
  health: 'camera:health',
  faceFound: 'camera:face-found',
  faceLost: 'camera:face-lost',
  extraFace: 'camera:extra-face',
  extraFaceGone: 'camera:extra-face-gone',
  eyesClosed: 'camera:eyes-closed',
  eyesOpened: 'camera:eyes-opened',
  blink: 'camera:blink',
  smileStart: 'camera:smile-start',
  smileEnd: 'camera:smile-end',
  grimace: 'camera:grimace',
  lookAway: 'camera:look-away',
  lookBack: 'camera:look-back',
  gesture: 'camera:gesture',
  handRaised: 'camera:hand-raised',
  handLowered: 'camera:hand-lowered',
  lightChange: 'camera:light-change',
  motionSpike: 'camera:motion-spike',
  flinch: 'camera:flinch',
} as const satisfies Record<CameraEventName, string>;

declare module '@core/events' {
  interface GameEvents {
    'camera:status': { status: CameraStatus; prev: CameraStatus };
    'camera:health': CameraEventMap['health'];
    'camera:face-found': {};
    'camera:face-lost': {};
    'camera:extra-face': { count: number };
    'camera:extra-face-gone': {};
    'camera:eyes-closed': {};
    'camera:eyes-opened': { closedForMs: number };
    'camera:blink': {};
    'camera:smile-start': {};
    'camera:smile-end': { smiledForMs: number };
    'camera:grimace': { grimace: GrimaceName };
    'camera:look-away': { direction: LookDirection };
    'camera:look-back': { awayForMs: number };
    'camera:gesture': { gesture: GestureName; fingers: number };
    'camera:hand-raised': {};
    'camera:hand-lowered': {};
    'camera:light-change': { direction: 'on' | 'off'; delta: number };
    'camera:motion-spike': { motion: number };
    'camera:flinch': { speed: number };
  }
}

// ------------------------------------------------------------------ difficulty presets

const NORMAL = (({ eyesOpenDebounceMs, smileMin, smileRelative, smileOffMs, lookAwayOnMs }) => ({ eyesOpenDebounceMs, smileMin, smileRelative, smileOffMs, lookAwayOnMs }))(DEFAULT_TUNING);
/**
 * Nur „Besuch“ erkennt großzügiger. „Vollabgleich“ erkennt genau wie „Spende“: Strengere Schwellen brächten Fehlalarme, keine
 * Schwierigkeit. Die Lidschwellen bleiben überall gleich, sonst zählten bei „nicht blinzeln“ mehr Lidschläge.
 */
export const DIFFICULTY_TUNING: Record<CameraDifficulty, Partial<CameraTuning>> = {
  visit: { eyesOpenDebounceMs: 120, smileMin: 0.26, smileRelative: 0.45, smileOffMs: 600, lookAwayOnMs: 250 },
  donation: NORMAL,
  full: NORMAL,
};

// ------------------------------------------------------------------ core adapter

const SAVE_KEY = 'sensor.camera';
const RAD = Math.PI / 180;

/**
 * Inside the game the core owns the keyboard stand-in (MOCK_KEYS in core/sensors.ts:
 * C eyes, J blink, N smile, K look away, 7–0 grimaces, F6 cover, F8 no face, F10 second face).
 * The rich mock just mirrors it, so it has no player keys of its own; only the Alt+ dev keys
 * (frozen/dark/lost picture, light switch, motion, flinch) stay active with ?debug=1.
 */
export const GAME_MOCK_KEYS: Partial<MockKeys> = {
  eyesClosed: '',
  lookAway: '',
  handUp: '',
  cycleGesture: '',
  toggleFace: '',
  smile: '',
  grimace: '',
  cycleGrimace: '',
  extraFace: '',
};

const FROM_CORE_GRIMACE: Record<string, Exclude<GrimaceName, 'none'>> = { wink: 'wink', puff: 'cheekPuff', kiss: 'kiss', brows: 'browsUp' };

function toCoreStatus(s: CameraStatus): CameraState['status'] {
  switch (s) {
    case 'requesting':
    case 'loading':
      return 'requesting';
    case 'running':
      return 'live';
    case 'denied':
      return 'denied';
    case 'unavailable':
      return 'error';
    default:
      return 'off';
  }
}

const CORE_GRIMACE: Record<GrimaceName, CameraState['grimace']> = {
  none: null,
  wink: 'wink',
  cheekPuff: 'puff',
  kiss: 'kiss',
  browsUp: 'brows',
  mouthOpen: null,
};

const CORE_GESTURE: Partial<Record<GestureName, string>> = { point_up: 'point' };

/** Writes rich signals into the core's flat CameraState. Exported for tests. */
export function toCoreState(s: Readonly<CameraSignals>, out: CameraState): CameraState {
  out.status = toCoreStatus(s.status);
  out.faceVisible = s.face.present;
  out.eyesClosed = s.eyes.state === 'closed';
  out.eyeOpenness = s.eyes.state === 'unknown' ? (out.eyeOpenness ?? 1) : Math.max(0, Math.min(1, 1 - s.eyes.closure));
  out.head = { yaw: s.head.yaw * RAD, pitch: s.head.pitch * RAD, roll: s.head.roll * RAD };
  out.gaze = { x: s.gaze.x, y: s.gaze.y };
  out.handRaised = s.hand.raised;
  out.gesture = s.hand.gesture === 'none' ? (s.hand.raised ? 'hand_raise' : null) : (CORE_GESTURE[s.hand.gesture] ?? s.hand.gesture);
  out.brightness = s.scene.brightness;
  out.covered = s.health === 'covered' || s.health === 'frozen' || s.health === 'lost';
  out.blind = s.health === 'dark' && !s.face.present;
  out.motion = s.scene.motion;
  out.smile = s.expression.smile;
  out.smiling = s.expression.smiling;
  out.blinkCount = s.eyes.blinkCount;
  out.mouthOpen = s.expression.mouthOpen;
  out.faceCount = s.face.count;
  out.grimace = CORE_GRIMACE[s.expression.grimace];
  out.lookingAway = s.status === 'running' && !s.gaze.onScreen;
  out.confidence = s.status !== 'running' || out.covered ? 0 : s.face.present ? (s.health === 'dark' ? 0.5 : 1) : 0.2;
  return out;
}

class CameraModule implements CameraApi {
  readonly kind = 'camera' as const;
  readonly state: CameraState = defaultCameraState();
  readonly webcam: WebcamSensor;
  readonly mock: MockCameraSensor;
  private listeners = new Map<CameraEventName, Set<(p: unknown) => void>>();

  constructor(private ctx: GameContext) {
    const stored = ctx.save.data.modules[SAVE_KEY] as { calibration?: CalibrationProfile } | undefined;
    const calibration = stored?.calibration?.version === 1 ? { ...DEFAULT_CALIBRATION, ...stored.calibration } : { ...DEFAULT_CALIBRATION };
    const base = (import.meta.env?.BASE_URL ?? './') + 'mediapipe/';
    this.webcam = new WebcamSensor({ assetBase: base, calibration, persistCalibration: false, deviceId: ctx.save.settings.cameraId || undefined, fps: FPS_BY_QUALITY[ctx.render?.quality ?? 'medium'] });
    ctx.bus.on('graphics:quality', ({ level }) => this.webcam.setFps(FPS_BY_QUALITY[level]));
    ctx.bus.on('settings:change', ({ settings }) => { void this.webcam.setDevice(settings.cameraId ?? ''); this.setDifficulty(settings.difficulty); });
    this.mock = new MockCameraSensor({ calibration, persistCalibration: false, manual: true, keys: GAME_MOCK_KEYS, devKeys: ctx.save.settings.debug });
    void this.mock.start();
    this.setDifficulty(ctx.save.settings.difficulty);
    for (const name of Object.keys(CAMERA_BUS_EVENTS) as CameraEventName[]) {
      const forward = (from: SensorBase) => (p: unknown) => {
        if (this.active !== from) return;
        this.ctx.bus.emit(CAMERA_BUS_EVENTS[name], p as never);
        this.listeners.get(name)?.forEach((cb) => cb(p));
      };
      this.webcam.on(name, forward(this.webcam));
      this.mock.on(name, forward(this.mock));
    }
  }

  get active(): SensorBase {
    return this.isLive ? this.webcam : this.mock;
  }

  get isLive(): boolean {
    return this.ctx.sensors.mode === 'live' && this.webcam.signals.status === 'running';
  }

  // ---- core CameraSource
  async start(): Promise<boolean> {
    const s = await this.webcam.start();
    toCoreState(this.webcam.signals, this.state);
    return s === 'running';
  }

  stop(): void {
    this.webcam.stop();
    toCoreState(this.webcam.signals, this.state);
  }

  update(_realDt: number): void {
    toCoreState(this.webcam.signals, this.state);
    if (!this.isLive) this.tickMock();
  }

  async calibrateCore(seconds: number): Promise<Partial<CalibrationData>> {
    const run = this.calibrate(['neutral']);
    const timeout = new Promise<null>((r) => setTimeout(() => r(null), Math.max(3, seconds) * 1000 + 4000));
    const p = await Promise.race([run.done.catch(() => null), timeout]);
    if (!p) {
      run.cancel();
      return {};
    }
    return {
      camBrightness: p.roomBrightness,
      camEyeOpenBaseline: Math.max(0, 1 - p.eyeOpen),
      camHeadNeutral: { yaw: p.neutralYaw * RAD, pitch: p.neutralPitch * RAD, roll: p.neutralRoll * RAD },
    };
  }

  // ---- CameraApi
  get signals(): Readonly<CameraSignals> {
    return this.active.signals;
  }

  on<K extends CameraEventName>(event: K, cb: (p: CameraEventMap[K]) => void): () => void {
    let set = this.listeners.get(event);
    if (!set) this.listeners.set(event, (set = new Set()));
    set.add(cb as (p: unknown) => void);
    return () => set!.delete(cb as (p: unknown) => void);
  }

  getFaceDetail(): FaceDetail | null {
    return this.active.getFaceDetail();
  }

  getVideo(): HTMLVideoElement | null {
    return this.isLive ? this.webcam.getVideo() : null;
  }

  captureStill(maxWidth?: number): HTMLCanvasElement | null {
    return this.isLive ? this.webcam.captureStill(maxWidth) : null;
  }

  setFeatures(f: Partial<CameraFeatures>): void {
    this.webcam.setFeatures(f);
    this.mock.setFeatures(f);
  }

  learnNeutral(): void { this.webcam.learnNeutral(); }

  calibrate(steps?: CalibrationStepId[]): CalibrationSession {
    const run = this.active.calibrate(steps);
    run.done
      .then((p) => {
        this.webcam.setCalibration(p);
        this.mock.setCalibration({ ...DEFAULT_CALIBRATION, createdAt: p.createdAt }); // mock stays on defaults
        this.ctx.save.data.modules[SAVE_KEY] = { calibration: p };
        this.ctx.save.write();
      })
      .catch(() => {});
    return run;
  }

  get calibration(): Readonly<CalibrationProfile> {
    return this.active.getCalibration();
  }

  get tuning(): Readonly<CameraTuning> {
    return this.webcam.tuning;
  }

  setTuning(t: Partial<CameraTuning>): void {
    this.webcam.setTuning(t);
    this.mock.setTuning(t);
  }

  private difficulty: CameraDifficulty = 'donation';
  setDifficulty(d: CameraDifficulty): void {
    if (d === this.difficulty || !DIFFICULTY_TUNING[d]) return; // setTuning setzt die Entprellung zurück
    this.difficulty = d;
    this.setTuning(DIFFICULTY_TUNING[d]);
  }

  // ---- mock: mirror the core keyboard mock into the rich mock sensor
  private lastCoreBlinks = -1;
  private tickMock(): void {
    const core = this.ctx.sensors.mock.camera;
    const m = this.mock;
    const coverKey = this.ctx.sensors.mock.covered;
    const devHealth = m.state.health === 'covered' ? 'ok' : m.state.health; // Alt+ dev keys
    m.set({
      eyesClosed: core.eyesClosed,
      faceVisible: core.faceVisible || coverKey,
      health: coverKey ? 'covered' : devHealth,
      handUp: core.handRaised,
      look: core.lookingAway ? 'right' : core.head.pitch < -0.2 ? 'down' : m.keyLook,
      smile: core.smiling,
      mouthOpen: core.mouthOpen > 0.3,
      grimacing: core.grimace !== null,
      grimaceKind: core.grimace ? FROM_CORE_GRIMACE[core.grimace] ?? 'wink' : m.state.grimaceKind,
      extraFace: core.faceCount >= 2,
    });
    if (this.lastCoreBlinks >= 0 && core.blinkCount > this.lastCoreBlinks && !core.eyesClosed) m.blink();
    this.lastCoreBlinks = core.blinkCount;
    m.tick();
  }
}

export const cameraModule = defineModule({
  id: 'sensor.camera',
  priority: 10,
  init(ctx: GameContext) {
    const cam = new CameraModule(ctx);
    const source: CoreCameraSource = {
      kind: 'camera',
      get state() {
        return cam.state;
      },
      start: () => cam.start(),
      stop: () => cam.stop(),
      update: (dt) => cam.update(dt),
      getVideo: () => cam.getVideo(),
      calibrate: (sec) => cam.calibrateCore(sec),
    };
    ctx.sensors.setCameraSource(source);
    ctx.services.provide('camera', cam);
  },
});
