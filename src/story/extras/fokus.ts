/** Kamera ruhig vor eine Stelle fahren, solange eine Szene dort spielt. Der Spieler bleibt stehen. Gibt die Rückfahrt zurück. */
import * as THREE from 'three';
import type { CameraView } from '@core/player';
import type { Script } from '../script';

export function focus(s: Script, eye: THREE.Vector3, target: THREE.Vector3, fov = 45, seconds = 1.2): () => void {
  const { player } = s.ctx;
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, target, new THREE.Vector3(0, 1, 0)));
  let k = 0, back = false;
  const view: CameraView = {
    prompt: () => null,
    close: () => { /* gehört der Szene */ },
    apply(camera, dt) {
      k = Math.min(1, Math.max(0, k + (back ? -dt / 0.6 : dt / seconds)));
      if (back && k === 0) { if (player.view === view) player.view = null; return; }
      const e = k * k * (3 - 2 * k);
      camera.position.lerp(eye, e);
      camera.quaternion.slerp(q, e);
      camera.fov += (fov - camera.fov) * e;
      camera.updateProjectionMatrix();
    },
  };
  player.view = view;
  return () => { back = true; };
}
