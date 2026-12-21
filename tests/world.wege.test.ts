// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import { resolveCircle, type Box } from '../src/world/core/collision';
import '../src/world/props';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { OBJECTS } from '../src/world/game/names';

/** Rasterrechnung: Wohin kommt der Spieler zu Fuß, wenn alle Türen offen stehen? */
const STEP = 0.1, R = 0.3;
const key = (i: number, j: number): number => (i + 2000) * 10000 + (j + 2000);

function reachable(w: World, x: number, z: number, inside: (x: number, z: number) => boolean = () => true): Set<number> {
  const boxes = w.colliders();
  // Kollision nach Feldern sortiert, sonst dauert die Rechnung zu lange
  const cells = new Map<string, Box[]>();
  for (const b of boxes) for (let cx = Math.floor(b.minX - 1); cx <= b.maxX + 1; cx++) for (let cz = Math.floor(b.minZ - 1); cz <= b.maxZ + 1; cz++) { const k = `${cx}|${cz}`; const l = cells.get(k); if (l) l.push(b); else cells.set(k, [b]); }
  // Türstürze liegen im Untergeschoss tiefer: nur, was auf Körperhöhe über dem Boden steht
  const relevant = (px: number, pz: number): Box[] => { const y = w.floorHeight(px, pz); return (cells.get(`${Math.floor(px)}|${Math.floor(pz)}`) ?? []).filter((b) => b.minY < y + 1.6 && b.maxY > y + 0.3).map((b) => ({ ...b, minY: 0, maxY: 2 })); };
  const free = (px: number, pz: number): boolean => studioMorgenrot.rooms.some((r) => px >= r.x - 0.11 && px <= r.x + r.w + 0.11 && pz >= r.z - 0.11 && pz <= r.z + r.d + 0.11) && !resolveCircle({ x: px, z: pz }, R, relevant(px, pz));
  const seen = new Set<number>(), todo: [number, number][] = [[Math.round(x / STEP), Math.round(z / STEP)]];
  seen.add(key(...todo[0]));
  while (todo.length) {
    const [i, j] = todo.pop()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(i + di, j + dj);
      if (seen.has(k)) continue;
      if (!inside((i + di) * STEP, (j + dj) * STEP) || !free((i + di) * STEP, (j + dj) * STEP)) continue;
      seen.add(k); todo.push([i + di, j + dj]);
    }
  }
  return seen;
}

describe('Wege', () => {
  const w = new World({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), def: studioMorgenrot });
  for (const c of studioMorgenrot.connections) { w.setConnectionEnabled(c.id, true, 'now'); if (c.type === 'door') { w.door(c.id)!.unlock(); w.door(c.id)!.open('script'); } }
  for (let i = 0; i < 120; i++) w.update(1 / 30);
  const start = studioMorgenrot.spawns!.forecourt, room = studioMorgenrot.rooms.find((r) => r.id === start.room)!;
  const seen = reachable(w, room.x + start.x, room.z + start.z);
  const near = (x: number, z: number, d: number): boolean => {
    const n = Math.ceil(d / STEP), ci = Math.round(x / STEP), cj = Math.round(z / STEP);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i, j) * STEP <= d && seen.has(key(ci + i, cj + j))) return true;
    return false;
  };

  it('alle Startpunkte sind vom Vorplatz aus zu Fuß erreichbar', () => {
    const missing = Object.entries(studioMorgenrot.spawns!).filter(([, s]) => { const r = studioMorgenrot.rooms.find((q) => q.id === s.room)!; return !near(r.x + s.x, r.z + s.z, 0.25); }).map(([n]) => n);
    expect(missing).toEqual([]);
  });
  it('auch in der Nacht versperren die Figuren keinen Weg', () => {
    for (const r of studioMorgenrot.rooms) if (r.variants?.nachhall) w.setRoomVariant(r.id, 'nachhall', 'now');
    for (let i = 0; i < 120; i++) w.update(1 / 30);
    const night = reachable(w, room.x + start.x, room.z + start.z);
    const missing = Object.entries(studioMorgenrot.spawns!).filter(([, s]) => {
      const r = studioMorgenrot.rooms.find((q) => q.id === s.room)!, i = Math.round((r.x + s.x) / STEP), j = Math.round((r.z + s.z) / STEP);
      return ![0, 1, -1, 2, -2].some((a) => [0, 1, -1, 2, -2].some((b) => night.has(key(i + a, j + b))));
    }).map(([n]) => n);
    // Der Umweg über den Hof darf keine Lücke verdecken: Jede Tür für sich muss begehbar sein
    const blocked = studioMorgenrot.connections.filter((c) => c.type === 'door').filter((c) => { const p = w.door(c.id)!.object.position; return ![0, 1, -1, 2, -2, 3, -3, 4, -4].some((a) => [0, 1, -1, 2, -2, 3, -3, 4, -4].some((b) => night.has(key(Math.round(p.x / STEP) + a, Math.round(p.z / STEP) + b)))); }).map((c) => c.id);
    for (const r of studioMorgenrot.rooms) if (r.variants?.nachhall) w.setRoomVariant(r.id, null, 'now');
    expect(missing).toEqual([]);
    expect(blocked).toEqual([]);
  });
  it('kein Raum ist in sich durch Möbel geteilt', () => {
    // Sonst fällt eine Sperre nicht auf, wenn man den Raum auch von einer anderen Seite erreicht
    const split: string[] = [];
    for (const r of studioMorgenrot.rooms) {
      const rest = new Set<number>();
      for (let i = Math.ceil(r.x / STEP); i * STEP <= r.x + r.w; i++) for (let j = Math.ceil(r.z / STEP); j * STEP <= r.z + r.d; j++) if (seen.has(key(i, j))) rest.add(key(i, j));
      const sizes: number[] = [];
      for (const first of rest) {
        const todo = [first]; let n = 0; rest.delete(first);
        while (todo.length) { const k = todo.pop()!; n++; for (const d of [1, -1, 10000, -10000]) if (rest.delete(k + d)) todo.push(k + d); }
        sizes.push(n);
      }
      const parts = sizes.filter((n) => n * STEP * STEP > 0.2);
      if (parts.length > 1) split.push(`${r.id}: ${parts.map((n) => (n * STEP * STEP).toFixed(1)).join(' + ')} m²`);
    }
    expect(split).toEqual([]);
  });
  it('an jede benannte Requisite kommt man auf 1,5 m heran', () => {
    const missing = Object.entries(OBJECTS).filter(([, ref]) => {
      const p = ref.startsWith('prop:') ? w.prop(ref.slice(5)) : null;
      return p && !near(p.group.position.x, p.group.position.z, 1.5);
    }).map(([n]) => n);
    expect(missing).toEqual([]);
  });

  // Schärfer als oben: Ein Raum mit zwei Türen darf nicht von beiden Seiten erreichbar, aber in der Mitte zugestellt sein.
  it.each([null, 'nachhall'])('jeder Raum lässt sich von jeder Tür zu jeder anderen durchqueren (%s)', (variant) => {
    for (const r of studioMorgenrot.rooms) if (variant && r.variants?.[variant]) w.setRoomVariant(r.id, variant, 'now');
    for (let i = 0; i < 120; i++) w.update(1 / 30);
    const blocked: string[] = [];
    for (const r of studioMorgenrot.rooms) {
      const doors = w.passages().filter((p) => p.a === r.id || p.b === r.id);
      const inside = (x: number, z: number): boolean => x >= r.x - 0.15 && x <= r.x + r.w + 0.15 && z >= r.z - 0.15 && z <= r.z + r.d + 0.15;
      const at = (p: { x: number; z: number }): { x: number; z: number } => ({ x: Math.min(r.x + r.w, Math.max(r.x, p.x)), z: Math.min(r.z + r.d, Math.max(r.z, p.z)) });
      if (doors.length < 2) continue;
      const from = at(doors[0]), region = reachable(w, from.x, from.z, inside);
      for (const d of doors.slice(1)) {
        const q = at(d), i = Math.round(q.x / STEP), j = Math.round(q.z / STEP);
        if (![0, 1, -1].some((a) => [0, 1, -1].some((b) => region.has(key(i + a, j + b))))) blocked.push(`${r.id}: ${doors[0].id} -> ${d.id}`);
      }
    }
    for (const r of studioMorgenrot.rooms) if (variant && r.variants?.[variant]) w.setRoomVariant(r.id, null, 'now');
    expect(blocked).toEqual([]);
  });
});
