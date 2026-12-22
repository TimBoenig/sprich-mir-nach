import type { ConnectionDef, PropDef, RoomDef, SpawnDef } from '../core/defs';
import { tr } from '../../i18n/lang';
import { aufnahme, lightSwitch, raumschild, speaker, wall } from './bausteine';

/**
 * Dunkelkammer (Story, act2.darkroom): fensterlos, südlich vom Foyer. Margit hat hier Bilder entwickelt.
 * Die Tür hat ein Zahlenschloss; Zettel, Schloss und Kamera liegen im Foyer (foyerDunkel).
 */
const size = { w: 4.6, d: 3.2 };
const foyerSize = { w: 6, d: 3.4 };
const abzug = (id: string, x: number, params: Record<string, unknown>): PropDef => ({ id, type: 'haengefoto', ...wall(size, 's', x, 1.72, 0.42), params });

export const dunkelkammer: RoomDef = {
  id: 'dunkelkammer', name: tr('Dunkelkammer'), x: -6.0, z: 3.6, ...size, h: 2.7, surface: 'fliese', wainscot: false, lightsOn: false,
  floor: { color: 'fog', pattern: 'tiles', patternScale: 0.3, grime: 1.3 }, wall: { color: 'brown', grime: 1.4 },
  // Rotlicht: brennt auch ohne Hauslicht
  lamps: [{ x: 2.6, z: 1.7, y: 2.3, kind: 'point', color: 'coral', range: 6, intensity: 1.1, fixture: 'none', always: true }],
  triggers: [{ id: 'dunkel_betreten', once: true }],
  props: [
    { id: 'dunkel_bank', type: 'entwicklerbank', ...wall(size, 's', 3.2, 0, 0.34) },
    { id: 'dunkel_leine', type: 'fotoleine', ...wall(size, 's', 3.2, 2.02, 0.42), params: { w: 2.6 } },
    abzug('dunkel_foto_juna', 3.9, { nr: 7, art: 'juna' }), abzug('dunkel_foto_margit', 3.2, { nr: 16, art: 'margit' }), abzug('dunkel_foto_du', 2.5, { nr: 17, art: 'du' }),
    { id: 'dunkel_rotlicht', type: 'rotlicht', ...wall(size, 'e', 1.7, 2.1, 0) },
    { id: 'dunkel_geraet', type: 'vergroesserer', ...wall(size, 'e', 0.95, 0, 0.32) },
    { id: 'dunkel_regal', type: 'regal', ...wall(size, 'n', 2.6, 0, 0.2), params: { w: 1.4, h: 1.7 } },
    { id: 'dunkel_hocker', type: 'hocker', x: 3.45, z: 1.35 },
    { id: 'dunkel_schild', type: 'schild', ...wall(size, 'w', 1.6, 1.6), params: { text: tr('Kein Licht!\nEs sieht sonst mit.'), w: 0.7, aspect: 2.4, art: 'zettel' } },
    { id: 'dunkel_korb', type: 'papierkorb', x: 4.3, z: 2.0 },
    aufnahme('dunkel_aufnahme', size, 'n', 3.9, 2.35), speaker('dunkel_lautsprecher', size, 'w', 2.5, 2.2), lightSwitch('dunkel_schalter', size, 'n', 1.35),
  ],
};

/** Was im Foyer dazugehört: Kamera auf der Bank, Zettel und Schloss an der Tür. */
export const foyerDunkel: PropDef[] = [
  { id: 'foyer_sofortbild', type: 'sofortbildkamera', x: 2.95, z: 3.02, y: 0.47, rot: 165 },
  { id: 'dunkel_zettel', type: 'notizzettel', ...wall(foyerSize, 'w', 3.08, 1.45, 0.005), params: { text: tr('Nicht suchen.\nFotografieren.\nM. S.') } },
  { id: 'dunkel_schloss', type: 'zahlenschloss', ...wall(foyerSize, 's', 0.2, 1.25, 0) },
  raumschild('foyer_schild_dunkel', foyerSize, 's', 0.85, tr('Dunkelkammer'), 2.42),
];

export const dunkelVerbindungen: ConnectionDef[] = [
  { id: 'tuer_dunkel', a: 'foyer', b: 'dunkelkammer', type: 'door', at: -5.35, width: 0.9, door: { color: 'cloth', label: tr('Dunkelkammer'), heavy: true, locked: true } },
];
export const dunkelSpawns: Record<string, SpawnDef> = { darkroom: { room: 'foyer', x: 4.0, z: 1.8, yaw: 160 } };
