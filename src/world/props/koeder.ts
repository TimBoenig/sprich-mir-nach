import * as THREE from 'three';
import { ball, cyl, put, rbox } from '../build/shapes';
import { registerProp } from './registry';

/** Morgenroths Diktiergerät (Story, act3.decoy). api.run(true): Spulen drehen, Lampe brennt. */
registerProp('diktiergeraet', (b) => {
  put(b.group, rbox(0.24, 0.07, 0.17, b.m({ color: 'ink' }), 0.012), 0, 0.035, 0);
  put(b.group, rbox(0.2, 0.012, 0.09, b.m({ color: 'cream' }), 0.004), 0, 0.074, -0.025);
  const reels = [-1, 1].map((s) => {
    const r = put(b.group, new THREE.Group(), s * 0.05, 0.084, -0.025);
    put(r, cyl(0.034, 0.034, 0.008, b.m({ color: 'wood' }), 14));
    put(r, rbox(0.05, 0.01, 0.008, b.m({ color: 'paper' }), 0.002), 0, 0.004, 0);
    return r;
  });
  for (let i = 0; i < 3; i++) put(b.group, rbox(0.032, 0.014, 0.024, b.m({ color: i ? 'paper' : 'coral' }), 0.003), -0.06 + i * 0.045, 0.076, 0.055);
  const lamp = b.m({ color: 'coral', emissive: 'coral', emissiveIntensity: 0 } as never) as THREE.MeshStandardMaterial;
  const bulb = put(b.group, ball(0.012, lamp, 8), 0.09, 0.08, 0.055);
  bulb.visible = false;
  let on = false;
  b.api('run', ((v: boolean) => { on = v; bulb.visible = v; }) as never);
  b.onUpdate((dt) => { if (on) for (const r of reels) r.rotation.y -= dt * 3; });
});
