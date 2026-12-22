import { describe, expect, it } from 'vitest';
import sound from '../public/sound/manifest.json';
import { musicMix } from '../src/audio/music';
import { pickSpeaker } from '../src/audio/radio';
import { ROOM_SOUNDS } from '../src/audio/rooms';
import { ACT_CUES, PHASE_CUES, Presence, cueFor, musicTension } from '../src/audio/score';
import { PHASE_ORDER } from '../src/story/extras/order';
import { ROOM_MOODS, moodFor } from '../src/world/style/mood';

const manifest = sound as unknown as { loops: Record<string, unknown>; scores: Record<string, number> };
const SCENE = { safe: false, driving: false, listening: false };

describe('Musikregie', () => {
  it('kennt nur echte Abschnitte und vorhandene Themen', () => {
    for (const id of Object.keys(PHASE_CUES)) expect(PHASE_ORDER, id).toContain(id);
    for (const c of [...Object.values(ACT_CUES), ...Object.values(PHASE_CUES)]) if (c.theme) expect(manifest.loops, c.theme).toHaveProperty(c.theme);
    expect(manifest.loops).toHaveProperty('mus_hausfunk');
    expect(cueFor('act3.gibtesnicht')).toBe(ACT_CUES.act3);
    expect(cueFor(null)).toBe(ACT_CUES.boot);
  });

  it('spielt nie länger als vier Abschnitte dasselbe Thema (ab Akt 2)', () => {
    let run = 0, last: string | null = null;
    for (const id of PHASE_ORDER.filter((p) => !p.startsWith('act1'))) {
      const t = cueFor(id).theme;
      run = t && t === last ? run + 1 : 1;
      last = t;
      expect(run, id).toBeLessThanOrEqual(4);
    }
  });

  it('setzt nach der Anlaufpause ein, schweigt zwischendurch und ist in Gefahr sofort da', () => {
    const p = new Presence();
    p.enter({ theme: 'mus_gang', level: 1, heat: 0, wait: 5, play: 10, rest: 8, radio: 0 });
    const run = (s: number): number => { let v = 0; for (let i = 0; i < s * 10; i++) v = p.update(0.1, false); return v; };
    expect(run(4)).toBe(0);
    expect(run(2)).toBe(1);
    expect(run(10)).toBe(0);
    expect(p.update(0.1, true)).toBe(1);
    expect(run(5)).toBe(1);
  });

  it('lässt in den Pausen nur das Haus übrig und tritt beim Hinhören zurück', () => {
    const on = musicMix(0.5, { ...SCENE, theme: 0.8, present: 1 }), off = musicMix(0.5, { ...SCENE, theme: 0.8, present: 0 });
    expect(on.theme).toBeGreaterThan(0.8);
    expect(off.theme + off.box + off.dread + off.tension + off.terror).toBeLessThan(0.01);
    expect(musicMix(0.5, { ...SCENE, listening: true, theme: 0.8 }).theme).toBeCloseTo(on.theme / 4);
    expect(musicMix(0.5, { ...SCENE, safe: true, theme: 0.8 }).theme).toBe(0);
  });

  it('hört echte Gefahr ungedämpft', () => {
    expect(musicTension(0.95, 0.4)).toBe(0.95);
    expect(musicTension(0.4, 0.8)).toBeGreaterThan(0.4);
  });
});

describe('Hausfunk', () => {
  const at = (x: number) => ({ x, y: 2, z: 0 });
  it('kommt nur aus einem Nachbarraum in Hörweite', () => {
    const all = [{ id: 'a', room: 'foyer', at: at(0) }, { id: 'b', room: 'maske', at: at(5) }, { id: 'c', room: 'archiv', at: at(4) }, { id: 'd', room: 'maske', at: at(40) }];
    for (const r of [0, 0.5, 0.99]) expect(pickSpeaker(all, 'foyer', ['maske'], at(0), () => r)?.id).toBe('b');
    expect(pickSpeaker(all, 'foyer', [], at(0))).toBeNull();
  });
});

describe('Farbstimmung', () => {
  it('gilt nur für echte Räume und bleibt ein Hauch', () => {
    for (const [id, m] of Object.entries(ROOM_MOODS)) {
      expect(ROOM_SOUNDS, id).toHaveProperty(id);
      for (const v of m) expect(Math.abs(v - 1)).toBeLessThanOrEqual(0.18);
    }
    expect(moodFor('gibtesnicht', 1)).toEqual([1, 1, 1]);
    expect(moodFor('archiv', 0)[2]).toBeGreaterThan(moodFor('archiv', 1)[2]);
  });
});

describe('Einmalige Stücke', () => {
  it('haben genau die Längen, auf die die Bilder geschnitten sind', () => {
    const want = { mus_einleitung: 53.6, mus_abspann: 72, mus_abspann_hell: 72, mus_ende_a: 32, mus_ende_a_hell: 32, mus_ende_b: 44, mus_ende_c: 40, mus_ende_d: 38 };
    for (const [id, s] of Object.entries(want)) expect(manifest.scores[id], id).toBeCloseTo(s, 1);
  });
});
