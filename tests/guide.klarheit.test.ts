import { afterEach, describe, expect, it } from 'vitest';
import { causeText, ChangeLog, SHOW_S, verdict } from '../src/guide/cause';
import { RULE_IDS, ruleText, signText } from '../src/guide/rules';
import { whyFor } from '../src/guide/why';
import { hasTranslation, setGameLang } from '../src/i18n/lang';
import { PHASE_ORDER } from '../src/story/extras/order';

const sources = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const code = Object.entries(sources).filter(([f]) => f.includes('/story/')).map(([, s]) => s).join('\n');

afterEach(() => setGameLang('de'));

describe('Regelkarten', () => {
  it('sind kurz, übersetzt und werden alle benutzt', () => {
    for (const id of RULE_IDS) {
      const r = ruleText(id);
      for (const text of [r.yes, r.no]) {
        expect(text.length, `${id}: ${text}`).toBeLessThanOrEqual(110);
        expect(hasTranslation(text), text).toBe(true);
      }
      expect(code, id).toMatch(new RegExp(`(rule: |brief\\(|, )'${id}'`));
    }
  });
  it('was vorher angekündigt wird, gehört auch zu einem Ziel', () => {
    for (const [, id] of code.matchAll(/brief\('(\w+)'\)/g)) expect(code, id).toMatch(new RegExp(`(rule: |, )'${id}'`));
  });
  it('erklärt Lampe und Auge nur dort, wo sie umschlagen', () => {
    expect(signText('voiceLock', 'lampOff')).toMatch(/sprechen/);
    expect(signText('dontLook', 'eyeOpen')).toMatch(/Kopf weg/);
    expect(signText('listen', 'lampOn')).toBeUndefined();
    expect(signText(undefined, 'lampOn')).toBeUndefined();
  });
});

describe('Wozu', () => {
  it('gibt es für jeden Abschnitt der Nacht, in Akt 1 nicht', () => {
    for (const p of PHASE_ORDER) {
      if (p.startsWith('act1.')) { expect(whyFor(p)).toBeUndefined(); continue; }
      const w = whyFor(p);
      expect(w, p).toBeTruthy();
      expect(w!.length, p).toBeLessThanOrEqual(95);
      expect(hasTranslation(w!), w).toBe(true);
    }
  });
  it('verrät den falschen Morgen nicht, solange er nicht aufgeflogen ist', () => {
    const lie = whyFor('act4.morning', true)!;
    expect(lie).not.toMatch(/Aufnahmen|Fehler/);
    expect(hasTranslation(lie)).toBe(true);
    expect(whyFor('act4.morning')).toMatch(/Fehler/);
  });
});

describe('Grund für die Prozentzahl', () => {
  it('kennt jede Art, die das Spiel meldet', () => {
    const all = Object.values(sources).join('\n');
    for (const [, kind] of all.matchAll(/completeness\.give(?:Rate)?\([^)]*?'(give\.\w+)'/g)) expect(causeText(kind, 'act3.tv'), kind).toBeTruthy();
  });
  it('nennt dieselbe Art je Abschnitt beim Namen', () => {
    expect(causeText('give.looked', 'act3.dontlook')).toBe('Du hast hingesehen');
    expect(causeText('give.looked', 'act3.mask')).toBe('Falsche Maske');
    setGameLang('en');
    expect(causeText('give.looked', 'act3.mask')).toBe('Wrong mask');
  });
  it('sammelt langsames Steigen und zeigt es erst ab einem halben Punkt', () => {
    const c = new ChangeLog();
    for (let i = 0; i < 4; i++) c.add(0.1, 'A', i * 0.1);
    expect(c.view(0.4)).toBeNull();
    for (let i = 4; i < 30; i++) c.add(0.1, 'A', i * 0.1);
    expect(c.view(3)).toEqual({ n: 3, text: 'A' });
  });
  it('trennt Gründe und Richtungen, und die Meldung geht wieder weg', () => {
    const c = new ChangeLog();
    c.add(5, 'A', 0); c.add(2, 'B', 1);
    expect(c.view(1)).toEqual({ n: 2, text: 'B' });
    c.add(-4, 'C', 2);
    expect(c.view(2)).toEqual({ n: -4, text: 'C' });
    c.note(verdict(0), 3);
    expect(c.view(3)).toEqual({ n: 0, text: 'Überstanden. Es hat nichts von dir bekommen.' });
    c.add(1, 'D', 4);
    expect(c.view(4)).toEqual({ n: 1, text: 'D' });
    expect(c.view(4 + SHOW_S + 0.1)).toBeNull();
  });
});
