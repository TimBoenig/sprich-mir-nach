/** Manual test page for the camera sensor: `npm run dev`, then open /src/sensor/camera/demo/index.html */
import { MockCameraSensor, WebcamSensor, type CameraEventName, type CameraSensor } from '../index';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const ALL_EVENTS: CameraEventName[] = [
  'status', 'health', 'faceFound', 'faceLost', 'extraFace', 'extraFaceGone', 'eyesClosed', 'eyesOpened', 'blink',
  'smileStart', 'smileEnd', 'grimace', 'lookAway', 'lookBack', 'gesture', 'handRaised', 'handLowered', 'lightChange', 'motionSpike', 'flinch',
];

let cam: CameraSensor | null = null;
const w = window as unknown as { __cam: CameraSensor | null; __events: { t: number; e: string; p: unknown }[] };
w.__events = [];

function log(e: string, p: unknown) {
  w.__events.push({ t: performance.now(), e, p });
  const div = document.createElement('div');
  div.textContent = `${(performance.now() / 1000).toFixed(1)}s ${e} ${JSON.stringify(p)}`;
  const box = $('log');
  box.prepend(div);
  while (box.childElementCount > 200) box.lastElementChild!.remove();
}

async function use(next: CameraSensor) {
  cam?.stop();
  cam = next;
  w.__cam = next;
  for (const e of ALL_EVENTS) next.on(e, (p) => log(e, p));
  await next.start();
  const stage = $('stage');
  stage.querySelector('video')?.remove();
  const v = next.getVideo();
  if (v) stage.prepend(v);
}

const params = new URLSearchParams(location.search);
const assetBase = params.get('assets') ?? '/mediapipe/';
$('startCam').onclick = () => use(new WebcamSensor({ assetBase, gpu: params.get('gpu') !== '0' }));
$('startMock').onclick = () => use(new MockCameraSensor({ devKeys: true }));
$('hands').onclick = () => cam?.setFeatures({ hands: !cam.signals.hand.tracking });
$('still').onclick = () => {
  const c = cam?.captureStill(200);
  const box = $('stillBox');
  box.textContent = c ? '' : 'kein Bild (Tastatur-Ersatz)';
  if (c) box.append(c);
};
$('calib').onclick = () => {
  if (!cam) return;
  const s = cam.calibrate();
  const TEXT: Record<string, string> = {
    neutral: 'Schau entspannt in die Kamera.',
    eyesClosed: 'Schließ die Augen, bis es piept.',
    smile: 'Und jetzt: Bitte lächeln!',
  };
  s.onProgress((st) => {
    $('cal').textContent = st ? `${TEXT[st.id] ?? st.id} ${Math.round(st.progress * 100)} % ${st.problem ? '(' + st.problem + ')' : ''}` : 'Kalibrierung fertig.';
    if (!st) new AudioContext().resume().catch(() => {});
  });
  s.done.then((p) => log('calibration', p)).catch(() => {});
};
if (params.get('auto') === 'webcam') $('startCam').click();
if (params.get('auto') === 'mock') $('startMock').click();

const fmt = (v: unknown): string => (typeof v === 'number' ? v.toFixed(Math.abs(v) >= 10 ? 0 : 2) : String(v));
function cls(v: unknown) {
  return v === true || v === 'closed' || v === 'ok' || v === 'running' ? 'on' : v === false || v === 'none' ? 'off' : ['covered', 'frozen', 'lost', 'dark', 'denied', 'unavailable'].includes(String(v)) ? 'bad' : '';
}

function frame() {
  requestAnimationFrame(frame);
  if (!cam) return;
  const s = cam.signals;
  const rows: string[] = [];
  const add = (k: string, v: unknown) => rows.push(`<tr><td>${k}</td><td class="${cls(v)}">${fmt(v)}</td></tr>`);
  add('source', s.source); add('status', s.status); add('health', s.health); add('fps', s.fps);
  for (const group of ['scene', 'face', 'eyes', 'head', 'gaze', 'expression', 'hand'] as const) {
    for (const [k, v] of Object.entries(s[group])) add(`${group}.${k}`, v);
  }
  $('sig').innerHTML = rows.join('');

  const c = $<HTMLCanvasElement>('overlay');
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, c.width, c.height);
  const d = cam.getFaceDetail();
  if (d) {
    g.lineWidth = 2;
    const box = (r: { x: number; y: number; w: number; h: number }, col: string) => {
      g.strokeStyle = col;
      g.strokeRect(r.x * c.width, r.y * c.height, r.w * c.width, r.h * c.height);
    };
    box(d.regions.face, '#ffcf6b');
    box(d.regions.leftEye, s.eyes.state === 'closed' ? '#ff7a6b' : '#7fe0a8');
    box(d.regions.rightEye, s.eyes.state === 'closed' ? '#ff7a6b' : '#7fe0a8');
    box(d.regions.mouth, s.expression.smiling ? '#ff9ad5' : '#7fb8e0');
  }
  // gaze dot
  g.fillStyle = s.gaze.onScreen ? '#7fe0a8' : '#ff7a6b';
  g.beginPath();
  g.arc(c.width / 2 + s.gaze.x * c.width / 2, c.height / 2 - s.gaze.y * c.height / 2, 7, 0, Math.PI * 2);
  g.fill();
}
frame();
