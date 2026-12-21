/** Kollision ohne Three.js: Kreis gegen achsparallele Quader in der XZ-Ebene, Strahl gegen Quader. */

export interface Box {
  minX: number; maxX: number;
  minZ: number; maxZ: number;
  minY: number; maxY: number;
  /** 'wall' verdeckt Interaktion, alles andere nur Bewegung. */
  tag?: string;
  enabled?: boolean;
  owner?: string;
}

export function makeBox(minX: number, minZ: number, maxX: number, maxZ: number, minY = 0, maxY = 3, tag?: string, owner?: string): Box {
  return { minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX), minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ), minY, maxY, tag, owner };
}

/** Quader um einen Mittelpunkt, um rot (Bogenmaß um Y) gedreht, als umschließender achsparalleler Quader. */
export function rotatedFootprint(cx: number, cz: number, w: number, d: number, rot: number, minY: number, maxY: number, tag?: string, owner?: string): Box {
  const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
  const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
  return makeBox(cx - hw, cz - hd, cx + hw, cz + hd, minY, maxY, tag, owner);
}

export interface Circle { x: number; z: number }

/** Schiebt den Kreis aus allen Quadern heraus. Gibt true zurück, wenn etwas berührt wurde. */
export function resolveCircle(pos: Circle, radius: number, boxes: readonly Box[], yMin = 0.25, yMax = 1.7): boolean {
  let hit = false;
  for (let iter = 0; iter < 4; iter++) {
    let moved = false;
    for (const b of boxes) {
      if (b.enabled === false || b.maxY <= yMin || b.minY >= yMax) continue;
      const nx = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const nz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
      let dx = pos.x - nx, dz = pos.z - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-10) {
        const d = Math.sqrt(d2), push = radius - d;
        pos.x += (dx / d) * push; pos.z += (dz / d) * push;
      } else {
        // Mittelpunkt steckt im Quader: über die Seite mit dem kürzesten Weg hinaus.
        const l = pos.x - b.minX, r = b.maxX - pos.x, n = pos.z - b.minZ, s = b.maxZ - pos.z;
        const m = Math.min(l, r, n, s);
        dx = 0; dz = 0;
        if (m === l) pos.x = b.minX - radius; else if (m === r) pos.x = b.maxX + radius;
        else if (m === n) pos.z = b.minZ - radius; else pos.z = b.maxZ + radius;
      }
      moved = true; hit = true;
    }
    if (!moved) break;
  }
  return hit;
}

/** Bewegung in kleinen Teilschritten, damit man nicht durch dünne Wände rutscht. */
export function moveCircle(pos: Circle, dx: number, dz: number, radius: number, boxes: readonly Box[], yMin?: number, yMax?: number): boolean {
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / 0.08));
  let hit = false;
  for (let i = 0; i < steps; i++) {
    pos.x += dx / steps; pos.z += dz / steps;
    if (resolveCircle(pos, radius, boxes, yMin, yMax)) hit = true;
  }
  return hit;
}

export function circleTouchesBox(pos: Circle, radius: number, b: Box): boolean {
  const nx = Math.max(b.minX, Math.min(pos.x, b.maxX));
  const nz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
  const dx = pos.x - nx, dz = pos.z - nz;
  return dx * dx + dz * dz < radius * radius;
}

/** Strahl gegen Quader (Slab-Test). Liefert die Entfernung des Eintritts oder null. */
export function rayBox(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, b: Box, maxDist = Infinity): number | null {
  let tmin = 0, tmax = maxDist;
  const o = [ox, oy, oz], d = [dx, dy, dz];
  const lo = [b.minX, b.minY, b.minZ], hi = [b.maxX, b.maxY, b.maxZ];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < lo[i] || o[i] > hi[i]) return null;
    } else {
      let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  return tmin;
}

/** Nächster Treffer eines Strahls in einer Quaderliste. */
export function raycastBoxes(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, boxes: readonly Box[], maxDist: number, tag?: string): number | null {
  let best: number | null = null;
  for (const b of boxes) {
    if (b.enabled === false) continue;
    if (tag && b.tag !== tag) continue;
    const t = rayBox(ox, oy, oz, dx, dy, dz, b, best ?? maxDist);
    if (t !== null && (best === null || t < best)) best = t;
  }
  return best;
}

export interface Rect { x: number; z: number; w: number; d: number }

export function pointInRect(px: number, pz: number, r: Rect, margin = 0): boolean {
  return px >= r.x - margin && px <= r.x + r.w + margin && pz >= r.z - margin && pz <= r.z + r.d + margin;
}

export function rectsOverlap(a: Rect, b: Rect, eps = 1e-6): boolean {
  return a.x < b.x + b.w - eps && b.x < a.x + a.w - eps && a.z < b.z + b.d - eps && b.z < a.z + a.d - eps;
}
