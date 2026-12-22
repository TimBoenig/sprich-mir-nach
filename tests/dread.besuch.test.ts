import { describe, expect, it } from 'vitest';
import { bogen, Nachsprecher, NACHSPRECHER, type NachsprecherSignal } from '../src/dread/nachsprecher';

/** Spielt ab, was der Spieler sagt. Er rückt bei jedem Satz näher und spricht dabei eine Sekunde. */
function play(seconds: number, speaking: (t: number) => boolean, from = 6) {
  const n = new Nachsprecher(), out: { t: number; s: NachsprecherSignal }[] = [];
  let distance = from;
  for (let t = 0; t < seconds && !n.done; t += 0.05) {
    const s = n.update(0.05, { speaking: speaking(t), distance });
    if (!s) continue;
    out.push({ t, s });
    if (s === 'repeat') distance -= NACHSPRECHER.step;
    if (s === 'repeat' || s === 'prompt') n.talks(1);
  }
  return out;
}

describe('Nachsprecher', () => {
  it('wer schweigt, wird ihn los', () => {
    expect(play(40, () => false).map((g) => g.s)).toEqual(['prompt', 'gone']);
  });
  it('jeder Satz bringt ihn näher, bis er da ist', () => {
    const got = play(60, (t) => t % 4 < 1).map((g) => g.s);
    expect(got.at(-1)).toBe('reach');
    expect(got.filter((s) => s === 'repeat').length).toBe(3);
  });
  it('seine eigene Stimme im Mikro zählt nicht als Antwort', () => {
    // Das Mikro hört ihn genau so lange, wie er spricht (ab dem ersten Satz bei 2,4 s).
    const got = play(40, (t) => t > NACHSPRECHER.first && t < NACHSPRECHER.first + 1.5);
    expect(got.map((g) => g.s)).toEqual(['prompt', 'gone']);
  });
  it('ein Husten ist kein Satz', () => {
    expect(play(40, (t) => t > 1 && t < 1.1).map((g) => g.s)).toEqual(['prompt', 'gone']);
  });
});

describe('Versammlung', () => {
  it('steht im Bogen vor dem Spieler, niemand hinter ihm und niemand auf demselben Platz', () => {
    const list = bogen({ x: 2, z: 3 }, 0.7, 4, 5), f = { x: -Math.sin(0.7), z: -Math.cos(0.7) };
    for (const p of list) expect(((p.x - 2) * f.x + (p.z - 3) * f.z) / Math.hypot(p.x - 2, p.z - 3)).toBeGreaterThan(0.6);
    for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.2);
  });
});
