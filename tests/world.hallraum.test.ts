import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { KAMMER, MUSCHELN, TEMPO } from '../src/world/props/schallkammer';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';
import { KREIS, standort } from '../src/story/extras/echo';

const RAUM = L.rooms.find((r) => r.id === 'hallraum')!, MITTE = { x: RAUM.x + KAMMER.x, z: RAUM.z + KAMMER.z };
function halle(): { w: World; call: (id: string, fn: string, ...a: unknown[]) => unknown; lauf: (s: number) => void } {
  const w = new World({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), def: L });
  w.teleportTo('hallraum', 7, 7, 0);
  return { w, call: (id, fn, ...a) => (w.prop(id)!.api[fn] as (...x: unknown[]) => unknown)(...a), lauf: (s) => { for (let i = 0; i < s * 20; i++) w.update(0.05); } };
}

describe('Hallraum', () => {
  it('Szene und Raum rechnen mit derselben Mitte', () => {
    expect(KREIS.x).toBeCloseTo(MITTE.x); expect(KREIS.z).toBeCloseTo(MITTE.z);
  });

  it('in den drei Muscheln hängen gleich viele Münder, genau einer spricht länger nach', () => {
    const { w } = halle(); let n = 0, lang = 0;
    w.prop('hall_kammer')!.group.traverse((o) => {
      if (o.name !== 'muender') return;
      const m = o as THREE.InstancedMesh, gast = m.geometry.getAttribute('aGast'); n += m.count;
      for (let i = 0; i < m.count; i++) if (gast.getY(i) > 1.5) lang++;
    });
    expect(n).toBeGreaterThan(300); expect(n % 3).toBe(0); expect(lang).toBe(1);
    w.dispose();
  });

  it('die Gestalt steht nie in der Maschine oder in der Wand', () => {
    const { w } = halle(), boxen = w.colliders().filter((c) => c.owner === 'hall_kammer' || c.owner === 'hall_anlage');
    for (let x = RAUM.x; x <= RAUM.x + RAUM.w; x += 0.5) for (let z = RAUM.z; z <= RAUM.z + RAUM.d; z += 0.5) {
      const p = standort(x, z);
      expect(boxen.some((c) => p.x > c.minX && p.x < c.maxX && p.z > c.minZ && p.z < c.maxZ)).toBe(false);
    }
    w.dispose();
  });

  it('eine offene Muschel wirft die Stimme zurück, eine verhängte nicht', () => {
    const { w, call, lauf } = halle(), weg = (KAMMER.r + 0.5) / TEMPO;
    call('hall_kammer', 'welle', MITTE.x, MITTE.z, 1, 0); lauf(weg);
    expect(call('hall_kammer', 'wellen')).toBe(1 + MUSCHELN.length);
    call('hall_kammer', 'still');
    for (const n of [1, 2, 3]) call('hall_kammer', 'zu', n, true);
    call('hall_kammer', 'welle', MITTE.x, MITTE.z, 1, 0); lauf(weg);
    expect(call('hall_kammer', 'wellen')).toBe(1);
    w.dispose();
  });

  it('der Vorhang zieht sich über seine Muschel und lässt sich wieder öffnen', () => {
    const { w, call, lauf } = halle();
    const griff = (): number => { const g = w.prop('hall_vorhang_1')!.group; g.updateWorldMatrix(true, true); const p = g.getObjectByName('griff')!.getWorldPosition(new THREE.Vector3()); return THREE.MathUtils.radToDeg(Math.atan2(p.x - MITTE.x, p.z - MITTE.z)); };
    const rand = THREE.MathUtils.radToDeg(KAMMER.muschel / KAMMER.r), auf = griff();
    expect(auf).toBeLessThan(-rand);
    call('hall_vorhang_1', 'close', true); lauf(4);
    expect(griff()).toBeGreaterThan(rand);
    call('hall_vorhang_1', 'close', false); lauf(0.2);
    expect(griff()).toBeCloseTo(auf, 0);
    w.dispose();
  });
});
