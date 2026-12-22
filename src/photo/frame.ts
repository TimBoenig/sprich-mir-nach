/** Bildausschnitt der Sofortbildkamera. Reine Rechnung ohne Browser (tests/photo.test.ts). */
export interface Vec { x: number; y: number; z: number }

/** Öffnungswinkel des quadratischen Bildes in Grad. */
export const FOV = 52;
/** So viel des halben Bildes zählt als „drauf“. Etwas mehr als der Rahmen: Das Foto rückt ein getroffenes Motiv selbst zurecht. */
const EDGE = 1.1;

/** Wo der Punkt im Bild liegt, in halben Bildbreiten: 0/0 = Mitte, x 1 = rechter Rand, y 1 = oberer Rand. null = hinter der Kamera. */
export function project(eye: Vec, yaw: number, pitch: number, at: Vec): { x: number; y: number } | null {
  const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z;
  // in Kamerakoordinaten: yaw 0 schaut nach -z, positiv dreht nach links
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const x = dx * cy - dz * sy, zf = -dx * sy - dz * cy;
  const depth = zf * cp + dy * sp, y = dy * cp - zf * sp;
  if (depth <= 0.05) return null;
  const k = depth * Math.tan((FOV * Math.PI) / 360);
  return { x: x / k, y: y / k };
}

/** Winkelabstand in Anteilen des halben Bildes: 0 = Bildmitte, 1 = Bildrand, größer = nicht drauf. */
export function offCentre(eye: Vec, yaw: number, pitch: number, at: Vec): number {
  const p = project(eye, yaw, pitch, at);
  return p ? Math.max(Math.abs(p.x), Math.abs(p.y)) : Infinity;
}

/** Pfeil zum Motiv, wenn es nicht im Bild ist. */
export type Turn = 'left' | 'right' | 'up' | 'down';
export function turnTo(eye: Vec, yaw: number, pitch: number, at: Vec): Turn {
  const p = project(eye, yaw, pitch, at);
  if (p && Math.abs(p.y) > Math.abs(p.x)) return p.y > 0 ? 'up' : 'down';
  if (p) return p.x > 0 ? 'right' : 'left';
  const side = (at.x - eye.x) * Math.cos(yaw) - (at.z - eye.z) * Math.sin(yaw);
  return side >= 0 ? 'right' : 'left';
}

/** Blickrichtung, bei der `at` um `x`/`y` halbe Bildbreiten neben der Mitte liegt (grob, für kleine Werte). */
export function aimAt(eye: Vec, at: Vec, x: number, y: number): { yaw: number; pitch: number } {
  const dx = at.x - eye.x, dz = at.z - eye.z, half = (FOV * Math.PI) / 360;
  return { yaw: Math.atan2(-dx, -dz) + x * half, pitch: Math.atan2(at.y - eye.y, Math.hypot(dx, dz)) - y * half };
}

export function framed(eye: Vec, yaw: number, pitch: number, at: Vec, maxDist: number): boolean {
  return Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z) <= maxDist && offCentre(eye, yaw, pitch, at) <= EDGE;
}

/** Ausschlag der Nadel im Sucher, 0 bis 1: steigt, je näher ein verborgenes Motiv ist und je genauer man hinzielt. */
export function needle(eye: Vec, yaw: number, pitch: number, at: Vec, maxDist: number): number {
  const d = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z);
  const near = Math.max(0, 1 - Math.max(0, d - 1) / (maxDist * 1.6));
  const off = offCentre(eye, yaw, pitch, at);
  const aim = off === Infinity ? 0 : Math.max(0, 1 - off / 3);
  return near * (0.25 + 0.75 * aim);
}

/** Vier Ziffern, keine doppelt, keine 0 (auf Kreidebildern leicht mit einem O zu verwechseln). */
export function makeCode(rnd: () => number = Math.random): string {
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  let out = '';
  for (let i = 0; i < 4; i++) out += pool.splice(Math.floor(rnd() * pool.length), 1)[0];
  return out;
}
