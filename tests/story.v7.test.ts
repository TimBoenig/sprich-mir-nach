import { describe, expect, it } from 'vitest';
import { ENTRY } from '../src/story/extras/plan';
import { ROUNDS, WARN_AT } from '../src/story/extras/home';
import { personal } from '../src/story/extras/memory';
import { PHASE_ORDER } from '../src/story/extras/order';
import { line } from '../src/story/lines';

const next = (id: string) => PHASE_ORDER[PHASE_ORDER.indexOf(id as never) + 1];

describe('Fassung 7: Der Plan', () => {
  it('hängt kurz vor dem Stromausfall, und jede Antwort außer Schweigen hat einen Haken', () => {
    expect(next('act3.decoy')).toBe('act3.plan');
    expect(next('act3.plan')).toBe('act3.regler');
    expect(line(ENTRY.nod).text).toContain('✓');
    expect(line(ENTRY.shake).text).toContain('✓');
    expect(line(ENTRY.none).text).not.toContain('✓');
  });
  it('die Zeugenprobe kommt auf die Antwort zurück, aber nicht aufs Schweigen', () => {
    const ask = (v: string | undefined) => personal((n) => (n === 'juna_glaube' ? v : undefined)).find((x) => x.id === 'A4_ZEU_P5');
    expect(ask('nod')?.truth).toBe(true);
    expect(ask('shake')?.truth).toBe(false);
  });
});

describe('Fassung 7: Anruf zu Hause', () => {
  it('liegt zwischen Schlafsaal und dem letzten Weg durch den Gang', () => {
    expect(next('act3.dorm')).toBe('act3.home');
    expect(next('act3.home')).toBe('act3.dontlook');
  });
  it('lässt sich mit einem verpassten Ruf noch schaffen', () => { expect(WARN_AT).toBeLessThan(ROUNDS.length); });
  it('die Kopie wiederholt sich wörtlich, daran ist sie zu erkennen', () => {
    expect(line(ROUNDS[0]!.line).text).toBe(line(ROUNDS[2]!.line).text);
    expect(line(ROUNDS[0]!.line).clip).toBe(line(ROUNDS[2]!.line).clip);
  });
  it('spielt nur Sätze, die der Spieler gesprochen hat', () => {
    for (const r of ROUNDS) for (const id of [r.line, r.cover]) expect(line(id).clip).toMatch(/^S[1-7]$/);
  });
});
