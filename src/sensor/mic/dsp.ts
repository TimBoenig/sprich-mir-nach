export const toDb = (lin: number) => 20 * Math.log10(Math.max(lin, 1e-7));
export const fromDb = (db: number) => Math.pow(10, db / 20);
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** RMS und Peak nach Abzug des Gleichanteils (DC). */
export function levelStats(x: Float32Array): { rms: number; peak: number; mean: number; zcr: number } {
  const n = x.length;
  let s = 0;
  for (let i = 0; i < n; i++) s += x[i];
  const mean = s / n;
  let e = 0, peak = 0, z = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const v = x[i] - mean;
    e += v * v;
    const a = Math.abs(x[i]);
    if (a > peak) peak = a;
    if (i > 0 && (v >= 0) !== (prev >= 0)) z++;
    prev = v;
  }
  return { rms: Math.sqrt(e / n), peak, mean, zcr: z / n };
}

/** Mittelt je `factor` Samples (grobe Dezimierung, reicht für Stimmhaftigkeit). */
export function decimate(x: Float32Array, factor: number): Float32Array {
  if (factor <= 1) return x;
  const n = Math.floor(x.length / factor);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < factor; j++) s += x[i * factor + j];
    out[i] = s / factor;
  }
  return out;
}

/** Normierte Autokorrelation: Stärke 0..1 und Grundfrequenz (parabolisch interpoliert, Oktavfehler gedämpft). */
export function voicing(x: Float32Array, sr: number, fmin = 58, fmax = 620): { strength: number; f0: number | null } {
  const n = x.length;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += x[i];
  mean /= n;
  const lagMin = Math.floor(sr / fmax), lagMax = Math.min(Math.floor(sr / fmin), n >> 1);
  let e0 = 0;
  for (let i = 0; i < n; i++) e0 += (x[i] - mean) * (x[i] - mean);
  if (e0 < 1e-14) return { strength: 0, f0: null };
  const r = new Float32Array(lagMax + 2);
  let best = 0;
  for (let lag = Math.max(1, lagMin - 1); lag <= lagMax + 1; lag++) {
    let c = 0, e1 = 0, e2 = 0;
    for (let i = 0; i + lag < n; i++) {
      const a = x[i] - mean, b = x[i + lag] - mean;
      c += a * b; e1 += a * a; e2 += b * b;
    }
    r[lag] = c / Math.sqrt(e1 * e2 + 1e-18);
    if (lag >= lagMin && lag <= lagMax && r[lag] > best) best = r[lag];
  }
  if (best <= 0) return { strength: 0, f0: null };
  // kleinster lokaler Gipfel nahe am Maximum (gegen Oktav-Fehler)
  let lag = 0;
  for (let l = lagMin; l <= lagMax; l++) if (r[l] >= 0.9 * best && r[l] >= r[l - 1] && r[l] >= r[l + 1]) { lag = l; break; }
  if (!lag) return { strength: clamp(best, 0, 1), f0: null };
  const y0 = r[lag - 1], y1 = r[lag], y2 = r[lag + 1], d = y0 - 2 * y1 + y2;
  const off = d !== 0 ? clamp(0.5 * (y0 - y2) / d, -1, 1) : 0;
  return { strength: clamp(best, 0, 1), f0: sr / (lag + off) };
}

export function percentile(values: number[], p: number): number {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  return s[clamp(Math.round((s.length - 1) * p), 0, s.length - 1)];
}

/** Verschiebt `st` um ganze Oktaven in die Nähe von `ref`, wenn die Messung eine Oktave danebenlag. */
export function foldOctave(st: number, ref: number): number {
  const k = Math.round((st - ref) / 12);
  return k !== 0 && Math.abs(st - ref - 12 * k) < 1.5 ? st - 12 * k : st;
}

/**
 * Hochpass für die Pegelmessung (2. Ordnung, läuft über die Tonstücke hinweg weiter). Netzbrummen, Trittschall und das Wummern von
 * Lüftern liegen darunter, von einer Stimme bleibt fast alles.
 */
export class HighPass {
  private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0; private sr = 0;
  private b0 = 1; private b1 = 0; private a1 = 0; private a2 = 0;
  constructor(private hz = 110) {}
  run(x: Float32Array, sr: number): Float32Array {
    if (sr !== this.sr) {
      this.sr = sr;
      const w = (2 * Math.PI * this.hz) / sr, c = Math.cos(w), a = Math.sin(w) / Math.SQRT2, a0 = 1 + a;
      this.b0 = (1 + c) / 2 / a0; this.b1 = -(1 + c) / a0; this.a1 = (-2 * c) / a0; this.a2 = (1 - a) / a0;
      // Erstes Tonstück: ein Gleichanteil des Mikrofons soll keinen Einschaltknack ergeben.
      this.x1 = this.x2 = x[0] ?? 0; this.y1 = this.y2 = 0;
    }
    const y = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) {
      const v = this.b0 * (x[i] + this.x2) + this.b1 * this.x1 - this.a1 * this.y1 - this.a2 * this.y2;
      this.x2 = this.x1; this.x1 = x[i]; this.y2 = this.y1; this.y1 = Math.abs(v) < 1e-12 ? 0 : v; y[i] = this.y1;
    }
    return y;
  }
}
