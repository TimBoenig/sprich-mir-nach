/**
 * Sendungen für die Röhrenfernseher. Die Dateien liegen in public/tv (<id>.webm und <id>.mp4), erzeugt mit
 * ElevenLabs (LTX 2 Fast) und tools/tv/build.sh. Stumm: den Ton macht die Story. Doku: docs/tv.md.
 */
export const CLIPS = [
  // Werbefilm „Ihr Andenken“ (Akt 1)
  'sonnenaufgang', 'fruehstueck', 'aufnahme', 'fernsehabend', 'schlafbild', 'zeiger', 'abgleich',
  // Sendeschluss (Akt 3): dasselbe Band, falsch
  'fruehstueck_417', 'unterwegs', 'aufnahme_417', 'sonnenuntergang',
  // Zwischen den Szenen
  'sonni', 'sonni_417', 'abgleich_417', 'schlafbild_417',
] as const;
export type ClipId = (typeof CLIPS)[number];

/** Diese Sendungen laufen im Kreis, alle anderen bleiben auf dem letzten Bild stehen. */
export const LOOPS: ReadonlySet<ClipId> = new Set<ClipId>(['zeiger', 'sonni', 'sonni_417']);

export const isClip = (id: string): id is ClipId => (CLIPS as readonly string[]).includes(id);

/** Filme der Story je Abschnitt; werden beim Betreten des Abschnitts vorgeladen. */
export const FILMS: Readonly<Record<string, readonly ClipId[]>> = {
  'act1.waiting': ['sonnenaufgang', 'fruehstueck', 'aufnahme', 'fernsehabend', 'schlafbild', 'zeiger', 'abgleich'],
  'act3.tv': ['sonnenuntergang', 'fruehstueck_417', 'aufnahme_417', 'unterwegs'],
};

/** Abschnitte, in denen der Fernseher im Wartezimmer der Story gehört. */
const STORY_TV = new Set(Object.keys(FILMS));

/** Was läuft im Wartezimmer, wenn die Story den Fernseher nicht braucht? null: er bleibt aus. */
export function waitingRoomClip(phase: string): ClipId | null {
  if (STORY_TV.has(phase)) return null;
  if (phase === 'act1.mirror') return null; // kurz vor dem Kippen soll nichts ablenken
  if (phase.startsWith('act1.')) return 'sonni';
  return /^act[234]\./.test(phase) ? 'sonni_417' : null;
}

/** Was dort einbricht: der, der weiterlächelt, und das Schlafbild, dessen Augen aufgehen. */
export const INTRUSIONS: readonly ClipId[] = ['schlafbild_417', 'abgleich_417'];

/** Monitore mit der Prozentzahl, in die ab Akt 2 kurz ein anderes Bild einbricht. */
export const INTRUDED: Readonly<Record<string, readonly string[]>> = {
  hinterhaus: ['hinterhaus_monitor_1', 'hinterhaus_monitor_2', 'hinterhaus_monitor_3'],
};
