import { describe, expect, it } from 'vitest';
import { PHASE_ORDER } from '../src/story/extras/order';
import { NEU_NACH, SUMMT_IMMER, Vorsummen } from '../src/story/hum';

describe('Wann Juna summt', () => {
  it('beim Anfangen, nicht vor jedem Satz', () => {
    const v = new Vorsummen();
    expect(v.noetig('act2.kitchen', 10)).toBe(true);
    v.gesprochen('JUNA', 'act2.kitchen', 14);
    expect(v.noetig('act2.kitchen', 15)).toBe(false);
    expect(v.noetig('act2.kitchen', 14 + NEU_NACH + 1)).toBe(true);
    expect(v.noetig('act2.foley', 15)).toBe(true);
  });
  it('hat jemand anderes gesprochen, weist sie sich wieder aus', () => {
    const v = new Vorsummen();
    v.gesprochen('JUNA', 'act4.erase', 14);
    v.gesprochen('ANDENKEN', 'act4.erase', 18);
    expect(v.noetig('act4.erase', 19)).toBe(true);
  });
  it('wo eine falsche Stimme ruft, summt sie immer', () => {
    const v = new Vorsummen();
    for (const p of SUMMT_IMMER) { expect(PHASE_ORDER, p).toContain(p); v.gesprochen('JUNA', p, 10); expect(v.noetig(p, 11), p).toBe(true); }
  });
});
