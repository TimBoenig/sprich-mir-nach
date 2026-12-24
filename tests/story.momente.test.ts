/** Die drei Momente mit eigener Stimme und eigenem Gesicht (docs/story.md, Abschnitt 30). */
import { describe, expect, it } from 'vitest';
import { DAUER, pendel, PLAN, szene } from '../src/story/extras/laecheln';
import { laufX, STELLEN, ziffer } from '../src/story/extras/vertonung';
import { BIS, zahlenAus } from '../src/story/extras/zahlen';
import { Sim } from './horror.sim';

describe('Vertonung', () => {
  it('der Text kommt von rechts, bleibt an der Marke stehen, und die Uhr zählt 3, 2, 1', () => {
    expect(laufX(3)).toBeGreaterThan(laufX(1));
    expect(laufX(-1)).toBe(laufX(0));
    expect([3.4, 2.9, 1.5, 0.4, 0].map(ziffer)).toEqual([0, 3, 2, 1, 0]);
  });
  it('drei Stellen, die letzte ist der Schrei', () => { expect(STELLEN.length).toBe(3); });
});

describe('Eins, zwei, drei', () => {
  it('eine Aufnahme je Zahl bleibt, wie sie ist', () => { expect(zahlenAus([[1], [2], [3], [4], [5]])).toEqual([[1], [2], [3], [4], [5]]); });
  it('weniger Aufnahmen ergeben trotzdem fünf Plätze, ohne Aufnahme bleibt alles leer', () => {
    expect(zahlenAus([[1], [2]])).toHaveLength(BIS);
    expect(zahlenAus([]).every((x) => x === undefined)).toBe(true);
  });
});

describe('Es lächelt nicht mehr', () => {
  it('erst lächelt das Bild mit, dann nicht mehr, dann steht jemand dahinter, zuletzt kommt es ans Glas', () => {
    expect(szene(PLAN.ernst - 0.1)).toEqual({ ernst: 0, hinten: 0, nah: 0 });
    expect(szene(PLAN.hinten - 0.1)).toMatchObject({ ernst: 1, hinten: 0 });
    expect(szene(PLAN.schrei)).toMatchObject({ ernst: 1, nah: 0 });
    expect(szene(PLAN.schrei).hinten).toBeCloseTo(1);
    expect(szene(DAUER)).toEqual({ ernst: 1, hinten: 1, nah: 1 });
  });
  it('fällt der Balken zurück, fällt auch das Bild zurück', () => { expect(szene(5).ernst).toBe(0); });
  it('das ernste Bild läuft vor und zurück und springt nie', () => {
    const lauf = Array.from({ length: 40 }, (_, i) => pendel(i, 8));
    lauf.forEach((k, i) => { expect(k).toBeGreaterThanOrEqual(0); expect(k).toBeLessThan(8); if (i) expect(Math.abs(k - lauf[i - 1])).toBe(1); });
    expect(pendel(7, 1)).toBe(0);
  });
});

it('ein bestellter Schrei kostet nichts und wird nicht archiviert, jeder andere schon', () => {
  for (const frei of [true, false]) {
    const sim = new Sim();
    sim.sys.setAct(2);
    sim.sys.senses.screamTaken = frei;
    sim.run(3);
    sim.run(1.5, { shout: true, db: -8, rel: 50 });
    expect(sim.gave('give.scream') > 0).toBe(!frei);
    expect(sim.sys.profile.voiceClips.includes('SCHREI_1')).toBe(!frei);
  }
});
