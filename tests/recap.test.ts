import { describe, expect, it } from 'vitest';
import lines from '../docs/story-lines.json';
import { RECAP, WHO, recapFor, whoFor } from '../src/story/extras/recap';
import { PHASE_ORDER, phaseIndex } from '../src/story/extras/order';

const ids = new Set((lines as { lines: { id: string }[] }).lines.map((l) => l.id));

describe('Rückblick der Mappe', () => {
  it('jeder Absatz hat einen Text und steht in Spielreihenfolge', () => {
    for (const [from, id] of [...RECAP, ...WHO]) { expect(ids.has(id), id).toBe(true); expect(PHASE_ORDER, from).toContain(from); }
    const at = RECAP.map(([p]) => phaseIndex(p));
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
  it('verrät nichts im Voraus', () => {
    expect(recapFor('act1.start')).toEqual([]);
    expect(recapFor('act1.mirror')).toEqual(['RUECK_1', 'RUECK_2']);
    expect(whoFor('act1.mirror')).not.toContain('WER_NACHHALL');
    expect(recapFor('act4.door')).toHaveLength(RECAP.length);
    expect(recapFor('boot.title')).toEqual([]);
  });
});
