import { RepeatWrapping, SRGBColorSpace, type CanvasTexture } from 'three';
import { lazyTexture } from '../build/lazyTexture';
import { nebenherMalen } from './maler';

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
  | 'ceiling'
  | 'rasen'
  | 'hecke'
  | 'ziegel'
  | 'schalung'
  | 'estrich'
  | 'furnier'
  | 'furnierquer'
  | 'cord'
  | 'stoff'
  | 'leder'
  | 'geflecht';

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
  rasen: 1.6,
  estrich: 2.4,
  hecke: 0.9,
  ziegel: 1.0,
  schalung: 1.5,
  furnier: 1.1,
  furnierquer: 1.1,
  cord: 0.16,
  stoff: 0.2,
  leder: 0.5,
  geflecht: 0.064,
};

type G = CanvasRenderingContext2D;

function rng(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function rgbOf(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shade(hex: string, f: number): string {
  const c = rgbOf(hex).map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Kachelbares weiches Rauschen (−1 bis 1) mit eigener Körnung je Richtung. */
function lattice(cx: number, cy: number, r: () => number): (u: number, v: number) => number {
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
function weather(g: G, s: number, r: () => number, grain: number, f?: (u: number, v: number) => number): void {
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

function fill(g: G, s: number, color: string): void {
  g.fillStyle = color;
  g.fillRect(0, 0, s, s);
}

/** Maserung entlang einer Achse: lange Fasern, breite Jahresringe, Poren. a läuft längs, q quer. */
function woodGrain(r: () => number): (a: number, q: number) => number {
  const warp = lattice(3, 6, r), fibre = lattice(5, 128, r), pores = lattice(14, 256, r), broad = lattice(2, 9, r);
  return (a, q) => {
    const w = q * 9 + warp(a, q) * 0.9;
    const ring = Math.sin(w * Math.PI * 2 + fibre(a, q) * 1.3);
    const pore = Math.max(0, pores(a, q) - 0.45);
    return 1 + ring * 0.075 + fibre(a, q) * 0.12 + broad(a, q) * 0.12 - pore * 0.55;
  };
}

/** Nussbaumfurnier in einem Stück, ohne Fugen: gespiegelte Blätter mit Fladern in der Mitte. a läuft längs, q quer. */
function furnier(g: G, s: number, base: string, r: () => number, quer: boolean): void {
  fill(g, s, base);
  const warp = lattice(2, 3, r), fibre = lattice(3, 128, r), pores = lattice(20, 256, r), broad = lattice(2, 4, r);
  weather(g, s, r, 0.05, (u, v) => {
    const a = quer ? u : v, q = quer ? v : u, m = Math.abs(((q * 2) % 1) - 0.5) * 2; // zwei gestürzte Blätter je Kachel
    const flader = m * m * 5 + Math.cos(a * Math.PI * 2) * (1 - m) * 0.9 + warp(a, q) * 0.55;
    const ring = Math.sin(flader * Math.PI * 2 + fibre(a, q) * 0.8), dunkel = Math.max(0, ring) ** 3;
    return 1.06 - dunkel * 0.2 + fibre(a, q) * 0.09 + broad(a, q) * 0.1 - Math.max(0, pores(a, q) - 0.4) * 0.45;
  });
}

const PAINT: Record<PatternName, (g: G, s: number, base: string, accent: string, r: () => number) => void> = {
  // Lackierte oder verputzte Fläche: Rollenstruktur, wenige Kratzer
  none(g, s, base, _a, r) {
    fill(g, s, base);
    g.lineWidth = Math.max(1, s / 512);
    for (let i = 0; i < 14; i++) {
      const x = r() * s, y = r() * s, a = r() * 6.28, l = (0.03 + r() * 0.1) * s;
      g.strokeStyle = `rgba(${r() > 0.5 ? '0,0,0' : '255,255,255'},${0.05 + r() * 0.08})`;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    const soft = lattice(5, 5, r), roller = lattice(64, 40, r);
    weather(g, s, r, 0.05, (u, v) => 1 + soft(u, v) * 0.035 + roller(u, v) * 0.03);
  },
  // Siebziger-Tapete: versetzte abgerundete Quadrate in drei Tönen, geprägtes Papier
  wallpaper(g, s, base, accent, r) {
    fill(g, s, base);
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
            g.beginPath();
            g.roundRect(cx + ox - u * k, cy - u * k, u * k * 2, u * k * 2, u * k * 0.55);
            g.fillStyle = col;
            g.fill();
            // Druckkante: die Farbe steht am Rand etwas dicker
            g.lineWidth = Math.max(1, s / 340);
            g.strokeStyle = 'rgba(40,18,6,0.28)';
            g.stroke();
          }
        }
      }
    }
    const soft = lattice(4, 4, r);
    weather(g, s, r, 0.07, (a, b) => 1 + soft(a, b) * 0.04 + Math.sin(b * Math.PI * 2 * 72) * 0.025 + Math.sin(a * Math.PI * 2 * 72) * 0.02);
  },
  stripes(g, s, base, accent, r) {
    fill(g, s, base);
    g.fillStyle = accent;
    g.fillRect(s * 0.08, 0, s * 0.3, s);
    g.fillStyle = shade(accent, 0.7);
    g.fillRect(s * 0.58, 0, s * 0.1, s);
    g.fillRect(s * 0.76, 0, s * 0.04, s);
    weather(g, s, r, 0.08, (a, b) => 1 + Math.sin(b * Math.PI * 2 * 90) * 0.03 + Math.sin(a * Math.PI * 2 * 90) * 0.03);
  },
  // Dielen quer, mit Stößen, Nägeln und Laufspuren
  planks(g, s, base, accent, r) {
    fill(g, s, base);
    const rows = 5, tone: number[] = [], shift: number[] = [], joint: number[] = [];
    for (let i = 0; i < rows; i++) { tone.push(0.86 + r() * 0.26); shift.push(r()); joint.push(r()); }
    const grain = woodGrain(r), worn = lattice(3, 3, r);
    weather(g, s, r, 0.06, (u, v) => {
      const row = Math.min(rows - 1, Math.floor(v * rows));
      return tone[row] * grain((u + shift[row]) % 1, (v + shift[row] * 0.37) % 1) * (1 + worn(u, v) * 0.06);
    });
    const gap = Math.max(1, s / 170);
    for (let i = 0; i < rows; i++) {
      const y = (i * s) / rows, x = joint[i] * s;
      g.fillStyle = accent;
      g.fillRect(0, y, s, gap); g.fillRect(x, y, gap, s / rows);
      g.fillStyle = 'rgba(255,225,180,0.16)';
      g.fillRect(0, y + gap, s, Math.max(1, gap * 0.7));
      g.fillStyle = 'rgba(20,10,5,0.7)';
      for (const dx of [-0.018, 0.022]) for (const dy of [0.25, 0.75]) { g.beginPath(); g.arc(x + dx * s, y + (dy * s) / rows, Math.max(0.8, s / 300), 0, 7); g.fill(); }
    }
  },
  // Senkrechte Holzverkleidung mit gefasten Fugen
  panel(g, s, base, accent, r) {
    fill(g, s, base);
    const n = 4, tone: number[] = [], shift: number[] = [];
    for (let i = 0; i < n; i++) { tone.push(0.88 + r() * 0.22); shift.push(r()); }
    const grain = woodGrain(r);
    weather(g, s, r, 0.05, (u, v) => {
      const c = Math.min(n - 1, Math.floor(u * n));
      return tone[c] * grain((v + shift[c]) % 1, (u + shift[c] * 0.41) % 1);
    });
    const gap = Math.max(1, s / 110);
    for (let i = 0; i < n; i++) {
      const x = (i * s) / n;
      g.fillStyle = accent; g.fillRect(x, 0, gap, s);
      g.fillStyle = 'rgba(255,215,160,0.22)'; g.fillRect(x + gap, 0, Math.max(1, gap * 0.6), s);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect((x - gap * 0.7 + s) % s, 0, Math.max(1, gap * 0.7), s);
    }
  },
  // Schlingenteppich: Reihen aus kleinen Noppen
  carpet(g, s, base, _a, r) {
    fill(g, s, base);
    const soft = lattice(6, 6, r), tuft = lattice(128, 128, r), N = 64;
    weather(g, s, r, 0.3, (u, v) => {
      const row = Math.floor(v * N), x = u * N + (row % 2) * 0.5;
      const dx = x - Math.floor(x) - 0.5, dy = v * N - row - 0.5;
      return (0.8 + 0.4 * Math.max(0, 1 - (dx * dx + dy * dy) * 3.4)) * (1 + tuft(u, v) * 0.2 + soft(u, v) * 0.05);
    });
  },
  // Fliesen mit gewölbter Kante, Fuge und einem Sprung
  tiles(g, s, base, accent, r) {
    fill(g, s, accent);
    const n = 4;
    const gap = Math.max(1, s / 90), edge = Math.max(1, s / 160);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const px = (x * s) / n + gap, py = (y * s) / n + gap, w = s / n - gap * 2;
        g.fillStyle = shade(base, 0.9 + r() * 0.1);
        g.beginPath(); g.roundRect(px, py, w, w, s / 120); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(px + edge, py, w - edge * 2, edge); g.fillRect(px, py + edge, edge, w - edge * 2);
        g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(px + edge, py + w - edge, w - edge * 2, edge); g.fillRect(px + w - edge, py + edge, edge, w - edge * 2);
      }
    }
    g.strokeStyle = 'rgba(30,24,20,0.5)'; g.lineWidth = Math.max(0.7, s / 520);
    g.beginPath(); g.moveTo(s * 0.52, s * 0.52);
    for (let i = 1; i <= 6; i++) g.lineTo(s * (0.52 + i * 0.035), s * (0.52 + i * 0.03 + (r() - 0.5) * 0.03));
    g.stroke();
    const soft = lattice(7, 7, r);
    weather(g, s, r, 0.035, (u, v) => 1 + soft(u, v) * 0.035);
  },
  // Linoleum: marmorierte Platten, feine Stoßfugen, Absatzstriche
  checker(g, s, base, accent, r) {
    const u = s / 2;
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        g.fillStyle = (x + y) % 2 ? base : accent;
        g.fillRect(x * u, y * u, u, u);
      }
    }
    const veins = lattice(9, 26, r), veins2 = lattice(26, 9, r), soft = lattice(4, 4, r);
    weather(g, s, r, 0.06, (a, b) => {
      const flip = (Math.floor(a * 2) + Math.floor(b * 2)) % 2 === 0, w = lerpAbs(flip ? veins(a, b) : veins2(a, b));
      return 1 - w * 0.17 + soft(a, b) * 0.05;
    });
    g.strokeStyle = 'rgba(20,16,12,0.35)';
    for (let i = 0; i < 6; i++) {
      const x = r() * s, y = r() * s, a = r() * 6.28;
      g.lineWidth = Math.max(1, (s / 256) * (0.5 + r()));
      g.beginPath(); g.arc(x, y, s * (0.05 + r() * 0.08), a, a + 0.4 + r() * 0.5); g.stroke();
    }
    g.fillStyle = 'rgba(20,14,8,0.55)';
    const gap = Math.max(1, s / 300);
    for (const k of [0, 1]) { g.fillRect(k * u, 0, gap, s); g.fillRect(0, k * u, s, gap); }
  },
  dots(g, s, base, accent, r) {
    fill(g, s, base);
    g.fillStyle = accent;
    for (const [x, y] of [
      [0.25, 0.25],
      [0.75, 0.75],
    ]) {
      g.beginPath();
      g.arc(x * s, y * s, s * 0.13, 0, Math.PI * 2);
      g.fill();
    }
    weather(g, s, r, 0.14, (a, b) => 1 + Math.sin(b * Math.PI * 2 * 40) * 0.06 + Math.sin(a * Math.PI * 2 * 40) * 0.06);
  },
  // Akustikdecke: gelochte Mineralfaserplatte
  ceiling(g, s, base, accent, r) {
    fill(g, s, base);
    for (let i = 0; i < 420; i++) {
      const x = (0.05 + r() * 0.9) * s, y = (0.05 + r() * 0.9) * s, q = (0.0015 + r() * r() * 0.007) * s;
      g.fillStyle = `rgba(30,24,16,${0.35 + r() * 0.35})`;
      g.beginPath(); g.ellipse(x, y, q * (1 + r()), q, r() * 3, 0, 7); g.fill();
    }
    const soft = lattice(5, 5, r);
    weather(g, s, r, 0.09, (u, v) => 1 + soft(u, v) * 0.04);
    g.strokeStyle = accent;
    g.lineWidth = Math.max(1, s / 48);
    g.strokeRect(0, 0, s, s);
    g.strokeStyle = 'rgba(0,0,0,0.3)';
    g.lineWidth = Math.max(1, s / 200);
    g.strokeRect(s / 60, s / 60, s - s / 30, s - s / 30);
  },
  // Mauerwerk im Läuferverband, dick überstrichen: Fugen liegen tief, einzelne Steine sind dunkler
  ziegel(g, s, base, accent, r) {
    fill(g, s, shade(accent, 0.5));
    const cols = 4, rows = 12, w = s / cols, h = s / rows, gap = Math.max(1, s / 130), edge = Math.max(1, s / 300);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const px = (x + (y % 2) * 0.5) * w, py = y * h, f = r() > 0.88 ? 0.74 : 0.9 + r() * 0.12;
      for (const ox of [-s, 0]) {
        g.fillStyle = shade(base, f); g.fillRect(px + ox + gap / 2, py + gap / 2, w - gap, h - gap);
        g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(px + ox + gap / 2, py + gap / 2, w - gap, edge);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px + ox + gap / 2, py + h - gap / 2 - edge, w - gap, edge);
      }
    }
    const soft = lattice(6, 6, r), rough = lattice(48, 48, r);
    weather(g, s, r, 0.12, (u, v) => 1 + soft(u, v) * 0.07 + rough(u, v) * 0.07);
  },
  // Sichtbeton: Abdruck der Schalbretter, Ankerlöcher, Lunker
  schalung(g, s, base, _a, r) {
    fill(g, s, base);
    const n = 8, tone: number[] = [], shift: number[] = [];
    for (let i = 0; i < n; i++) { tone.push(0.84 + r() * 0.2); shift.push(r()); }
    const grain = woodGrain(r), soft = lattice(4, 4, r);
    weather(g, s, r, 0.12, (u, v) => { const c = Math.min(n - 1, Math.floor(v * n)); return tone[c] * (0.5 + 0.5 * grain((u + shift[c]) % 1, (v + shift[c] * 0.41) % 1)) * (1 + soft(u, v) * 0.08); });
    for (let i = 0; i < n; i++) {
      const y = (i * s) / n, x = shift[i] * s;
      g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(0, y, s, Math.max(1, s / 260)); g.fillRect(x, y, Math.max(1, s / 300), s / n);
      g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(0, y + Math.max(1, s / 260), s, Math.max(1, s / 420));
    }
    for (const [x, y] of [[0.25, 0.31], [0.75, 0.81]]) { g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.arc(x * s, y * s, s * 0.011, 0, 7); g.fill(); }
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.3})`; g.beginPath(); g.arc(r() * s, r() * s, s * (0.0008 + r() * 0.0025), 0, 7); g.fill(); }
  },
  // Kellerboden: gegossener Estrich mit Dehnungsfugen, Rissen, Rändern von altem Wasser und blank getretenen Stellen
  estrich(g, s, base, _a, r) {
    fill(g, s, base);
    const big = lattice(3, 3, r), mid = lattice(9, 9, r), fine = lattice(48, 48, r);
    weather(g, s, r, 0.16, (u, v) => {
      const b = big(u, v) * 0.6 + mid(u, v) * 0.4;
      const edge = Math.exp(-(((b - 0.18) / 0.035) ** 2)); // Wasserrand
      return 0.56 + b * 0.17 + fine(u, v) * 0.05 - edge * 0.13;
    });
    g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      let x = (0.2 + r() * 0.6) * s, y = (0.2 + r() * 0.6) * s, a = r() * 6.283;
      g.strokeStyle = `rgba(0,0,0,${0.35 + r() * 0.25})`; g.lineWidth = Math.max(1, s * (0.0012 + r() * 0.0016));
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 1.3; x = Math.min(s * 0.97, Math.max(s * 0.03, x + Math.cos(a) * s * 0.035)); y = Math.min(s * 0.97, Math.max(s * 0.03, y + Math.sin(a) * s * 0.035)); g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, s, Math.max(1, s / 170)); g.fillRect(0, 0, Math.max(1, s / 170), s);
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(0, s / 170, s, Math.max(1, s / 400)); g.fillRect(s / 170, 0, Math.max(1, s / 400), s);
  },
  furnier(g, s, base, _a, r) { furnier(g, s, base, r, false); },
  furnierquer(g, s, base, _a, r) { furnier(g, s, base, r, true); },
  // Breitcord: senkrechte Rippen, dazwischen tiefe Gassen, oben blank gesessen
  cord(g, s, base, _a, r) {
    fill(g, s, base);
    const soft = lattice(4, 4, r), flor = lattice(64, 64, r), N = 16;
    weather(g, s, r, 0.16, (u, v) => { const x = Math.abs(((u * N) % 1) - 0.5) * 2; return (0.52 + 0.56 * Math.sqrt(Math.max(0, 1 - x * x))) * (1 + soft(u, v) * 0.06 + flor(u, v) * 0.1); });
  },
  // Möbelstoff: grobe Leinwandbindung aus zwei Garnen, mit Noppen in der zweiten Farbe
  stoff(g, s, base, accent, r) {
    fill(g, s, base);
    const N = 32, c = s / N;
    g.fillStyle = accent; g.globalAlpha = 0.28;
    for (let i = 0; i < 130; i++) g.fillRect(Math.floor(r() * N) * c, Math.floor(r() * N) * c, c * (r() > 0.6 ? 2 : 1), c);
    g.globalAlpha = 1;
    const garn = lattice(N, N, r);
    weather(g, s, r, 0.14, (u, v) => { const x = (u * N) % 1 - 0.5, y = (v * N) % 1 - 0.5, oben = (Math.floor(u * N) + Math.floor(v * N)) % 2 ? x : y; return (0.62 + 0.48 * Math.cos(oben * Math.PI * 0.95)) * (1 + garn(u, v) * 0.16); });
  },
  // Kunstleder: feine Narbung und weiche Falten, in denen sich Dunkles sammelt
  leder(g, s, base, _a, r) {
    fill(g, s, base);
    const n1 = lattice(40, 40, r), n2 = lattice(70, 70, r), f1 = lattice(5, 7, r), soft = lattice(3, 3, r);
    weather(g, s, r, 0.04, (u, v) => 1 + soft(u, v) * 0.05 - lerpAbs(n1(u, v)) * 0.12 - lerpAbs(n2(u, v)) * 0.08 - Math.max(0, 1 - Math.abs(f1(u, v)) * 14) * 0.16);
  },
  // Wiener Geflecht: Rohr waagerecht, senkrecht und schräg, dazwischen achteckige Löcher
  geflecht(g, s, base, accent, r) {
    fill(g, s, shade(base, 0.6));
    const n = 4, c = s / n;
    const halm = (x0: number, y0: number, x1: number, y1: number, w: number, f: number): void => { g.strokeStyle = shade(base, f * 0.7); g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = shade(base, f); g.lineWidth = w * 0.6; g.stroke(); };
    g.fillStyle = shade(accent, 0.6);
    g.fillRect(0, 0, s, s);
    for (let i = -n; i < n * 2; i++) { halm(i * c, 0, i * c + s, s, c * 0.13, 0.8); halm(i * c + s, 0, i * c, s, c * 0.13, 0.88); }
    for (let i = 0; i <= n; i++) for (const o of [-0.13, 0.13]) { halm((i + o) * c, 0, (i + o) * c, s, c * 0.12, 0.95); halm(0, (i + o) * c, s, (i + o) * c, c * 0.12, 1.02); }
    weather(g, s, r, 0.08);
  },
  // Rasen von oben: kurze Halme in alle Richtungen
  rasen(g, s, base, _a, r) {
    g.lineCap = 'round'; g.lineWidth = Math.max(1, s / 230);
    foliage(g, s, base, r, 5200, (x, y, a) => {
      const l = s * 0.028;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6, x + Math.cos(a + 0.5) * l, y + Math.sin(a + 0.5) * l); g.stroke();
    });
  },
  // Geschnittene Hecke: dichte kleine Blätter
  hecke(g, s, base, _a, r) {
    foliage(g, s, base, r, 2600, (x, y, a) => { g.beginPath(); g.ellipse(x, y, s * 0.021, s * 0.011, a, 0, 7); g.fill(); });
  },
};

/** Übereinander liegende Halme oder Blätter, unten dunkel, oben hell. Läuft über den Rand hinaus, damit die Kachel passt. */
function foliage(g: G, s: number, base: string, r: () => number, n: number, draw: (x: number, y: number, k: number) => void): void {
  fill(g, s, shade(base, 0.42));
  for (let i = 0; i < n; i++) {
    const k = i / n, x = r() * s, y = r() * s;
    // Farbton schwankt: manche Blätter gelblich, manche satt
    const f = (0.55 + k * 0.6) * (0.85 + r() * 0.3), c = rgbOf(base), y0 = r() * 0.22;
    g.fillStyle = g.strokeStyle = `rgb(${c.map((v, j) => Math.min(255, Math.round(v * f * (j === 0 ? 1 + y0 : j === 2 ? 1 - y0 : 1)))).join(',')})`;
    const a = r() * 6.28;
    for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
      if (x + ox < -s * 0.1 || x + ox > s * 1.1 || y + oy < -s * 0.1 || y + oy > s * 1.1) continue;
      draw(x + ox, y + oy, a);
    }
  }
}

/** Schmale Adern dort, wo das Rauschen durch null geht. */
function lerpAbs(n: number): number { return Math.max(0, 1 - Math.abs(n) * 5); }

/** Ein Muster in eine Zeichenfläche malen. Gleiche Angaben ergeben immer dasselbe Bild, auch in malerWorker.ts. */
export function malen(g: G, s: number, pattern: PatternName, base: string, accent: string): void {
  PAINT[pattern](g, s, base, accent, rng(pattern.length * 7919 + 13));
}

interface Painted { texture: CanvasTexture; resize(size: number): Promise<boolean>; pattern: PatternName }
const cache = new Map<string, Painted>();
let detail = 512;
let anisotropy = 4;

/** Glatte Flächen brauchen keine großen Bilder. Davon gibt es für jede Farbe eines. */
const sizeOf = (pattern: PatternName): number => Math.min(detail, pattern === 'none' || pattern === 'dots' ? 256 : ['stripes', 'cord', 'stoff', 'leder', 'geflecht', 'furnier', 'furnierquer'].includes(pattern) ? 512 : 1024);

/**
 * Texturgröße und Schärfe im flachen Winkel für die Grafikstufe. Was schon auf der Karte liegt, wird nacheinander nebenher neu gemalt
 * und erst getauscht, wenn es fertig ist; alles auf einmal hielte das Spiel an.
 */
export function setTextureDetail(size: number, aniso: number, upload: (t: CanvasTexture) => void): void {
  if (size === detail && aniso === anisotropy) return;
  detail = size; anisotropy = aniso;
  const run = ++detailRun;
  void (async () => {
    for (const [key, p] of [...cache]) {
      if (run !== detailRun) return;
      if (cache.get(key) !== p) continue;
      p.texture.anisotropy = aniso; // gilt ab dem nächsten Hochladen
      if (!await p.resize(sizeOf(p.pattern))) continue;
      upload(p.texture);
      await new Promise((ok) => setTimeout(ok, 40));
    }
  })();
}
let detailRun = 0;

/** Malt eine kachelbare Textur in zwei Palettenfarben. Gleiche Anfragen teilen sich eine Textur. */
export function paintTexture(pattern: PatternName, base: string, accent: string): CanvasTexture {
  const key = `${pattern}|${base}|${accent}`;
  const old = cache.get(key);
  if (old) return old.texture;
  const size = sizeOf(pattern);
  const image = lazyTexture(size, size, (g, s) => malen(g, s, pattern, base, accent), { willReadFrequently: true }, (s) => nebenherMalen({ pattern, base, accent, size: s }));
  const t = image.texture;
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = anisotropy;
  t.name = `style:${key}`;
  cache.set(key, { texture: t, resize: (n) => image.resize(n), pattern });
  return t;
}

export function disposeTextures(): void {
  for (const p of cache.values()) p.texture.dispose();
  cache.clear();
}
