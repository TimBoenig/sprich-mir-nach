import { clamp } from './dsp';
import { fft, VOICE_BANDS } from './evidence';

/** So schnell wandert der gelernte Klang des Raums (dB je Sekunde). Langsamer als ein Satz, schneller als ein Lüfter, der hochdreht. */
const LEARN_DB_S = 4, LEARN_FAST = 40;
/** So lange pegelt es sich am Anfang schnell ein. */
const FAST_S = 1.5;
/** So viel mehr als den gelernten Klang zieht die Stimmprobe ab: Rauschen schwankt um seinen Mittelwert. */
const OVER = 3;
/** Von einem Band bleibt nach dem Abzug mindestens dieser Teil des Raums, sonst schwankt die Klangfarbe von selbst. */
const REST = 0.5;

export interface ClearFrame {
  /** So weit ragt der deutlichste Teil des Klangs über den Raum (dB). */
  rel: number;
  voicing: number; f0: number | null;
  /** Klangfarbe ohne den Raum (dB, Mittel 0) und Anteil über 300 Hz. */
  bands: number[]; above300: number;
}

/**
 * Hört am gelernten Klang des Raums vorbei. Ein Lüfter ist vor allem tief, Netzbrummen sitzt auf wenigen festen Tönen:
 * Geflüstertes oder leise Gesagtes ragt in anderen Tonlagen heraus, auch wenn es insgesamt nicht lauter ist als der Raum.
 */
export class ClearHearing {
  private low = new Learned(); private wide = new Learned();
  private bandsN: number[] = [];
  private age = 0;

  reset() { this.low = new Learned(); this.wide = new Learned(); this.bandsN = []; this.age = 0; }

  /** `voice`: letzte 43 ms bei 12 kHz (für den Grundton), `x`: das Tonstück selbst. `hold`: Der Spieler hält gerade einen Ton. */
  push(x: Float32Array, sr: number, voice: Float32Array, vsr: number, dt: number, hold: boolean): ClearFrame {
    this.age += dt;
    const step = this.age < FAST_S ? LEARN_FAST * dt : hold ? 0 : LEARN_DB_S * dt;
    const n = 2 ** Math.floor(Math.log2(x.length)), P = power(x.subarray(x.length - n), n);
    const hz = sr / n, bands: number[] = [];
    const sum = (a: Float64Array, lo: number, hi: number) => { let p = 0; for (let i = Math.max(1, Math.ceil(lo / hz)); i < Math.min(n / 2, hi / hz); i++) p += a[i]; return p + 1e-14; };
    let rel = 0;
    for (let k = 0; k + 1 < VOICE_BANDS.length && VOICE_BANDS[k + 1] <= sr / 2; k++) {
      const p = sum(P, VOICE_BANDS[k], VOICE_BANDS[k + 1]), d = db(p);
      const N = (this.bandsN[k] = track(this.bandsN[k], d, step));
      rel = Math.max(rel, d - N);
      const room = 10 ** (N / 10);
      bands.push(db(Math.max(p - room, REST * room)));
    }
    const mean = bands.reduce((a, b) => a + b, 0) / Math.max(1, bands.length);
    const W = this.wide.without(P, step, 1);
    const above300 = db(sum(W, 300, 8000) / sum(W, 60, 8000));

    // Grundton aus dem, was vom Klang nach Abzug des Raums übrig bleibt (Autokorrelation über das Spektrum).
    const m = voice.length * 2, V = power(voice, m);
    const room = this.low.level(), rest = this.low.without(V, step, OVER);
    let left = 0; for (let i = 1; i < m / 2; i++) left += rest[i];
    const vrel = db(1 + left / Math.max(room, 1e-14));
    const v = vrel > 3 ? pitch(rest, m, vsr) : { strength: 0, f0: null };
    return { rel: Math.max(rel, vrel), voicing: v.strength, f0: v.f0, bands: bands.map((b) => b - mean), above300 };
  }
}

const db = (p: number) => 10 * Math.log10(p);
/** Wandernder Mittelwert (Median) in dB: Kurze laute Stellen verschieben ihn kaum. */
const track = (was: number | undefined, now: number, step: number): number => (was === undefined ? now : was + clamp(now - was, -step, step));

/** Gelernter Raum je Tonlage. */
class Learned {
  private N: Float64Array | null = null;
  private sum = 0;
  level(): number { return this.sum; }
  /** Zieht das `over`-Fache des Raums ab und lernt weiter. */
  without(P: Float64Array, step: number, over: number): Float64Array {
    const half = P.length / 2, out = new Float64Array(P.length);
    if (!this.N || this.N.length !== half) { this.N = new Float64Array(half); for (let i = 0; i < half; i++) this.N[i] = db(P[i] + 1e-14); }
    this.sum = 0;
    for (let i = 1; i < half; i++) {
      const N = (this.N[i] = track(this.N[i], db(P[i] + 1e-14), step)), room = 10 ** (N / 10);
      this.sum += room;
      out[i] = Math.max(0, P[i] - over * room);
    }
    return out;
  }
}

function power(x: Float32Array, n: number): Float64Array {
  const re = new Float64Array(n), im = new Float64Array(n), L = x.length;
  for (let i = 0; i < L; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / L));
  fft(re, im);
  for (let i = 0; i < n; i++) re[i] = re[i] * re[i] + im[i] * im[i];
  return re;
}

const winAcf = new Map<number, Float64Array>();
/** Autokorrelation des Fensters selbst, um deren Abfall herauszurechnen. */
function windowAcf(n: number): Float64Array {
  let w = winAcf.get(n);
  if (!w) { w = acf(power(new Float32Array(n / 2).fill(1), n), n); winAcf.set(n, w); }
  return w;
}
function acf(P: Float64Array, n: number): Float64Array {
  const re = new Float64Array(n), im = new Float64Array(n);
  re[0] = P[0]; for (let i = 1; i < n / 2; i++) re[i] = re[n - i] = P[i];
  fft(re, im);
  const r0 = re[0] || 1; for (let i = 0; i < n; i++) re[i] /= r0;
  return re;
}
function pitch(P: Float64Array, n: number, sr: number, fmin = 70, fmax = 500): { strength: number; f0: number | null } {
  const r = acf(P, n), w = windowAcf(n), at = (l: number) => r[l] / Math.max(w[l], 0.15);
  const a = Math.floor(sr / fmax), b = Math.min(Math.floor(sr / fmin), n / 2 - 2);
  let best = 0; for (let l = a; l <= b; l++) best = Math.max(best, at(l));
  for (let l = a; l <= b; l++) {
    const y1 = at(l); if (y1 < 0.9 * best) continue;
    const y0 = at(l - 1), y2 = at(l + 1); if (y1 < y0 || y1 < y2) continue;
    const d = y0 - 2 * y1 + y2;
    return { strength: clamp(y1, 0, 1), f0: sr / (l + (d ? clamp((0.5 * (y0 - y2)) / d, -1, 1) : 0)) };
  }
  return { strength: 0, f0: null };
}
