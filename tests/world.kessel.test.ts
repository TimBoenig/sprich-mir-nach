import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';

const RAUM = L.rooms.find((r) => r.id === 'heizungskeller')!;
function keller(): { w: World; cam: THREE.PerspectiveCamera; call: (id: string, fn: string, ...a: unknown[]) => unknown; lauf: (s: number) => void } {
  const cam = new THREE.PerspectiveCamera(), w = new World({ scene: new THREE.Scene(), camera: cam, def: L });
  w.teleportTo('heizungskeller', 3, 2, 0);
  return { w, cam, call: (id, fn, ...a) => (w.prop(id)!.api[fn] as (...x: unknown[]) => unknown)(...a), lauf: (s) => { for (let i = 0; i < s * 20; i++) w.update(0.05); } };
}

describe('Heizungskeller', () => {
  it('beim Eintreten steht nichts zwischen Spieler und Kessel', () => {
    const { w } = keller(), s = L.spawns!.heizungskeller, von = { x: RAUM.x + s.x, z: RAUM.z + s.z }, ofen = RAUM.props!.find((p) => p.id === 'heizung_ofen')!;
    for (const dx of [-1.1, 0, 1.1]) for (let i = 0; i < 40; i++) {
      const u = i / 40, x = von.x + (RAUM.x + ofen.x + dx - von.x) * u, z = von.z + (RAUM.z + ofen.z - 0.1 - von.z) * u;
      const im = w.colliders().filter((c) => c.tag === 'prop' && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && c.maxY > (RAUM.y ?? 0) + 1.2);
      expect(im.map((c) => c.id)).toEqual([]);
    }
    w.dispose();
  });

  it('ist der Kessel still, zeigen alle Hörrohre auf den Spieler, im Dröhnen nicht', () => {
    const { w, cam, call, lauf } = keller();
    const treffer = (): number[] => {
      const out: number[] = [], eye = cam.getWorldPosition(new THREE.Vector3());
      w.prop('heizung_hoerrohre')!.group.updateWorldMatrix(true, true);
      w.prop('heizung_hoerrohre')!.group.traverse((o) => { if (o.name === 'trichter') out.push(o.getWorldDirection(new THREE.Vector3()).dot(eye.clone().sub(o.getWorldPosition(new THREE.Vector3())).normalize())); });
      return out;
    };
    call('heizung_hoerrohre', 'setState', 'still'); lauf(5);
    expect(treffer()).toHaveLength(9);
    for (const t of treffer()) expect(t).toBeGreaterThan(0.95);
    call('heizung_hoerrohre', 'setState', 'loud'); lauf(5);
    expect(treffer().filter((t) => t > 0.95).length).toBeLessThan(3);
    w.dispose();
  });

  it('das Feuer ist im Dröhnen deutlich heller als in der Stille', () => {
    const { w, call, lauf } = keller();
    call('heizung_ofen', 'setGlow', 0.25); call('heizung_ofen', 'setState', 'still'); lauf(5);
    const still = call('heizung_ofen', 'getLight') as number;
    call('heizung_ofen', 'setGlow', 0.75); call('heizung_ofen', 'setState', 'loud'); lauf(5);
    expect(call('heizung_ofen', 'getLight') as number).toBeGreaterThan(still * 1.8);
    w.dispose();
  });
});
