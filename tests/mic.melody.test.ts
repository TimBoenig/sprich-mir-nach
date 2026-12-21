import { describe, expect, it } from 'vitest';
import { MicAnalyzer, MelodyTracker, MORGENLIED, MORGENLIED_FALSCH, Synth } from '../src/sensor/mic';

const SR = 48000, N = 1024, DT = N / SR;
function sing(semis: number[], base = 196, noteS = 0.45, gapS = 0.2) {
  const s = new Synth(SR, 5), a = new MicAnalyzer(), m = new MelodyTracker(); let t = 0;
  const frames = (sec: number, gen: () => Float32Array) => { for (let i = 0; i < Math.round(sec / DT); i++) { m.feed(a.push(gen(), SR, t)); t += DT; } };
  frames(1, () => s.room(N, -60));
  for (const st of semis) { const f = base * Math.pow(2, st / 12); frames(noteS, () => { const x = s.room(N, -60), h = s.hum(N, -38, f); for (let i = 0; i < N; i++) x[i] += h[i]; return x; }); frames(gapS, () => s.room(N, -60)); }
  frames(0.5, () => s.room(N, -60));
  return { m, a };
}
describe('Summen / Morgenlied', () => {
  it('erkennt das richtige Lied, auch transponiert', () => {
    for (const base of [196, 150, 261]) { const { m } = sing(MORGENLIED, base); expect(m.notes.length).toBe(5); expect(m.matches(MORGENLIED)).toBe(true); expect(m.matches(MORGENLIED_FALSCH)).toBe(false); }
  });
  it('die falsche Version (letzter Ton einen Halbton tiefer) passt nur zum falschen Muster', () => {
    const { m } = sing(MORGENLIED_FALSCH);
    expect(m.matches(MORGENLIED_FALSCH)).toBe(true); expect(m.matches(MORGENLIED)).toBe(false);
    expect(m.score(MORGENLIED_FALSCH)).toBeGreaterThan(m.score(MORGENLIED));
  });
  it('Sprechen ist kein Summen', () => {
    const s = new Synth(SR, 8), a = new MicAnalyzer(); let any = false, t = 0;
    for (let i = 0; i < 100; i++) { const x = s.voiced(N, -34, 110 + 40 * Math.sin(i / 3)); any ||= a.push(x, SR, t).humming; t += DT; }
    expect(any).toBe(false);
  });
});
