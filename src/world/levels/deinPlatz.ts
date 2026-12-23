import type { ConnectionDef, PropDef, RoomDef, SpawnDef } from '../core/defs';
import { tr } from '../../i18n/lang';
import { aufnahme, wall } from './bausteine';
import { WAENDE } from './waende';

/**
 * Kulisse 0417 (Story, act4.place): Das Haus hat den Platz nachgebaut, an dem der Spieler gerade sitzt.
 * Neben Junas Zimmer, Tür vom Archiv aus. Schilder verraten, was es nur geraten hat.
 */
const size = { w: 4.4, d: 5.4 };
const zettel = (id: string, at: Omit<PropDef, 'id' | 'type' | 'params'>, text: string, w = 0.34): PropDef => ({ id, type: 'schild', ...at, params: { text, w, aspect: 3.6 } });

export const kulisse0417: RoomDef = {
  id: 'kulisse_0417', name: tr('Kulisse 0417'), x: -6.4, z: -40.8, ...size, y: -3, h: 2.7, surface: 'holz', wainscot: false, lightsOn: false,
  floor: { color: 'wood', grime: 0.4 }, wall: WAENDE.kulisse,
  // Nur die Schreibtischlampe und das Licht des Bildschirms, wie bei jemandem, der abends spielt
  lamps: [{ x: 3.45, z: 0.75, y: 1.45, range: 4.6, color: 'sun', kind: 'point', fixture: 'none', intensity: 0.8 }],
  triggers: [{ id: 'platz_betreten', once: true }],
  props: [
    { id: 'platz_tisch', type: 'tisch', x: 2.2, z: 0.5, params: { w: 1.7, d: 0.75 } },
    { id: 'platz_bildschirm', type: 'monitor', x: 2.2, z: 0.42, y: 0.74, params: { size: 0.95, color: 'ink', text: '0417', on: true } },
    { id: 'platz_brett', type: 'wandbrett', ...wall(size, 'n', 2.2, 1.58, 0), params: { w: 1.3 } },
    { id: 'platz_monitor', type: 'monitor', x: 2.2, z: 0.36, y: 1.6, params: { size: 1.7, color: 'ink', on: false, prompt: null } },
    { id: 'platz_stuhl', type: 'stuhl', x: 2.2, z: 1.28, rot: 180, params: { color: 'ink' } },
    { id: 'platz_lampe', type: 'stehlampe', x: 3.55, z: 0.45, params: { color: 'sun' } },
    { id: 'platz_tasse', type: 'gegenstand', x: 2.9, z: 0.55, y: 0.74, params: { form: 'tasse', name: tr('Tasse'), tags: [] } },
    { id: 'platz_uhr', type: 'uhr', ...wall(size, 'n', 0.75, 1.95) },
    // Das Fenster ist aufgemalt und zugezogen
    { id: 'platz_vorhang', type: 'vorhang', ...wall(size, 'w', 2.6, 0, 0.05), params: { w: 1.5, h: 2.2, color: 'clay' } },
    { id: 'platz_bett', type: 'bett', x: 3.8, z: 3.3, params: { color: 'petrol' } },
    { id: 'platz_korb', type: 'papierkorb', x: 1.05, z: 0.45, params: { color: 'petrol' } },
    { id: 'platz_kabel', type: 'kabel', x: 1.5, z: 1.15, rot: 20, params: { len: 1.4, n: 3 } },
    zettel('platz_zettel_tisch', { x: 2.55, z: 0.885, y: 0.62, rot: 0 }, tr('Tisch: ungefähr')),
    zettel('platz_zettel_fenster', { ...wall(size, 'w', 3.6, 1.45) }, tr('Fenster: geschätzt')),
    zettel('platz_zettel_bett', { ...wall(size, 'e', 3.3, 1.3) }, tr('Bett: vermutet')),
    zettel('platz_zettel_tuer', { ...wall(size, 'n', 3.6, 1.95) }, tr('Tür: hinter dir'), 0.44),
    aufnahme('platz_aufnahme', size, 's', 2.2, 2.45),
  ],
};

export const platzVerbindungen: ConnectionDef[] = [
  { id: 'tuer_platz', a: 'archiv', b: 'kulisse_0417', type: 'door', at: -4.2, width: 0.95, door: { color: 'petrol', label: '0417', locked: true } },
];
export const platzSpawns: Record<string, SpawnDef> = { place: { room: 'kulisse_0417', x: 2.2, z: 4.6, yaw: 0 } };
