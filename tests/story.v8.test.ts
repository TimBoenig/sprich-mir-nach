import { describe, expect, it } from 'vitest';
import { MicAnalyzer, Synth } from '../src/sensor/mic';
import { fear } from '../src/sensor/mic/effects';
import { fearFor, TOP } from '../src/story/extras/angst';
import { PHASE_ORDER } from '../src/story/extras/order';
import { outline, readout } from '../src/story/extras/regler';
import { decayWord, NEED, snip, splitWords, WordCounter } from '../src/story/extras/wort';

const SR = 48000, N = 1024;
const next = (id: string) => PHASE_ORDER[PHASE_ORDER.indexOf(id as never) + 1];

/** Ein kurzes, monotones Wort: Grundton mit Obertönen, 0,24 s. */
function word(db: number, f0 = 130): Float32Array {
  const x = new Float32Array(Math.round(SR * 0.24)), g = 10 ** (db / 20);
  for (let i = 0; i < x.length; i++) {
    const env = Math.min(1, i / 700, (x.length - i) / 1500);
    for (let h = 1; h <= 8; h++) x[i] += (g * env * Math.sin((2 * Math.PI * f0 * h * i) / SR)) / h;
  }
  return x;
}
function count(signal: Float32Array): number {
  const s = new Synth(SR, 5), a = new MicAnalyzer(), c = new WordCounter();
  for (let o = 0, t = 0; o + N <= signal.length; o += N, t += N / SR) {
    const f = s.room(N, -60);
    for (let i = 0; i < N; i++) f[i]! += signal[o + i]!;
    c.update(a.push(f, SR, t));
  }
  return c.n;
}
/** `n` Wörter im Abstand `gap`, nach vier Sekunden Raumklang. */
function row(n: number, gap: number, db: number, f0 = 130): Float32Array {
  const w = word(db, f0), step = Math.round(w.length + gap * SR), x = new Float32Array(SR * 4 + step * n + SR);
  for (let k = 0; k < n; k++) x.set(w, SR * 4 + k * step);
  return x;
}

describe('Fassung 8: Ein Wort', () => {
  it.each([[0.35, -34, 130], [0.7, -34, 210], [0.15, -30, 130]])('zählt ein kurzes, monotones Wort (Pause %s s, %s dB, %s Hz)', (gap, db, f0) => {
    const n = count(row(NEED, gap, db, f0));
    expect(n).toBeGreaterThanOrEqual(NEED - 2);
    expect(n).toBeLessThanOrEqual(NEED + 2);
  });
  it('zählt nichts bei Stille, Atem, Rauschen und Tippen', () => {
    const noises: Record<string, (s: Synth, i: number) => Float32Array | null> = {
      stille: () => null, atem: (s) => s.breath(N, -40, 2), rauschen: (s, i) => (i % 40 < 25 ? s.room(N, -40) : null), tippen: (s, i) => (i % 7 ? null : s.click(N, -38)),
    };
    for (const [name, make] of Object.entries(noises)) {
      const s = new Synth(SR, 7), frames = Math.round((14 * SR) / N), x = new Float32Array(frames * N);
      for (let i = 190; i < frames; i++) { const f = make(s, i); if (f) x.set(f, i * N); }
      expect(count(x), name).toBe(0);
    }
  });
  it('schneidet eine Aufnahme in ihre Wörter', () => {
    const parts = splitWords(row(6, 0.35, -20), SR);
    expect(parts).toHaveLength(6);
    for (const p of parts) expect(p.length / SR).toBeLessThan(0.45);
    expect(splitWords(new Float32Array(SR), SR)).toHaveLength(0);
  });
  it('schneidet aus einem Satz Anfang oder Ende heraus', () => {
    const x = row(3, 0.05, -20);
    for (const w of ['start', 'end'] as const) { const c = snip(x, SR, w); expect(c.length / SR).toBeGreaterThan(0.2); expect(Math.max(...c)).toBeGreaterThan(0.05); }
  });
  it.each(['ICH', 'ME'])('„%s“ ist am Anfang ein Wort und am Ende keines mehr', (w) => {
    for (let i = 0; i < 6; i++) { expect(decayWord(w, 0, i)).toBe(w); expect(decayWord(w, 1, i)).not.toContain(w); }
  });
});

describe('Fassung 8: Der Regler', () => {
  it('liegt zwischen Plan und Stromausfall', () => { expect(next('act3.plan')).toBe('act3.regler'); expect(next('act3.regler')).toBe('act3.blackout'); });
  it('in Akt 1 ist die Stimme echt, danach wächst die Angst, zuletzt gilt der eigene Wert', () => {
    for (const p of PHASE_ORDER.filter((x) => x.startsWith('act1.'))) expect(fearFor(p), p).toBe(0);
    const mid = PHASE_ORDER.slice(PHASE_ORDER.indexOf('act2.blind1'), PHASE_ORDER.indexOf('act3.regler') + 1).map((p) => fearFor(p));
    for (let i = 1; i < mid.length; i++) expect(mid[i]!).toBeGreaterThanOrEqual(mid[i - 1]!);
    expect(mid[mid.length - 1]).toBe(TOP);
    expect(fearFor('act4.archive', 23)).toBe(23);
    expect(fearFor('act4.archive')).toBe(TOP);
  });
  it('liest höchstens vier Räume vor, auch ohne Protokoll', () => {
    expect(readout([]).length).toBeGreaterThanOrEqual(2);
    const log = ['act2.phone', 'act3.calls', 'act3.lures', 'act3.cutting', 'act3.mask', 'act3.fakejuna', 'act3.show'].map((phase) => ({ phase, value: fearFor(phase) }));
    const r = readout(log);
    expect(r.length).toBeLessThanOrEqual(4);
    expect(r[r.length - 1]!.phase).toBe('act3.show');
    for (let i = 1; i < r.length; i++) expect(r[i]!.value).toBeGreaterThan(r[i - 1]!.value);
  });
  it('null Angst lässt die Aufnahme, wie sie ist; mehr verändert sie, ohne zu übersteuern', () => {
    const x = row(2, 0.2, -12).slice(SR * 4);
    expect(fear(x, SR, 0)).toEqual(x);
    for (const a of [0.1, 0.6, 1]) {
      const y = fear(x, SR, a);
      expect(y.every((v) => Number.isFinite(v) && Math.abs(v) <= 1.01)).toBe(true);
      expect(y.length / x.length).toBeGreaterThan(0.7);
    }
    expect(outline(x)).toHaveLength(48);
  });
});
