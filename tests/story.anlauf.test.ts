// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { erinnert, installAnlauf, merke, versuche } from '../src/story/extras/anlauf';
import { KOMMT, naht } from '../src/story/extras/tuerzu';
import { touchCost } from '../src/story/extras/flucht';

const handlers: Record<string, (e: unknown) => void> = {};
const bus = { on: (id: string, fn: (e: unknown) => void) => { handlers[id] = fn; return () => {}; } };
const s = (phaseId: string) => ({ phaseId, alive: true });
const enter = (to: string): void => handlers['phase:change']({ to });
const die = (): void => handlers['player:death']({});

describe('Anlauf nach einem Fehler', () => {
  beforeEach(() => installAnlauf({ bus } as never));
  it('steigt nach dem Tod dort ein, wo die Gefahr begann', () => {
    enter('a'); expect(erinnert(s('a'))).toBeNull();
    merke(s('a'), { visit: 2 }); expect(erinnert(s('a'))).toBeNull(); // noch derselbe Versuch
    die(); enter('a');
    expect(erinnert(s('a'))).toEqual({ visit: 2 });
    expect(versuche()).toBe(1);
  });
  it('vor der Gefahr gestorben, neu geladen oder weitergegangen: der ganze Abschnitt', () => {
    enter('a'); die(); enter('a'); expect(erinnert(s('a'))).toBeNull();
    merke(s('a'), {}); enter('a'); expect(erinnert(s('a'))).toBeNull();
    merke(s('a'), {}); die(); enter('boot.title'); enter('a'); expect(erinnert(s('a'))).toBeNull();
  });
});

describe('Falsche Tür', () => {
  it('lässt eine Schrecksekunde Zeit und wird dann schneller', () => {
    expect(naht(0)).toBe(KOMMT.from);
    expect(naht(0.8)).toBeGreaterThan(KOMMT.from * 0.9);
    expect(naht(KOMMT.seconds)).toBe(0);
    expect(naht(KOMMT.seconds, 1.6)).toBeGreaterThan(0);
  });
});

it('oft berührt werden führt nicht direkt in Ende B', () => {
  let sum = 0;
  for (let n = 1; n <= 9; n++) sum += touchCost(n);
  expect(sum).toBeLessThanOrEqual(25);
});
