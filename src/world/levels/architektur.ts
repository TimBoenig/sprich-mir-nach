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

/** Farblinien am Boden des Sonnengangs, jede endet vor ihrer Tür (Farbe wie das Türblatt, wo es geht). Außen liegt, was zuerst abbiegt. */
export const GANGLINIEN = [
  { farbe: 'mint', x: 0.95, ziel: [0, 15.6], tuer: 'tuer_regie' }, { farbe: 'lilac', x: 1.06, ziel: [0, 11.2], tuer: 'tuer_kabine_1' }, { farbe: 'cream', x: 1.17, ziel: [0, 6.7], tuer: 'tuer_schnitt' },
  { farbe: 'orange', x: 1.5, ziel: [1.5, 0], tuer: 'tuer_abgleich' },
  { farbe: 'coral', x: 1.83, ziel: [3, 6.2], tuer: 'tuer_lager' }, { farbe: 'sky', x: 1.94, ziel: [3, 10.7], tuer: 'tuer_lichtstudio' }, { farbe: 'sun', x: 2.05, ziel: [3, 16.0], tuer: 'tuer_tee' },
] as { farbe: string; x: number; ziel: [number, number]; tuer: string }[];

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
  sonnengang: { patch: { ceiling: putz('cream', 1.4) }, props: (r) => [
    p('gang_schlund', 'gangschlund', { x: 0, z: 0 }, { w: r.w, h: hoehe(r), zs: GANGBOEGEN }),
    p('gang_linien', 'leitlinien', { x: 0, z: 0 }, { von: r.d, laeufer: [1.5, 1.3, r.d], linien: GANGLINIEN, tape: { x: 1.3, ziel: [0, 2.2] } }),
  ] },
  teekueche: { patch: { wainscot: 1.2, wainscotMaterial: { color: 'white', pattern: 'tiles', patternColor: 'sun', roughness: 0.3, grime: 1.3 } as MaterialRef } },
  lichtstudio: { patch: { ceiling: putz('black', 0.4) }, props: (r) => [
    raster(r, [0.9, 3.2, 6.1], [0.95, 2.0, 4.2, 5.25], { t: 0.05, h: 0.05, tief: 0.16, color: 'black' }),
    p('studio_sonne', 'wandsonne', wall(r, 's', 3.9, 0.1, 0.002), { r: 1.9, strahlen: 0, farben: ['brown', 'coral', 'orange', 'sun', 'cream'] }),
  ] },
  // Der Spiegel bringt Wand, Boden und Decke selbst mit (levels/abgleich.ts)
  abgleich: { patch: { ceiling: putz('black', 0.5) } }, abgleich_spiegel: { patch: { ceiling: putz('black', 0.5) } },
  hinterhaus: { patch: { ceiling: beton, wall: ziegel, wainscot: 1.05, wainscotMaterial: oelfarbe('mint') }, props: (r) => [raster(r, [3.3, 6.7], [], { ...RIPPE, h: 0.14 }),
    // Die Nordwand ist die Rückseite der Kulissen. Die Südwand bleibt glatt: Dort läuft der Schatten (docs/haus.md).
    p('hinter_kulisse_1', 'kulissenwand', { x: 0.03, z: 0 }, { w: 4.1, felder: [{ text: tr('HIMMEL\n2 von 4') }, { text: tr('FENSTER\nNachmittag'), art: 'fenster' }, { text: tr('GÄSTE\n3 Stück'), art: 'gaeste' }] }),
    p('hinter_kulisse_2', 'kulissenwand', { x: 5.4, z: 0 }, { w: 4.55, felder: [{ text: tr('WAND NORD\nEmpfang'), y: 0.7 }, { text: tr('TÜR\nnur gemalt'), art: 'tuer', y: 0.62 }, { text: tr('MUTTER\nwinkend'), art: 'mutter' }] }),
    p('hinter_marken', 'standmarken', { x: 0, z: 0 }, { orte: [[1.3, 1.05, '0388'], [2.9, 0.85, '0402'], [4.6, 1.15, '0409'], [7.0, 1.0, '0416'], [8.4, 1.2, '0417']] }),
  ] },
  rohlingslager: { patch: { ceiling: beton, wall: ziegel, wainscot: 1.05, wainscotMaterial: oelfarbe('petrol') }, props: (r) => [
    raster(r, [3.6, 5.7], [], { ...RIPPE, h: 0.18 }),
    p('lager_bahn', 'foerderbahn', { x: 0, z: 0, y: hoehe(r) }, { punkte: [[0.9, 1.15], [8.1, 1.15], [8.1, 2.95], [0.9, 2.95], [0.9, 4.65], [8.1, 4.65], [8.1, 6.35], [1.2, 6.35]] }),
  ] },
  schleuse: { patch: { ceiling: putz('black', 0.5) }, props: (r) => [
    p('schleuse_skala_n', 'laechelskala', wall(r, 'n', r.w / 2, 1.3, 0)), p('schleuse_skala_s', 'laechelskala', wall(r, 's', r.w / 2, 1.3, 0), { links: false }), ...[1.18, 3.05].map((x, k) => p(`schleuse_tor_${k + 1}`, 'rundbogen', { x, z: r.d / 2, rot: 90 }, { w: r.d, h: hoehe(r), post: 0.12, top: 0.16, r: 0.28, tiefe: 0.24, color: 'petrol', kante: 'coral', birnen: 16 }))] },
  treppenhaus: { patch: { ceiling: beton, wall: beton }, props: (r) => [
    p('treppe_baender', 'bandharfe', { x: 0, z: 0 }, { w: r.w, weg: [[5.56, r.d - 0.015], [5.3, 6.3], [2.62, 1.25], [2.4, 0.015]], x0: 0.42, x1: r.w - 0.3, n: 26 }),
    p('treppe_zahlen', 'stufenzahlen', { x: 0, z: 1.4 }),
    p('treppe_lauf_o', 'handlauf', { x: r.w, z: 1.4 }, { run: 5, rise: 3, seite: -1, oben: 0, streifen: ['brown', 'orange', 'sun'] }),
    p('treppe_lauf_w', 'handlauf', { x: 0, z: 1.4 }, { run: 5, rise: 3, oben: 1.2 }),
  ] },
  archiv: { patch: { ceiling: beton, wall: beton }, props: (r) => [
    raster(r, [], [1.1, 3.3, 5.75, 10.35], RIPPE),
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
  // Rußiger Klinker über dem Ofen
  kellertreppe: { patch: { ceiling: beton, wall: { color: 'cloth', pattern: 'ziegel', patternColor: 'clay', grime: 1 } }, props: (r) => [
    p('keller_rutsche', 'bandrutsche', { x: 0, z: 0 }, { x: r.w, oben: [4.35, 1.75], unten: [1.1, r.d - 0.01], h: hoehe(r) }),
    p('keller_rohre', 'steigrohre', { x: 0, z: 0 }, { wege: [[[5.0, 0], [5.0, 1.6], [2.35, 6.6], [2.35, r.d]], [[4.72, 0], [4.72, 1.5], [2.07, 6.5], [2.07, r.d]]] }),
    p('keller_lauf_o', 'handlauf', { x: r.w, z: 6.8, rot: 180 }, { run: 5, rise: 3, oben: 1.2 }),
    p('keller_lauf_w', 'handlauf', { x: 0, z: 6.8, rot: 180 }, { run: 5, rise: 3, oben: 0, seite: -1, streifen: ['coral'] }),
  ] },
  heizungskeller: { patch: { ceiling: beton, wall: ziegel, wainscot: 1.1, wainscotMaterial: oelfarbe('petrol') }, props: (r) => [raster(r, [2.1, 8.4], [2.9], { ...RIPPE, t: 0.26, h: 0.2 })] },
  schlafsaal: { patch: { ceiling: putz('white', 2), wainscot: 1.35, wainscotMaterial: { color: 'white', pattern: 'tiles', patternColor: 'petrol', roughness: 0.3, grime: 1.9 } as MaterialRef }, props: (r) => [
    raster(r, [], [3.4, 6.6], { ...RIPPE, color: 'white', pattern: undefined, h: 0.16 }),
    p('schlaf_fenster_1', 'scheinfenster', wall(r, 's', 1.45, 1.62, 0.012)), p('schlaf_fenster_2', 'scheinfenster', wall(r, 's', 4.75, 1.62, 0.012)),
  ] },
  // Dunkel gestrichen, sonst sähe man die Kreide nicht
  hoftreppe: { patch: { ceiling: beton, wall: { color: 'petrol', pattern: 'ziegel', patternColor: 'tinte', grime: 1.4 } }, props: (r) => [
    // Boden der Zeichnung 1,05 m über den Stufen. Die Nordwand sieht man von Süden (x läuft nach Osten), die Südwand umgekehrt.
    p('hof_kreide_n', 'leuchtkreide', { x: 0, z: 0 }, { w: r.w, h: hoehe(r), boden: [[0, 4.05], [1.6, 4.05], [7.8, 1.05], [r.w, 1.05]], frei: [[6.0, 7.2], [8.0, 9.3]], saat: 'draussen1' }),
    p('hof_kreide_s', 'leuchtkreide', { x: r.w, z: r.d, rot: 180 }, { w: r.w, h: hoehe(r), boden: [[0, 1.05], [2.4, 1.05], [8.6, 4.05], [r.w, 4.05]], frei: [[0.2, 1.6], [4.0, 6.0]], saat: 'draussen2' }),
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
  const mauer = bau.patch?.wall, roh = typeof mauer === 'object' && 'pattern' in mauer && (mauer.pattern === 'ziegel' || mauer.pattern === 'schalung');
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
