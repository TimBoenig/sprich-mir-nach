// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { line } from '../src/story/lines';
import { EchoRoom, STEP } from '../src/story/extras/echo';
import { phaseIndex } from '../src/story/extras/order';
import { makePoses, POSES, PoseReader } from '../src/story/extras/reverse';
import { ARRIVALS, NEIGHBOUR, SLIDES } from '../src/story/extras/slides';
import { PHASES } from '../src/world/game/names';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';

const pictures = Object.keys(import.meta.glob('../public/dia/*.webp', { query: '?url' }));
const rest = { yaw: 0, pitch: 0, roll: 0 };

describe('Fassung 5: Reihenfolge', () => {
  it('die drei Abschnitte stehen an ihrem Platz und haben einen Weltzustand', () => {
    const chain = (...ids: string[]): void => { for (let i = 1; i < ids.length; i++) expect(phaseIndex(ids[i]), ids[i]).toBeGreaterThan(phaseIndex(ids[i - 1])); };
    chain('act3.booth2', 'act3.slides', 'act3.show');
    chain('act3.dontlook', 'act3.reverse', 'act3.smilegate');
    chain('act4.place', 'act4.echo', 'act4.return');
    for (const id of ['act3.slides', 'act3.reverse', 'act4.echo']) expect(PHASES.some((p) => p.phase === id), id).toBe(true);
  });
});

describe('Lichtbildvortrag', () => {
  it('jeder Platz im Saal wird genau einmal besetzt, der Nachbar zuletzt', () => {
    const seats = studioMorgenrot.rooms.find((r) => r.id === 'sendesaal')!.props!.map((p) => p.id).filter((id) => /^saal_r_\d+$/.test(id!));
    expect(new Set(ARRIVALS).size).toBe(ARRIVALS.length);
    expect(ARRIVALS).not.toContain(NEIGHBOUR);
    expect([...ARRIVALS, NEIGHBOUR].map((i) => `saal_r_${i}`).sort()).toEqual([...seats].sort());
  });
  it('jedes Dia hat Bild und Beschriftung, jede Gestalt eine Haltezeit', () => {
    for (const d of [...SLIDES.flatMap((x) => x.img ?? []), 'saal']) expect(pictures.includes(`../public/dia/${d}.webp`), d).toBe(true);
    for (const d of SLIDES) { expect(line(d.caption).text).toBeTruthy(); expect(!!d.figure).toBe(!!d.hold); }
    expect(SLIDES.filter((d) => d.figure)).toHaveLength(3);
  });
});

describe('Nachabgleich', () => {
  it('jede Haltung kommt zweimal vor, nie zweimal hintereinander', () => {
    for (let n = 0; n < 200; n++) {
      const p = makePoses();
      for (const x of POSES) expect(p.filter((y) => y === x)).toHaveLength(2);
      for (let i = 1; i < p.length; i++) expect(p[i]).not.toBe(p[i - 1]);
    }
  });
  it('erkennt gehaltene Haltungen, nicht ein kurzes Zucken', () => {
    const run = (h: Partial<typeof rest>, away: boolean, seconds: number): string | null => {
      const r = new PoseReader(); let out: string | null = null;
      for (let t = 0; t < seconds; t += 0.05) out ??= r.update({ ...rest, ...h }, away, 0.05);
      return out;
    };
    expect(run({}, false, 3)).toBeNull();
    expect(run({ roll: -0.3 }, false, 0.1)).toBeNull();
    expect(run({ roll: -0.3 }, false, 1)).toBe('left');
    expect(run({ roll: 0.3 }, false, 1)).toBe('right');
    expect(run({ yaw: 0.6 }, false, 1)).toBe('turn');
    expect(run({}, true, 1)).toBe('turn');
  });
});

describe('Hallraum', () => {
  const run = (r: EchoRoom, voice: string, seconds: number): string[] => {
    const out: string[] = [];
    for (let t = 0; t < seconds; t += 0.05) { const e = r.update(voice, 0.05); if (e) out.push(e); }
    return out;
  };
  it('Flüstern macht Licht und lockt nichts an', () => {
    const r = new EchoRoom(), d = r.distance;
    for (let i = 0; i < 10; i++) expect([...run(r, 'whisper', 1), ...run(r, 'silent', 3)]).toEqual([]);
    expect(r.light).toBeGreaterThan(0);
    expect(r.distance).toBe(d);
  });
  it('laute Stimme und lange Dunkelheit holen es näher, Rufen am meisten', () => {
    const r = new EchoRoom(), d = r.distance;
    expect(run(r, 'speech', 1)).toEqual(['speech']);
    expect(r.distance).toBeCloseTo(d - STEP.speech);
    const dark = new EchoRoom();
    expect(run(dark, 'silent', 13)).toEqual(['dark']);
    expect(STEP.shout).toBeGreaterThan(STEP.speech);
  });
  it('steht es am Spieler, weicht es danach wieder zurück', () => {
    const r = new EchoRoom();
    run(r, 'shout', 8);
    expect(r.touching).toBe(true);
    r.retreat();
    expect(r.touching).toBe(false);
  });
  it('mit jedem Vorhang klingt das Licht kürzer nach', () => {
    const after = (dead: number): number => { const r = new EchoRoom(); r.dead = dead; run(r, 'whisper', 2); run(r, 'silent', 1); return r.light; };
    expect(after(3)).toBeLessThan(after(0));
  });
});
