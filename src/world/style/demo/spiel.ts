/**
 * Bilderbogen zum Schauspiel (style/spiel.ts): dieselbe Figur an mehreren Stellen einer Zeile oder eines Moments, von links nach rechts.
 * griff=herz,stirn zeigt stattdessen einzelne Griffe (haende.ts).
 * /src/world/style/demo/spiel.html?wer=margit&zeile=A4_MAR_04&sek=5.4&bilder=6&yaw=0&nah=1   (wer=morgenroth sitzt; leer=1; davor=<Moment>, der vorher läuft)
 */
import { Color, DirectionalLight, Group, HemisphereLight, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import zeilen from '../../../../docs/story-lines.json';
import { ladeFiguren, type Figur } from '../figur';
import { FIGUR_LOCH, figurShader } from '../figurShader';
import { createGestalt } from '../gestalten';
import { createGestaltMotion } from '../gestaltMotion';
import { createSchauspiel, type Rolle } from '../spiel';
import { createTraenen } from '../traenen';
import type { Griff } from '../haende';
import type { Zubehoer } from '../zubehoer';

const q = new URLSearchParams(location.search), wer = (q.get('wer') ?? 'margit') as Rolle, sitzt = wer === 'morgenroth', leer = q.has('leer');
const zeile = q.get('zeile') ?? 'A4_MAR_04', sek = Number(q.get('sek') ?? 5), griffe = q.get('griff')?.split(',') as Griff[] | undefined, anzahl = griffe?.length ?? Number(q.get('bilder') ?? 6), davor = q.get('davor'), nah = q.has('nah');
const text = (zeilen.lines as { id: string; text: string }[]).find((l) => l.id === zeile)?.text;
await ladeFiguren();
const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight); renderer.autoClear = false; renderer.setScissorTest(true); renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new Scene();
scene.background = new Color(0x3d3830);
scene.add(new HemisphereLight(0xfff2dc, 0x584838, 1.3));
const sonne = new DirectionalLight(0xfff0d8, 2.6);
sonne.position.set(-1.6, 2.6, 2.6); sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048); sonne.shadow.normalBias = 0.01;
Object.assign(sonne.shadow.camera, { left: -1, right: 1, top: 2, bottom: -1 });
scene.add(sonne);
const machen = (s: { map?: MeshStandardMaterial['map']; doubleSided?: boolean; figur?: boolean; color?: string; opacity?: number }): MeshStandardMaterial => {
  const m = new MeshStandardMaterial({ map: s.map ?? null, color: s.color === 'brown' ? 0x4a2c18 : s.color === 'white' ? 0xffffff : 0xffffff, roughness: s.opacity ? 0.05 : 0.85, side: s.doubleSided ? 2 : 0, alphaTest: s.figur ? FIGUR_LOCH : 0, transparent: !!s.opacity, opacity: s.opacity ?? 1 });
  if (s.figur) { m.onBeforeCompile = figurShader; m.customProgramCacheKey = () => 'figur'; }
  return m;
};
const fig = createGestalt({ make: machen } as never, { wer, leer, sit: sitzt, seed: 0.3, height: 1.8 }), halt = new Group();
halt.add(fig); scene.add(halt);
const motion = createGestaltMotion(fig, { seed: 0.3, sit: sitzt });
if (sitzt) { motion.setPose('versunken', 0); motion.setFace(zeile.startsWith('EC') ? null : 'zu'); motion.setHead(0, zeile.startsWith('EC') ? -0.8 : zeile === 'fast' || zeile === 'A4_KOP_04' ? -0.6 : 0, 0); } else motion.setPose(leer ? 'gerade' : 'hoeflich', 0);
motion.setZustand(leer ? 'leer' : 'heil');
const zub = fig.userData.zubehoer as Zubehoer | undefined;
const traenen = createTraenen(fig.userData.head as Group, fig.userData.figur as Figur, machen({ color: 'white', opacity: 0.75 }));
const spiel = createSchauspiel(wer, motion, () => traenen.start());
const cam = new PerspectiveCamera(nah ? 24 : 40, (innerWidth / anzahl) / innerHeight, 0.05, 20), yaw = Number(q.get('yaw') ?? 0) * Math.PI / 180, ziel = new Vector3();
const auge = new Vector3(0, 1.62, sitzt ? 1.3 : 1.15), sense = { camPos: auge, camDir: new Vector3(0, 0, -1), eyesClosed: false, liveliness: leer ? 1 : 0 };
let zeit = 0;
const laufen = (s: number, stelle?: (t: number) => number): void => { for (let t = 0; t < s; t += 1 / 60) { zeit += 1 / 60; if (stelle) { const u = stelle(t); spiel.stelle(u); if (text && !sitzt) motion.lippen(text, u, 0.8); } spiel.update(1 / 60); motion.update(1 / 60, zeit, sense); traenen.update(1 / 60); zub?.update?.(1 / 60, zeit, leer, auge); } };
laufen(1);
if (davor) { spiel.moment(davor); laufen(2.6); }
if (griffe) { /* je Bild einer */ } else if (text) spiel.zeile(zeile, text); else spiel.moment(zeile);
let war = 0;
for (let i = 0; i < anzahl; i++) {
  const t = ((i + 0.6) / anzahl) * sek, ab = war;
  if (griffe) { motion.setSpiel({ rechts: griffe[i], links: q.has('beide') ? griffe[i] : null }, 0.5); laufen(3); war = 0; } else laufen(t - war, (x) => Math.min(1, (ab + x) / sek));
  war = t;
  scene.updateMatrixWorld(true);
  (fig.userData.head as Group).getWorldPosition(ziel); ziel.y += nah ? 0.03 : -0.16;
  const weit = nah ? 1.15 : 1.3; cam.position.set(Math.sin(yaw) * weit, ziel.y + 0.06, ziel.z + Math.cos(yaw) * weit); cam.lookAt(ziel);
  const b = innerWidth / anzahl;
  renderer.setViewport(i * b, 0, b, innerHeight); renderer.setScissor(i * b, 0, b, innerHeight); renderer.clear();
  if (i === 0) for (let n = 0; n < 60 && !((fig.userData.figur as Figur).mesh.material as MeshStandardMaterial).map?.image; n++) await new Promise((r) => setTimeout(r, 50));
  renderer.render(scene, cam); renderer.clear(); renderer.render(scene, cam);
}
Object.assign(window, { __ready: true });
