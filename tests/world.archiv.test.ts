import { describe, expect, it } from 'vitest';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { ANDENKEN, FACH, platz, SCHACHT } from '../src/world/props/bandwerk';

const archiv = studioMorgenrot.rooms.find((r) => r.id === 'archiv')!;
const prop = (id: string) => archiv.props!.find((p) => p.id === id)!;

describe('Archiv: der Raum als Bandmaschine', () => {
  const regale = archiv.props!.filter((p) => p.type === 'spulenregal');
  it('jedes Andenken hat einen Platz, und genau einer bleibt frei', () => {
    const { regale: orte, frei } = prop('archiv_bandwerk').params as { regale: [number, number][]; frei: [number, number] };
    expect(orte).toHaveLength(regale.length);
    expect(orte.length * FACH.spalten * FACH.reihen).toBeGreaterThan(ANDENKEN);
    expect(regale.map((p) => p.params!.frei).filter((f) => f !== null)).toEqual([frei[1]]);
    // Der freie Platz liegt vor dem letzten Andenken, sonst fiele er nicht auf
    expect(frei[0] * FACH.spalten * FACH.reihen + frei[1]).toBeLessThan(ANDENKEN);
    // In Augenhöhe und zur Seite des Sessels
    expect(platz(frei[1]).y).toBeGreaterThan(1.2);
    expect(platz(frei[1]).y).toBeLessThan(1.7);
  });
  it('Schacht, Loch in der Decke und Lampe liegen übereinander, der Sessel steht darunter', () => {
    expect(archiv.deckenloch).toEqual({ x: SCHACHT.x, z: SCHACHT.z, r: SCHACHT.r });
    expect(SCHACHT.unten).toBe(archiv.h);
    const lampe = archiv.lamps![1];
    expect(Math.hypot(lampe.x - SCHACHT.x, lampe.z - SCHACHT.z)).toBeLessThan(SCHACHT.r);
    expect(lampe.y!).toBeGreaterThan(SCHACHT.spuleY);
    expect(prop('morgenroth')).toMatchObject({ x: SCHACHT.x, z: SCHACHT.z });
  });
});
