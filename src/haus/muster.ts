/**
 * Wo auf der Tapete ein Muster sitzt. Die Tapete wird nach der Lage in der Welt aufgelegt und wellt sich mit dem Verfall
 * (src/world/style/materials.ts, uSbPatternWarp). Dieselbe Rechnung hier, damit die Augen genau in den Mustern liegen.
 * Rein, ohne Browser testbar.
 */
export const KACHEL = 0.9;
const U = KACHEL / 2;
const fract = (v: number): number => v - Math.floor(v);
const hash = (x: number, y: number, z: number): number => {
  const a = fract(x * 0.3183099 + 0.71) * 17, b = fract(y * 0.3183099 + 0.113) * 17, c = fract(z * 0.3183099 + 0.419) * 17;
  return fract(a * b * c * (a + b + c));
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** sbNoise3 aus dem Material. */
export function rauschen(x: number, y: number, z: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), fx = s(x - ix), fy = s(y - iy), fz = s(z - iz);
  const e = (dy: number, dz: number): number => mix(hash(ix, iy + dy, iz + dz), hash(ix + 1, iy + dy, iz + dz), fx);
  return mix(mix(e(0, 0), e(1, 0), fy), mix(e(0, 1), e(1, 1), fy), fz);
}

export interface Muster { y: number; z: number }
/** Mitten aller Muster auf einer Wand quer zu x, zwischen z0 und z1 und in der Höhe von y0 bis y1. */
export function musterAufWand(x: number, z0: number, z1: number, y0: number, y1: number, wellung: number): Muster[] {
  const out: Muster[] = [];
  for (let reihe = Math.floor(y0 / U) - 1; reihe * U < y1 + U; reihe++) {
    const versatz = Math.abs(reihe) % 2 ? U / 2 : 0;
    for (let k = Math.floor(z0 / U) - 1; k * U < z1 + U; k++) {
      const zs = k * U + versatz, ys = (reihe + 0.5) * U;
      let z = zs, y = ys;
      for (let i = 0; i < 4; i++) {
        const n = rauschen(x * 0.9, y * 0.9, z * 0.9), m = rauschen(x * 0.9 + 31.7, y * 0.9 + 31.7, z * 0.9 + 31.7);
        z = zs - (n - 0.5) * wellung * KACHEL; y = ys - (m - 0.5) * wellung * KACHEL;
      }
      if (z >= z0 && z <= z1 && y >= y0 && y <= y1) out.push({ y, z });
    }
  }
  return out;
}
