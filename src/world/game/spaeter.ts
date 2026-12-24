import * as THREE from 'three';
import type { World } from '../World';
import { buildProp } from '../props/registry';
import { ohneMimik } from '../style/vorab';

/** Requisiten mit eigenem Shader, die erst mitten in einem Abschnitt hingestellt werden (src/haus). Neue hier eintragen. */
const SPAETER = ['lichtspalt', 'tapetenaugen'];

/** Je ein Stück davon, nur zum Übersetzen. Steht nie im Haus. */
export function spaeteRequisiten(world: World): THREE.Object3D[] {
  return SPAETER.map((type) => buildProp({ id: `muster_${type}`, type, x: 0, z: 0 }, 'muster', 0, 0, world).group);
}

/**
 * Shader der Schattenrisse und Körperbilder (build/schattenriss.ts). Sie werden in eine eigene Szene ohne Lampen gezeichnet, mit einem
 * Material für alles: Möbel, Figuren aus der Nähe und aus der Ferne.
 */
export function schattenrissShader(world: World, renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
  const muster = new Map<'ding' | 'nah', THREE.Mesh>();
  world.scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh, art = m.isSkinnedMesh ? 'nah' : 'ding';
    if (!m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || muster.has(art)) return;
    if (art === 'nah' ? m.geometry.morphAttributes.position : m.geometry.getAttribute('normal')) muster.set(art, m);
  });
  const formen = [...muster.values()], nah = muster.get('nah');
  if (nah) formen.push(ohneMimik(nah as THREE.SkinnedMesh));
  const gruppe = new THREE.Group(), ziel = new THREE.WebGLRenderTarget(1, 1), vorher = renderer.getRenderTarget();
  for (const m of formen) for (const stoff of [new THREE.MeshBasicMaterial(), new THREE.MeshNormalMaterial()]) {
    const k = (m as THREE.SkinnedMesh).isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, stoff) : new THREE.Mesh(m.geometry, stoff);
    if (k instanceof THREE.SkinnedMesh) k.skeleton = (m as THREE.SkinnedMesh).skeleton;
    gruppe.add(k);
  }
  renderer.setRenderTarget(ziel);
  try { renderer.compile(gruppe, camera, new THREE.Scene()); } finally { renderer.setRenderTarget(vorher); ziel.dispose(); }
}
