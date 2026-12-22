import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';
import { ZONES } from '../src/world/game/names';

const RAUM = L.rooms.find((r) => r.id === 'rohlingslager')!, prop = (id: string) => RAUM.props!.find((p) => p.id === id)!;
const rohlinge = RAUM.props!.filter((p) => p.id?.startsWith('lager_r_'));

describe('Rohlingslager', () => {
  it('beim Eintreten steht nichts zwischen dem Spieler und der leuchtenden Form 0417', () => {
    const w = new World({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), def: L }), s = L.spawns!.blanks, ziel = prop('lager_form_0417');
    w.teleportTo('rohlingslager', s.x, s.z, 180);
    for (const dx of [-0.2, 0, 0.2]) for (let i = 1; i < 60; i++) {
      const u = i / 60, x = RAUM.x + s.x + (ziel.x + dx - s.x) * u, z = RAUM.z + s.z + (RAUM.d - 0.4 - s.z) * u;
      expect(w.colliders().filter((c) => c.tag === 'prop' && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ && c.maxY > 1.2 && c.minY < 1.6).length, `bei ${x}/${z}`).toBe(0);
    }
    w.dispose();
  });
  it('in jeder offenen Form steht jemand, nur die 0417 ist leer', () => {
    for (const f of RAUM.props!.filter((p) => p.type === 'koerperform' && !p.params!.zu)) {
      const drin = rohlinge.filter((r) => Math.hypot(r.x - f.x, r.z - f.z) < 0.6).length;
      expect(drin, f.id).toBe(f.params!.frei ? 0 : 1);
    }
  });
  it('Margit steht von allen am nächsten an der Tür zum Gang', () => {
    const z = ZONES['zone.blanks.exit'], [zx, zz, zw, zd] = z.rect!, d = (r: { x: number; z: number }): number => Math.hypot(r.x - zx - zw / 2, r.z - zz - zd / 2);
    expect([...rohlinge].sort((a, b) => d(a) - d(b))[0].params!.wer).toBe('margit');
  });
  it('Gesichter treten nur aus der Wand, wenn niemand hinsieht', () => {
    const cam = new THREE.PerspectiveCamera(), w = new World({ scene: new THREE.Scene(), camera: cam, def: L }), api = w.prop('lager_gesichter')!.api as unknown as { setOut(v: number): void; getOut(): number };
    const steh = (yaw: number): void => { w.teleportTo('rohlingslager', 4, 3, yaw); for (let i = 0; i < 4; i++) w.update(0.05); };
    steh(90); api.setOut(1); steh(90);
    expect(api.getOut()).toBe(0);
    steh(-90);
    expect(api.getOut()).toBe(56);
    w.dispose();
  });
});
