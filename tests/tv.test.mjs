import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLIPS, INTRUDED, isClip, waitingRoomClip } from '../src/tv/programme';
import { PHASE_ORDER } from '../src/story/extras/order';

describe('Fernsehen', () => {
  it('hat zu jeder Sendung beide Dateien, klein genug fürs Web', () => {
    for (const id of CLIPS) for (const ext of ['webm', 'mp4']) {
      const f = `public/tv/${id}.${ext}`;
      expect(existsSync(f), f).toBe(true);
      expect(statSync(f).size, f).toBeGreaterThan(5_000);
      expect(statSync(f).size, f).toBeLessThan(1_000_000);
    }
    for (const f of readdirSync('public/tv')) expect(isClip(f.replace(/\.\w+$/, '')), f).toBe(true);
  });

  it('kennt jede Sendung, die die Story abspielt', () => {
    const src = readFileSync('src/story/extras/scenes.ts', 'utf8');
    const used = [...src.matchAll(/show\(s, '(\w+)'/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(8);
    for (const id of used) expect(isClip(id), id).toBe(true);
  });

  it('lässt der Story ihren Fernseher und kippt ab Akt 2', () => {
    expect(waitingRoomClip('act1.waiting')).toBeNull();
    expect(waitingRoomClip('act3.tv')).toBeNull();
    expect(waitingRoomClip('boot.title')).toBeNull();
    for (const p of PHASE_ORDER) {
      const c = waitingRoomClip(p);
      if (c) expect(c).toBe(p.startsWith('act1.') ? 'sonni' : 'sonni_417');
    }
  });

  it('stört nur Monitore, die es gibt', () => {
    const level = readFileSync('src/world/levels/studioMorgenrot.ts', 'utf8');
    for (const id of Object.values(INTRUDED).flat()) expect(level).toContain(`'${id}'`);
  });
});
