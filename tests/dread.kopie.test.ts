import { describe, expect, it } from 'vitest';
import { tuerPlaetze } from '../src/dread/kopie';
import { AUFTRITTE, DreadPlanner, type HauntId } from '../src/dread/planner';
import { stufe } from '../src/horror/bogen';
import { PHASE_ORDER } from '../src/story/extras/order';
import { sofaPlatz } from '../src/story/extras/util';

const platz = (p: string): number => (PHASE_ORDER as readonly string[]).indexOf(p);

describe('Die Kopie als roter Faden', () => {
  const faden = AUFTRITTE.filter((a) => a.ids.some((id) => id === 'pale' || id.startsWith('kopie_')));

  it('sieht, geht, holt sich den Blick, spricht, hält die Tür auf: in dieser Reihenfolge und jedes nur einmal', () => {
    expect(faden.map((a) => a.ids)).toEqual([['kopie_augen'], ['kopie_gang'], ['pale'], ['kopie_worte'], ['kopie_tuer']]);
    for (const [i, a] of faden.entries()) if (i) expect(platz(a.von), a.key).toBeGreaterThanOrEqual(platz(faden[i - 1].von));
    for (const [i, a] of faden.entries()) if (i > 1) expect(platz(a.bis), a.key).toBeGreaterThan(platz(faden[i - 1].bis));
  });

  it('jeder Auftritt hat einen Abschnitt, in dem er wirklich kommen darf', () => {
    for (const a of faden) expect(PHASE_ORDER.slice(platz(a.von), platz(a.bis) + 1).some((p) => stufe(p) === 'aufbau'), a.key).toBe(true);
  });

  it('ihr letzter kommt vor dem Lichtstudio: Finale und Tür gehören der Story', () => {
    for (const a of faden) expect(platz(a.bis), a.key).toBeLessThan(platz('act4.erase'));
  });

  it('es werden dadurch nicht mehr Auftritte', () => { expect(AUFTRITTE.length).toBeLessThanOrEqual(13); });
});

describe('Auftritt auf Wunsch der Story', () => {
  const lauf = (p: DreadPlanner, s: number, view = {}): HauntId[] => {
    const out: HauntId[] = [];
    for (let t = 0; t < s; t += 0.1) { const id = p.update(0.1, { act: 4, phase: 'act4.return', busy: false, safe: false, dark: true, ...view }, (h) => h === 'kopie_tuer'); if (id) out.push(id); }
    return out;
  };
  it('kommt sofort, auch kurz nach einem Schreck, aber nur einmal', () => {
    const p = new DreadPlanner(() => 0.5);
    p.setAct(4); p.noteShock();
    expect(lauf(p, 5)).toEqual([]);
    p.wuensche('kopie_tuer');
    expect(lauf(p, 1)).toEqual(['kopie_tuer']);
    p.wuensche('kopie_tuer');
    expect(lauf(p, 300)).toEqual([]);
  });
  it('wartet, solange eine Situation läuft oder der Spieler sicher ist', () => {
    const p = new DreadPlanner(() => 0.5);
    p.setAct(4); p.wuensche('kopie_tuer');
    expect(lauf(p, 20, { busy: true })).toEqual([]);
    expect(lauf(p, 20, { safe: true })).toEqual([]);
    expect(lauf(p, 1)).toEqual(['kopie_tuer']);
  });
});

describe('Sie hält dir die Tür auf', () => {
  const FALLE = [['x', 0, 5], ['x', 0, -5], ['z', 5, 0], ['z', -5, 0]] as const;
  it('steht auf der Seite des Spielers neben der Öffnung und sieht in den Raum', () => {
    for (const [axis, vx, vz] of FALLE) for (const hinge of ['min', 'max'] as const) for (const p of tuerPlaetze({ axis, at: 0, plane: 0, width: 1 }, hinge, { x: vx, z: vz })) {
      const quer = axis === 'x' ? p.z : p.x, laengs = axis === 'x' ? p.x : p.z, a = (p.rot * Math.PI) / 180;
      expect(Math.sign(quer)).toBe(Math.sign(axis === 'x' ? vz : vx));
      expect(Math.abs(laengs)).toBeGreaterThan(0.8);
      expect(Math.sin(a) * vx + Math.cos(a) * vz).toBeGreaterThan(4.9);
      // Der Arm auf ihrer Türseite zeigt zur Öffnung. Links von ihr ist (cos a, -sin a).
      const l = { x: Math.cos(a) * p.seite, z: -Math.sin(a) * p.seite };
      expect(l.x * -p.x + l.z * -p.z).toBeGreaterThan(0.5);
    }
  });
  it('steht zuerst auf der Seite der Klinke', () => {
    expect(tuerPlaetze({ axis: 'x', at: 2, plane: 0, width: 1 }, 'min', { x: 2, z: 4 })[0].x).toBeGreaterThan(2);
    expect(tuerPlaetze({ axis: 'x', at: 2, plane: 0, width: 1 }, 'max', { x: 2, z: 4 })[0].x).toBeLessThan(2);
  });
});

describe('Auf dem Sofa', () => {
  it('sitzt sie im Blickfeld, am Rand, und nie hinter der Säule', () => {
    const m = { x: 0, z: 0 };
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, p = { x: Math.sin(a) * 1.9, z: Math.cos(a) * 1.9 };
      const f = { x: -Math.sin(a + 0.6), z: -Math.cos(a + 0.6) }, q = sofaPlatz(m, p, f);
      expect(Math.hypot(q.x, q.z)).toBeCloseTo(0.9);
      expect(q.x * p.x + q.z * p.z).toBeGreaterThan(0);
    }
  });
});
