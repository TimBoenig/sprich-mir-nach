/**
 * act2.foley: Geräuschkammer (docs/story.md, Abschnitt 20). Der Nachhall glaubt, was er hört. Erst drei Geräusche
 * nachmachen, dann die Reihenfolge aus dem Hörspiel lesen, ausatmen, still bleiben. Beim Abhören ist ein Geräusch zu viel.
 */
import type { PhaseDef } from '@core';
import { scene, type Script } from '../script';
import { horror } from '../horror';
import { T } from './text';
import { around, move, sfx, shock, shuffle, situation } from './util';

const SOUNDS = {
  KEYS: { obj: 'foley.keys', sfx: 'keys', sub: 'SUB_60', label: 'A2_FOL_L_KEYS' },
  STAIRS: { obj: 'foley.stairs', sfx: 'foley_stairs', sub: 'SUB_61', label: 'A2_FOL_L_STAIRS' },
  GRAVEL: { obj: 'foley.gravel', sfx: 'foley_gravel', sub: 'SUB_62', label: 'A2_FOL_L_GRAVEL' },
  THUNDER: { obj: 'foley.thunder', sfx: 'foley_thunder', sub: 'SUB_63', label: 'A2_FOL_L_THUNDER' },
  DOOR: { obj: 'foley.door', sfx: 'door_slam', sub: 'SUB_64', label: 'A2_FOL_L_DOOR' },
} as const;
type Sound = keyof typeof SOUNDS;
const ALL = Object.keys(SOUNDS) as Sound[];
/** Lösung des Hörspiels FUND_14_D. */
export const STORY_ORDER: readonly Sound[] = ['KEYS', 'STAIRS', 'GRAVEL', 'THUNDER', 'DOOR'];

const ring = (s: Script, k: Sound): void => { s.cue(`prop.play:${SOUNDS[k].obj}`); sfx(s, SOUNDS[k].sfx, SOUNDS[k].obj); s.sub(SOUNDS[k].sub); };
