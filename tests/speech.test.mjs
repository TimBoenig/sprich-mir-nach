import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { speakable, PROFILES } from '../src/audio/speech';
import { TABLES } from '../src/extras/lines';

const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const manifest = json('public/voice/manifest.json'), { lines } = json('docs/story-lines.json'), { lines: english } = json('docs/story-lines.en.json');
const missing = (lang, id) => !manifest[lang][id] || !existsSync(`public/voice/${lang}/${id}.mp3`);

describe('speech', () => {
  it('räumt Text für die Stimme auf', () => {
    expect(speakable('Ba / ba [lacht] *hallo*')).toBe('Ba, ba hallo');
    expect(speakable('Schon wieder! [{n} Sekunden]')).toBe('Schon wieder!');
  });
  it('spricht keine Regieanweisungen und keine Auslassungspunkte', () => {
    expect(speakable('…')).toBe('');
    expect(speakable('(summt das Morgenlied, richtig)')).toBe('');
  });
  it('falsche Juna klingt wie Juna', () => {
    expect(PROFILES.FALSCHE_JUNA).toEqual(PROFILES.JUNA);
  });
  it('benutzt nirgends die Stimme des Betriebssystems', () => {
    expect(execSync('grep -rliE "speechSynthesis" src || true').toString().trim()).toBe('');
  });
  it('hat zu jeder gesprochenen Zeile eine Aufnahme, deutsch und englisch', () => {
    const gaps = [];
    for (const l of lines) {
      if (!PROFILES[l.speaker]) continue;
      for (const [lang, text] of [['de', l.text], ['en', english[l.id] ?? '']]) {
        const spoken = speakable(text);
        if (spoken && (missing(lang, l.id) || /\{\w+\}/.test(spoken))) gaps.push(`${lang} ${l.id}`);
      }
    }
    for (const lang of ['de', 'en']) for (const key of Object.keys(TABLES[lang])) {
      if (!/^(ng|time|away|back|fact)\b/.test(key)) continue;
      const id = key === 'fact.headphones.brand' ? 'fact.headphones' : key;
      if (missing(lang, `extra.${id}`) || /\{\w+\}/.test(speakable(TABLES[lang][key]))) gaps.push(`${lang} ${key}`);
    }
    expect(gaps).toEqual([]);
  });
});
