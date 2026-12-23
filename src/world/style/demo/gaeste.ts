/**
 * Alle Gäste nebeneinander, ohne Videobild und mit neutralem Licht: zum Vergleichen von Form und Oberfläche.
 * /src/world/style/demo/gaeste.html?wer=herr,dame&leer=1&shot=ganz|kopf|hand|seite|hinten&pose=<Name aus POSES>&fern=1
 */
import { Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer } from 'three';
import { GAESTE, ladeFiguren, type Figur } from '../figur';
import { FIGUR_LOCH, figurShader } from '../figurShader';
import { createGestalt, POSES, type Wer } from '../gestalten';

const q = new URLSearchParams(location.search), leer = q.has('leer'), shot = q.get('shot') ?? 'ganz';
const namen = (q.get('wer')?.split(',') ?? [...GAESTE]) as Wer[];
await ladeFiguren();
const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new Scene();
scene.background = new Color(leer ? 0x4a4f48 : 0x8a7a62);
scene.add(new HemisphereLight(0xfff2dc, 0x584838, leer ? 2.6 : 1.5));
const sonne = new DirectionalLight(0xfff0d8, leer ? 4.5 : 2.4);
sonne.position.set(-2, 3.4, 3.2); sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048);
sonne.shadow.normalBias = 0.01;
Object.assign(sonne.shadow.camera, { left: -6, right: 6, top: 3, bottom: -3 });
scene.add(sonne);
const boden = new Mesh(new PlaneGeometry(40, 8).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: 0x6a5c48 }));
boden.receiveShadow = true; scene.add(boden);

const materials = { make: (s: { map?: MeshStandardMaterial['map']; doubleSided?: boolean; figur?: boolean }) => {
  const m = new MeshStandardMaterial({ map: s.map ?? null, roughness: 0.85, side: s.doubleSided ? 2 : 0, alphaTest: s.figur ? FIGUR_LOCH : 0 });
  if (s.figur) { m.onBeforeCompile = figurShader; m.customProgramCacheKey = () => 'figur'; }
  return m;
} };
const abstand = shot === 'ganz' || shot === 'seite' || shot === 'hinten' ? 0.92 : shot === 'hand' ? 0.8 : 0.36, figuren: Group[] = [];
namen.forEach((wer, i) => {
  const fig = createGestalt(materials as never, { wer, leer, seed: 0.3, pose: POSES[q.get('pose') ?? 'gerade'] }), h = new Group();
  h.add(fig); h.position.x = (i - (namen.length - 1) / 2) * abstand;
  h.rotation.y = shot === 'seite' ? Math.PI / 2 : shot === 'hinten' ? Math.PI : shot === 'kopf' ? Number(q.get('yaw') ?? 20) * Math.PI / 180 : 0.25;
  if (q.has('fern')) (fig.userData.figur as Figur).entfernung(9);
  if (shot === 'hand') fig.traverse((o) => { if (/^finger/.test(o.name)) o.rotation.x = -0.35; });
  scene.add(h); figuren.push(fig);
});
scene.updateMatrixWorld(true);
const breite = namen.length * abstand, hoehe = (breite * innerHeight) / innerWidth;
const mitte = shot === 'kopf' ? 1.56 : shot === 'hand' ? 0.86 : 0.92;
const cam = new OrthographicCamera(-breite / 2, breite / 2, hoehe / 2, -hoehe / 2, 0.1, 30);
cam.position.set(0, mitte + 0.25, 8); cam.lookAt(new Vector3(0, mitte, 0));
if (shot === 'kopf') figuren.forEach((f) => { f.parent!.position.y += 1.55 - (f.userData.head as Group).getWorldPosition(new Vector3()).y; });
const da = (): boolean => figuren.every((f) => !!((f.userData.figur as Figur).mesh.material as MeshStandardMaterial).map?.image);
for (let i = 0; i < 80 && !da(); i++) await new Promise((r) => setTimeout(r, 50));
renderer.render(scene, cam); renderer.render(scene, cam);
Object.assign(window, { __ready: true, __g: { scene, renderer, cam } });
