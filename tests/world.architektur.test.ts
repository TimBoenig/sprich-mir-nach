import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';
import { GANGBOEGEN } from '../src/world/levels/architektur';
import { connectionDims, sharedEdge } from '../src/world/core/defs';

const world = (): World => new World({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), def: L });

describe('Architektur der Räume', () => {
  it('Rundbögen im Sonnengang verdecken weder Türen noch Dinge an der Wand', () => {
    const w = world(), gang = L.rooms.find((r) => r.id === 'sonnengang')!, belegt: [number, number, string][] = [];
    for (const c of L.connections) {
      if (c.a !== gang.id && c.b !== gang.id) continue;
      const e = sharedEdge(gang, L.rooms.find((r) => r.id === (c.a === gang.id ? c.b : c.a))!)!;
      if (e.sideA !== 'w' && e.sideA !== 'e') continue;
      const at = (c.at ?? (e.from + e.to) / 2) - gang.z, halb = connectionDims(c).width / 2 + 0.07;
      belegt.push([at - halb, at + halb, c.id]);
    }
    for (const p of gang.props ?? []) {
      // Nur flache Bilder: Pflanzen, Leitungen und Fahnenschilder dürfen am Bogen vorbeilaufen
      if (!/^(bild|plakat|poster|rahmen|foto|gemaelde)/.test(p.type)) continue;
      const g = w.prop(p.id!)!.group;
      g.updateWorldMatrix(true, true);
      const b = new THREE.Box3().setFromObject(g);
      belegt.push([b.min.z - gang.z, b.max.z - gang.z, p.id!]);
    }
    expect(belegt.length).toBeGreaterThan(8);
    for (const z of GANGBOEGEN) for (const [von, bis, id] of belegt) expect(z + 0.05 > von && z - 0.05 < bis, `Bogen bei ${z} trifft ${id}`).toBe(false);
    w.dispose();
  });

  it('Tiefenarchiv ist zu sehen, aber nicht zu betreten, und bleibt unter der Erde', () => {
    const w = world(), tief = L.rooms.find((r) => r.id === 'tiefenarchiv')!, wege = L.connections.filter((c) => c.a === tief.id || c.b === tief.id);
    expect(wege.map((c) => c.type)).toEqual(['window']);
    expect((tief.y ?? 0) + tief.h!).toBeLessThan(0);
    const archiv = L.rooms.find((r) => r.id === 'archiv')!;
    expect(w.colliders().some((c) => c.tag === 'glass' && c.maxZ > archiv.z - 0.3 && c.minZ < archiv.z + 0.1 && c.minX < wege[0].at! && c.maxX > wege[0].at!)).toBe(true);
    w.dispose();
  });
});
