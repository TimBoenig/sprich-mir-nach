import { describe, expect, it } from 'vitest';
import { ANTEIL, OFFEN, Verwischt } from '../src/story/extras/gruppenbild';
import { aufWeg, HALTE, START, WEG, ZIEL } from '../src/story/extras/marsch';
import { breite, ENG, fahrzeit } from '../src/story/extras/rollregale';
import { ROLL, regalZ } from '../src/world/props/rollregale';
import { mitArchitektur } from '../src/world/levels/architektur';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';

const dt = 1 / 20;
const lauf = (yaw: (t: number) => number, seconds = OFFEN): number => {
  const v = new Verwischt();
  for (let t = 0; t < seconds; t += dt) v.update(yaw(t), dt);
  return v.moving;
};

describe('Gruppenbild: verwischt oder scharf', () => {
  it('Kopfschütteln macht einen Strich, auch langsam', () => {
    expect(lauf((t) => Math.sin(t * 9) * 0.25)).toBeGreaterThan(OFFEN * 0.8);
    expect(lauf((t) => Math.sin(t * 4) * 0.2)).toBeGreaterThan(OFFEN * ANTEIL);
  });
  it('Stillhalten bleibt scharf, auch schief, zitternd oder langsam wandernd', () => {
    expect(lauf(() => 0.4)).toBe(0);
    expect(lauf((t) => Math.sin(t * 30) * 0.03)).toBe(0);
    expect(lauf((t) => t * 0.05)).toBe(0);
  });
  it('einmal zur Seite sehen reicht nicht', () => {
    expect(lauf((t) => (t > 3 && t < 5 ? 0.5 : 0))).toBeLessThan(OFFEN * ANTEIL * 0.6);
  });
});

describe('Rollregale', () => {
  it('bleiben zwischen den festen Regalen und stoßen nie aneinander', () => {
    for (const p of [0, 0.25, 0.5, 1]) {
      const z = [0, 1, 2].map((k) => regalZ(k, p));
      expect(z[0] - ROLL.tiefe / 2).toBeGreaterThanOrEqual(ROLL.nord - 1e-6);
      expect(z[2] + ROLL.tiefe / 2).toBeLessThanOrEqual(ROLL.sued + 1e-6);
      for (const k of [1, 2]) expect(z[k] - z[k - 1]).toBeGreaterThanOrEqual(ROLL.tiefe);
      expect(ROLL.sued - z[2] - ROLL.tiefe / 2).toBeCloseTo(breite(0, p));
      expect(z[0] - ROLL.tiefe / 2 - ROLL.nord).toBeCloseTo(breite(1, p));
    }
  });
  it('halb offen passt der Spieler durch beide Gänge (Rückweg)', () => {
    for (const g of [0, 1] as const) expect(breite(g, 0.5)).toBeGreaterThan(ENG);
  });
  it('wird nach genau der Frist zu eng', () => {
    const T = fahrzeit(3);
    expect(breite(0, 1 - 3 / T)).toBeCloseTo(ENG);
  });
});

describe('Im Gleichschritt', () => {
  it('der Weg liegt unter der Schiene und endet in der Tür zum Lichtstudio', () => {
    const bahn = mitArchitektur({ ...studioMorgenrot.rooms.find((r) => r.id === 'rohlingslager')!, props: [] }).props!.find((p) => p.id === 'bau_lager_bahn')!.params!.punkte as [number, number][];
    expect(WEG.slice(0, 5)).toEqual(bahn.slice(0, 5));
    const tuer = studioMorgenrot.connections.find((c) => c.id === 'tuer_lager_studio')!, lager = studioMorgenrot.rooms.find((r) => r.id === 'rohlingslager')!;
    const ende = aufWeg(WEG, ZIEL);
    expect(Math.abs(lager.x + ende.x - tuer.at!)).toBeLessThan(0.1);
    expect(lager.d - ende.z).toBeLessThan(1);
  });
  it('hält nur unterwegs an, nie in einer Ecke', () => {
    for (const h of HALTE) {
      expect(h).toBeGreaterThan(START); expect(h).toBeLessThan(ZIEL);
      expect(aufWeg(WEG, h - 0.2).rot).toBe(aufWeg(WEG, h + 0.2).rot);
    }
  });
});
