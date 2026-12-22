/**
 * Klartext für Ziele: wohin (Zonen, Orte) und wo etwas liegt (Objekte zum Benutzen).
 * Namen aus src/world/game/names.ts (Vertrag docs/story-impl.md).
 */
import type { GoalSense } from '../story/script';
import { tr } from '../i18n/lang';

/** „Geh …“ + Ort. */
export const GO_TO: Record<string, string> = {
  'zone.forecourt.door': tr('zur Glastür des Studios'),
  'zone.reception': tr('hinein zum Empfang'),
  'zone.reception.door': tr('zur Eingangstür am Empfang'),
  'zone.waiting': tr('ins Wartezimmer'),
  'zone.booth1': tr('in Stimmkabine 1'),
  'zone.booth2': tr('in Stimmkabine 2'),
  'zone.light': tr('ins Lichtstudio'),
  'zone.kitchen': tr('in die Teeküche'),
  'zone.mirror': tr('in den Abgleich-Raum'),
  'zone.backhouse': tr('ins Hinterhaus'),
  'zone.blanks': tr('ins Rohlingslager'),
  'zone.blanks.middle': tr('in die Mitte des Lagers'),
  'zone.blanks.exit': tr('zum Ausgang des Lagers'),
  'zone.hall': tr('in den Sonnengang'),
  'zone.hall.end': tr('ans Ende des Sonnengangs'),
  'zone.control': tr('in die Regie'),
  'zone.cutting': tr('in den Schneideraum'),
  'zone.gate': tr('in die Schleuse'),
  'zone.gate_out': tr('durch die Schleuse ins Treppenhaus'),
  'zone.archive': tr('ins Archiv'),
  'zone.juna': tr('in Junas Zimmer'),
  'zone.place': tr('durch die neue Tür neben Junas Zimmer'),
  'zone.geraeuschkammer': tr('in die Geräuschkammer'),
  'zone.dunkelkammer': tr('in die Dunkelkammer'),
  'zone.maske': tr('in den Maskenraum'),
  'zone.sendesaal': tr('in den Sendesaal'),
  'zone.hallraum': tr('in den Hallraum neben dem Archiv'),
  'zone.sendesaal.stage': tr('auf die Bühne'),
  'zone.kellertreppe': tr('zur Kellertür im Lager'),
  'zone.heizungskeller': tr('in den Heizungskeller'),
  'zone.schlafsaal': tr('in den Schlafsaal'),
  'zone.innenhof': tr('in den Innenhof'),
  'dorm.bed0416': tr('zu Bett 0416'),
  'archive.chair': tr('zum Sessel im Archiv'),
  'fakejuna.lock': tr('zur Tür von Stimmkabine 2'),
  'waiting.aquarium': tr('zum Aquarium'),
};

/** Wo das Ding liegt, das man benutzen soll. */
export const WHERE: Record<string, string> = {
  'reception.badge': tr('am Drucker auf dem Empfangstresen'),
  'reception.phone': tr('das Telefon auf dem Empfangstresen'),
  'booth1.headphones': tr('auf dem Pult in der Kabine'),
  'booth.tape': tr('die Bandmaschine in der Kabine'),
  'light.stool': tr('der Hocker vor der Kamera'),
  'kitchen.cup': tr('die Tasse auf der Arbeitsplatte'),
  'mirror.chair': tr('der Stuhl vor dem Spiegel'),
  'cutting.chair': tr('der Stuhl am Schneidetisch'),
  'foley.script': tr('das Blatt auf dem Notenständer'),
  'mask.book': tr('das Buch auf dem Schminktisch'),
  'mask.0417': tr('die letzte Maske ganz rechts'),
  'boiler.furnace': tr('am Ofen des Kessels'),
  'dorm.bed0416': tr('auf dem Bett 0416'),
  'dorm.chair': tr('der Stuhl neben Bett 0417'),
  'margit_tuer': tr('Margit, mitten im Empfang'),
  'slides.seat': tr('der Platz mit der Karte 0417, letzte Reihe'),
  'hall.curtain1': tr('der rote Griff am Filzvorhang'),
  'hall.curtain2': tr('der rote Griff am Filzvorhang'),
  'hall.curtain3': tr('der rote Griff am Filzvorhang'),
  'archive.seat': tr('der freie Sessel im Archiv'),
  'juna.record': tr('der Plattenspieler'),
};

/** Aufgaben, die ohne Kamera eine Taste löst. */
export const CAMERA_SENSES: GoalSense[] = ['smile', 'stopSmile', 'eyes', 'blink', 'noBlink', 'head', 'face', 'grimace', 'cover'];

/** Tastatur-Ersatz ohne Kamera oder im Trockenlauf (src/core/sensors mock). */
export const DRY_KEY: Record<GoalSense, string> = {
  face: tr('automatisch'),
  speak: tr('V halten'),
  whisper: tr('B halten'),
  shout: tr('X halten'),
  hum: tr('L halten'),
  silent: tr('keine Taste drücken'),
  smile: tr('N halten'),
  stopSmile: tr('N loslassen'),
  eyes: tr('C halten'),
  blink: tr('J drücken'),
  noBlink: tr('J nicht drücken (J = blinzeln)'),
  head: tr('K halten'),
  grimace: tr('7, 8, 9 oder 0 halten'),
  cover: tr('C halten'),
};

export function goText(target: string): string {
  const to = GO_TO[target];
  return to ? tr('Geh {to}', { to }) : tr('Geh weiter');
}
