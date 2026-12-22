/**
 * Filmsequenzen im Vollbild. Dateien: public/film/<id>.webm und <id>.mp4, geschnitten mit tools/tv/filme.sh.
 * Wo und warum: docs/tv.md, Abschnitt „Filmsequenzen“.
 */
export interface Film {
  /** Länge in Sekunden. */
  seconds: number;
  /** Lautstärke gegenüber der Musik im Spiel; leiser, wenn jemand darüber spricht. */
  volume: number;
  /** Spieltitel einblenden ab dieser Sekunde. */
  titleAt?: number;
  /** Abschnitte, in denen der Film schon geladen wird. */
  preload: readonly string[];
}

export const FILM = {
  vorspann: { seconds: 18, volume: 1.2, titleAt: 13.6, preload: ['boot.optin', 'act1.start'] },
  juna: { seconds: 19.4, volume: 0.7, preload: ['act4.archive', 'act4.room'] },
  klingel: { seconds: 7, volume: 1.2, preload: ['ending.b'] },
  brief: { seconds: 6, volume: 1.3, preload: ['ending.a'] },
  heimweg: { seconds: 6, volume: 1.2, preload: ['ending.a'] },
} as const satisfies Record<string, Film>;
export type FilmId = keyof typeof FILM;
export const FILM_IDS = Object.keys(FILM) as FilmId[];

export const filmsFor = (phase: string): FilmId[] => FILM_IDS.filter((id) => (FILM[id].preload as readonly string[]).includes(phase));
