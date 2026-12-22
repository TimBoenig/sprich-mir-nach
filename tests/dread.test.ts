import { describe, expect, it } from 'vitest';
import { DreadPlanner, HAUNTS, PLAN, QUIET_AFTER_APPARITION, type HauntId, type PlannerView } from '../src/dread/planner';

/** Fester Zufall, damit die Läufe wiederholbar sind. */
const rng = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const tierOf = (id: HauntId) => HAUNTS.find((h) => h.id === id)!.tier;

function run(seconds: number, view: Partial<PlannerView> & { act: number }, p = new DreadPlanner(rng()), can?: (id: HauntId) => boolean) {
  const out: { t: number; id: HauntId }[] = [];
  const v: PlannerView = { busy: false, safe: false, dark: true, ...view };
  for (let t = 0; t < seconds; t += 0.1) { const id = p.update(0.1, v, can); if (id) out.push({ t, id }); }
  return out;
}

describe('dread planner', () => {
  it('Akt 1 bleibt fröhlich: höchstens drei Kleinigkeiten, keine Zeichen, keine Erscheinung', () => {
    const got = run(20 * 60, { act: 1, dark: false });
    expect(got.length).toBeGreaterThan(0);
    expect(got.length).toBeLessThanOrEqual(3);
    expect(got[0].t).toBeGreaterThanOrEqual(PLAN[1].small!.first[0] - 0.2);
    for (const g of got) { expect(tierOf(g.id)).toBe('small'); expect(['turn_to_you', 'heads_follow', 'gast']).toContain(g.id); }
  });

  it('vor und nach dem Spiel passiert nichts', () => {
    expect(run(600, { act: 0 })).toEqual([]);
  });

  it('Erscheinungen halten Budget und Mindestabstand, danach ist Ruhe', () => {
    for (const act of [2, 3, 4]) {
      const got = run(30 * 60, { act });
      const app = got.filter((g) => tierOf(g.id) === 'apparition');
      const plan = PLAN[act].apparition!;
      expect(app.length).toBe(plan.max);
      for (let i = 1; i < app.length; i++) expect(app[i].t - app[i - 1].t).toBeGreaterThanOrEqual(plan.gap[0] - 0.2);
      for (const a of app) expect(got.some((g) => g.t > a.t && g.t < a.t + QUIET_AFTER_APPARITION - 0.2)).toBe(false);
    }
  });

  it('es wird von Akt zu Akt dichter', () => {
    const n = (act: number) => run(10 * 60, { act }).length;
    expect(n(3)).toBeGreaterThan(n(2));
    expect(n(4)).toBeGreaterThan(n(3));
  });

  it('nie zweimal dasselbe direkt hintereinander in einer Stufe', () => {
    const got = run(30 * 60, { act: 4 });
    for (const tier of ['small', 'sign'] as const) {
      const ids = got.filter((g) => tierOf(g.id) === tier).map((g) => g.id);
      for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
    }
  });

  it('in Situationen und sicheren Kabinen passiert nichts, danach bleiben ruhige Sekunden', () => {
    expect(run(900, { act: 3, busy: true })).toEqual([]);
    expect(run(900, { act: 3, safe: true })).toEqual([]);
    // Danach kommt nicht alles auf einmal
    const p = new DreadPlanner(rng());
    run(900, { act: 3, busy: true }, p);
    const after = run(10, { act: 3 }, p);
    expect(after.length).toBe(0);
    // Die Uhren sind aber vorgelaufen: Eine Erscheinung lässt nicht noch einmal die volle Zeit auf sich warten.
    expect(run(40, { act: 3 }, p).some((g) => tierOf(g.id) === 'apparition')).toBe(true);
  });

  it('nach einem Schock der Regie kommt nichts obendrauf', () => {
    const p = new DreadPlanner(rng());
    run(200, { act: 3 }, p);
    p.noteShock(25);
    expect(run(24, { act: 3 }, p)).toEqual([]);
  });

  it('Licht und Dunkel: Lampenausfall nur im Dunkeln, Flackern nur bei Licht', () => {
    expect(run(30 * 60, { act: 3, dark: false }).some((g) => g.id === 'torch_fail')).toBe(false);
    expect(run(30 * 60, { act: 3, dark: true }).some((g) => g.id === 'light_flick')).toBe(false);
    expect(run(30 * 60, { act: 3, dark: true }).some((g) => g.id === 'torch_fail')).toBe(true);
  });

  it('was im Raum nicht geht, wird nicht gewählt und nicht aufs Budget gezählt', () => {
    const got = run(30 * 60, { act: 2 }, new DreadPlanner(rng()), (id) => tierOf(id) !== 'apparition');
    expect(got.some((g) => tierOf(g.id) === 'apparition')).toBe(false);
    const p = new DreadPlanner(rng());
    run(600, { act: 2 }, p, (id) => tierOf(id) !== 'apparition');
    expect(p.apparitionAllowed()).toBe(true);
  });

  it('Erscheinung außer der Reihe zählt aufs Budget', () => {
    const p = new DreadPlanner(rng());
    p.setAct(2);
    for (let i = 0; i < PLAN[2].apparition!.max; i++) { expect(run(QUIET_AFTER_APPARITION + 1, { act: 2, busy: true }, p)).toEqual([]); expect(p.apparitionAllowed()).toBe(true); p.noteApparition(); }
    run(QUIET_AFTER_APPARITION + 1, { act: 2, busy: true }, p);
    expect(p.apparitionAllowed()).toBe(false);
    expect(run(20 * 60, { act: 2 }, p).some((g) => tierOf(g.id) === 'apparition')).toBe(false);
  });
});
