import { DEFAULT_ROOM_H, type MaterialRef, type RoomDef } from '../core/defs';
import { raycastBoxes, type Box } from '../core/collision';

interface P3 { x: number; y: number; z: number }

/** Hauptfarbe der Stil-Vorlagen, die als Wand, Boden oder Decke dienen. Alles andere gilt als Holz. */
const PRESET_COLOR: Record<string, string> = { wall: 'cream', wallAccent: 'petrol', carpet: 'orange', lino: 'cream', tiles: 'white', ceiling: 'white', floor: 'wood' };

export const surfaceColor = (ref: MaterialRef): string => typeof ref === 'string' ? PRESET_COLOR[ref] ?? 'wood' : ref.color;

const REACH = 12;

/**
 * Welchen Fleck trifft die Taschenlampe? Gerechnet gegen die Kollisionsquader sowie Boden und Decke des Raums, nicht gegen die Dreiecke.
 * Für Streulicht ist das genau genug. Der Punkt liegt etwas vor der Fläche, damit sie selbst nicht überstrahlt.
 */
export function torchHit(eye: P3, dir: P3, boxes: readonly Box[], room?: RoomDef): (P3 & { surface: string }) | null {
  // Quader, in denen die Kamera steckt (Stuhl, Bett), liefern 0 und zählen nicht
  let t = raycastBoxes(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, boxes.filter((b) => !contains(b, eye)), REACH) ?? Infinity;
  let surface = surfaceColor(room?.wall ?? 'wall');
  if (room && !room.stairs) {
    const y0 = room.y ?? 0, down = dir.y < -1e-4 ? (y0 - eye.y) / dir.y : Infinity;
    const up = dir.y > 1e-4 && !room.open ? (y0 + (room.h ?? DEFAULT_ROOM_H) - eye.y) / dir.y : Infinity;
    if (down >= 0 && down < t) { t = down; surface = surfaceColor(room.floor ?? 'floor'); }
    if (up >= 0 && up < t) { t = up; surface = surfaceColor(room.ceiling ?? 'ceiling'); }
  }
  if (t > REACH) return null;
  const d = Math.max(0, t - 0.35);
  return { x: eye.x + dir.x * d, y: eye.y + dir.y * d, z: eye.z + dir.z * d, surface };
}

const contains = (b: Box, p: P3): boolean => p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY && p.z >= b.minZ && p.z <= b.maxZ;
