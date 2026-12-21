import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/** Muster, die als Textur gemalt werden. Eine Kachel deckt `patternScale` Meter. */
export type PatternName =
  | 'none'
  | 'wallpaper'
  | 'stripes'
  | 'planks'
  | 'panel'
  | 'carpet'
  | 'tiles'
  | 'checker'
  | 'dots'
  | 'ceiling';

/** Sinnvolle Kachelgröße in Metern je Muster. */
export const PATTERN_SCALE: Record<PatternName, number> = {
  none: 1.2,
  wallpaper: 0.9,
  stripes: 0.5,
  planks: 1.0,
  panel: 0.8,
  carpet: 1.0,
  tiles: 0.6,
  checker: 1.0,
  dots: 0.3,
  ceiling: 0.6,
};

type G = CanvasRenderingContext2D;

function rng(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function speckle(g: G, s: number, r: () => number, n: number, alpha: number, light = false): void {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${light ? '255,255,255' : '0,0,0'},${r() * alpha})`;
    g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
  }
}

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const PAINT: Record<PatternName, (g: G, s: number, base: string, accent: string, r: () => number) => void> = {
  none(g, s, base, _a, r) {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    speckle(g, s, r, s * 5, 0.07);
    speckle(g, s, r, s * 3, 0.05, true);
  },
  // Siebziger-Tapete: versetzte abgerundete Quadrate in drei Tönen
  wallpaper(g, s, base, accent, r) {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    const u = s / 2;
    const rings: [number, string][] = [
      [0.42, accent],
      [0.3, base],
      [0.2, shade(accent, 0.62)],
      [0.09, shade(base, 0.92)],
    ];
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        const cx = x * u + u / 2 + (y % 2) * (u / 2);
        const cy = y * u + u / 2;
        for (const [k, col] of rings) {
          for (const ox of [-s, 0, s]) {
            g.fillStyle = col;
            g.beginPath();
            g.roundRect(cx + ox - u * k, cy - u * k, u * k * 2, u * k * 2, u * k * 0.55);
            g.fill();
          }
        }
      }
    }
    speckle(g, s, r, s * 6, 0.06);
  },
  stripes(g, s, base, accent, r) {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    g.fillStyle = accent;
    g.fillRect(s * 0.08, 0, s * 0.3, s);
    g.fillStyle = shade(accent, 0.7);
    g.fillRect(s * 0.58, 0, s * 0.1, s);
    g.fillRect(s * 0.76, 0, s * 0.04, s);
    speckle(g, s, r, s * 6, 0.06);
  },
  // Dielen quer, mit Stößen
  planks(g, s, base, accent, r) {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    const rows = 5;
    for (let i = 0; i < rows; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '255,220,170'},${r() * 0.12})`;
      g.fillRect(0, (i * s) / rows, s, s / rows);
    }
    for (let y = 0; y < s; y++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '30,15,5' : '220,170,110'},${r() * 0.14})`;
      g.fillRect(0, y, s, 1);
    }
    g.fillStyle = accent;
    for (let i = 0; i < rows; i++) {
      g.fillRect(0, (i * s) / rows, s, Math.max(1, s / 128));
      g.fillRect(r() * s, (i * s) / rows, Math.max(1, s / 128), s / rows);
    }
  },
  // Senkrechte Holzverkleidung
  panel(g, s, base, accent, r) {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '40,20,5' : '200,140,80'},${r() * 0.2})`;
      g.fillRect(x, 0, 1, s);
    }
    g.fillStyle = accent;
    for (let i = 0; i < 4; i++) g.fillRect((i * s) / 4, 0, Math.max(1, s / 90), s);
  },
  carpet(g, s, base, _a, r) {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    speckle(g, s, r, s * 40, 0.25);
    speckle(g, s, r, s * 20, 0.18, true);
  },
  tiles(g, s, base, accent, r) {
    g.fillStyle = accent;
    g.fillRect(0, 0, s, s);
    const n = 4;
    const gap = Math.max(1, s / 90);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        g.fillStyle = shade(base, 0.94 + r() * 0.08);
        g.fillRect((x * s) / n + gap, (y * s) / n + gap, s / n - gap * 2, s / n - gap * 2);
      }
    }
    speckle(g, s, r, s * 4, 0.06);
  },
  checker(g, s, base, accent, r) {
    const u = s / 2;
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        g.fillStyle = (x + y) % 2 ? base : accent;
        g.fillRect(x * u, y * u, u, u);
      }
    }
    speckle(g, s, r, s * 14, 0.12);
  },
  dots(g, s, base, accent, r) {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    g.fillStyle = accent;
    for (const [x, y] of [
      [0.25, 0.25],
      [0.75, 0.75],
    ]) {
      g.beginPath();
      g.arc(x * s, y * s, s * 0.13, 0, Math.PI * 2);
      g.fill();
    }
    speckle(g, s, r, s * 20, 0.12);
  },
  // Akustikdecke
  ceiling(g, s, base, accent, r) {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    speckle(g, s, r, s * 14, 0.22);
    g.strokeStyle = accent;
    g.lineWidth = Math.max(1, s / 48);
    g.strokeRect(0, 0, s, s);
  },
};

const cache = new Map<string, CanvasTexture>();

/** Malt eine kachelbare Textur in zwei Palettenfarben. Gleiche Anfragen teilen sich eine Textur. */
export function paintTexture(pattern: PatternName, base: string, accent: string, anisotropy = 4): CanvasTexture {
  const key = `${pattern}|${base}|${accent}`;
  let t = cache.get(key);
  if (t) return t;
  const size = pattern === 'wallpaper' ? 512 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  PAINT[pattern](g, size, base, accent, rng(pattern.length * 7919 + 13));
  t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = anisotropy;
  t.name = `style:${key}`;
  cache.set(key, t);
  return t;
}

export function disposeTextures(): void {
  for (const t of cache.values()) t.dispose();
  cache.clear();
}
