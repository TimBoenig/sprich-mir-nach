/**
 * Keyboard stand-in for the webcam. Used
 *  1) while developing (no camera needed, every state reachable on a key), and
 *  2) as the "Ohne Kamera spielen" fallback for players.
 * It synthesises raw observations and pushes them through the SAME processor
 * as the real camera, so debouncing, events and calibration behave identically.
 */
import type { CameraHealth, CameraStatus, GestureName, GrimaceName } from './types';
import { SensorBase, type SensorOptions } from './sensorBase';
import type { FaceDetail, FaceRaw } from './analysis/face';
import type { HandRaw } from './analysis/hand';

export interface MockState {
  faceVisible: boolean;
  eyesClosed: boolean;
  look: 'center' | 'left' | 'right' | 'up' | 'down';
  smile: boolean;
  mouthOpen: boolean;
  /** Grimace currently performed (while grimacing is true). */
  grimaceKind: Exclude<GrimaceName, 'none'>;
  grimacing: boolean;
  handUp: boolean;
  gesture: GestureName;
  extraFace: boolean;
  health: CameraHealth;
  /** Room brightness 0..1. */
  brightness: number;
}

/** KeyboardEvent.code values. "Alt+" prefix = needs Alt held. */
export interface MockKeys {
  eyesClosed: string; // hold
  lookAway: string; // hold (looks to the right)
  handUp: string; // hold
  cycleGesture: string; // press
  toggleFace: string; // press
  smile: string; // hold
  grimace: string; // hold: perform the selected grimace
  cycleGrimace: string; // press
  // dev only (devKeys: true)
  healthOk: string;
  healthCovered: string;
  healthDark: string;
  healthFrozen: string;
  healthLost: string;
  lightToggle: string;
  motionSpike: string;
  extraFace: string;
  flinch: string;
  lookLeft: string; // hold
  lookUp: string; // hold
  lookDown: string; // hold
}

export const DEFAULT_MOCK_KEYS: MockKeys = {
  eyesClosed: 'KeyZ',
  lookAway: 'KeyX',
  handUp: 'KeyV',
  cycleGesture: 'KeyG',
  toggleFace: 'KeyC',
  smile: 'KeyB',
  grimace: 'KeyN',
  cycleGrimace: 'KeyT',
  healthOk: 'Alt+Digit1',
  healthCovered: 'Alt+Digit2',
  healthDark: 'Alt+Digit3',
  healthFrozen: 'Alt+Digit4',
  healthLost: 'Alt+Digit5',
  lightToggle: 'Alt+KeyL',
  motionSpike: 'Alt+KeyM',
  extraFace: 'Alt+KeyE',
  flinch: 'Alt+KeyF',
  lookLeft: 'Alt+ArrowLeft',
  lookUp: 'Alt+ArrowUp',
  lookDown: 'Alt+ArrowDown',
};

export const MOCK_GESTURES: GestureName[] = ['open_palm', 'fist', 'point_up', 'victory', 'thumbs_up', 'thumbs_down', 'i_love_you'];
export const MOCK_GRIMACES: Exclude<GrimaceName, 'none'>[] = ['wink', 'kiss', 'cheekPuff', 'browsUp', 'mouthOpen'];
const GESTURE_FINGERS: Record<GestureName, number> = {
  none: 0, open_palm: 5, fist: 0, point_up: 1, victory: 2, thumbs_up: 1, thumbs_down: 1, i_love_you: 3,
};

export interface MockSensorOptions extends SensorOptions {
  keys?: Partial<MockKeys>;
  /** Enable the Alt+ developer keys. Default: true in Vite dev builds. */
  devKeys?: boolean;
  /** Listen to keyboard at all (false for tests / scripted control). Default true. */
  keyboard?: boolean;
  /** Where to listen. Default window. */
  target?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  fps?: number;
  /** Clock, injectable for tests. */
  now?: () => number;
  /** Drive frames manually with tick() instead of a timer. */
  manual?: boolean;
}

export class MockCameraSensor extends SensorBase {
  readonly source = 'mock' as const;
  readonly state: MockState = {
    faceVisible: true,
    eyesClosed: false,
    look: 'center',
    smile: false,
    mouthOpen: false,
    grimaceKind: 'wink',
    grimacing: false,
    handUp: false,
    gesture: 'open_palm',
    extraFace: false,
    health: 'ok',
    brightness: 0.4,
  };
  private keys: MockKeys;
  private devKeys: boolean;
  private keyboard: boolean;
  private target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> | undefined;
  private fps: number;
  private now: () => number;
  private manual: boolean;
  private timer: ReturnType<typeof setInterval> | null = null;
  private held = new Set<string>();
  /** Look direction requested by the held keys alone. */
  keyLook: MockState['look'] = 'center';
  private pose = { yaw: 0, pitch: 0 };
  private lastTick = -1;
  private spikeFrames = 0;
  private flinchNext = false;
  private blinkFrames = 0;
  private brightnessNow = 0.4;

  constructor(opts: MockSensorOptions = {}) {
    super('mock', opts);
    this.keys = { ...DEFAULT_MOCK_KEYS, ...opts.keys };
    this.devKeys = opts.devKeys ?? isDevBuild();
    this.keyboard = opts.keyboard ?? true;
    this.target = opts.target ?? (typeof window !== 'undefined' ? window : undefined);
    this.fps = opts.fps ?? 30;
    this.now = opts.now ?? (() => performance.now());
    this.manual = opts.manual ?? false;
  }

  async start(): Promise<CameraStatus> {
    if (this.signals.status === 'running') return 'running';
    if (this.keyboard && this.target) {
      this.target.addEventListener('keydown', this.onKeyDown as EventListener);
      this.target.addEventListener('keyup', this.onKeyUp as EventListener);
      this.target.addEventListener('blur', this.onBlur as EventListener);
    }
    this.setStatus('running');
    if (!this.manual) this.timer = setInterval(() => this.tick(), 1000 / this.fps);
    return 'running';
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.target) {
      this.target.removeEventListener('keydown', this.onKeyDown as EventListener);
      this.target.removeEventListener('keyup', this.onKeyUp as EventListener);
      this.target.removeEventListener('blur', this.onBlur as EventListener);
    }
    this.held.clear();
    this.setStatus('stopped');
  }

  getVideo(): HTMLVideoElement | null {
    return null;
  }

  captureStill(): HTMLCanvasElement | null {
    return null;
  }

  private detail: FaceDetail | null = null;
  getFaceDetail(): FaceDetail | null {
    return this.detail;
  }

  /** Scripted control (tests, debug UI buttons, the "no camera" fallback UI). */
  set(patch: Partial<MockState>): void {
    Object.assign(this.state, patch);
  }

  motionSpike(): void {
    this.spikeFrames = 3;
  }

  flinch(): void {
    this.flinchNext = true;
  }

  /** One short blink (~100 ms). */
  blink(): void {
    this.blinkFrames = Math.max(1, Math.round(100 / (1000 / this.fps)));
  }

  /** Produce one synthetic frame. Called by the timer, or manually with manual: true. */
  tick(t = this.now()): void {
    if (this.signals.status !== 'running') return;
    const st = this.state;
    const dt = this.lastTick < 0 ? 1000 / this.fps : t - this.lastTick;
    this.lastTick = t;

    // Head: move towards the target pose at a human speed (below the flinch threshold).
    const target = { center: [0, 0], left: [-45, 0], right: [45, 0], up: [0, 35], down: [0, -40] }[st.look];
    const maxStep = this.flinchNext ? 1e9 : (150 * dt) / 1000;
    if (this.flinchNext) {
      this.pose.yaw += 25; // jerk
      this.flinchNext = false;
    } else {
      this.pose.yaw += clampStep(target[0] - this.pose.yaw, maxStep);
      this.pose.pitch += clampStep(target[1] - this.pose.pitch, maxStep);
    }

    this.brightnessNow += (st.brightness - this.brightnessNow) * Math.min(1, dt / 80);
    const cal = this.processor.calibration;
    const health = st.health;
    let brightness = this.brightnessNow;
    let contrast = 0.18;
    let diff = cal.motionNoise + 0.002 * Math.random();
    if (health === 'covered') {
      brightness = 0.02;
      contrast = 0.01;
    } else if (health === 'dark') {
      brightness = 0.05;
      contrast = 0.09;
    } else if (health === 'frozen') {
      diff = 0;
    }
    if (this.spikeFrames > 0) {
      this.spikeFrames--;
      diff = 0.12;
    }

    const visible = st.faceVisible && health !== 'covered' && health !== 'lost' && !(st.look !== 'center' && Math.abs(this.pose.yaw) > 70);
    const gk = st.grimacing ? st.grimaceKind : null;
    const blinking = this.blinkFrames > 0;
    if (blinking) this.blinkFrames--;
    const closedB = cal.eyeClosed + 0.05;
    const face: FaceRaw | null = visible
      ? {
          blinkL: st.eyesClosed || blinking || gk === 'wink' ? closedB : cal.eyeOpen,
          blinkR: st.eyesClosed || blinking ? closedB : cal.eyeOpen,
          gazeX: cal.neutralGazeX,
          gazeY: cal.neutralGazeY,
          yaw: cal.neutralYaw + this.pose.yaw,
          pitch: cal.neutralPitch + this.pose.pitch,
          roll: cal.neutralRoll,
          smile: st.smile ? 0.8 : 0.05,
          mouthOpen: st.mouthOpen || gk === 'mouthOpen' ? 0.7 : 0.02,
          browUp: gk === 'browsUp' ? 0.85 : 0.1,
          frown: 0.05,
          cheekPuff: gk === 'cheekPuff' ? 0.6 : 0.02,
          pucker: gk === 'kiss' ? 0.8 : 0.05,
          browOuterUp: gk === 'browsUp' ? 0.85 : 0.05,
          x: 0.5,
          y: 0.45,
          size: cal.faceSize,
        }
      : null;
    const faceCount = (visible ? 1 : 0) + (st.extraFace && health !== 'covered' && health !== 'lost' ? 1 : 0);

    let hands: HandRaw[] | null = null;
    if (this.features.hands) {
      hands = st.handUp
        ? [{ gesture: st.gesture, score: 0.9, fingers: GESTURE_FINGERS[st.gesture], x: 0.75, y: 0.3, wristY: 0.38 }]
        : [];
    }

    this.detail = face ? mockDetail(face) : null;
    this.ingest({
      t,
      stats: health === 'lost' ? null : { brightness, contrast, diff },
      faceCount: health === 'lost' ? 0 : faceCount,
      face,
      hands: health === 'lost' ? [] : hands,
      trackLost: health === 'lost',
    });
  }

  // ---------------- keyboard ----------------

  private match(e: KeyboardEvent, binding: string, dev = false): boolean {
    if (dev && !this.devKeys) return false;
    const alt = binding.startsWith('Alt+');
    const code = alt ? binding.slice(4) : binding;
    return e.code === code && e.altKey === alt;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (isTyping(e)) return;
    const k = this.keys;
    const st = this.state;
    if (!e.repeat) {
      if (this.match(e, k.toggleFace)) st.faceVisible = !st.faceVisible;
      else if (this.match(e, k.cycleGrimace)) st.grimaceKind = MOCK_GRIMACES[(MOCK_GRIMACES.indexOf(st.grimaceKind) + 1) % MOCK_GRIMACES.length];
      else if (this.match(e, k.cycleGesture)) st.gesture = MOCK_GESTURES[(MOCK_GESTURES.indexOf(st.gesture) + 1) % MOCK_GESTURES.length];
      else if (this.match(e, k.healthOk, true)) st.health = 'ok';
      else if (this.match(e, k.healthCovered, true)) st.health = 'covered';
      else if (this.match(e, k.healthDark, true)) st.health = 'dark';
      else if (this.match(e, k.healthFrozen, true)) st.health = 'frozen';
      else if (this.match(e, k.healthLost, true)) st.health = 'lost';
      else if (this.match(e, k.lightToggle, true)) st.brightness = st.brightness > 0.25 ? 0.13 : 0.4;
      else if (this.match(e, k.motionSpike, true)) this.motionSpike();
      else if (this.match(e, k.extraFace, true)) st.extraFace = !st.extraFace;
      else if (this.match(e, k.flinch, true)) this.flinch();
    }
    for (const [name, code] of this.holdBindings()) {
      if (this.match(e, code, name.startsWith('dev:'))) {
        this.held.add(name);
        e.preventDefault();
      }
    }
    this.applyHeld();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    for (const [name, code] of this.holdBindings()) {
      const c = code.startsWith('Alt+') ? code.slice(4) : code;
      if (e.code === c) this.held.delete(name);
    }
    this.applyHeld();
  };

  private onBlur = (): void => {
    this.held.clear();
    this.applyHeld();
  };

  private holdBindings(): [string, string][] {
    const k = this.keys;
    return [
      ['eyes', k.eyesClosed],
      ['right', k.lookAway],
      ['hand', k.handUp],
      ['smile', k.smile],
      ['grimace', k.grimace],
      ['dev:left', k.lookLeft],
      ['dev:up', k.lookUp],
      ['dev:down', k.lookDown],
    ];
  }

  private applyHeld(): void {
    const h = this.held;
    const st = this.state;
    st.eyesClosed = h.has('eyes');
    st.handUp = h.has('hand');
    st.smile = h.has('smile');
    st.grimacing = h.has('grimace');
    this.keyLook = h.has('right') ? 'right' : h.has('dev:left') ? 'left' : h.has('dev:up') ? 'up' : h.has('dev:down') ? 'down' : 'center';
    st.look = this.keyLook;
  }
}

function mockDetail(f: FaceRaw): FaceDetail {
  return {
    blendshapes: {
      eyeBlinkLeft: f.blinkL,
      eyeBlinkRight: f.blinkR,
      mouthSmileLeft: f.smile,
      mouthSmileRight: f.smile,
      jawOpen: f.mouthOpen,
      browInnerUp: f.browUp,
      browOuterUpLeft: f.browOuterUp,
      browOuterUpRight: f.browOuterUp,
      cheekPuff: f.cheekPuff,
      mouthPucker: f.pucker,
    },
    regions: {
      face: { x: 0.35, y: 0.25, w: 0.3, h: 0.42 },
      leftEye: { x: 0.39, y: 0.36, w: 0.08, h: 0.05 },
      rightEye: { x: 0.53, y: 0.36, w: 0.08, h: 0.05 },
      mouth: { x: 0.44, y: 0.54, w: 0.12, h: 0.07 },
    },
  };
}

function clampStep(d: number, max: number): number {
  return d > max ? max : d < -max ? -max : d;
}

function isTyping(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable === true;
}

function isDevBuild(): boolean {
  try {
    return !!(import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV;
  } catch {
    return false;
  }
}
