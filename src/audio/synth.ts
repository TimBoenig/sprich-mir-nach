// Kleine Synthese-Helfer für alles, was zur Laufzeit erzeugt wird. Aufnahmen: samples.ts.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const chance = (p: number) => Math.random() < p;
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const dbToGain = (db: number) => Math.pow(10, db / 20);

export type NoiseKind = 'white' | 'pink' | 'brown';

const noiseCache = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();

export function noiseBuffer(ctx: BaseAudioContext, kind: NoiseKind = 'white', seconds = 3): AudioBuffer {
  let m = noiseCache.get(ctx);
  if (!m) {
    m = new Map();
    noiseCache.set(ctx, m);
  }
  const key = kind + seconds;
  const hit = m.get(key);
  if (hit) return hit;
  const n = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  if (kind === 'white') {
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  } else if (kind === 'pink') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  } else {
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  // Schleifennaht glätten
  const f = Math.min(256, n >> 3);
  for (let i = 0; i < f; i++) {
    const a = i / f;
    d[n - f + i] = d[n - f + i] * (1 - a) + d[i] * a;
  }
  m.set(key, buf);
  return buf;
}

export function noiseSource(ctx: BaseAudioContext, kind: NoiseKind = 'white', loop = true): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx, kind);
  s.loop = loop;
  if (loop) s.loopStart = 0;
  return s;
}

export interface ToneOpts {
  type?: OscillatorType;
  freq: number;
  freqEnd?: number;
  /** Startzeit in AudioContext-Sekunden */
  t?: number;
  dur: number;
  gain?: number;
  attack?: number;
  release?: number;
  detune?: number;
  /** exponentieller Abfall statt Halten */
  decay?: boolean;
}

/** Einzelner Ton mit Hüllkurve; räumt sich selbst auf. */
export function tone(ctx: BaseAudioContext, dest: AudioNode, o: ToneOpts): OscillatorNode {
  const t = o.t ?? ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t);
  if (o.freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqEnd), t + o.dur);
  if (o.detune) osc.detune.value = o.detune;
  const peak = o.gain ?? 0.2;
  const a = o.attack ?? 0.005;
  const r = o.release ?? 0.05;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  if (o.decay) g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  else {
    g.gain.setValueAtTime(peak, Math.max(t + a, t + o.dur - r));
    g.gain.linearRampToValueAtTime(0.0001, t + o.dur);
  }
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + o.dur + 0.05);
  osc.onended = () => {
    osc.disconnect();
    g.disconnect();
  };
  return osc;
}

export interface NoiseOpts {
  kind?: NoiseKind;
  t?: number;
  dur: number;
  gain?: number;
  attack?: number;
  filter?: BiquadFilterType;
  freq?: number;
  freqEnd?: number;
  q?: number;
  decay?: boolean;
}

export function noiseBurst(ctx: BaseAudioContext, dest: AudioNode, o: NoiseOpts): void {
  const t = o.t ?? ctx.currentTime;
  const src = noiseSource(ctx, o.kind ?? 'white', true);
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  f.type = o.filter ?? 'lowpass';
  f.frequency.setValueAtTime(o.freq ?? 2000, t);
  if (o.freqEnd !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t + o.dur);
  f.Q.value = o.q ?? 0.7;
  const a = o.attack ?? 0.003;
  const peak = o.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  if (o.decay === false) g.gain.setValueAtTime(peak, t + o.dur - 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t, Math.random() * 2);
  src.stop(t + o.dur + 0.05);
  src.onended = () => {
    src.disconnect();
    f.disconnect();
    g.disconnect();
  };
}

/**
 * Synthetischer Raumhall: erst einzelne Rückwürfe der Wände (`size` = Weg zur nächsten in Metern), dann dichter Nachhall,
 * der von oben her stumpf wird. Links und rechts sind verschieden, damit der Raum um einen herum steht.
 */
export function makeImpulse(ctx: BaseAudioContext, o: { seconds: number; damping: number; size: number }): AudioBuffer {
  const { seconds, damping, size } = o, sr = ctx.sampleRate;
  const first = (2 * size) / 343, n = Math.floor(sr * (seconds + first));
  const buf = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    const pd = Math.floor(first * sr);
    for (let i = pd; i < n; i++) {
      const t = (i - pd) / sr, u = t / seconds;
      // Der Nachhall baut sich auf, statt sofort voll da zu sein
      const env = Math.pow(1 - u, 3) * Math.exp(-t * 2) * Math.min(1, 0.25 + t / (first * 3 + 0.004));
      const k = clamp(0.95 - damping * 0.9 * (u + 0.2), 0.05, 0.95);
      lp = lp * k + (Math.random() * 2 - 1) * (1 - k);
      d[i] = lp * env * 2.2;
    }
    // Wände, Decke, Boden, Ecken: je Rückwurf ein kurzer, mit jedem Meter stumpferer Stoß
    for (let r = 0; r < 9; r++) {
      const at = Math.floor(first * (1 + r * 0.43 + 0.21 * Math.random()) * sr);
      const w = 2 + Math.floor((1.2 - damping) < 0.5 ? 14 : 5) + r * 2;
      const g = (r % 2 ? -1 : 1) * 1.1 * Math.pow(1 - damping * 0.35, r) / (1 + r * 0.6);
      for (let j = 0; j < w && at + j < n; j++) d[at + j] += (g * Math.sin((Math.PI * (j + 0.5)) / w)) / Math.sqrt(w);
    }
  }
  return buf;
}

/** Weiche Sättigung, für Verzerrung bei Schocks. */
export function makeCurve(amount = 40): Float32Array<ArrayBuffer> {
  const n = 1024;
  const c = new Float32Array(n) as Float32Array<ArrayBuffer>;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return c;
}

/** Vokal-Formanten (F1, F2, F3) in Hz. */
export const VOWELS: Record<string, [number, number, number]> = {
  a: [800, 1150, 2900],
  e: [400, 1600, 2700],
  i: [350, 2300, 3000],
  o: [450, 800, 2830],
  u: [325, 700, 2530],
};
