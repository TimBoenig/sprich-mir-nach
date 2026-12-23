import { describe, expect, it } from 'vitest';
import { BOGEN, SCHLAEGE, VERDIENT, stufe, wucht } from '../src/horror/bogen';
import { PHASE_ORDER } from '../src/story/extras/order';
import { Sim } from './horror.sim';

const sources = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const source = Object.entries(sources).filter(([f]) => !f.endsWith('bogen.ts')).map(([, t]) => t).join('\n');

describe('Spannungsbogen', () => {
  it('jeder Abschnitt hat seinen Platz in der Kurve', () => {
    for (const p of PHASE_ORDER) expect(BOGEN[p], p).toBeDefined();
    expect(Object.keys(BOGEN).length).toBe(PHASE_ORDER.length);
  });

  it('nie mehr als drei Abschnitte im Aufbau oder in der Spitze hintereinander ohne Wechsel, und nach jeder Spitze irgendwann Luft', () => {
    let gleich = 0, ohneLuft = 0, last = '';
    for (const p of PHASE_ORDER.filter((x) => !x.startsWith('act1'))) {
      const s = stufe(p);
      gleich = s === last ? gleich + 1 : 1; last = s;
      ohneLuft = s === 'ruhe' || s === 'erholung' ? 0 : ohneLuft + 1;
      if (s === 'aufbau' || s === 'spitze') expect(gleich, p).toBeLessThanOrEqual(3);
      expect(ohneLuft, p).toBeLessThanOrEqual(5);
    }
  });

  it('volle Schläge: wenige, höchstens einer je Abschnitt, und jeder kommt im Spiel wirklich vor', () => {
    const orte = Object.values(SCHLAEGE);
    expect(orte.length).toBeLessThanOrEqual(8);
    expect(new Set(orte).size).toBe(orte.length);
    for (const id of [...Object.keys(SCHLAEGE), ...VERDIENT]) {
      expect(wucht(id)).toBe('schlag');
      expect(id.startsWith('flucht_') ? source.includes(`id: '${id.slice(7)}'`) : source.includes(`'${id}'`), id).toBe(true);
    }
  });

  it('Schlag blitzt, Stich nicht, Loch hat weder Knall noch Bildriss', () => {
    const sim = new Sim(); sim.sys.setAct(3); sim.run(1);
    const types = (id: string) => { const n = sim.events.length; sim.sys.scriptedShock(id, 0.9); return sim.events.slice(n); };
    const schlag = types('dia_nachbar'), stich = types('lager_licht'), loch = types('stromausfall');
    expect(schlag.some((e) => e.type === 'flash')).toBe(true);
    expect(stich.some((e) => e.type === 'flash')).toBe(false);
    expect(stich.find((e) => e.type === 'shock')).toMatchObject({ art: 'stich' });
    expect((stich.find((e) => e.type === 'shock') as { intensity: number }).intensity).toBeLessThanOrEqual(0.6);
    expect(loch.map((e) => e.type)).toEqual(['shock']);
  });

  it('in Ruhe und Spitze kein Geräusch aus dem Nichts, im Aufbau schon', () => {
    const zahl = (s: 'ruhe' | 'spitze' | 'aufbau') => { const sim = new Sim(3); sim.sys.setAct(3); sim.sys.director.stufe = s; sim.run(900, {}, 10); return sim.of('sound').length; };
    expect(zahl('ruhe')).toBe(0);
    expect(zahl('spitze')).toBe(0);
    expect(zahl('aufbau')).toBeGreaterThan(3);
  });
});
