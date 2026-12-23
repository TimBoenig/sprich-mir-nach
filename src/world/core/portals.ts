import * as THREE from 'three';

/** Rechteck auf dem Bildschirm in Einheiten von −1 bis 1: links, unten, rechts, oben. */
export type ScreenRect = readonly [number, number, number, number];
export const FULL_SCREEN: ScreenRect = [-1, -1, 1, 1];

const p = new THREE.Vector4();

/**
 * Ausschnitt des Bildschirms, durch den man eine Öffnung (Quader in der Welt) sieht, beschnitten auf `clip`.
 * null: nicht zu sehen. Ragt die Öffnung hinter die Kamera, gilt vorsichtshalber der ganze Ausschnitt.
 */
export function throughOpening(box: THREE.Box3, projView: THREE.Matrix4, clip: ScreenRect): ScreenRect | null {
  let l = Infinity, b = Infinity, r = -Infinity, t = -Infinity, behind = 0;
  for (let i = 0; i < 8; i++) {
    p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z, 1).applyMatrix4(projView);
    if (p.w < 0.05) { behind++; continue; }
    const x = p.x / p.w, y = p.y / p.w;
    l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); t = Math.max(t, y);
  }
  if (behind === 8) return null;
  if (behind) return clip;
  l = Math.max(l, clip[0]); b = Math.max(b, clip[1]); r = Math.min(r, clip[2]); t = Math.min(t, clip[3]);
  return l < r && b < t ? [l, b, r, t] : null;
}

const volles = (r: ScreenRect): boolean => r[0] <= -1 && r[1] <= -1 && r[2] >= 1 && r[3] >= 1;

const sphere = new THREE.Sphere();
/** Etwas Luft, damit nichts an der Kante einer Öffnung flackert. */
const RAND_M = 0.05;

/** Die vier Seitenflächen des Sichtkegels durch ein Rechteck auf dem Bildschirm. */
function kegel(projView: THREE.Matrix4, clip: ScreenRect): THREE.Plane[] {
  const e = projView.elements, row = (i: number): number[] => [e[i], e[i + 4], e[i + 8], e[i + 12]], w = row(3);
  return clip.map((v, i) => {
    const r = row(i % 2), s = i < 2 ? 1 : -1;
    return new THREE.Plane().setComponents(s * (r[0] - v * w[0]), s * (r[1] - v * w[1]), s * (r[2] - v * w[2]), s * (r[3] - v * w[3])).normalize();
  });
}

type Mesh = THREE.Mesh & { boundingSphere?: THREE.Sphere | null; computeBoundingSphere?: () => void };
/** Hüllkugel in der Welt nach `sphere`, wie THREE.Frustum.intersectsObject: Figuren und Instanzen haben eine eigene. */
function huelle(m: Mesh): void {
  if (m.boundingSphere !== undefined) { if (m.boundingSphere === null) m.computeBoundingSphere!(); sphere.copy(m.boundingSphere!); }
  else { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); sphere.copy(m.geometry.boundingSphere!); }
  sphere.applyMatrix4(m.matrixWorld);
}

/**
 * Nimmt Meshes unter `root`, die in keinem der Ausschnitte `clips` liegen, für dieses Bild aus dem Rennen (über `layers` statt
 * `visible`, damit Kinder bleiben). `raus` sammelt sie zum Zurückstellen. `ausnahme`: Mesh mit diesem Mittelpunkt bleibt stehen.
 */
export function cullOutside(root: THREE.Object3D, projView: THREE.Matrix4, clips: readonly ScreenRect[], raus: THREE.Object3D[], ausnahme?: (center: THREE.Vector3) => boolean): void {
  if (clips.some(volles)) return;
  const cones = clips.map((c) => kegel(projView, c));
  root.traverseVisible((o) => {
    const m = o as Mesh;
    if (!m.geometry || !(m.layers.mask & 1)) return;
    if (clips.length) {
      if (!m.frustumCulled) return;
      huelle(m);
      if (cones.some((c) => c.every((q) => q.distanceToPoint(sphere.center) >= -sphere.radius - RAND_M)) || ausnahme?.(sphere.center)) return;
    }
    m.layers.mask = 0;
    raus.push(m);
  });
}
