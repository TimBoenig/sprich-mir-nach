import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO, DEMO_END, DEMO_LAST, prefixed } from '../src/platform/demo';
import { buildDemoEnd } from '../src/ui/demo-end';
import { demoPhases } from '../src/story/extras/demo';
import { PHASE_ORDER } from '../src/story/extras/order';
import { setLang } from '../src/ui/i18n';

const def = (id: string) => ({ id, act: 'act1' as const });

describe('Demo', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => setLang('de'));

  it('ist im gewöhnlichen Spiel aus', () => expect(DEMO).toBe(false));

  it('kennt nur die Abschnitte bis zur Teeküche und ihren eigenen Schluss', () => {
    const ids = demoPhases([...PHASE_ORDER.map(def), def('ending.a'), def('ending.b')]).map((p) => p.id);
    expect(ids).toEqual([...PHASE_ORDER.slice(0, PHASE_ORDER.indexOf(DEMO_LAST) + 1), DEMO_END]);
  });

  it('lässt Spielstände des ganzen Spiels in Ruhe', () => {
    localStorage.setItem('stand', 'ganzes Spiel');
    const demo = prefixed(localStorage, 'demo.');
    expect(demo.getItem('stand')).toBeNull();
    demo.setItem('stand', 'Demo');
    expect([demo.length, demo.key(0), demo.key(1)]).toEqual([1, 'stand', null]);
    demo.clear();
    expect(demo.getItem('stand')).toBeNull();
    expect(localStorage.getItem('stand')).toBe('ganzes Spiel');
  });

  it('Schlusstafel: ohne Steam-Seite kein Knopf dorthin, mit Seite öffnet er sie', () => {
    const pick = vi.fn(), open = vi.spyOn(window, 'open').mockReturnValue(null);
    const buttons = (page: string | null) => [...buildDemoEnd({ completeness: 34.4, pick, page }).querySelectorAll('button')];
    expect(buttons(null).map((b) => b.textContent)).toEqual(['Zum Hauptmenü', 'Demo noch einmal spielen']);
    const all = buttons('https://store.steampowered.com/app/1/');
    all.forEach((b) => b.click());
    expect(open).toHaveBeenCalledWith('https://store.steampowered.com/app/1/', '_blank', 'noopener');
    expect(pick.mock.calls).toEqual([['title'], ['again']]);
  });

  it('nennt den eigenen Stand, bei 100 % ohne Zahl', () => {
    const text = (completeness: number) => buildDemoEnd({ completeness, pick() {} }).querySelector('h2')!.textContent;
    expect(text(34.4)).toBe('Deine Kopie ist zu 34 % fertig.');
    expect(text(100)).toBe('Deine Kopie ist fertig.');
    setLang('en');
    expect(text(34.4)).toBe('Your copy is 34% complete.');
  });
});
