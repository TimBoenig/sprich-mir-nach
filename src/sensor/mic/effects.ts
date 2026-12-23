import { clamp } from './dsp';

/** Verfremdungen für aufgenommene Spielerstimme. Alles reine Funktionen auf Float32Array (mono). */
export const reverse = (x: Float32Array) => Float32Array.from(x).reverse();

/** Wiedergabe-Rate ändern (Tonhöhe + Dauer): ratio<1 tiefer/langsamer (Dämon), >1 höher (Kind). */
export function resample(x: Float32Array, ratio: number): Float32Array {
  const n = Math.max(1, Math.floor(x.length / ratio)), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = i * ratio, k = Math.floor(p), f = p - k; out[i] = (x[k] ?? 0) * (1 - f) + (x[k + 1] ?? x[k] ?? 0) * f; }
  return out;
}

export function ringMod(x: Float32Array, sr: number, hz = 55): Float32Array {
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i] * Math.sin((2 * Math.PI * hz * i) / sr);
  return out;
}

/** Kurze Scheibe stottert (`repeats`× wiederholt). */
export function stutter(x: Float32Array, sr: number, at = 0.4, sliceMs = 90, repeats = 5): Float32Array {
  const s = Math.floor(sr * sliceMs / 1000), a = clamp(Math.floor(x.length * at), 0, Math.max(0, x.length - s));
  const slice = x.subarray(a, a + s), out = new Float32Array(a + s * repeats + (x.length - a - s));
  out.set(x.subarray(0, a));
  for (let r = 0; r < repeats; r++) out.set(slice, a + r * s);
  out.set(x.subarray(a + s), a + s * repeats);
  return out;
}

/** Stimme als Flüstern: Vorzeichen zufällig umdrehen zerstört die Tonhöhe, Hüllkurve bleibt. */
export function whisperize(x: Float32Array, seed = 7): Float32Array {
  let s = seed >>> 0; const out = new Float32Array(x.length);
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < x.length; i++) out[i] = rnd() < 0.5 ? -x[i] : x[i];
  return out;
}

/** Echo/Hall-artige Überlagerung: mischt verzögerte Kopien dazu. */
export function echo(x: Float32Array, sr: number, delayS = 0.23, gain = 0.5, taps = 4): Float32Array {
  const d = Math.floor(sr * delayS), out = new Float32Array(x.length + d * taps);
  out.set(x);
  for (let t = 1; t <= taps; t++) for (let i = 0; i < x.length; i++) out[i + d * t] += x[i] * Math.pow(gain, t);
  return out;
}

export function bitcrush(x: Float32Array, bits = 5, hold = 4): Float32Array {
  const lv = Math.pow(2, bits), out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = i % hold === 0 ? Math.round(x[i] * lv) / lv : out[i - 1];
  return out;
}

export type EffectName = 'reverse' | 'demon' | 'child' | 'ring' | 'stutter' | 'whisper' | 'echo' | 'crush';
export function applyEffect(name: EffectName, x: Float32Array, sr: number): Float32Array {
  switch (name) {
    case 'reverse': return reverse(x);
    case 'demon': return echo(resample(x, 0.62), sr, 0.17, 0.4, 3);
    case 'child': return resample(x, 1.55);
    case 'ring': return ringMod(x, sr, 48);
    case 'stutter': return stutter(x, sr);
    case 'whisper': return whisperize(x);
    case 'echo': return echo(x, sr);
    case 'crush': return bitcrush(x);
  }
}

/** Spielt Samples über WebAudio ab (nur Browser). pan -1..1 für „hinter dir“-Effekte. */
export function playSamples(ctx: AudioContext, x: Float32Array, sr: number, o: { gain?: number; pan?: number; destination?: AudioNode } = {}) {
  const buf = ctx.createBuffer(1, x.length, sr); buf.copyToChannel(x as Float32Array<ArrayBuffer>, 0);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g = ctx.createGain(); g.gain.value = o.gain ?? 1;
  const p = ctx.createStereoPanner(); p.pan.value = o.pan ?? 0;
  src.connect(g).connect(p).connect(o.destination ?? ctx.destination);
  src.start();
  return src;
}

/**
 * Dieselbe Aufnahme, nur ängstlicher. `amount` 0 (unverändert) bis 1 (Panik). Bis etwa 0,3 fällt es ohne Vergleich kaum auf:
 * etwas höher und schneller, ein Zittern von 8,5 Hz, ein Hochziehen am Satzanfang. Darüber kommen Beben und Atem dazu.
 */
export function fear(x: Float32Array, sr: number, amount: number, seed = 11): Float32Array {
  const a = clamp(amount, 0, 1);
  if (a <= 0 || !x.length) return Float32Array.from(x);
  let s = seed >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const lift = 100 * a + 160 * a ** 3, shiver = 22 * a + 55 * a ** 3, start = 90 * a, sway = 25 * a;
  const quake = 0.18 * a + 0.4 * a ** 3, air = Math.max(0, a - 0.45) * 0.5;
  const out = new Float32Array(x.length); // schneller heißt nie länger
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const gate = peak * 0.06;
  let pos = 0, n = 0, since = 0, quiet = 1, env = 0, last = 0;
  while (pos < x.length - 1 && n < out.length) {
    const k = Math.floor(pos), v = x[k] + (x[k + 1] - x[k]) * (pos - k), t = n / sr;
    env += (Math.abs(v) - env) * (Math.abs(v) > env ? 0.02 : 0.0004);
    if (env > gate) { if (quiet > 0.12) since = 0; quiet = 0; } else quiet += 1 / sr;
    since += 1 / sr;
    const cents = lift + shiver * Math.sin(2 * Math.PI * 8.5 * t) + sway * Math.sin(2 * Math.PI * 1.3 * t + 1) + start * Math.exp(-since / 0.18);
    const noise = rnd() * 2 - 1, breath = (noise - last) * env * air;
    last = noise;
    out[n++] = v * (1 - quake * (0.5 + 0.5 * Math.sin(2 * Math.PI * 6.1 * t))) + breath;
    pos += Math.pow(2, cents / 1200);
  }
  return out.slice(0, n);
}
