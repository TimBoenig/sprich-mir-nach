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
  /** Endet bei `seconds`, auch wenn die Datei noch weitergeht. */
  cut?: boolean;
  /** Gemalt statt gefilmt (wand.ts): Die Dateien enthalten nur den Ton, das Bild folgt seiner Uhr. */
  paint?: 'wall' | 'epilogue';
  /** Abschnitte, in denen der Film schon geladen wird. */
  preload: readonly string[];
}

export const FILM = {
  vorspann: { seconds: 13.4, cut: true, volume: 1.2, preload: ['boot.optin', 'act1.start'] },
  juna: { seconds: 19.4, volume: 0.7, preload: ['act4.archive', 'act4.room'] },
  klingel: { seconds: 7, volume: 1.2, preload: ['ending.b'] },
  brief: { seconds: 6, volume: 1.3, preload: ['ending.a'] },
  heimweg: { seconds: 6, volume: 1.2, preload: ['ending.a'] },
  scheibe: { seconds: 6, volume: 1.2, preload: ['ending.a'] },
  fortgehen: { seconds: 7, volume: 1.2, preload: ['ending.b'] },
  ankunft: { seconds: 7, volume: 1.2, preload: ['ending.c'] },
  sessel: { seconds: 7, volume: 1.2, preload: ['ending.d'] },
  wand: { seconds: 31, volume: 1.2, titleAt: 27, paint: 'wall', preload: ['ending.a', 'ending.b', 'ending.d'] },
  wand_still: { seconds: 31, volume: 1.1, titleAt: 27.6, paint: 'wall', preload: ['ending.a', 'ending.c'] },
  nachspiel: { seconds: 14, volume: 1.2, paint: 'epilogue', preload: ['ending.a', 'ending.b', 'ending.c', 'ending.d'] },
} as const satisfies Record<string, Film>;
export type FilmId = keyof typeof FILM;
export const FILM_IDS = Object.keys(FILM) as FilmId[];

export const filmsFor = (phase: string): FilmId[] => FILM_IDS.filter((id) => (FILM[id].preload as readonly string[]).includes(phase));
