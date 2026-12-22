/**
 * Sichtlinie: Steht zwischen Auge und Punkt etwas im Weg? Rechnet nur mit den Quadern der Kollision, nicht mit dem Bild.
 * Glas zählt nicht als Hindernis. Rein, ohne Browser testbar.
 */
export interface SichtBox { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number; enabled?: boolean; tag?: string }
export interface Punkt { x: number; y: number; z: number }

export function clearLine(from: Punkt, to: Punkt, boxes: Iterable<SichtBox>): boolean {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  for (const b of boxes) {
    if (b.enabled === false || b.tag === 'glass') continue;
    let t0 = 0, t1 = 1;
    const slab = (o: number, d: number, lo: number, hi: number): boolean => {
      if (Math.abs(d) < 1e-6) return o > lo && o < hi;
      const a = (lo - o) / d, c = (hi - o) / d;
      t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
      return t0 < t1;
    };
    if (slab(from.x, dx, b.minX, b.maxX) && slab(from.y, dy, b.minY, b.maxY) && slab(from.z, dz, b.minZ, b.maxZ)) return false;
  }
  return true;
}
