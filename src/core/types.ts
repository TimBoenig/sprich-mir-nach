/**
 * Shared contracts. Every area module docks onto the game through these types.
 * Change only in the core thread; other threads extend via declaration merging
 * (GameEvents in events.ts, Services below) instead of editing this file.
 */
import type { QualitySetting } from './quality';
import type * as THREE from 'three';

// ---------------------------------------------------------------- acts & flags
/** Story acts. Phases (string ids like 'act1.fuses') live inside an act. */
export type ActId = 'boot' | 'act1' | 'act2' | 'act3' | 'act4' | 'ending';
export const ACT_ORDER: readonly ActId[] = ['boot', 'act1', 'act2', 'act3', 'act4', 'ending'];
export type FlagValue = boolean | number | string;

// ---------------------------------------------------------------- sensors
export type SensorKind = 'camera' | 'mic';
/** off: not started; requesting: waiting for permission; live: real device; mock: keyboard substitute. */
export type SensorStatus = 'off' | 'requesting' | 'live' | 'denied' | 'error' | 'mock';
export type SensorLossReason = 'covered' | 'dark' | 'noface' | 'muted' | 'silent-device' | 'denied' | 'error' | 'stopped';

/** Well-known gesture ids. Camera module may emit others. */
export type GestureId = 'hand_raise' | 'open_palm' | 'fist' | 'point' | 'thumbs_up' | 'finger_on_lips' | (string & {});
/** Facial grimaces for the exit door (story A4.5). */
export type GrimaceId = 'wink' | 'puff' | 'kiss' | 'brows';
export const GRIMACES: readonly GrimaceId[] = ['wink', 'puff', 'kiss', 'brows'];
export type VoiceClass = 'silent' | 'breath' | 'whisper' | 'speech' | 'shout' | 'noise';

export interface CameraState {
  status: SensorStatus;
  /** A face is detected in frame. */
  faceVisible: boolean;
  /** Both eyes closed (debounced by the camera module, ~150 ms). */
  eyesClosed: boolean;
  /** 0 = closed, 1 = fully open (average of both eyes). */
  eyeOpenness: number;
  /** Head orientation relative to looking straight at the screen, radians. roll > 0 = tilt right. */
  head: { yaw: number; pitch: number; roll: number };
  /** Estimated gaze/face point on screen, -1..1 (x right, y up). */
  gaze: { x: number; y: number };
  handRaised: boolean;
  /** Current recognised gesture, or null. */
  gesture: GestureId | null;
  /** Mean frame luminance 0..1. */
  brightness: number;
  /** Lens covered / black frame / frozen image. */
  covered: boolean;
  /** The camera works but could not see anybody right now, because the room is too dark. Says nothing about the player. */
  blind?: boolean;
  /** Frame-to-frame motion 0..1 (player moving in front of the camera). */
  motion: number;
  /** Detection confidence 0..1. */
  confidence: number;
  /** Smile strength 0..1 (blendshape mouthSmile). */
  smile: number;
  /** Smile above the calibrated threshold (debounced). */
  smiling: boolean;
  /** Monotonic blink counter; the hub emits 'sensor:blink' when it increases. */
  blinkCount: number;
  /** Mouth open 0..1 (jawOpen), for the mirror copy. */
  mouthOpen: number;
  /** Number of faces in frame (0, 1, 2+). */
  faceCount: number;
  /** Currently held grimace, or null. */
  grimace: GrimaceId | null;
  /** Player has turned the head away from the screen (|yaw| large or face lost while present). */
  lookingAway: boolean;
}

export interface MicState {
  status: SensorStatus;
  /** Smoothed loudness 0..1 (normalised RMS, ~ -60 dBFS..0 dBFS). */
  level: number;
  /** Smoothed level in dBFS (-100..0). */
  db: number;
  /** Short peak 0..1, decays fast. Good for "you made a sound" checks. */
  peak: number;
  /** Below the calibrated quiet threshold. */
  silent: boolean;
  /** Voice-like activity detected (not just noise). */
  speaking: boolean;
  /** Track muted / digital silence (anti-mute). */
  muted: boolean;
  /** Dominant pitch if voiced, else null. */
  pitchHz: number | null;
  /** Classified sound right now. */
  voiceClass: VoiceClass;
  /** Steady held tone (humming). */
  humming: boolean;
  /** Pitch in semitones relative to A4 (null if unvoiced). For the Morgenlied melody check. */
  semitone: number | null;
  /** Seconds without sound above the quiet threshold (breathing allowed). */
  quietFor: number;
  /** A scream/shout is happening (rising edge -> 'sensor:scream'). */
  screaming: boolean;
}

export interface CalibrationData {
  /** Room noise floor in dBFS measured in act 1. */
  micNoiseFloorDb: number | null;
  /** Normal speaking level in dBFS. */
  micVoiceDb: number | null;
  /** Typical frame brightness 0..1. */
  camBrightness: number | null;
  /** Eye openness when the player's eyes are open. */
  camEyeOpenBaseline: number | null;
  /** Neutral head pose. */
  camHeadNeutral: { yaw: number; pitch: number; roll: number } | null;
  /** When calibration was taken (ms epoch). */
  takenAt: number | null;
}

/** Implemented by src/sensor/camera. */
export interface CameraSource {
  readonly kind: 'camera';
  readonly state: Readonly<CameraState>;
  /** Ask for permission and start. Resolves false on denial/error (status says which). */
  start(): Promise<boolean>;
  stop(): void;
  /** Called every frame by the SensorHub (real time, also while paused). */
  update(realDt: number): void;
  /** Local video element (never uploaded). Lets world/ui show the player's own image in-game. */
  getVideo?(): HTMLVideoElement | null;
  /** Measure baselines over `seconds`; result is merged into save.calibration. */
  calibrate?(seconds: number): Promise<Partial<CalibrationData>>;
}

/**
 * insecure = no https, unsupported = browser without microphone access, denied = blocked by the player or the page,
 * system = blocked by the operating system, missing = no device, busy = used by another program.
 */
export type MicFailure = 'insecure' | 'unsupported' | 'denied' | 'system' | 'missing' | 'busy' | 'error';

/** Implemented by src/sensor/mic. */
export interface MicSource {
  readonly kind: 'mic';
  readonly state: Readonly<MicState>;
  /** Why the last start failed (or the running mic stopped). */
  readonly failure?: MicFailure | null;
  start(): Promise<boolean>;
  stop(): void;
  update(realDt: number): void;
  /** Analyser on the mic stream for visualisers. */
  getAnalyser?(): AnalyserNode | null;
  /** Record the next `seconds` of the player's voice (never leaves this device). */
  recordClip?(seconds: number): Promise<AudioBuffer | null>;
  calibrate?(seconds: number): Promise<Partial<CalibrationData>>;
}

// ---------------------------------------------------------------- settings
export interface Settings {
  /** Always 'live' for players: the microphone is mandatory. 'mock' only survives in old saves and asks again. */
  sensorMode: 'live' | 'mock';
  /** Camera is optional (recommended). false = keys replace the camera, the microphone stays real. */
  useCamera: boolean;
  /** The player's voice was heard once in the sound check, so later starts only check quickly. */
  micChecked: boolean;
  /** Player accepted the local-only sensor opt-in. */
  sensorConsent: boolean;
  /** Which wording was accepted (CONSENT_TEXT). Older consents did not cover keeping the voice with the savegame and are asked again. */
  consentText: number;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  /** Lautstärke der Sprechstimmen (0..1). */
  voiceVolume: number;
  mouseSensitivity: number;
  invertY: boolean;
  /** Gamepad look speed, 1 = normal. */
  padSensitivity: number;
  padVibration: boolean;
  /** Dead zone of both sticks (0.05..0.4). Higher helps worn sticks that drift. */
  padDeadzone: number;
  /** Walk with the right stick, look with the left. */
  padSwapSticks: boolean;
  /** The view slows down a little over things that can be used (gamepad only). */
  padAssist: boolean;
  /** Press once instead of holding the key. On a gamepad running and crouching always stay on. */
  toggleRun: boolean;
  toggleCrouch: boolean;
  /** Head bob, lean and camera shake: 1 = full, 0 = perfectly still (0..1). */
  cameraMotion: number;
  /** Small dot in the middle of the view. */
  crosshair: boolean;
  /** Ziel und Prozentzahl immer zeigen, statt nur bei Änderungen und auf Q. */
  hudPinned: boolean;
  /** Plain, easy to read typeface instead of the video recorder one. */
  plainFont: boolean;
  /** Player's own keys / buttons: action -> code. Missing = default (core/input.ts). */
  keyBindings: Record<string, string>;
  padBindings: Record<string, string>;
  fov: number;
  /** Bildhelligkeit für dunkle oder helle Bildschirme, 1 = normal (0.5..1.5). */
  brightness: number;
  /** Browser: play in fullscreen (entered on start and on resume). The desktop app has its own window settings. */
  fullscreen: boolean;
  /** Internal resolution relative to the window (0.5..1). */
  renderScale: number;
  /** Frames per second, 0 = no limit. */
  fpsLimit: number;
  /** Chosen devices, '' = system default. */
  cameraId: string;
  micId: string;
  subtitles: boolean;
  /** Figuren sprechen mit echter Stimme (Aufnahme oder System-Stimme). */
  voiceover: boolean;
  /** Gesprochene Zeilen zusätzlich als Untertitel zeigen. */
  dialogSubtitles: boolean;
  /** Größe der Untertitel, 1 = normal (0.5..2). */
  subtitleScale: number;
  /** Deckkraft des Untertitel-Hintergrunds (0.4..1). */
  subtitleBackdrop: number;
  /** Lesezeit: 1 = normal, größer = Untertitel stehen länger und die Story wartet länger. */
  subtitlePace: number;
  /** Streamer mode: hides the webcam image in-game, softer flashes, overlay hooks. */
  streamerMode: boolean;
  /** Reduce strobe/flash intensity. */
  reduceFlashes: boolean;
  /** Developer overlay + hotkeys. */
  debug: boolean;
  language: 'de' | 'en';
  /** Besuch / Spende / Vollabgleich (story.md §12). */
  difficulty: 'visit' | 'donation' | 'full';
  /** Sanfte Schocks: softer jump scares. */
  softShocks: boolean;
  /** Hide the player's recorded name in streams. */
  hideName: boolean;
  /** Grafikstufe (core/quality.ts). */
  graphics: QualitySetting;
  /** Was die Automatik auf diesem Rechner gefunden hat, null vor der ersten Messung. */
  graphicsFound: import('./quality').AutoLevel | null;
  /** Auflösung, die die Automatik dazu gefunden hat, 1 ist voll. */
  graphicsScale: number;
}

export const DEFAULT_SETTINGS: Settings = {
  sensorMode: 'live',
  useCamera: true,
  micChecked: false,
  sensorConsent: false,
  consentText: 0,
  masterVolume: 0.9,
  musicVolume: 0.7,
  sfxVolume: 1,
  voiceVolume: 1,
  mouseSensitivity: 1,
  invertY: false,
  padSensitivity: 1,
  padVibration: true,
  padDeadzone: 0.18,
  padSwapSticks: false,
  padAssist: true,
  toggleRun: false,
  toggleCrouch: false,
  cameraMotion: 1,
  crosshair: true,
  hudPinned: false,
  plainFont: false,
  keyBindings: {},
  padBindings: {},
  fov: 72,
  brightness: 1,
  fullscreen: true,
  renderScale: 1,
  fpsLimit: 0,
  cameraId: '',
  micId: '',
  subtitles: true,
  voiceover: true,
  dialogSubtitles: true, subtitleScale: 1, subtitleBackdrop: 0.88, subtitlePace: 1,
  streamerMode: false,
  reduceFlashes: false,
  debug: false,
  language: typeof navigator !== 'undefined' && !navigator.language.toLowerCase().startsWith('de') ? 'en' : 'de',
  difficulty: 'donation',
  softShocks: false,
  hideName: false,
  graphics: 'auto',
  graphicsFound: null,
  graphicsScale: 1,
};

// ---------------------------------------------------------------- services
export interface SpawnPoint {
  position: THREE.Vector3;
  /** radians, 0 = looking down -Z */
  yaw: number;
}

/** Implemented by src/world. */
export interface WorldApi {
  /** Solid boxes the player collides with (world space). */
  getColliders(): readonly THREE.Box3[];
  /** Floor height at x/z (stairs, ramps). Default 0. */
  getFloorHeight?(x: number, z: number): number;
  getSpawn(id?: string): SpawnPoint;
  /** Load / switch an area (e.g. 'office', 'basement'). */
  loadArea?(id: string): Promise<void>;
  /** Named objects for scripted moments (doors, lights, monitors). */
  getObject?(name: string): THREE.Object3D | null;
}

export interface SoundOptions {
  volume?: number;
  loop?: boolean;
  rate?: number;
  /** 3D position; omitted = 2D. */
  position?: THREE.Vector3;
  /** Bus: 'sfx' | 'music' | 'voice' | 'ambience'. */
  bus?: 'sfx' | 'music' | 'voice' | 'ambience';
}
export interface SoundHandle {
  stop(fade?: number): void;
  setVolume(v: number, fade?: number): void;
  readonly playing: boolean;
}

/** Implemented by src/audio. */
export interface AudioApi {
  readonly context: AudioContext | null;
  /** Spricht gerade eine Figur mit echter Stimme? */
  voiceBusy?(): boolean;
  /** Pegel (dBFS), den das Spiel gerade ausgibt. */
  outputDb?(): number;
  /** Etwa so lange (Sekunden) dauert die laufende Zeile in echter Stimme; null = keine echte Stimme. */
  voiceEstimate?(req: { id: string; text: string; speaker: string; lang: 'de' | 'en' }): number | null;
  /** Wo im Text die laufende Aufnahme gerade ist (0 bis 1) und wie laut, für die Lippen der Figuren. null = keine Aufnahme zu hören. */
  voiceLips?(): { u: number; pegel: number } | null;
  /** Dasselbe für die Stimme des Spielers, wenn das Spiel sie abspielt (`playBuffer`). */
  echoLips?(): { u: number; pegel: number } | null;
  /** Laufende Sprechstimme sofort beenden (Szene übersprungen). */
  stopVoice?(): void;
  /** Must be called from a user gesture (title screen click). */
  resume(): Promise<void>;
  play(id: string, opts?: SoundOptions): SoundHandle | null;
  setAmbience(id: string | null, fade?: number): void;
  setMusic?(id: string | null, fade?: number): void;
  /** Einmaliges Stück aus tools/sound/stuecke.py: vorladen, abspielen (true, sobald es läuft), stoppen, laufende Sekunde. */
  prepareScore?(name: string): Promise<boolean>;
  playScore?(name: string, opts?: { fade?: number; volume?: number; room?: number }): Promise<boolean>;
  stopScore?(fade?: number): void;
  readonly scoreTime?: number | null;
  /** Duck everything except 'voice' for `seconds`. */
  duck?(amount: number, seconds: number): void;
  /** Play the player's recorded voice (from MicSource.recordClip) through effects. */
  playBuffer?(buffer: AudioBuffer, opts?: SoundOptions & { effect?: string }): SoundHandle | null;
}

export type MenuId = 'title' | 'optin' | 'micgate' | 'calibration' | 'pause' | 'settings' | 'death' | 'credits' | (string & {});

/** Implemented by src/ui. */
export interface UiApi {
  showPrompt(text: string | null): void;
  /** Ring um den Punkt in der Bildmitte, 0..1, solange man etwas gedrückt hält. null: weg. */
  holdRing?(progress: number | null): void;
  subtitle(text: string, opts?: { duration?: number; speaker?: string }): void;
  notice(text: string, kind?: 'info' | 'warn' | 'system'): void;
  /** Opens a menu; resolves with the menu's result (e.g. 'start', 'continue'). */
  openMenu(id: MenuId, data?: unknown): Promise<unknown>;
  closeMenu(): void;
  isMenuOpen(): boolean;
  /** Full-screen fade, 0 = clear, 1 = black. */
  fade?(to: number, seconds: number, color?: string): Promise<void>;
}

// ---------------------------------------------------------------- horror situations
/** Result of a situation run. `gave` = completeness points added during it. */
export interface SituationResult { ok: boolean; gave: number; }

/** Fake all-clears in a blind phase (story.md §12, situation 1). */
export type BlindFake = 'nohum' | 'playervoice' | 'whisper' | 'wronghum' | 'longsilence';

/**
 * The six situations (story.md §12), implemented by src/horror and called by src/story.
 * Every run resolves when the situation is over; completeness is applied inside via ctx.completeness.
 * Story passes line ids (docs/story-lines.json) for what is said; horror decides timing/feel.
 */
export interface HorrorApi {
  /** Augen zu: screen black, audio only. Ends after real hum + "Jetzt". Early open = give.eyesOpen. */
  blindPhase(o: { id: string; duration: number; fakes?: BlindFake[]; lines?: string[]; /** Zeit zum Schließen der Augen (s). */ closeWithin?: number }): Promise<SituationResult>;
  /** AUFNAHME lamp on: stay below threshold. `until` ends it early; provocations are line ids / clip names. */
  listen(o: { id: string; duration: number; until?: () => boolean; provocations?: string[]; lamps?: string[] }): Promise<SituationResult>;
  /** Blanks advance on blinks/eyes closed; humming freezes them (unless humAllowed false). Resolves when goal() true. */
  blinkRoom(o: { id: string; blanks: string[]; goal: () => boolean; humAllowed?: boolean; listen?: boolean }): Promise<SituationResult>;
  /** Door opens on ~`seconds` of the player's voice. `listen` = lamp waves at the same time. */
  voiceLock(o: { id: string; door: string; seconds: number; listen?: boolean }): Promise<SituationResult>;
  /** Eye symbol open: player must physically look away while walking until goal(). */
  dontLook(o: { id: string; goal: () => boolean }): Promise<SituationResult>;
  /** Hold a smile for `duration`; last `eyesClosedLast` seconds with eyes closed. Drop = give.smile + restart. */
  /** `distractions: false`: Die Szene lenkt selbst ab (story/extras/laecheln.ts). */
  smileGate(o: { id: string; duration: number; eyesClosedLast?: number; distractions?: boolean }): Promise<SituationResult>;
  /** Exit door (A4.5): grimace duel against the copy. */
  exitDoor(o: { id: string; /** Wie viele neue Gesichter, Standard 2. */ need?: number }): Promise<'passed' | 'failed'>;
  /** Blank reaches the player: give.reached +12 and back to checkpoint (horror may call this itself). */
  blankReached?(id: string): void;
  /** Cancel whatever runs (respawn, ending). */
  abortAll(): void;
}

/**
 * Service registry. Core installs stubs; area modules replace them with
 * ctx.services.provide('world', impl). Add new services via declaration merging:
 *   declare module '@core/types' { interface Services { horror: HorrorApi } }
 */
export interface Services {
  /** Fullscreen in the browser. Missing in the desktop app and where the browser has none. */
  browser: { toggle(): void; set(on: boolean): void };
  /** Technik-Bericht (report.ts): Text ansehen oder in die Zwischenablage kopieren. */
  report: { text(): string; copy(): Promise<boolean> };
  world: WorldApi;
  audio: AudioApi;
  ui: UiApi;
  /** Optional until src/horror lands; story uses tryGet('horror') with simple fallbacks. */
  horror: HorrorApi;
}

// ---------------------------------------------------------------- modules
export interface GameModule {
  /** Unique id, e.g. 'world', 'sensor.camera', 'horror.blind'. */
  id: string;
  /** Lower runs first (init and update). Defaults: sensor 10, world 20, audio 30, ui 40, horror 50, story 60. */
  priority?: number;
  init(ctx: import('./context').GameContext): void | Promise<void>;
  /** Game-time update (not called while paused). */
  update?(dt: number, ctx: import('./context').GameContext): void;
  /** After player/interaction update, before render. */
  lateUpdate?(dt: number, ctx: import('./context').GameContext): void;
  dispose?(): void;
}

export function defineModule<M extends GameModule>(m: M): M {
  return m;
}
