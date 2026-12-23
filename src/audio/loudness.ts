/**
 * Gleicht unterschiedlich laut aufgenommene Stimmen an. Gemessen wird die empfundene Lautheit (nach ITU-R BS.1770, Pausen
 * zählen nicht mit) so, wie die Zeile durch die Klangfarbe der Figur klingt. Das passiert beim Laden, deshalb gilt es von
 * selbst auch für neue Aufnahmen.
 */
type Coef = [number, number, number, number, number];

function shelfAndCut(sr: number): Coef[] {
  let k = Math.tan((Math.PI * 1681.97) / sr);
  const q = 0.7072, vh = 10 ** (4 / 20), vb = vh ** 0.4997;
  let a0 = 1 + k / q + k * k;
  const shelf: Coef = [(vh + (vb * k) / q + k * k) / a0, (2 * (k * k - vh)) / a0, (vh - (vb * k) / q + k * k) / a0, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0];
  k = Math.tan((Math.PI * 38.14) / sr); a0 = 1 + k / 0.5 + k * k;
  return [shelf, [1, -2, 1, (2 * (k * k - 1)) / a0, (1 - k / 0.5 + k * k) / a0]];
}
/** Wie BiquadFilterNode: `q` in dB, 1 ist dort die Voreinstellung. */
function pass(type: 'low' | 'high', f: number, sr: number, q = 1): Coef {
  const w = (2 * Math.PI * Math.min(f, sr * 0.49)) / sr, al = Math.sin(w) / (2 * 10 ** (q / 20)), c = Math.cos(w), a0 = 1 + al;
  const b = type === 'low' ? (1 - c) / 2 : (1 + c) / 2;
  return [b / a0, (type === 'low' ? 2 * b : -2 * b) / a0, b / a0, (-2 * c) / a0, (1 - al) / a0];
}

/** Lautheit in LUFS. `band`: Hoch- und Tiefpass der Klangfarbe. Stille liefert -70. */
export function loudness(data: Float32Array, sampleRate: number, band?: { lo: number; hi: number }): number {
  // Halbe Abtastrate genügt für Sprache und spart die halbe Zeit
  const step = sampleRate >= 32000 ? 2 : 1, sr = sampleRate / step;
  const chain = shelfAndCut(sr);
  if (band) chain.push(pass('high', band.lo, sr), pass('low', band.hi, sr));
  const z = chain.map(() => [0, 0]);
  const hop = Math.round(sr * 0.1), sums: number[] = [];
  let e = 0, n = 0;
  for (let i = 0; i + step <= data.length; i += step) {
    let x = step === 2 ? (data[i] + data[i + 1]) / 2 : data[i];
    for (let s = 0; s < chain.length; s++) {
      const c = chain[s], m = z[s], y = c[0] * x + m[0];
      m[0] = c[1] * x - c[3] * y + m[1];
      m[1] = c[2] * x - c[4] * y;
      x = y;
    }
    e += x * x;
    if (++n === hop) { sums.push(e / hop); e = 0; n = 0; }
  }
  if (n > hop / 4) sums.push(e / n);
  const db = (p: number): number => -0.691 + 10 * Math.log10(p + 1e-12);
  const mean = (a: number[]): number => a.reduce((s, v) => s + v, 0) / (a.length || 1);
  // Blöcke von 0,4 s; erst ganz Stilles weg, dann alles, was 10 dB unter dem Rest liegt
  const wide = Math.min(4, sums.length);
  const blocks = sums.slice(0, Math.max(0, sums.length - wide + 1)).map((_, i) => mean(sums.slice(i, i + wide))).filter((p) => db(p) > -70);
  if (!blocks.length) return -70;
  const gate = db(mean(blocks)) - 10;
  return db(mean(blocks.filter((p) => db(p) >= gate)));
}

/** So viel vom Abstand zum Ziel wird ausgeglichen: Geflüstertes bleibt eine Spur leiser als Gesprochenes. */
const EVEN = 0.85;
/** Verstärkung (Faktor), die eine Aufnahme auf ihr Ziel bringt. */
export function levelTo(target: number, measured: number): number {
  if (measured <= -60) return 1;
  return 10 ** (Math.min(14, Math.max(-12, (target - measured) * EVEN)) / 20);
}
