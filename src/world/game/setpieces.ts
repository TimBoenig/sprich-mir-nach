import * as THREE from 'three';
import type { World } from '../World';

/**
 * Stille Vorfälle in den neuen Räumen. Nichts davon hält die Geschichte auf oder macht Lärm:
 * Dinge stehen anders, wenn man wieder hinsieht. Während einer Aufgabe der Story (situation.on) ruht alles.
 */
export interface Setpieces {
  update(dt: number, decay: number, eyesClosed: boolean): void;
  situation(on: boolean): void;
}

type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;

export function createSetpieces(world: World, camera: THREE.Camera): Setpieces {
  const cam = new THREE.Vector3(), dir = new THREE.Vector3(), at = new THREE.Vector3();
  const unseen = new Map<string, number>();
  let busy = 0, time = 0, tick = 0, wagon = false;
  const api = (id: string): Api => (world.prop(id)?.api ?? {}) as unknown as Api;

  /** Sekunden, die der Spieler die Requisite nicht angesehen hat (0, solange sie im Bild ist). */
  const away = (id: string, dt: number, closed: boolean): number => {
    const p = world.prop(id);
    if (!p) return 0;
    p.group.getWorldPosition(at);
    at.y = cam.y;
    const seen = !closed && at.sub(cam).normalize().dot(dir) > 0.45;
    const t = seen ? 0 : (unseen.get(id) ?? 0) + dt;
    unseen.set(id, t);
    return t;
  };
  /** Dreht eine Requisite im Rücken des Spielers zu ihm hin. */
  const face = (id: string, dt: number, closed: boolean, after: number): void => {
    if (away(id, dt, closed) < after) return;
    const p = world.prop(id)!.group;
    p.rotation.y = Math.atan2(cam.x - p.position.x, cam.z - p.position.z);
  };

  return {
    situation(on) { busy = Math.max(0, busy + (on ? 1 : -1)); },
    update(dt, decay, closed) {
      time += dt; tick += dt;
      camera.getWorldPosition(cam); camera.getWorldDirection(dir);
      const room = world.currentRoom;

      // Das Feuerlicht im Heizungskeller folgt dem Atem des Kessels (props/kessel.ts)
      if (world.isRoomVisible('heizungskeller')) {
        const licht = (world.prop('heizung_ofen')?.api.getLight as (() => number) | undefined)?.() ?? 0.6;
        world.room('heizungskeller')?.lamps.find((l) => l.def.always)?.handle.setIntensity?.(licht);
      }
      // Der Schein aus der offenen Form im Rohlingslager (props/lager.ts)
      if (world.isRoomVisible('rohlingslager')) {
        const licht = (world.prop('lager_form_0417')?.api.getLight as (() => number) | undefined)?.() ?? 0;
        world.room('rohlingslager')?.lamps.find((l) => l.def.always)?.handle.setIntensity?.(licht);
      }
      // Das Nachtlicht im Schlafsaal (props/nachtsaal.ts)
      if (world.isRoomVisible('schlafsaal')) {
        const licht = (world.prop('schlaf_saal')?.api.getLight as (() => number) | undefined)?.() ?? 1;
        world.room('schlafsaal')?.lamps.find((l) => l.def.always)?.handle.setIntensity?.(licht * 0.28);
      }
      if (tick < 0.1) return;
      const step = tick; tick = 0;
      if (decay < 0.3 || busy) return;

      if (room === 'maske') {
        // Die Frisierstühle drehen sich um. Immer beide, nie, solange man hinsieht.
        face('maske_stuhl_1', step, closed, 1.6);
        face('maske_stuhl_2', step, closed, 2.4);
      } else if (room === 'geraeuschkammer') {
        // Die Tür, die nirgendwohin führt, steht einen Spalt offen, dann weiter.
        const t = away('geraeusch_tuer', step, closed);
        if (t > 4) api('geraeusch_tuer').swing?.(t > 12 ? 0.8 : 0.25);
      } else if (room === 'sendesaal') {
        // Der Flügel spielt stumm, solange man ihm den Rücken zukehrt oder weit weg ist.
        away('saal_fluegel', step, closed);
        const p = world.prop('saal_fluegel')?.group;
        if (p) api('saal_fluegel').press?.(Math.hypot(p.position.x - cam.x, p.position.z - cam.z) > 3.2);
      } else if (room === 'schlafsaal') {
        // Der Rollwagen ist einen Meter weiter, wenn man vom anderen Ende zurückschaut.
        if (!wagon && away('schlaf_wagen', step, closed) > 6 && Math.hypot((world.prop('schlaf_wagen')?.group.position.z ?? 0) - cam.z) > 4) {
          wagon = true;
          world.changeProp('schlaf_wagen', { x: 4.05, z: 0.46, rot: -14 });
          world.changeProp('schlaf_akte', { x: 4.22, z: 0.44, rot: -22 });
        }
      }
    },
  };
}
