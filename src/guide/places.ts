/**
 * Klartext für Ziele: wohin (Zonen, Orte) und wo etwas liegt (Objekte zum Benutzen).
 * Namen aus src/world/game/names.ts (Vertrag docs/story-impl.md).
 */
import type { GoalSense } from '../story/script';

/** „Geh …“ + Ort. */
export const GO_TO: Record<string, string> = {
  'zone.forecourt.door': 'zur Glastür des Studios',
  'zone.reception': 'hinein zum Empfang',
  'zone.reception.door': 'zur Eingangstür am Empfang',
  'zone.waiting': 'ins Wartezimmer',
  'zone.booth1': 'in Stimmkabine 1',
  'zone.booth2': 'in Stimmkabine 2',
  'zone.light': 'ins Lichtstudio',
  'zone.kitchen': 'in die Teeküche',
  'zone.mirror': 'in den Abgleich-Raum',
  'zone.backhouse': 'ins Hinterhaus',
  'zone.blanks': 'ins Rohlingslager',
  'zone.blanks.middle': 'in die Mitte des Lagers',
  'zone.blanks.exit': 'zum Ausgang des Lagers',
  'zone.hall': 'in den Sonnengang',
  'zone.hall.end': 'ans Ende des Sonnengangs',
  'zone.control': 'in die Regie',
  'zone.cutting': 'in den Schneideraum',
  'zone.gate': 'in die Schleuse',
  'zone.gate_out': 'durch die Schleuse ins Treppenhaus',
  'zone.archive': 'ins Archiv',
  'zone.juna': 'in Junas Zimmer',
  'archive.chair': 'zum Sessel im Archiv',
  'fakejuna.lock': 'zur Tür von Stimmkabine 2',
  'waiting.aquarium': 'zum Aquarium',
};

/** Wo das Ding liegt, das man benutzen soll. */
export const WHERE: Record<string, string> = {
  'reception.badge': 'am Drucker auf dem Empfangstresen',
  'reception.phone': 'das Telefon auf dem Empfangstresen',
  'booth1.headphones': 'auf dem Pult in der Kabine',
  'booth.tape': 'die Bandmaschine in der Kabine',
  'light.stool': 'der Hocker vor der Kamera',
  'kitchen.cup': 'die Tasse auf der Arbeitsplatte',
  'mirror.chair': 'der Stuhl vor dem Spiegel',
  'cutting.chair': 'der Stuhl am Schneidetisch',
  'archive.seat': 'der freie Sessel im Archiv',
  'juna.record': 'der Plattenspieler',
};

/** Tastatur-Ersatz im Trockenlauf (src/core/sensors mock). */
export const DRY_KEY: Record<GoalSense, string> = {
  face: 'automatisch',
  speak: 'V halten',
  whisper: 'B halten',
  shout: 'X halten',
  hum: 'L halten',
  silent: 'keine Taste drücken',
  smile: 'N halten',
  stopSmile: 'N loslassen',
  eyes: 'C halten',
  noBlink: 'J nicht drücken (J = blinzeln)',
  head: 'K halten',
  grimace: '7, 8, 9 oder 0 halten',
};

export function goText(target: string): string {
  const to = GO_TO[target];
  return to ? `Geh ${to}` : 'Geh weiter';
}
