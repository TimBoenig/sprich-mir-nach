import type { ConnectionDef, RoomDef } from '../core/defs';
import { tr } from '../../i18n/lang';
import { wall } from './bausteine';

/**
 * Hallraum (Story, act4.echo): schiefe, nackte Gipswände westlich vom Archiv. Hier hat Morgenroth jedes Band hineingespielt
 * und aufgenommen, was zurückkam. Kein Hauslicht: Hell macht es nur die Stimme des Spielers (Requisite hall_licht).
 */
const size = { w: 11, d: 10 };

export const hallraum: RoomDef = {
  id: 'hallraum', name: tr('Hallraum'), x: -27, z: -34, ...size, y: -3, h: 3.25, surface: 'beton', wainscot: false, lightsOn: false,
  floor: { color: 'fog', grime: 1.4 }, wall: { color: 'white', grime: 1.1 },
  lamps: [],
  triggers: [{ id: 'hallraum_betreten', once: true }],
  props: [
    { id: 'hall_licht', type: 'stimmlicht', x: 9.6, z: 8.6 },
    { id: 'hall_anlage', type: 'hallanlage', x: 4.4, z: 4.7, rot: 90 },
    { id: 'hall_mikro', type: 'mikro', x: 7.0, z: 4.7, rot: -90 },
    { id: 'hall_vorhang_1', type: 'filzvorhang', ...wall(size, 's', 5.78, 0, 0.05), params: { w: 4.2, h: 2.95 } },
    { id: 'hall_vorhang_2', type: 'filzvorhang', ...wall(size, 'w', 5.58, 0, 0.05), params: { w: 4.2, h: 2.95 } },
    { id: 'hall_vorhang_3', type: 'filzvorhang', ...wall(size, 'n', 5.62, 0, 0.05), params: { w: 4.2, h: 2.95 } },
    { id: 'hall_reflektor_1', type: 'reflektor', x: 7.4, z: 7.0, rot: 30, params: { w: 1.7, h: 2.7 } },
    { id: 'hall_reflektor_2', type: 'reflektor', x: 2.5, z: 7.1, rot: 140, params: { w: 1.7, h: 2.7 } },
    { id: 'hall_reflektor_3', type: 'reflektor', x: 3.0, z: 2.1, rot: 60, params: { w: 1.7, h: 2.7 } },
    { id: 'hall_reflektor_4', type: 'reflektor', x: 8.4, z: 2.6, rot: -50, params: { w: 1.7, h: 2.7 } },
    { id: 'hall_reflektor_5', type: 'reflektor', x: 5.6, z: 5.6, y: 2.75, rot: 15, params: { w: 1.4, h: 1.0, hang: true } },
    { id: 'hall_reflektor_6', type: 'reflektor', x: 3.4, z: 3.8, y: 2.8, rot: 200, params: { w: 1.4, h: 1.0, hang: true } },
    { id: 'hall_kabel', type: 'kabel', x: 5.6, z: 4.8, rot: 0, params: { len: 2.2, n: 2 } },
    { id: 'hall_tafel', type: 'schild', ...wall(size, 'e', 7.2, 1.7), params: { text: tr('HALLRAUM\nNachklang 11 Sekunden'), w: 0.9, aspect: 2.6 } },
  ],
};

export const hallVerbindungen: ConnectionDef[] = [
  { id: 'tuer_hall', a: 'archiv', b: 'hallraum', type: 'door', at: -25.0, width: 0.95, door: { color: 'cream', label: tr('Hallraum'), heavy: true, locked: true } },
];
