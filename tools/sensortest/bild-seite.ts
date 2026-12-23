/** Seite zum Prüfstand Kamera (bild.mjs): malt Webcam-Bilder unter schlechten Bedingungen und schickt sie durch die echte Erkennung. */
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { MIN_FACE } from '../../src/sensor/camera/webcamSensor';
import { CameraSignalProcessor } from '../../src/sensor/camera/processor';
import { countFaces, faceBox, reduceFace, type FaceRaw } from '../../src/sensor/camera/analysis/face';
import { computeFrameStats } from '../../src/sensor/camera/analysis/frameStats';

/** Eine Webcam in einem Zimmer. Alles, was fehlt, ist normal. */
export interface Look {
  /** Helligkeit des Bildes (1 = Fotostudio). */
  light?: number;
  /** Bildrauschen in Stufen von 255, dazu Farbflecken. */
  noise?: number;
  blur?: number;
  /** Auflösung der Kamera in der Breite. */
  width?: number;
  fps?: number;
  /** Größe des Kopfes im Bild (1 = nah davor). */
  zoom?: number;
  /** Verschiebung des Kopfes (Anteil des Bildes). */
  dx?: number; dy?: number;
  roll?: number;
  /** Helles Fenster im Rücken: Der Hintergrund strahlt, die Kamera regelt das Gesicht dunkel. */
  backlight?: number;
  /** Farbstich des Bildschirms (0..1). */
  screen?: number;
  /** Spiegelung des Bildschirms auf den Brillengläsern (0..1). */
  glare?: number;
  /** Gezeichnete dicke Brille für Leute ohne. */
  glasses?: boolean;
  /** Nur eine Gesichtshälfte im Licht. */
  side?: number;
  /** Doppelbild durch lange Belichtung (Punkte). */
  smear?: number;
  /** Haltung schwankt (Punkte). */
  sway?: number;
  /** Bild aus: 'hand' = Hand davor, 'schwarz' = Klappe zu, 'weg' = leerer Stuhl. */
  scene?: 'hand' | 'schwarz' | 'weg';
}
export interface Step { eyes: 'offen' | 'zu'; s: number; look?: Look }

const W = 640, H = 480;
const canvas = document.getElementById('c') as HTMLCanvasElement;
const g = canvas.getContext('2d', { willReadFrequently: true })!;
const small = document.createElement('canvas'), sg = small.getContext('2d')!;
const stat = Object.assign(document.createElement('canvas'), { width: 64, height: 48 }), tg = stat.getContext('2d', { willReadFrequently: true })!;
const noiseTiles: HTMLCanvasElement[] = [];
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
let img: Record<Step['eyes'], HTMLImageElement>;
let fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
const eyePos = new Map<string, { x: number; y: number }[]>();

const makeFace = () => FaceLandmarker.createFromOptions(fileset, {
  baseOptions: { modelAssetPath: '/mediapipe/face_landmarker.task', delegate: 'CPU' }, runningMode: 'VIDEO', numFaces: 1,
  minFaceDetectionConfidence: MIN_FACE, minFacePresenceConfidence: MIN_FACE, minTrackingConfidence: MIN_FACE,
  outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true,
});

function draw(person: number, eyes: Step['eyes'], k: Look, frame: number): void {
  const src = img[eyes], cw = src.width / 3, ch = src.height / 3, cx = (person % 3) * cw, cy = Math.floor(person / 3) * ch;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.fillStyle = k.backlight ? '#fff' : '#6a6258'; g.fillRect(0, 0, W, H);
  if (k.scene === 'schwarz') { g.fillStyle = '#040404'; g.fillRect(0, 0, W, H); }
  else if (k.scene === 'hand') { g.fillStyle = '#5a2c20'; g.fillRect(0, 0, W, H); }
  else if (k.scene === 'weg') {
    // Leeres Zimmer: Regal, Lampe, Tür, damit das Bild nicht so glatt ist wie eine zugehaltene Linse
    for (const [c, x, y, w, h] of [['#2e2822', 40, 60, 180, 420], ['#b9a68a', 60, 90, 60, 70], ['#8a3b2c', 130, 95, 40, 65], ['#d8d0c0', 420, 80, 150, 400], ['#f4e7c0', 280, 40, 70, 60]] as const) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  } else {
    const z = (k.zoom ?? 1) * (H / ch), sway = k.sway ?? 2;
    const x = W * (0.5 + (k.dx ?? 0)) + Math.sin(frame * 0.13) * sway, y = H * (0.5 + (k.dy ?? 0)) + Math.cos(frame * 0.09) * sway;
    const gray = eyes === 'zu' ? 1.35 : 1;
    const bright = (k.backlight ? 1 - k.backlight : 1) * gray;
    for (let copy = 0; copy < (k.smear ? 2 : 1); copy++) {
      g.setTransform(1, 0, 0, 1, x + copy * (k.smear ?? 0), y); g.rotate((k.roll ?? 0) * Math.PI / 180);
      g.globalAlpha = copy ? 0.5 : 1; g.filter = `brightness(${bright}) saturate(0.6)`;
      g.drawImage(src, cx + 3, cy + 3, cw - 6, ch - 6, -cw * z / 2, -ch * z / 2, cw * z, ch * z);
    }
    g.filter = 'none'; g.globalAlpha = 1;
    const eye = eyePos.get(`${person}${eyes}`);
    if (eye && (k.glare || k.glasses)) for (const e of eye) {
      const ex = (e.x - 0.5) * cw * z, ey = (e.y - 0.5) * ch * z, r = 0.105 * cw * z;
      if (k.glasses) { g.strokeStyle = '#1a1412'; g.lineWidth = r * 0.22; g.beginPath(); g.ellipse(ex, ey + r * 0.12, r, r * 0.8, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-r * 0.25 + (eye[0].x + eye[1].x - 1) * cw * z / 2, ey); g.lineTo(r * 0.25 + (eye[0].x + eye[1].x - 1) * cw * z / 2, ey); g.stroke(); }
      if (k.glare) { g.globalAlpha = k.glare; g.fillStyle = '#cfe4ff'; g.fillRect(ex - r * 0.7, ey - r * 0.5, r * 1.1, r * 0.75); g.globalAlpha = 1; }
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (k.side) { const s = g.createLinearGradient(W * 0.35, 0, W * 0.62, 0); s.addColorStop(0, `rgba(0,0,0,${k.side})`); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(0, 0, W, H); }
  if (k.screen) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = k.screen; g.fillStyle = '#4a7dff'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  const light = k.light ?? 1;
  if (light < 1) { g.fillStyle = `rgba(0,0,0,${1 - light})`; g.fillRect(0, 0, W, H); }
  if (light > 1) { g.globalCompositeOperation = 'color-dodge'; const v = Math.round(255 * (1 - 1 / light)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  const w = k.width ?? W;
  if (w < W || k.blur) {
    small.width = w; small.height = Math.round(w * H / W); sg.drawImage(canvas, 0, 0, small.width, small.height);
    g.filter = k.blur ? `blur(${k.blur}px)` : 'none'; g.drawImage(small, 0, 0, W, H); g.filter = 'none';
  }
  // Rauschen aus vorgefertigten Kacheln, einmal heller und einmal dunkler, je Bild versetzt
  const n = k.noise ?? 3;
  const a = Math.min(1, n / 64);
  for (const op of ['lighter', 'difference'] as const) {
    g.globalCompositeOperation = op; g.globalAlpha = a;
    const tile = noiseTiles[(frame * 3 + (op === 'lighter' ? 0 : 1)) % noiseTiles.length];
    g.drawImage(tile, -((frame * 37) % 64), -((frame * 53) % 48));
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}

/** Halbe Größe für die Erkennung: ohne Grafikkarte viermal schneller, das Modell rechnet ohnehin mit 256 Punkten. */
const halfC = Object.assign(document.createElement('canvas'), { width: 320, height: 240 }), hg = halfC.getContext('2d', { willReadFrequently: true })!;
const half = () => { hg.drawImage(canvas, 0, 0, 320, 240); return halfC; };
let ts = 1;
async function setup(): Promise<void> {
  img = { offen: await load('/tools/sensortest/augen_offen.webp'), zu: await load('/tools/sensortest/augen_zu.webp') };
  for (let i = 0; i < 5; i++) {
    const c = Object.assign(document.createElement('canvas'), { width: W + 64, height: H + 48 }), x = c.getContext('2d')!, d = x.createImageData(c.width, c.height);
    for (let p = 0; p < d.data.length; p += 4) { const v = Math.random() * 64; d.data[p] = v + Math.random() * 32; d.data[p + 1] = v; d.data[p + 2] = v + Math.random() * 40; d.data[p + 3] = 255; }
    x.putImageData(d, 0, 0); noiseTiles.push(c);
  }
  fileset = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
  // Augenmitten am sauberen Bild messen, damit Brille und Spiegelung richtig sitzen
  const f = await makeFace();
  for (const p of [0, 1, 2, 4, 5, 6, 7, 8]) for (const eyes of ['offen', 'zu'] as const) {
    draw(p, eyes, { noise: 0, sway: 0 }, 0);
    const lm = f.detectForVideo(canvas, (ts += 500)).faceLandmarks[0];
    if (!lm) continue;
    const z = H / (img[eyes].height / 3), cw = img[eyes].width / 3, ch = img[eyes].height / 3;
    eyePos.set(`${p}${eyes}`, [[33, 133], [263, 362]].map(([a, b]) => ({ x: ((lm[a].x + lm[b].x) / 2 - 0.5) * W / (cw * z) + 0.5, y: ((lm[a].y + lm[b].y) / 2 - 0.5) * H / (ch * z) + 0.5 })));
  }
  f.close();
}

export interface Tick { t: number; step: number; at: number; face: boolean; raw: boolean; eyes: string; closure: number; health: string; bright: number; contrast: number; diff: number; smiling: boolean; yaw: number; pitch: number; gap: number; blink: number }
/** Spielt eine Szene ab und gibt je Bild die Messwerte und dazu alle Ereignisse zurück. */
async function run(person: number, base: Look, steps: Step[]): Promise<{ ticks: Tick[]; events: { t: number; e: string; step: number }[] }> {
  const face = await makeFace(), ticks: Tick[] = [], events: { t: number; e: string; step: number }[] = [];
  let now = 0, step = 0, frame = 0;
  const proc = new CameraSignalProcessor('webcam', (e) => { events.push({ t: now, e, step }); });
  proc.setStatus('running');
  const prev = new Float32Array(64 * 48);
  for (step = 0; step < steps.length; step++) {
    const from = now, s = steps[step], look = { ...base, ...s.look }, dt = 1000 / (look.fps ?? 10);
    while (now - from < s.s * 1000) {
      now += dt; frame++;
      draw(person, s.eyes, look, frame);
      tg.drawImage(canvas, 0, 0, 64, 48);
      const stats = computeFrameStats(tg.getImageData(0, 0, 64, 48).data, prev, frame > 1);
      const r = face.detectForVideo(half(), (ts += Math.round(dt)));
      let count = r.faceLandmarks.length, f: FaceRaw | null = null;
      if (count) {
        const boxes = r.faceLandmarks.map(faceBox), best = boxes.reduce((m, x, i) => (x.w > boxes[m].w ? i : m), 0);
        count = countFaces(boxes, best);
        f = reduceFace(r.faceLandmarks[best], r.faceBlendshapes?.[best]?.categories, r.facialTransformationMatrixes?.[best]?.data, W / H);
      }
      proc.update({ t: now, stats, faceCount: count, face: f, hands: null });
      const q = proc.signals;
      ticks.push({ t: now, step, at: now - from, face: q.face.present, raw: !!f, eyes: q.eyes.state, closure: q.eyes.closure, health: q.health, bright: stats.brightness, contrast: stats.contrast, diff: stats.diff, smiling: q.expression.smiling, yaw: q.head.yaw, pitch: q.head.pitch, gap: f?.lidGap ?? -1, blink: f ? (f.blinkL + f.blinkR) / 2 : -1 });
    }
  }
  face.close();
  return { ticks, events };
}
Object.assign(window, { __bild: { setup, run, picture: (p: number, eyes: Step['eyes'], k: Look) => { draw(p, eyes, k, 1); return canvas.toDataURL('image/jpeg', 0.8); } } });
