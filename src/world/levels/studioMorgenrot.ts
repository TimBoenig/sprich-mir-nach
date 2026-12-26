import type { ConnectionDef, LampDef, PropDef, RoomDef, WorldDef } from '../core/defs';
import { withClues } from './storyClues';
import { dunkelkammer, dunkelSpawns, dunkelVerbindungen } from './dunkelkammer';
import { abgleich, spiegel } from './abgleich';
import { kulisse0417, platzSpawns, platzVerbindungen } from './deinPlatz';
import { hallraum, hallVerbindungen } from './hallraum';
import { mitEinrichtung } from './einrichtung';
import { mitKleinigkeiten } from './kleinigkeiten';
import { SCHACHT } from '../props/bandwerk';
import { mitArchitektur, tiefenarchiv, tiefenVerbindungen } from './architektur';
import { aufnahme, lightSwitch, raumschild, rohling, speaker, vu, wall } from './bausteine';
import { neueRaeume, neueSpawns, neueVerbindungen } from './neueRaeume';
import { tr } from '../../i18n/lang';
import { WAENDE } from './waende';

/**
 * STUDIO MORGENROT, der Schauplatz aus docs/story.md (Raumliste in Abschnitt 11, R01 bis R17).
 *
 * Grundriss, Norden oben:
 *
 *   [Junas Zimmer]
 *   [                 ]            [Spiegel ]
 *   [     Archiv      ]            [Abgleich][Kabine 2]
 *   [  (Untergeschoss)]  [Treppe]  [  R09   ][== Hinterhaus R10 ==]
 *                        [  R15 ]            |S|[                 ]
 *                        [Schleuse R14 ]     |o|[ Rohlingslager   ]
 *                        [Schneideraum ]     |n|[      R11        ]
 *                        [    R13      ]     |n|
 *                        [Stimmkabine 1]     |e|[  Lichtstudio R07 ]
 *                        [    R05      ]     |n|
 *                        [  Regie R06  ]     |g|[Teeküche][Innenhof]
 *                                 [     Empfang R02     ][Wartezimmer R03]
 *                                 [     Vorplatz R01    ]
 *
 * Weg in Akt 1: Vorplatz, Empfang, Wartezimmer, Sonnengang, Stimmkabine, Lichtstudio, Teeküche, Abgleich.
 * Die Türen der Stationen öffnen der Reihe nach (names.ts, PHASES); Fahnenschilder über den Türen leuchten beim Ziel.
 * Danach: Hinterhaus, Rohlingslager, zurück in den Sonnengang, später Schneideraum, Schleuse, Treppe, Archiv.
 * Rückweg in Akt 4: Treppe, Schleuse, Gang (nach Süden versperrt), Lager, Tür ins Lichtstudio, Gang, Tür zum Empfang.
 */

// ---------------------------------------------------------------- R01 Vorplatz

const vorplatzSize = { w: 14.2, d: 5 };
const hecke = { color: 'laub', pattern: 'hecke', grime: 1.4 };
const vorplatz: RoomDef = {
  // Die Fassade reicht über Empfang und Wartezimmer. Seitlich Hecken, nach Süden offen.
  wainscot: false,
  id: 'vorplatz', name: 'Vorplatz', x: -1.0, z: 6.2, ...vorplatzSize, open: true, surface: 'kies',
  floor: { color: 'gras', pattern: 'rasen', grime: 1.3 },
  wall: { color: 'cream', pattern: 'none', grime: 1.3 }, walls: { n: { material: { color: 'white', pattern: 'ziegel', patternColor: 'clay', patternStrength: 0.6, grime: 0.8 } }, s: { hidden: true }, e: { material: hecke }, w: { material: hecke } },
  triggers: [{ id: 'vorplatz_tuer', x: 3.8, z: 0, w: 2.4, d: 1.6 }],
  props: [
    { id: 'vorplatz_weg', type: 'plattenweg', x: 5.0, z: 2.5, params: { w: 1.6, d: 4.9 } },
    { id: 'vorplatz_busch_l', type: 'pflanze', x: 2.2, z: 0.6, params: { size: 1.3, pot: 'wood' } },
    { id: 'vorplatz_busch_r', type: 'pflanze', x: 7.95, z: 0.6, params: { size: 1.3, pot: 'wood' } },
    { id: 'vorplatz_baum', type: 'baum', x: 2.4, z: 3.2 },
    { id: 'vorplatz_baum2', type: 'baum', x: 7.7, z: 3.6 },
    { id: 'vorplatz_baum3', type: 'baum', x: 1.2, z: 4.3 },
    { id: 'vorplatz_baum4', type: 'baum', x: 12.9, z: 3.9 },
    { id: 'vorplatz_busch_3', type: 'pflanze', x: 0.6, z: 0.6, params: { size: 1.1, pot: 'wood' } },
    { id: 'vorplatz_busch_4', type: 'pflanze', x: 10.2, z: 4.4, params: { size: 1.2, pot: 'wood' } },
    { id: 'vorplatz_busch_5', type: 'pflanze', x: 13.6, z: 0.6, params: { size: 1.1, pot: 'wood' } },
    { id: 'vorplatz_dach', type: 'dachkante', ...wall(vorplatzSize, 'n', 7.1, 2.8, 0), params: { w: 14.6 } },
    // Vor der Markise des linken Fensters, unter der Dachkante
    { id: 'vorplatz_logo', type: 'logo', ...wall(vorplatzSize, 'n', 2.5, 2.5, 0.38), params: { size: 0.42 } },
    // Zwischen Glastür und rechtem Fenster steht massive Wand (Fenster 6.6 bis 8.4, Tür 4.35 bis 5.65).
    { id: 'vorplatz_schild', type: 'schild', ...wall(vorplatzSize, 'n', 6.125, 1.5), params: { text: tr('Stimmen, die bleiben.\nHerzlich willkommen\nzum Aufnahmetag!'), w: 0.9, aspect: 1.9 } },
    { id: 'vorplatz_hinweis', type: 'schild', ...wall(vorplatzSize, 'n', 4.0, 1.35), params: { text: tr('Bitte treten Sie vor die Tür\nund schauen Sie freundlich.'), w: 0.62, aspect: 2.6 } },
  ],
};

// ---------------------------------------------------------------- R02 Empfang

const empfangSize = { w: 8, d: 6 };
/** Auf dieser Höhe (z) sitzen Sonne und Tresen, von hier laufen alle Strahlen los. */
export const EMPFANG_MITTE = 2.45;
/** Platz auf dem runden Tresen: Winkel in Grad (positiv nach Süden), Abstand vom Mittelpunkt. */
const tresen = (winkel: number, r = 1.4): { x: number; z: number; y: number; rot: number } => ({ x: 0.15 + Math.cos(winkel * Math.PI / 180) * r, z: EMPFANG_MITTE + Math.sin(winkel * Math.PI / 180) * r, y: 1.06, rot: 90 - winkel });
/** Zwei Deckenlampen und der Schein der Sonne hinter dem Tresen. Nachts ist nur sie noch da: rot und schwach, sie geht nie aus. */
const empfangLicht = (nacht: boolean): LampDef[] => [
  // Nachts brennt diese nur für Margit (story/extras/margit.ts): ruhig, damit man ihr Gesicht sieht
  { x: 2.6, z: EMPFANG_MITTE, fixture: 'none', ...(nacht && { flicker: 0.1 }) }, { x: 5.9, z: EMPFANG_MITTE, fixture: 'none' },
  { x: 0.75, z: EMPFANG_MITTE, y: 1.9, kind: 'point', range: 5, fixture: 'none', ...(nacht ? { color: 'coral', intensity: 0.2, always: true } : { color: 'sun', intensity: 0.45 }) },
];
const empfang: RoomDef = {
  id: 'empfang', name: tr('Empfang'), x: 0, z: 0, ...empfangSize, surface: 'teppich',
  floor: { color: 'tinte', pattern: 'carpet', grime: 1.4, roughness: 1 }, wall: WAENDE.empfang, wainscotMaterial: WAENDE.lamellen,
  windows: [{ side: 'w', at: 4.7, width: 1.6 }],
  // Leuchten in den Balken (strahlendecke), dazu der Schein der Sonne
  lamps: empfangLicht(false),
  triggers: [{ id: 'empfang_theke', x: 2, z: 1.2, w: 1.8, d: 2.8 }, { id: 'empfang_ausgang', x: 2.8, z: 4.2, w: 2.4, d: 1.8 }],
  props: [
    { id: 'empfang_theke', type: 'rundtresen', x: 0.15, z: EMPFANG_MITTE, rot: 90 },
    { id: 'empfang_sonne', type: 'morgensonne', ...wall(empfangSize, 'w', EMPFANG_MITTE, 0, 0) },
    // Name ins Tischmikro sagen
    { id: 'empfang_mikro', type: 'tischmikro', ...tresen(-7, 1.5) },
    { id: 'empfang_anmeldung', type: 'st_platz', ...tresen(-22, 1.5), params: { visual: 'klingel', prompt: tr('Klingeln'), dist: 0.8, lookLimit: 70 } },
    { id: 'empfang_telefon', type: 'telefon', ...tresen(34), params: { color: 'orange' } },
    { id: 'empfang_drucker', type: 'drucker', ...tresen(8) },
    { id: 'empfang_vu', type: 'vu', ...tresen(-39), y: 1.17, params: { size: 0.8 } },
    // Lächelfoto
    { id: 'empfang_foto', type: 'st_platz', x: 7.2, z: 1.1, rot: -90, params: { visual: 'kamera', prompt: tr('Vor die Kamera stellen'), dist: 1.6 } },
    { id: 'empfang_fotomarke', type: 'fotomarke', x: 5.6, z: 1.1, rot: 90 },
    { id: 'empfang_uhr', type: 'uhr', ...wall(empfangSize, 'n', 1.4, 2.1) },
    { id: 'empfang_spruch', type: 'schild', ...wall(empfangSize, 'n', 6.9, 1.9), params: { text: tr('Bitte lächeln.'), w: 1.1, aspect: 4 } },
    aufnahme('empfang_aufnahme', empfangSize, 'n', 4.3, 2.58),
    speaker('empfang_lautsprecher', empfangSize, 'n', 2.6),
    { id: 'empfang_palme', type: 'pflanze', x: 7.15, z: 5.15, params: { kind: 'palme', size: 1.2, pot: 'orange' } },
    { id: 'empfang_pflanze', type: 'pflanze', x: 0.5, z: 5.5, params: { size: 1.1, pot: 'sun' } },
    { id: 'empfang_matte', type: 'teppich', x: 4, z: 5.3, params: { w: 1.6, d: 0.9, color: 'wood', inner: 'wood' } },
    { id: 'empfang_bild', type: 'bild', ...wall(empfangSize, 's', 2.9, 1.6), params: { w: 0.5, h: 0.4, motif: 'sonne' } },
    { id: 'empfang_garderobe', type: 'garderobe', x: 5.3, z: 5.55 },
    lightSwitch('empfang_schalter', empfangSize, 's', 5.0),
    { id: 'empfang_abschied', type: 'leuchtkasten', ...wall(empfangSize, 's', 4.0, 2.42, 0), params: { text: tr('Auf Wiederhören!') } },
    raumschild('empfang_schild_warten', empfangSize, 'e', 1.3, tr('Wartezimmer')),
    raumschild('empfang_schild_foyer', empfangSize, 'w', 1.45, tr('Sendesaal')),
  ],
  variants: {
    // Der Empfang ab dem Telefonanruf: draußen Nacht, niemand am Tresen, aber jemand war da.
    nachhall: {
      lightsOn: false, lamps: empfangLicht(true),
      changeProps: {
        empfang_theke: { params: { text: tr('STUDIO MORGEN') } },
        empfang_abschied: { params: { text: tr('WIEDERHÖREN') } },
        empfang_spruch: { params: { text: tr('BITTE LÄCHELN.'), w: 2.0 } },
        empfang_uhr: { params: { running: false, time: 3 * 60 + 7 } },
      },
      addProps: [rohling('empfang_r_theke', 0.62, 3.3, 90)],
    },
    // Der falsche Morgen: alles hell und freundlich, nur die Sonne hängt verkehrt herum.
    falsch: { changeProps: { empfang_sonne: { params: { mund: true, fest: true } } } },
    // Finale an der Tür: Das Haus hat sich versammelt.
    finale: {
      lightsOn: false, lamps: empfangLicht(true),
      changeProps: { empfang_theke: { params: { text: tr('MORGEN') } }, empfang_abschied: { params: { text: tr('HÖREN') } }, empfang_sonne: { params: { mund: true } }, empfang_spruch: { params: { text: tr('Wer von euch ist 0417?'), w: 2.4 } }, empfang_uhr: { params: { running: false, time: 3 * 60 + 7 } } },
      addProps: [
        rohling('empfang_r_theke', 0.62, 3.3, 90), rohling('empfang_r_1', 6.9, 4.6, 215), rohling('empfang_r_2', 7.3, 2.8, 250),
        rohling('empfang_r_3', 6.5, 0.85, 300), rohling('empfang_r_4', 2.5, 5.2, 140, { scale: 0.92 }), rohling('empfang_r_5', 0.9, 0.7, 60),
      ],
    },
  },
};

// ---------------------------------------------------------------- R03 Wartezimmer

const warteSize = { w: 5, d: 6 };
const portraits = (face: string): PropDef[] => Array.from({ length: 10 }, (_, i) => ({
  id: `portrait_${String(408 + i).padStart(4, '0')}`, type: 'portrait',
  ...wall(warteSize, 'n', 0.6 + (i % 5) * 0.95, i < 5 ? 2.05 : 1.4),
  params: { nr: 408 + i, face: i === 9 ? 'ohne' : face },
}));
/** Mitte des Raums: Säule, Sofa, Teppichringe und Lichtkranz stehen konzentrisch, in der Achse des Durchgangs vom Empfang. */
const MITTE = { x: 2.75, z: 3.05 };
const warteLicht = (wasser: number): LampDef[] => [
  { x: MITTE.x, z: 1.15, fixture: 'none', intensity: 0.5 }, { x: MITTE.x, z: 4.95, fixture: 'none', intensity: 0.5 },
  { ...MITTE, y: 1.7, kind: 'point', color: 'sky', range: 5, intensity: wasser, always: true, fixture: 'none' },
];
const wartezimmer: RoomDef = {
  id: 'wartezimmer', name: 'Wartezimmer', x: 8.2, z: 0, ...warteSize, surface: 'teppich',
  // Blauer Teppich, orangefarbene Insel: Der Raum liegt „unter Wasser“, in der Mitte steht die Aquariumsäule (props/aquarium.ts)
  floor: { color: 'petrol', pattern: 'carpet', patternColor: 'black', grime: 1 }, wall: WAENDE.wartezimmer, walls: { n: { material: 'wallAccent' } },
  windows: [{ side: 'e', at: 1.7, width: 1.6 }, { side: 'e', at: 4.0, width: 1.6 }],
  // Das Licht des Kranzes kommt aus zwei Lampen neben der Säule, das Wasser leuchtet selbst und geht nie aus
  lamps: warteLicht(0.45),
  props: [
    ...portraits('lacht'),
    { id: 'warte_titel', type: 'schild', ...wall(warteSize, 'n', 2.5, 2.6), params: { text: tr('Unsere Stimmen'), w: 1.3, aspect: 5.5 } },
    { id: 'warte_bilderleuchte', type: 'bilderleuchte', ...wall(warteSize, 'n', 2.5, 2.41, 0), params: { w: 4.6 } },
    { id: 'warte_teppich', type: 'wandsonne', ...MITTE, params: { r: 2.05, ganz: true, liegend: true, farben: ['sun', 'orange', 'brown', 'orange', 'cream'] } },
    { id: 'aquarium', type: 'aquarium', ...MITTE },
    { id: 'warte_sofa', type: 'rundsofa', ...MITTE },
    { id: 'warte_kranz', type: 'lichtkranz', ...MITTE, y: 2.8 },
    // Die Wasserlinie läuft über West-, Süd- und Ostwand
    { id: 'warte_welle_w', type: 'wellenband', x: 0, z: 6, y: 2.4, rot: 90, params: { w: 6 } },
    { id: 'warte_welle_s', type: 'wellenband', x: 5, z: 6, y: 2.4, rot: 180, params: { w: 5 } },
    { id: 'warte_welle_e', type: 'wellenband', x: 5, z: 0, y: 2.4, rot: -90, params: { w: 6 } },
    { id: 'warte_sessel', type: 'sessel', x: 2.95, z: 5.45, rot: 180, params: { color: 'petrol' } },
    { id: 'warte_tisch', type: 'couchtisch', x: 2.05, z: 5.45, params: { r: 0.34 } },
    { id: 'warte_radiotisch', type: 'tisch', x: 0.42, z: 0.45, params: { w: 0.6, d: 0.5, h: 0.6 } },
    { id: 'radio', type: 'radio', x: 0.42, z: 0.45, y: 0.6, rot: 40 },
    { id: 'warte_palme', type: 'pflanze', x: 4.25, z: 5.25, params: { kind: 'palme', size: 1.2, pot: 'orange' } },
    { id: 'warte_pflanze', type: 'pflanze', x: 0.5, z: 5.5, params: { size: 1.0, pot: 'sun' } },
    { id: 'warte_lampe', type: 'stehlampe', x: 1.25, z: 5.65, params: { color: 'orange' } },
    // Liegt auf dem Sofa, zum Eingang hin
    { id: 'warte_heft', type: 'gegenstand', x: MITTE.x - 0.88, z: MITTE.z - 0.32, y: 0.465, rot: -70, params: { form: 'zeitschrift', bild: 'titel', titel: tr('Hör zu, bleib da'), name: tr('Broschüre'), tags: ['broschuere'] } },
    vu('warte_vu', warteSize, 'w', 4.9),
    speaker('warte_lautsprecher', warteSize, 's', 4.5, 2.05),
  ],
  variants: {
    // Die Porträts haben keine Gesichter mehr. Das Schlafbild hängt der Horror-Thread über api.setTexture in portrait_0417.
    nachhall: {
      lightsOn: false, lamps: warteLicht(0.14),
      changeProps: { aquarium: { params: { starr: true } }, ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`portrait_${String(408 + i).padStart(4, '0')}`, { params: { face: 'leer' } }])) },
      removeProps: ['warte_heft'],
      // Sitzt hinter der Säule: Vom Empfang aus sieht man nur eine Schulter
      addProps: [rohling('warte_r_sofa', MITTE.x + 0.55, MITTE.z + 0.68, 39, { pose: 'sitzen', solid: false })],
    },
  },
};

// ---------------------------------------------------------------- R04 Sonnengang

const gangSize = { w: 3, d: 18 };
const sonnengang: RoomDef = {
  id: 'sonnengang', name: 'Sonnengang', x: 2.8, z: -18.2, ...gangSize, surface: 'linoleum',
  floor: 'lino', wall: 'wall',
  lamps: [1.5, 4.5, 7.5, 10.5, 13.5, 16.5].map((z) => ({ x: 1.5, z, fixture: 'oval' as const })),
  triggers: [
    { id: 'gang_anfang', x: 0, z: 14.5, w: 3, d: 3.5 }, { id: 'gang_mitte', x: 0, z: 7.5, w: 3, d: 3 },
    { id: 'gang_ende', x: 0, z: 0, w: 3, d: 3 },
  ],
  props: [
    aufnahme('gang_aufnahme_1', gangSize, 'w', 16.2), aufnahme('gang_aufnahme_2', gangSize, 'e', 12.2),
    aufnahme('gang_aufnahme_3', gangSize, 'w', 7.52), aufnahme('gang_aufnahme_4', gangSize, 'e', 3.4),
    vu('gang_vu_1', gangSize, 'e', 17.1), vu('gang_vu_2', gangSize, 'w', 12.4), vu('gang_vu_3', gangSize, 'e', 5.0),
    speaker('gang_lautsprecher_1', gangSize, 'e', 14.6), speaker('gang_lautsprecher_2', gangSize, 'w', 5.0),
    { id: 'gang_bild1', type: 'bild', ...wall(gangSize, 'w', 14.6, 1.6), params: { motif: 'sonne' } },
    { id: 'gang_bild2', type: 'bild', ...wall(gangSize, 'e', 9.0, 1.6), params: { motif: 'abstrakt' } },
    { id: 'gang_bild3', type: 'bild', ...wall(gangSize, 'w', 10.4, 1.6), params: { motif: 'sonne', w: 0.5, h: 0.4 } },
    // Das Auge über dem Gangende. Offen heißt: Es schaut. Steuerung über api.setOpen.
    { id: 'gang_auge', type: 'auge', ...wall(gangSize, 'n', 1.5, 2.3), params: { open: false, hidden: true } },
    { id: 'gang_pflanze', type: 'pflanze', x: 0.45, z: 17.4, params: { size: 0.9, pot: 'sun' } },
    { id: 'gang_pflanze2', type: 'pflanze', x: 2.45, z: 0.6, params: { size: 0.9, kind: 'palme', pot: 'orange' } },
    // Wegweiser zwischen Teeküche und Lichtstudio (stand vorher halb in der Teeküchentür)
    { id: 'gang_wegweiser', type: 'schild', ...wall(gangSize, 'e', 13.4, 1.55), params: { text: tr('← Lichtstudio · Abgleich\nTeeküche · Empfang →\nGegenüber: Regie · Kabine 1'), w: 1.15, aspect: 1.9 } },
    raumschild('gang_schild_empfang', gangSize, 'e', 17.45, tr('Empfang')),
    raumschild('gang_schild_regie', gangSize, 'w', 15.6, tr('Regie')),
    raumschild('gang_schild_tee', gangSize, 'e', 16.0, tr('Teeküche')),
    raumschild('gang_schild_kabine1', gangSize, 'w', 11.2, tr('Stimmkabine 1')),
    raumschild('gang_schild_licht', gangSize, 'e', 10.7, tr('Lichtstudio')),
    raumschild('gang_schild_schnitt', gangSize, 'w', 6.7, tr('Schnitt')),
    raumschild('gang_schild_lager', gangSize, 'e', 6.2, tr('Lager')),
    raumschild('gang_schild_archiv', gangSize, 'w', 2.2, tr('Zum Archiv')),
    raumschild('gang_schild_abgleich', gangSize, 'e', 0.75, tr('Abgleich')),
    lightSwitch('gang_schalter', gangSize, 'w', 17.3),
  ],
  variants: {
    // „Sieh nicht hin“: Geländer teilt den Gang, rechts Teppich, links Fliesen.
    geteilt: {
      lightsOn: false,
      removeProps: ['gang_pflanze', 'gang_pflanze2'],
      addProps: [
        { id: 'gang_gelaender', type: 'gelaender', x: 1.5, z: 8.5, params: { len: 13 } },
        { id: 'gang_laeufer', type: 'teppich', x: 2.25, z: 8.5, params: { w: 1.3, d: 13, color: 'orange', inner: 'orange' } },
      ],
      changeProps: { gang_bild1: { params: { motif: 'portrait' } }, gang_bild2: { params: { motif: 'portrait' } }, gang_bild3: { params: { motif: 'portrait' } }, gang_wegweiser: { params: { text: tr('Sieh nicht hin.') } } },
    },
    nachhall: {
      lightsOn: false,
      changeProps: { gang_bild1: { params: { motif: 'portrait' } }, gang_bild2: { params: { motif: 'portrait' } }, gang_bild3: { params: { motif: 'portrait' } }, gang_wegweiser: { params: { text: tr('Bitte lächeln.\nBitte lächeln.') } } },
    },
    // Akt 4, Rückweg: Sie stehen Schulter an Schulter im Gang. Der Weg führt durchs Lager und das Lichtstudio.
    rueckweg: {
      lightsOn: false,
      changeProps: { gang_bild1: { params: { motif: 'portrait' } }, gang_bild2: { params: { motif: 'portrait' } }, gang_bild3: { params: { motif: 'portrait' } }, gang_wegweiser: { params: { text: tr('Bleib doch.') } } },
      addProps: [
        rohling('gang_r_1', 0.42, 8.55, 180), rohling('gang_r_2', 1.12, 8.75, 168, { scale: 0.95 }),
        rohling('gang_r_3', 1.86, 8.5, 192), rohling('gang_r_4', 2.58, 8.7, 176, { scale: 1.03 }),
      ],
    },
    // Akt 4, Flucht: Dieselbe Reihe steht jetzt vor dem Empfang. Frei ist nur die Tür zum Schneideraum.
    flucht: {
      lightsOn: false,
      changeProps: { gang_wegweiser: { params: { text: tr('Bleib doch.') } } },
      addProps: [
        rohling('gang_r_1', 0.42, 13.05, 180), rohling('gang_r_2', 1.12, 13.25, 168, { scale: 0.95 }),
        rohling('gang_r_3', 1.86, 13, 192), rohling('gang_r_4', 2.58, 13.2, 176, { scale: 1.03 }),
      ],
    },
  },
};

// ---------------------------------------------------------------- R06 Regie

const regieSize = { w: 5, d: 4.5 };
const regie: RoomDef = {
  id: 'regie', name: tr('Regie'), x: -2.4, z: -4.7, ...regieSize, surface: 'teppich',
  floor: { color: 'tinte', pattern: 'carpet', patternScale: 0.03, patternStrength: 0.14 }, wall: WAENDE.regie,
  // Lampe 1: Zeiger und Lämpchen des Pults leuchten weiter, wenn das Raumlicht aus ist
  lamps: [{ x: 2.5, z: 2.6 }, { x: 2.6, z: 1.15, y: 1.25, kind: 'point', color: 'cream', range: 3.2, intensity: 0.14, always: true, fixture: 'none' }],
  props: [
    { id: 'regie_pult', type: 'mischpult', x: 2.6, z: 0.85, params: { w: 1.7 } },
    // Nachträglich aufs Pult geschraubt. Der Schieber steht dort, wo die Stimme des Spielers gerade steht (story/extras/regler.ts).
    { id: 'regie_stimmregler', type: 'stimmregler', x: 2.6, z: 0.8, y: 0.84 },
    { id: 'regie_teppich', type: 'teppich', x: 2.6, z: 2.15, params: { w: 2.2, d: 1.5, color: 'brown', inner: 'orange' } },
    { id: 'regie_stuhl', type: 'stuhl', x: 2.6, z: 1.75, rot: 180, params: { color: 'orange' } },
    // Die große Maschine: Hier läuft ab Akt 2 die Spule 0417.
    { id: 'regie_band_0417', type: 'tonband', x: 0.4, z: 1.3, rot: 90, params: { prompt: tr('Band ansehen') } },
    { id: 'regie_band_b', type: 'tonband', x: 0.4, z: 2.5, rot: 90 },
    { id: 'regie_regal', type: 'regal', x: 1.5, z: 4.3, rot: 180, params: { w: 1.6, fill: 'baender' } },
    { id: 'regie_schrank_1', type: 'geraeteschrank', x: 2.92, z: 4.27, rot: 180 }, { id: 'regie_schrank_2', type: 'geraeteschrank', x: 3.54, z: 4.27, rot: 180 },
    { id: 'regie_pegel', type: 'st_regler', ...wall(regieSize, 'w', 3.7, 1.35), params: { prompt: tr('Pegel einstellen') } },
    // Die Lampe hängt über dem Schloss: Wer davor steht und spricht, muss sie sehen (Tim, 24.12.)
    { id: 'regie_stimmschloss', type: 'st_platz', ...wall(regieSize, 'e', 3.2, 1.35), params: { visual: 'schloss', prompt: tr('Stimmschloss'), dist: 0.7, lookLimit: 60 } },
    aufnahme('regie_aufnahme', regieSize, 'e', 3.27, 1.76), vu('regie_vu', regieSize, 'e', 0.8), speaker('regie_lautsprecher', regieSize, 'w', 0.5),
    { id: 'regie_monitor', type: 'monitor', x: 4.5, z: 4.0, rot: 215, params: { stand: 0.9, text: tr('PEGEL OK') } },
    lightSwitch('regie_schalter', regieSize, 'e', 1.45),
  ],
};

// ---------------------------------------------------------------- R05 / R12 Stimmkabinen

const kabineSize = { w: 4, d: 4 };
const stimmkabine1: RoomDef = {
  wainscot: false,
  id: 'stimmkabine_1', name: 'Stimmkabine 1', x: -1.4, z: -8.9, ...kabineSize, h: 2.6, surface: 'teppich', tags: ['sicher'],
  // Nussbaum und dunkler Schaum: Hell ist nur der Platz am Mikrofon
  floor: { color: 'brown', pattern: 'carpet', patternScale: 0.03, patternStrength: 0.14 }, wall: { color: 'wood', pattern: 'panel', patternColor: 'black', roughness: 0.6 },
  lamps: [{ x: 1.7, z: 2.1, angle: 0.85, intensity: 0.8 }, { x: 2.4, z: 2, intensity: 0.32, fixture: 'none' }],
  props: [
    // Spieler steht nördlich vom Mikro und schaut nach Süden durch das Fenster in die Regie.
    { id: 'kabine1_mikro', type: 'st_platz', x: 1.6, z: 2.6, rot: 180, params: { visual: 'mikro', prompt: tr('Ans Mikrofon treten'), dist: 0.8 } },
    { id: 'kabine1_teppich', type: 'wandsonne', x: 1.6, z: 1.95, params: { r: 1.05, ganz: true, liegend: true, farben: ['tinte', 'orange', 'sun', 'orange'] } },
    { id: 'kabine1_pult', type: 'textpult', x: 2.35, z: 2.75, rot: 165 },
    { id: 'kabine1_kopfhoerer', type: 'kopfhoerer', ...wall(kabineSize, 'e', 2.9, 1.5) },
    { id: 'kabine1_akustik_n', type: 'akustik', ...wall(kabineSize, 'n', 2, 1.4), params: { w: 3.3, h: 1.8, color2: 'brown' } },
    { id: 'kabine1_akustik_w', type: 'akustik', ...wall(kabineSize, 'w', 2, 1.4), params: { w: 3.3, h: 1.8, color2: 'brown' } },
    aufnahme('kabine1_aufnahme', kabineSize, 's', 1.7, 2.35), vu('kabine1_vu', kabineSize, 's', 0.45, 1.5), speaker('kabine1_lautsprecher', kabineSize, 'e', 0.5, 2.05),
    { id: 'kabine1_hocker', type: 'hocker', x: 0.6, z: 0.7, params: { color: 'sun' } },
    { id: 'kabine1_band', type: 'tonband', x: 3.55, z: 0.4, params: { prompt: null } },
    { id: 'diktat_2', type: 'gegenstand', x: 0.6, z: 0.7, y: 0.59, params: { form: 'band', nr: 'Nr. 2', name: tr('Diktatband 2'), tags: ['band', 'diktat', 'diktat_2'] } },
    lightSwitch('kabine1_schalter', kabineSize, 'e', 1.2),
  ],
};

const booth2Size = { w: 2.5, d: 2.5 };
const stimmkabine2: RoomDef = {
  wainscot: false,
  id: 'stimmkabine_2', name: 'Stimmkabine 2', x: 9.5, z: -23.1, ...booth2Size, h: 2.4, surface: 'teppich', tags: ['sicher'],
  // Rot und eng wie ein Rachen, Licht kommt nur von der Stehlampe
  floor: { color: 'tinte', pattern: 'carpet' }, wall: { color: 'brown', grime: 1.4 },
  lamps: [{ x: 1.85, z: 0.62, y: 1.45, range: 4, kind: 'point', color: 'sun', intensity: 0.5, fixture: 'none' }],
  props: [
    { id: 'kabine2_akustik_n', type: 'akustik', ...wall(booth2Size, 'n', 1.25, 1.3), params: { w: 2.3, h: 2.0, color: 'coral', color2: 'brown' } },
    { id: 'kabine2_akustik_w', type: 'akustik', ...wall(booth2Size, 'w', 1.25, 1.3), params: { w: 2.3, h: 2.0, color: 'coral', color2: 'brown' } },
    { id: 'kabine2_akustik_e', type: 'akustik', ...wall(booth2Size, 'e', 1.25, 1.3), params: { w: 2.3, h: 2.0, color: 'coral', color2: 'brown' } },
    { id: 'kabine2_hocker', type: 'hocker', x: 0.7, z: 0.7, params: { color: 'sun' } },
    { id: 'kabine2_lampe', type: 'stehlampe', x: 2.1, z: 0.4 },
    { id: 'kabine2_mikro', type: 'mikro', x: 1.9, z: 1.7, rot: -120 },
    { id: 'kabine2_band', type: 'tonband', x: 2.1, z: 2.15, rot: 180, params: { prompt: null } },
    vu('kabine2_vu', booth2Size, 's', 0.45, 1.5),
  ],
};

// ---------------------------------------------------------------- R08 Teeküche und Innenhof

const teeSize = { w: 4.5, d: 4 };
const teekueche: RoomDef = {
  wainscot: false,
  id: 'teekueche', name: tr('Teeküche'), x: 6.0, z: -4.2, ...teeSize, surface: 'fliese',
  floor: 'tiles', wall: WAENDE.teekueche,
  // Die Pendelleuchte über dem Tisch macht das Licht, die Decke hilft nur
  lamps: [{ x: 2.6, z: 2.7, y: 1.66, angle: 1.2, intensity: 0.2, fixture: 'none' }, { x: 1.9, z: 1.7, intensity: 0.36 }],
  props: [
    { id: 'tee_zeile', type: 'kuechenzeile', x: 1.7, z: 0.33, params: { w: 2.4, color: 'petrol' } },
    { id: 'tee_kessel', type: 'st_halten', x: 2.5, z: 0.38, y: 0.9, params: { visual: 'kocher', seconds: 4, prompt: tr('Wasser kochen') } },
    { id: 'tee_ablage', type: 'st_ablage', x: 2.05, z: 0.42, y: 0.9, params: { accepts: ['tasse'], label: 'abstellen' } },
    { id: 'tee_tisch', type: 'tisch', x: 2.6, z: 2.7, params: { w: 1.2, d: 0.8 } },
    { id: 'tee_stuhl_a', type: 'stuhl', x: 2.6, z: 3.4, rot: 180, params: { color: 'orange' } },
    { id: 'tee_stuhl_b', type: 'stuhl', x: 2.6, z: 2.0, params: { color: 'petrol' } },
    { id: 'tee_tasse', type: 'gegenstand', x: 2.35, z: 2.75, y: 0.74, params: { form: 'tasse', name: tr('Tasse'), tags: ['tasse'] } },
    // Noch warm, mit Lippenabdruck: Nummer 0416 war gestern hier.
    { id: 'tee_tasse_0416', type: 'gegenstand', x: 2.95, z: 2.55, y: 0.74, rot: 70, params: { form: 'tasse', name: tr('Tasse (noch warm)'), color: 'orange', tags: ['tasse_0416'] } },
    { id: 'tee_platz', type: 'st_ablage', x: 2.7, z: 2.95, y: 0.74, params: { accepts: ['tasse'], label: 'hinstellen', completeOnPlace: false } },
    { id: 'tee_kanne', type: 'gegenstand', x: 0.45, z: 3.5, params: { form: 'giesskanne', tags: ['giesskanne'] } },
    { id: 'tee_pflanze', type: 'st_halten', x: 0.45, z: 2.6, params: { visual: 'topf', seconds: 3, needs: 'giesskanne', prompt: tr('Gießen') } },
    { id: 'tee_kalender', type: 'kalender', ...wall(teeSize, 's', 1.0, 1.6), params: { text: tr('November\n1987') } },
    { id: 'tee_zettel', type: 'schild', x: 4.47, z: 0.6, y: 1.25, rot: -90, params: { text: tr('Liebe Gäste!\nDer Innenhof ist wegen\nAufnahmen geschlossen.'), w: 0.42, aspect: 1.5, art: 'zettel' } },
    { id: 'tee_uhr', type: 'uhr', ...wall(teeSize, 'n', 3.9, 2.0) },
    { id: 'tee_schrank', type: 'regal', x: 4.0, z: 0.22, params: { w: 0.8, h: 1.2, fill: 'leer' } },
    { id: 'diktat_1', type: 'gegenstand', x: 4.0, z: 0.25, y: 0.46, params: { form: 'band', nr: 'Nr. 1', name: tr('Diktatband 1'), tags: ['band', 'diktat', 'diktat_1'] } },
    vu('tee_vu', teeSize, 's', 3.6), speaker('tee_lautsprecher', teeSize, 's', 2.3),
    lightSwitch('tee_schalter', teeSize, 'w', 1.3),
  ],
  variants: {
    nachhall: {
      lightsOn: false,
      changeProps: { tee_uhr: { params: { running: false, time: 3 * 60 + 7 } }, tee_stuhl_b: { x: 2.6, z: 1.75 } },
      addProps: [rohling('tee_r_tisch', 2.6, 1.95, 0, { wer: 'margit', pose: 'sitzen', solid: false })],
    },
  },
};

const innenhof: RoomDef = {
  id: 'innenhof', name: 'Innenhof', x: 10.7, z: -4.2, w: 2.3, d: 4, open: true, h: 3.4, surface: 'kies', wainscot: false,
  floor: { color: 'gras', pattern: 'rasen', grime: 1.3 }, wall: { color: 'cream', grime: 1.2 },
  props: [
    { id: 'hof_baum', type: 'baum', x: 1.3, z: 1.35 },
    { id: 'hof_bank', type: 'tisch', x: 1.3, z: 0.35, params: { w: 1.4, d: 0.4, h: 0.45 } },
    { id: 'hof_busch', type: 'pflanze', x: 1.85, z: 3.6, params: { size: 0.9, pot: 'wood' } },
  ],
  variants: {
    // Der Hof hat keine Tür. Trotzdem sitzt jemand auf der Bank.
    nachhall: { addProps: [rohling('hof_r_bank', 1.0, 0.4, 320, { pose: 'sitzen', solid: false })] },
  },
};

// ---------------------------------------------------------------- R07 Lichtstudio

const studioSize = { w: 7, d: 6.2 };
const lichtstudio: RoomDef = {
  wainscot: false,
  id: 'lichtstudio', name: 'Lichtstudio', x: 6.0, z: -10.6, ...studioSize, h: 3.2, surface: 'holz',
  // Dunkle Wände: Leuchten soll nur die Hohlkehle (props/lichtstudio.ts)
  floor: 'floor', wall: { color: 'tinte', grime: 1.2 },
  lamps: [{ x: 2, z: 3.1 }, { x: 5, z: 3.1, color: 'white' }],
  props: [
    { id: 'studio_wand', type: 'leuchtwand', x: 6.96, z: 3.1, rot: -90 },
    // Spieler sitzt auf dem Hocker vor dem Hintergrund und schaut in die Kamera.
    { id: 'studio_kamera', type: 'st_platz', x: 3.3, z: 3.1, rot: 90, params: { visual: 'atelier', prompt: tr('Auf den Hocker setzen'), dist: 2.2, seated: true, lookLimit: 80 } },
    // Nach dem Schlafbild steht er einen halben Meter näher: world.changeProp('studio_hocker', { x: 5.25 }, 'eyesClosed')
    { id: 'studio_hocker', type: 'hocker', x: 5.75, z: 3.1, params: { h: 0.5, color: 'sun' } },
    // Beide Schirme stehen dicht an der Wand: In einer Lücke dahinter klemmte man fest
    { id: 'studio_blitz_l', type: 'blitzfluegel', x: 3.6, z: 0.65, rot: 50 },
    { id: 'studio_blitz_r', type: 'blitzfluegel', x: 3.6, z: 5.55, rot: 130 },
    { id: 'studio_monitor', type: 'monitor', x: 2.35, z: 0.85, rot: 48, params: { stand: 0.95, text: tr('Bitte lächeln') } },
    { id: 'studio_puppe', type: 'rohling', x: 0.82, z: 5.47, rot: 140 },
    { id: 'studio_puppe_schild', type: 'schild', ...wall(studioSize, 's', 1.9, 1.5), params: { text: tr('Musterfigur\nBitte nicht berühren'), w: 0.6, aspect: 2.4 } },
    { id: 'studio_regal', type: 'regal', x: 1.0, z: 0.2, params: { w: 1.4, fill: 'akten' } },
    { id: 'studio_spruch', type: 'leuchtschrift_studio', ...wall(studioSize, 'n', 4.6, 2.35, 0), params: { text: tr('Bitte lächeln.'), w: 1.5 } },
    { id: 'studio_farbrollen', type: 'farbrollen', ...wall(studioSize, 's', 4.5, 0, 0) },
    { id: 'studio_messlinie', type: 'messlinie', x: 3.62, z: 3.1, rot: 90, params: { len: 2 } },
    { id: 'studio_kiste', type: 'kiste', x: 2.7, z: 5.75, rot: 15 },
    // Bandmaschinen: am Aufnahmetag nur Einrichtung, auf dem Rückweg in Akt 4 laufen darauf die letzten Kopien (act4.erase)
    { id: 'studio_band_1', type: 'tonband', x: 5.2, z: 0.4, params: { prompt: null } },
    // Nummer 2 steht dicht an der Leuchtwand: In einer Lücke dazwischen klemmte man fest
    { id: 'studio_band_2', type: 'tonband', x: 6.4, z: 5.75, rot: 180, params: { prompt: null } },
    { id: 'studio_band_3', type: 'tonband', x: 0.45, z: 4.4, rot: 90, params: { prompt: null } },
    aufnahme('studio_aufnahme', studioSize, 'w', 3.1, 2.55), vu('studio_vu', studioSize, 'w', 4.3), speaker('studio_lautsprecher', studioSize, 's', 2.75, 2.6),
    lightSwitch('studio_schalter', studioSize, 'w', 2.25),
  ],
  variants: {
    // Die Musterfigur sitzt jetzt auf dem Hocker.
    nachhall: {
      lightsOn: false,
      removeProps: ['studio_puppe'],
      // Der Schatten vom Nachmittag steht noch auf der Wand, und auf der Mattscheibe sitzt jemand
      changeProps: { studio_wand: { params: { geist: true } }, studio_kamera: { params: { besetzt: true } }, studio_monitor: { params: { text: tr('Bitte lächeln.\nBitte lächeln.\nBitte lächeln.') } }, studio_puppe_schild: { params: { text: tr('Musterfigur\n ') } } },
      addProps: [rohling('studio_puppe_hocker', 5.75, 3.1, -90, { pose: 'sitzen', solid: false })],
    },
  },
};

// ---------------------------------------------------------------- R10 Hinterhaus

const hinterSize = { w: 10, d: 2 };
const hinterhaus: RoomDef = {
  wainscot: false,
  id: 'hinterhaus', name: tr('Hinterhaus'), x: 6.0, z: -20.4, ...hinterSize, h: 2.5, surface: 'beton', tags: ['finster'], lightsOn: false,
  floor: { color: 'fog', pattern: 'estrich', roughness: 0.6, grime: 1.6 }, wall: { color: 'cream', grime: 1.6 },
  lamps: [{ x: 1.5, z: 1, range: 5 }, { x: 5, z: 1, range: 5 }, { x: 8.5, z: 1, range: 5 }],
  triggers: [{ id: 'hinterhaus_anfang', x: 0, z: 0, w: 2.5, d: 2 }, { id: 'hinterhaus_mitte', x: 3.8, z: 0, w: 2.5, d: 2 }, { id: 'hinterhaus_ende', x: 7.5, z: 0, w: 2.5, d: 2 }],
  props: [
    { id: 'hinterhaus_monitor_1', type: 'monitor', ...wall(hinterSize, 'n', 1.6, 1.75, 0.22), params: { size: 0.8, text: tr('ANDENKEN 0417\n12 %'), on: false } },
    { id: 'hinterhaus_monitor_2', type: 'monitor', ...wall(hinterSize, 'n', 6.0, 1.75, 0.22), params: { size: 0.8, text: tr('ANDENKEN 0417\n12 %'), on: false } },
    { id: 'hinterhaus_monitor_3', type: 'monitor', ...wall(hinterSize, 's', 9.0, 1.75, 0.22), params: { size: 0.8, text: tr('ANDENKEN 0417\n12 %'), on: false } },
    { id: 'hinterhaus_schuhe', type: 'schuhe', x: 2.4, z: 1.72, params: { pairs: 14, cols: 14 } },
    { id: 'hinterhaus_schuhe2', type: 'schuhe', x: 6.9, z: 0.28, params: { pairs: 7, cols: 7 } },
    // Falsche Juna: Stimmschloss an der Südwand, die echte Juna öffnet gegenüber die Kabine 2.
    { id: 'hinterhaus_stimmschloss', type: 'st_platz', ...wall(hinterSize, 's', 4.75, 1.35), params: { visual: 'schloss', prompt: tr('Stimmschloss'), dist: 0.7, lookLimit: 60 } },
    aufnahme('hinterhaus_aufnahme', hinterSize, 'n', 3.2, 2.2), vu('hinterhaus_vu', hinterSize, 's', 3.9), speaker('hinterhaus_lautsprecher', hinterSize, 's', 1.2, 2.0),
    { id: 'hinterhaus_kiste', type: 'kiste', x: 9.5, z: 0.4 },
    lightSwitch('hinterhaus_schalter', hinterSize, 's', 0.5),
    raumschild('hinterhaus_schild_kabine2', hinterSize, 'n', 4.75, tr('Stimmkabine 2'), 2.28),
    raumschild('hinterhaus_schild_lager', hinterSize, 's', 8.2, tr('Lager'), 2.28),
  ],
};

// ---------------------------------------------------------------- R11 Rohlingslager (Blinzel-Raum)

const lagerSize = { w: 9, d: 7.4 };
const lagerRohlinge: PropDef[] = [];
for (let row = 0; row < 5; row++) for (let i = 0; i < 6; i++) {
  // Reihen mit Gassen. Eingang oben rechts (Nordosten), Ausgang unten links (Südwesten).
  const x = 1.3 + i * 1.3 + (row % 2) * 0.35, z = 1.2 + row * 1.25;
  if (x > 7.35) continue; // Gasse von der Eingangstür bis zur offenen Form 0417: Der erste Blick muss auf sie fallen
  if (x < 1.5 && row >= 3) continue; // Platz vor der Ausgangstür
  if (row === 4 && x > 5.5 && x < 7.2) continue; // Platz vor der Tür zum Lichtstudio (Rückweg Akt 4)
  lagerRohlinge.push(rohling(`lager_r_${row}${i}`, x, z, [180, 165, 200, 0, 15, 190][(row * 3 + i) % 6], { scale: 0.92 + ((row * 7 + i * 3) % 5) * 0.035 }));
}
// Drei stehen noch in ihren Formen und treten heraus, sobald der Spieler blinzelt. Nr. 0416 (Margit) steht gleich an der Ausgangstür.
lagerRohlinge.push(
  rohling('lager_r_margit', 0.98, 6.98, 180, { scale: 0.95, wer: 'margit' }), rohling('lager_r_form1', 8.6, 2.5, -90, { scale: 0.95 }), rohling('lager_r_form2', 8.6, 4.5, -90, { scale: 0.96 }),
);
/** Gussform an der Wand, siehe props/lager.ts. */
const form = (id: string, side: 's' | 'e', at: number, nr: string, params: Record<string, unknown> = {}): PropDef => ({ id, type: 'koerperform', ...wall(lagerSize, side, at, 0, 0), params: { nr, ...params } });
const rohlingslager: RoomDef = {
  wainscot: false,
  id: 'rohlingslager', name: 'Rohlingslager', x: 6.0, z: -18.2, ...lagerSize, h: 3, surface: 'beton', tags: ['finster'], lightsOn: false,
  floor: { color: 'fog', pattern: 'estrich', roughness: 0.6, grime: 1.6 }, wall: { color: 'cream', grime: 1.6 },
  lamps: [{ x: 2.2, z: 1.8, range: 5.5 }, { x: 6.8, z: 1.8, range: 5.5 }, { x: 2.2, z: 5.6, range: 5.5 }, { x: 6.8, z: 5.6, range: 5.5 },
    // Schein aus der offenen Form 0417, Stärke aus props/lager.ts (getLight)
    { x: 7.9, z: 7.0, y: 1.2, kind: 'point', color: 'orange', range: 6, intensity: 0.6, fixture: 'none', always: true }],
  triggers: [{ id: 'lager_betreten', once: true }, { id: 'lager_mitte', x: 3, z: 2.5, w: 3, d: 2.4 }, { id: 'lager_ausgang', x: 0, z: 5.2, w: 1.6, d: 2.2 }],
  props: [
    ...lagerRohlinge,
    { id: 'sicherungen', type: 'st_schalter', ...wall(lagerSize, 's', 4.5, 1.4), params: { n: 4, initial: [true, true, true, true], labels: [tr('Gang'), tr('Studio'), tr('Kabine'), tr('Archiv')] } },
    form('lager_form_0417', 's', 7.9, '0417', { frei: true }),
    form('lager_form_0416', 's', 0.98, '0416'), form('lager_form_0415', 's', 2.02, '0415', { zu: true }), form('lager_form_0414', 's', 3.06, '0414', { zu: true }),
    form('lager_form_0388', 'e', 2.5, '0388'), form('lager_form_0389', 'e', 3.5, '0389', { zu: true }), form('lager_form_0390', 'e', 4.5, '0390'), form('lager_form_0391', 'e', 5.5, '0391', { zu: true }),
    { id: 'lager_gesichter', type: 'gesichterwand', ...wall(lagerSize, 'w', 2.85, 0, 0), params: { cols: 14, rows: 4, y: 1.02, von: 331 } },
    aufnahme('lager_aufnahme', lagerSize, 'n', 3.4, 2.4), vu('lager_vu', lagerSize, 'n', 5.0), speaker('lager_lautsprecher', lagerSize, 'e', 3.0, 2.55),
    lightSwitch('lager_schalter', lagerSize, 'n', 7.1),
    raumschild('lager_schild_keller', lagerSize, 'e', 1.6, tr('Heizung')),
  ],
};

// ---------------------------------------------------------------- R13 Schneideraum

const schnittSize = { w: 5, d: 5.5 };
const schnittMonitore: PropDef[] = Array.from({ length: 6 }, (_, i) => ({
  id: `schnitt_monitor_${i + 1}`, type: 'monitor', x: 0.32, z: 1.3 + (i % 3) * 0.62, y: 0.8 + Math.floor(i / 3) * 0.47, rot: 90,
  params: { text: [tr('Auge L'), tr('Mund'), tr('Auge R'), tr('Stirn'), tr('Kinn'), '0417'][i], on: false },
}));
const schneideraum: RoomDef = {
  id: 'schneideraum', name: 'Schneideraum', x: -2.4, z: -14.6, ...schnittSize, surface: 'linoleum', tags: ['finster'], lightsOn: false,
  floor: { color: 'fog', pattern: 'tiles', patternScale: 0.4 }, wall: WAENDE.schneideraum, wainscotMaterial: WAENDE.schnittsockel, walls: { n: { material: WAENDE.filmwand } },
  lamps: [{ x: 2.5, z: 2.8, range: 6 }],
  triggers: [{ id: 'schnitt_betreten', once: true }],
  props: [
    ...schnittMonitore,
    { id: 'schnitt_pult', type: 'tisch', x: 0.45, z: 1.92, params: { w: 0.7, d: 2.1, h: 0.8 } },
    { id: 'schnitt_schleifen', type: 'bandschleifen', x: 2.7, z: 3.0, y: 2.8, params: { w: 3.6, d: 3.6, n: 12 } },
    { id: 'schnitt_band_a', type: 'tonband', x: 2.0, z: 0.35 },
    { id: 'schnitt_band_b', type: 'tonband', x: 3.2, z: 0.35, params: { prompt: tr('Band abspielen') } },
    { id: 'schnitt_tisch', type: 'tisch', x: 2.6, z: 3.2, params: { w: 1.6, d: 0.8 } },
    { id: 'schnitt_schrank', type: 'regal', x: 3.6, z: 5.28, rot: 180, params: { w: 0.8, h: 1.2, fill: 'leer' } },
    { id: 'diktat_3', type: 'gegenstand', x: 3.6, z: 5.25, y: 0.46, params: { form: 'band', nr: 'Nr. 3', name: tr('Diktatband 3'), tags: ['band', 'diktat', 'diktat_3'] } },
    { id: 'schnitt_regal', type: 'regal', x: 1.6, z: 5.3, rot: 180, params: { w: 2.0, fill: 'baender' } },
    { id: 'schnitt_stuhl', type: 'stuhl', x: 1.5, z: 1.92, rot: -90, params: { color: 'orange' } },
    { id: 'schnitt_liste', type: 'schild', ...wall(schnittSize, 'n', 3.9, 1.55), params: { text: tr('0417:\nLachen (0) · Schrei (0)\nName (0) · Atem (fehlt)'), w: 0.8, aspect: 1.8, art: 'zettel' } },
    aufnahme('schnitt_aufnahme', schnittSize, 'n', 0.8), vu('schnitt_vu', schnittSize, 's', 3.6), speaker('schnitt_lautsprecher', schnittSize, 's', 4.5),
    lightSwitch('schnitt_schalter', schnittSize, 'e', 3.75),
    raumschild('schnitt_schild_maske', schnittSize, 'w', 3.55, tr('Maske')),
  ],
};

// ---------------------------------------------------------------- R14 Lächel-Schleuse

const schleuseSize = { w: 4.2, d: 2.4 };
const schleuse: RoomDef = {
  id: 'schleuse', name: tr('Lächel-Schleuse'), x: -1.6, z: -17.2, ...schleuseSize, h: 2.5, surface: 'linoleum',
  floor: 'tiles', wall: { color: 'sun' },
  lamps: [{ x: 2.1, z: 1.2, range: 4.5 }],
  triggers: [{ id: 'schleuse_drin', x: 0.8, z: 0.3, w: 2.6, d: 1.8 }],
  props: [
    // Spieler steht in der Mitte und schaut nach Westen auf Kamera und Monitor über der Ausgangstür.
    { id: 'schleuse_marke', type: 'st_platz', x: 2.5, z: 1.2, rot: -90, params: { visual: 'marke', prompt: tr('Auf die Markierung stellen'), lookDist: 2.2, lookY: 1.9, lookLimit: 35, allowLeave: false } },
    { id: 'schleuse_monitor', type: 'monitor', x: 0.22, z: 0.45, y: 1.55, rot: 90, params: { size: 0.8, text: tr('BITTE\nLÄCHELN') } },
    { id: 'schleuse_spruch', type: 'schild', ...wall(schleuseSize, 'n', 2.1, 1.86), params: { text: tr('Bitte lächeln.'), w: 1.2, aspect: 4 } },
    aufnahme('schleuse_aufnahme', schleuseSize, 's', 2.1, 2.2), vu('schleuse_vu', schleuseSize, 's', 0.9),
  ],
};

// ---------------------------------------------------------------- R15 Treppenhaus

const UNTEN = -3;
const treppenhaus: RoomDef = {
  wainscot: false,
  id: 'treppenhaus', name: 'Treppenhaus', x: -4.4, z: -23, w: 2.6, d: 8.2, y: UNTEN, h: 5.7, surface: 'beton', tags: ['finster'],
  // Juna zählt zwölf Stufen. Es sind siebzehn.
  stairs: { high: 's', rise: 3, steps: 17, topLanding: 1.8, bottomLanding: 1.4 },
  floor: { color: 'fog', pattern: 'estrich', roughness: 0.6, grime: 1.6 }, wall: { color: 'cream', grime: 1.8 },
  lamps: [{ x: 1.3, z: 7.2, y: 5.3, range: 5 }, { x: 1.3, z: 0.8, y: 2.3, range: 4.5, fixture: 'none' }],
  triggers: [{ id: 'treppe_oben', x: 0, z: 6.4, w: 2.6, d: 1.8 }, { id: 'treppe_mitte', x: 0, z: 3.2, w: 2.6, d: 1.6 }, { id: 'treppe_unten', x: 0, z: 0, w: 2.6, d: 1.4 }],
  props: [
    // Über der Tür zum Archiv (Mitte 7,0; Tür bis ca. 2,2 m). Raumhöhe beginnt bei -3 m.
    { id: 'treppe_schild', type: 'schild', x: 2.58, z: 7.0, y: 5.45, rot: -90, params: { text: tr('Archiv ↓'), w: 0.6, aspect: 4 } },
    { id: 'treppe_lautsprecher', type: 'lautsprecher', x: 1.3, z: 8.07, y: 5.0, rot: 180, params: { size: 0.75 } },
  ],
};

// ---------------------------------------------------------------- R16 Archiv und R17 Junas Zimmer (Untergeschoss)

const archivSize = { w: 14, d: 12 };
const archivRegale: PropDef[] = [];
/** Leer in Augenhöhe, zum Sessel hin: Regal 14 (das letzte), Platz 17. */
const ARCHIV_FREI: [number, number] = [14, 17];
for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { // östlich davon stehen die Rollregale, davor ist Platz für Morgenroths Sessel
  archivRegale.push({ id: `archiv_regal_${r}${i}`, type: 'spulenregal', x: 1.4 + r * 2.3, z: 2.0 + i * 1.7, rot: 90, params: { stirn: i === 0 ? 1 : i === 4 ? -1 : 0, frei: r * 5 + i === ARCHIV_FREI[0] ? ARCHIV_FREI[1] : null } });
}
const archiv: RoomDef = {
  wainscot: false,
  id: 'archiv', name: tr('Archiv'), x: -15.8, z: -35.2, ...archivSize, y: UNTEN, h: 3.1, surface: 'beton', tags: ['nebel', 'finster'],
  floor: { color: 'fog', pattern: 'estrich', roughness: 0.6, grime: 1.8 }, wall: { color: 'cream', grime: 2 },
  lamps: [{ x: 12.7, z: 10.6, range: 5 },
    // Hoch im Schacht über dem Sessel: Die Speichen der großen Spule werfen von dort ihren Schatten
    { x: 9.45, z: 8.1, y: 6.9, range: 15, color: 'cream', flicker: 0.12, intensity: 3, angle: 0.4, fixture: 'none' }, { x: 3.5, z: 4.5, range: 4.5 },
    // Schein der Spulen auf seinem Gesicht, nur in den Nahaufnahmen (story/extras/vater.ts). Das Licht im Schacht fällt so steil, dass es sonst schwarz bliebe
    { x: 9.0, z: 7.5, y: 1.8, kind: 'point', range: 3.4, color: 'sun', flicker: 0.15, fixture: 'none' }],
  deckenloch: { x: SCHACHT.x, z: SCHACHT.z, r: SCHACHT.r },
  triggers: [{ id: 'archiv_betreten', once: true }, { id: 'archiv_morgenroth', x: 8.2, z: 7.4, w: 3, d: 2.6 }, { id: 'archiv_vor_juna', x: 5, z: 0, w: 4, d: 1.6 }],
  props: [
    ...archivRegale,
    // Der Raum ist eine Bandmaschine, Morgenroth ihr Tonkopf (props/bandwerk.ts)
    { id: 'archiv_bandwerk', type: 'bandwerk', x: 0, z: 0, params: { regale: archivRegale.map((p) => [p.x, p.z]), frei: ARCHIV_FREI } },
    { id: 'archiv_maschine', type: 'grossmaschine', ...wall(archivSize, 's', 9.3, 0, 0) },
    { id: 'archiv_boden', type: 'bodenskala', x: SCHACHT.x, z: SCHACHT.z, params: { r: 2.45, zeiger: 169 } },
    // Fahrbare Regale vor Junas Zimmer (props/rollregale.ts, Szene in story/extras/rollregale.ts)
    { id: 'archiv_rollregale', type: 'rollregale', x: 0, z: 0 },
    { id: 'archiv_rad_1', type: 'regalrad', x: 7.38, z: 5.95, rot: -90, params: { text: tr('Gang\n0417') } },
    { id: 'archiv_rad_2', type: 'regalrad', x: 7.38, z: 1.75, rot: -90, params: { text: tr('Gang\n0416') } },
    // Dr. Morgenroth: sitzt seit Jahren hier, Augen zu, stumm (props/morgenroth.ts).
    { id: 'morgenroth_sessel', type: 'sessel', x: 9.6, z: 8.7, rot: 200, params: { color: 'wood' } },
    { id: 'morgenroth', type: 'morgenroth', x: 9.6, z: 8.7, rot: 200 },
    { id: 'archiv_gespinst', type: 'gespinst', x: 9.6, z: 8.7, rot: 200, params: { ziele: [[6.0, 5.4], [6.0, 7.1], [6.0, 8.8], [8.3, 6.0], [10.6, 6.0], [3.7, 7.1], [12.2, 6.0], [3.7, 5.4], [3.7, 8.8], [1.4, 7.1], [1.4, 8.8], [6.0, 3.7]] } },
    { id: 'archiv_sessel_frei', type: 'sessel', x: 8.1, z: 9.0, rot: 165, params: { color: 'wood' } },
    // Auf der Rückenlehne, Vorderseite (z -0,19 im Sessel), Mitte 0,70 m
    { id: 'archiv_zettel_frei', type: 'schild', x: 8.05, z: 9.18, y: 0.7, rot: 165, params: { text: tr('Platz frei.'), w: 0.3, aspect: 2.6 } },
    { id: 'archiv_etikett', type: 'schild', x: 9.47, z: 8.33, y: 0.2, rot: 200, params: { text: tr('0001 Morgenroth, A.: 99 %'), w: 0.42, aspect: 5 } },
    { id: 'archiv_tischchen', type: 'couchtisch', x: 10.6, z: 8.2, params: { r: 0.3 } },
    { id: 'diktat_4', type: 'gegenstand', x: 10.6, z: 8.2, y: 0.45, params: { form: 'band', nr: 'Nr. 4', name: tr('Diktatband 4'), tags: ['band', 'diktat', 'diktat_4'] } },
    { id: 'archiv_band', type: 'tonband', x: 13.7, z: 8.6, rot: -90, params: { prompt: tr('Band abspielen') } },
    { id: 'archiv_kartei', type: 'kartei', x: 8.0, z: 11.5, rot: 180 },
    { id: 'archiv_monitor', type: 'monitor', x: 9.3, z: 11.45, rot: 180, params: { stand: 0.8, text: '0417', on: false } },
    { id: 'diktat_5', type: 'gegenstand', x: 1.4, z: 0.6, params: { form: 'band', nr: 'Nr. 5', name: tr('Diktatband 5'), tags: ['band', 'diktat', 'diktat_5'] } },
    { id: 'archiv_schild', type: 'schild', ...wall(archivSize, 's', 9.3, 2.62, 0.17), params: { text: tr('ARCHIV · Andenken 0001 bis 0416'), w: 0.78, aspect: 6 } },
    aufnahme('archiv_aufnahme', archivSize, 's', 12.7, 2.65), vu('archiv_vu', archivSize, 'e', 10.4), speaker('archiv_lautsprecher', archivSize, 'e', 8.6, 2.5),
    { id: 'archiv_kiste', type: 'kiste', x: 13.3, z: 6.6 },
    { id: 'archiv_schuhe', type: 'schuhe', x: 11.9, z: 9.4, params: { pairs: 1, cols: 1 } },
  ],
};

const junaSize = { w: 4.4, d: 3.6 };
const junasZimmer: RoomDef = {
  id: 'junas_zimmer', name: 'Junas Zimmer', x: -11, z: -39, ...junaSize, y: UNTEN, h: 2.6, surface: 'teppich', tags: ['sicher'],
  floor: { color: 'sun', pattern: 'carpet', patternScale: 0.03, patternStrength: 0.12, grime: 0 },
  wall: { color: 'lilac', pattern: 'dots', patternColor: 'white', patternScale: 0.25, patternStrength: 0.5, grime: 0.2 },
  lamps: [{ x: 2.2, z: 1.6, range: 5, color: 'sun' }],
  triggers: [{ id: 'juna_betreten', once: true }],
  props: [
    { id: 'juna_bett', type: 'bett', x: 0.6, z: 1.15, params: { color: 'sky' } },
    { id: 'juna_poster', type: 'bild', ...wall(junaSize, 'n', 2.4, 1.6), params: { motif: 'sonne', bild: 'juna', w: 0.6, h: 0.75 } },
    { id: 'juna_poster2', type: 'bild', ...wall(junaSize, 'e', 1.2, 1.6), params: { motif: 'abstrakt', w: 0.5, h: 0.7 } },
    { id: 'juna_tisch', type: 'tisch', x: 3.6, z: 0.5, params: { w: 1.2, d: 0.6, h: 0.6 } },
    { id: 'juna_plattenspieler', type: 'plattenspieler', x: 3.6, z: 0.5, y: 0.6, params: { prompt: tr('Platte auflegen') } },
    { id: 'juna_mikro', type: 'st_platz', x: 2.3, z: 1.0, params: { visual: 'mikro', griff: true, prompt: tr('Ans Mikrofon treten'), dist: 0.8 } },
    { id: 'juna_teppich', type: 'teppich', x: 2.4, z: 2.0, params: { w: 2.0, round: true, color: 'orange' } },
    { id: 'juna_lampe', type: 'stehlampe', x: 4.0, z: 3.1, params: { color: 'sun' } },
    { id: 'juna_pflanze', type: 'pflanze', x: 0.45, z: 3.15, params: { size: 0.8, pot: 'sun' } },
  ],
};

// ---------------------------------------------------------------- Türen und Durchgänge

const connections: ConnectionDef[] = [
  // Glastür: bleibt zu, bis die Kamera das Gesicht findet (Story ruft unlock und open).
  { id: 'glastuer', a: 'empfang', b: 'vorplatz', type: 'door', at: 4.0, width: 1.3, door: { locked: true, glass: true, color: 'orange', label: tr('Studio Morgenrot') } },
  { id: 'durchgang_warten', a: 'empfang', b: 'wartezimmer', type: 'arch', at: 3.0, width: 2.2 },
  { id: 'fenster_empfang_l', a: 'empfang', b: 'vorplatz', type: 'window', at: 1.5, width: 1.8 },
  { id: 'fenster_empfang_r', a: 'empfang', b: 'vorplatz', type: 'window', at: 6.5, width: 1.8 },
  { id: 'fenster_warten', a: 'wartezimmer', b: 'vorplatz', type: 'window', at: 10.8, width: 2.0 },
  // Tür statt Bogen: steht offen, bis der Rückweg in Akt 4 sie mit dem Stimmschloss verschließt (horror: door 'reception').
  { id: 'tuer_empfang', a: 'empfang', b: 'sonnengang', type: 'door', at: 4.3, width: 1.2, door: { color: 'orange', label: tr('Studios'), open: true } },
  { id: 'tuer_regie', a: 'sonnengang', b: 'regie', type: 'door', at: -2.6, door: { color: 'petrol', label: tr('Regie'), locked: true } },
  { id: 'tuer_tee', a: 'sonnengang', b: 'teekueche', type: 'door', at: -2.2, door: { color: 'sun', label: tr('Teeküche'), hinge: 'max', locked: true } },
  { id: 'tuer_kabine_1', a: 'sonnengang', b: 'stimmkabine_1', type: 'door', at: -7.0, door: { color: 'lilac', label: tr('Stimmkabine 1'), heavy: true, porthole: true, locked: true } },
  { id: 'fenster_regie', a: 'regie', b: 'stimmkabine_1', type: 'window', at: 0.2, width: 2.0, height: 1.1, sill: 1.0 },
  { id: 'tuer_kabine_regie', a: 'stimmkabine_1', b: 'regie', type: 'door', at: 2.0, width: 0.9, door: { color: 'lilac', heavy: true, locked: true } },
  { id: 'tuer_lichtstudio', a: 'sonnengang', b: 'lichtstudio', type: 'door', at: -7.5, door: { color: 'mint', label: tr('Lichtstudio'), hinge: 'max', locked: true } },
  { id: 'fenster_hof', a: 'teekueche', b: 'innenhof', type: 'window', at: -2.2, width: 1.8, height: 1.3, sill: 0.9 },
  { id: 'tuer_schnitt', a: 'sonnengang', b: 'schneideraum', type: 'door', at: -11.5, door: { color: 'cream', label: tr('Schnitt'), locked: true } },
  { id: 'tuer_lager', a: 'sonnengang', b: 'rohlingslager', type: 'door', at: -12.0, door: { color: 'cream', label: tr('Lager'), locked: true, hinge: 'max' } },
  { id: 'schleuse_ein', a: 'sonnengang', b: 'schleuse', type: 'door', at: -16.0, door: { color: 'sun', label: tr('Zum Archiv'), heavy: true, porthole: true, locked: true } },
  { id: 'tuer_abgleich', a: 'sonnengang', b: 'abgleich', type: 'door', at: 4.3, door: { color: 'orange', label: tr('Abgleich'), locked: true } },
  { id: 'spiegelglas', a: 'abgleich', b: 'abgleich_spiegel', type: 'window', at: 3.3, width: 4.2, height: 2.15, sill: 0.2, glass: false },
  { id: 'tuer_personal', a: 'abgleich', b: 'hinterhaus', type: 'door', at: -19.4, door: { color: 'cream', label: tr('Nur Personal'), locked: true } },
  { id: 'tuer_kabine_2', a: 'hinterhaus', b: 'stimmkabine_2', type: 'door', at: 10.75, door: { color: 'sky', label: tr('Stimmkabine 2'), heavy: true, porthole: true, locked: true } },
  // Rückweg in Akt 4: vom Lager ins Lichtstudio, dann zurück in den Gang Richtung Empfang
  { id: 'tuer_lager_studio', a: 'rohlingslager', b: 'lichtstudio', type: 'door', at: 12.3, door: { color: 'cream', label: tr('Studio'), locked: true } },
  { id: 'tuer_hinterhaus_lager', a: 'hinterhaus', b: 'rohlingslager', type: 'door', at: 14.2, door: { color: 'cream', label: tr('Lager'), hinge: 'max' } },
  { id: 'schleuse_aus', a: 'schleuse', b: 'treppenhaus', type: 'door', at: -16.0, door: { color: 'sun', heavy: true, porthole: true, locked: true } },
  { id: 'tuer_archiv', a: 'treppenhaus', b: 'archiv', type: 'door', at: -3.1, door: { color: 'wood', label: tr('Archiv') } },
  { id: 'kulisse', a: 'archiv', b: 'junas_zimmer', type: 'arch', at: -8.8, width: 3.8, height: 2.4 },
];

export const studioMorgenrot: WorldDef = {
  id: 'studio-morgenrot',
  rooms: [vorplatz, empfang, wartezimmer, sonnengang, regie, stimmkabine1, stimmkabine2, teekueche, innenhof, lichtstudio, abgleich, spiegel, hinterhaus, rohlingslager, schneideraum, schleuse, treppenhaus, archiv, junasZimmer, ...neueRaeume, kulisse0417, dunkelkammer, hallraum, tiefenarchiv].map(mitArchitektur).map(withClues).map(mitEinrichtung).map(mitKleinigkeiten),
  connections: [...connections, ...neueVerbindungen, ...platzVerbindungen, ...dunkelVerbindungen, ...hallVerbindungen, ...tiefenVerbindungen],
  spawn: { room: 'vorplatz', x: 5.0, z: 3.9, yaw: 0 },
  // Namen wie in docs/story.md, Abschnitt 18
  spawns: {
    ...dunkelSpawns,
    forecourt: { room: 'vorplatz', x: 5.0, z: 3.9, yaw: 0 },
    reception: { room: 'empfang', x: 4.0, z: 4.6, yaw: 0 },
    waiting: { room: 'wartezimmer', x: 0.75, z: 3.0, yaw: -90 },
    hall: { room: 'sonnengang', x: 1.5, z: 16.8, yaw: 0 },
    booth1: { room: 'stimmkabine_1', x: 3.2, z: 1.9, yaw: 90 },
    control: { room: 'regie', x: 4.0, z: 2.2, yaw: 90 },
    light: { room: 'lichtstudio', x: 1.0, z: 3.1, yaw: -90 },
    kitchen: { room: 'teekueche', x: 1.0, z: 2.0, yaw: -90 },
    mirror: { room: 'abgleich', x: 3.5, z: 4.2, yaw: 0 },
    backhouse: { room: 'hinterhaus', x: 0.8, z: 1.0, yaw: -90 },
    blanks: { room: 'rohlingslager', x: 8.2, z: 0.7, yaw: 180 },
    cutting: { room: 'schneideraum', x: 4.2, z: 3.1, yaw: 90 },
    booth2: { room: 'stimmkabine_2', x: 1.25, z: 1.6, yaw: 180 },
    gate: { room: 'schleuse', x: 3.5, z: 1.2, yaw: 90 },
    gate_out: { room: 'treppenhaus', x: 1.6, z: 7.2, yaw: 0 },
    stairs: { room: 'treppenhaus', x: 1.3, z: 7.0, yaw: 0 },
    archive: { room: 'archiv', x: 12.7, z: 11.0, yaw: 0 },
    juna: { room: 'junas_zimmer', x: 2.2, z: 2.6, yaw: 0 },
    // act3.blindwalk beginnt am Nordende des Sonnengangs
    hall_north: { room: 'sonnengang', x: 1.5, z: 1.6, yaw: 180 },
    ...neueSpawns, ...platzSpawns,
  },
};
