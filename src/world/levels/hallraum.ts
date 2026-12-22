import type { ConnectionDef, PropDef, RoomDef } from '../core/defs';
import { tr } from '../../i18n/lang';
import { wall } from './bausteine';

/**
 * Hallraum (Story, act4.echo) westlich vom Archiv: eine runde Kammer aus Wachs mit drei Schallmuscheln voller Münder (props/schallkammer.ts, dort
 * stehen die Maße). Hier hat Morgenroth jedes Band hineingespielt und aufgenommen, was zurückkam. Kein Hauslicht: Hell macht es nur die Stimme
 * des Spielers (hall_licht und die Lichtwellen von hall_kammer). Zwischen Tür und Kammer liegt ein roher Vorraum mit den Resten der Mauer.
 */
const size = { w: 11, d: 10 };
const MITTE = { x: 5.2, z: 5 };
/** Auf den Kreis um die Mitte stellen, Blick zur Mitte. grad: 0 Süden, 90 Osten, 180 Norden, 270 Westen. */
const kreis = (grad: number, r: number): Pick<PropDef, 'x' | 'z' | 'rot'> => ({ x: MITTE.x + Math.sin((grad * Math.PI) / 180) * r, z: MITTE.z + Math.cos((grad * Math.PI) / 180) * r, rot: grad + 180 });
const PULT = 62; // Das Pult schaut zum Eingang

export const hallraum: RoomDef = {
  id: 'hallraum', name: tr('Hallraum'), x: -27, z: -34, ...size, y: -3, h: 3.25, surface: 'beton', wainscot: false, lightsOn: false,
  floor: { color: 'fog', pattern: 'estrich', grime: 1.4 }, wall: { color: 'clay', pattern: 'schalung', patternColor: 'black', grime: 1.6 },
  lamps: [],
  triggers: [{ id: 'hallraum_betreten', once: true }],
  props: [
    // Von unten: So bekommen Lippen und Rillen Schatten
    { id: 'hall_licht', type: 'stimmlicht', x: 9.6, z: 8.6, y: -0.95 },
    { id: 'hall_kammer', type: 'schallkammer', x: 0, z: 0 },
    { id: 'hall_anlage', type: 'hallanlage', ...MITTE, rot: PULT },
    { id: 'hall_telefon', type: 'telefon', ...kreis(PULT, 0.5), y: 1.02, rot: PULT, params: { color: 'cream', neben: true, prompt: null } },
    // Der Griff hängt neben der Muschel, zu der der Vorhang gehört (0, 270, 180 Grad)
    { id: 'hall_vorhang_1', type: 'schallvorhang', ...kreis(-23, 3.83), params: { nr: 1 } },
    { id: 'hall_vorhang_2', type: 'schallvorhang', ...kreis(247, 3.83), params: { nr: 2 } },
    { id: 'hall_vorhang_3', type: 'schallvorhang', ...kreis(157, 3.83), params: { nr: 3 } },
    { id: 'hall_mauer', type: 'mauerrest', ...wall(size, 'e', 9.0, 0, 0.0), params: { haufen: -1.0 } },
    { id: 'hall_tafel', type: 'schild', x: 9.75, z: 7.44, y: 1.72, rot: 0, params: { text: tr('HALLRAUM\nNachklang 11 Sekunden'), w: 0.9, aspect: 2.6 } },
    { id: 'hall_messung', type: 'schild', x: 9.75, z: 7.44, y: 1.28, rot: 0, params: { text: tr('März: 2 s\nJuni: 4 s\nSeptember: 7 s\nheute: 11 s'), w: 0.5, aspect: 1.5 } },
  ],
};

export const hallVerbindungen: ConnectionDef[] = [
  { id: 'tuer_hall', a: 'archiv', b: 'hallraum', type: 'door', at: -25.0, width: 0.95, door: { color: 'cream', label: tr('Hallraum'), heavy: true, locked: true } },
];
