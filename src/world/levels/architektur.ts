import type { ConnectionDef, MaterialRef, PropDef, RoomDef, RoomPatch } from '../core/defs';
import { DEFAULT_ROOM_H } from '../core/defs';
import { wall } from './bausteine';
import { tr } from '../../i18n/lang';

/**
 * Bauliche Gestalt der Räume (Requisiten aus props/architektur.ts): Decken, Bögen, Sockel, Wandbilder, Geländer.
 * Ändert keine Maße, Türen und Namen. Ids beginnen mit „bau_“. Balken und Bögen weichen Lampen, Türen und Bildern aus;
 * wer im Gang etwas an die Wand hängt, hält 10 cm Abstand zu GANGBOEGEN.
 */
type P = Record<string, unknown>;
interface Bau { patch?: Pick<RoomPatch, 'ceiling' | 'wall' | 'wainscot' | 'wainscotMaterial' | 'floor'>; props?: (r: RoomDef) => PropDef[] }

const hoehe = (r: RoomDef): number => r.h ?? DEFAULT_ROOM_H;
const p = (id: string, type: string, at: Omit<PropDef, 'id' | 'type' | 'params'>, params: P = {}): PropDef => ({ id: `bau_${id}`, type, ...at, params });
/** Balken unter der Decke, Lage in Raumkoordinaten. */
const raster = (r: RoomDef, xs: number[], zs: number[], params: P = {}): PropDef => p(`${r.id}_decke`, 'deckenraster', { x: 0, z: 0, y: hoehe(r) }, { w: r.w, d: r.d, xs, zs, ...params });

const beton: MaterialRef = { color: 'clay', pattern: 'schalung', patternColor: 'black', grime: 2 };
const ziegel: MaterialRef = { color: 'cream', pattern: 'ziegel', patternColor: 'clay', grime: 2 };
const oelfarbe = (color: string): MaterialRef => ({ color, grime: 1.8 });
const putz = (color: string, grime = 1): MaterialRef => ({ color, grime });
const RIPPE = { t: 0.26, h: 0.24, color: 'clay', pattern: 'schalung', grime: 2 };

/** Wo im Sonnengang die Rundbögen stehen (Raumkoordinate z). */
export const GANGBOEGEN = [3.0, 5.42, 8.02, 9.75, 11.86, 14.12, 16.78];

/**
 * Schacht hinter dem Archiv, nur durch ein Fenster zu sehen, nie zu betreten: Boden sechs Meter tiefer, dreißig Meter lang.
 * Endet unter der Erde, damit draußen nichts herausschaut.
 */
const TIEFE = { x: -15.5, z: -65.4, w: 4.3, d: 30, y: -9, h: 8.6 };

const BAU: Record<string, Bau> = {
  vorplatz: { props: (r) => [
    p('vordach', 'vordach', { x: 5.0, z: 0 }, { w: 2.9, d: 1.8 }),
    p('dachschrift', 'dachschrift', { x: 5.0, z: 0.35, y: hoehe(r) + 0.46 }),
  ] },
  empfang: { patch: { ceiling: putz('cream') }, props: (r) => [
    // Alles geht von der Sonne hinter dem Tresen aus (props/empfang.ts)
    p('empfang_decke', 'strahlendecke', { x: 0, z: 0, y: hoehe(r) }, { w: r.w, d: r.d }),
    p('empfang_teppich', 'strahlenteppich', { x: 0, z: 0 }, { w: r.w, d: r.d, ringe: [['cream', 2.0, 2.12], ['sun', 2.22, 2.5], ['orange', 2.62, 3.02], ['coral', 3.16, 3.4]], strahlen: [['brown', 3.7], ['orange', 3.95]] }),
    p('empfang_bogen', 'bogenrahmen', wall(r, 'e', 3.0, 0, 0)),
  ] },
  sonnengang: { patch: { ceiling: putz('cream', 1.4) }, props: (r) => GANGBOEGEN.map((z, k) => p(`gang_bogen_${k + 1}`, 'rundbogen', { x: r.w / 2, z }, { w: r.w, h: hoehe(r) })) },
  teekueche: { patch: { wainscot: 1.2, wainscotMaterial: { color: 'white', pattern: 'tiles', patternColor: 'sun', roughness: 0.3, grime: 1.3 } as MaterialRef } },
  lichtstudio: { patch: { ceiling: putz('black', 0.4) }, props: (r) => [
    raster(r, [0.9, 3.2, 6.1], [0.95, 2.0, 4.2, 5.25], { t: 0.05, h: 0.05, tief: 0.16, color: 'black' }),
    p('studio_sonne', 'wandsonne', wall(r, 's', 3.9, 0.1, 0.002), { r: 1.9, strahlen: 0, farben: ['brown', 'coral', 'orange', 'sun', 'cream'] }),
  ] },
  abgleich: { patch: { ceiling: putz('cream') }, props: (r) => [raster(r, [0.9, 1.7, 3.3, 4.1], [1.0, 2.4, 4.2], { t: 0.07 }), p('abgleich_ringe', 'wandsonne', { x: 2.5, z: 1.7 }, { r: 1.25, ganz: true, liegend: true, farben: ['petrol', 'sky', 'petrol', 'cream'] })] },
  // Spiegelbild des Abgleichraums: z' = 5 - z
  abgleich_spiegel: { patch: { ceiling: putz('cream') }, props: (r) => [raster(r, [0.9, 1.7, 3.3, 4.1], [0.8, 2.6, 4.0], { t: 0.07 }), p('spiegel_ringe', 'wandsonne', { x: 2.5, z: 3.3 }, { r: 1.25, ganz: true, liegend: true, farben: ['petrol', 'sky', 'petrol', 'cream'] })] },
  hinterhaus: { patch: { ceiling: beton, wall: ziegel, wainscot: 1.05, wainscotMaterial: oelfarbe('mint') }, props: (r) => [raster(r, [3.3, 6.7], [], { ...RIPPE, h: 0.14 })] },
  rohlingslager: { patch: { ceiling: beton, wall: ziegel, wainscot: 1.05, wainscotMaterial: oelfarbe('petrol') }, props: (r) => [
    raster(r, [3.6, 5.7], [], { ...RIPPE, h: 0.18 }),
    p('lager_bahn', 'foerderbahn', { x: 0, z: 0, y: hoehe(r) }, { punkte: [[0.9, 1.15], [8.1, 1.15], [8.1, 2.95], [0.9, 2.95], [0.9, 4.65], [8.1, 4.65], [8.1, 6.35], [1.2, 6.35]] }),
  ] },
  schleuse: { patch: { ceiling: putz('black', 0.5) }, props: (r) => [1.18, 3.05].map((x, k) => p(`schleuse_tor_${k + 1}`, 'rundbogen', { x, z: r.d / 2, rot: 90 }, { w: r.d, h: hoehe(r), post: 0.12, top: 0.16, r: 0.28, tiefe: 0.24, color: 'petrol', kante: 'coral', birnen: 16 })) },
  treppenhaus: { patch: { ceiling: beton, wall: beton }, props: (r) => [
    p('treppe_lauf_o', 'handlauf', { x: r.w, z: 1.4 }, { run: 5, rise: 3, seite: -1, oben: 0, streifen: ['brown', 'orange', 'sun'] }),
    p('treppe_lauf_w', 'handlauf', { x: 0, z: 1.4 }, { run: 5, rise: 3, oben: 1.2 }),
  ] },
  archiv: { patch: { ceiling: beton, wall: beton }, props: (r) => [
    raster(r, [], [1.1, 3.3, 5.75, 7.6, 9.35], RIPPE),
    // Stirnseiten der Regalreihen: welche Andenken wo stehen
    ...['0001 – 0083', '0084 – 0166', '0167 – 0249', '0250 – 0332', '0333 – 0416'].map((text, k) => p(`archiv_reihe_${k + 1}`, 'schild', { x: 1.4 + k * 2.3, z: k < 3 ? 9.57 : 6.22, y: 1.95 }, { text, w: 0.36, aspect: 2.6 })),
    p('archiv_tiefe', 'tiefenlichter', { x: TIEFE.x - r.x, z: 0, y: TIEFE.y - (r.y ?? 0) }, { w: TIEFE.w, d: TIEFE.d, h: TIEFE.h }),
    p('archiv_tiefe_schild', 'schild', wall(r, 'n', 4.72, 2.05), { text: tr('TIEFENARCHIV\nBitte nicht rufen.'), w: 0.5, aspect: 2.6 }),
  ] },
  foyer: { patch: { ceiling: putz('coral') }, props: (r) => [raster(r, [0.75, 2.85, 3.55, 5.35], [0.75, 2.75], { t: 0.12, h: 0.14 })] },
  geraeuschkammer: { patch: { ceiling: putz('brown') }, props: (r) => [raster(r, [1.0, 2.0, 4.0, 5.0], [], { t: 0.12, h: 0.16 })] },
  sendesaal: { patch: { ceiling: putz('black', 0.4) }, props: (r) => [
    p('saal_portal', 'rundbogen', { x: 3.62, z: r.d / 2, rot: 90 }, { w: r.d, h: hoehe(r), post: 0.42, top: 0.4, r: 0.5, tiefe: 0.3, stufen: 3, color: 'wood', kante: 'sun', birnen: 44 }),
    ...[5.65, 9.35, 10.75].map((x, k) => p(`saal_segel_${k + 1}`, 'deckensegel', { x, z: r.d / 2, y: hoehe(r), rot: 90 }, { w: 6.4, d: 1.15, tief: 0.3 + (k === 0 ? 0.1 : 0), neig: k === 0 ? 14 : -8 })),
    p('saal_loge_1', 'loge', wall(r, 's', 6.0, 3.05, 0)), p('saal_loge_2', 'loge', wall(r, 's', 8.3, 3.05, 0), { gast: false }),
    p('saal_loge_3', 'loge', wall(r, 'n', 6.0, 3.05, 0), { gast: false }), p('saal_loge_4', 'loge', wall(r, 'n', 9.6, 3.05, 0)),
  ] },
  maske: { patch: { ceiling: putz('cream', 1.4) }, props: (r) => [raster(r, [], [1.55, 3.05], { t: 0.08, color: 'lilac' })] },
  kellertreppe: { patch: { ceiling: beton, wall: ziegel }, props: (r) => [
    p('keller_lauf_o', 'handlauf', { x: r.w, z: 6.8, rot: 180 }, { run: 5, rise: 3, oben: 1.2 }),
    p('keller_lauf_w', 'handlauf', { x: 0, z: 6.8, rot: 180 }, { run: 5, rise: 3, oben: 0, seite: -1, streifen: ['coral'] }),
  ] },
  heizungskeller: { patch: { ceiling: beton, wall: ziegel, wainscot: 1.1, wainscotMaterial: oelfarbe('petrol') }, props: (r) => [raster(r, [2.1, 8.4], [2.9], { ...RIPPE, t: 0.26, h: 0.2 })] },
  schlafsaal: { patch: { ceiling: putz('white', 2), wainscot: 1.35, wainscotMaterial: { color: 'white', pattern: 'tiles', patternColor: 'petrol', roughness: 0.3, grime: 1.9 } as MaterialRef }, props: (r) => [
    raster(r, [], [3.4, 6.6], { ...RIPPE, color: 'white', pattern: undefined, h: 0.16 }),
    p('schlaf_fenster_1', 'scheinfenster', wall(r, 's', 1.45, 1.62, 0.012)), p('schlaf_fenster_2', 'scheinfenster', wall(r, 's', 4.75, 1.62, 0.012)),
  ] },
  hoftreppe: { patch: { ceiling: beton, wall: ziegel }, props: (r) => [
    p('hof_lauf_n', 'handlauf', { x: 7.8, z: 0, rot: -90 }, { run: 6.2, rise: 3, oben: 1.2, seite: 1 }),
    p('hof_lauf_s', 'handlauf', { x: 7.8, z: r.d, rot: -90 }, { run: 6.2, rise: 3, oben: 1.2, seite: -1 }),
  ] },
  dunkelkammer: { patch: { ceiling: putz('black', 0.6) } },
};

/** Raum um seine bauliche Gestalt ergänzen. */
export function mitArchitektur(room: RoomDef): RoomDef {
  const bau = BAU[room.id];
  if (!bau) return room;
  const r = { ...room, ...bau.patch };
  // Schalter in Räumen aus Mauerwerk und Beton haben ein sichtbares Rohr bis unter die Decke
  const roh = bau.patch?.wall === beton || bau.patch?.wall === ziegel;
  const props = (room.props ?? []).map((q) => (roh && q.type === 'lichtschalter' ? { ...q, params: { ...q.params, leitung: hoehe(r) - (q.y ?? 1.25) } } : q));
  return { ...r, props: [...props, ...(bau.props?.(r) ?? [])] };
}

// ---------------------------------------------------------------- Tiefenarchiv

export const tiefenarchiv: RoomDef = {
  id: 'tiefenarchiv', name: tr('Tiefenarchiv'), ...TIEFE, surface: 'beton', wainscot: false, lightsOn: false, tags: ['nebel'],
  floor: { color: 'black', grime: 1 }, wall: beton, ceiling: beton, lamps: [],
  props: [
    { id: 'tiefe_regale', type: 'tiefenregale', x: 0, z: 0, params: { w: TIEFE.w, d: TIEFE.d, h: TIEFE.h, stege: [[23.5, 5.0], [16, 6.2], [9, 3.4]] } },
    // Jemand steht auf dem zweiten Steg und sieht herüber
    { id: 'tiefe_gestalt', type: 'rohling', x: 2.3, z: 16, y: 6.23, rot: 0, params: { solid: false } },
  ],
};
export const tiefenVerbindungen: ConnectionDef[] = [
  { id: 'fenster_tiefe', a: 'archiv', b: 'tiefenarchiv', type: 'window', at: -13.3, width: 3.6, height: 1.75, sill: 0.8, glass: false },
];
