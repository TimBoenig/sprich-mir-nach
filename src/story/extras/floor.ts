/**
 * Untergrenze der Vollständigkeit: Je länger man im Haus ist, desto mehr weiß es, auch wenn man alles richtig macht.
 * Löschen senkt die Zahl nie darunter. Ohne diese Grenze stehen gute Spieler vor der Tür bei 0 %, und die Drohung verpufft.
 */
import type { Settings } from '@core';
import { phaseIndex, type PHASE_ORDER } from './order';

type Phase = (typeof PHASE_ORDER)[number];

/** Stützstellen in Spielreihenfolge, dazwischen gleichmäßig ansteigend. */
export const FLOOR: [Phase, number][] = [['act2.blind1', 10], ['act3.calls', 18], ['act4.stairs', 30], ['act4.door', 40]];
const BY_DIFFICULTY: Record<Settings['difficulty'], number> = { visit: 0.5, donation: 1, full: 1.2 };

/** Untergrenze beim Betreten eines Abschnitts. null: Abschnitt gehört nicht zur Nacht (Akt 1, Enden), Grenze bleibt. */
export function floorFor(phase: string | null | undefined, difficulty: Settings['difficulty']): number | null {
  const i = phaseIndex(phase);
  if (i < 0) return null;
  const at = FLOOR.map(([p, v]) => [phaseIndex(p), v] as const);
  if (i < at[0][0]) return 0;
  let k = 0;
  while (k < at.length - 2 && at[k + 1][0] <= i) k++;
  const [i0, v0] = at[k], [i1, v1] = at[k + 1];
  return Math.round((v0 + (v1 - v0) * Math.min(1, (i - i0) / (i1 - i0))) * BY_DIFFICULTY[difficulty]);
}

/** Ab hier gilt der Ausgang als „fast nichts gegeben“: höchstens ein paar Punkte über der Grenze an der Tür. */
export const lowAtDoor = (difficulty: Settings['difficulty']): number => floorFor('act4.door', difficulty)! + 5;
