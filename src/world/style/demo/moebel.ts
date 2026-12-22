/**
 * Möbelschau: eine Requisite allein in einem leeren Zimmer, frei beleuchtet und ohne das restliche Spiel.
 * Bedient von tools/playtest/schau.mjs über window.__schau(spec, optionen).
 */
import { Box3, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type InstancedMesh, type Mesh, type Object3D } from 'three';
import { createStyle } from '../index';
import { World } from '../../World';
import '../../props';
import type { PropDef, WorldDef } from '../../core/defs';

export interface SchauOptionen { decay?: number; licht?: boolean; torch?: boolean; dreh?: number; hoch?: number; weit?: number; ziel?: number; boden?: string }

const renderer = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
const scene = new Scene(), camera = new PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 60);
scene.add(camera);
const style = createStyle({ renderer, scene, camera, quality: 'high', decay: 0 });
const torch = style.lights.createFlashlight(camera);
const W = 7, D = 6;
let world: World | null = null, boden = '';

function dreiecke(o: Object3D): { dreiecke: number; aufrufe: number } {
  let n = 0, calls = 0;
  o.traverse((c) => {
    const m = c as Mesh & InstancedMesh;
    if (!m.isMesh || (m.material as { name?: string }).name === 'nur-schatten') return;
    calls++; n += ((m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3) * (m.isInstancedMesh ? m.count : 1);
  });
  return { dreiecke: Math.round(n), aufrufe: calls };
}

/** Requisite aufstellen und fotografieren. Ohne eigene Koordinaten steht sie mitten im Zimmer. */
function schau(spec: Partial<PropDef> & { type: string }, o: SchauOptionen = {}): { dreiecke: number; aufrufe: number } {
  if (!world || boden !== (o.boden ?? 'lino')) {
    boden = o.boden ?? 'lino';
    const def: WorldDef = { id: 'schau', rooms: [{ id: 'schau', x: 0, z: 0, w: W, d: D, floor: boden, props: [], lamps: [{ x: 2.2, z: 4 }, { x: 5, z: 4, fixture: 'none' }] } as never], connections: [], spawn: { room: 'schau', x: 1, z: 1 } };
    world?.root.removeFromParent();
    world = new World({ scene, camera, def, style: style as never });
  }
  const w = world, licht = o.licht ?? true;
  const inst = w.spawnProp('schau', { x: W / 2, z: D / 2 - 1, ...spec, id: 'stueck' })!;
  w.setRoomLights('schau', licht);
  style.setDecay(o.decay ?? 0, { instant: true });
  torch.setOn(o.torch ?? !licht);
  for (const u of inst.updaters) u(0.02, 1);
  inst.group.updateWorldMatrix(true, true);
  const box = new Box3().setFromObject(inst.group, true), c = box.getCenter(new Vector3()), size = box.getSize(new Vector3());
  c.y += size.y * (o.ziel ?? 0);
  const l = Math.max(0.3, size.length()), a = ((o.dreh ?? 28) + (spec.rot ?? 0)) * (Math.PI / 180), far = l * (o.weit ?? 1.35);
  camera.position.set(c.x + Math.sin(a) * far, c.y + l * (o.hoch ?? 0.35), c.z + Math.cos(a) * far);
  camera.lookAt(c);
  camera.updateMatrixWorld(true);
  for (let i = 0; i < 14; i++) { style.update(0.2); if (i > 10) style.render(); }
  const zahl = dreiecke(inst.group);
  w.removeProp('stueck');
  return zahl;
}

Object.assign(window, { __schau: schau, __ready: true });
