/**
 * SensorHub: the only place gameplay reads camera/mic from.
 *   ctx.sensors.camera.eyesClosed, ctx.sensors.mic.level, ...
 * Real sources are plugged in by src/sensor/camera and src/sensor/mic via
 *   ctx.sensors.setCameraSource(src) / setMicSource(src).
 * In 'mock' mode (no hardware / dev) the keyboard substitute is used instead.
 * Dev hotkeys (debug on) override live values even in 'live' mode.
 */
import type { EventBus } from './events';
import type { Input } from './input';
import type { CameraSource, CameraState, MicSource, MicState, SensorKind, SensorLossReason } from './types';

export function defaultCameraState(): CameraState {
  return {
    status: 'off', faceVisible: false, eyesClosed: false, eyeOpenness: 1,
    head: { yaw: 0, pitch: 0, roll: 0 }, gaze: { x: 0, y: 0 },
    handRaised: false, gesture: null, brightness: 0.5, covered: false, motion: 0, confidence: 0,
    smile: 0, smiling: false, blinkCount: 0, mouthOpen: 0, faceCount: 0, grimace: null, lookingAway: false,
  };
}

export function defaultMicState(): MicState {
  return {
    status: 'off', level: 0, db: -100, peak: 0, silent: true, speaking: false, muted: false, pitchHz: null,
    voiceClass: 'silent', humming: false, semitone: null, quietFor: 0, screaming: false,
  };
}

/** Keyboard mapping for the sensor substitute (physical key codes). */
export const MOCK_KEYS = {
  eyesClosed: 'KeyC',      // hold: eyes closed
  blink: 'KeyJ',           // tap: one blink
  smile: 'KeyN',           // hold: smile
  lookAway: 'KeyK',        // hold: head turned away from screen
  voice: 'KeyV',           // hold: speaking (level 0.6)
  whisper: 'KeyB',         // hold: whisper (level 0.2)
  hum: 'KeyL',             // hold: humming (steady tone)
  scream: 'KeyX',          // hold: scream (level 1)
  handRaise: 'KeyG',       // hold: hand raised (gesture 'hand_raise')
  tiltLeft: 'Comma',       // hold: head tilt left
  tiltRight: 'Period',     // hold: head tilt right
  nod: 'KeyH',             // hold: head down (pitch)
  grimace1: 'Digit7',      // hold: wink
  grimace2: 'Digit8',      // hold: puff cheeks
  grimace3: 'Digit9',      // hold: kiss mouth
  grimace4: 'Digit0',      // hold: brows up
  secondFace: 'F10',       // toggle: a second face in frame
  coverCam: 'F6',          // toggle: camera covered (anti-cheat test)
  muteMic: 'F7',           // toggle: mic muted (anti-mute test)
  noFace: 'F8',            // toggle: face leaves frame
  toggleMode: 'F9',        // toggle: live <-> mock
} as const;

/** The part of MOCK_KEYS that replaces the camera. All a player without a camera needs. */
export const CAMERA_KEYS: readonly string[] = [
  MOCK_KEYS.eyesClosed, MOCK_KEYS.blink, MOCK_KEYS.smile, MOCK_KEYS.lookAway, MOCK_KEYS.handRaise, MOCK_KEYS.tiltLeft, MOCK_KEYS.tiltRight,
  MOCK_KEYS.nod, MOCK_KEYS.grimace1, MOCK_KEYS.grimace2, MOCK_KEYS.grimace3, MOCK_KEYS.grimace4,
];
/** So lange darf die Kamera weg sein, bevor die Tasten übernehmen (Neustarts dauern ein paar Sekunden). */
const CAMERA_GIVE_UP_S = 6;
/** So lange darf die Kamera jemanden nicht finden, der nachweislich spielt, bevor die Tasten übernehmen. */
const UNSEEN_GIVE_UP_S = 10;
/** Wer in dieser Zeit eine Taste oder die Maus bewegt hat, sitzt da, auch wenn die Kamera ihn nicht sieht. */
const ACTIVE_S = 4;
/** Jeder blinzelt. So lange ohne einen einzigen erkannten Lidschlag heißt: Die Augen sind nicht zu lesen (Brille spiegelt, Haare davor). */
const NO_BLINK_S = 45;
/** So lange muss sie ihn danach wieder sehen. Wird mit jedem Wechsel länger, damit es nicht hin und her springt. */
const SEEN_AGAIN_S = 2;

/** Keyboard substitute for both sensors. */
export class MockSensors {
  readonly camera: CameraState = { ...defaultCameraState(), status: 'mock', faceVisible: true, confidence: 1 };
  readonly mic: MicState = { ...defaultMicState(), status: 'mock' };
  covered = false;
  muted = false;
  noFace = false;
  secondFace = false;
  /** Semitone offset for mock humming (melody tests can set it). */
  humOffset = 0;
  private t = 0;

  constructor(private input: Input) {}

  /** `toggles` = the anti-cheat test keys F6/F7/F8/F10. Off for players who simply have no camera. */
  update(dt: number, toggles = true): void {
    const i = this.input;
    this.t += dt;
    if (toggles) {
      if (i.wasKeyPressed(MOCK_KEYS.coverCam)) this.covered = !this.covered;
      if (i.wasKeyPressed(MOCK_KEYS.muteMic)) this.muted = !this.muted;
      if (i.wasKeyPressed(MOCK_KEYS.noFace)) this.noFace = !this.noFace;
      if (i.wasKeyPressed(MOCK_KEYS.secondFace)) this.secondFace = !this.secondFace;
    }

    const c = this.camera;
    const closed = i.isKeyDown(MOCK_KEYS.eyesClosed);
    c.covered = this.covered;
    c.faceVisible = !this.noFace && !this.covered;
    c.eyesClosed = c.faceVisible && closed;
    c.eyeOpenness = c.eyesClosed ? 0 : 1;
    const targetRoll = (i.isKeyDown(MOCK_KEYS.tiltRight) ? 0.45 : 0) - (i.isKeyDown(MOCK_KEYS.tiltLeft) ? 0.45 : 0);
    c.head.roll += (targetRoll - c.head.roll) * Math.min(1, dt * 10);
    const targetPitch = i.isKeyDown(MOCK_KEYS.nod) ? -0.4 : 0;
    c.head.pitch += (targetPitch - c.head.pitch) * Math.min(1, dt * 10);
    c.handRaised = c.faceVisible && i.isKeyDown(MOCK_KEYS.handRaise);
    c.gesture = c.handRaised ? 'hand_raise' : null;
    c.brightness = this.covered ? 0.01 : 0.45;
    c.motion = c.handRaised || Math.abs(targetRoll) > 0 ? 0.3 : 0.02;
    c.confidence = c.faceVisible ? 1 : 0;
    c.faceCount = c.faceVisible ? (this.secondFace ? 2 : 1) : 0;
    const away = i.isKeyDown(MOCK_KEYS.lookAway);
    c.lookingAway = c.faceVisible && away;
    c.head.yaw += ((away ? 0.9 : 0) - c.head.yaw) * Math.min(1, dt * 10);
    const smileT = c.faceVisible && i.isKeyDown(MOCK_KEYS.smile) ? 1 : 0;
    c.smile += (smileT - c.smile) * Math.min(1, dt * 12);
    c.smiling = c.smile > 0.6;
    if (c.faceVisible && (i.wasKeyPressed(MOCK_KEYS.blink) || i.wasKeyPressed(MOCK_KEYS.eyesClosed))) c.blinkCount++;
    if (i.isKeyDown(MOCK_KEYS.blink)) { c.eyeOpenness = 0; }
    c.mouthOpen = i.isKeyDown(MOCK_KEYS.voice) || i.isKeyDown(MOCK_KEYS.scream) ? 0.6 : 0;
    c.grimace = !c.faceVisible ? null
      : i.isKeyDown(MOCK_KEYS.grimace1) ? 'wink'
      : i.isKeyDown(MOCK_KEYS.grimace2) ? 'puff'
      : i.isKeyDown(MOCK_KEYS.grimace3) ? 'kiss'
      : i.isKeyDown(MOCK_KEYS.grimace4) ? 'brows' : null;

    const m = this.mic;
    const scream = i.isKeyDown(MOCK_KEYS.scream), voice = i.isKeyDown(MOCK_KEYS.voice), hum = i.isKeyDown(MOCK_KEYS.hum), whisper = i.isKeyDown(MOCK_KEYS.whisper);
    const loud = scream ? 1 : voice ? 0.6 : hum ? 0.4 : whisper ? 0.2 : 0.02 + 0.01 * Math.sin(this.t * 3);
    const target = this.muted ? 0 : loud;
    m.level += (target - m.level) * Math.min(1, dt * 15);
    m.peak = Math.max(target, m.peak - dt * 2);
    m.db = m.level <= 0.0001 ? -100 : -60 + m.level * 60;
    m.muted = this.muted;
    m.silent = m.level < 0.1;
    m.speaking = !this.muted && (voice || scream || whisper);
    m.humming = !this.muted && hum;
    m.screaming = !this.muted && scream;
    m.voiceClass = this.muted ? 'silent' : scream ? 'shout' : voice ? 'speech' : hum ? 'speech' : whisper ? 'whisper' : 'silent';
    m.pitchHz = m.speaking || m.humming ? 160 : null;
    m.semitone = m.pitchHz ? 12 * Math.log2(m.pitchHz / 440) + this.humOffset : null;
    m.quietFor = m.silent ? m.quietFor + dt : 0;
  }
}

interface LossTracker { lostFor: number; lost: boolean; reason: SensorLossReason | null; }

export class SensorHub {
  /** Seconds a problem must persist before 'sensor:lost' fires. */
  lossDebounce = 1.2;
  private camSrc: CameraSource | null = null;
  private micSrc: MicSource | null = null;
  readonly mock: MockSensors;
  private _mode: 'live' | 'mock' = 'live';
  /** Dev overrides: when true, mock holds/toggles are layered over live data. */
  devOverrides = false;
  private camOut: CameraState = defaultCameraState();
  private micOut: MicState = defaultMicState();
  private loss: Record<SensorKind, LossTracker> = {
    camera: { lostFor: 0, lost: false, reason: null },
    mic: { lostFor: 0, lost: false, reason: null },
  };
  /** Developer/test run without any hardware (?mock=1, ?phase=…). The only way to play without a microphone. */
  devMock = false;
  /** Player wants the camera (settings.useCamera). */
  private wantCamera = true;
  /** Camera was wanted but is gone: the keys help out until it returns. */
  private cameraFailed = false;
  private cameraBad = 0;
  /** The camera failed because it cannot find a player who is clearly there (dark, bad angle), not because it broke. */
  private unseen = false;
  private unseenFor = 0;
  private unblinkedFor = 0;
  private blinksSeen = -1;
  private seenFor = 0;
  private unseenCount = 0;
  private idleFor = Infinity;
  private assist = false;
  /** Pause loss detection (menus, cutscenes, calibration). */
  lossDetection = true;

  constructor(private bus: EventBus, private input: Input) {
    this.mock = new MockSensors(input);
  }

  get mode(): 'live' | 'mock' { return this._mode; }
  get camera(): Readonly<CameraState> { return this.camOut; }
  get mic(): Readonly<MicState> { return this.micOut; }
  get cameraSource(): CameraSource | null { return this.camSrc; }
  get micSource(): MicSource | null { return this.micSrc; }
  /** The camera values come from a real camera (false = keys replace it, also while the microphone is real). */
  get cameraLive(): boolean { return this._mode === 'live' && this.wantCamera && !this.cameraFailed; }
  /** The camera keys count: instead of the camera, or on top of one that recognises this player badly. */
  get faceKeys(): boolean { return !this.cameraLive || this.assist; }
  /** Keys help on top of a running camera. */
  get cameraAssist(): boolean { return this.assist && this.cameraLive; }
  /** Somebody used keys, mouse or gamepad in the last seconds, so nobody has left the chair. */
  get playerActive(): boolean { return this.idleFor < ACTIVE_S; }
  /** True if a real device is delivering data for this kind. */
  isLive(kind: SensorKind): boolean { return this._mode === 'live' && (kind === 'camera' ? this.camSrc?.state.status : this.micSrc?.state.status) === 'live'; }

  setCameraSource(src: CameraSource): void { this.camSrc = src; }
  setMicSource(src: MicSource): void { this.micSrc = src; }

  setMode(mode: 'live' | 'mock'): void {
    if (mode === this._mode) return;
    this._mode = mode;
    this.resetLoss();
    this.bus.emit('sensor:mode', { mode });
  }

  /** Start real devices (call after the opt-in, from a user gesture). Returns which ones work. */
  async startLive(): Promise<{ camera: boolean; mic: boolean }> {
    // One after the other: Safari ends the first stream if both are requested at once, and Firefox hides the second prompt.
    const mic = await this.startMic();
    const camera = this.wantCamera && await this.startCamera();
    return { camera, mic };
  }

  startMic(): Promise<boolean> { return this.startOne('mic', this.micSrc); }

  /** Starts the camera. If that fails the keys take over, the game goes on. */
  async startCamera(): Promise<boolean> {
    this.wantCamera = true;
    const ok = await this.startOne('camera', this.camSrc);
    if (this.wantCamera) this.setCameraFailed(!ok, ok ? 'back' : 'failed');
    return ok;
  }

  /** Player's choice: play without a camera. */
  dropCamera(): void {
    const was = this.cameraLive;
    this.wantCamera = false;
    this.cameraFailed = false;
    this.camSrc?.stop();
    this.clearLoss('camera');
    if (was) this.bus.emit('sensor:camera', { live: false, reason: 'choice' });
  }

  /**
   * Fair way out: a camera task does not work for this player (reflecting glasses, bad picture). From now on the keys count too,
   * the camera stays on. Nobody should be stuck because of a webcam.
   */
  setCameraAssist(on: boolean): void {
    if (on === this.assist) return;
    this.assist = on;
    this.bus.emit('sensor:assist', { on });
  }

  private setCameraFailed(failed: boolean, reason: 'failed' | 'unseen' | 'back'): void {
    this.cameraBad = this.unseenFor = this.seenFor = 0;
    if (failed === this.cameraFailed) return;
    this.cameraFailed = failed;
    this.unseen = failed && reason === 'unseen';
    if (this.unseen) this.unseenCount++;
    this.clearLoss('camera');
    this.bus.emit('sensor:camera', { live: !failed, reason });
  }

  stopLive(): void {
    this.camSrc?.stop();
    this.micSrc?.stop();
  }

  private async startOne(kind: SensorKind, src: CameraSource | MicSource | null): Promise<boolean> {
    if (!src) return false;
    this.bus.emit('sensor:status', { kind, status: 'requesting' });
    let ok = false;
    try { ok = await src.start(); } catch (e) { console.error(`[sensors] ${kind} start failed`, e); }
    this.bus.emit('sensor:status', { kind, status: src.state.status });
    return ok;
  }

  resetLoss(): void {
    this.clearLoss('camera');
    this.clearLoss('mic');
  }

  private clearLoss(k: SensorKind): void {
    if (this.loss[k].lost) this.bus.emit('sensor:restored', { kind: k });
    this.loss[k] = { lostFor: 0, lost: false, reason: null };
  }

  /** A camera that broke mid-game (unplugged, taken by another program) must not punish the player: it is optional. */
  private watchCamera(dt: number): void {
    const status = this.camSrc?.state.status;
    if (this._mode !== 'live' || !this.wantCamera || !status) return;
    const src = this.camSrc!.state;
    if (this.cameraFailed) {
      if (status !== 'live') { this.unseen = false; return; }
      this.seenFor = src.faceVisible ? this.seenFor + dt : 0;
      if (!this.unseen || this.seenFor > SEEN_AGAIN_S * this.unseenCount) this.setCameraFailed(false, 'back');
      return;
    }
    // Nur zählen, solange das Spiel läuft und jemand spielt. Eine zugehaltene Linse ist etwas anderes, darauf reagiert die Geschichte.
    if (status !== 'live' || !this.lossDetection || src.faceVisible) this.unseenFor = 0;
    else if (!src.covered && this.playerActive) this.unseenFor += dt;
    // Nicht erst in der ersten Augen-zu-Szene merken, dass die Kamera hinter der Brille nichts sieht.
    if (src.blinkCount !== this.blinksSeen || src.eyesClosed) { this.blinksSeen = src.blinkCount; this.unblinkedFor = 0; }
    else if (status === 'live' && src.faceVisible && !src.covered && this.lossDetection && this.playerActive) this.unblinkedFor += dt;
    if (this.unblinkedFor > NO_BLINK_S) this.setCameraAssist(true);
    if (this.unseenFor > UNSEEN_GIVE_UP_S) { this.setCameraFailed(true, 'unseen'); return; }
    this.cameraBad = status === 'error' || status === 'denied' ? this.cameraBad + dt : 0;
    if (this.cameraBad > CAMERA_GIVE_UP_S) this.setCameraFailed(true, 'failed');
  }

  /** Real-time update, runs while paused too. */
  update(realDt: number): void {
    if (this.input.wasKeyPressed(MOCK_KEYS.toggleMode) && this.devOverrides) this.setMode(this._mode === 'live' ? 'mock' : 'live');
    this.mock.update(realDt, this._mode === 'mock' || this.devOverrides);
    this.camSrc?.update(realDt);
    this.micSrc?.update(realDt);
    this.idleFor = this.input.busy ? 0 : this.idleFor + realDt;
    this.watchCamera(realDt);

    if (this._mode === 'mock') {
      copyCam(this.camOut, this.mock.camera);
      copyMic(this.micOut, this.mock.mic);
    } else {
      if (!this.cameraLive) copyCam(this.camOut, this.mock.camera);
      else if (this.camSrc) copyCam(this.camOut, this.camSrc.state); else this.camOut.status = 'off';
      if (this.micSrc) copyMic(this.micOut, this.micSrc.state); else this.micOut.status = 'off';
      if (this.devOverrides || this.cameraAssist) this.applyFaceKeys();
      if (this.devOverrides) this.applyDevOverrides();
    }
    this.emitEdges();
    if (this.lossDetection) {
      this.trackLoss('camera', this.cameraLossReason(), realDt);
      this.trackLoss('mic', this.micLossReason(), realDt);
    }
  }

  private lastBlink = -1;
  private devBlinks = 0;
  private wasScreaming = false;
  private lastGrimace: string | null = null;
  private emitEdges(): void {
    const c = this.camOut, m = this.micOut;
    if (this.lastBlink >= 0 && c.blinkCount > this.lastBlink) this.bus.emit('sensor:blink', { count: c.blinkCount });
    this.lastBlink = c.blinkCount;
    if (m.screaming && !this.wasScreaming) this.bus.emit('sensor:scream', { db: m.db });
    this.wasScreaming = m.screaming;
    if (c.grimace && c.grimace !== this.lastGrimace) this.bus.emit('sensor:grimace', { id: c.grimace });
    this.lastGrimace = c.grimace;
  }

  private applyFaceKeys(): void {
    const m = this.mock;
    const i = this.input;
    const c = this.camOut;
    // Eine Taste ersetzt immer auch das Gesicht dazu: Wer sie hält, ist da.
    if (CAMERA_KEYS.some((k) => i.isKeyDown(k)) && !c.covered) { c.faceVisible = true; c.confidence = 1; c.faceCount = Math.max(1, c.faceCount); }
    if (i.isKeyDown(MOCK_KEYS.eyesClosed)) { c.eyesClosed = true; c.eyeOpenness = 0; }
    if (i.isKeyDown(MOCK_KEYS.handRaise)) { c.handRaised = true; c.gesture = 'hand_raise'; }
    if (i.isKeyDown(MOCK_KEYS.tiltLeft) || i.isKeyDown(MOCK_KEYS.tiltRight) || i.isKeyDown(MOCK_KEYS.nod)) {
      c.head = { ...c.head, roll: m.camera.head.roll, pitch: m.camera.head.pitch };
    }
    if (i.isKeyDown(MOCK_KEYS.smile)) { c.smile = 1; c.smiling = true; }
    if (i.wasKeyPressed(MOCK_KEYS.blink)) this.devBlinks++;
    c.blinkCount += this.devBlinks;
    if (i.isKeyDown(MOCK_KEYS.lookAway)) { c.lookingAway = true; c.head = { ...c.head, yaw: 0.9 }; }
    if (m.camera.grimace) c.grimace = m.camera.grimace;
  }

  private applyDevOverrides(): void {
    const m = this.mock;
    const i = this.input;
    const c = this.camOut;
    if (m.secondFace) c.faceCount = Math.max(2, c.faceCount);
    if (m.covered) { c.covered = true; c.faceVisible = false; c.brightness = 0.01; }
    if (m.noFace) c.faceVisible = false;
    const mic = this.micOut;
    if ([MOCK_KEYS.voice, MOCK_KEYS.whisper, MOCK_KEYS.hum, MOCK_KEYS.scream].some((k) => i.isKeyDown(k))) {
      mic.level = Math.max(mic.level, m.mic.level); mic.peak = Math.max(mic.peak, m.mic.peak);
      mic.silent = false; mic.speaking = mic.speaking || m.mic.speaking; mic.quietFor = 0;
      mic.humming = mic.humming || m.mic.humming; mic.screaming = mic.screaming || m.mic.screaming;
      if (m.mic.voiceClass !== 'silent') mic.voiceClass = m.mic.voiceClass;
      if (m.mic.semitone !== null) mic.semitone = m.mic.semitone;
    }
    if (m.muted) { mic.muted = true; mic.level = 0; mic.peak = 0; mic.silent = true; mic.speaking = false; }
  }

  private cameraLossReason(): SensorLossReason | null {
    const c = this.camOut;
    if (!this.cameraLive) return c.covered ? 'covered' : null;
    if (!this.camSrc) return null; // no camera module: nothing to enforce
    if (c.status === 'denied') return 'denied';
    if (c.status === 'error') return 'error';
    if (c.status !== 'live') return null;
    if (c.covered) return 'covered';
    if (c.brightness < 0.03 && !c.faceVisible && !c.blind) return 'dark';
    return null; // 'noface' is a gameplay decision, not a loss (eyes-closed phases etc.)
  }

  private micLossReason(): SensorLossReason | null {
    const m = this.micOut;
    if (this._mode === 'mock') return m.muted ? 'muted' : null;
    if (!this.micSrc) return null;
    if (m.status === 'denied') return 'denied';
    if (m.status === 'error') return 'error';
    if (m.status !== 'live') return null;
    if (m.muted) return 'muted';
    return null;
  }

  private trackLoss(kind: SensorKind, reason: SensorLossReason | null, dt: number): void {
    const t = this.loss[kind];
    if (reason) {
      t.lostFor += dt;
      if (!t.lost && t.lostFor >= this.lossDebounce) {
        t.lost = true;
        t.reason = reason;
        this.bus.emit('sensor:lost', { kind, reason });
      }
    } else {
      if (t.lost) this.bus.emit('sensor:restored', { kind });
      t.lostFor = 0; t.lost = false; t.reason = null;
    }
  }

  isLost(kind: SensorKind): boolean { return this.loss[kind].lost; }
  lossReason(kind: SensorKind): SensorLossReason | null { return this.loss[kind].reason; }
}

function copyCam(dst: CameraState, src: Readonly<CameraState>): void {
  Object.assign(dst, src);
  dst.head = { ...src.head };
  dst.gaze = { ...src.gaze };
}
function copyMic(dst: MicState, src: Readonly<MicState>): void { Object.assign(dst, src); }
