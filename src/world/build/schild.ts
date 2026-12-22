import * as THREE from 'three';
import { rundrahmen, steg } from './profile';
import { bake, cyl, label, put, type LabelOptions } from './shapes';

/**
 * Emailschild: gewölbt wirkende Tafel mit Randlinie, abgeplatzten Stellen an den Schrauben und schmalem Metallrahmen.
 * Alles hängt an der Beschriftung selbst: Wer sie versteckt (z. B. im Finale), versteckt das ganze Schild.
 */
export function schildplatte(parent: THREE.Object3D, text: string, w: number, aspect: number, o: { x: number; y: number; z: number; rahmen: THREE.Material; label?: LabelOptions; schrauben?: boolean }): THREE.Mesh {
  const h = w / aspect, r = Math.min(0.011, h * 0.12), dick = 0.009;
  const t = put(parent, label(text, { ...o.label, width: w, aspect, art: 'emaille' }), o.x, o.y, o.z + dick);
  const rand = new THREE.Group(); rand.name = 'rand';
  rundrahmen(rand, w - 0.006, h - 0.006, r, steg(0.015, dick + 0.004), o.rahmen, 0, 0, -dick, 2);
  if (o.schrauben !== false) for (const a of [-1, 1]) {
    // Schrauben sitzen links und rechts in der Randlinie
    put(rand, cyl(0.0065, 0.0075, 0.004, o.rahmen, 8), a * (w / 2 - 0.022), 0, 0.002, Math.PI / 2);
  }
  rand.userData.flach = true; bake(rand);
  t.add(rand);
  return t;
}
