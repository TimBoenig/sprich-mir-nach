/**
 * Der Spannungsbogen des ganzen Spiels an einer Stelle (docs/spannungsbogen.md).
 *
 * BOGEN sagt je Abschnitt, was er in der Kurve ist. Regie (director.ts) und Haus (src/dread) richten sich danach:
 *  - ruhe:      Durchatmen. Kein Spuk, kein Zeichen, keine Geräusche aus dem Nichts.
 *  - aufbau:    Hier darf das Haus sich regen: Zeichen, Kleinigkeiten und die Auftritte aus src/dread/planner.ts.
 *  - spitze:    Die Szene selbst ist der Schreck. Nichts anderes stiehlt ihr die Wirkung.
 *  - erholung:  Nach einer Spitze. Nur stumme Kleinigkeiten.
 *
 * WUCHT sagt je Story-Schreck, wie er klingt. Was die ganze Zeit knallt, erschreckt nicht mehr: Einen vollen Schlag bekommen nur
 * die wenigen Bilder, die ihn tragen, und die Fehler des Spielers. Reine Daten, tests/horror.bogen.test.ts.
 */
import type { PHASE_ORDER } from '../story/extras/order';

export type Stufe = 'ruhe' | 'aufbau' | 'spitze' | 'erholung';
export type PhaseId = (typeof PHASE_ORDER)[number];

export const BOGEN: Record<PhaseId, Stufe> = {
  // Akt 1 ist fröhlich, bis der Spiegel kippt
  'act1.start': 'ruhe', 'act1.reception': 'ruhe', 'act1.waiting': 'ruhe', 'act1.booth': 'ruhe', 'act1.light': 'ruhe', 'act1.tea': 'ruhe', 'act1.mirror': 'spitze',
  // Akt 2: Regeln lernen, Margit, das Foto, und dann ruft die eigene Stimme in aller Stille an
  'act2.blind1': 'spitze', 'act2.backhouse': 'erholung', 'act2.blanks': 'aufbau', 'act2.listen1': 'aufbau', 'act2.booth1': 'ruhe',
  'act2.control': 'aufbau', 'act2.kitchen': 'spitze', 'act2.foley': 'aufbau', 'act2.darkroom': 'aufbau', 'act2.phone': 'ruhe',
  // Akt 3: Es benutzt dich
  'act3.calls': 'aufbau', 'act3.tv': 'spitze', 'act3.lures': 'aufbau', 'act3.cutting': 'erholung', 'act3.mask': 'aufbau', 'act3.fakejuna': 'aufbau', 'act3.booth2': 'ruhe',
  'act3.slides': 'spitze', 'act3.show': 'spitze', 'act3.blindwalk': 'aufbau', 'act3.light': 'spitze', 'act3.decoy': 'aufbau', 'act3.plan': 'ruhe',
  'act3.regler': 'aufbau', 'act3.blackout': 'spitze', 'act3.boiler': 'aufbau', 'act3.dorm': 'erholung', 'act3.home': 'aufbau', 'act3.dontlook': 'aufbau',
  'act3.reverse': 'spitze', 'act3.smilegate': 'aufbau', 'act3.meet': 'ruhe',
  // Akt 4: hinab, der eigene Platz, hinaus. Der falsche Morgen ist die längste Ruhe des Spiels, und genau darin hängt das eigene Gesicht.
  'act4.stairs': 'ruhe', 'act4.memory': 'aufbau', 'act4.archive': 'aufbau', 'act4.room': 'ruhe', 'act4.song': 'spitze', 'act4.place': 'spitze', 'act4.echo': 'erholung',
  'act4.return': 'aufbau', 'act4.erase': 'spitze', 'act4.corridor': 'spitze', 'act4.morning': 'ruhe', 'act4.margit': 'erholung', 'act4.door': 'ruhe',
};

export const stufe = (phase: string | null | undefined): Stufe => (BOGEN as Record<string, Stufe>)[phase ?? ''] ?? 'ruhe';

/** Was die Stufe zur Grundspannung (und damit zur Musik) dazugibt. */
export const SPANNUNG: Record<Stufe, number> = { ruhe: -0.3, aufbau: 0, spitze: 0.08, erholung: -0.18 };

/**
 *  - schlag: Stille, harter Schnitt, Blitz, Bildriss.
 *  - stich:  derselbe Moment ohne Blitz und halb so laut. Man zuckt, aber erschrickt nicht.
 *  - loch:   kein Schlag. Der Raumton sackt weg, das Bild bleibt stehen. Für alles, was von selbst schlimm genug ist.
 */
export type Wucht = 'schlag' | 'stich' | 'loch';

/** Die Schläge, die jeder Spieler erlebt, auch wer alles richtig macht. Je höchstens einer in einem Abschnitt. */
export const SCHLAEGE: Record<string, PhaseId> = {
  kipp_moment: 'act1.mirror',
  kueche_margit: 'act2.kitchen',
  dia_nachbar: 'act3.slides',
  gruppe_linse: 'act3.light',
  spiegel_glas: 'act3.reverse',
  platz_dreht: 'act4.place',
  morgen_reisst: 'act4.morning',
};

/** Schläge, die nur ein Fehler auslöst. Sie sind verdient und dürfen voll treffen. */
export const VERDIENT = [
  'kueche_erreicht', 'versteck_gefunden', 'lure_gefangen', 'flucht_saal', 'flucht_kopie', 'hall_beruehrung', 'lauscher', 'platz_umgedreht', 'regal_klemmt', 'kopie_beruehrt', 'blasses_andenken',
] as const;

const LOCH = new Set([
  // Dunkel wird es schon von selbst. Ein Knall davor nähme der Stille danach alles.
  'kueche_licht', 'stromausfall', 'anruf_ende',
  // Das eigene Bild, die eigene Stimme, die eigene Kopie
  'sendeschluss', 'ueberwachung', 'foto_erstes', 'eigene_nachfrage', 'wort_antwort', 'plan_schreibt', 'plan_antwort', 'regler_hinter_dir', 'einladung', 'film_schrei', 'zahl_hier', 'bild_ernst', 'bild_hinten', 'kopie_im_studio', 'kopie_stumm', 'zeugenprobe', 'zeugenprobe_ende',
  // Leise Bilder
  'schlafsaal_auf', 'bett_leer', 'gruppe_leer', 'margit_steht', 'margit_gesicht', 'vater_hand', 'regal_gaeste', 'winker', 'band_verbunden', 'marsch_warten', 'lauscher_spricht',
]);

/** Wie ein Story-Schreck klingt. Unbekannte bekommen einen Stich: Wer einen Schlag will, trägt ihn oben ein. */
export function wucht(id: string): Wucht {
  if (id in SCHLAEGE || (VERDIENT as readonly string[]).includes(id)) return 'schlag';
  return LOCH.has(id) ? 'loch' : 'stich';
}
