import { describe, expect, it } from 'vitest';
import { adaptEyes, FINSTER, finsterAt, HOUSE } from '../src/world/game/finster';
import { PHASES } from '../src/world/game/names';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';

const order = PHASES.map((p) => p.phase);
const at = (id: string, phase: string, night = true, light = false): number =>
  finsterAt(studioMorgenrot.rooms.find((r) => r.id === id), order.indexOf(phase), order, night, light);

describe('Dunkle Stellen', () => {
  it('Tabelle und Raum-Tags passen zusammen, damit src/dread dieselben Räume meint', () => {
    expect(studioMorgenrot.rooms.filter((r) => r.tags?.includes('finster')).map((r) => r.id).sort()).toEqual(Object.keys(FINSTER).sort());
    for (const h of HOUSE) expect(order).toContain(h.phase);
  });
  it('der fröhliche Anfang und der falsche Morgen bleiben hell', () => {
    for (const r of studioMorgenrot.rooms) {
      expect(at(r.id, 'act1.reception', false), r.id).toBe(0);
      expect(at(r.id, 'act4.morning', false), r.id).toBe(0);
    }
  });
  it('mit Raumlicht und in sicheren Räumen ist es nicht finster', () => {
    expect(at('archiv', 'act4.archive', true, true)).toBe(0);
    expect(at('junas_zimmer', 'act4.room')).toBe(0);
    expect(at('archiv', 'act4.echo')).toBe(1);
  });
  it('das Haus wird nach dem Stromausfall deutlich dunkler, finstere Räume sind es sofort', () => {
    expect(at('sonnengang', 'act2.backhouse')).toBeLessThan(0.4);
    expect(at('sonnengang', 'act3.boiler')).toBeGreaterThan(at('sonnengang', 'act3.calls'));
    expect(at('hinterhaus', 'act2.backhouse')).toBeGreaterThan(0.8);
  });
  it('ohne Lampe gewöhnen sich die Augen ans Dunkel, mit Lampe ist es sofort wieder schwarz', () => {
    let e = 0;
    for (let i = 0; i < 40; i++) e = adaptEyes(e, false, 0.1);
    expect(e).toBe(1);
    for (let i = 0; i < 6; i++) e = adaptEyes(e, true, 0.1);
    expect(e).toBe(0);
  });
});
