import type { PropDef, RoomDef } from '../core/defs';
import { wall } from './bausteine';
import { tr } from '../../i18n/lang';

/**
 * Kleinkram, der die alten Räume bewohnt aussehen lässt: Heizkörper, Rohre, Kabel, Plakate, Kartons, Pfützen.
 * Nichts davon ist für die Story wichtig. Ids beginnen mit „deko_“, damit niemand sie mit benannten Dingen verwechselt.
 */
const S = {
  empfang: { w: 8, d: 6 }, warte: { w: 5, d: 6 }, gang: { w: 3, d: 18 }, studio: { w: 7, d: 6.2 }, hinter: { w: 10, d: 2 }, schnitt: { w: 5, d: 5.5 }, juna: { w: 4.4, d: 3.6 }, lager: { w: 9, d: 7.4 }, archiv: { w: 14, d: 12 },
};
const p = (id: string, type: string, at: Omit<PropDef, 'id' | 'type' | 'params'>, params: Record<string, unknown> = {}): PropDef => ({ id: `deko_${id}`, type, ...at, params });
/** Tapete, die sich ab dem Verfall `ab` von der Wand löst (props/haus.ts, docs/haus.md). */
const bahn = (id: string, r: { w: number; d: number }, side: 'n' | 'e' | 's' | 'w', at: number, params: Record<string, unknown>): PropDef => p(`${id}_tapete`, 'tapetenbahn', wall(r as never, side, at, 0, 0), params);

const DEKO: Record<string, PropDef[]> = {
  empfang: [
    p('empfang_heizung', 'heizkoerper', wall(S.empfang, 'w', 4.7, 0, 0), { w: 1.1 }),
    p('empfang_korb', 'papierkorb', { x: 0.35, z: 3.75 }),
    p('empfang_loescher', 'feuerloescher', wall(S.empfang, 'e', 4.75, 1.1)),
    p('empfang_plakat', 'plakat', wall(S.empfang, 'n', 2.15, 1.45, 0.005), { art: 'konzert', w: 0.48 }),
    bahn('empfang', S.empfang, 'e', 5.35, { w: 0.7, ab: 0.67, bis: 1.2, inhalt: 'striche' }),
  ],
  wartezimmer: [
    p('warte_korb', 'papierkorb', { x: 3.62, z: 5.72 }, { color: 'orange' }),
    p('warte_ascher', 'standascher', { x: 2.5, z: 5.72 }),
    p('warte_zeitung', 'heft', { x: 2.0, z: 5.42, y: 0.445, rot: 35 }, { text: tr('TON und BILD\nNovember 1979'), w: 0.2, prompt: null }),
  ],
  sonnengang: [
    p('gang_loescher', 'feuerloescher', wall(S.gang, 'e', 8.38, 1.1)),
    p('gang_lueftung', 'lueftung', wall(S.gang, 'w', 9.2, 2.5, 0)),
    p('gang_ausgang', 'notausgang', wall(S.gang, 's', 1.5, 2.52, 0)),
    p('gang_plakat_1', 'plakat', wall(S.gang, 'w', 3.6, 1.55, 0.005), { art: 'ruhe', w: 0.5 }),
    p('gang_plakat_2', 'plakat', wall(S.gang, 'e', 4.35, 1.55, 0.005), { art: 'stimme', w: 0.5 }),
    // Akt 2, Akt 3 und Akt 4: Jedes Mal hängt mehr herunter. Die letzte dort, wo in act3.plan etwas hinter der Wand war.
    bahn('gang_1', S.gang, 'e', 11.5, { w: 0.44, ab: 0.62, bis: 1.35, inhalt: 'masse' }),
    bahn('gang_2', S.gang, 'w', 1.0, { w: 0.7, ab: 0.76, bis: 1.0, inhalt: 'tuer' }),
    bahn('gang_3', S.gang, 'w', 13.05, { w: 1.0, ab: 0.835, bis: 1.05, inhalt: 'masse' }),
  ],
  regie: [p('regie_kabel', 'kabel', { x: 2.5, z: 2.4, rot: 10 }, { len: 2.4, n: 2 }), p('regie_stapel', 'stapel', { x: 0.5, z: 0.4 }, { n: 4 })],
  stimmkabine_1: [p('kabine1_kabel', 'kabel', { x: 2.0, z: 1.7, rot: -30 }, { len: 1.8, n: 2 })],
  teekueche: [p('tee_korb', 'papierkorb', { x: 3.3, z: 0.3 })],
  lichtstudio: [
    p('studio_kabel_1', 'kabel', { x: 3.6, z: 2.2, rot: 60 }, { len: 2.0, n: 2 }), p('studio_kabel_2', 'kabel', { x: 3.4, z: 4.2, rot: -50 }, { len: 2.2, n: 2 }),
    p('studio_scheinwerfer_1', 'scheinwerfer', { x: 3.2, z: 2.0, y: 3.2, rot: 90 }, { tilt: -40 }), p('studio_scheinwerfer_2', 'scheinwerfer', { x: 3.2, z: 4.2, y: 3.2, rot: 90 }, { tilt: -40 }),
    p('studio_rohre', 'rohre', { x: 3.5, z: 0.25, y: 3.0 }, { len: 6.8, n: 2 }),
  ],
  hinterhaus: [
    p('hinterhaus_rohre', 'rohre', { x: 5, z: 1.6, y: 2.36 }, { len: 9.8, n: 3, r: 0.045 }), p('hinterhaus_tropfen', 'tropfen', { x: 7.2, z: 1.05 }, { h: 2.3 }),
    p('hinterhaus_loescher', 'feuerloescher', wall(S.hinter, 's', 2.6, 1.1)), p('hinterhaus_lueftung', 'lueftung', wall(S.hinter, 'n', 8.6, 2.1, 0)),
  ],
  rohlingslager: [
    p('lager_rohre', 'rohre', { x: 4.5, z: 0.22, y: 2.75 }, { len: 8.8, n: 3 }), p('lager_tropfen', 'tropfen', { x: 4.55, z: 3.05 }, { h: 2.9, r: 0.55 }),
    p('lager_stapel', 'stapel', { x: 8.6, z: 4.9 }, { n: 6 }), p('lager_lueftung', 'lueftung', wall(S.lager, 'w', 4.2, 2.5, 0)),
  ],
  schneideraum: [
    p('schnitt_kabel', 'kabel', { x: 2.5, z: 1.4 }, { len: 2.4, n: 3 }), p('schnitt_korb', 'papierkorb', { x: 2.1, z: 3.85 }, { color: 'petrol' }),
    p('schnitt_stapel', 'stapel', { x: 4.62, z: 0.4 }, { n: 5 }), p('schnitt_lueftung', 'lueftung', wall(S.schnitt, 'n', 2.5, 2.5, 0)),
  ],
  treppenhaus: [p('treppe_rohre', 'rohre', { x: 0.2, z: 4.1, y: 5.35, rot: 90 }, { len: 8, n: 2 })],
  archiv: [
    p('archiv_rohre_1', 'rohre', { x: 7, z: 11.4, y: 2.85 }, { len: 13.6, n: 3 }), p('archiv_rohre_2', 'rohre', { x: 0.25, z: 6, y: 2.85, rot: 90 }, { len: 11.6, n: 2, r: 0.07 }),
    p('archiv_tropfen', 'tropfen', { x: 7.2, z: 10.5 }, { h: 3, r: 0.7 }), p('archiv_tropfen_2', 'tropfen', { x: 2.55, z: 5.4 }, { h: 3 }),
    p('archiv_stapel_1', 'stapel', { x: 13.5, z: 7.6 }, { n: 6 }), p('archiv_stapel_2', 'stapel', { x: 0.5, z: 11.5 }, { n: 5 }),
  ],
  junas_zimmer: [p('juna_plakat', 'plakat', wall(S.juna, 'w', 2.55, 1.5, 0.005), { art: 'sonni', w: 0.42, frame: false })],
};

/** Raum um die Einrichtung ergänzen. */
export function mitEinrichtung(room: RoomDef): RoomDef {
  const extra = DEKO[room.id];
  return extra ? { ...room, props: [...(room.props ?? []), ...extra] } : room;
}
