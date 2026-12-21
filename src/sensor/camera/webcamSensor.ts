/**
 * Real webcam sensor: getUserMedia + MediaPipe Tasks Vision, all local.
 * No frame, landmark or image ever leaves the browser.
 */
import { FaceLandmarker, FilesetResolver, GestureRecognizer, type WasmFileset } from '@mediapipe/tasks-vision';
import type { CameraStatus } from './types';
import { SensorBase, type SensorOptions } from './sensorBase';
import { computeFrameStats, type FrameStats } from './analysis/frameStats';
import { reduceFace, reduceFaceDetail, type FaceDetail, type FaceRaw } from './analysis/face';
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

const STATS_W = 64;
const STATS_H = 48;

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

  /** Whether this browser can do webcam capture at all. */
  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && (globalThis.isSecureContext ?? true);
  }

  async start(): Promise<CameraStatus> {
    if (this.running) return this.signals.status;
    if (!WebcamSensor.isSupported()) {
      this.setStatus('unavailable');
      return 'unavailable';
    }
    this.setStatus('requesting');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 },
          ...(this.opts.deviceId ? { deviceId: { exact: this.opts.deviceId } } : { facingMode: 'user' }),
        },
      });
    } catch (err) {
      const name = (err as DOMException)?.name;
      const status: CameraStatus = name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable';
      this.setStatus(status);
      return status;
    }

    const track = this.stream.getVideoTracks()[0];
    track.addEventListener('ended', () => (this.trackLost = true));
    track.addEventListener('mute', () => (this.trackLost = true));
    track.addEventListener('unmute', () => (this.trackLost = false));

    const video = document.createElement('video');
    video.playsInline = true;
    video.muted = true;
    video.autoplay = true;
    video.srcObject = this.stream;
    this.video = video;
    try {
      await video.play();
    } catch {
      /* autoplay of a muted inline video is allowed; ignore odd browsers */
    }
    await waitForVideo(video);

    this.setStatus('loading');
    try {
      this.fileset = await FilesetResolver.forVisionTasks(this.opts.assetBase + 'wasm');
      this.face = await this.createFace();
      if (this.features.hands) await this.ensureHands();
    } catch (err) {
      console.error('[camera] MediaPipe init failed', err);
      this.releaseStream();
      this.setStatus('unavailable');
      return 'unavailable';
    }

    this.running = true;
    this.setStatus('running');
    this.loop();
    return 'running';
  }

  stop(): void {
    this.running = false;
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

  private async createFace(): Promise<FaceLandmarker> {
    const make = (delegate: 'GPU' | 'CPU') =>
      FaceLandmarker.createFromOptions(this.fileset!, {
        baseOptions: { modelAssetPath: this.opts.assetBase + 'face_landmarker.task', delegate },
        runningMode: 'VIDEO',
        numFaces: 3,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
    if (this.opts.gpu) {
      try {
        return await make('GPU');
      } catch (err) {
        console.warn('[camera] GPU delegate failed, using CPU', err);
      }
    }
    return make('CPU');
  }

  private ensureHands(): Promise<void> {
    if (this.hands) return Promise.resolve();
    if (!this.handsLoading && this.fileset) {
      const make = (delegate: 'GPU' | 'CPU') =>
        GestureRecognizer.createFromOptions(this.fileset!, {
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
    const budget = 1000 / this.opts.fps;
    const spent = performance.now() - started;
    this.timer = setTimeout(this.loop, Math.max(0, budget - spent));
  };

  private analyse(now: number): void {
    const v = this.video;
    if (!v) return;
    const ended = this.trackLost || this.stream?.getVideoTracks()[0]?.readyState === 'ended';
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
      const r = this.face.detectForVideo(v, ts);
      faceCount = r.faceLandmarks.length;
      if (faceCount > 0) {
        const aspect = v.videoWidth / v.videoHeight;
        // Pick the largest face: that is the player; others are "extra".
        let best = 0;
        let bestW = -1;
        r.faceLandmarks.forEach((lm, i) => {
          let lo = 1, hi = 0;
          for (const p of lm) {
            if (p.x < lo) lo = p.x;
            if (p.x > hi) hi = p.x;
          }
          if (hi - lo > bestW) {
            bestW = hi - lo;
            best = i;
          }
        });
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
      const r = this.hands.recognizeForVideo(v, ts);
      hands = r.landmarks.map((lm, i) => reduceHand(lm, r.gestures?.[i]?.[0]));
    }

    this.ingest({ t: now, stats, faceCount, face, hands });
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
