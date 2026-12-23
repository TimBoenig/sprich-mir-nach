import * as THREE from 'three';
import type { MaterialRef } from '../core/defs';
import { bake, cyl, part, put, rbox } from './shapes';

/**
 * Rasterleuchte unter der Decke: Blechwanne mit schrägen Flanken, zwei Röhren, davor ein Lamellenraster.
 * Der Teil namens `bulb` ist das Leuchtende, er wird mit dem Licht ausgeblendet. Dahinter bleiben die toten Röhren stehen.
 * Ursprung an der Decke.
 */
export function deckenleuchte(mat: (ref: MaterialRef) => THREE.Material): THREE.Group {
  const g = new THREE.Group(), blech = mat({ color: 'clay', roughness: 0.4, grime: 1.1 } as never), raster = mat({ color: 'black', roughness: 0.4, grime: 1.1 } as never), W = 1.26, D = 0.36, H = 0.075;
  put(g, rbox(W, 0.012, D - 0.05, blech, 0), 0, -0.006, 0);
  for (const s of [-1, 1]) { put(g, rbox(W, H, 0.008, blech, 0), 0, -H / 2, s * (D / 2 - 0.014), s * 0.32); put(g, rbox(0.014, H, D - 0.01, blech, 0), s * (W / 2 - 0.007), -H / 2, 0); put(g, rbox(W, 0.008, 0.02, blech, 0), 0, -H, s * (D / 2 - 0.004)); }
  for (const z of [-0.075, 0.075]) { put(g, cyl(0.013, 0.013, W - 0.1, blech, 8), 0, -0.04, z, 0, 0, Math.PI / 2); for (const s of [-1, 1]) put(g, rbox(0.03, 0.045, 0.034, raster, 0), s * (W / 2 - 0.036), -0.034, z); }
  // Raster: Querlamellen und ein Mittelsteg
  for (let i = 1; i < 12; i++) put(g, rbox(0.004, 0.022, D - 0.05, blech, 0), -W / 2 + (i * W) / 12, -H + 0.01, 0);
  put(g, rbox(W - 0.03, 0.022, 0.012, blech, 0), 0, -H + 0.01, 0);
  const an = put(g, part('bulb')), licht = mat('glow');
  put(an, rbox(W - 0.03, 0.004, D - 0.06, licht, 0), 0, -0.0155, 0);
  for (const z of [-0.075, 0.075]) put(an, cyl(0.017, 0.017, W - 0.1, licht, 10), 0, -0.04, z, 0, 0, Math.PI / 2);
  bake(an); bake(g);
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

/** Langes Oval in der Decke, quer zur Tür gedacht: Farbringe wie um eine Sonne, in der Mitte die Leuchtfläche. Für den Sonnengang. */
export function ovalleuchte(mat: (ref: MaterialRef) => THREE.Material): THREE.Group {
  const g = new THREE.Group(), an = put(g, part('bulb')), L = 1.0;
  const oval = (parent: THREE.Object3D, r: number, tief: number, m: THREE.Material): void => {
    const s = new THREE.Shape(); s.absarc(0, L / 2, r, 0, Math.PI, false); s.absarc(0, -L / 2, r, Math.PI, Math.PI * 2, false); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: tief, bevelEnabled: false, curveSegments: 12 }); geo.rotateX(Math.PI / 2);
    const o = put(parent, new THREE.Mesh(geo, m)); o.userData.ownGeometry = o.userData.baked = true;
  };
  oval(g, 0.42, 0.018, mat({ color: 'brown', roughness: 0.5, grime: 1 } as never)); oval(g, 0.34, 0.032, mat({ color: 'orange', roughness: 0.5, grime: 1 } as never)); oval(g, 0.26, 0.046, mat({ color: 'sun', roughness: 0.5, grime: 1 } as never)); oval(g, 0.18, 0.056, mat({ color: 'clay', roughness: 0.4, grime: 0.8 } as never));
  oval(an, 0.165, 0.062, mat('glow'));
  bake(an); bake(g);
  g.traverse((o) => { o.castShadow = false; });
  return g;
}
