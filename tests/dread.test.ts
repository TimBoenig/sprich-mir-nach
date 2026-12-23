import { describe, expect, it } from 'vitest';
import { AUFTRITTE, AUFTRITT_GAP, DreadPlanner, FADEN_GAP, HAUNTS, PLAN, QUIET_AFTER_APPARITION, hauntTier, type HauntId, type PlannerView } from '../src/dread/planner';
import { stufe } from '../src/horror/bogen';
import { PHASE_ORDER } from '../src/story/extras/order';

/** Fester Zufall, damit die Läufe wiederholbar sind. */
const rng = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
/** Ein Abschnitt im Aufbau, in dem kein Auftritt ansteht. */
const AUFBAU: Record<number, string> = { 0: 'boot.title', 1: 'act1.start', 2: 'act2.listen1', 3: 'act3.mask', 4: 'act4.memory' };
const ohneAuftritt = (id: HauntId) => hauntTier(id) !== 'apparition' && id !== 'gast';

function run(seconds: number, view: Partial<PlannerView> & { act: number }, p = new DreadPlanner(rng()), can?: (id: HauntId) => boolean) {
  const out: { t: number; id: HauntId }[] = [];
  const v: PlannerView = { phase: AUFBAU[view.act], busy: false, safe: false, dark: true, ...view };
  for (let t = 0; t < seconds; t += 0.1) { const id = p.update(0.1, v, can); if (id) out.push({ t, id }); }
  return out;
}
/** Alle Abschnitte nacheinander, jeder gleich lang. */
function durchlauf(seconds: number, seed = 7, can?: (id: HauntId, phase: string) => boolean) {
  const p = new DreadPlanner(rng(seed));
  let off = 0;
  return PHASE_ORDER.flatMap((phase) => {
    const got = run(seconds, { act: Number(phase[3]), phase, dark: phase[3] !== '1' }, p, (id) => can?.(id, phase) ?? true).map((g) => ({ ...g, t: g.t + off, phase }));
    off += seconds;
    return got;
  });
}

describe('dread planner', () => {
  it('Akt 1 bleibt fröhlich: höchstens zwei Kleinigkeiten und der Gast', () => {
    const got = durchlauf(180).filter((g) => g.phase.startsWith('act1'));
    expect(got.filter((g) => g.id === 'gast').length).toBe(1);
    expect(got.length).toBeLessThanOrEqual(3);
    for (const g of got) expect(['turn_to_you', 'heads_follow', 'gast']).toContain(g.id);
  });

  it('vor und nach dem Spiel passiert nichts', () => {
    expect(run(600, { act: 0 })).toEqual([]);
  });

  it('jeder Auftritt kommt höchstens einmal, in seinem Fenster, mit Abstand und Ruhe danach', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const got = durchlauf(150, seed);
      const auf = got.filter((g) => hauntTier(g.id) === 'apparition');
      expect(auf.length).toBeLessThanOrEqual(AUFTRITTE.length);
      expect(auf.length).toBeGreaterThanOrEqual(10);
      const at = (p: string) => (PHASE_ORDER as readonly string[]).indexOf(p);
      for (const g of auf) expect(AUFTRITTE.some((a) => a.ids.includes(g.id) && at(g.phase) >= at(a.von) && at(g.phase) <= at(a.bis))).toBe(true);
      const faden = (id: HauntId) => AUFTRITTE.some((a) => a.faden && a.ids.includes(id));
      for (let i = 1; i < auf.length; i++) expect(auf[i].t - auf[i - 1].t).toBeGreaterThanOrEqual((faden(auf[i].id) ? FADEN_GAP : AUFTRITT_GAP) - 0.2);
      for (const a of auf) if (a.id !== 'gast') expect(got.some((g) => g.t > a.t && g.t < a.t + QUIET_AFTER_APPARITION - 0.2)).toBe(false);
      // Zweimal gibt es nur den Gast und den Nachgänger.
      const mal = (id: HauntId) => auf.filter((g) => g.id === id).length;
      for (const id of new Set(auf.map((g) => g.id))) expect(mal(id)).toBeLessThanOrEqual(['gast_leer', 'follower'].includes(id) ? 2 : 1);
    }
  });

  it('in Ruhe und Spitze passiert nichts, in der Erholung nur Kleinigkeiten', () => {
    for (const g of durchlauf(300)) {
      if (g.phase.startsWith('act1')) continue;
      expect(['aufbau', 'erholung']).toContain(stufe(g.phase));
      if (stufe(g.phase) === 'erholung') expect(hauntTier(g.id)).toBe('small');
    }
  });

  it('ein Auftritt, der im Raum nicht geht, bleibt offen und wird nicht erzwungen', () => {
    const p = new DreadPlanner(rng());
    expect(run(60, { act: 2, phase: 'act2.foley' }, p, ohneAuftritt).every((g) => ohneAuftritt(g.id))).toBe(true);
    expect(run(200, { act: 2, phase: 'act2.foley' }, p).some((g) => hauntTier(g.id) === 'apparition')).toBe(true);
  });

  it('was doch keinen Platz fand, kommt bei nächster Gelegenheit noch einmal', () => {
    const p = new DreadPlanner(rng());
    const view: PlannerView = { act: 4, phase: 'act4.archive', busy: false, safe: false, dark: true };
    const first = () => { for (let t = 0; t < 200; t += 0.1) { const id = p.update(0.1, view, (h) => h === 'kopie_worte'); if (id) return id; } return null; };
    expect(first()).toBe('kopie_worte');
    p.misslungen();
    expect(first()).toBe('kopie_worte');
    expect(first()).toBe(null);
  });

  it('das Licht geht nur einmal aus, damit danach jemand dasteht', () => {
    expect(AUFTRITTE.filter((a) => a.ids.includes('versammlung')).length).toBe(1);
    expect(durchlauf(300).filter((g) => g.id === 'versammlung').length).toBeLessThanOrEqual(1);
  });

  it('nie zweimal dasselbe direkt hintereinander in einer Stufe', () => {
    const got = run(30 * 60, { act: 4 }, undefined, ohneAuftritt);
    for (const tier of ['small', 'sign'] as const) {
      const ids = got.filter((g) => hauntTier(g.id) === tier).map((g) => g.id);
      expect(ids.length).toBeGreaterThan(5);
      for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
    }
  });

  it('eigene Worte und gleicher Atem höchstens einmal im Spiel', () => {
    const got = run(60 * 60, { act: 3 }, undefined, ohneAuftritt);
    for (const h of HAUNTS.filter((x) => x.once)) expect(got.filter((g) => g.id === h.id).length).toBeLessThanOrEqual(1);
  });

  it('in Situationen und sicheren Kabinen passiert nichts, danach bleiben ruhige Sekunden', () => {
    expect(run(900, { act: 3, busy: true })).toEqual([]);
    expect(run(900, { act: 3, safe: true })).toEqual([]);
    const p = new DreadPlanner(rng());
    run(900, { act: 3, busy: true }, p);
    expect(run(4, { act: 3 }, p)).toEqual([]);
  });

  it('nach einem Schreck der Story kommt nichts obendrauf', () => {
    const p = new DreadPlanner(rng());
    run(200, { act: 3 }, p);
    p.noteShock(40);
    expect(run(39, { act: 3 }, p)).toEqual([]);
  });

  it('Flackern nur bei Licht, Kleinigkeiten beginnen nicht sofort', () => {
    expect(run(30 * 60, { act: 3, dark: true }).some((g) => g.id === 'light_flick')).toBe(false);
    expect(run(30 * 60, { act: 2, dark: false }, undefined, ohneAuftritt)[0].t).toBeGreaterThanOrEqual(PLAN[2].small!.first[0] - 0.2);
  });

  it('Reaktion auf die Webcam nur im Aufbau und nicht kurz nach einem Auftritt', () => {
    const p = new DreadPlanner(rng());
    p.setAct(3);
    expect(p.apparitionAllowed('act3.mask')).toBe(true);
    expect(p.apparitionAllowed('act3.plan')).toBe(false);
    p.noteApparition();
    expect(p.apparitionAllowed('act3.mask')).toBe(false);
  });
});
