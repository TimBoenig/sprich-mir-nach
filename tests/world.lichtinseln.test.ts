import { describe, expect, it } from 'vitest';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import type { LampDef } from '../src/world/core/defs';

const raum = (id: string) => studioMorgenrot.rooms.find((r) => r.id === id)!;
const inseln = (l: LampDef[] | undefined): LampDef[] => (l ?? []).filter((x) => x.always);

describe('Lichtinseln bei Nacht (docs/art.md, „Aus einem Guss“)', () => {
  it('Foyer, Regie und Empfang haben nachts genau ein schwaches Licht', () => {
    const nacht = [raum('foyer').lamps, raum('regie').lamps, raum('empfang').variants!.nachhall.lamps, raum('empfang').variants!.finale.lamps];
    for (const l of nacht) {
      expect(inseln(l)).toHaveLength(1);
      expect(inseln(l)[0].intensity).toBeLessThanOrEqual(0.2);
    }
  });
  it('sie stehen nicht in finsteren Räumen, dort gilt nur die Taschenlampe', () => {
    for (const id of ['foyer', 'regie', 'empfang']) expect(raum(id).tags ?? []).not.toContain('finster');
  });
  it('am Tag bleibt der Empfang mit derselben Zahl Lampen beleuchtet', () => {
    expect(inseln(raum('empfang').lamps)).toHaveLength(0);
    expect(raum('empfang').variants!.nachhall.lamps).toHaveLength(raum('empfang').lamps!.length);
  });
});
