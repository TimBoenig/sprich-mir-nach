import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PlayerController } from '../src/core/player';
import { DEFAULT_SETTINGS } from '../src/core/types';

const box = (x0: number, z0: number, x1: number, z1: number): THREE.Box3 => new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 2.6, z1));
/** Ecke der Sprechkabine: Wand links, Wand hinten, davor ein Hocker. Beide Lücken sind schmaler als der Spieler. */
const NOOK = [box(-1.5, -9, 2.7, -8.9), box(-1.5, -8.9, -1.4, -4.9), box(-1, -8.4, -0.6, -8)];

/** Läuft 3 s in eine Richtung und sagt, wie weit der Spieler kommt. */
function walk(from: [number, number], yaw: number, boxes: THREE.Box3[], fps: number): THREE.Vector3 {
  const p = new PlayerController(new THREE.PerspectiveCamera());
  p.position.set(from[0], 0, from[1]); p.yaw = yaw;
  const input = { isDown: (a: string) => a === 'forward', wasPressed: () => false, enabled: true, locked: true, mouseDX: 0, mouseDY: 0, padMove: { x: 0, y: 0 }, padLook: { x: 0, y: 0 }, consumeMouse: () => ({ x: 0, y: 0 }) };
  for (let i = 0; i < 3 * fps; i++) p.update(1 / fps, input as never, DEFAULT_SETTINGS, boxes, undefined as never);
  return p.position;
}

describe('Enge Stellen', () => {
  it.each([20, 60, 144])('aus der Ecke hinter dem Hocker kommt man heraus (%s Bilder je Sekunde)', (fps) => {
    const far = Array.from({ length: 16 }, (_, k) => walk([-1.1235, -8.644], (k * Math.PI) / 8, NOOK, fps)).filter((q) => Math.hypot(q.x + 1.1235, q.z + 8.644) > 1);
    expect(far.length).toBeGreaterThanOrEqual(3);
  });
  it('Wände halten weiter Abstand', () => {
    expect(walk([0.5, -6], 0, NOOK, 60).z).toBeCloseTo(-8.62, 2);
    const corner = walk([-1, -6], Math.PI / 4, [NOOK[0]!, NOOK[1]!], 60);
    expect(corner.x).toBeCloseTo(-1.12, 2);
  });
});
