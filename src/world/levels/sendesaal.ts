import type { PropDef, RoomDef } from '../core/defs';
import { tr } from '../../i18n/lang';
import { aufnahme, lightSwitch, rohling, speaker, wall } from './bausteine';

/**
 * Der Sendesaal (docs/world.md, „Sendesaal“): das Innere einer Kinoorgel. Requisiten in props/orgel.ts.
 * Die Bühne liegt im Westen (kleines X), das Publikum schaut nach Westen.
 */
export const SAAL = { w: 12, d: 9, h: 4.8, buehne: 3.6 } as const;
/** X der vier Reihen, Z der acht Plätze, dazwischen der Mittelgang. */
export const REIHEN = [5.6, 6.9, 8.2, 9.5] as const;
export const SITZE = [1.3, 1.95, 2.6, 3.25, 5.75, 6.4, 7.05, 7.7] as const;
/** Wer im Publikum sitzt: Reihe, Platz. Lücken, damit es nach echten Leuten aussieht. Die Nummer ist die von saal_r_<n>. */
export const PUBLIKUM: readonly (readonly [number, number])[] = [[0, 1], [0, 3], [0, 5], [1, 0], [1, 2], [1, 4], [1, 6], [1, 7], [2, 1], [2, 3], [2, 5], [2, 7], [3, 2], [3, 6]];
/** Reservierter Platz des Spielers im Lichtbildvortrag. */
export const SPIELERPLATZ = [3, 3] as const;
/** Mikrofon auf der Bühne. Darüber hängt die eine Pfeife, die Juna gehört. */
export const MIKRO = { x: 3.1, z: 4.6 } as const;

/** Wandstücke aus Schwelljalousien: Mitte entlang der Wand und Breite. Türen bleiben frei. */
export const SCHWELLWERKE = [
  { id: 'saal_schweller_s', side: 's', at: 6.9, w: 5.1 },
  { id: 'saal_schweller_n1', side: 'n', at: 5.55, w: 2.5 },
  { id: 'saal_schweller_n2', side: 'n', at: 9.9, w: 3.8 },
] as const;

export const sendesaal: RoomDef = {
  id: 'sendesaal', name: 'Sendesaal', x: -14.6, z: -9.2, w: SAAL.w, d: SAAL.d, h: SAAL.h, surface: 'teppich', wainscot: false,
  floor: { color: 'cloth', pattern: 'carpet', patternScale: 0.03, patternStrength: 0.18, grime: 1.2 }, wall: { color: 'brown', grime: 1.4 },
  platforms: [{ x: 0, z: 0.6, w: SAAL.buehne, d: 7.8, h: 0.3 }],
  lamps: [
    { x: 2.9, z: 4.5, y: 4.1, range: 8, intensity: 0.95, fixture: 'none' }, { x: 7.6, z: 2.4, y: 3.1, range: 7, intensity: 0.85, fixture: 'none' }, { x: 7.6, z: 6.6, y: 3.1, range: 7, intensity: 0.85, fixture: 'none' },
    { x: 10.2, z: 8.6, y: 2.3, kind: 'point', color: 'mint', range: 3.2, intensity: 0.45, fixture: 'none', always: true },
  ],
  triggers: [{ id: 'saal_betreten', once: true }, { id: 'saal_buehne', x: 0, z: 0.6, w: 3.6, d: 7.8 }],
  props: [
    { id: 'saal_buehne', type: 'buehne', x: 1.8, z: 4.5, y: -0.3, rot: 90, params: { w: 7.8, d: 3.6, h: 0.3 } },
    { id: 'saal_vorhang_h', type: 'samtvorhang', x: 0.16, z: 4.5, rot: 90, params: { w: 7.7, h: 4.3, color: 'petrol' } },
    { id: 'saal_vorhang_l', type: 'samtvorhang', x: 3.35, z: 1.05, rot: 90, params: { w: 0.9, h: 3.95, rail: false } },
    { id: 'saal_vorhang_r', type: 'samtvorhang', x: 3.35, z: 7.95, rot: 90, params: { w: 0.9, h: 3.95, rail: false } },
    { id: 'saal_laeufer', type: 'saallaeufer', x: (SAAL.buehne + 11.9) / 2, z: 4.5, params: { w: 11.9 - SAAL.buehne, d: 1.5 } },
    { id: 'saal_pfeifen', type: 'pfeifenwerk', x: 0, z: 0 },
    { id: 'saal_orgel', type: 'spieltisch', x: 1.3, z: 4.5, rot: 90 },
    ...SCHWELLWERKE.map((s): PropDef => ({ id: s.id, type: 'schwellwerk', ...wall(SAAL, s.side, s.at, 0, 0), params: { w: s.w, h: 4.45, start: s.side === 's' ? 1 : -1, weit: s.at - s.w / 2 - SAAL.buehne } })),
    // Einsprechseite zur Bühne: Wer hier spricht, steht dahinter und schaut ins Publikum.
    { id: 'saal_mikro', type: 'mikro', ...MIKRO, rot: -90 },
    { id: 'saal_tafel', type: 'anzeigetafel', ...wall(SAAL, 'e', 4.5, 3.0), params: { w: 2.7 } },
    { id: 'saal_bogen', type: 'stimmbogen', ...wall(SAAL, 'e', 4.5, 2.45) },
    { id: 'saal_programm', type: 'heft', x: 3.1, z: 5.5, y: 0, rot: 70, params: { text: tr('PROGRAMM\nHeute:\n0417'), w: 0.24 } },
    ...REIHEN.flatMap((x, r) => [2.275, 6.725].map((z, k): PropDef => ({ id: `saal_reihe_${r}${k}`, type: 'stuhlreihe', x, z, rot: -90, params: { n: 4, pitch: 0.65, up: [(r * 3 + k) % 4] } }))),
    ...PUBLIKUM.map(([r, s], i) => rohling(`saal_r_${i}`, REIHEN[r] - 0.06, SITZE[s], -90, { pose: 'sitzen', solid: false, scale: 0.94 + (i % 4) * 0.03 })),
    ...[0.8, 4.5, 8.2].map((z, i): PropDef => ({ id: `saal_scheinwerfer_${i + 1}`, type: 'scheinwerfer', x: 4.6, z, y: 4.8, rot: -90, params: { tilt: -28 } })),
    { id: 'saal_kegel', type: 'lichtschacht', x: 4.5, z: 4.6, y: 4.25, params: { h: 4.3, r0: 0.14, r1: 0.85, tiltZ: -24 } },
    // Lichtbildvortrag (act3.slides): Leinwand hochgerollt, bis die Story sie herunterlässt
    { id: 'saal_leinwand', type: 'leinwand', x: 3.85, z: 4.5, y: 4.0, rot: 90, params: { w: 4.2, h: 2.8 } },
    { id: 'saal_projektor', type: 'diaprojektor', x: 10.7, z: 4.5, rot: -90, params: { dist: 6.85, w: 4.2, h: 2.8, rise: 1.26 } },
    { id: 'saal_platz', type: 'platzkarte', x: REIHEN[SPIELERPLATZ[0]] - 0.06, z: SITZE[SPIELERPLATZ[1]], rot: -90 },
    { id: 'saal_pult', type: 'mischpult', x: 11.1, z: 3.0, rot: 90, params: { w: 1.4 } },
    { id: 'saal_notausgang', type: 'notausgang', ...wall(SAAL, 's', 10.2, 2.45, 0) },
    { id: 'saal_loescher', type: 'feuerloescher', ...wall(SAAL, 's', 11.4, 1.1) },
    aufnahme('saal_aufnahme', SAAL, 'n', 7.4, 2.75), speaker('saal_lautsprecher', SAAL, 'n', 4.02, 3.6), speaker('saal_lautsprecher_2', SAAL, 's', 4.02, 3.6), lightSwitch('saal_schalter', SAAL, 's', 11.05),
  ],
  variants: {
    /** Der Saal vor der Vorstellung: alle Plätze leer. */
    leer: { removeProps: PUBLIKUM.map((_, i) => `saal_r_${i}`) },
  },
};
