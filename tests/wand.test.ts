import { describe, expect, it } from 'vitest';
import { COLS, CUT, NEXT, OWN, ROWS, shown, viewHeight, type EndingKey } from '../src/film/wand';
import { isSoft } from '../src/story/extras/finale';

const all = Array.from({ length: COLS * ROWS }, (_, i) => i);
const count = (t: number, ending: EndingKey, what: string, soft = false): number => all.filter((i) => shown(i, t, { ending, soft }).what === what).length;

describe('Finale „Die Wand“', () => {
  it('zeigt erst nur den eigenen Monitor, nach der Rückfahrt genau 417', () => {
    for (const e of ['a', 'b', 'c', 'd'] as const) {
      expect(count(5, e, 'off'), e).toBe(COLS * ROWS - 1);
      expect(shown(OWN, 5, { ending: e, soft: false }).what).toBe('own');
      expect(count(CUT.turn, e, 'face') + count(CUT.turn, e, 'own') + count(CUT.turn, e, 'light'), e).toBe(417);
    }
  });

  it('endet je nach Ende anders', () => {
    const t = CUT.black - 0.1;
    expect(count(t, 'a', 'own')).toBe(1);
    expect(shown(NEXT, t, { ending: 'a', soft: false }).what).toBe('snow'); // 0418 geht an
    expect(count(t, 'a', 'off', true)).toBe(COLS * ROWS); // mit der Einladung in der Tasche nicht
    expect(count(t, 'b', 'own')).toBe(417);
    expect(count(t, 'c', 'light', true)).toBe(417);
    expect(count(t, 'd', 'face')).toBe(416);
    for (const e of ['a', 'b', 'd'] as const) expect(count(CUT.black, e, 'off')).toBe(COLS * ROWS);
  });

  it('fährt zurück, bis die ganze Wand zu sehen ist', () => {
    expect(viewHeight(CUT.tape, 'a')).toBeLessThan(1);
    expect(viewHeight(CUT.turn, 'a')).toBeGreaterThan(ROWS);
    expect(viewHeight(CUT.black, 'd')).toBeGreaterThan(3 * ROWS);
  });

  it('ist nur in Ende C und mit der Einladung in Ende A versöhnlich', () => {
    expect([isSoft('a', false), isSoft('a', true), isSoft('b', true), isSoft('c', false), isSoft('d', true)]).toEqual([false, true, false, true, false]);
  });
});
