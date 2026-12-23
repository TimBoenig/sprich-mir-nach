/**
 * Testszene für die neuen Figuren. /src/world/style/demo/gestalten.html
 * ?v=gast|verhuellt &wer=herr|dame|margit|kopie|lauscher|morgenroth|pfoertner|kameramann|tapetenmann|blindekuh|kauernde &prozent=<Stand der Kopie> &maske=1 &heil=1 &shot=fern|nah|portrait &decay=0.8 &pose=<Name aus POSES> &sit=1 &frei=1 (Haltung setzen, Kopf nicht) &nach=<Sekunden, die sie schon dasteht>
 */
import { BoxGeometry, Group, Mesh, Vector3, PerspectiveCamera, Scene, WebGLRenderer, type Material, type MeshStandardMaterial } from 'three';
import { createStyle, createTapeOsd, type Quality } from '../index';
import { createGestalt, POSES, type GestaltVariant, type Wer } from '../gestalten';
import { kopieStand, type Zubehoer } from '../zubehoer';
import { ladeFiguren, type Figur } from '../figur';
import { createGestaltMotion, type GestaltFace } from '../gestaltMotion';

const q = new URLSearchParams(location.search);
const shot = q.get('shot') ?? 'nah';
const variant = (q.get('v') ?? 'gast') as GestaltVariant;
const decay = q.has('decay') ? Number(q.get('decay')) : shot === 'hell' ? 0.3 : 0.82;

await ladeFiguren();
const heil = q.has('heil') || (!q.has('leer') && decay < 0.3);
const wer = (q.get('wer') ?? 'herr') as Wer;
kopieStand.prozent = Number(q.get('prozent') ?? 0);
const renderer = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
const scene = new Scene();
const camera = new PerspectiveCamera(shot === 'fern' ? 58 : shot === 'portrait' ? 34 : 50, innerWidth / innerHeight, 0.1, 60);
scene.add(camera);
const style = createStyle({ renderer, scene, camera, quality: (q.get('quality') as Quality) ?? 'high', decay });
const M = style.materials;
const osd = createTapeOsd(document.body);
const torch = style.lights.createFlashlight(camera);

function box(w: number, h: number, d: number, mat: Material, x: number, y: number, z: number): Mesh {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
function wall(len: number, cx: number, cz: number, axis: 'x' | 'z', h = 2.8): void {
  const w = axis === 'x' ? len : 0.12, d = axis === 'x' ? 0.12 : len;
  box(w, h - 0.95, d, M.get('wall'), cx, 0.95 + (h - 0.95) / 2, cz);
  box(w + 0.03, 0.9, d + 0.03, M.get('wainscot'), cx, 0.45, cz);
  box(w + 0.06, 0.06, d + 0.06, M.get('trim'), cx, 0.93, cz);
}
// Flur x -1.1..1.1, z -14..4
box(2.2, 0.1, 18, M.get('lino'), 0, -0.05, -5);
box(2.2, 0.1, 18, M.get('ceiling'), 0, 2.85, -5);
wall(18, -1.16, -5, 'z'); wall(18, 1.16, -5, 'z'); wall(2.2, 0, -14.06, 'x');
const flur = scene.children.slice();
const door = M.make({ color: 'petrol', roughness: 0.5, grime: 0.8 });
for (const [x, z] of [[-1.09, -2.5], [1.09, -5.5], [-1.09, -8.5], [1.09, -11.5]] as const) {
  box(0.06, 2.05, 0.95, door, x, 1.025, z);
  box(0.1, 2.15, 1.07, M.get('trim'), x + Math.sign(x) * 0.02, 1.075, z);
}
box(0.4, 0.14, 0.04, M.get('danger'), 0, 2.3, -13.9);
style.lights.addLamp({ position: [0, 2.3, -13.4], kind: 'point', color: 'coral', range: 5, intensity: 0.16, immune: true });
for (const z of [1, -4, -9]) {
  box(0.6, 0.04, 1.2, M.make({ color: 'white', grime: 0, emissive: 'cream', emissiveIntensity: 2.2, dimWithLamps: true }), 0, 2.78, z);
  style.lights.addLamp({ position: [0, 2.7, z], castShadow: z === -4 });
}

const pose = POSES[q.get('pose') ?? (heil ? 'locker' : 'schief')];
const dist = q.has('d') ? Number(q.get('d')) : shot === 'fern' ? 7.5 : shot === 'portrait' ? 1.9 : 2.5;
const fig = createGestalt(M, { variant, wer, leer: !heil, pose: q.has('sit') ? undefined : pose, sit: q.has('sit') });
if (q.has('sit')) box(0.5, 0.47, 0.5, M.get('wood'), 0.08, 0.235, -dist - 0.12);
const halter = new Group();
halter.add(fig);
halter.position.set(shot === 'fern' ? 0.25 : 0.08, 0, -dist);
halter.rotation.y = 0.12;
scene.add(halter);
// &face=zu|offen|schrei  &hang=1 (unter der Decke)  &yaw=<Grad>
const motion = createGestaltMotion(fig, { seed: 0.4, sit: q.has('sit') });
if (q.has('pose')) { motion.setPose(q.get('pose')); if (!q.has('frei')) motion.setHead(0, 0, 0.1); }
if (q.has('face')) motion.setFace(q.get('face') as GestaltFace);
if (q.has('hang')) motion.setHang(2.78);
if (q.has('gang')) motion.setGang(q.get('gang') as never);
if (q.has('yaw')) halter.rotation.y = (Number(q.get('yaw')) * Math.PI) / 180;
const zub = fig.userData.zubehoer as Zubehoer | undefined;
if (q.has('ganz')) (zub?.api?.setGanz as ((an: boolean) => void) | undefined)?.(true);
camera.position.set(shot === 'fern' ? -0.2 : 0.02, 1.58, 0);
fig.updateWorldMatrix(true, true);
for (let i = 0; i < Number(q.get('nach') ?? 0.48) / 0.04; i++) { motion.update(0.04, 1 + i * 0.04, { camPos: camera.position, camDir: new Vector3(0, 0, -1), eyesClosed: false, liveliness: 1 }); zub?.update?.(0.04, 1 + i * 0.04, !heil, new Vector3(0, 1.58, 0)); }
if (q.has('maske')) (zub?.api?.maske as ((an: boolean) => void) | undefined)?.(true);
if (shot === 'fern') {
  const second = createGestalt(M, { variant, wer: wer === 'herr' ? 'dame' : 'herr', leer: !heil, pose: POSES.greifen, number: 198, seed: 0.8 });
  second.position.set(-0.55, 0, -11.6); second.rotation.y = 0.2; scene.add(second);
}
camera.lookAt(0.05, shot === 'fern' ? 1.3 : q.has('y') ? Number(q.get('y')) : shot === 'portrait' ? 1.62 : 1.42, -dist);
torch.setOn(decay >= 0.6);

const fertig = (): boolean => !!(((fig.userData.figur as Figur).mesh.material as MeshStandardMaterial).map?.image);
style.time = 12.3;
for (let i = 0; i < 40 && !fertig(); i++) await new Promise((r) => setTimeout(r, 50));
for (let i = 0; i < 2; i++) { style.update(0.016); style.render(); }
osd.update(style);
// Für Filme (tools/figur/film.mjs): Zeit von Hand weiterstellen, ein Bild je Aufruf
const sense = { camPos: new Vector3(), camDir: new Vector3(), eyesClosed: false, stimme: 0, liveliness: Math.min(1, Math.max(0, (decay - 0.1) / 0.5)) };
Object.assign(window, {
  // offen(): Seitenwände weg und ein breiter Boden, damit man jemanden von der Seite gehen sieht
  __demo: { zub, fig, halter, motion, camera, style, sense, offen(): void { for (const m of flur) if ((m as Mesh).isMesh) m.visible = false; box(9, 0.1, 9, M.get('lino'), 0, -0.05, -3); box(9, 2.8, 0.1, M.get('wall'), 0, 1.4, -4.6); scene.traverse((o) => { if ((o as Mesh).isMesh && Math.abs(o.position.x) > 1 && Math.abs(o.position.x) < 1.2) o.visible = false; }); } },
  __schritt(dt: number): void {
    style.time += dt;
    camera.updateMatrixWorld(); camera.getWorldPosition(sense.camPos); camera.getWorldDirection(sense.camDir);
    motion.update(dt, style.time, sense);
    zub?.update?.(dt, style.time, motion.leer, sense.camPos);
  },
  __bild(): string { style.update(1 / 24); style.render(); return renderer.domElement.toDataURL('image/jpeg', 0.88); },
  __ready: true,
});
