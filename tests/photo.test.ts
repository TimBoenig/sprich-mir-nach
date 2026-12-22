// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { framed, makeCode, needle, offCentre } from '../src/photo/frame';
import { CLOSER, PLACES, Rocking } from '../src/story/extras/darkroom';
import { SHADOWS } from '../src/story/extras/shadows';
import { OBJECTS } from '../src/world/game/names';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { hasLine } from '../src/story/lines';

const eye = { x: 0, y: 1.6, z: 0 };

describe('Sofortbildkamera', () => {
  it('trifft, worauf man zielt, und nur das', () => {
    expect(framed(eye, 0, 0, { x: 0, y: 1.6, z: -3 }, 4.5)).toBe(true);
    expect(framed(eye, 0, 0, { x: 0, y: 1.6, z: 3 }, 4.5)).toBe(false); // hinter dir
    expect(framed(eye, Math.PI, 0, { x: 0, y: 1.6, z: 3 }, 4.5)).toBe(true); // umgedreht
    expect(framed(eye, Math.PI / 2, 0, { x: -3, y: 1.6, z: 0 }, 4.5)).toBe(true); // yaw nach links
    expect(framed(eye, 0, 0, { x: 0, y: 1.6, z: -6 }, 4.5)).toBe(false); // zu weit
    expect(framed(eye, 0, 0, { x: 2, y: 1.6, z: -3 }, 4.5)).toBe(false); // neben dem Bild
    expect(offCentre(eye, 0, Math.atan2(-1, 2), { x: 0, y: 0.6, z: -2 })).toBeCloseTo(0, 5); // nach unten geneigt
  });
  it('die Nadel steigt beim Näherkommen und beim Hinzielen', () => {
    const far = needle(eye, 0, 0, { x: 0, y: 1.6, z: -4 }, 4.5), near = needle(eye, 0, 0, { x: 0, y: 1.6, z: -1.5 }, 4.5), away = needle(eye, 2, 0, { x: 0, y: 1.6, z: -1.5 }, 4.5);
    expect(near).toBeGreaterThan(far);
    expect(near).toBeGreaterThan(away);
    expect(away).toBeGreaterThan(0);
  });
  it('Zahlen: vier verschiedene, keine 0', () => {
    for (let i = 0; i < 200; i++) { const c = makeCode(); expect(c).toMatch(/^[1-9]{4}$/); expect(new Set(c).size).toBe(4); }
  });
});

describe('Dunkelkammer', () => {
  it('alle Orte gibt es in der Welt, jeder in einem eigenen Raum', () => {
    const roomOf = (obj: string): string | undefined => studioMorgenrot.rooms.find((r) => r.props?.some((p) => `prop:${p.id}` === OBJECTS[obj]))?.id;
    const rooms = PLACES.map((p) => roomOf(p.obj));
    expect(rooms.every(Boolean)).toBe(true);
    expect(new Set(rooms).size).toBe(4);
    for (const s of SHADOWS) { expect(roomOf(s.obj), s.id).toBe(s.room); expect(hasLine(`A2_DUN_S${s.id}`)).toBe(true); }
  });
  it('die Gestalt steht auf jedem Bild näher', () => { for (let i = 1; i < CLOSER.length; i++) expect(CLOSER[i].at).toBeLessThan(CLOSER[i - 1].at); });
  it('Wiegen zählt langsame Wechsel, Rütteln nicht', () => {
    const slow = new Rocking(), fast = new Rocking();
    for (let t = 0; t < 6; t += 0.05) { slow.update(Math.floor(t) % 2 ? 1 : -1, 0.05); fast.update(Math.floor(t * 8) % 2 ? 1 : -1, 0.05); }
    expect(slow.count).toBeGreaterThanOrEqual(6);
    expect(fast.count).toBeLessThanOrEqual(1);
  });
});
