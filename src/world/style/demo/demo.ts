/**
 * Testszene für den Look: Empfang und Flur im Studio Morgenrot.
 * Start: `npx vite` und dann /src/world/style/demo/index.html öffnen.
 * Adress-Parameter: ?decay=0.5 &quality=high &t=12 &eyelid=0.5 &glitch=0.8 &still=1
 * Die Szene zeigt pro Stufe, was im Spiel an dieser Stelle passiert (Figuren, Taschenlicht).
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  SphereGeometry,
  WebGLRenderer,
  type Group,
  type Material,
} from 'three';
import { createRohling, createStyle, createTapeOsd, DECAY_STAGES, type Lamp, type Quality } from '../index';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);

const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('still') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new Scene();
const camera = new PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 60);
camera.position.set(0.5, 1.55, 6.6);
camera.lookAt(-0.05, 1.3, -6);
scene.add(camera);

const style = createStyle({ renderer, scene, camera, quality: (q.get('quality') as Quality) ?? 'medium', decay: num('decay', 0) });
(window as unknown as { __style: unknown }).__style = style;
const M = style.materials;
const osd = createTapeOsd(document.body);
const flashlight = style.lights.createFlashlight(camera);

function box(w: number, h: number, d: number, mat: Material, x: number, y: number, z: number): Mesh {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}
// Wand mit Holzsockel, Längsrichtung 'x' oder 'z'
function wall(len: number, cx: number, cz: number, axis: 'x' | 'z', h = 2.8): void {
  const w = axis === 'x' ? len : 0.12;
  const d = axis === 'x' ? 0.12 : len;
  box(w, h - 0.95, d, M.get('wall'), cx, 0.95 + (h - 0.95) / 2, cz);
  box(w + 0.03, 0.9, d + 0.03, M.get('wainscot'), cx, 0.45, cz);
  box(w + 0.06, 0.06, d + 0.06, M.get('trim'), cx, 0.93, cz);
}
// Raum: x -3..3, z 0..8. Flur: x -1.1..1.1, z -16..0.
box(6, 0.1, 8, M.get('carpet'), 0, -0.05, 4);
box(2.2, 0.1, 16, M.get('lino'), 0, -0.05, -8);
box(6, 0.1, 8, M.get('ceiling'), 0, 2.85, 4);
box(2.2, 0.1, 16, M.get('ceiling'), 0, 2.85, -8);
wall(8, -3.06, 4, 'z');
wall(8, 3.06, 4, 'z');
wall(6, 0, 8.06, 'x');
wall(1.9, -2.05, -0.06, 'x');
wall(1.9, 2.05, -0.06, 'x');
wall(16, -1.16, -8, 'z');
wall(16, 1.16, -8, 'z');
wall(2.2, 0, -16.06, 'x');
box(2.5, 0.5, 0.14, M.get('wall'), 0, 2.55, -0.06);
// Türen im Flur
const door = M.make({ color: 'petrol', roughness: 0.5, grime: 0.8 });
for (const [x, z] of [[-1.09, -3], [1.09, -5.5], [-1.09, -8], [1.09, -11], [-1.09, -13.5]] as const) {
  box(0.06, 2.05, 0.95, door, x, 1.025, z);
  box(0.1, 2.15, 1.07, M.get('trim'), x + Math.sign(x) * 0.02, 1.075, z);
  box(0.03, 0.03, 0.12, M.get('metal'), x - Math.sign(x) * 0.04, 1.0, z + 0.36);
}
box(0.95, 2.05, 0.06, door, 0, 1.025, -15.98);
// Firmenschild als eigenes Bild
const signCanvas = document.createElement('canvas');
signCanvas.width = signCanvas.height = 512;
{
  const g = signCanvas.getContext('2d')!;
  const s = 512;
  g.fillStyle = '#f3e6c4';
  g.fillRect(0, 0, s, s);
  g.fillStyle = '#e2a33a';
  g.beginPath();
  g.arc(s / 2, s * 0.56, s * 0.2, Math.PI, 0);
  g.fill();
  g.strokeStyle = '#d9772b';
  g.lineWidth = s / 60;
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + ((i + 0.5) * Math.PI) / 7;
    g.beginPath();
    g.moveTo(s / 2 + Math.cos(a) * s * 0.24, s * 0.56 + Math.sin(a) * s * 0.24);
    g.lineTo(s / 2 + Math.cos(a) * s * 0.31, s * 0.56 + Math.sin(a) * s * 0.31);
    g.stroke();
  }
  g.fillStyle = '#c2571f';
  g.fillRect(s * 0.12, s * 0.56, s * 0.76, s * 0.02);
  g.fillStyle = '#2c6a70';
  g.font = `900 ${s * 0.1}px sans-serif`;
  g.textAlign = 'center';
  g.fillText('STUDIO MORGENROT', s / 2, s * 0.72);
  g.font = `600 ${s * 0.05}px sans-serif`;
  g.fillText('Bitte lächeln.', s / 2, s * 0.8);
}
const signTex = new CanvasTexture(signCanvas);
signTex.colorSpace = SRGBColorSpace;
const sign = new Mesh(new PlaneGeometry(1.5, 1.5), M.make({ color: 'paper', map: signTex, grime: 0.6 }));
sign.position.set(-2.0, 1.95, 0.02);
scene.add(sign);
// Wimpelkette
const flagColors = ['coral', 'sun', 'petrol', 'cream', 'orange'] as const;
for (let i = 0; i < 13; i++) {
  const t = i / 12;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-0.11, 0, 0, 0.11, 0, 0, 0, -0.26, 0]), 3));
  g.computeVertexNormals();
  const f = new Mesh(g, M.make({ color: flagColors[i % 5], doubleSided: true, grime: 0.3, patternInObjectSpace: true }));
  f.position.set(-2.7 + t * 5.4, 2.62 - Math.sin(t * Math.PI) * 0.42, 2.6);
  f.rotation.z = (t - 0.5) * -0.5;
  f.castShadow = true;
  scene.add(f);
}
// Tresen mit Röhrenmonitor
box(2.2, 1.05, 0.7, M.get('wood'), 1.75, 0.525, 2.3);
box(2.35, 0.06, 0.85, M.get('plastic'), 1.75, 1.08, 2.3);
box(0.5, 0.42, 0.45, M.get('plastic'), 1.3, 1.32, 2.25);
const monitorCanvas = document.createElement('canvas');
monitorCanvas.width = 128;
monitorCanvas.height = 96;
{
  const g = monitorCanvas.getContext('2d')!;
  g.fillStyle = '#2f8f86';
  g.fillRect(0, 0, 128, 96);
  g.fillStyle = '#f3e6c4';
  g.font = 'bold 15px monospace';
  g.fillText('WILLKOMMEN', 14, 40);
  g.fillText('NR. 0417', 30, 62);
}
const monitorTex = new CanvasTexture(monitorCanvas);
monitorTex.colorSpace = SRGBColorSpace;
const crt = new Mesh(new PlaneGeometry(0.38, 0.3), M.makeScreen(monitorTex, { brightness: 1.6 }));
crt.position.set(1.3, 1.33, 2.48);
scene.add(crt);
// Stühle
const seat = M.make({ color: 'orange', roughness: 0.5, grime: 0.6 });
for (let i = 0; i < 3; i++) {
  const x = -2.55;
  const z = 2.2 + i * 0.75;
  box(0.5, 0.08, 0.5, seat, x, 0.45, z);
  box(0.08, 0.5, 0.5, seat, x - 0.24, 0.72, z);
  for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) box(0.04, 0.42, 0.04, M.get('metal'), x + a, 0.21, z + b);
}
// Pflanze und Bilder
box(0.4, 0.45, 0.4, M.make({ color: 'brown', grime: 0.5 }), 2.5, 0.225, 0.6);
for (let i = 0; i < 9; i++) {
  const l = new Mesh(new SphereGeometry(0.2, 12, 8), M.get('plant'));
  const a = i * 2.4;
  l.scale.set(0.5, 1.6, 0.18);
  l.position.set(2.5 + Math.cos(a) * 0.17, 0.75 + (i % 4) * 0.17, 0.6 + Math.sin(a) * 0.17);
  l.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5);
  l.castShadow = true;
  scene.add(l);
}
for (const z of [3.2, 5.0]) {
  box(0.04, 0.6, 0.8, M.get('trim'), 2.98, 1.75, z);
  box(0.045, 0.5, 0.7, M.make({ color: z > 4 ? 'sun' : 'petrol', grime: 0.4 }), 2.975, 1.75, z);
}
// Deckenleuchten: Leuchtfläche plus Lampe
const lamps: Lamp[] = [];
const panels: Mesh[] = [];
[[0, 5.2], [0, 1.8], [0, -3], [0, -8], [0, -13]].forEach(([x, z], i) => {
  const panel = box(0.6, 0.04, 1.2, M.make({ color: 'white', grime: 0, emissive: 'cream', emissiveIntensity: 2.4 }), x, 2.78, z);
  panel.castShadow = false;
  panels.push(panel);
  lamps.push(style.lights.addLamp({ position: [x, 2.7, z], castShadow: i < 2, flicker: i === 3 ? 2 : 1 }));
});
// Aufnahme-Rot am Ende des Flurs und eine letzte kalte Röhre, die nicht sterben will
box(0.4, 0.14, 0.04, M.get('danger'), 0, 2.3, -15.9);
style.lights.addLamp({ position: [0, 2.3, -15.4], kind: 'point', color: 'coral', range: 5, intensity: 0.16, immune: true });
const lastTube = style.lights.addLamp({ position: [0, 2.7, -8], color: 'mint', range: 6, intensity: 0.4, immune: true, castShadow: true });

// Rohlinge
const rohlinge: { g: Group; from: number; to: number }[] = [];
function rohling(from: number, to: number, x: number, z: number, yaw: number, opts: Parameters<typeof createRohling>[1] = {}): void {
  const g = createRohling(M, opts);
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  scene.add(g);
  rohlinge.push({ g, from, to });
}
rohling(0.2, 0.45, 0.2, -14.6, 0, {});                              // steht ganz hinten im hellen Flur
rohling(0.45, 0.7, 0.3, -10.5, 0.05, { headTilt: 0.15 });           // näher, unter der flackernden Röhre
rohling(0.7, 2, 0.3, -7.4, 0.05, { headTilt: 0.22 });               // im Flur, im Kegel des Taschenlichts
rohling(0.7, 2, -2.5, 3.0, 1.2, { headTilt: -0.2 });                // steht bei den Stühlen
rohling(0.95, 2, 1.9, 1.75, -0.3, { smile: true, headTilt: 0.3 });  // hinter dem Tresen

function updateContent(): void {
  const d = style.decay;
  for (const r of rohlinge) r.g.visible = d >= r.from && d < r.to;
  flashlight.setOn(d >= 0.6);
  lastTube.setOn(d >= 0.6);
  lamps.forEach((l, i) => {
    const m = panels[i].material as unknown as { emissiveIntensity: number };
    m.emissiveIntensity = 2.4 * l.level;
  });
}

// Bedienung
const ui = document.getElementById('ui')!;
const slider = document.getElementById('decay') as HTMLInputElement;
const label = document.getElementById('label')!;
slider.value = String(style.decay);
slider.addEventListener('input', () => style.setDecay(Number(slider.value), { instant: true }));
for (const s of DECAY_STAGES) {
  const b = document.createElement('button');
  b.textContent = s.label;
  b.addEventListener('click', () => style.setDecay(s.at, { speed: 0.25 }));
  ui.appendChild(b);
}
addEventListener('keydown', (e) => {
  if (e.key === 'g') style.fx.glitch(0.9, 0.4);
  if (e.key === 'f') style.fx.flash('coral', 0.2);
  if (e.key === 'e') style.fx.setEyelid(1);
});
addEventListener('keyup', (e) => {
  if (e.key === 'e') style.fx.setEyelid(0);
});
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

function applyCss(): void {
  for (const [k, v] of Object.entries(style.cssVars())) document.documentElement.style.setProperty(k, v);
  label.textContent = `${style.stage.label} (${style.decay.toFixed(2)})`;
  if (document.activeElement !== slider) slider.value = String(style.decay);
  osd.update(style);
}

if (q.has('still')) {
  // Ein einzelnes, reproduzierbares Bild für Vergleiche
  ui.style.display = q.has('ui') ? '' : 'none';
  style.time = num('t', 12.3);
  style.fx.setEyelid(num('eyelid', 0));
  if (q.has('glitch')) style.fx.glitch(num('glitch', 0.8), 10);
  for (let i = 0; i < 2; i++) {
    updateContent();
    style.update(0.016);
    updateContent();
    style.render();
  }
  applyCss();
  (window as unknown as { __ready: boolean }).__ready = true;
} else {
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    camera.position.x = 0.5 + Math.sin(now * 0.0002) * 0.4;
    camera.lookAt(-0.05, 1.3, -6);
    updateContent();
    style.update(dt);
    style.render();
    applyCss();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
