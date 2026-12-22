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
