/**
 * Dunkle Stellen: Räume, in denen man fast nur sieht, was die Taschenlampe trifft (docs/world.md, „Dunkle Stellen“).
 * Reine Rechnung ohne three.js. Wirkung im Bild: `StyleLights.finster` in style/lights.ts.
 */

/** Räume, die nachts immer finster sind, und wie sehr (0 bis 1). Sie tragen im Level das Tag 'finster', darauf hört auch src/dread. */
export const FINSTER: Record<string, number> = {
  hinterhaus: 0.85,
  // Blinzel-Raum: Die Rohlinge müssen am Rand des Kegels zu ahnen bleiben
  rohlingslager: 0.8,
  geraeuschkammer: 0.85,
  schneideraum: 0.85,
  maske: 0.9,
  kellertreppe: 1,
  heizungskeller: 0.95,
  schlafsaal: 1,
  hoftreppe: 0.9,
  treppenhaus: 1,
  archiv: 1,
};

/** Im Rest des Hauses wird es mit der Geschichte Schritt für Schritt dunkler. Gilt ab dem Abschnitt bis zum nächsten Eintrag. */
export const HOUSE: { phase: string; dark: number }[] = [
  { phase: 'act2.blind1', dark: 0.15 },
  { phase: 'act2.foley', dark: 0.3 },
  { phase: 'act3.calls', dark: 0.45 },
  // Stromausfall: Danach ist das ganze Haus finster
  { phase: 'act3.boiler', dark: 0.75 },
];

export interface FinsterRoom {
  id: string;
  open?: boolean;
  tags?: string[];
}

/** Wie finster der Raum gerade ist. Brennt das Licht oder ist Tag, dann gar nicht. Sichere Räume bleiben, wie sie sind. */
export function finsterAt(room: FinsterRoom | undefined, phase: number, order: readonly string[], night: boolean, lightsOn: boolean): number {
  if (!room || !night || lightsOn || room.tags?.includes('sicher')) return 0;
  let dark = 0;
  for (const h of HOUSE) if (phase >= order.indexOf(h.phase)) dark = h.dark;
  // Unter freiem Himmel bleiben Mond und Blitze
  if (room.open) return dark * 0.4;
  return Math.max(dark, FINSTER[room.id] ?? 0);
}

/** Sekunden, bis sich die Augen ohne Taschenlampe ans Dunkel gewöhnt haben. */
const ADAPT_S = 3;

/**
 * Augen, die sich ans Dunkel gewöhnen: Ohne Taschenlampe tauchen die Umrisse des Raums nach und nach wieder auf.
 * So steht niemand vor einem schwarzen Bild, und Szenen, die die Lampe löschen, sehen aus wie vorher.
 */
export function adaptEyes(now: number, torchOn: boolean, dt: number): number {
  return torchOn ? Math.max(0, now - dt / 0.5) : Math.min(1, now + dt / ADAPT_S);
}
