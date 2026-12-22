import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FASSUNGEN, ausschnitt, fassung } from '../src/world/build/bilder';

const root = process.cwd();
const da = (ref) => existsSync(join(root, 'public/bilder', `${ref.split(':')[0]}.webp`));

describe('Bilder im Haus', () => {
  it('jede Fassung und jeder feste Verweis hat eine Datei', () => {
    for (const [name, l] of Object.entries(FASSUNGEN)) for (const ref of [name, ...l.map((x) => x[1])]) expect(da(ref), ref).toBe(true);
    const lies = (f) => readFileSync(join(root, f), 'utf8');
    const text = readdirSync(join(root, 'src/world/levels')).map((f) => lies(`src/world/levels/${f}`)).join('\n');
    const refs = [...text.matchAll(/bild: '([^']+)'/g)].map((m) => m[1]);
    const docs = /DOC_BILD[^{]*\{([\s\S]*?)\n\};/.exec(lies('src/story/extras/clues.ts'))[1];
    refs.push(...[...docs.matchAll(/\['([^']+)'(?:, '([^']+)')?\]/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean));
    expect(refs.length).toBeGreaterThan(20);
    for (const ref of [...refs, 'technik', 'weihnacht', 'gaeste', 'gaeste_leer', 'stimmen', 'stimmen_leer', 'konzert', 'stimme', 'sonni', 'ruhe']) expect(da(ref), ref).toBe(true);
  });

  it('wechselt mit dem Verfall die Fassung und behält das Feld', () => {
    expect(fassung('ausflug', 0)).toBe('ausflug');
    expect(fassung('ausflug', 0.15)).toBe('ausflug_2');
    expect(fassung('ausflug', 0.9)).toBe('ausflug_4');
    expect(fassung('kinder:3', 0.7)).toBe('kinder_2:3');
    expect(fassung('juna', 1)).toBe('juna');
  });

  it('schneidet Felder aus Bögen, ohne den Nachbarn zu berühren', () => {
    const a = ausschnitt('stimmen:8', 900, 900);
    expect(a.x).toBeGreaterThan(600); expect(a.x + a.w).toBeLessThan(900);
    expect(ausschnitt('juna', 400, 500)).toEqual({ x: 0, y: 0, w: 400, h: 500 });
  });

  it('bleibt klein genug für die Ladezeit', () => {
    const dir = join(root, 'public/bilder'), sum = readdirSync(dir).reduce((n, f) => n + statSync(join(dir, f)).size, 0);
    expect(sum).toBeLessThan(1.6e6);
  });
});
