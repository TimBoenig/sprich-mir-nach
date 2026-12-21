// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error Werkzeug ohne Typen
import { parse } from '../tools/build-story-lines.mjs';
import skript from '../docs/story-skript.md?raw';
import lines from '../docs/story-lines.json';
import { PHASES, OBJECTS, ZONES } from '../src/world/game/names';
import { PHASE_ORDER } from '../src/story/extras/order';
import { CLUES, NOTE_AFTER } from '../src/story/extras/clues';
import { FUNDE } from '../src/story/extras/mappe';

const all = (lines as { lines: { id: string; speaker: string; text: string }[] }).lines;
const ids = new Set(all.map((l) => l.id));
const sources = import.meta.glob('../src/story/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('Story Fassung 2', () => {
  it('story-lines.json ist aus dem Skript erzeugt (node tools/build-story-lines.mjs)', () => {
    const fresh = parse(skript as string) as unknown[];
    expect(fresh.length).toBe(all.length);
    expect(fresh).toEqual(all);
  });

  it('jede Zeilen-ID, die der Story-Code nennt, steht im Skript', () => {
    const missing: string[] = [];
    for (const [f, src] of Object.entries(sources))
      for (const m of src.matchAll(/'((?:A[0-4]|E[ABCDX]|M416|FUND|MAPPE|NOTIZ|ZIEL|SUB|BAND)_[A-Z0-9_]+)'/g))
        if (!ids.has(m[1]) && !m[1].endsWith('_')) missing.push(`${f}: ${m[1]}`);
    expect(missing).toEqual([]);
  });

  it('jeder Abschnitt hat einen next-Nachfolger, der existiert, und die Kette führt bis zur Tür', () => {
    const next = new Map<string, string>();
    for (const src of Object.values(sources))
      for (const m of src.matchAll(/scene\('([\w.]+)',\s*'\w+',\s*\{[^}]*?next:\s*'([\w.]+)'/g)) next.set(m[1], m[2]);
    const chain: string[] = [];
    let p: string | undefined = 'act1.start';
    while (p && !chain.includes(p)) { chain.push(p); p = next.get(p); }
    for (const id of ['act1.waiting', 'act2.kitchen', 'act2.phone', 'act3.tv', 'act3.blindwalk', 'act3.light', 'act3.blackout', 'act4.archive', 'act4.door'])
      expect(chain, id).toContain(id);
    // Reihenfolge der Kette = Reihenfolge der Welt-Zustände und der Fundstück-Fenster
    const world: string[] = PHASES.map((x) => x.phase);
    const inWorld = chain.filter((c) => world.includes(c));
    expect(inWorld).toEqual(world.filter((w) => chain.includes(w)));
    expect(chain.filter((c) => (PHASE_ORDER as readonly string[]).includes(c))).toEqual(PHASE_ORDER.filter((w) => chain.includes(w)));
    for (const id of ['act2.kitchen', 'act3.tv', 'act3.blindwalk', 'act3.blackout']) { expect(world, id).toContain(id); expect(PHASE_ORDER, id).toContain(id); }
  });

  it('jedes Fundstück hat Titel, Notiz, ein Objekt in der Welt und gültige Abschnitte', () => {
    for (const c of CLUES) {
      expect(ids.has(`FUND_${c.id}_T`), c.id).toBe(true);
      expect(ids.has(`FUND_${c.id}_N`), c.id).toBe(true);
      expect(c.obj in OBJECTS, c.obj).toBe(true);
      expect(PHASE_ORDER, c.from).toContain(c.from);
      if (c.until) expect(PHASE_ORDER, c.until).toContain(c.until);
      expect(FUNDE, c.id).toContain(c.id);
    }
    for (const f of FUNDE) expect(ids.has(`FUND_${f}_T`), f).toBe(true);
  });

  it('jede Notiz der Mappe hängt an einer Zeile, die es gibt', () => {
    for (const [after, note] of Object.entries(NOTE_AFTER)) {
      expect(ids.has(after), after).toBe(true);
      expect(ids.has(`NOTIZ_${note}`), note).toBe(true);
    }
  });

  it('neue Zonen und Objekte stehen im Namensvertrag', () => {
    for (const z of ['zone.hall.blind', 'zone.hall.blindend', 'zone.archive.shelves']) expect(z in ZONES, z).toBe(true);
    for (const o of ['waiting.tv', 'blanks.fuse', 'blind.hall.target', 'shelves.target', 'fund.m1']) expect(o in OBJECTS, o).toBe(true);
  });
});
