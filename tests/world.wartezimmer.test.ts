import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';
import { SCHWARM, bildPlatz } from '../src/world/props/aquarium';

function raum(variante: string | null = null) {
  const cam = new THREE.PerspectiveCamera(), w = new World({ scene: new THREE.Scene(), camera: cam, def: L });
  if (variante) w.setRoomVariant('wartezimmer', variante, 'now');
  w.teleportTo('wartezimmer', 1, 3, -90);
  const p = () => w.prop('aquarium')!, call = (fn: string, ...a: unknown[]) => (p().api[fn] as (...x: unknown[]) => unknown)(...a);
  const zu = (o: { x: number; z: number }): void => { cam.position.set(8.2 + o.x, 1.62, o.z); const c = p().group.position; cam.lookAt(c.x, 1.62, c.z); cam.updateMatrixWorld(true); };
  zu({ x: 1, z: 3 });
  const lauf = (s: number, pegel = 0): void => { for (let i = 0; i < s * 20; i++) { call('setLevel', pegel); for (const u of p().updaters) u(0.05, i * 0.05); } };
  return { w, cam, p, call, lauf, zu };
}

describe('Wartezimmer', () => {
  it('die Säule steht in der Achse des Durchgangs, rundherum kommt man vorbei', () => {
    const { w } = raum(), c = w.prop('aquarium')!.group.position;
    expect(Math.abs(c.z - 3.0)).toBeLessThan(0.2);
    const quader = w.colliders().filter((b) => b.maxY > 0.25 && b.minY < 1.7);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      // Irgendwo zwischen Sofa und Möbeln muss der Spieler (Radius 0,28) Platz haben
      const frei = Array.from({ length: 16 }, (_, k) => 1.4 + k * 0.03).some((r) => {
        const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
        return quader.every((b) => Math.hypot(x - Math.max(b.minX, Math.min(x, b.maxX)), z - Math.max(b.minZ, Math.min(z, b.maxZ))) >= 0.28);
      });
      expect(frei, `Winkel ${Math.round((a * 180) / Math.PI)}`).toBe(true);
    }
    w.dispose();
  });

  it('der Schwarm lächelt nur, wenn jemand spricht, und schwimmt danach weiter', () => {
    const { w, call, lauf } = raum();
    lauf(4, 0.05); expect(call('form')).toBeNull();
    lauf(3, 0.6); expect(call('form')).toBe('laecheln');
    lauf(12, 0); expect(call('form')).toBeNull();
    w.dispose();
  });

  it('nach dem Kippen wird daraus ein Auge, auch wenn man nur zu lange hineinsieht', () => {
    const { w, call, lauf } = raum('nachhall');
    lauf(1); expect(call('form')).toBeNull();
    lauf(6); expect(call('form')).toBe('auge');
    expect(call('offen')).toBeGreaterThan(0.9);
    w.dispose();
  });

  it('Herr Schuppe bewegt sich dann nie, solange man hinsieht', () => {
    const { w, p, lauf, zu, cam } = raum('nachhall'), fisch = (): THREE.Vector3 => p().anchors.fisch.position.clone();
    lauf(1); const a = fisch();
    zu({ x: 2.75, z: 5 }); lauf(2); expect(fisch().distanceTo(a)).toBeLessThan(0.02);
    cam.rotateY(Math.PI); cam.updateMatrixWorld(true); lauf(0.5);
    zu({ x: 2.75, z: 5 }); lauf(1); expect(fisch().distanceTo(a)).toBeGreaterThan(0.3);
    w.dispose();
  });

  it('beide Bilder passen ins Glas', () => {
    for (const form of ['laecheln', 'auge'] as const) for (let i = 0; i < SCHWARM; i++) { const q = bildPlatz(i, SCHWARM, form); expect(Math.abs(q.x)).toBeLessThan(0.46); expect(Math.abs(q.y)).toBeLessThan(0.45); }
  });
});
