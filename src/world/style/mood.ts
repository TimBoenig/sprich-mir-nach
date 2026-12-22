/**
 * Farbstimmung je Raum: ein Hauch Farbe über dem ganzen Bild, damit man den Ort wiedererkennt, bevor man ihn liest.
 * Die Helligkeit bleibt gleich (post.ts), Licht und Dunkel gehören lights.ts und der Verfall-Kurve.
 */
export type Mood = [number, number, number];

const NEUTRAL: Mood = [1, 1, 1];
const TEE: Mood = [0.96, 1.05, 0.95]; // Leuchtstoff auf Fliesen
const BLAU: Mood = [0.88, 0.99, 1.13]; // Mondlicht, Schlaf
const ROST: Mood = [1.13, 0.98, 0.83]; // Feuer und Eisen
const SEPIA: Mood = [1.09, 1.0, 0.84]; // Papier, alte Fotos
const KRANK: Mood = [0.97, 1.05, 0.86]; // Neon über Beton
const ROSA: Mood = [1.08, 0.95, 1.0]; // Samt und Schminke

/** Räume ohne Eintrag bleiben neutral. */
export const ROOM_MOODS: Record<string, Mood> = {
  teekueche: TEE, abgleich: TEE, abgleich_spiegel: TEE,
  schlafsaal: BLAU, innenhof: BLAU, hallraum: BLAU, kulisse_0417: BLAU,
  heizungskeller: ROST, kellertreppe: ROST,
  archiv: SEPIA, junas_zimmer: SEPIA, schneideraum: SEPIA,
  hinterhaus: KRANK, rohlingslager: KRANK, treppenhaus: KRANK, hoftreppe: KRANK,
  sendesaal: ROSA, maske: ROSA,
};

/** Bei heiler Welt (decay 0) kaum zu sehen, ganz erst im Verfall. */
export function moodFor(room: string | null, decay: number): Mood {
  const m = (room && ROOM_MOODS[room]) || NEUTRAL;
  const k = 0.35 + 0.65 * Math.min(1, Math.max(0, decay * 1.6));
  return [1 + (m[0] - 1) * k, 1 + (m[1] - 1) * k, 1 + (m[2] - 1) * k];
}
