/**
 * Real webcam sensor: getUserMedia + MediaPipe Tasks Vision, all local.
 * No frame, landmark or image ever leaves the browser.
 */
import { FaceLandmarker, FilesetResolver, GestureRecognizer, type FaceLandmarkerResult, type WasmFileset } from '@mediapipe/tasks-vision';
import type { CameraStatus } from './types';
import { SensorBase, type SensorOptions } from './sensorBase';
import { computeFrameStats, type FrameStats } from './analysis/frameStats';
import { countFaces, faceBox, reduceFace, reduceFaceDetail, type FaceDetail, type FaceRaw } from './analysis/face';
import { reduceHand, type HandRaw } from './analysis/hand';

export interface WebcamSensorOptions extends SensorOptions {
  /**
   * Base URL of the self-hosted MediaPipe assets. Must contain
   * `wasm/` (copied from node_modules/@mediapipe/tasks-vision/wasm),
   * `face_landmarker.task` and `gesture_recognizer.task`.
   * See src/sensor/camera/tools/fetch-models.sh. Default '/mediapipe/'.
   */
  assetBase?: string;
  /** Target analysis rate. Default 30 fps (blinks last ~100-300 ms). */
  fps?: number;
  /** Run hand tracking on every n-th analysed frame. Default 2. */
  handEvery?: number;
  /** Prefer the GPU delegate (falls back to CPU automatically). Default true. */
  gpu?: boolean;
  /** Specific camera deviceId (from a settings menu). */
  deviceId?: string;
}

export const MIN_FACE = 0.3;
const STATS_W = 64;
const STATS_H = 48;
/** Neustarts der Kamera nach einem Abbruch: Versuche und Pause (ms × Versuch). */
const RECOVER_TRIES = 4;
const RECOVER_PAUSE_MS = 700;
/** So oft wird die Erkennung nach Fehlern neu gebaut, bevor die Kamera als nicht nutzbar gilt. */
const REBUILD_TRIES = 3;
/** Nach einem Grafik-Aussetzer erst warten, bis der Treiber wieder da ist. */
const GPU_PAUSE_MS = 1500;
/** Ohne Grafikkarte rechnet die Erkennung auf dem Prozessor, dann reichen weniger Bilder. */
const CPU_FPS = 20;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class WebcamSensor extends SensorBase {
  readonly source = 'webcam' as const;
  private opts: Required<Omit<WebcamSensorOptions, keyof SensorOptions | 'deviceId'>> & { deviceId?: string };
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private statsCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  private statsCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;
  private prevLuma = new Float32Array(STATS_W * STATS_H);
  private hasPrev = false;
  private fileset: WasmFileset | null = null;
  private face: FaceLandmarker | null = null;
  private hands: GestureRecognizer | null = null;
  private handsLoading: Promise<void> | null = null;
  private running = false;
  private frameNo = 0;
  private lastVideoTime = -1;
  private lastNewFrameAt = 0;
  private lastStats: FrameStats | null = null;
  private lastTs = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private trackLost = false;
  private loggedError = false;
  private recovering: Promise<void> | null = null;
  private nextRecoverAt = 0;
  private faceFailures = 0;
  private gpuLosses = 0;
  private rebuilding = false;
  /** Neuaufbauten ohne ein einziges gelesenes Bild dazwischen. */
  private rebuilds = 0;
  private onCpu = false;
  /** Zählt Starts und Stopps: Wer beim Laden „ohne Kamera“ wählt, darf die Kamera danach nicht doch noch angehen sehen. */
  private session = 0;

  constructor(opts: WebcamSensorOptions = {}) {
    super('webcam', opts);
    this.opts = {
      assetBase: opts.assetBase ?? '/mediapipe/',
      fps: opts.fps ?? 30,
      handEvery: opts.handEvery ?? 2,
      gpu: opts.gpu ?? true,
      deviceId: opts.deviceId,
    };
    if (!this.opts.assetBase.endsWith('/')) this.opts.assetBase += '/';
  }

  /** Bilder pro Sekunde für die Erkennung (Grafikstufe). */
  setFps(fps: number): void { this.opts.fps = fps; }

  /** Whether this browser can do webcam capture at all. */
  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && (globalThis.isSecureContext ?? true);
  }

  async start(): Promise<CameraStatus> {
    if (this.running) {
      // Läuft schon, aber die Kamera-Spur ist tot (z. B. nach einem Abbruch): frisch holen.
      if (!this.trackAlive()) await this.recover();
      return this.signals.status;
    }
    if (!WebcamSensor.isSupported()) {
      this.setStatus('unavailable');
      return 'unavailable';
    }
    const mine = ++this.session;
    const stopped = (): boolean => mine !== this.session;
    this.setStatus('requesting');
    let stream: MediaStream;
    try {
      stream = await this.openCamera();
    } catch (err) {
      if (stopped()) return this.signals.status;
      const name = (err as DOMException)?.name;
      const status: CameraStatus = name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable';
      this.setStatus(status);
      return status;
    }
    if (stopped()) { stream.getTracks().forEach((t) => t.stop()); return this.signals.status; }
    await this.bindStream(stream);
    if (stopped()) return this.signals.status;

    this.setStatus('loading');
    try {
      this.fileset = await FilesetResolver.forVisionTasks(this.opts.assetBase + 'wasm');
      const face = await this.createFace();
      if (stopped()) { face.close(); return this.signals.status; }
      this.face = face;
      if (this.features.hands) await this.ensureHands();
    } catch (err) {
      if (stopped()) return this.signals.status;
      console.error('[camera] MediaPipe init failed', err);
      this.releaseStream();
      this.setStatus('unavailable');
      return 'unavailable';
    }

    if (stopped()) return this.signals.status;
    this.running = true;
    this.setStatus('running');
    this.loop();
    return 'running';
  }

  /** Andere Kamera wählen ('' = Standard). Läuft die Erkennung schon, wechselt sie im Betrieb. */
  async setDevice(id: string): Promise<void> {
    const next = id || undefined;
    if (next === this.opts.deviceId) return;
    this.opts.deviceId = next;
    if (!this.running) return;
    await this.recovering?.catch(() => {});
    await this.recover();
  }

  /** Gewählte Kamera öffnen; ist sie nicht mehr da (abgezogen, neue Kennung), die Standardkamera. */
  private async openCamera(): Promise<MediaStream> {
    try {
      return await navigator.mediaDevices.getUserMedia(this.constraints());
    } catch (err) {
      const name = (err as DOMException)?.name;
      if (!this.opts.deviceId || (name !== 'OverconstrainedError' && name !== 'NotFoundError')) throw err;
      console.warn('[camera] gewählte Kamera nicht gefunden, nehme die Standardkamera');
      return navigator.mediaDevices.getUserMedia(this.constraints(false));
    }
  }

  private constraints(chosen = true): MediaStreamConstraints {
    return {
      audio: false,
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30 },
        ...(chosen && this.opts.deviceId ? { deviceId: { exact: this.opts.deviceId } } : { facingMode: 'user' }),
      },
    };
  }

  /** Hängt einen Kamerastrom an (beim Start oder nach einem Neustart) und lässt das Bild laufen. */
  private async bindStream(stream: MediaStream): Promise<void> {
    this.stream = stream;
    this.trackLost = false;
    this.lastVideoTime = -1;
    this.lastNewFrameAt = performance.now();
    const track = stream.getVideoTracks()[0];
    track.addEventListener('ended', () => { if (this.stream === stream) this.onTrackEnded(); });
    track.addEventListener('mute', () => { if (this.stream === stream) this.trackLost = true; });
    track.addEventListener('unmute', () => { if (this.stream === stream) this.trackLost = false; });

    const video = this.video ?? document.createElement('video');
    video.playsInline = true;
    video.muted = true;
    video.autoplay = true;
    this.video = video;
    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      /* autoplay of a muted inline video is allowed; ignore odd browsers */
    }
    await waitForVideo(video);
  }

  private onTrackEnded(): void {
    this.trackLost = true;
    if (this.running) void this.recover();
  }

  private trackAlive(): boolean {
    return this.stream?.getVideoTracks()[0]?.readyState === 'live';
  }

  /** Holt die Kamera nach einem Abbruch neu, mit Pausen. Bis dahin meldet das Spiel „kein Signal“. */
  private recover(): Promise<void> {
    if (!this.recovering) this.recovering = this.reacquire().finally(() => { this.recovering = null; });
    return this.recovering;
  }

  private async reacquire(): Promise<void> {
    for (let attempt = 1; attempt <= RECOVER_TRIES && this.running; attempt++) {
      if (attempt > 1) await sleep(RECOVER_PAUSE_MS * (attempt - 1));
      if (!this.running) return;
      try {
        const stream = await this.openCamera();
        if (!this.running) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        this.stream?.getTracks().forEach((t) => t.stop());
        await this.bindStream(stream);
        if (this.signals.status !== 'running') this.setStatus('running');
        console.info(`[camera] Kamera nach Abbruch wieder da (Versuch ${attempt})`);
        return;
      } catch (err) {
        console.warn(`[camera] Neustart ${attempt} fehlgeschlagen`, err);
        if ((err as DOMException)?.name === 'NotAllowedError') break;
      }
    }
    if (this.running && !this.trackAlive()) this.setStatus('unavailable');
  }

  stop(): void {
    this.session++;
    this.running = false;
    this.canvases.clear();
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.releaseStream();
    this.face?.close();
    this.hands?.close();
    this.face = null;
    this.hands = null;
    this.handsLoading = null;
    this.setStatus('stopped');
  }

  private detail: FaceDetail | null = null;
  getFaceDetail(): FaceDetail | null {
    return this.detail;
  }

  getVideo(): HTMLVideoElement | null {
    return this.video;
  }

  captureStill(maxWidth = 320): HTMLCanvasElement | null {
    const v = this.video;
    if (!v || !v.videoWidth) return null;
    const scale = Math.min(1, maxWidth / v.videoWidth);
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    const ctx = c.getContext('2d')!;
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1); // mirrored, like a selfie
    ctx.drawImage(v, 0, 0, c.width, c.height);
    return c;
  }

  protected override onFeaturesChanged(): void {
    if (this.features.hands && this.running) void this.ensureHands();
  }

  // ------------------------------------------------------------------

  /**
   * Eigene Zeichenfläche für MediaPipe, um einen Grafik-Aussetzer zu bemerken. Danach wirft die Erkennung
   * keinen Fehler, sondern findet still nie wieder ein Gesicht; das Spiel hielt den Spieler für verschwunden.
   */
  private visionCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.addEventListener('webglcontextlost', () => { if (this.canvases.has(c)) this.onGpuLost(); });
    this.canvases.add(c);
    return c;
  }
  /** Flächen der aktuellen Erkenner; alte Flächen melden nichts mehr. */
  private canvases = new Set<HTMLCanvasElement>();

  private onGpuLost(): void {
    if (!this.running || this.rebuilding) return;
    this.gpuLosses++;
    void this.rebuildFace(this.gpuLosses > 1, GPU_PAUSE_MS);
  }

  private async createFace(forceCpu = false): Promise<FaceLandmarker> {
    const make = async (delegate: 'GPU' | 'CPU') => {
      const f = await FaceLandmarker.createFromOptions(this.fileset!, {
        canvas: this.visionCanvas(),
        baseOptions: { modelAssetPath: this.opts.assetBase + 'face_landmarker.task', delegate },
        runningMode: 'VIDEO',
        numFaces: 3,
        // In dark rooms (the usual place for this game) 0.5 loses the face twice as often as 0.3, see docs/camera.md.
        minFaceDetectionConfidence: MIN_FACE,
        minFacePresenceConfidence: MIN_FACE,
        minTrackingConfidence: MIN_FACE,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
      // Probelauf: Manche Browser melden den Erkenner als fertig und stürzen erst beim ersten Bild ab. Nebenbei
      // werden die Shader schon hier übersetzt und nicht als Ruckler im Spiel.
      const probe = Object.assign(document.createElement('canvas'), { width: 64, height: 48 });
      probe.getContext('2d')?.fillRect(0, 0, 64, 48);
      f.detectForVideo(probe, 1);
      return f;
    };
    if (this.opts.gpu && !forceCpu) {
      try {
        const f = await make('GPU');
        this.onCpu = false;
        return f;
      } catch (err) {
        console.warn('[camera] GPU delegate failed, using CPU', err);
      }
    }
    this.onCpu = true;
    return make('CPU');
  }

  private ensureHands(): Promise<void> {
    if (this.hands) return Promise.resolve();
    if (!this.handsLoading && this.fileset) {
      const make = (delegate: 'GPU' | 'CPU') =>
        GestureRecognizer.createFromOptions(this.fileset!, {
          canvas: this.visionCanvas(),
          baseOptions: { modelAssetPath: this.opts.assetBase + 'gesture_recognizer.task', delegate },
          runningMode: 'VIDEO',
          numHands: 2,
        });
      this.handsLoading = (this.opts.gpu ? make('GPU').catch(() => make('CPU')) : make('CPU'))
        .then((h) => {
          if (this.running || this.signals.status === 'loading') this.hands = h;
          else h.close();
        })
        .catch((err) => {
          console.error('[camera] gesture recognizer failed to load', err);
          this.handsLoading = null;
        });
    }
    return this.handsLoading ?? Promise.resolve();
  }

  private releaseStream(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
    this.video = null;
  }

  private loop = (): void => {
    if (!this.running) return;
    const started = performance.now();
    try {
      this.analyse(started);
    } catch (err) {
      if (!this.loggedError) {
        console.error('[camera] frame analysis failed', err);
        this.loggedError = true;
      }
    }
    const budget = 1000 / (this.onCpu ? Math.min(CPU_FPS, this.opts.fps) : this.opts.fps);
    const spent = performance.now() - started;
    this.timer = setTimeout(this.loop, Math.max(0, budget - spent));
  };

  private analyse(now: number): void {
    const v = this.video;
    if (!v) return;
    const dead = !this.trackAlive();
    if (dead && !this.recovering && now >= this.nextRecoverAt) {
      this.nextRecoverAt = now + 4000;
      void this.recover();
    }
    const ended = this.trackLost || dead;
    if (ended || v.readyState < 2 || !v.videoWidth) {
      this.ingest({ t: now, stats: null, faceCount: -1, face: null, hands: null, trackLost: ended });
      return;
    }
    // Only analyse new video frames; repeated frames would look "frozen".
    if (v.currentTime === this.lastVideoTime) {
      // No new frame from the camera for a while: report a still picture so
      // the processor can flag it as frozen.
      if (now - this.lastNewFrameAt > 500 && this.lastStats) {
        this.ingest({ t: now, stats: { ...this.lastStats, diff: 0 }, faceCount: -1, face: null, hands: null });
      }
      return;
    }
    this.lastVideoTime = v.currentTime;
    this.lastNewFrameAt = now;
    this.frameNo++;

    const stats = this.readStats(v);
    this.lastStats = stats;
    // MediaPipe needs strictly increasing timestamps.
    const ts = Math.max(this.lastTs + 1, Math.round(now));
    this.lastTs = ts;

    let faceCount = -1;
    let face: FaceRaw | null = null;
    if (this.face && this.features.face) {
      const r = this.detectFace(v, ts);
      faceCount = r ? r.faceLandmarks.length : -1;
      if (r && faceCount > 0) {
        const aspect = v.videoWidth / v.videoHeight;
        // The largest face is the player; the others only count if they really are somewhere else.
        const boxes = r.faceLandmarks.map(faceBox);
        const best = boxes.reduce((m, x, i) => (x.w > boxes[m].w ? i : m), 0);
        faceCount = countFaces(boxes, best);
        face = reduceFace(
          r.faceLandmarks[best],
          r.faceBlendshapes?.[best]?.categories,
          r.facialTransformationMatrixes?.[best]?.data,
          aspect,
        );
        this.detail = reduceFaceDetail(r.faceLandmarks[best], r.faceBlendshapes?.[best]?.categories);
      } else {
        this.detail = null;
      }
    }

    let hands: HandRaw[] | null = null;
    if (this.hands && this.features.hands && this.frameNo % this.opts.handEvery === 0) {
      try {
        const r = this.hands.recognizeForVideo(v, ts);
        hands = r.landmarks.map((lm, i) => reduceHand(lm, r.gestures?.[i]?.[0]));
      } catch {
        hands = null;
      }
    }

    this.ingest({ t: now, stats, faceCount, face, hands });
  }

  /** Gesichtserkennung. Ein Fehler (z. B. verlorener GPU-Kontext) lässt nur diesen Frame aus. */
  private detectFace(v: HTMLVideoElement, ts: number): FaceLandmarkerResult | null {
    try {
      const r = this.face!.detectForVideo(v, ts);
      this.faceFailures = 0;
      this.rebuilds = 0;
      return r;
    } catch (err) {
      this.faceFailures++;
      if (this.faceFailures === 1) console.warn('[camera] Gesichtserkennung hat einen Frame ausgelassen', err);
      if (this.faceFailures >= 5) {
        this.faceFailures = 0;
        void this.rebuildFace(true);
      }
      return null;
    }
  }

  /** Erkenner nach wiederholtem Fehler oder Grafik-Aussetzer neu bauen, bei `cpu` ohne Grafikkarte. */
  private async rebuildFace(cpu: boolean, pauseMs = 0): Promise<void> {
    if (this.rebuilding) return;
    if (++this.rebuilds > REBUILD_TRIES) { this.giveUp(); return; }
    this.rebuilding = true;
    console.warn(`[camera] Gesichtserkennung wird neu aufgebaut${cpu ? ' (CPU)' : ''}`);
    this.canvases.clear();
    const old = [this.face, this.hands];
    this.face = null;
    this.hands = null;
    this.handsLoading = null;
    for (const o of old) { try { o?.close(); } catch { /* schon kaputt */ } }
    try {
      if (pauseMs) await sleep(pauseMs);
      if (!this.running) return;
      if (cpu) this.opts.gpu = false;
      const face = await this.createFace(cpu);
      if (!this.running) { face.close(); return; }
      this.face = face;
      if (this.features.hands) void this.ensureHands();
    } catch (err) {
      console.error('[camera] Gesichtserkennung konnte nicht neu aufgebaut werden', err);
      this.giveUp();
    } finally {
      this.rebuilding = false;
    }
  }

  /** Erkennung läuft in diesem Browser nicht. Endloses Neubauen ließe nur das Spiel ruckeln; die Tasten übernehmen. */
  private giveUp(): void {
    console.warn('[camera] Gesichtserkennung aufgegeben, Kamera aus');
    this.stop();
    this.setStatus('unavailable');
  }

  private readStats(v: HTMLVideoElement): FrameStats | null {
    if (!this.statsCtx) {
      const c =
        typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(STATS_W, STATS_H) : Object.assign(document.createElement('canvas'), { width: STATS_W, height: STATS_H });
      this.statsCanvas = c;
      this.statsCtx = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    }
    const ctx = this.statsCtx;
    if (!ctx) return null;
    ctx.drawImage(v, 0, 0, STATS_W, STATS_H);
    const img = ctx.getImageData(0, 0, STATS_W, STATS_H);
    const st = computeFrameStats(img.data, this.prevLuma, this.hasPrev);
    this.hasPrev = true;
    return st;
  }
}

function waitForVideo(v: HTMLVideoElement): Promise<void> {
  if (v.readyState >= 2 && v.videoWidth) return Promise.resolve();
  return new Promise((res) => {
    const done = () => {
      v.removeEventListener('loadeddata', done);
      res();
    };
    v.addEventListener('loadeddata', done);
    setTimeout(done, 3000);
  });
}
