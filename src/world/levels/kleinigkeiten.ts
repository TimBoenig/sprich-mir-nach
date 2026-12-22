import type { PropDef, RoomDef, RoomPatch, Side } from '../core/defs';
import type { Item } from '../props/kleinkram';
import { wall } from './bausteine';
import { tr } from '../../i18n/lang';

/**
 * Kleinigkeiten für jeden Raum (Requisiten aus props/kleinkram.ts). Reine Ausstattung, nichts davon ist für die Story wichtig.
 * `immer` bleibt stehen, `tag` verschwindet in den dunklen Fassungen des Raums, `nacht` kommt dort dazu.
 * Jede Liste wird zu einer einzigen `sammlung`, damit sie nur wenige Zeichenaufrufe kostet. Ids beginnen mit „klein_“.
 */
interface Satz { immer?: Item[]; tag?: Item[]; nacht?: Item[] }
type At = Pick<PropDef, 'x' | 'z' | 'y' | 'rot'>;
type P = Record<string, unknown>;
const i = (type: string, at: At, params: P = {}, tilt?: [number, number]): Item => ({ type, ...at, params, ...(tilt ? { tilt } : {}) });
const at = (x: number, z: number, rot = 0, y = 0): At => ({ x, z, rot, y });

/** Kurzschreibweisen für einen Raum fester Größe. */
const room = (w: number, d: number, h = 2.8) => ({
  an: (type: string, side: Side, pos: number, y: number, params: P = {}): Item => i(type, wall({ w, d }, side, pos, y, 0.004), params),
  /** Spinnwebe in der Ecke links von dieser Wand (vom Raum aus gesehen). */
  webe: (side: Side, s = 0.6): Item => i('spinnwebe', wall({ w, d }, side, side === 's' ? w : side === 'w' ? d : 0, h, 0), { s }),
});

const V = room(14.2, 5), E = room(8, 6), W = room(5, 6), G = room(3, 18), R = room(5, 4.5), K = room(4, 4, 2.6), K2 = room(2.5, 2.5, 2.4), T = room(4.5, 4), H = room(2.3, 4, 3.4), L = room(7, 6.2, 3.2);
const HH = room(10, 2, 2.5), RL = room(9, 7.4, 3), S = room(5, 5.5), SL = room(4.2, 2.4, 2.5), TH = room(2.6, 8.2, 5.7), A = room(14, 12, 3.1), J = room(4.4, 3.6, 2.6), F = room(6, 3.4, 3.2), GK = room(6, 5, 2.9), SA = room(12, 9, 4.8), M = room(5.4, 4, 2.7), KT = room(2.2, 8.2, 5.7), HK = room(10, 7, 3), SS = room(6.4, 9.6, 2.9), HT = room(10.2, 2.2, 5.7);

const PLAN: Record<string, Satz> = {
  vorplatz: { immer: [
    // Fassade: Klinkersockel mit Farbstreifen, Markisen, Eingang (props/fassade.ts)
    V.an('fassadenband', 'n', 2.12, 0, { w: 4.24 }), V.an('fassadenband', 'n', 9.98, 0, { w: 8.44 }),
    V.an('markise', 'n', 2.5, 0, { w: 1.95 }), V.an('markise', 'n', 7.5, 0, { w: 1.95 }), V.an('markise', 'n', 11.8, 0, { w: 2.15 }),
    V.an('kugelleuchte', 'n', 3.72, 0), V.an('kugelleuchte', 'n', 6.42, 0), V.an('sprechstelle', 'n', 4.08, 0), V.an('hausnummer', 'n', 6.0, 2.0), V.an('regenrohr', 'n', 0.32, 0), V.an('regenrohr', 'n', 13.0, 0),
    i('fahrrad', at(12.0, 0.08)), V.an('blumenkasten', 'n', 7.5, 0.72, { w: 1.7 }), V.an('blumenkasten', 'n', 2.5, 0.72, { w: 1.7 }),
    i('gartenzwerg', at(3.45, 0.45, 25)), i('milchflaschen', at(5.95, 0.3)), i('gartenbank', at(8.95, 4.55, 180), { w: 1.2 }),
    i('laub', at(2.2, 3.4), { w: 3.2, d: 2.4, n: 90 }), i('laub', at(8.2, 3.6), { w: 3.4, d: 2.4, n: 90 }), i('laub', at(12.6, 3.6), { w: 2.4, d: 2.2, n: 50 }), i('laub', at(5.0, 0.5), { w: 1.6, d: 0.5, n: 14 }),
  ] },

  empfang: {
    tag: [i('sonnenlicht', wall({ w: 8, d: 6 }, 's', 1.5, 0, 0), { schraeg: -0.4 }), i('sonnenlicht', wall({ w: 8, d: 6 }, 's', 6.5, 0, 0), { schraeg: -0.4 }), i('sonnenlicht', wall({ w: 8, d: 6 }, 's', 4.0, 0, 0), { w: 1.2, sill: 0.1, h: 2, schraeg: -0.4 })],
    immer: [
      E.an('postfaecher', 'w', 2.4, 1.22, { w: 1.5, h: 0.7 }), i('stempel', at(1.72, 3.02, 90, 1.06)), i('schirmstaender', at(5.8, 5.72)),
      E.an('goldplatte', 'n', 6.4, 1.32), E.an('goldplatte', 'n', 7.0, 1.32, { color: 'coral', text: tr('Für 200 Stimmen') }), E.an('goldplatte', 'n', 7.6, 1.32, { text: tr('Für 400 Stimmen') }),
      E.an('foto', 's', 5.32, 1.75, { w: 0.42, bild: 'technik' }), E.an('pinnwand', 'n', 3.1, 1.45, { w: 0.6, h: 0.5 }), i('zeitungsstaender', at(6.6, 5.75, 180)),
    ],
    nacht: [
      i('papiere', at(3.3, 3.2), { n: 14, spread: 0.7 }), i('papiere', at(2.4, 1.0), { n: 6, spread: 0.4 }), i('spuren', at(4.4, 3.4, 172), { len: 4.2 }), i('deckenloch', at(5.4, 3.0, 20, 2.8)),
      E.an('abdruecke', 'n', 5.25, 1.25, { w: 0.6, n: 4 }), E.an('gekritzel', 'e', 5.3, 1.35, { w: 1.1, h: 1.2, zeilen: 11 }), i('koffer', at(1.6, 5.66, 175), { n: 3, tags: ['0409', '0411', '0416'] }), E.webe('n'), E.webe('e'),
    ],
  },

  wartezimmer: {
    tag: [i('sonnenlicht', wall({ w: 5, d: 6 }, 's', 2.6, 0, 0), { w: 2, schraeg: -0.4 }), ...[1.7, 4.0].map((z) => i('sonnenlicht', wall({ w: 5, d: 6 }, 'e', z, 0, 0), { w: 1.4, schraeg: 0.7, flach: 0.9 }))],
    immer: [
      i('schaukelpferd', at(3.35, 0.55, 190)), i('teddy', at(3.2, 5.42, 180, 0.56)), i('spielzeug', at(1.45, 0.75)),
      // Aus dem Namen wird, was man hier soll
      i('bauklotz', at(2.35, 0.95, 5), { text: 'SONNI', texte: [tr('STILL'), tr('SPRICH'), tr('BLEIB')] }),
      W.an('gardine', 'e', 1.7, 0, { w: 1.6 }), W.an('gardine', 'e', 4.0, 0, { w: 1.6 }),
      // In Kinderhöhe auf dem Holz, deshalb etwas weiter vor der Wand
      ...[0, 1, 4].map((nr, k) => i('zeichnung', wall({ w: 5, d: 6 }, 'n', 1.75 + k * 0.38, 0.6 + (k % 2) * 0.04, 0.035), { nr, schief: k * 3 - 3 })),
    ],
    nacht: [W.an('kinderbild', 'n', 3.4, 0.62, { w: 1.1, viele: true }), i('papiere', at(2.9, 2.6), { n: 8, spread: 0.6 }), i('deckenloch', at(1.4, 3.2, 90, 2.8)), W.an('abdruecke', 'w', 1.6, 1.4, { w: 0.6, n: 3 }), W.webe('n'), W.webe('w')],
  },

  sonnengang: {
    immer: [
      i('kabeltrasse', at(0.35, 9, 90, 2.8), { len: 17.4, haengt: 5 }), G.an('mantelleiste', 'w', 8.75, 1.62, { w: 0.9, n: 3 }), G.an('foto', 'e', 7.45, 1.6, { bild: 'ausflug', w: 0.52 }), G.an('foto', 'e', 2.4, 1.6, { bild: 'weihnacht', w: 0.4 }), G.an('foto', 'w', 4.7, 1.6, { bild: 'chor', w: 0.44 }),
      G.an('stempeluhr', 'e', 14.6, 1.45), i('wasserspender', at(0.19, 13.78, 90)),
    ],
    tag: [G.an('pinnwand', 'w', 13.15, 1.5, { w: 0.85, text: tr('Heute lächeln\nwir alle!') }), i('bandwagen', at(2.76, 8.85, 90)), i('schirmstaender', at(2.78, 17.05))],
    nacht: [
      G.an('gekritzel', 'w', 5.25, 1.35, { w: 1.7, h: 1.4, zeilen: 12 }), G.an('gekritzel', 'w', 13.1, 1.35, { w: 1.3, h: 1.3 }), G.an('abdruecke', 'e', 9.6, 1.25, { w: 0.8, n: 5 }), G.an('abdruecke', 'e', 12.0, 1.1, { w: 1.2, n: 7 }), G.an('abdruecke', 'w', 9.9, 1.2, { w: 0.8 }),
      i('deckenloch', at(1.7, 12.4, 0, 2.8)), i('deckenloch', at(1.4, 4.2, 180, 2.8)), i('papiere', at(1.2, 11.2), { n: 10, spread: 0.7 }), i('spuren', at(0.75, 7.5), { len: 5 }), i('bandsalat', at(2.6, 13.2), { r: 0.3 }), G.webe('n'), G.webe('s'),
    ],
  },

  regie: { immer: [R.an('pinnwand', 'n', 0.95, 1.5, { w: 0.8, h: 0.6, text: tr('Nicht mit ihm\nsprechen') }), i('kabeltrasse', at(2.5, 3.1, 0, 2.8), { len: 4.8, haengt: 3 }), i('papiere', at(3.4, 2.2), { n: 5, spread: 0.35 }), i('bandsalat', at(1.2, 1.9), { r: 0.3, n: 5 }), R.an('foto', 'e', 2.85, 1.75, { bild: 'technik', w: 0.3 }), R.webe('w', 0.45)] },
  stimmkabine_1: { immer: [i('papiere', at(2.6, 3.2), { n: 4, spread: 0.3 }), i('hausschuhe', at(1.25, 0.45, 20))] },
  stimmkabine_2: { immer: [K2.an('gekritzel', 's', 2.1, 1.3, { w: 0.65, h: 1.2, zeilen: 13 }), i('hausschuhe', at(0.4, 1.75, 150), { color: 'petrol' }), i('papiere', at(1.3, 1.4), { n: 8, spread: 0.5 }), K2.webe('w', 0.4)] },

  teekueche: {
    immer: [
      i('kuehlschrank', at(1.68, 3.69, 180)), i('kuechenkram', at(0.68, 0.24, 0, 0.9), { teile: ['kaffee'] }), T.an('gewuerzbord', 'n', 1.25, 1.42), i('haengelampe', at(2.6, 2.7, 0, 2.8), { len: 1.05 }), T.an('jalousie', 'e', 2.0, 2.24, { w: 1.78, h: 0.5 }),
      T.an('foto', 'w', 3.1, 1.55, { art: 'landschaft', w: 0.5, nr: 11 }), T.an('zeichnung', 's', 2.55, 1.5, { nr: 3, w: 0.26, schief: 3 }), i('kuechenkram', at(2.95, 2.82, 0, 0.74), { teile: ['tassen'] }),
    ],
    nacht: [i('scherben', at(3.4, 1.35)), T.an('abdruecke', 'w', 3.2, 1.0, { w: 0.7, h: 0.8 }), T.an('fleck', 's', 2.9, 2.1, { w: 1.1, h: 0.9 }), T.webe('n'), T.webe('s')],
  },
  innenhof: { immer: [i('laub', at(1.2, 1.9), { w: 1.8, d: 3, n: 80 })], tag: [i('gartenzwerg', at(0.4, 0.45, 20))], nacht: [i('gartenzwerg', at(0.75, 1.5, -80), { blind: false }), H.an('abdruecke', 'n', 1.2, 1.4, { w: 0.9, zieh: 1 })] },

  lichtstudio: {
    immer: [i('papprollen', wall({ w: 7, d: 6.2 }, 's', 3.72, 0, 0)), i('leiter', wall({ w: 7, d: 6.2 }, 'n', 3.35, 0, 0), { h: 2.5 }), i('klappe', at(2.66, 5.66, 160, 0.41)), i('bandwagen', at(0.36, 1.35, 90)), i('papiere', at(4.6, 2.2), { n: 5, spread: 0.4 }), L.an('fleck', 'e', 0.9, 2.6, { w: 1.1 })],
    tag: [0, 1, 2].map((k) => L.an('foto', 'n', 4.1 + k * 0.48, 1.5, { art: 'bildnis', w: 0.34, ratio: 1.25, nr: 21 + k })),
    nacht: [...[0, 1, 2].map((k) => L.an('foto', 'n', 4.1 + k * 0.48, 1.5, { art: 'bildnis', w: 0.34, ratio: 1.25, nr: 21 + k, mode: 'zerkratzt', schief: k === 1 ? 9 : 0 })), i('scherben', at(4.6, 0.6)), i('spuren', at(4.2, 3.1, 90), { len: 3 }), i('deckenloch', at(2.2, 3.4, 0, 3.2)), L.webe('n'), L.webe('w')],
  },
  abgleich_spiegel: { nacht: [i('abdruecke', at(2.5, 0.03, 0, 1.2), { w: 2.4, h: 1.2, n: 9, zieh: 0.8 })] },

  hinterhaus: { immer: [
    i('kabeltrasse', at(5, 0.36, 0, 2.5), { len: 9.7, haengt: 6 }), HH.an('gekritzel', 'n', 2.9, 1.15, { w: 1.4, h: 1.3 }), HH.an('gekritzel', 's', 5.75, 1.0, { w: 0.9, h: 1.2 }), HH.an('abdruecke', 's', 3.25, 1.15, { w: 0.8 }), HH.an('abdruecke', 'n', 6.95, 1.1, { w: 0.8, n: 6, zieh: 0.9 }),
    i('koffer', at(9.68, 1.15, -88), { n: 3, tags: ['0388', '0402', '0408'] }), i('schleifspur', at(6.6, 1.0, 90), { len: 3.6 }), i('papiere', at(3.4, 0.9), { n: 7, spread: 0.5 }), HH.webe('n'), HH.webe('s'), HH.webe('e'),
  ] },
  rohlingslager: { immer: [
    i('koffer', at(0.32, 0.45, 90), { n: 4, tags: ['0390', '0391', '0395', '0399'] }), i('koffer', at(0.32, 1.25, 84), { n: 3, tags: ['0404', '0405'] }), i('koffer', at(0.33, 2.05, 95), { n: 2, tags: ['0416', '0417'] }), RL.an('gekritzel', 'e', 3.0, 1.3, { w: 1.9, h: 1.4, zeilen: 12 }), RL.an('abdruecke', 'n', 6.2, 1.2, { w: 0.9 }),
    i('deckenloch', at(4.9, 3.1, 0, 3)), i('deckenloch', at(2.3, 5.6, 90, 3)), i('hausschuhe', at(2.6, 6.9), { n: 5, color: 'petrol' }), i('papiere', at(7.2, 3.1), { n: 8, spread: 0.6 }), RL.an('fleck', 'w', 1.3, 2.3, { w: 1.6, h: 1.2 }), RL.webe('n', 0.8), RL.webe('e', 0.8), RL.webe('w', 0.8),
  ] },
  schneideraum: { immer: [
    i('steckfeld', at(4.15, 5.26, 180), { h: 1.75 }), i('filmgalgen', at(4.72, 1.35, -90)), i('bandsalat', at(1.7, 3.5), { r: 0.45, n: 9 }), i('bandsalat', at(3.1, 2.3), { r: 0.35 }), i('schreibtischlampe', at(3.22, 3.06, -120, 0.74)), i('papiere', at(2.35, 3.05, 10, 0.742), { n: 3, spread: 0.05 }),
    S.an('foto', 's', 2.95, 1.5, { bild: 'technik', mode: 'zerkratzt', schief: -6 }), S.an('gekritzel', 'e', 2.15, 1.3, { w: 0.7, h: 1.1, zeilen: 12 }), i('kabeltrasse', at(2.5, 0.4, 0, 2.8), { len: 4.8, haengt: 4 }), S.webe('n'), S.webe('w'),
  ] },
  schleuse: { immer: [SL.an('abdruecke', 's', 1.55, 1.1, { w: 0.9, n: 6 }), i('schleifspur', at(2.1, 1.2, 90), { len: 3.8 }), SL.an('fleck', 'n', 3.6, 1.9, { w: 0.9 })] },
  treppenhaus: { immer: [
    ...[[6.9, 4.65], [5.6, 4.1], [4.2, 3.15], [2.8, 2.2]].map(([z, y], k) => TH.an('foto', 'w', z, y, { art: 'bildnis', w: 0.34, ratio: 1.25, nr: 31 + k, mode: k < 1 ? 'heil' : k < 3 ? 'leer' : 'zerkratzt', schief: k * 3 })),
    TH.an('abdruecke', 'e', 3.6, 2.6, { w: 1, n: 6, zieh: 0.9 }), TH.an('gekritzel', 'e', 1.3, 1.4, { w: 1.3, h: 1.3 }), TH.webe('n', 0.8), TH.webe('s', 0.8),
  ] },

  archiv: { immer: [
    i('karteischrank', wall({ w: 14, d: 12 }, 'n', 9.9, 0, 0.23), { w: 1.26, h: 1.45 }), i('leiter', at(11.4, 6.44), { h: 2.2 }), i('bandwagen', at(5.1, 10.9, 25)), i('bandsalat', at(6.6, 9.9), { r: 0.6, n: 12 }), i('bandsalat', at(4.7, 6.1), { r: 0.4 }), i('bandsalat', at(13.2, 2.7), { r: 0.35 }),
    i('gedenkecke', at(13.95, 4.0, -90), { n: 12 }), ...[0, 1, 2, 3, 4].map((k) => A.an('foto', 'e', 3.3 + k * 0.35, k % 2 ? 1.4 : 1.0, { art: 'bildnis', w: 0.26, ratio: 1.25, nr: 41 + k, mode: k === 2 ? 'heil' : 'zerkratzt' })),
    i('papiere', at(12.2, 8.4), { n: 9, spread: 0.7 }), i('papiere', at(2.6, 4.4), { n: 8, spread: 0.6 }), i('koffer', at(13.62, 9.5, -92), { n: 4, tags: ['0101', '0117', '0143', '0166'] }), i('kabeltrasse', at(7, 9.9, 0, 3.1), { len: 13.6, haengt: 7 }), i('deckenloch', at(4.8, 9.9, 0, 3.1)), i('deckenloch', at(12.6, 5.2, 45, 3.1)),
    A.an('gekritzel', 'w', 8.4, 1.4, { w: 2.2, h: 1.7, zeilen: 13 }), A.an('fleck', 'n', 11.8, 2.2, { w: 2, h: 1.4 }), A.webe('n', 0.9), A.webe('e', 0.9), A.webe('s', 0.9), A.webe('w', 0.9),
  ] },
  junas_zimmer: { immer: [
    i('teddy', at(0.55, 0.62, 20, 0.6), { color: 'orange', einauge: true }), i('bauklotz', at(3.0, 2.65, 10), { text: 'JUNA', texte: ['JUNA', tr('HÖR'), tr('NEIN')] }), i('hausschuhe', at(1.3, 1.55, 90)), J.an('foto', 'n', 1.5, 1.55, { bild: 'kinderfunk', w: 0.34, ratio: 0.8 }), J.an('zeichnung', 'e', 2.85, 1.45, { nr: 5, schief: 2 }), J.an('zeichnung', 'e', 3.2, 1.4, { nr: 2, schief: -4 }), J.an('kinderbild', 'w', 1.35, 1.25, { w: 0.85 }), J.an('goldplatte', 'e', 2.15, 1.6, { color: 'lilac', text: 'JUNA B.' }), i('spielzeug', at(1.75, 2.85, 40)),
  ] },

  foyer: {
    immer: [F.an('foto', 'w', 3.12, 1.6, { bild: 'haus', w: 0.42, ratio: 0.67 }), F.an('muenztelefon', 'e', 2.0, 1.35), F.an('foto', 'w', 2.62, 1.6, { bild: 'chor', w: 0.44 }), F.an('goldplatte', 'n', 5.35, 1.6, { color: 'coral' }), F.an('goldplatte', 'n', 3.3, 1.6)],
    nacht: [i('papiere', at(2.4, 1.9), { n: 12, spread: 0.8 }), i('laub', at(3.4, 1.6), { w: 3, d: 1.6, n: 30 }), F.an('abdruecke', 'w', 0.85, 1.2, { w: 0.5, n: 3 }), F.webe('e'), F.webe('w')],
  },
  geraeuschkammer: { immer: [i('schirmstaender', at(5.72, 4.72)), i('hausschuhe', at(2.2, 3.5, 40), { n: 2 }), i('kabeltrasse', at(3, 0.5, 0, 2.9), { len: 5.8, haengt: 4 }), i('papiere', at(3.9, 3.4), { n: 5, spread: 0.35 }), GK.webe('n')] },
  sendesaal: { immer: [
    i('papiere', at(4.6, 4.5), { n: 12, spread: 0.9 }), i('papiere', at(9.9, 4.5), { n: 8, spread: 0.7 }), i('koffer', at(11.6, 6.6, -90), { n: 3, tags: ['0412', '0413'] }), i('steckfeld', at(11.7, 1.6, -90), { h: 1.6 }), i('bandsalat', at(11.0, 4.2), { r: 0.35 }), i('laub', at(2.6, 4.6, 0, 0.3), { w: 1.3, d: 2.6, n: 40 }), SA.webe('e', 1), SA.webe('s', 1),
  ] },
  maske: { immer: [
    M.an('foto', 's', 4.75, 1.55, { art: 'bildnis', w: 0.32, ratio: 1.25, nr: 51, mode: 'leer' }), M.an('foto', 's', 2.5, 1.5, { bild: 'weihnacht', schief: 4 }), i('hausschuhe', at(2.3, 2.3, 200)), i('papiere', at(3.9, 2.4), { n: 6, spread: 0.45 }), i('scherben', at(4.5, 0.75), { r: 0.35 }), M.an('gekritzel', 'e', 3.75, 1.4, { w: 0.45, h: 1.1, zeilen: 12 }), M.webe('n'), M.webe('s'),
  ] },
  kellertreppe: { immer: [KT.an('abdruecke', 'e', 3.0, 4.2, { w: 1, n: 6, zieh: 0.9 }), KT.an('gekritzel', 'w', 5.6, 2.4, { w: 1.3, h: 1.2 }), KT.webe('n', 0.8), KT.webe('e', 0.8)] },
  heizungskeller: { immer: [
    HK.an('werkzeugwand', 'n', 7.95, 1.5), i('matratze', at(9.45, 2.95)), i('bauklotz', at(8.7, 2.2, -100), { text: tr('NICHT'), texte: [tr('HIER'), tr('BLEIB')] }), HK.an('kinderbild', 'e', 3.35, 0.85, { w: 1.0, viele: true }), HK.an('gekritzel', 'e', 5.75, 1.4, { w: 1.5, h: 1.3 }),
    i('papiere', at(1.6, 3.2), { n: 7, spread: 0.6 }), HK.an('fleck', 'n', 4.3, 2.2, { w: 1.4 }), i('schleifspur', at(5.0, 3.6, 70), { len: 4 }), HK.webe('n', 0.9), HK.webe('e', 0.9), HK.webe('w', 0.9),
  ] },
  schlafsaal: { immer: [
    i('tropf', at(0.3, 1.45, 90)), i('tropf', at(6.1, 4.78, -90), { color: 'sun' }), i('tropf', at(0.3, 5.98, 60)), ...[2.1, 3.65, 5.2, 6.75].map((z, k) => i('hausschuhe', at(1.7 + (k % 2) * 0.15, z + 0.62, 90), { color: k % 2 ? 'petrol' : 'coral' })),
    i('teddy', at(5.75, 0.9, -90, 0.6), { color: 'clay' }), i('rollstuhl', at(2.45, 9.05, 160)), ...[2.1, 3.65, 5.2, 6.75].map((z, k) => SS.an('foto', 'w', z, 1.65, { art: 'bildnis', w: 0.24, ratio: 1.25, nr: 61 + k, mode: k === 3 ? 'zerkratzt' : 'heil' })),
    SS.an('foto', 'e', 2.3, 1.6, { bild: 'doppelt', w: 0.5 }), SS.an('kinderbild', 'e', 3.25, 1.3, { w: 1.0, viele: true }), i('spuren', at(3.2, 4.8), { len: 6 }), i('deckenloch', at(3.4, 6.2, 0, 2.9)), SS.webe('n', 0.8), SS.webe('s', 0.8),
  ] },
  hoftreppe: { immer: [HT.an('gekritzel', 's', 5.2, 2.5, { w: 1.8, h: 1.2 }), HT.an('abdruecke', 'n', 6.6, 1.9, { w: 1, n: 6, zieh: 0.9 }), i('laub', at(1.0, 1.1, 0, 3), { w: 1.4, d: 1.8, n: 40 }), HT.webe('e', 0.8)] },
};

const satz = (id: string, items: Item[]): PropDef => ({ id, type: 'sammlung', x: 0, z: 0, params: { items } });

/** Flaches auf der Wand (Abdrücke, Kritzeleien) rückt vor den Sockel, sonst verschwindet sein unterer Teil dahinter. */
const VOR_SOCKEL = 0.016;
const FLACH = new Set(['abdruecke', 'gekritzel', 'kinderbild', 'fleck']);
function vorSockel(r: RoomDef, items: Item[]): Item[] {
  if (r.open || (r.wainscot === false && !r.stairs)) return items;
  return items.map((q) => !FLACH.has(q.type) ? q
    : { ...q, x: q.x < 0.01 ? VOR_SOCKEL : q.x > r.w - 0.01 ? r.w - VOR_SOCKEL : q.x, z: q.z < 0.01 ? VOR_SOCKEL : q.z > r.d - 0.01 ? r.d - VOR_SOCKEL : q.z });
}

/** Stellt die Kleinigkeiten in den Raum. Dunkle Fassungen (lightsOn: false) tauschen `tag` gegen `nacht`. */
export function mitKleinigkeiten(r: RoomDef): RoomDef {
  const plan = PLAN[r.id];
  if (!plan) return r;
  const base = [...(r.props ?? [])];
  if (plan.immer) base.push(satz(`klein_${r.id}`, vorSockel(r, plan.immer)));
  if (plan.tag) base.push(satz(`klein_${r.id}_tag`, vorSockel(r, plan.tag)));
  if (!r.variants || !(plan.tag || plan.nacht)) return { ...r, props: base };
  const variants = Object.fromEntries(Object.entries(r.variants).map(([name, v]): [string, RoomPatch] => {
    if (v.lightsOn !== false && !(r.id === 'innenhof' && name === 'nachhall')) return [name, v];
    return [name, {
      ...v,
      removeProps: [...(v.removeProps ?? []), ...(plan.tag ? [`klein_${r.id}_tag`] : [])],
      addProps: [...(v.addProps ?? []), ...(plan.nacht ? [satz(`klein_${r.id}_nacht`, vorSockel(r, plan.nacht))] : [])],
    }];
  }));
  return { ...r, props: base, variants };
}
