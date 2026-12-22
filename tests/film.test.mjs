import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FILM, FILM_IDS, filmsFor } from '../src/film/list';
import { PHASE_ORDER } from '../src/story/extras/order';

const story = ['phases/act1', 'phases/act4', 'phases/endings', 'extras/forWhom', 'extras/finale', 'extras/einleitung'].map((f) => readFileSync(`src/story/${f}.ts`, 'utf8')).join('\n');

describe('Filmsequenzen', () => {
  it('haben beide Dateien, klein genug fürs Web', () => {
    for (const id of FILM_IDS) for (const ext of ['webm', 'mp4']) {
      const f = `public/film/${id}.${ext}`;
      expect(existsSync(f), f).toBe(true);
      expect(statSync(f).size, f).toBeGreaterThan(50_000);
      expect(statSync(f).size, f).toBeLessThan(2_500_000);
    }
    for (const f of readdirSync('public/film')) expect(FILM_IDS).toContain(f.replace(/\.\w+$/, ''));
  });

  it('laufen alle genau einmal in der Story', () => {
    const used = [...story.matchAll(/film\(s, '(\w+)'[,)]/g)].map((m) => m[1]);
    expect(used.sort()).toEqual([...FILM_IDS].sort());
  });

  it('werden in Abschnitten vorgeladen, die es gibt', () => {
    const boot = ['boot.optin'];
    for (const id of FILM_IDS) for (const p of FILM[id].preload) {
      expect([...boot, ...PHASE_ORDER].includes(p) || p.startsWith('ending.'), p).toBe(true);
      expect(filmsFor(p)).toContain(id);
    }
  });
});
