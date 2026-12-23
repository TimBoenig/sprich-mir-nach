import { describe, expect, it } from 'vitest';
import { Attention, hintFor, HUSH_S, pickExtras, showWay, staysOpen, StuckMeter, HIDDEN_WAY_S, STUCK_HINT_S, STUCK_WAY_S } from '../src/guide/logic';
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
  it('zeigt Neues nur so lange, wie man zum Lesen braucht', () => {
    const a = new Attention();
    a.watch('goal', 1, 5, 0);
    expect([a.open(0), a.open(4.9), a.open(5.1)]).toEqual([true, true, false]);
    a.watch('goal', 1, 5, 10); // nichts Neues
    expect(a.open(10)).toBe(false);
    a.watch('count', '1 von 3', 2, 10);
    expect([a.open(11), a.open(12.1)]).toEqual([true, false]);
  });
  it('räumt bei einem Schreck das Bild leer und holt die Lesezeit nach', () => {
    const a = new Attention();
    a.watch('goal', 1, 5, 0);
    a.hush(1);
    expect([a.open(1.1), a.open(1 + HUSH_S), a.open(5 + HUSH_S - 0.1), a.open(5 + HUSH_S)]).toEqual([false, true, true, false]);
    a.hush(20); a.watch('goal', 2, 5, 21);
    expect([a.open(21), a.open(20 + HUSH_S + 4.9)]).toEqual([false, true]);
  });
  it('wiederholt den Tipp, statt ihn stehen zu lassen', () => {
    const a = new Attention();
    expect([a.tip('X', 0), a.tip('X', 13), a.tip('X', 46), a.tip(undefined, 47)]).toEqual([true, false, true, false]);
  });
  it('zeigt unter dem Ziel höchstens einen Zusatz, auf Q Tipp und Regel', () => {
    const all = { sign: true, rule: true, hint: true, why: true, detail: true };
    expect(pickExtras(all, false)).toEqual(['sign']);
    expect(pickExtras({ why: true, detail: true }, false)).toEqual(['why']);
    expect(pickExtras(all, true)).toEqual(['hint', 'rule']);
    expect(pickExtras({ why: true, detail: true }, true)).toEqual(['why']);
  });
  it('lässt nur Ziele stehen, die jetzt eine Handlung brauchen', () => {
    expect(staysOpen({ id: 1, kind: 'do', sense: 'speak' })).toBe(true);
    expect(staysOpen({ id: 1, kind: 'do', sense: 'silent' })).toBe(false);
    expect(staysOpen(go)).toBe(false);
  });
  it('builds the day plan and place texts', () => {
    const a = agendaFor('act1.tea');
    expect(a.find((x) => x.textKey === 'Teepause')?.state).toBe('open');
    expect(a.some((x) => x.state === 'done')).toBe(true);
    expect(agendaFor('act3.cutting').map((x) => x.textKey)).toEqual(['Abgleich', 'Feierabend']);
    expect(goText('zone.kitchen')).toBe('Geh in die Teeküche');
  });
});
