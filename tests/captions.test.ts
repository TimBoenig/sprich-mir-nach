import { describe, expect, it } from 'vitest';
import lines from '../docs/story-lines.json';
import en from '../docs/story-lines.en.json';
import { noticeSeconds, pageChars, pageSeconds, paginate } from '../src/ui/captions';

describe('Untertitel-Seiten', () => {
  const texts = [
    ...(lines as { lines: { text: string }[] }).lines.map((l) => l.text),
    ...Object.values((en as { lines: Record<string, string> }).lines),
  ];
  it('teilt jede Story-Zeile so, dass keine Seite zu lang ist und kein Wort fehlt', () => {
    for (const max of [0.5, 1, 1.5, 2].map(pageChars)) for (const t of texts) {
      const p = paginate(t, max);
      expect(Math.max(...p.map((x) => x.length)), t).toBeLessThanOrEqual(max);
      expect(p.join(' ').split(/\s+/)).toEqual(t.trim().split(/\s+/));
    }
  });
  it('trennt an Satzenden', () => {
    expect(paginate('Das hier ist das Einfachste auf der Welt. Ich sage einen Satz, und du sprichst ihn mir nach.', 60))
      .toEqual(['Das hier ist das Einfachste auf der Welt.', 'Ich sage einen Satz, und du sprichst ihn mir nach.']);
  });
  it('Zusatzzeit bekommt die letzte Seite, die Stimme wird nicht überholt', () => {
    const s = pageSeconds(['aaaa', 'aaaa'], 4, 7);
    expect(s).toEqual([2, 5]);
  });
  it('lange Hinweise stehen länger', () => {
    expect(noticeSeconds('kurz')).toBe(1.8);
    expect(noticeSeconds('x'.repeat(100))).toBeGreaterThan(6);
  });
});
