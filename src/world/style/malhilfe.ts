/** Werkzeug für alles Gemalte in textures.ts und tapeten.ts: Zufall, Farben mischen, weiches Rauschen, Maserung. Ohne three, läuft auch im Worker. */
export type G = CanvasRenderingContext2D;

export function rng(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function rgbOf(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function shade(hex: string, f: number): string {
  const c = rgbOf(hex).map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Kachelbares weiches Rauschen (−1 bis 1) mit eigener Körnung je Richtung. */
export function lattice(cx: number, cy: number, r: () => number): (u: number, v: number) => number {
  const g = new Float32Array(cx * cy);
  for (let i = 0; i < g.length; i++) g[i] = r() * 2 - 1;
  return (u, v) => {
    const x = u * cx, y = v * cy, x0 = Math.floor(x), y0 = Math.floor(y);
    let fx = x - x0, fy = y - y0;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = x0 % cx, b = (x0 + 1) % cx, c = (y0 % cy) * cx, d = ((y0 + 1) % cy) * cx;
    return (g[c + a] * (1 - fx) + g[c + b] * fx) * (1 - fy) + (g[d + a] * (1 - fx) + g[d + b] * fx) * fy;
  };
}

/**
 * Legt Helligkeitsschwankungen über das fertige Bild: feines Korn je Bildpunkt plus beliebige Schichten.
 * `f` bekommt die Lage in der Kachel (0 bis 1) und liefert einen Faktor auf die Helligkeit.
 */
export function weather(g: G, s: number, r: () => number, grain: number, f?: (u: number, v: number) => number): void {
  const img = g.getImageData(0, 0, s, s), d = img.data;
  // Grobes Korn (in 1/256 der Kachel) sieht auf jeder Texturgröße gleich aus, das feine kommt nur bei großen dazu
  const n = 256, coarse = new Float32Array(n * n);
  for (let i = 0; i < coarse.length; i++) coarse[i] = r() - 0.5;
  const step = n / s;
  for (let y = 0, i = 0; y < s; y++) for (let x = 0; x < s; x++, i += 4) {
    let k = 1 + grain * (coarse[((y * step) | 0) * n + ((x * step) | 0)] * 1.2 + (s > n ? (r() - 0.5) * 0.9 : 0));
    if (f) k *= f(x / s, y / s);
    d[i] *= k; d[i + 1] *= k; d[i + 2] *= k;
  }
  g.putImageData(img, 0, 0);
}

export function fill(g: G, s: number, color: string): void {
  g.fillStyle = color;
  g.fillRect(0, 0, s, s);
}

/** Maserung entlang einer Achse: lange Fasern, breite Jahresringe, Poren. a läuft längs, q quer. */
export function woodGrain(r: () => number): (a: number, q: number) => number {
  const warp = lattice(3, 6, r), fibre = lattice(5, 128, r), pores = lattice(14, 256, r), broad = lattice(2, 9, r);
  return (a, q) => {
    const w = q * 9 + warp(a, q) * 0.9;
    const ring = Math.sin(w * Math.PI * 2 + fibre(a, q) * 1.3);
    const pore = Math.max(0, pores(a, q) - 0.45);
    return 1 + ring * 0.075 + fibre(a, q) * 0.12 + broad(a, q) * 0.12 - pore * 0.55;
  };
}

/** Schmale Adern dort, wo das Rauschen durch null geht. */
export function lerpAbs(n: number): number { return Math.max(0, 1 - Math.abs(n) * 5); }
