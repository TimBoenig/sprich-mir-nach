/**
 * Die Wände der einzelnen Orte. Jeder Ort hat sein eigenes Muster, damit man ihn auf einem Standbild erkennt (docs/art.md, „Wände“).
 * Das Kreismuster (`wallpaper` in textures.ts) gehört nur dem Sonnengang. Alle Kacheln passen an allen vier Kanten aneinander.
 * Oben im Bild ist oben an der Wand. Auf gegenüberliegenden Wänden liegt das Muster spiegelverkehrt: keine Schrift hineinmalen.
 */
import { fill, lattice, lerpAbs, rgbOf, shade, weather, woodGrain, type G } from './malhilfe';

export type TapetenName =
  | 'sonnen' | 'lamellen' | 'tang' | 'lochplatte' | 'blumen' | 'harlekin' | 'eierkarton' | 'kork' | 'filmstreifen' | 'kamee' | 'blech' | 'raufaser';

/** Kachelgröße in Metern. */
export const TAPETEN_SCALE: Record<TapetenName, number> = {
  sonnen: 1.3, lamellen: 0.4, tang: 1.2, lochplatte: 1.2, blumen: 0.8, harlekin: 0.72, eierkarton: 0.6, kork: 0.9, filmstreifen: 0.72, kamee: 0.8, blech: 1.2, raufaser: 0.6,
};

type Maler = (g: G, s: number, base: string, accent: string, r: () => number) => void;

function mix(a: string, b: string, t: number): string {
  const p = rgbOf(a), q = rgbOf(b);
  return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',')})`;
}
/** Wie `shade`, für Farben aus `mix`. */
const shadeRgb = (c: string, f: number): string => `rgb(${c.slice(4, -1).split(',').map((v) => Math.min(255, Math.round(+v * f))).join(',')})`;
/** Zeichnet etwas an allen neun Stellen, an denen es in die Kachel ragen kann. */
function rundum(g: G, s: number, draw: () => void): void {
  for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { g.save(); g.translate(ox, oy); draw(); g.restore(); }
}
/** Leinenprägung wie auf gutem Tapetenpapier. */
const leinen = (n: number) => (u: number, v: number): number => 1 + Math.sin(v * Math.PI * 2 * n) * 0.022 + Math.sin(u * Math.PI * 2 * n) * 0.018;

/** Kopf im Profil, Blick nach rechts. Mitte im Ursprung, Höhe rund 2. */
function profil(g: G): void {
  g.beginPath();
  g.moveTo(-0.6, 1.05);
  g.bezierCurveTo(-0.36, 0.9, -0.22, 0.76, -0.25, 0.5);
  g.bezierCurveTo(-0.34, 0.36, -0.44, 0.3, -0.5, 0.12); // Nacken
  g.bezierCurveTo(-0.66, -0.2, -0.6, -0.74, -0.14, -0.82);
  g.bezierCurveTo(0.14, -0.88, 0.36, -0.7, 0.37, -0.42); // Stirn
  g.bezierCurveTo(0.37, -0.32, 0.34, -0.26, 0.38, -0.2);
  g.lineTo(0.55, 0.06); // Nase
  g.quadraticCurveTo(0.52, 0.12, 0.4, 0.12);
  g.lineTo(0.445, 0.22); g.lineTo(0.395, 0.265); g.lineTo(0.43, 0.33); // Lippen
  g.bezierCurveTo(0.36, 0.38, 0.45, 0.46, 0.38, 0.55); // Kinn
  g.bezierCurveTo(0.26, 0.62, 0.1, 0.56, 0.02, 0.64);
  g.bezierCurveTo(0.02, 0.86, 0.24, 0.96, 0.44, 1.05);
  g.closePath(); g.fill();
}

export const TAPETEN: Record<TapetenName, Maler> = {
  // Empfang: Reihen aufgehender Sonnen mit Streifen, das Zeichen des Studios. base ist der Himmel, accent die Sonne
  sonnen(g, s, base, accent, r) {
    fill(g, s, base);
    const w = s / 2, h = s / 4, R = w * 0.39, sonne = ['#a8401f', accent, mix(accent, '#e2b04a', 0.6), '#e8c987'];
    for (let row = 0; row < 4; row++) for (let k = -1; k <= 2; k++) {
      const cx = (k + (row & 1) * 0.5) * w + w / 2, cy = (row + 0.76) * h;
      for (const [q, col] of [[1, sonne[0]], [0.8, sonne[1]], [0.58, sonne[2]], [0.34, sonne[3]]] as const) { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, R * q, Math.PI, 0); g.closePath(); g.fill(); }
      // Darunter das Spiegelbild: Streifen, die nach unten schmaler werden
      for (const [i, b] of [0.82, 0.56, 0.3].entries()) { g.fillStyle = sonne[i]; g.fillRect(cx - R * b, cy + s * (0.012 + i * 0.017), R * b * 2, s * 0.009); }
    }
    const soft = lattice(4, 4, r), l = leinen(96);
    weather(g, s, r, 0.06, (u, v) => l(u, v) * (1 + soft(u, v) * 0.04));
  },
  // Schmale senkrechte Holzleisten vor dunklem Grund
  lamellen(g, s, base, accent, r) {
    fill(g, s, shade(accent, 0.8));
    const n = 8, w = s / n, grain = woodGrain(r), ton: number[] = [];
    for (let i = 0; i < n; i++) ton.push(0.84 + r() * 0.3);
    for (let i = 0; i < n; i++) { g.fillStyle = base; g.fillRect((i + 0.17) * w, 0, w * 0.66, s); }
    weather(g, s, r, 0.05, (u, v) => {
      const c = Math.min(n - 1, Math.floor(u * n)), q = Math.abs(u * n - c - 0.5) * 2;
      return q > 0.66 ? 0.8 : ton[c] * (1.12 - q * q * 0.75) * grain((v + ton[c]) % 1, u);
    });
  },
  // Wartezimmer: Seetang, der an der Wand hochwächst, dazwischen Blasen
  tang(g, s, base, accent, r) {
    fill(g, s, base);
    const hell = mix(base, accent, 0.42), tief = mix(base, accent, 0.72);
    const halme: [number, number, number, string][] = [[0.13, 0.03, 0, hell], [0.36, 0.045, 1.9, tief], [0.62, 0.035, 3.4, hell], [0.86, 0.04, 5, tief]];
    g.lineCap = 'round';
    for (const [x, a, ph, col] of halme) {
      const bei = (v: number): number => (x + Math.sin(v * Math.PI * 2 + ph) * a) * s;
      rundum(g, s, () => {
        g.strokeStyle = g.fillStyle = col; g.lineWidth = s * 0.009;
        g.beginPath(); for (let i = 0; i <= 40; i++) g[i ? 'lineTo' : 'moveTo'](bei(i / 40), (i / 40) * s); g.stroke();
        for (let i = 0; i < 12; i++) {
          const v = i / 12, seite = i % 2 ? 1 : -1, l = s * 0.085, px = bei(v), py = v * s;
          g.beginPath(); g.moveTo(px, py);
          g.quadraticCurveTo(px + seite * l * 0.25, py - l * 0.95, px + seite * l * 0.82, py - l * 1.25);
          g.quadraticCurveTo(px + seite * l * 0.95, py - l * 0.35, px, py); g.fill();
        }
      });
    }
    g.strokeStyle = tief; g.lineWidth = Math.max(1, s / 260);
    for (const [x, y, q] of [[0.25, 0.2, 0.014], [0.27, 0.13, 0.009], [0.49, 0.62, 0.016], [0.5, 0.53, 0.01], [0.74, 0.35, 0.013], [0.75, 0.86, 0.017], [0.99, 0.7, 0.012], [0.24, 0.78, 0.012]]) { rundum(g, s, () => { g.beginPath(); g.arc(x * s, y * s, q * s, 0, 7); g.stroke(); }); }
    const soft = lattice(4, 4, r), l = leinen(96);
    weather(g, s, r, 0.06, (u, v) => l(u, v) * (1 + soft(u, v) * 0.04));
  },
  // Regie: gelochte Schallschluckplatten, 60 cm im Quadrat, an den Ecken verschraubt
  lochplatte(g, s, base, _a, r) {
    fill(g, s, base);
    const p = s / 2, n = 16, c = p / n;
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      g.fillStyle = shade(base, 0.9 + r() * 0.2); g.fillRect(x * p, y * p, p, p);
      for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
        if ((i === 0 || i === n - 1) && (k === 0 || k === n - 1)) continue;
        const px = x * p + (i + 0.5) * c, py = y * p + (k + 0.5) * c;
        g.fillStyle = 'rgba(8,6,4,0.72)'; g.beginPath(); g.arc(px, py, c * 0.19, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,240,200,0.16)'; g.lineWidth = Math.max(0.7, c * 0.07); g.beginPath(); g.arc(px, py, c * 0.22, 0.3, 2.8); g.stroke();
      }
      const f = Math.max(1, s / 150);
      g.fillStyle = 'rgba(6,4,2,0.75)'; g.fillRect(x * p, y * p, p, f); g.fillRect(x * p, y * p, f, p);
      g.fillStyle = 'rgba(255,240,200,0.2)'; g.fillRect(x * p + f, y * p + f, p - f, Math.max(1, f * 0.5)); g.fillRect(x * p + f, y * p + f, Math.max(1, f * 0.5), p - f);
      for (const [i, k] of [[0, 0], [n - 1, 0], [0, n - 1], [n - 1, n - 1]]) {
        const px = x * p + (i + 0.5) * c, py = y * p + (k + 0.5) * c;
        g.fillStyle = '#b08a45'; g.beginPath(); g.arc(px, py, c * 0.3, 0, 7); g.fill();
        g.strokeStyle = 'rgba(20,12,4,0.8)'; g.lineWidth = Math.max(0.8, c * 0.09); g.beginPath(); g.moveTo(px - c * 0.2, py - c * 0.1); g.lineTo(px + c * 0.2, py + c * 0.1); g.stroke();
      }
    }
    const soft = lattice(5, 5, r);
    weather(g, s, r, 0.1, (u, v) => 1 + soft(u, v) * 0.06);
  },
  // Teeküche: große Blüten, wie sie damals auf jeder Küchenkachel klebten
  blumen(g, s, base, accent, r) {
    fill(g, s, base);
    const hell = mix(base, '#fff4d6', 0.72), dunkel = shade(accent, 0.55);
    const bluete = (x: number, y: number, q: number, n: number, dreh: number, blatt: string, kern: string, punkt: string): void => rundum(g, s, () => {
      g.translate(x * s, y * s); g.rotate(dreh);
      for (let i = 0; i < n; i++) {
        g.save(); g.rotate((i / n) * Math.PI * 2);
        g.fillStyle = blatt; g.beginPath(); g.ellipse(0, -q * s * 0.6, q * s * 0.29 * (8 / n), q * s * 0.42, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(50,20,6,0.3)'; g.lineWidth = Math.max(1, s / 380); g.stroke();
        g.restore();
      }
      g.fillStyle = kern; g.beginPath(); g.arc(0, 0, q * s * 0.34, 0, 7); g.fill();
      g.fillStyle = punkt; g.beginPath(); g.arc(0, 0, q * s * 0.17, 0, 7); g.fill();
    });
    bluete(0.27, 0.27, 0.235, 8, 0.1, accent, hell, dunkel);
    bluete(0.77, 0.77, 0.235, 8, 0.3, hell, accent, dunkel);
    bluete(0.76, 0.25, 0.15, 7, 0.4, dunkel, hell, accent);
    bluete(0.26, 0.76, 0.15, 7, 0, dunkel, hell, accent);
    for (const [x, y] of [[0.52, 0.5], [0.02, 0.0], [0.5, 0.02], [0.01, 0.52]]) bluete(x, y, 0.05, 6, x * 3, hell, dunkel, dunkel);
    const soft = lattice(4, 4, r), l = leinen(72);
    weather(g, s, r, 0.06, (u, v) => l(u, v) * (1 + soft(u, v) * 0.04));
  },
  // Foyer: Harlekin-Rauten aus zweierlei Samt, an jeder Ecke ein Messingnagel
  harlekin(g, s, base, accent, r) {
    fill(g, s, base);
    const n = 2, w = s / n;
    g.fillStyle = shade(base, 0.5);
    for (let k = 0; k < n; k++) { const x = (k + 0.5) * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w / 2, s / 2); g.lineTo(x, s); g.lineTo(x - w / 2, s / 2); g.fill(); }
    // Samt: Strich läuft in jeder Raute anders
    const flor = lattice(90, 24, r), soft = lattice(4, 4, r);
    weather(g, s, r, 0.1, (u, v) => {
      const a = Math.abs(((u * n) % 1) - 0.5) * 2, b = Math.abs(v - 0.5) * 2, innen = Math.max(0, 1 - a - b), aussen = Math.max(0, a + b - 1);
      return 0.84 + Math.min(1, Math.max(innen, aussen) * 3) * 0.3 + flor(u, v) * 0.09 + soft(u, v) * 0.06;
    });
    for (const [dicke, col] of [[s / 60, 'rgba(10,4,4,0.6)'], [s / 120, shade(accent, 0.8)]] as const) {
      g.strokeStyle = col; g.lineWidth = Math.max(1, dicke);
      for (let k = -1; k <= n; k++) { const x = (k + 0.5) * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w / 2, s / 2); g.lineTo(x, s); g.lineTo(x - w / 2, s / 2); g.closePath(); g.stroke(); }
    }
    for (let k = 0; k <= n; k++) for (const [x, y] of [[(k + 0.5) * w, 0], [(k + 0.5) * w, s], [k * w, s / 2]]) {
      g.fillStyle = 'rgba(10,4,4,0.6)'; g.beginPath(); g.arc(x, y + s / 200, s / 38, 0, 7); g.fill();
      g.fillStyle = accent; g.beginPath(); g.arc(x, y, s / 48, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,246,214,0.75)'; g.beginPath(); g.arc(x - s / 190, y - s / 170, s / 130, 0, 7); g.fill();
    }
  },
  // Geräuschkammer: Eierkartons, Palette an Palette. Schatten sind gemalt, das Licht kommt von oben
  eierkarton(g, s, base, _a, r) {
    fill(g, s, base);
    const n = 8, fasern = lattice(80, 80, r), soft = lattice(4, 4, r), ton = [1, 0.94, 0.97, 1.02];
    weather(g, s, r, 0.16, (u, v) => {
      const x = (u * n) % 1 - 0.5, y = (v * n) % 1 - 0.5, d = Math.hypot(x, y), spitze = (Math.floor(u * n) + Math.floor(v * n)) % 2 === 0;
      const steil = Math.sin(Math.min(1, d * 2) * Math.PI), k = spitze ? 1 : -1;
      const licht = (-y / (d || 1)) * steil * 0.3 * k + (-x / (d || 1)) * steil * 0.08 * k, tief = spitze ? 0.1 * (1 - d) : -0.34 * Math.max(0, 1 - d * 2);
      const pu = (u * 2) % 1, pv = (v * 2) % 1, rand = Math.min(pu, pv, 1 - pu, 1 - pv) < 0.012 ? 0.45 : 1;
      return (0.86 + licht + tief) * rand * ton[(u * 2 | 0) + (v * 2 | 0) * 2] * (1 + fasern(u, v) * 0.08 + soft(u, v) * 0.06);
    });
  },
  // Schneideraum: Korkplatten, voller Nadelstiche
  kork(g, s, base, accent, r) {
    base = mix(base, '#e4cfa8', 0.66); // Kork ist blasser als jede Farbe der Palette
    fill(g, s, shadeRgb(base, 0.82));
    for (let i = 0; i < 2600; i++) {
      const x = r() * s, y = r() * s, q = s * (0.004 + r() * r() * 0.012), a = r() * 3, e = 0.45 + r() * 0.5;
      g.fillStyle = r() > 0.86 ? shade(accent, 0.7 + r() * 0.5) : shadeRgb(base, 0.66 + r() * 0.62);
      for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) if (x + ox > -q && x + ox < s + q && y + oy > -q && y + oy < s + q) { g.beginPath(); g.ellipse(x + ox, y + oy, q, q * e, a, 0, 7); g.fill(); }
    }
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(12,6,3,0.8)'; g.beginPath(); g.arc(r() * s, r() * s, Math.max(0.8, s / 500), 0, 7); g.fill(); }
    const ton: number[] = []; for (let i = 0; i < 9; i++) ton.push(0.86 + r() * 0.24);
    const soft = lattice(5, 5, r);
    weather(g, s, r, 0.08, (u, v) => {
      const a = (u * 3) % 1, b = (v * 3) % 1, m = Math.min(a, 1 - a, b, 1 - b);
      return ton[Math.floor(u * 3) + Math.floor(v * 3) * 3] * (m < 0.008 ? 0.4 : m < 0.02 ? 1.1 : 1) * (1 + soft(u, v) * 0.06);
    });
  },
  // Schneideraum, eine Wand: Filmstreifen dicht an dicht. Auf jedem Bild steht jemand, auf einem ist er weg
  filmstreifen(g, s, base, accent, r) {
    fill(g, s, shade(base, 0.7));
    const n = 4, w = s / n, m = 6, h = s / m, leer = 13;
    for (let i = 0; i < n; i++) {
      const x = i * w + w * 0.04, b = w * 0.92, versatz = [0, 0.37, 0.71, 0.18][i] * h;
      g.fillStyle = base; g.fillRect(x, 0, b, s);
      g.fillStyle = 'rgba(255,220,160,0.14)'; g.fillRect(x, 0, Math.max(1, s / 400), s);
      for (let k = -1; k < m * 4 + 4; k++) for (const px of [x + b * 0.035, x + b * 0.895]) { g.fillStyle = shade(accent, 0.6); g.beginPath(); g.roundRect(px, versatz % (h / 4) + k * (h / 4) + h * 0.06, b * 0.07, h * 0.12, s / 300); g.fill(); }
      for (let k = -1; k <= m; k++) {
        const y = versatz + k * h, id = i * m + ((k + m) % m), fx = x + b * 0.15, fw = b * 0.7, fh = h * 0.86, t = 0.66 + ((id * 7) % 5) * 0.08;
        const v = g.createLinearGradient(0, y, 0, y + fh); v.addColorStop(0, shade(accent, t * 1.15)); v.addColorStop(1, shade(accent, t * 0.6));
        g.save(); g.beginPath(); g.rect(fx, y, fw, fh); g.clip();
        g.fillStyle = v; g.fillRect(fx, y, fw, fh);
        g.fillStyle = shade(accent, t * 0.42); g.fillRect(fx, y + fh * 0.84, fw, fh);
        if (id !== leer) {
          const cx = fx + fw * (0.5 + (((id * 5) % 7) - 3) * 0.012);
          g.fillStyle = base; g.beginPath(); g.ellipse(cx, y + fh * 0.32, fw * 0.085, fh * 0.115, 0, 0, 7); g.fill();
          g.beginPath(); g.roundRect(cx - fw * 0.15, y + fh * 0.45, fw * 0.3, fh * 0.7, fw * 0.09); g.fill(); g.fillRect(cx - fw * 0.035, y + fh * 0.38, fw * 0.07, fh * 0.12);
        }
        g.restore();
      }
    }
    const kratzer = lattice(120, 3, r);
    weather(g, s, r, 0.09, (u, v) => 1 + Math.max(0, kratzer(u, v) - 0.55) * 0.5);
  },
  // Maske: Scherenschnitte in ovalen Rahmen, alle derselbe Kopf. Einer fehlt
  kamee(g, s, base, accent, r) {
    fill(g, s, base);
    const dunkel = shade(base, 0.45), grund = mix(base, accent, 0.62);
    const rahmen = (x: number, y: number, kopf: boolean): void => rundum(g, s, () => {
      g.translate(x * s, y * s);
      for (const [q, col] of [[1.16, dunkel], [1.09, accent], [0.98, dunkel], [0.94, grund]] as const) { g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, s * 0.128 * q, s * 0.168 * q, 0, 0, 7); g.fill(); }
      if (kopf) { g.beginPath(); g.ellipse(0, 0, s * 0.12, s * 0.158, 0, 0, 7); g.clip(); g.translate(0, s * 0.022); g.scale(s * 0.118, s * 0.128); g.fillStyle = shade(base, 0.3); profil(g); }
    });
    rahmen(0.25, 0.25, true); rahmen(0.75, 0.25, true); rahmen(0, 0.75, true); rahmen(0.5, 0.75, false);
    // Ranken und kleine Rauten dazwischen
    for (const [x, y] of [[0, 0.25], [0.5, 0.25], [0.25, 0.75], [0.75, 0.75]]) rundum(g, s, () => {
      g.translate(x * s, y * s); g.strokeStyle = g.fillStyle = mix(base, accent, 0.4); g.lineWidth = Math.max(1, s / 170);
      for (const a of [-1, 1]) for (const b of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(a * s * 0.01, b * s * 0.09, a * s * 0.085, b * s * 0.1, a * s * 0.07, b * s * 0.155); g.stroke(); g.beginPath(); g.arc(a * s * 0.07, b * s * 0.16, s * 0.011, 0, 7); g.fill(); }
      g.beginPath(); g.moveTo(0, -s * 0.035); g.lineTo(s * 0.02, 0); g.lineTo(0, s * 0.035); g.lineTo(-s * 0.02, 0); g.fill();
    });
    const soft = lattice(4, 4, r), l = leinen(72);
    weather(g, s, r, 0.06, (u, v) => l(u, v) * (1 + soft(u, v) * 0.05));
  },
  // Lager: Trapezblech, verschraubt, an den Stößen läuft Rost herunter
  blech(g, s, base, accent, r) {
    fill(g, s, base);
    const n = 8, soft = lattice(5, 5, r), lauf = lattice(48, 3, r), kratz = lattice(90, 40, r);
    weather(g, s, r, 0.06, (u, v) => {
      const x = (u * n) % 1, f = x < 0.42 ? 1.08 : x < 0.52 ? 0.62 : x < 0.88 ? 0.8 : 1.3;
      return f * (1 + soft(u, v) * 0.08 + lerpAbs(kratz(u, v)) * 0.03);
    });
    const img = g.getImageData(0, 0, s, s), d = img.data, rost = rgbOf(accent);
    for (let y = 0, i = 0; y < s; y++) for (let x = 0; x < s; x++, i += 4) {
      const v = y / s, k = Math.min(0.75, Math.max(0, lauf(x / s, 0.2) + 0.15) * Math.exp(-v * 4.2) * 1.3);
      for (let c = 0; c < 3; c++) d[i + c] += (rost[c] * 0.6 - d[i + c]) * k;
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 0, s, Math.max(1, s / 150));
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(0, s - Math.max(1, s / 200), s, Math.max(1, s / 200));
    for (let k = 0; k < n; k++) {
      const x = ((k + 0.21) / n) * s, y = s * 0.035;
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.arc(x, y + s / 300, s / 105, 0, 7); g.fill();
      g.fillStyle = shade(accent, 0.75); g.beginPath(); g.arc(x, y, s / 130, 0, 7); g.fill();
    }
  },
  // Kulisse 0417: Raufaser, überstrichen. Die Wand, die jeder von zu Hause kennt
  raufaser(g, s, base, _a, r) {
    fill(g, s, base);
    g.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      const x = r() * s, y = r() * s, l = s * (0.004 + r() * r() * 0.022), a = r() * Math.PI, w = s * (0.003 + r() * 0.004), dx = Math.cos(a) * l, dy = Math.sin(a) * l;
      for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
        if (x + ox < -l * 2 || x + ox > s + l * 2 || y + oy < -l * 2 || y + oy > s + l * 2) continue;
        for (const [v, col] of [[w * 0.7, shade(base, 0.62)], [-w * 0.45, shade(base, 1.32)], [0, shade(base, 1.06)]] as const) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x + ox - dx, y + oy - dy + v); g.lineTo(x + ox + dx, y + oy + dy + v); g.stroke(); }
      }
    }
    const soft = lattice(4, 4, r);
    weather(g, s, r, 0.05, (u, v) => 1 + soft(u, v) * 0.04);
  },
};
