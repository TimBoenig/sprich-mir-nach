/**
 * Rückblick in der Mappe: welcher Absatz ab welchem Abschnitt dazukommt. Ein Absatz erscheint erst, wenn der
 * Spieler das Erzählte hinter sich hat, damit nichts verraten wird. Texte: docs/story-skript.md (RUECK_*, WER_*).
 */
import { phaseIndex, type PHASE_ORDER } from './order';

type Phase = (typeof PHASE_ORDER)[number];

export const RECAP: [Phase, string][] = [
  ['act1.booth', 'RUECK_1'], ['act1.tea', 'RUECK_2'], ['act2.backhouse', 'RUECK_3'], ['act2.blanks', 'RUECK_4'],
  ['act2.phone', 'RUECK_5'], ['act3.lures', 'RUECK_17'], ['act3.booth2', 'RUECK_6'], ['act3.regler', 'RUECK_14'], ['act3.blackout', 'RUECK_16'], ['act3.dontlook', 'RUECK_9'], ['act3.dontlook', 'RUECK_15'], ['act3.smilegate', 'RUECK_12'],
  ['act4.stairs', 'RUECK_7'], ['act4.room', 'RUECK_11'], ['act4.room', 'RUECK_18'], ['act4.song', 'RUECK_8'], ['act4.return', 'RUECK_13'], ['act4.margit', 'RUECK_10'],
];
export const WHO: [Phase, string][] = [
  ['act1.reception', 'WER_JUNA'], ['act1.booth', 'WER_ANDENKEN'], ['act1.booth', 'WER_MORGENROTH'],
  ['act2.blanks', 'WER_NACHHALL'], ['act2.phone', 'WER_MARGIT'], ['act2.phone', 'WER_ROHLINGE'], ['act3.lures', 'WER_VATER'],
];
/** Worum es gerade geht, in einem Satz. Es gilt immer nur der letzte erreichte Eintrag. */
export const ZWECK: [Phase, string][] = [['act1.start', 'ZWECK_1'], ['act2.blanks', 'ZWECK_2'], ['act3.lures', 'ZWECK_3'], ['act4.room', 'ZWECK_4']];

const upTo = (list: [Phase, string][], phase: string | null | undefined): string[] => {
  const i = phaseIndex(phase);
  return i < 0 ? [] : list.filter(([from]) => phaseIndex(from) <= i).map(([, id]) => id);
};
export const recapFor = (phase: string | null | undefined): string[] => upTo(RECAP, phase);
export const whoFor = (phase: string | null | undefined): string[] => upTo(WHO, phase);
export const zweckFor = (phase: string | null | undefined): string | undefined => upTo(ZWECK, phase).pop();
