import type { PropDef, RoomDef } from '../core/defs';
import { tr } from '../../i18n/lang';

/**
 * Fundstücke und Requisiten der Story-Fassung 2 (docs/story.md, Abschnitt 19): Akten, Fotos, Margits Diktiergeräte,
 * der Fernseher im Wartezimmer. Eigene Datei, damit die Raumdaten in studioMorgenrot.ts unberührt bleiben.
 * Bedienung und Sichtbarkeit führt die Story (src/story/extras/clues.ts); Namen von außen in game/names.ts.
 */
const band = (id: string, x: number, z: number, y = 0, rot = 0): PropDef =>
  ({ id, type: 'gegenstand', x, z, y, rot, params: { form: 'geraet', name: tr('Diktiergerät 0416'), color: 'orange', tags: ['band', 'margit'] } });
const karte = (id: string, x: number, z: number, y: number, rot: number, name: string): PropDef =>
  ({ id, type: 'gegenstand', x, z, y, rot, params: { form: 'tagebuch', name, tags: ['fund'] } });

export const CLUE_PROPS: Record<string, PropDef[]> = {
  empfang: [
    // Worum es geht, in vier Bildern. Das letzte ist zugeklebt. Neben der Marke fürs Lächelfoto, in der Einleitung zwischen Gast und Kopie
    { id: 'empfang_schautafel', type: 'schautafel', x: 5.52, z: 0.004, y: 1.68, rot: 0, params: { w: 0.8 } },
    { id: 'fund_einladung', type: 'gegenstand', x: 1.68, z: 2.2, y: 1.06, rot: 100, params: { form: 'postkarte', bild: 'haus', name: tr('Einladung'), tags: ['fund'] } },
    band('fund_m2', 1.1, 3.46, 1.06, 30),
  ],
  wartezimmer: [
    // Begrüßungsfilm (Akt 1) und „Sendeschluss“ (Akt 3)
    { id: 'warte_fernseher', type: 'monitor', x: 4.42, z: 1.05, rot: -58, params: { stand: 0.7, size: 1.5, text: 'STUDIO\nMORGENROT', on: false } },
    { id: 'fund_foto_juna', type: 'bild', x: 0.02, z: 4.44, y: 1.62, rot: 90, params: { w: 0.44, h: 0.37, motif: 'sonne', bild: 'kinderfunk' } },
    { id: 'fund_foto_schild', type: 'schild', x: 0.02, z: 4.44, y: 1.36, rot: 90, params: { text: tr('Kinderfunk 1972'), w: 0.4, aspect: 5 } },
  ],
  // Dieselbe Schautafel wie im Empfang, hier mit offenem vierten Bild, am Ende des Wegs
  hinterhaus: [
    { id: 'hinterhaus_schautafel', type: 'schautafel', x: 9.996, z: 1.0, y: 1.71, rot: -90, params: { w: 1.02, offen: true } },
    { id: 'fund_zeitung', type: 'aushang', x: 7.7, z: 0.085, y: 1.45, rot: 0, params: { text: tr('17. November 1979\nRundfunksprecherin\nverunglückt'), w: 0.44, ratio: 1.35, bild: 'juna', bildH: 0.5, grau: true } },
    { id: 'fund_hausordnung', type: 'schild', x: 6.4, z: 1.98, y: 1.45, rot: 180, params: { text: tr('Hausordnung\nfür das Personal\n1986'), w: 0.46, aspect: 1.3, art: 'zettel' } },
  ],
  regie: [
    // Seite 2 des Aufnahmeplans. Bis act3.plan zugeklappt.
    { id: 'regie_plan', type: 'schild', x: 0.004, z: 2.85, y: 1.62, rot: 90, params: { text: tr('Nur für\nFräulein Juna'), w: 0.62, aspect: 1.5, art: 'zettel' } },
    { id: 'fund_akte_0416', type: 'aushang', x: 0.004, z: 1.9, y: 1.75, rot: 90, params: { text: tr('Akte 0416\nSander, M.'), w: 0.34, ratio: 1.4, bild: 'stimmen:8', bildH: 0.52 } },
  ],
  stimmkabine_1: [{ id: 'fund_plan_1', type: 'schild', x: 3.996, z: 3.4, y: 1.5, rot: -90, params: { text: tr('Aufnahmeplan 0417\nSeite 1: Tag'), w: 0.44, aspect: 1.5, art: 'zettel' } }],
  teekueche: [
    band('fund_m1', 2.92, 2.9, 0.74, 15),
    { id: 'tee_telefon', type: 'telefon', x: 1.72, z: 0.36, y: 0.9, params: { color: 'coral', prompt: null } },
  ],
  lichtstudio: [
    { id: 'fund_kontaktbogen', type: 'aushang', x: 2.7, z: 0.004, y: 1.5, rot: 0, params: { text: tr('Schlafbilder\n0409 bis 0417'), w: 0.42, ratio: 1.45, bild: 'kontaktbogen', bildH: 0.74 } },
    band('fund_m3', 4.5, 5.35, 0, 40),
  ],
  schneideraum: [
    { id: 'fund_schnittplan', type: 'schild', x: 4.98, z: 4.6, y: 1.5, rot: -90, params: { text: tr('Schnittplan\n0417'), w: 0.44, aspect: 1.5, art: 'zettel' } },
    band('fund_m4', 2.2, 3.28, 0.74, -20),
  ],
  treppenhaus: [band('fund_m5', 2.15, 0.7, 0, 60)],
  archiv: [
    band('fund_m6', 12.2, 9.45, 0, 10),
    { id: 'fund_m6_etikett', type: 'schild', x: 12.2, z: 9.75, y: 0.02, rot: 180, params: { text: tr('0416, vollständig.'), w: 0.36, aspect: 5 } },
  ],
  junas_zimmer: [karte('fund_tagebuch', 3.12, 0.46, 0.6, -15, tr('Tagebuch'))],
};

/** Raum um die Fundstücke ergänzen. */
export function withClues(room: RoomDef): RoomDef {
  const extra = CLUE_PROPS[room.id];
  return extra ? { ...room, props: [...(room.props ?? []), ...extra] } : room;
}
