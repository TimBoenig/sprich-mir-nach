import * as THREE from 'three';
import type { RoomDef, Side } from '../core/defs';
import { DEFAULT_ROOM_H } from '../core/defs';

/** So viel Luft bleibt zwischen Blatt und Wand (Fußleiste und Fensterrahmen stehen 2,5 cm vor). */
export const LAUB_LUFT = 0.04;

/** Weicher Anschlag: bis `frei` unverändert, danach immer dichter an `grenze`, ohne sie zu erreichen. */
export function anschlag(d: number, frei: number, grenze: number): number {
  if (d <= frei) return d;
  const rest = grenze - frei;
  return rest <= 0 ? Math.min(d, grenze) : frei + rest * (1 - Math.exp(-(d - frei) / rest));
}

/** Requisite als Grünzeug anmelden: Topf oder Stamm bis `kern` Meter um die Mitte bleibt in Form. */
export function istGruen(group: THREE.Object3D, kern: number): void { group.userData.gruen = kern; }

/**
 * Hält Zweige und Blätter im Raum: Was über Wand oder Decke hinausragen würde, drängt sich davor zusammen,
 * so wie eine Pflanze, die an der Wand steht. Erst nach bake() aufrufen, denn die Blattformen davor teilen sich alle Pflanzen.
 * platz: so weit (Meter) dürfen die Zweige in eine Richtung reichen, wenn dort ein hohes Möbel steht.
 */
export function imRaumHalten(group: THREE.Group, room: RoomDef, platz: Partial<Record<Side, number>> = {}): void {
  const kern = group.userData.gruen as number | undefined;
  if (kern === undefined) return;
  const c = group.position, L = LAUB_LUFT;
  const side = (s: Side, wand: number) => {
    const g = Math.min(room.walls?.[s]?.hidden ? Infinity : wand, platz[s] ?? Infinity);
    return { frei: Math.min(Math.max(g * 0.5, kern), g), grenze: g };
  };
  const w = side('w', c.x - room.x - L), e = side('e', room.x + room.w - L - c.x), n = side('n', c.z - room.z - L), s = side('s', room.z + room.d - L - c.z);
  const oben = room.open ? Infinity : (room.y ?? 0) + (room.h ?? DEFAULT_ROOM_H) - L - c.y;
  group.updateMatrixWorld(true);
  const zurueck = new THREE.Matrix4().copy(group.matrixWorld).invert(), drehung = new THREE.Matrix4().makeRotationFromQuaternion(group.quaternion);
  const hin = new THREE.Matrix4(), her = new THREE.Matrix4(), v = new THREE.Vector3();
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.userData.baked) return;
    hin.multiplyMatrices(zurueck, mesh.matrixWorld).premultiply(drehung);
    her.copy(hin).invert();
    const p = mesh.geometry.getAttribute('position');
    let neu = false;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(hin);
      const x = v.x < 0 ? -anschlag(-v.x, w.frei, w.grenze) : anschlag(v.x, e.frei, e.grenze);
      const z = v.z < 0 ? -anschlag(-v.z, n.frei, n.grenze) : anschlag(v.z, s.frei, s.grenze);
      const y = oben === Infinity ? v.y : anschlag(v.y, oben * 0.85, oben);
      if (x === v.x && y === v.y && z === v.z) continue;
      v.set(x, y, z).applyMatrix4(her);
      p.setXYZ(i, v.x, v.y, v.z);
      neu = true;
    }
    if (!neu) return;
    p.needsUpdate = true;
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  });
}
