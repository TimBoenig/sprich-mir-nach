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

/** Nasse Schritte in Koordinaten des Abzugs: [quer zur Wand entlang, von der Wand weg, Richtung in Grad]. */
const SPUR: [number, number, number][] = [[0.1, 0.86, 20], [0.5, 1.0, 75], [0.95, 0.98, 95], [1.35, 0.85, 105], [1.7, 0.72, 100]];
export const dunkelkammer: RoomDef = {
  id: 'dunkelkammer', name: tr('Dunkelkammer'), x: -6.0, z: 3.6, ...size, h: 2.7, surface: 'fliese', wainscot: false, lightsOn: false,
  floor: { color: 'cloth', pattern: 'tiles', patternColor: 'black', patternScale: 0.3, grime: 1.5, roughness: 0.4 }, wall: { color: 'cloth', pattern: 'tiles', patternColor: 'black', roughness: 0.4, grime: 1.5 },
  // Rotlicht über der Bank: brennt auch ohne Hauslicht. Die Bäder spiegeln es (props/dunkelkammer.ts, ROT)
  lamps: [{ x: 3.0, z: 2.0, y: 2.0, kind: 'point', color: 'coral', range: 6, intensity: 0.95, fixture: 'none', always: true }],
  triggers: [{ id: 'dunkel_betreten', once: true }],
  props: [
    { id: 'dunkel_bank', type: 'entwicklerbank', ...wall(size, 's', 3.2, 0, 0.34) },
    { id: 'dunkel_leine', type: 'fotoleine', ...wall(size, 's', 3.2, 2.02, 0.42), params: { w: 2.6 } },
    abzug('dunkel_foto_juna', 3.9, { nr: 7, art: 'juna' }), abzug('dunkel_foto_margit', 3.2, { nr: 16, art: 'margit' }), abzug('dunkel_foto_du', 2.5, { nr: 17, art: 'du' }),
    { id: 'dunkel_rotlicht', type: 'rotlicht', x: 3.0, z: 2.0, y: 2.7, params: { len: 0.55 } },
    // Der erste Blick von der Tür: weißes Papier, das ins Wasser hängt. Die Spur führt später vom Becken zur Tür.
    { id: 'dunkel_abzug', type: 'wandabzug', ...wall(size, 'w', 1.85, 0, 0), params: { spur: SPUR } },
    { id: 'dunkel_dach', type: 'abzugdach', x: 0, z: 0, params: { leinen: [[1.35, 4.5, 0.55, 2.42, 8], [1.35, 4.5, 1.0, 2.46, 8], [1.35, 4.5, 1.45, 2.42, 8]] } },
    { id: 'dunkel_geraet', type: 'vergroesserer', ...wall(size, 'e', 0.95, 0, 0.32) },
    { id: 'dunkel_regal', type: 'filmtrockner', ...wall(size, 'n', 2.75, 0, 0) },
    { id: 'dunkel_hocker', type: 'hocker', x: 3.45, z: 1.35 },
    { id: 'dunkel_schild', type: 'schild', ...wall(size, 's', 1.4, 1.55), params: { text: tr('Kein Licht!\nEs sieht sonst mit.'), w: 0.7, aspect: 2.4, art: 'zettel' } },
    { id: 'dunkel_korb', type: 'papierkorb', x: 4.3, z: 2.0 },
    aufnahme('dunkel_aufnahme', size, 'n', 3.95, 2.3), speaker('dunkel_lautsprecher', size, 'e', 2.75, 2.2), lightSwitch('dunkel_schalter', size, 'n', 1.45),
  ],
  // Nach der Szene bleibt das Papier leer
  variants: { leer: { changeProps: { dunkel_abzug: { params: { leer: true } } } } },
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
