import { describe, expect, it } from 'vitest';
import { hintFor, showWay, StuckMeter, HIDDEN_WAY_S, STUCK_HINT_S, STUCK_WAY_S } from '../src/guide/logic';
import { agendaFor } from '../src/guide/agenda';
import { goText } from '../src/guide/places';

const go = { id: 1, kind: 'go' as const, target: 'zone.kitchen' };
const t = (o: Partial<{ act: number; age: number; stuck: number; asked: boolean; eyesClosed: boolean }>) => ({ act: 1, age: 5, stuck: 0, asked: false, eyesClosed: false, ...o });

describe('guide', () => {
  it('shows the way at once in act 1, later only when stuck or asked', () => {
    expect(showWay(go, t({ act: 1 }))).toBe(true);
    expect(showWay(go, t({ act: 2 }))).toBe(false);
    expect(showWay(go, t({ act: 2, stuck: STUCK_WAY_S }))).toBe(true);
    expect(showWay(go, t({ act: 3, asked: true }))).toBe(true);
  });
  it('keeps puzzle ways hidden for a long time', () => {
    const g = { ...go, hiddenWay: true };
    expect(showWay(g, t({ act: 1, asked: true, age: 5 }))).toBe(false);
    expect(showWay(g, t({ act: 3, stuck: HIDDEN_WAY_S }))).toBe(true);
  });
  it('never shows a marker for sensor goals', () => {
    expect(showWay({ id: 2, kind: 'do', target: 'zone.kitchen' }, t({ asked: true }))).toBe(false);
  });
  it('Augen-zu-Aufgaben: Tipp sofort, aber nie bei geschlossenen Augen', () => {
    const eyes = { id: 9, kind: 'do' as const, sense: 'eyes' as const, hint: 'X' };
    expect(hintFor(eyes, t({}))).toBe('X');
    expect(hintFor(eyes, t({ eyesClosed: true, stuck: 99 }))).toBeUndefined();
  });

  it('gives a hint only after being stuck', () => {
    expect(hintFor(go, t({ stuck: 3 }))).toBeUndefined();
    expect(hintFor(go, t({ stuck: STUCK_HINT_S }))).toMatch(/Markierung/);
    expect(hintFor({ ...go, hint: 'X' }, t({ asked: true }))).toBe('X');
  });
  it('counts only real progress', () => {
    const m = new StuckMeter();
    m.reset(0);
    expect(m.update(1, 10)).toBe(0);
    expect(m.update(5, 9.6)).toBe(4); // 0.4 m näher ist kein Fortschritt
    expect(m.update(6, 8)).toBe(0);
  });
  it('builds the day plan and place texts', () => {
    const a = agendaFor('act1.tea');
    expect(a.find((x) => x.textKey === 'Teepause')?.state).toBe('open');
    expect(a.some((x) => x.state === 'done')).toBe(true);
    expect(agendaFor('act3.cutting').map((x) => x.textKey)).toEqual(['Abgleich', 'Feierabend']);
    expect(goText('zone.kitchen')).toBe('Geh in die Teeküche');
  });
});
