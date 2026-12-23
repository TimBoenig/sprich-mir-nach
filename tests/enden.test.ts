// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { Buehne } from '../src/story/extras/buehne';
import { abschiedShots, endingShots } from '../src/story/extras/enden';
import { aufbruchShots, folgenShots } from '../src/story/extras/folgen';
import type { Shot } from '../src/kino';
import { glow, HITS, verbleib } from '../src/story/extras/abspann';
import type { Script } from '../src/story/script';
import type { EndingKey } from '../src/film/wand';

function fake(flags: Record<string, unknown> = {}) {
  const cues: { id: string; data?: unknown }[] = [];
  const ctx = {
    bus: { emit: (_: string, e: { id: string; data?: unknown }) => { cues.push(e); } },
    services: { tryGet: () => null, get: () => ({ play: vi.fn() }) },
    settings: { reduceFlashes: false }, completeness: { value: 62 },
    flags: { get: (k: string) => flags[k], has: (k: string) => k in flags }, render: { scene: { add: vi.fn() } },
  };
  const s = { ctx, cue: (id: string) => { cues.push({ id }); }, sign: vi.fn(), say: async () => {}, clip: async () => {} } as unknown as Script;
  return { s, b: new Buehne(s.ctx), cues };
}

const spielen = (shots: readonly Shot[]): void => { for (const x of shots) { x.onStart?.(); for (let t = 0; t <= x.seconds; t += 0.1) x.onFrame?.(t, t / x.seconds, 0.1); x.onEnd?.(); } };
const nochDa = (cues: { id: string }[]): string[] => {
  const last = new Map<string, string>();
  for (const c of cues) { const m = /^actor\.(place|hide):(.+)$/.exec(c.id ?? ''); if (m) last.set(m[2], m[1]); }
  return [...last].filter(([, how]) => how === 'place').map(([id]) => id);
};
const karten = (shots: readonly Shot[]): string => shots.map((x) => `${x.card?.kicker ?? ''} ${x.card?.title ?? ''} ${x.card?.text ?? ''}`).join('\n');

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
    spielen(shots);
    expect(nochDa(cues)).toEqual([]);
  });
});

describe('Folgen der Entscheidungen', () => {
  const o = { soft: false, low: false };
  it('Aufbruch zeigt nur, wen der Spieler verbunden hat', () => {
    const alle = fake({ margit_free: true, helga: true, taxi: true }), allein = fake({ margit_free: true }), leer = fake();
    expect(aufbruchShots(alle.s, alle.b)).toHaveLength(3);
    const shots = aufbruchShots(allein.s, allein.b);
    expect(karten(shots)).toContain('Auf Margit wartet niemand');
    expect(aufbruchShots(leer.s, leer.b)).toHaveLength(0);
    spielen(aufbruchShots(alle.s, alle.b)); alle.b.strike();
    expect(nochDa(alle.cues)).toEqual([]);
  });
  it('jede Entscheidung bekommt ihr Bild, ohne Entscheidung bleibt es weg', () => {
    const a = fake({ echo_off: true, burned: 'NAME', farewell_given: true }), b = fake({ echo_off: false }), c = fake({ farewell_given: true });
    expect(karten(folgenShots(a.s, a.b, o).shots)).toMatch(/deinen Namen[^]*Im Hallraum ist es still/);
    const text = karten(folgenShots(b.s, b.b, o).shots);
    expect(text).toContain('Bis gleich, Papa'); expect(text).toContain('Juna ist noch im Haus');
    expect(folgenShots(c.s, c.b, o).shots).toHaveLength(3); // Titel, Sessel, Gesicht
    spielen(folgenShots(b.s, b.b, o).shots); b.b.strike();
    expect(nochDa(b.cues)).toEqual([]);
  });
  it('Karten stehen lange genug zum Lesen', () => {
    const a = fake({ echo_off: false, burned: 'LACHEN' });
    for (const x of folgenShots(a.s, a.b, o).shots) if (x.card?.text) expect(x.seconds).toBeGreaterThan(x.card.text.length / 17 + 1);
  });
  it('Ende C: Die Kopie verblasst und geht ab', () => {
    const { s, b, cues } = fake();
    spielen(abschiedShots(s, b));
    expect(nochDa(cues)).toEqual([]);
    expect(cues.filter((c) => (c.data as { fn?: string } | undefined)?.fn === 'setStand').map((c) => (c.data as { args: unknown[] }).args[0])).toEqual([40, 0]);
  });
  it('Abspann nennt, wer ging und wer blieb', () => {
    const von = (id: EndingKey, flags = {}): Record<string, string> => Object.fromEntries(verbleib(fake(flags).s, id));
    expect(von('a', { margit_free: true, helga: true })).toMatchObject({ Margit: 'mit Helga nach Hause', Du: 'nach Hause gegangen', 'Deine Kopie': 'im zweiten Sessel' });
    expect(von('b')).toMatchObject({ Du: 'im zweiten Sessel', 'Deine Kopie': 'bei dir zu Hause' });
    expect(Object.values(von('c')).filter((x) => x === 'nach Hause gegangen')).toHaveLength(3);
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
