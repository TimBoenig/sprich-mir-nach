/**
 * Wegweiser für die Zielanzeige (src/guide): Wohin muss der Spieler als Nächstes gehen, um ein
 * benanntes Ziel zu erreichen? Breitensuche über Räume und Durchgänge, liefert die nächste Öffnung
 * (oder das Ziel selbst, wenn es im selben Raum liegt). Abgeschlossene Türen nur, wenn es sonst keinen Weg gibt.
 */
import * as THREE from 'three';
import type { World } from '../World';

declare module '@core/types' {
  interface WorldApi {
    /** Nächster Punkt auf dem Weg vom Spieler zu `name` (Objekt oder Zone), null wenn unbekannt. */
    waypoint?(name: string): { point: THREE.Vector3; final: boolean; room: string | null } | null;
  }
}

export function nextWaypoint(world: World, from: THREE.Vector3, target: THREE.Vector3): { point: THREE.Vector3; final: boolean; room: string | null } {
  const start = world.roomAt(from.x, from.z) ?? world.currentRoom;
  const goal = world.roomAt(target.x, target.z);
  const done = { point: target.clone(), final: true, room: goal };
  if (!start || !goal || start === goal) return done;
  const passages = world.passages();
  for (const allowLocked of [false, true]) {
    const prev = new Map<string, { room: string; via: (typeof passages)[number] } | null>([[start, null]]);
    const queue = [start];
    while (queue.length) {
      const r = queue.shift()!;
      if (r === goal) break;
      for (const p of passages) {
        if (!p.open && !allowLocked) continue;
        const o = p.a === r ? p.b : p.b === r ? p.a : null;
        if (!o || prev.has(o)) continue;
        prev.set(o, { room: r, via: p });
        queue.push(o);
      }
    }
    if (!prev.has(goal)) continue;
    let step = goal;
    let link = prev.get(step)!;
    while (link && link.room !== start) { step = link.room; link = prev.get(step)!; }
    if (!link) return done;
    const y = world.floorHeight(link.via.x, link.via.z) + 1.1;
    return { point: new THREE.Vector3(link.via.x, y, link.via.z), final: false, room: step };
  }
  return done;
}
