import type { PropDef, Side } from '../core/defs';

/** Kurzschreibweisen für die Raumlisten (studioMorgenrot.ts, neueRaeume.ts). */

export type Size = { w: number; d: number };

/** Requisite an eine Wand hängen oder stellen. at = Abstand entlang der Wand, off = Abstand von der Wand. */
export function wall(room: Size, side: Side, at: number, y = 0, off = 0.02): { x: number; z: number; y: number; rot: number } {
  if (side === 'n') return { x: at, z: off, y, rot: 0 };
  if (side === 's') return { x: at, z: room.d - off, y, rot: 180 };
  if (side === 'w') return { x: off, z: at, y, rot: 90 };
  return { x: room.w - off, z: at, y, rot: -90 };
}

export const rohling = (id: string, x: number, z: number, rot: number, params: Record<string, unknown> = {}): PropDef => ({ id, type: 'rohling', x, z, rot, params });
export const vu = (id: string, room: Size, side: Side, at: number, y = 1.5): PropDef => ({ id, type: 'vu', ...wall(room, side, at, y) });
export const aufnahme = (id: string, room: Size, side: Side, at: number, y = 2.45): PropDef => ({ id, type: 'aufnahme', ...wall(room, side, at, y) });
export const speaker = (id: string, room: Size, side: Side, at: number, y = 2.2): PropDef => ({ id, type: 'lautsprecher', ...wall(room, side, at, y, 0.13), params: { size: 0.75 } });
export const lightSwitch = (id: string, room: Size, side: Side, at: number): PropDef => ({ id, type: 'lichtschalter', ...wall(room, side, at, 1.25) });
/** Fahnenschild über einer Tür, quer zur Wand. Leuchtet, wenn der Raum dahinter das Ziel ist (names.ts, GUIDE). */
export const raumschild = (id: string, room: Size, side: Side, at: number, text: string, y = 2.42): PropDef => ({ id, type: 'raumschild', ...wall(room, side, at, y, 0), params: { text } });
