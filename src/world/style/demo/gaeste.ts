/**
 * Alle Gäste nebeneinander, ohne Videobild und mit neutralem Licht: zum Vergleichen von Form und Oberfläche.
 * /src/world/style/demo/gaeste.html?wer=herr,dame&leer=1&shot=ganz|kopf|hand|seite|hinten&pose=<Name aus POSES>&fern=1
 * &steht=8: dasselbe im Stehen, &hat=becher,heft gibt der Reihe nach etwas in die Hand, &griff=huefte,ruecken hält einen Griff fest, &drehen=2 dreht alle.
 * &sitzt=8: mit Bewegung, jeder auf einem Hocker, nach so vielen Sekunden. `__schritt(dt)` stellt die Zeit weiter (tools/figur/sitzen.mjs).
 */
import { BoxGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer } from 'three';
import { GAESTE, ladeFiguren, type Figur } from '../figur';
import { FIGUR_LOCH, figurShader } from '../figurShader';
import { createMitbringsel } from '../mitbringsel';
import type { Griff } from '../haende';
import type { Mitbringsel } from '../stehen';
import { createGestalt, POSES, type GestaltRig, type Wer } from '../gestalten';
import { createGestaltMotion, type GestaltMotion } from '../gestaltMotion';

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
const abstand = shot === 'ganz' || shot === 'seite' || shot === 'hinten' ? 0.92 : shot === 'hand' ? 0.8 : 0.36, figuren: Group[] = [], motionen: GestaltMotion[] = [], sitzt = q.has('sitzt'), steht = q.has('steht');
namen.forEach((wer, i) => {
  const fig = createGestalt(materials as never, { wer, leer, seed: 0.3, ...(sitzt ? { sit: true } : { pose: POSES[q.get('pose') ?? 'gerade'] }) }), h = new Group();
  h.add(fig); h.position.x = (i - (namen.length - 1) / 2) * abstand;
  h.rotation.y = shot === 'seite' ? Math.PI / 2 : shot === 'hinten' ? Math.PI : shot === 'kopf' ? Number(q.get('yaw') ?? 20) * Math.PI / 180 : 0.25;
  if (sitzt) {
    motionen.push(createGestaltMotion(fig, { seed: ((i * 37 + Number(q.get('saat') ?? 5)) % 100) / 100, sit: true }));
    const hocker = new Mesh(new BoxGeometry(0.44, 0.4, 0.4), new MeshStandardMaterial({ color: 0x54402c })); hocker.position.set(0, 0.2, -0.05); hocker.receiveShadow = true; h.add(hocker);
  }
  if (steht) {
    const hat = q.get('hat')?.split(',')[i] as Mitbringsel | undefined;
    if (hat) (fig.userData.rig as GestaltRig).handL.add(createMitbringsel(hat, (f) => new MeshStandardMaterial({ color: ({ orange: 0xc96f2a, brown: 0x3a2214, cream: 0xead9b0, petrol: 0x2f6f74 } as Record<string, number>)[f] ?? 0xe2b04a })));
    const m = createGestaltMotion(fig, { seed: ((i * 37 + Number(q.get('saat') ?? 5)) % 100) / 100, hat }); m.setPose('locker');
    const griff = q.get('griff')?.split(',')[i] as Griff | undefined, zweit: Partial<Record<Griff, Griff>> = { ruecken: 'ruecken2', bauch: 'bauch2', tasche: 'tasche' };
    if (griff) m.setSpiel(hat ? (griff === 'blaettern' ? { links: 'heft', rechts: griff } : { links: griff }) : griff === 'uhr' ? { links: griff } : { rechts: griff, links: zweit[griff] }, 0.2);
    h.rotation.y += Number(q.get('drehen') ?? 0);
    if (hat === 'heft') m.setInteresse([0, 0.45]);
    motionen.push(m);
  }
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
const sense = { camPos: new Vector3(0, 1.4, 3), camDir: new Vector3(0, 0, -1), eyesClosed: false, liveliness: leer ? 1 : 0 };
let zeit = 0;
const schritt = (dt: number): void => { zeit += dt; motionen.forEach((m) => m.update(dt, zeit, sense)); renderer.render(scene, cam); };
for (const ende = Number(q.get('sitzt') ?? q.get('steht') ?? 0); zeit < ende;) { zeit += 1 / 30; motionen.forEach((m) => m.update(1 / 30, zeit, sense)); }
renderer.render(scene, cam); renderer.render(scene, cam);
/** Höchsttempo je Figur, wenn der Spieler nach 5 s hinter sie tritt: Drehung (Grad/s), Kopf (Grad/s), Hände (m/s), größter Ruck eines tragenden Fußes (cm je Bild), jeweils mit der Sekunde. */
const mess = (sek: number): unknown => motionen.map((m, i) => {
  const rig = figuren[i].userData.rig as GestaltRig, body = figuren[i].userData.body as Group, v = new Vector3(), alt: Record<string, Vector3> = {}, boden: Record<string, number> = {}, max: Record<string, number> = {}, q = body.quaternion.clone(), kopf = body.quaternion.clone(), k2 = kopf.clone();
  const ort = figuren[i].getWorldPosition(new Vector3()), dir = figuren[i].getWorldDirection(new Vector3());
  const wann: Record<string, number> = {};
  let t = 0;
  const merk = (n: string, x: number): void => { if (x > (max[n] ?? -1)) { max[n] = x; wann[n] = t; } };
  for (; t < sek; t += 1 / 60) {
    zeit += 1 / 60;
    const hinten = t > 5 ? -1.4 : 6;
    sense.camPos.copy(ort).addScaledVector(dir, hinten); sense.camPos.y = 1.6; sense.camDir.copy(ort).sub(sense.camPos).setY(0).normalize();
    q.copy(body.quaternion); m.update(1 / 60, zeit, sense); figuren[i].updateWorldMatrix(true, true);
    merk('dreh', body.quaternion.angleTo(q) * 60 * 57.3);
    rig.head.getWorldQuaternion(k2); if (t > 0) merk('kopf', k2.angleTo(kopf) * 60 * 57.3); kopf.copy(k2);
    for (const n of ['handL', 'handR', 'footL', 'footR'] as const) {
      rig[n].getWorldPosition(v);
      if (alt[n]) { const d = v.distanceTo(alt[n]); if (n.startsWith('hand')) merk(n, d * 60); else if (v.y < (boden[n] ??= v.y) + 0.004 && alt[n].y < boden[n] + 0.004) merk(n, d * 100); }
      (alt[n] ??= new Vector3()).copy(v);
    }
  }
  return Object.fromEntries(Object.entries(max).map(([k, x]) => [k, [+x.toFixed(2), +wann[k].toFixed(2)]]));
});
Object.assign(window, { __mess: mess, __ready: true, __g: { scene, renderer, cam }, __schritt: schritt });
