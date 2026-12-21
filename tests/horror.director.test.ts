import { describe, expect, it } from 'vitest';
import { BlinkRoom, Listen } from '../src/horror';
import { Sim } from './horror.sim';

describe('Horror: Regie', () => {
  it('Akt 1 bleibt fröhlich: kein Schock in 15 Minuten', () => {
    const sim = new Sim(5); sim.sys.setAct(1);
    sim.run(900, {}, 10);
    expect(sim.of('shock').length).toBe(0);
  });

  it('Akt 2: Schocks im Budget und jeder ungezwungene vorher angekündigt', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const sim = new Sim(seed); sim.sys.setAct(2);
      sim.run(900, {}, 10);
      const shocks = sim.of('shock');
      expect(shocks.length).toBeLessThanOrEqual(2);
      for (const s of shocks) expect(sim.of('sound').some(e => e.cue === 'telegraph_' + s.id)).toBe(true);
    }
  });

  it('nach einer Situation echte Pause; ab Akt 3 wird genau eine gebrochen', () => {
    const sim = new Sim(9); sim.sys.setAct(3);
    sim.run(5, {});
    void sim.sys.run(new Listen({ duration: 10, provocations: [] }));
    sim.run(11, {});
    expect(sim.sys.director.phase).toBe('relax');
    sim.run(40, {});
    expect(sim.of('shock').filter(s => s.id === 'false_relax').length).toBe(1);
  });

  it('zwei Patzer kurz hintereinander = verdienter Schock, einer allein nicht', () => {
    const sim = new Sim(); sim.sys.setAct(2); sim.run(5, {}, 10);
    const before = sim.of('shock').length;
    sim.sys.director.give('noise');
    expect(sim.of('shock').length).toBe(before);
    sim.sys.director.give('noise');
    expect(sim.of('shock').length).toBe(before + 1);
  });

  it('Verfall wandert im Akt-Rahmen aus story.md', () => {
    const sim = new Sim(); sim.sys.setAct(2);
    sim.run(2, {});
    const first = sim.of('decay').at(-1)!.target;
    sim.run(1500, {}, 5);
    const last = sim.of('decay').at(-1)!.target;
    expect(first).toBeGreaterThanOrEqual(0.55);
    expect(last).toBeGreaterThan(first);
    expect(last).toBeLessThanOrEqual(0.8);
  });

  it('Spannung steigt in Situationen und fällt danach langsam', () => {
    const sim = new Sim(); sim.sys.setAct(2); sim.run(5);
    const before = sim.sys.director.tension;
    void sim.sys.run(new Listen({ duration: 20, provocations: [] }));
    sim.run(15, {});
    const during = sim.sys.director.tension;
    sim.run(10, {});
    expect(during).toBeGreaterThan(before + 0.2);
    expect(sim.sys.director.tension).toBeLessThan(during);
  });

  it('Schrei ab Akt 2: +6 %, und er kommt zehn Minuten später zurück', () => {
    const sim = new Sim(); sim.sys.setAct(2); sim.run(1);
    sim.run(0.5, { shout: true });
    expect(sim.gave('give.scream')).toBe(6);
    sim.run(610, {}, 5);
    expect(sim.of('voice_echo').some(e => e.clip === 'SCHREI_1')).toBe(true);
  });

  it('zwei Gesichter: SYS_ZWEI_01 einmal je Akt', () => {
    const sim = new Sim(); sim.sys.setAct(2); sim.run(1);
    sim.run(5, { faces: 2 });
    sim.run(5, { faces: 2 });
    expect(sim.of('line').filter(l => l.id === 'SYS_ZWEI_01').length).toBe(1);
  });

  it('parallele Situationen: Lauschen im Blinzel-Raum, Tod beendet beide', async () => {
    const sim = new Sim(); sim.sys.setAct(4); sim.run(1);
    const room = sim.sys.run(new BlinkRoom({ provoke: false, startDistance: 2 }));
    const listen = sim.sys.run(new Listen({ duration: 0, provocations: [] }));
    expect(sim.sys.active.length).toBe(2);
    sim.run(5, { away: true });
    await expect(room).resolves.toBe('failed');
    await expect(listen).resolves.toBe('aborted');
  });
});

describe('Horror: Skript-Zeilen der Sinne', () => {
  const ids = (sim: Sim) => sim.of('line').map(l => l.id);
  it('Kamera abgedeckt: SYS_CAM_01/03 nach 3 s, SYS_CAM_02 nach 5 s, ohne eigenen Text', () => {
    const sim = new Sim(); sim.sys.setAct(2); sim.run(1);
    sim.run(7, { covered: true });
    expect(ids(sim)).toEqual(expect.arrayContaining(['SYS_CAM_01', 'SYS_CAM_02', 'SYS_CAM_03']));
    expect(sim.of('line').filter(l => l.id.startsWith('SYS_')).every(l => l.text === '')).toBe(true);
  });
  it('Mikro stumm: SYS_MIC_01, 02, 03', () => {
    const sim = new Sim(); sim.sys.setAct(2); sim.run(1);
    sim.run(10, { muted: true });
    expect(ids(sim)).toEqual(expect.arrayContaining(['SYS_MIC_01', 'SYS_MIC_02', 'SYS_MIC_03']));
  });
  it('aufgestanden: SYS_WEG_01, 02; zurück ab 75 %: SYS_WEG_03', () => {
    const sim = new Sim(); sim.sys.setAct(2); sim.run(1);
    sim.sys.completeness.give('give.noise', 80);
    sim.run(12, { face: false });
    sim.run(1, {});
    expect(ids(sim)).toEqual(expect.arrayContaining(['SYS_WEG_01', 'SYS_WEG_02', 'SYS_WEG_03']));
  });
  it('Schreie: SYS_SCHREI_02 beim ersten, SYS_SCHREI_03 ab dem dritten; Dan-ke nach Zuwachs', () => {
    const sim = new Sim(); sim.sys.setAct(2); sim.run(1);
    for (let i = 0; i < 3; i++) { sim.run(0.3, { shout: true }); sim.run(3, {}); }
    expect(ids(sim).filter(i => i === 'SYS_SCHREI_02').length).toBe(1);
    expect(ids(sim)).toContain('SYS_SCHREI_03');
    sim.sys.director.give('noise');
    expect(ids(sim)).toContain('A2_SON_07');
  });
});
