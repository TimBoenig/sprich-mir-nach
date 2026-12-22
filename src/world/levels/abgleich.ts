import type { PropDef, RoomDef } from '../core/defs';
import { REIHE } from '../props/sonnenspiegel';
import { aufnahme, speaker, vu, wall } from './bausteine';
import { tr } from '../../i18n/lang';

/**
 * R09 Abgleichraum und der Raum hinter dem Spiegel (docs/world.md, „Abgleichraum“).
 * Der „Spiegel“ ist ein Fenster in einen gespiegelt gebauten zweiten Raum. Dort sitzt der Rohling, und hinter ihm noch einer, und noch einer.
 */
const size = { w: 5, d: 5 };
/** Spiegelebene (Welt-Z). Spiegelbild eines Punkts: z' = 2 * SPIEGEL_Z - z, x bleibt. */
export const SPIEGEL_Z = -23.5;
/** So viele sitzen in der Reihe hinter dem ersten Spiegelbild. */
export const REIHE_FIGUREN = 5;
const STUHL_Z = 2.0;
/** Der Raum im Spiegel ist kürzer als der echte. So sitzt die Reihe nah genug, um Gesichter zu erkennen, und niemand misst nach. */
const hinten = { w: 5, d: 3.7 };

const boden = { floor: { color: 'brown', pattern: 'carpet' as const }, wall: { color: 'petrol', grime: 1.3 } };
const haende = (id: string, side: 'w' | 'e', z0: number, z1: number, seite: number, verkehrt = false): PropDef => ({ id, type: 'handspiegel', ...wall(size, side, side === 'w' ? z1 : z0, 0, 0), params: { w: z1 - z0, seite, verkehrt } });

export const abgleich: RoomDef = {
  id: 'abgleich', name: 'Abgleichraum', x: 0.8, z: -23.4, ...size, surface: 'teppich', ...boden,
  lamps: [{ x: 2.5, z: 2.4, color: 'cream', intensity: 0.6, fixture: 'none' }, { x: 2.5, z: 0.7, y: 1.7, kind: 'point', color: 'sun', intensity: 0.7, range: 6, fixture: 'none' }],
  triggers: [{ id: 'abgleich_betreten', once: true }],
  props: [
    { id: 'abgleich_sonne', type: 'sonnenspiegel', x: 2.5, z: 0 },
    { id: 'abgleich_stuhl', type: 'st_platz', x: 2.5, z: STUHL_Z, rot: 180, params: { visual: 'drehsessel', prompt: tr('Hinsetzen'), seated: true, lookDist: 1.8, lookY: 1.15, lookLimit: 40, allowLeave: false } },
    { id: 'abgleich_blind', type: 'blindspiegel', ...wall(size, 's', 1.55, 0, 0) },
    haende('abgleich_hand_w', 'w', 0.35, 4.7, 1), haende('abgleich_hand_e', 'e', 0.35, 3.2, 2),
    { id: 'abgleich_spruch', type: 'schild', ...wall(size, 'n', 2.5, 2.62, 0.06), params: { text: tr('Schau dich an.'), w: 0.78, aspect: 5 } },
    aufnahme('abgleich_aufnahme', size, 's', 3.5, 2.45), vu('abgleich_vu', size, 's', 4.58), speaker('abgleich_lautsprecher', size, 's', 4.58, 2.3),
  ],
};

const figur = { solid: false, wer: 'kopie', wie: 'spiegelbild' };
export const spiegel: RoomDef = {
  id: 'abgleich_spiegel', name: 'Spiegel', x: 0.8, z: -23.6 - hinten.d, ...hinten, surface: 'teppich', tags: ['spiegel'], ...boden, walls: { n: { hidden: true } },
  lamps: [
    { x: 2.5, z: 1.7, color: 'cream', intensity: 0.6, fixture: 'none' }, { x: 2.5, z: 3.0, y: 1.7, kind: 'point', color: 'sun', intensity: 0.7, range: 6, fixture: 'none' },
    // Eine Lampe für je zwei Räume der Reihe, sie gehen mit den Birnen aus (game/spiegelreihe.ts)
    ...[0, 2].map((k) => ({ x: REIHE[k].x, z: REIHE[k].z, y: 1.9, kind: 'point' as const, color: 'sun', intensity: 1.4, range: 6, fixture: 'none' as const })),
  ],
  props: [
    { id: 'spiegel_boden', type: 'sonnenspiegel', x: 2.5, z: hinten.d, rot: 180, params: { wand: false, d: hinten.d } },
    { id: 'spiegel_reihe', type: 'spiegelreihe', x: 0, z: 0 },
    { id: 'spiegel_stuhl', type: 'drehsessel', x: 2.5, z: hinten.d - STUHL_Z },
    { id: 'spiegelbild', type: 'rohling', x: 2.5, z: hinten.d - STUHL_Z + 0.02, params: { ...figur, pose: 'sitzen' } },
    ...REIHE.slice(0, REIHE_FIGUREN).flatMap(({ stuhl }, k): PropDef[] => {
      const rot = stuhl.rot + (k % 2 ? 0 : 180);
      return [{ id: `spiegel_stuhl_${k + 1}`, type: 'drehsessel', ...stuhl, rot, params: { fein: k < 1 } }, { id: `spiegelbild_${k + 1}`, type: 'rohling', ...stuhl, rot, params: { ...figur, pose: 'sitzen' } }];
    }),
    haende('spiegel_hand_w', 'w', 0.3, 3.45, 1, true), haende('spiegel_hand_e', 'e', 1.65, 3.45, 2, true),
  ],
  variants: {
    // Nach dem Kipp-Moment: Die Stühle sind leer und stehen kreuz und quer. Nur ganz hinten sitzt noch jemand.
    leer: leer(false),
    // Nach dem Nachabgleich ist auch der letzte aufgestanden
    verlassen: leer(true),
  },
};

function leer(alle: boolean): NonNullable<RoomDef['variants']>[string] {
  const weg = Array.from({ length: alle ? REIHE_FIGUREN : REIHE_FIGUREN - 2 }, (_, k) => `spiegelbild_${k + 1}`).concat(alle ? [] : [`spiegelbild_${REIHE_FIGUREN}`]);
  return {
    lightsOn: false, removeProps: ['spiegelbild', ...weg],
    changeProps: { spiegel_stuhl: { rot: 55 }, spiegel_stuhl_1: { rot: 100 }, spiegel_stuhl_2: { rot: -65 }, spiegel_stuhl_3: { rot: 140 }, spiegel_stuhl_5: { rot: 70 } },
  };
}
