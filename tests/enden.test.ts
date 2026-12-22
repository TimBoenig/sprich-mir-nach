// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { Buehne } from '../src/story/extras/buehne';
import { endingShots } from '../src/story/extras/enden';
import { glow, HITS } from '../src/story/extras/abspann';
import type { Script } from '../src/story/script';
import type { EndingKey } from '../src/film/wand';

function fake() {
  const cues: { id: string; data?: unknown }[] = [];
  const ctx = {
    bus: { emit: (_: string, e: { id: string; data?: unknown }) => { cues.push(e); } },
    services: { tryGet: () => null, get: () => ({ play: vi.fn() }) },
    settings: { reduceFlashes: false }, render: { scene: { add: vi.fn() } },
  };
  const s = { ctx, cue: (id: string) => { cues.push({ id }); }, sign: vi.fn(), say: async () => {} } as unknown as Script;
  return { s, b: new Buehne(s.ctx), cues };
}

describe('Kamerafahrten der Enden', () => {
  // Längen der Musikstücke, docs/enden.md
  const cases: [EndingKey, boolean, number, number[]][] = [
    ['a', false, 32, [7, 13, 29]], ['a', true, 32, [7, 13, 29]], ['b', false, 44, [4, 16, 23, 35, 40]], ['c', false, 40, [9, 20, 34]], ['d', false, 38, [6, 10, 13.5, 16.5, 19, 21, 22.5, 24, 34]],
  ];
  it.each(cases)('Ende %s (versöhnlich: %s): Schnitte liegen auf der Musik, alle Figuren gehen wieder ab', (id, soft, length, cuts) => {
    const { s, b, cues } = fake();
    const shots = endingShots(s, b, id, soft);
    let at = 0;
    const starts = shots.map((x) => { const from = at; at += x.seconds; return from; });
    expect(at).toBe(length);
    expect(starts.slice(1)).toEqual(cuts);
    for (const x of shots) { x.onStart?.(); for (let t = 0; t <= x.seconds; t += 0.1) x.onFrame?.(t, t / x.seconds, 0.1); x.onEnd?.(); }
    const last = new Map<string, string>();
    for (const c of cues) { const m = /^actor\.(place|hide):(.+)$/.exec(c.id ?? ''); if (m) last.set(m[2], m[1]); }
    expect([...last].filter(([, how]) => how === 'place')).toEqual([]);
  });
});

describe('Leuchtschrift im Abspann', () => {
  it('geht Wort für Wort auf die Schläge an, am Ende bleibt „MIR NACH“', () => {
    expect([0, 1, 2].map((w) => glow(w, 3, 5.5, false, true) > 0)).toEqual([true, true, false]);
    expect([0, 1, 2].map((w) => glow(w, 3, HITS.name, false, true) > 0)).toEqual([true, true, true]);
    expect([0, 1, 2].map((w) => glow(w, 3, HITS.out + 1, false, true) > 0)).toEqual([false, true, true]);
    expect([0, 1, 2].map((w) => glow(w, 3, HITS.last, false, true))).toEqual([0, 0, 0]);
  });
  it('erlischt im versöhnlichen Abspann langsam und gemeinsam', () => {
    expect([0, 1, 2].map((w) => glow(w, 3, HITS.out + 1, true, true) > 0.9)).toEqual([true, true, true]);
    expect(glow(0, 3, HITS.last + 1, true, true)).toBe(0);
  });
});
