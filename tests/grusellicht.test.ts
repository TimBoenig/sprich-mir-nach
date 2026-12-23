import { describe, expect, it } from 'vitest';
import { dauer, GRUND, kurve, lampeHinter, Lichtregie, MOMENTE, type Lage, type Moment } from '../src/grusellicht/regie';

const alle = Object.keys(MOMENTE) as Moment[];
const lage = (o: Partial<Lage> = {}): Lage => ({ aktiv: true, stufe: 'aufbau', situation: false, ruhig: false, ...o });
/** Zeitpunkte, zu denen es deutlich heller wird. */
const spruenge = (m: Moment, ruhig: boolean): number[] => {
  const out: number[] = [];
  let vor = kurve(m, 0, ruhig);
  for (let t = 0.01; t <= dauer(m) + 1; t += 0.01) {
    const k = kurve(m, t, ruhig);
    if (k.fackel - vor.fackel > 0.1 || k.haus - vor.haus > 0.1 || k.zucken - vor.zucken > 0.1) out.push(t);
    vor = k;
  }
  return out;
};

describe('Licht in gruseligen Momenten', () => {
  it('blitzt nie öfter als dreimal in einer Sekunde und endet beim normalen Licht', () => {
    for (const m of alle) {
      const s = spruenge(m, false);
      for (const t of s) expect(s.filter((x) => x >= t && x < t + 1).length, m).toBeLessThanOrEqual(3);
      expect(kurve(m, dauer(m), false)).toEqual({ fackel: 1, haus: 1, zucken: 0 });
    }
  });
  it('flackert mit der Einstellung gar nicht und wird nie dunkler als halb', () => {
    for (const m of alle) {
      expect(spruenge(m, true), m).toEqual([]);
      for (let t = 0; t < 8; t += 0.05) { const k = kurve(m, t, true); expect(k.fackel).toBeGreaterThan(0.5); expect(k.zucken).toBe(0); }
    }
  });
  it('springt auch mit der Einstellung am Ende nicht zurück', () => {
    for (const m of alle) {
      const r = new Lichtregie(() => 0.5), l = lage({ ruhig: true, stufe: 'spitze' });
      r.start(m, l);
      let vor = r.update(1 / 60, l).fackel;
      for (let i = 0; i < 600; i++) { const n = r.update(1 / 60, l).fackel; expect(Math.abs(n - vor), m).toBeLessThan(0.03); vor = n; }
    }
  });
  it('lässt den hellen Teil des Spiels in Ruhe', () => {
    const r = new Lichtregie(() => 0), tag = lage({ aktiv: false });
    expect(r.start('schlag', tag)).toBe(false);
    for (let i = 0; i < 6000; i++) expect(r.update(1 / 30, tag)).toEqual({ fackel: 1, haus: 1, zucken: 0, scheu: 0 });
  });
  it('nimmt in einer Situation nur bei einem Schreck das Licht', () => {
    const r = new Lichtregie(() => 0), l = lage({ situation: true });
    for (const m of ['auftritt', 'zeichen', 'wackler'] as const) expect(r.start(m, l), m).toBe(false);
    for (let i = 0; i < 9000; i++) r.update(1 / 30, l);
    expect(r.licht.fackel).toBeGreaterThan(0.8);
    expect(r.start('schlag', l)).toBe(true);
  });
  it('ein Klopfen unterbricht keinen Auftritt, ein Schlag schon', () => {
    const r = new Lichtregie(), l = lage();
    r.start('auftritt', l);
    expect(r.start('zeichen', l)).toBe(false);
    expect(r.start('schlag', l)).toBe(true);
  });
  it('das Grundlicht bleibt hell genug zum Suchen, in finsteren Räumen fast voll', () => {
    for (const g of Object.values(GRUND)) expect(g.fackel).toBeGreaterThanOrEqual(0.75);
    const r = new Lichtregie(() => 1), l = lage({ stufe: 'spitze', finster: true });
    for (let i = 0; i < 900; i++) r.update(1 / 30, l);
    expect(r.licht.fackel).toBeGreaterThan(0.94);
  });
  it('sucht die Deckenlampe hinter der Figur, nicht die vor ihr', () => {
    const auge = { x: 0, z: 0 }, figur = { x: 0, z: -4 };
    expect(lampeHinter(auge, figur, [{ x: 0, z: -2 }, { x: 0.5, z: -5.5 }, { x: 0, z: -9.5 }])).toBe(1);
    expect(lampeHinter(auge, figur, [{ x: 0, z: -2 }, { x: 4, z: -5 }])).toBe(-1);
  });
});
