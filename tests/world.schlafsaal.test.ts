import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';
import { gewoelbe, SAAL, SCHLAEFER } from '../src/world/props/nachtsaal';

const RAUM = L.rooms.find((r) => r.id === 'schlafsaal')!;
type Schau = { zustand: string; auf: number[]; beule: THREE.Vector3; geist: THREE.Vector4; ich: THREE.Vector4; dreh: number };
function saal(x = 3.6, z = 2, yaw = 180) {
  const cam = new THREE.PerspectiveCamera(), w = new World({ scene: new THREE.Scene(), camera: cam, def: L });
  w.teleportTo('schlafsaal', x, z, yaw);
  const call = (fn: string, ...a: unknown[]): unknown => (w.prop('schlaf_saal')!.api[fn] as (...q: unknown[]) => unknown)(...a);
  return { w, cam, call, schau: () => call('schau') as Schau, lauf: (s: number) => { for (let i = 0; i < s * 20; i++) w.update(0.05); } };
}

describe('Schlafsaal', () => {
  it('von der Tür bis zu Bett 0417 bleibt der Gang neben dem Nachtlicht begehbar', () => {
    const { w } = saal(), boxes = w.colliders().filter((c) => c.tag === 'prop');
    for (const x of [2.55, 3.85]) for (let z = 1.8; z < 7.1; z += 0.1) {
      const X = RAUM.x + x, Z = RAUM.z + z, im = boxes.filter((c) => X > c.minX - 0.3 && X < c.maxX + 0.3 && Z > c.minZ - 0.3 && Z < c.maxZ + 0.3 && c.maxY > RAUM.y! + 0.3 && c.minY < RAUM.y! + 1.6);
      expect(im.length, `${x} ${z.toFixed(1)}`).toBe(0);
    }
    w.dispose();
  });

  it('das Namensschild lässt sich vom Gang aus greifen', () => {
    const { w } = saal(), nest = w.prop('schlaf_bett_0416')!.group;
    nest.updateWorldMatrix(true, true);
    const auge = new THREE.Vector3(RAUM.x + 3.9, RAUM.y! + 1.6, RAUM.z + SAAL.nest.z), ziel = new THREE.Vector3(RAUM.x + 5.2, RAUM.y! + 0.6, RAUM.z + SAAL.nest.z);
    const hit = new THREE.Raycaster(auge, ziel.sub(auge).normalize()).intersectObject(nest, true)[0];
    expect(hit.distance).toBeLessThan(2);
    w.dispose();
  });

  it('das Nachtlicht dreht sich, bis jemand wach wird', () => {
    const { w, call, schau, lauf } = saal();
    const a = schau().dreh; lauf(3); const b = schau().dreh; expect(Math.abs(b - a)).toBeGreaterThan(0.02);
    call('setState', 'wach'); call('auf', 2, true); lauf(3); const c = schau().dreh; lauf(3);
    expect(Math.abs(schau().dreh - c)).toBeLessThan(0.001);
    expect(schau().auf[2]).toBeGreaterThan(0.95); expect(schau().auf[1]).toBe(0);
    w.dispose();
  });

  it('unter der Decke kriecht es nur mit, solange man nicht hinsieht, und füllt am Ende Bett 0417', () => {
    // Blick nach Westen: Die Ostseite liegt im Rücken
    const { w, cam, call, schau, lauf } = saal(3.6, 5, 90);
    const vorher = schau().beule.y; call('beule', true); lauf(5);
    expect(schau().beule.y).toBeGreaterThan(vorher + 1); expect(schau().beule.z).toBeGreaterThan(0.12);
    const b = schau().beule; cam.lookAt(RAUM.x + b.x, RAUM.y! + 0.7, RAUM.z + b.y); cam.updateMatrixWorld(true);
    const ort = b.y; for (let i = 0; i < 80; i++) { cam.lookAt(RAUM.x + b.x, RAUM.y! + 0.7, RAUM.z + b.y); cam.updateMatrixWorld(true); w.prop('schlaf_saal')!.updaters.forEach((f) => f(0.05, i * 0.05)); }
    expect(schau().beule.y).toBeCloseTo(ort, 3); expect(schau().beule.z).toBeLessThan(0.05);
    call('insBett'); lauf(5); expect(schau().auf[8]).toBeGreaterThan(0.9);
    w.dispose();
  });

  it('der Schatten ohne Besitzer steht auf, geht zur Hoftür und ist dann fort', () => {
    const { w, call, schau, lauf } = saal(5, 7.5, 90);
    call('geist', 'sitzt'); lauf(1); expect(schau().geist.w).toBeGreaterThan(0.9);
    call('geist', 'geht'); lauf(4); expect(schau().geist.x).toBeLessThan(SAAL.bett.x - 1);
    lauf(3); expect(schau().geist.w).toBe(0);
    w.dispose();
  });

  it('Schlafende liegen auf den Liegeflächen, das Gewölbe bleibt unter der Decke', () => {
    for (const s of SCHLAEFER) { const f = s.seite === 'w' ? SAAL.west : SAAL.ost; expect(s.z).toBeGreaterThan(f.von + 0.4); expect(s.z).toBeLessThan(f.bis - 0.4); }
    expect(gewoelbe(SAAL.w / 2)).toBeLessThan(RAUM.h!);
  });
});
