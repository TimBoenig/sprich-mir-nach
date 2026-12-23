import type { ConnectionDef, PropDef, RoomDef, SpawnDef } from '../core/defs';
import { tr } from '../../i18n/lang';
import { foyerDunkel } from './dunkelkammer';
import { aufnahme, lightSwitch, raumschild, rohling, speaker, vu, wall } from './bausteine';

/**
 * Westflügel und Untergeschoss. Beide Teile bilden Rundwege mit dem alten Haus:
 *
 *   Westflügel:   Empfang, Foyer, Sendesaal, Maske, Schneideraum. Vom Foyer geht die Geräuschkammer ab.
 *   Untergeschoss: Lager, Kellertreppe, Heizungskeller, Schlafsaal, Hoftreppe, Innenhof, Teeküche.
 *
 * Die Tür vom Hof in die Teeküche (tuer_hof_tee) ist zugemauert, bis die Story sie erscheinen lässt.
 * Alle Türen sind zu Beginn verschlossen (names.ts, PHASES).
 */

// ---------------------------------------------------------------- Foyer

const foyerSize = { w: 6, d: 3.4 };
const plakat = (id: string, room: { w: number; d: number }, side: 'n' | 'e' | 's' | 'w', at: number, art: string, w = 0.6, y = 1.6): PropDef => ({ id, type: 'plakat', ...wall(room, side, at, y, 0.005), params: { art, w } });
const foyer: RoomDef = {
  id: 'foyer', name: 'Foyer', x: -6.2, z: 0, ...foyerSize, h: 3.2, surface: 'teppich',
  floor: { color: 'coral', pattern: 'carpet', patternScale: 0.03, patternStrength: 0.16 }, wall: 'wall',
  lamps: [{ x: 1.8, z: 1.8, fixture: 'none', y: 2.5, range: 7 }, { x: 4.6, z: 1.9, fixture: 'none', y: 2.5, range: 7 }],
  props: [
    { id: 'foyer_kasse', type: 'kasse', x: 4.35, z: 0.42 },
    { id: 'foyer_bank', type: 'sitzbank', x: 2.3, z: 3.1, rot: 180, params: { w: 1.8, color: 'petrol' } },
    { id: 'foyer_ascher', type: 'standascher', x: 3.4, z: 3.1 },
    { id: 'foyer_automat', type: 'getraenkeautomat', x: 4.2, z: 3.04, rot: 180 },
    { id: 'foyer_palme', type: 'pflanze', x: 5.35, z: 2.75, params: { kind: 'palme', size: 1.2, pot: 'orange', platz: { w: 0.68 } } },
    plakat('foyer_plakat_1', foyerSize, 's', 1.64, 'konzert', 0.66), plakat('foyer_plakat_2', foyerSize, 's', 2.3, 'stimme', 0.66), plakat('foyer_plakat_3', foyerSize, 's', 2.98, 'sonni', 0.66),
    ...foyerDunkel,
    { id: 'foyer_lampen_1', type: 'kugellampen', x: 1.8, z: 1.8, y: 3.2, params: { n: 5, drop: 0.55, r: 0.42 } },
    { id: 'foyer_lampen_2', type: 'kugellampen', x: 4.6, z: 1.9, y: 3.2, params: { n: 5, drop: 0.55, r: 0.42 } },
    { id: 'foyer_vorhang_l', type: 'samtvorhang', ...wall(foyerSize, 'n', 0.85, 0, 0.1), params: { w: 0.5, h: 2.5, rail: false } },
    { id: 'foyer_vorhang_r', type: 'samtvorhang', ...wall(foyerSize, 'n', 2.75, 0, 0.1), params: { w: 0.5, h: 2.5, rail: false } },
    { id: 'foyer_loescher', type: 'feuerloescher', ...wall(foyerSize, 'w', 0.55, 1.1) },
    raumschild('foyer_schild_saal', foyerSize, 'n', 3.15, tr('Sendesaal'), 2.62), raumschild('foyer_schild_geraeusch', foyerSize, 'w', 2.35, tr('Geräusche'), 2.5),
    aufnahme('foyer_aufnahme', foyerSize, 'n', 1.8, 2.62), speaker('foyer_lautsprecher', foyerSize, 'e', 2.3, 2.5), lightSwitch('foyer_schalter', foyerSize, 'e', 1.5),
  ],
  variants: {
    // Jemand steht an. Seit Jahren.
    nachhall: {
      lightsOn: false,
      addProps: [rohling('foyer_r_kasse', 4.35, 0.33, 0, { variant: 'belegschaft', scale: 0.96, solid: false }), rohling('foyer_r_1', 4.3, 1.18, 180), rohling('foyer_r_2', 3.55, 1.22, 118, { scale: 0.94, variant: 'verhuellt' }), rohling('foyer_r_bank', 1.9, 3.05, 180, { pose: 'sitzen', solid: false })],
    },
  },
};

// ---------------------------------------------------------------- Geräuschkammer

const geraeuschSize = { w: 6, d: 5 };
const geraeuschkammer: RoomDef = {
  id: 'geraeuschkammer', name: tr('Geräuschkammer'), x: -12.4, z: 0, ...geraeuschSize, h: 2.9, surface: 'holz', tags: ['finster'], wainscot: false,
  floor: 'floor', wall: { color: 'clay', grime: 0.8 },
  lamps: [{ x: 3.0, z: 2.5, range: 7.5 }],
  triggers: [{ id: 'geraeusch_betreten', once: true }],
  props: [
    { id: 'geraeusch_mikro', type: 'mikro', x: 3.0, z: 2.45, rot: 90 },
    { id: 'geraeusch_skript', type: 'textpult', x: 3.55, z: 2.95, rot: 45 },
    { id: 'geraeusch_tuer', type: 'geraeuschtuer', x: 1.35, z: 1.05, rot: 28 },
    { id: 'geraeusch_kies', type: 'kieskasten', x: 1.35, z: 4.45 },
    { id: 'geraeusch_treppe', type: 'geraeuschtreppe', x: 3.15, z: 4.4, rot: 180 },
    { id: 'geraeusch_donner', type: 'donnerblech', x: 4.95, z: 4.2, rot: 205 },
    { id: 'geraeusch_schluessel', type: 'schluesselbrett', ...wall(geraeuschSize, 'n', 2.75, 1.4) },
    { id: 'geraeusch_tisch', type: 'krimskrams', x: 4.25, z: 0.42 },
    { id: 'geraeusch_wind', type: 'windmaschine', x: 0.62, z: 2.75, rot: 90 },
    { id: 'geraeusch_akustik_w', type: 'akustik', ...wall(geraeuschSize, 'w', 2.7, 1.6), params: { w: 3.6, h: 1.5 } },
    { id: 'geraeusch_akustik_s', type: 'akustik', ...wall(geraeuschSize, 's', 3.0, 1.75), params: { w: 5.2, h: 1.4 } },
    { id: 'geraeusch_kabel', type: 'kabel', x: 3.6, z: 2.0, rot: 20, params: { len: 2.6, n: 3 } },
    { id: 'geraeusch_stapel', type: 'stapel', x: 5.6, z: 3.1, params: { n: 5 } },
    { id: 'geraeusch_tafel', type: 'schild', ...wall(geraeuschSize, 'n', 4.4, 1.75), params: { text: tr('Nichts hier ist,\nwonach es klingt.'), w: 1.1, aspect: 2.8 } },
    aufnahme('geraeusch_aufnahme', geraeuschSize, 'n', 1.4, 2.55), speaker('geraeusch_lautsprecher', geraeuschSize, 'e', 3.6, 2.3), vu('geraeusch_vu', geraeuschSize, 'n', 3.5, 1.6), lightSwitch('geraeusch_schalter', geraeuschSize, 'e', 2.6),
  ],
};

// ---------------------------------------------------------------- Sendesaal

const saalSize = { w: 12, d: 9 };
const REIHEN = [5.6, 6.9, 8.2, 9.5];
const SITZE = [1.3, 1.95, 2.6, 3.25, 5.75, 6.4, 7.05, 7.7];
/** Wer im Publikum sitzt: Reihe, Platz. Lücken, damit es nach echten Leuten aussieht. */
const PUBLIKUM: [number, number][] = [[0, 1], [0, 3], [0, 5], [1, 0], [1, 2], [1, 4], [1, 6], [1, 7], [2, 1], [2, 3], [2, 5], [2, 7], [3, 2], [3, 6]];
const sendesaal: RoomDef = {
  id: 'sendesaal', name: 'Sendesaal', x: -14.6, z: -9.2, ...saalSize, h: 4.8, surface: 'teppich', wainscot: false,
  floor: { color: 'coral', pattern: 'carpet', patternScale: 0.03, patternStrength: 0.18, grime: 1.2 }, wall: { color: 'brown', grime: 1 },
  platforms: [{ x: 0, z: 0.6, w: 3.6, d: 7.8, h: 0.3 }],
  lamps: [
    { x: 2.6, z: 4.5, y: 4.5, range: 8, intensity: 1.1, fixture: 'none' }, { x: 7.6, z: 2.4, y: 3.5, range: 8, fixture: 'none' }, { x: 7.6, z: 6.6, y: 3.5, range: 8, fixture: 'none' },
    { x: 10.2, z: 8.6, y: 2.3, kind: 'point', color: 'mint', range: 3.2, intensity: 0.45, fixture: 'none', always: true },
  ],
  triggers: [{ id: 'saal_betreten', once: true }, { id: 'saal_buehne', x: 0, z: 0.6, w: 3.6, d: 7.8 }],
  props: [
    { id: 'saal_buehne', type: 'buehne', x: 1.8, z: 4.5, y: -0.3, rot: 90, params: { w: 7.8, d: 3.6, h: 0.3 } },
    { id: 'saal_vorhang_h', type: 'samtvorhang', x: 0.3, z: 4.5, rot: 90, params: { w: 7.7, h: 4.1, color: 'petrol' } },
    { id: 'saal_vorhang_l', type: 'samtvorhang', x: 3.35, z: 1.25, rot: 90, params: { w: 1.3, h: 4.2, rail: false } },
    { id: 'saal_vorhang_r', type: 'samtvorhang', x: 3.35, z: 7.75, rot: 90, params: { w: 1.3, h: 4.2, rail: false } },
    { id: 'saal_schabracke', type: 'schabracke', x: 3.5, z: 4.5, y: 4.45, rot: 90, params: { w: 8.9, n: 7 } },
    { id: 'saal_fluegel', type: 'fluegel', x: 1.55, z: 2.6 },
    // Einsprechseite zur Bühne: Wer hier spricht, steht dahinter und schaut ins Publikum.
    { id: 'saal_mikro', type: 'mikro', x: 3.1, z: 4.6, rot: -90 },
    { id: 'saal_tafel', type: 'anzeigetafel', ...wall(saalSize, 'e', 4.5, 3.35) },
    { id: 'saal_programm', type: 'heft', x: 3.1, z: 5.5, y: 0, rot: 70, params: { text: tr('PROGRAMM\nHeute:\n0417'), w: 0.24 } },
    ...REIHEN.flatMap((x, r) => [2.275, 6.725].map((z, k): PropDef => ({ id: `saal_reihe_${r}${k}`, type: 'stuhlreihe', x, z, rot: -90, params: { n: 4, pitch: 0.65, up: [(r * 3 + k) % 4] } }))),
    ...PUBLIKUM.map(([r, s], i) => rohling(`saal_r_${i}`, REIHEN[r] - 0.06, SITZE[s], -90, { pose: 'sitzen', solid: false, scale: 0.94 + (i % 4) * 0.03 })),
    { id: 'saal_lamellen_s', type: 'holzlamellen', ...wall(saalSize, 's', 6.7, 0.1, 0), params: { w: 5.2, h: 3.4 } },
    { id: 'saal_lamellen_n1', type: 'holzlamellen', ...wall(saalSize, 'n', 5.4, 0.1, 0), params: { w: 2.6, h: 3.4 } },
    { id: 'saal_lamellen_n2', type: 'holzlamellen', ...wall(saalSize, 'n', 9.9, 0.1, 0), params: { w: 3.4, h: 3.4 } },
    { id: 'saal_kugeln_1', type: 'kugellampen', x: 7.6, z: 2.4, y: 4.8, params: { n: 7, r: 0.6, drop: 1.0 } },
    { id: 'saal_kugeln_2', type: 'kugellampen', x: 7.6, z: 6.6, y: 4.8, params: { n: 7, r: 0.6, drop: 1.0 } },
    ...[2.4, 4.6, 6.8].map((z, i): PropDef => ({ id: `saal_scheinwerfer_${i + 1}`, type: 'scheinwerfer', x: 4.6, z, y: 4.8, rot: -90, params: { tilt: -28 } })),
    { id: 'saal_kegel', type: 'lichtschacht', x: 4.5, z: 4.6, y: 4.25, params: { h: 4.3, r0: 0.14, r1: 0.85, tiltZ: -24 } },
    // Lichtbildvortrag (act3.slides): Leinwand hochgerollt, bis die Story sie herunterlässt
    { id: 'saal_leinwand', type: 'leinwand', x: 3.75, z: 4.5, y: 4.05, rot: 90, params: { w: 4.2, h: 2.8 } },
    { id: 'saal_projektor', type: 'diaprojektor', x: 10.7, z: 4.5, rot: -90, params: { dist: 6.9, w: 4.2, h: 2.8, rise: 1.31 } },
    { id: 'saal_platz', type: 'platzkarte', x: REIHEN[3] - 0.06, z: SITZE[3], rot: -90 },
    { id: 'saal_pult', type: 'mischpult', x: 11.1, z: 3.0, rot: 90, params: { w: 1.4 } },
    { id: 'saal_notausgang', type: 'notausgang', ...wall(saalSize, 's', 10.2, 2.45, 0) },
    { id: 'saal_loescher', type: 'feuerloescher', ...wall(saalSize, 's', 11.4, 1.1) },
    aufnahme('saal_aufnahme', saalSize, 'n', 8.05, 2.75), speaker('saal_lautsprecher', saalSize, 'n', 4.0, 3.6), speaker('saal_lautsprecher_2', saalSize, 's', 4.0, 3.6), lightSwitch('saal_schalter', saalSize, 's', 11.05),
  ],
  variants: {
    /** Der Saal vor der Vorstellung: alle Plätze leer. */
    leer: { removeProps: PUBLIKUM.map((_, i) => `saal_r_${i}`) },
  },
};

// ---------------------------------------------------------------- Maske

const maskeSize = { w: 5.4, d: 4 };
const MASKEN = [388, 402, 411, 415, 416, 417];
const maske: RoomDef = {
  id: 'maske', name: 'Maske', x: -8.0, z: -13.4, ...maskeSize, h: 2.7, surface: 'linoleum', tags: ['finster'], wainscot: false,
  floor: 'lino', wall: { color: 'lilac', grime: 1 },
  lamps: [{ x: 2.6, z: 0.8, y: 2.0, range: 6, fixture: 'none' }, { x: 1.4, z: 2.3, range: 5 }],
  triggers: [{ id: 'maske_betreten', once: true }],
  props: [
    // Von links nach rechts gelesen: 0388 oben links, 0417 unten ganz rechts (Ziel und Juna sagen „ganz rechts“).
    ...MASKEN.map((nr, i): PropDef => ({ id: `maske_0${nr}`, type: 'gipsmaske', ...wall(maskeSize, 'w', 2.45 - (i % 3) * 0.85, i < 3 ? 1.95 : 1.25, 0), params: { nr } })),
    { id: 'maske_platz_1', type: 'schminkplatz', x: 1.75, z: 0 }, { id: 'maske_platz_2', type: 'schminkplatz', x: 3.15, z: 0 }, { id: 'maske_platz_3', type: 'schminkplatz', x: 4.55, z: 0, params: { broken: true } },
    { id: 'maske_stuhl_1', type: 'frisierstuhl', x: 1.85, z: 1.25, rot: 165 }, { id: 'maske_stuhl_2', type: 'frisierstuhl', x: 3.2, z: 1.3, rot: 200, params: { color: 'coral' } },
    { id: 'maske_kopf_1', type: 'perueckenkopf', x: 1.25, z: 0.22, y: 0.785 }, { id: 'maske_kopf_2', type: 'perueckenkopf', x: 2.65, z: 0.2, y: 0.785 }, { id: 'maske_kopf_3', type: 'perueckenkopf', x: 3.65, z: 0.22, y: 0.785, params: { hair: false } }, { id: 'maske_kopf_4', type: 'perueckenkopf', x: 4.95, z: 0.2, y: 0.785 },
    { id: 'maske_tisch', type: 'tisch', x: 2.45, z: 3.68, params: { w: 0.9, d: 0.55 } },
    { id: 'maske_buch', type: 'heft', x: 2.4, z: 3.62, y: 0.74, rot: 12, params: { text: tr('Maskenbuch\n0001 bis 0417'), w: 0.26, color: 'coral' } },
    { id: 'maske_stange', type: 'kleiderstange', x: 3.75, z: 3.68, params: { w: 1.1 } },
    { id: 'maske_korb', type: 'papierkorb', x: 5.1, z: 1.0 },
    plakat('maske_plakat', maskeSize, 'e', 1.6, 'sonni', 0.5),
    raumschild('maske_schild_buehne', maskeSize, 's', 1.5, tr('Bühne'), 2.4),
    aufnahme('maske_aufnahme', maskeSize, 's', 2.9, 2.4), speaker('maske_lautsprecher', maskeSize, 'e', 0.6, 2.2), lightSwitch('maske_schalter', maskeSize, 'e', 2.35),
  ],
};

// ---------------------------------------------------------------- Kellertreppe und Heizungskeller

const UNTEN = -3;
const beton = { floor: { color: 'fog', pattern: 'estrich', roughness: 0.6, grime: 1.8 }, wall: { color: 'cream', grime: 2 } };
const kellertreppe: RoomDef = {
  id: 'kellertreppe', name: 'Kellertreppe', x: 15.2, z: -18.2, w: 2.2, d: 8.2, y: UNTEN, h: 5.7, surface: 'beton', tags: ['finster'], wainscot: false, ...beton,
  stairs: { high: 'n', rise: 3, steps: 17, topLanding: 1.8, bottomLanding: 1.4 },
  lamps: [{ x: 1.1, z: 0.9, y: 5.3, range: 5, fixture: 'none' }, { x: 1.1, z: 7.4, y: 2.3, range: 4.5, fixture: 'none', color: 'orange' }],
  triggers: [{ id: 'keller_oben', x: 0, z: 0, w: 2.2, d: 1.8 }, { id: 'keller_unten', x: 0, z: 6.8, w: 2.2, d: 1.4 }],
  props: [
    { id: 'keller_birne_o', type: 'birne', x: 1.1, z: 0.9, y: 5.7, params: { len: 0.35 } },
    { id: 'keller_rohre', type: 'rohre', x: 2.0, z: 4.1, y: 5.3, rot: -90, params: { len: 8, n: 2 } },
    { id: 'keller_schild', type: 'schild', x: 0.02, z: 2.6, y: 4.5, rot: 90, params: { text: tr('Heizung\nZutritt verboten'), w: 0.6, aspect: 2.4 } },
  ],
};

const heizungSize = { w: 10, d: 7 };
const spule = (id: string, x: number, text: string): PropDef => ({ id, type: 'spule', x, z: 4.3, y: 0.74, rot: 180, params: { text, size: 1.35 } });
const heizungskeller: RoomDef = {
  id: 'heizungskeller', name: 'Heizungskeller', x: 13.4, z: -9.8, ...heizungSize, y: UNTEN, h: 3, surface: 'beton', tags: ['finster'], wainscot: false, ...beton,
  lamps: [
    { x: 2.9, z: 2.2, y: 2.2, range: 6, fixture: 'none' }, { x: 8.0, z: 1.6, y: 2.2, range: 6, fixture: 'none' },
    { x: 5.7, z: 3.75, y: 1.0, kind: 'point', color: 'orange', range: 10, intensity: 0.7, fixture: 'none', always: true, flicker: 2 },
  ],
  triggers: [{ id: 'heizung_betreten', once: true }],
  props: [
    // Der Kessel ist Mund, Lunge und Auge des Raums, die Hörrohre sind seine Ohren (src/world/props/kessel.ts)
    { id: 'heizung_ofen', type: 'ofen', x: 5.7, z: 4.75, rot: 180 },
    { id: 'heizung_hoerrohre', type: 'hoerrohre', x: 0, z: 0, params: { rohre: [
      [4.35, 0.45, tr('Empfang')], [5.25, 0.45, tr('Regie')], [7.35, 0.45, tr('Teeküche')], [9.55, 1.75, tr('Geräusche')], [9.55, 3.55, tr('Maske')],
      [9.3, 5.35, tr('Sendesaal')], [0.45, 2.05, tr('Lichtstudio')], [0.45, 4.6, tr('Stimmkabine 1')], [2.95, 5.6, tr('Archiv')],
    ] } },
    { id: 'heizung_ventil1', type: 'ventil', ...wall(heizungSize, 'w', 5.4, 0, 0), params: { nr: 1 } },
    { id: 'heizung_ventil2', type: 'ventil', ...wall(heizungSize, 'n', 6.3, 0, 0), params: { nr: 2 } },
    { id: 'heizung_ventil3', type: 'ventil', ...wall(heizungSize, 'e', 4.4, 0, 0), params: { nr: 3 } },
    // Jede Leitung führt sichtbar vom Ventil zum Kessel
    { id: 'heizung_leitung', type: 'dampfleitung', x: 0, z: 0, params: { wege: [
      [[0.16, 2.66, 5.4], [0.55, 2.66, 5.4], [0.55, 2.66, 4.63], [3.2, 2.66, 4.63]], [[6.3, 2.66, 0.16], [6.3, 2.66, 4.63]], [[9.84, 2.66, 4.4], [8.9, 2.66, 4.4], [8.9, 2.66, 4.63], [8.2, 2.66, 4.63]],
    ] } },
    { id: 'heizung_druck', type: 'druckanzeige', ...wall(heizungSize, 'w', 2.75, 1.55), params: { text: tr('DRUCK\nZU HOCH'), level: 0.85 } },
    // Versteck nach dem Verbrennen (src/story/extras/versteck.ts)
    { id: 'heizung_spind', type: 'spind', ...wall(heizungSize, 'w', 1.3, 0, 0.32) },
    { id: 'heizung_tisch', type: 'tisch', x: 0.55, z: 3.9, rot: 90, params: { w: 1.1, d: 0.6 } },
    { id: 'diktat_6', type: 'gegenstand', x: 0.55, z: 3.8, y: 0.74, params: { form: 'band', nr: 'Nr. 6', name: tr('Diktatband 6'), tags: ['band', 'diktat', 'diktat_6'] } },
    // Drei Spulen zur Auswahl, in Griffhöhe neben der Ofentür (src/story/extras/boiler.ts)
    { id: 'heizung_spulentisch', type: 'tisch', x: 3.55, z: 4.3, params: { w: 1.4, d: 0.45 } },
    spule('heizung_spule1', 4.0, '0402'), spule('heizung_spule2', 3.55, '0411'), spule('heizung_spule3', 3.1, '0416'),
    { id: 'heizung_halde', type: 'bandhalde', x: 9.05, z: 6.0 },
    { id: 'heizung_schrank', type: 'waermeschrank', x: 1.6, z: 6.45, rot: 180, params: { w: 2.6 } },
    { id: 'heizung_blech', type: 'riffelblech', x: 5.7, z: 3.85, params: { w: 3.4, d: 1.6 } },
    { id: 'heizung_stuetze', type: 'stahlstuetze', x: 8.4, z: 2.9 },
    { id: 'heizung_rohre1', type: 'rohre', x: 5, z: 0.35, y: 2.75, params: { len: 9.8, n: 3 } },
    { id: 'heizung_rohre2', type: 'rohre', x: 0.2, z: 3.5, y: 2.85, rot: 90, params: { len: 6.8, n: 2 } },
    { id: 'heizung_birne1', type: 'birne', x: 2.9, z: 2.2, y: 3 }, { id: 'heizung_birne2', type: 'birne', x: 8.0, z: 1.6, y: 3 },
    { id: 'heizung_tropfen1', type: 'tropfen', x: 5.2, z: 1.7 }, { id: 'heizung_tropfen2', type: 'tropfen', x: 2.0, z: 5.0, params: { r: 0.5 } },
    { id: 'heizung_zettel', type: 'schild', ...wall(heizungSize, 'n', 4.4, 1.55), params: { text: tr('Verbrennen:\nalles unter 40 %'), w: 0.6, aspect: 2.2, art: 'zettel' } },
    raumschild('heizung_schild_schlaf', heizungSize, 'e', 1.5, tr('Schlafsaal')),
    aufnahme('heizung_aufnahme', heizungSize, 'e', 2.6, 2.3), speaker('heizung_lautsprecher', heizungSize, 'n', 1.7, 2.2), lightSwitch('heizung_schalter', heizungSize, 'n', 2.1),
  ],
};

// ---------------------------------------------------------------- Schlafsaal und Hoftreppe

const schlafSize = { w: 6.4, d: 9.6 };
const BETTEN: { x: number; z: number; rot: number; nr: string }[] = [
  ...[2.1, 3.65, 5.2, 6.75].map((z, i) => ({ x: 1.12, z, rot: 90, nr: String(405 + i).padStart(4, '0') })),
  ...[2.45, 4.0, 5.55, 7.1].map((z, i) => ({ x: 5.28, z, rot: -90, nr: String(410 + i).padStart(4, '0') })),
];
const DECKEN = ['petrol', 'clay', 'mint', 'petrol', 'brown', 'petrol', 'clay', 'mint'];
const schlafsaal: RoomDef = {
  id: 'schlafsaal', name: 'Schlafsaal', x: 23.6, z: -9.8, ...schlafSize, y: UNTEN, h: 2.9, surface: 'linoleum', tags: ['finster'], wainscot: false,
  floor: { color: 'fog', pattern: 'tiles', patternScale: 0.4, grime: 1.4 }, wall: { color: 'mint', grime: 1.6 },
  lamps: [{ x: 3.2, z: 1.8, range: 6 }, { x: 3.2, z: 5.0, range: 6 }, { x: 3.2, z: 8.2, range: 6 }],
  triggers: [{ id: 'schlaf_betreten', once: true }, { id: 'schlaf_mitte', x: 0, z: 4, w: 6.4, d: 2.4 }],
  props: [
    ...BETTEN.flatMap((p, i): PropDef[] => [
      { id: `schlaf_bett_${i}`, type: 'krankenbett', x: p.x, z: p.z, rot: p.rot, params: { nr: p.nr, state: 'belegt' } },
      { id: `schlaf_r_${i}`, type: 'schlaefer', x: p.x, z: p.z, rot: p.rot, params: { color: DECKEN[i] } },
    ]),
    { id: 'schlaf_bett_0416', type: 'krankenbett', x: 5.28, z: 0.9, rot: -90, params: { nr: '0416', state: 'offen', color: 'coral' } },
    { id: 'schlaf_bett_0417', type: 'krankenbett', x: 5.28, z: 8.65, rot: -90, params: { nr: '0417', state: 'gemacht', color: 'sun' } },
    { id: 'schlaf_stuhl', type: 'stuhl', x: 3.75, z: 8.95, rot: 90, params: { color: 'petrol' } },
    { id: 'schlaf_wagen', type: 'rollwagen', x: 2.75, z: 0.4 },
    { id: 'schlaf_akte', type: 'heft', x: 2.95, z: 0.42, y: 0.93, rot: -8, params: { text: tr('AKTE 0417\nSchlafplatz'), w: 0.2, color: 'sun' } },
    ...[2.88, 4.43, 5.98].map((z, i): PropDef => ({ id: `schlaf_vorhang_w${i}`, type: 'bettvorhang', x: 1.05, z, rot: 90, params: { len: i === 1 ? 0.7 : 1.9 } })),
    ...[1.68, 4.78, 7.88].map((z, i): PropDef => ({ id: `schlaf_vorhang_e${i}`, type: 'bettvorhang', x: 5.35, z, rot: 90, params: { len: 1.9 } })),
    { id: 'schlaf_nacht_1', type: 'nachttisch', x: 6.12, z: 3.22, rot: -90 }, { id: 'schlaf_nacht_2', type: 'nachttisch', x: 6.12, z: 6.32, rot: -90 }, { id: 'schlaf_nacht_3', type: 'nachttisch', x: 0.28, z: 7.6, rot: 90 },
    plakat('schlaf_plakat', schlafSize, 'n', 4.0, 'ruhe', 0.55, 1.6),
    { id: 'schlaf_heizung', type: 'heizkoerper', ...wall(schlafSize, 's', 3.2, 0, 0), params: { w: 1.3 } },
    { id: 'schlaf_uhr', type: 'uhr', ...wall(schlafSize, 's', 3.2, 2.1), params: { running: false, time: 3 * 60 + 7 } },
    aufnahme('schlaf_aufnahme', schlafSize, 'n', 2.4, 2.4), speaker('schlaf_lautsprecher', schlafSize, 's', 5.6, 2.3), lightSwitch('schlaf_schalter', schlafSize, 'n', 0.5),
  ],
};

const hoftreppe: RoomDef = {
  id: 'hoftreppe', name: 'Hoftreppe', x: 13.2, z: -2.6, w: 10.2, d: 2.2, y: UNTEN, h: 5.7, surface: 'beton', tags: ['finster'], wainscot: false, ...beton,
  stairs: { high: 'w', rise: 3, steps: 17, topLanding: 1.6, bottomLanding: 2.4 },
  lamps: [{ x: 0.9, z: 1.1, y: 5.2, range: 5, fixture: 'none' }, { x: 9.2, z: 1.1, y: 2.3, range: 5, fixture: 'none' }],
  triggers: [{ id: 'hoftreppe_oben', x: 0, z: 0, w: 1.6, d: 2.2 }],
  props: [
    { id: 'hoftreppe_birne', type: 'birne', x: 9.2, z: 1.1, y: 2.95 + 2.75, params: { len: 3.3 } },
    // Striche an der Wand: Jemand hat die Tage gezählt.
    { id: 'hoftreppe_schild', type: 'schild', x: 8.6, z: 0.02, y: 1.5, params: { text: '||||  ||||  ||||  ||||\n||||  ||||  ||||  ||\n416', w: 0.8, aspect: 2.4 } },
    { id: 'hoftreppe_stapel', type: 'stapel', x: 7.9, z: 1.95, params: { n: 3 } },
  ],
};

// ---------------------------------------------------------------- Türen

export const neueVerbindungen: ConnectionDef[] = [
  { id: 'tuer_foyer', a: 'empfang', b: 'foyer', type: 'door', at: 0.75, width: 1.0, door: { color: 'coral', label: tr('Sendesaal'), locked: true } },
  { id: 'tuer_geraeusch', a: 'foyer', b: 'geraeuschkammer', type: 'door', at: 1.6, width: 0.95, door: { color: 'mint', label: tr('Geräusche'), heavy: true, porthole: true, locked: true } },
  { id: 'tuer_saal', a: 'foyer', b: 'sendesaal', type: 'door', at: -4.4, width: 1.3, door: { color: 'coral', label: tr('Sendesaal'), heavy: true, porthole: true, locked: true } },
  { id: 'tuer_maske', a: 'schneideraum', b: 'maske', type: 'door', at: -10.35, width: 0.9, door: { color: 'lilac', label: tr('Maske'), locked: true } },
  { id: 'tuer_buehne', a: 'maske', b: 'sendesaal', type: 'door', at: -7.2, width: 0.9, door: { color: 'brown', label: tr('Bühne'), locked: true } },
  { id: 'tuer_keller', a: 'rohlingslager', b: 'kellertreppe', type: 'door', at: -17.3, width: 0.9, door: { color: 'brown', label: tr('Heizung'), locked: true } },
  { id: 'tuer_heizung', a: 'kellertreppe', b: 'heizungskeller', type: 'door', at: 16.3, width: 0.95, door: { color: 'brown', heavy: true, locked: true } },
  { id: 'tuer_schlafsaal', a: 'heizungskeller', b: 'schlafsaal', type: 'door', at: -9.0, width: 0.95, door: { color: 'mint', label: tr('Schlafsaal'), porthole: true, locked: true } },
  { id: 'tuer_hoftreppe', a: 'schlafsaal', b: 'hoftreppe', type: 'door', at: -1.5, width: 0.95, door: { color: 'mint', label: tr('Hof'), locked: true } },
  { id: 'tuer_hof', a: 'hoftreppe', b: 'innenhof', type: 'door', at: -1.5, width: 0.95, door: { color: 'brown', locked: true } },
  // „Da war nie eine Tür.“ Zugemauert, bis PHASES sie erscheinen lässt.
  { id: 'tuer_hof_tee', a: 'innenhof', b: 'teekueche', type: 'door', at: -0.75, width: 0.9, enabled: false, door: { color: 'sun' } },
];

export const neueRaeume: RoomDef[] = [foyer, geraeuschkammer, sendesaal, maske, kellertreppe, heizungskeller, schlafsaal, hoftreppe];

export const neueSpawns: Record<string, SpawnDef> = {
  foyer: { room: 'foyer', x: 5.3, z: 1.6, yaw: 90 },
  geraeuschkammer: { room: 'geraeuschkammer', x: 5.2, z: 1.8, yaw: 110 },
  sendesaal: { room: 'sendesaal', x: 10.2, z: 8.3, yaw: 60 },
  maske: { room: 'maske', x: 4.8, z: 3.05, yaw: 70 },
  kellertreppe: { room: 'kellertreppe', x: 1.1, z: 0.9, yaw: 180 },
  heizungskeller: { room: 'heizungskeller', x: 2.9, z: 0.8, yaw: 200 },
  schlafsaal: { room: 'schlafsaal', x: 0.9, z: 0.8, yaw: -140 },
  hoftreppe: { room: 'hoftreppe', x: 9.4, z: 1.1, yaw: 90 },
  innenhof: { room: 'innenhof', x: 1.2, z: 2.6, yaw: 90 },
};
