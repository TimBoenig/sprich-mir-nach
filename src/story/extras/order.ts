/**
 * Alle Abschnitte in Spielreihenfolge (Fassung 2). Die Welt führt dieselbe Liste in src/world/game/names.ts (PHASES);
 * tests/story.v2.test.ts prüft, dass beide zusammenpassen.
 */
export const PHASE_ORDER = [
  'act1.start', 'act1.reception', 'act1.waiting', 'act1.booth', 'act1.light', 'act1.tea', 'act1.mirror',
  'act2.blind1', 'act2.backhouse', 'act2.blanks', 'act2.listen1', 'act2.booth1', 'act2.control', 'act2.kitchen', 'act2.foley', 'act2.darkroom', 'act2.phone',
  'act3.calls', 'act3.tv', 'act3.lures', 'act3.cutting', 'act3.mask', 'act3.fakejuna', 'act3.booth2', 'act3.slides', 'act3.show', 'act3.blindwalk', 'act3.light', 'act3.decoy', 'act3.plan', 'act3.regler', 'act3.blackout',
  'act3.boiler', 'act3.dorm', 'act3.home', 'act3.dontlook', 'act3.reverse', 'act3.smilegate', 'act3.meet',
  'act4.stairs', 'act4.memory', 'act4.archive', 'act4.room', 'act4.song', 'act4.place', 'act4.echo', 'act4.return', 'act4.erase', 'act4.corridor', 'act4.morning', 'act4.margit', 'act4.door',
] as const;

export function phaseIndex(id: string | null | undefined): number {
  return id ? (PHASE_ORDER as readonly string[]).indexOf(id) : -1;
}
