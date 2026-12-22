/**
 * Nah an einen Bildschirm heran (Tims Wunsch 22.12.: kein Vollbild, sondern gerade davor, das Gerät bleibt sichtbar).
 * Die Kamera fährt vor die Bildfläche, der Spieler bleibt stehen, das Spiel läuft weiter: Eine Sendung wechselt also
 * von selbst zur nächsten Szene. Zurück mit E oder einer Lauftaste, und von selbst, sobald die Story den Spieler braucht.
 */
import * as THREE from 'three';
import type { Input } from '@core/input';
import type { CameraView, PlayerController } from '@core/player';
import { tr } from '../../i18n/lang';

const FOV = 40;
/** Anteil der Bildschirmhöhe bzw. -breite, den die Bildfläche füllt. */
const FILL_H = 0.62, FILL_W = 0.8;
const IN = 0.55, OUT = 0.4;
/** So lange steht der Hinweis „Zurück“ im Bild, danach stört nichts mehr. */
const HINT = 3;
const LEAVE = ['interact', 'forward', 'back', 'left', 'right', 'crouch'] as const;

interface Host { player: PlayerController; input: Input }
let host: Host | null = null;
let leave: ((now?: boolean) => void) | null = null;

/** Die Welt gibt Spieler und Steuerung herein (einmal beim Start). */
export function configureScreenView(h: Host): void { host = h; }

export const screenViewOpen = (): boolean => leave !== null;

/** Platz gerade vor der Bildfläche, von dem aus sie den gewünschten Teil des Bildes füllt. */
export function framePose(screen: THREE.Mesh, aspect: number): { position: THREE.Vector3; quaternion: THREE.Quaternion } {
  screen.updateWorldMatrix(true, false);
  const g = screen.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const box = g.boundingBox!, scale = new THREE.Vector3().setFromMatrixScale(screen.matrixWorld);
  const centre = box.getCenter(new THREE.Vector3()).applyMatrix4(screen.matrixWorld);
  const w = (box.max.x - box.min.x) * scale.x, h = (box.max.y - box.min.y) * scale.y;
  const t = 2 * Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
  const d = Math.max(h / FILL_H / t, w / FILL_W / (t * aspect));
  const normal = new THREE.Vector3(0, 0, 1).transformDirection(screen.matrixWorld);
  const position = centre.clone().addScaledVector(normal, d);
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(position, centre, new THREE.Vector3(0, 1, 0)));
  return { position, quaternion };
}

export function openScreenView(screen: THREE.Object3D): void {
  if (!host || leave || host.player.view || host.player.movementLocked) return;
  const { player, input } = host;
  let k = 0, closing = false, open = 0;
  const end = (): void => { if (player.view === view) player.view = null; leave = null; input.releaseLatch?.(); };
  leave = (now = false) => { closing = true; if (now) end(); };
  const view: CameraView = {
    prompt: () => (closing || open > HINT ? null : tr('Zurück')),
    close: () => leave?.(),
    apply(camera, dt) {
      open += dt;
      // Die Story führt den Spieler, oder das Gerät ging aus: zurück in den Raum.
      if (player.movementLocked || !screen.visible) closing = true;
      if (k > 0 && (LEAVE.some((a) => input.wasPressed(a)) || (k >= 1 && Math.hypot(input.padMove.x, input.padMove.y) > 0.5))) closing = true;
      k = Math.min(1, Math.max(0, k + (closing ? -dt / OUT : dt / IN)));
      if (closing && k === 0) { end(); return; }
      const e = k * k * (3 - 2 * k);
      const pose = framePose(screen as THREE.Mesh, camera.aspect);
      camera.position.lerp(pose.position, e);
      camera.quaternion.slerp(pose.quaternion, e);
      camera.fov += (FOV - camera.fov) * e;
      camera.updateProjectionMatrix();
    },
  };
  player.view = view;
}

/** Zurück in den Raum; `now`: ohne Rückfahrt (Neustart, Abschnittswechsel). */
export function closeScreenView(now = false): void { leave?.(now); }
