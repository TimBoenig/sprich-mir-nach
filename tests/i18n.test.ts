import { describe, expect, it } from 'vitest';
import lines from '../docs/story-lines.json';
import enLines from '../docs/story-lines.en.json';
import { EN } from '../src/i18n/en';
import { getLang, setGameLang, storyText, tr } from '../src/i18n/lang';
import { keys } from '../src/ui/i18n';

const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

const sources = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('Zweisprachigkeit', () => {
  it('jede Story-Zeile hat eine englische Fassung mit denselben Platzhaltern', () => {
    const en = (enLines as { lines: Record<string, string> }).lines;
    const missing: string[] = [];
    for (const l of (lines as { lines: { id: string; text: string }[] }).lines) {
      if (!(l.id in en)) { missing.push(l.id); continue; }
      expect(ph(en[l.id]), l.id).toBe(ph(l.text));
    }
    expect(missing, `Englisch fehlt für: ${missing.join(', ')}`).toEqual([]);
  });

  it('jeder tr(\'…\')-Text im Code hat eine englische Fassung', () => {
    const missing: string[] = [];
    for (const [f, src] of Object.entries(sources)) {
      if (f.endsWith('i18n/en.ts') || f.endsWith('i18n/lang.ts')) continue;
      for (const m of src.matchAll(/\btr\(\s*(['"])((?:\\.|(?!\1).)*)\1/g)) {
        const de = JSON.parse('"' + m[2].replace(/\\'/g, "'").replace(/"/g, '\\"') + '"') as string;
        if (!(de in EN)) missing.push(`${f}: ${de}`);
        else expect(ph(EN[de]), de).toBe(ph(de));
      }
    }
    expect(missing).toEqual([]);
  });

  it('UI-Wörterbuch: de und en haben dieselben Schlüssel', () => {
    const de = keys('de'), en = new Set(keys('en'));
    expect(de.filter((k) => !en.has(k))).toEqual([]);
    expect([...en].filter((k) => !de.includes(k))).toEqual([]);
  });

  it('tr() liefert je nach Sprache und fällt auf Deutsch zurück', () => {
    const before = getLang();
    setGameLang('de');
    expect(tr('Bitte lächeln.')).toBe('Bitte lächeln.');
    setGameLang('en');
    expect(tr('Bitte lächeln.')).toBe('Please smile.');
    expect(tr('Geh {to}', { to: 'x' })).toBe('Go x');
    expect(tr('Unbekannter Text')).toBe('Unbekannter Text');
    expect(storyText('A1_EMP_10', 'Bitte lächeln.')).toBe('Please smile.');
    setGameLang(before);
  });
});
