/**
 * Lippen zu gesprochenem Text, reine Rechnung (tests/lippen.test.ts).
 * Aus den Buchstaben einer Zeile wird eine Folge von Mundbildern. Wo die Aufnahme gerade ist, sagt der Ton (`Speech.lippen`):
 * Er zählt nur die Zeit, in der wirklich etwas zu hören ist. Pausen in der Aufnahme schließen den Mund deshalb von selbst.
 */
export interface Mundbild {
  /** Kiefer 0 bis 1. */
  auf: number;
  /** Lippen vorgeschoben (O, U). */
  rund: number;
  /** Mundwinkel auseinander (E, I). */
  breit: number;
}
/** `bis`: Anteil der Zeile, bis zu dem dieses Mundbild gilt. */
export interface Laut extends Mundbild { bis: number }

const bild = (auf: number, rund = 0, breit = 0): Mundbild => ({ auf, rund, breit });
/** Vokale dauern länger als Konsonanten. */
const LAUTE: Record<string, [number, Mundbild]> = {
  a: [1.5, bild(1)], ä: [1.4, bild(0.75, 0, 0.35)], e: [1.1, bild(0.5, 0, 0.45)], i: [1.1, bild(0.3, 0, 0.7)], y: [1.1, bild(0.3, 0.6)],
  o: [1.4, bild(0.65, 0.75)], ö: [1.3, bild(0.5, 0.8)], u: [1.3, bild(0.32, 1)], ü: [1.2, bild(0.28, 0.95)],
  m: [0.9, bild(0)], b: [0.7, bild(0)], p: [0.7, bild(0)], f: [0.8, bild(0.08, 0, 0.1)], v: [0.8, bild(0.08, 0, 0.1)], w: [0.8, bild(0.12, 0.35)],
  l: [0.7, bild(0.35)], r: [0.6, bild(0.3, 0.15)], h: [0.4, bild(0.45)], j: [0.6, bild(0.2, 0, 0.4)],
};
const SONST: [number, Mundbild] = [0.6, bild(0.18, 0, 0.15)];

/** Mundbilder einer Zeile. Was in eckigen Klammern steht, spricht niemand (docs/voices.md). */
export function mundfolge(text: string): Laut[] {
  const roh: [number, Mundbild][] = [];
  const t = text.replace(/\[[^\]]*\]/g, ' ').toLowerCase().normalize('NFC');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    // „sch“, „ch“ und Dehnungen sind ein Laut
    if (c === 'c' && t[i + 1] === 'h') { roh.push([0.8, bild(0.2, t[i - 1] === 's' ? 0.6 : 0.1)]); i++; continue; }
    if (/\p{L}/u.test(c)) { if (c !== t[i - 1]) roh.push(LAUTE[c] ?? SONST); } else if (/\d/.test(c)) roh.push([1.2, bild(0.6, 0.2)], SONST);
  }
  const summe = roh.reduce((a, [d]) => a + d, 0);
  let bis = 0;
  return roh.map(([d, m]) => ({ ...m, bis: (bis += d / summe) }));
}

/** Mundbild an der Stelle `u` (0 bis 1). Nachbarn mischen sich: Der Mund ist schon halb beim nächsten Laut. */
export function mundBei(folge: readonly Laut[], u: number, out: Mundbild): Mundbild {
  out.auf = out.rund = out.breit = 0;
  if (!folge.length || u < 0 || u >= 1) return out;
  let a = 0, b = folge.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (folge[m].bis > u) b = m; else a = m + 1; }
  const l = folge[a], von = a ? folge[a - 1].bis : 0, k = (u - von) / Math.max(1e-6, l.bis - von), n = folge[k < 0.5 ? Math.max(0, a - 1) : Math.min(folge.length - 1, a + 1)], w = Math.abs(k - 0.5);
  out.auf = l.auf + (n.auf - l.auf) * w; out.rund = l.rund + (n.rund - l.rund) * w; out.breit = l.breit + (n.breit - l.breit) * w;
  return out;
}

/** Hüllkurve einer Aufnahme: wie laut (0 bis 1) und der Wievielte Teil des Gesprochenen schon vorbei ist, je `SCHRITT` Sekunden. */
export interface Huelle { pegel: Float32Array; weg: Float32Array }
export const SCHRITT = 1 / 60;
export function huelle(samples: Float32Array, rate: number): Huelle {
  const n = Math.max(1, Math.ceil(samples.length / rate / SCHRITT)), pegel = new Float32Array(n), weg = new Float32Array(n), breit = rate * SCHRITT;
  let spitze = 0;
  for (let i = 0; i < n; i++) {
    // Jeder vierte Wert genügt
    const von = Math.floor(i * breit), bis = Math.min(samples.length, Math.floor((i + 1) * breit));
    let q = 0, z = 0;
    for (let k = von; k < bis; k += 4) { q += samples[k] * samples[k]; z++; }
    pegel[i] = Math.sqrt(q / Math.max(1, z));
  }
  // Das 95. Hundertstel statt der Spitze, ein Knacken soll den Rest nicht leise machen
  spitze = Float32Array.from(pegel).sort()[Math.floor(n * 0.95)] || 1e-6;
  let summe = 0;
  for (let i = 0; i < n; i++) { pegel[i] = Math.min(1, pegel[i] / spitze); if (pegel[i] > 0.12) summe += 1; weg[i] = summe; }
  if (summe) for (let i = 0; i < n; i++) weg[i] /= summe;
  return { pegel, weg };
}
export interface Lippen { /** Stelle im Text, 0 bis 1. */ u: number; /** Lautstärke 0 bis 1. */ pegel: number }
export function huelleBei(h: Huelle, t: number): Lippen {
  const i = Math.floor(t / SCHRITT);
  return i < 0 || i >= h.pegel.length ? { u: i < 0 ? 0 : 1, pegel: 0 } : { u: h.weg[i], pegel: h.pegel[i] };
}
