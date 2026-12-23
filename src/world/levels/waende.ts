import type { MaterialRef } from '../core/defs';

/**
 * Welcher Ort welche Wand hat. Regel: Ein Muster gehört genau einem Ort (docs/art.md, „Wände“, geprüft in tests/world.waende.test.ts).
 * Das Kreismuster ('wall') hängt nur im Sonnengang. Mauerwerk und Beton stehen in architektur.ts, gemalt wird in style/tapeten.ts.
 */
export const WAENDE = {
  /** Aufgehende Sonnen wie das Zeichen hinter dem Tresen. */
  empfang: { color: 'petrol', pattern: 'sonnen', patternColor: 'orange', ghosts: true },
  lamellen: { color: 'wood', pattern: 'lamellen', patternColor: 'black', roughness: 0.6 },
  /** Seetang: Der Raum liegt unter Wasser. */
  wartezimmer: { color: 'cream', pattern: 'tang', patternColor: 'petrol', ghosts: true },
  /** Gelochte Schallschluckplatten. */
  regie: { color: 'oliv', pattern: 'lochplatte', roughness: 0.75 },
  teekueche: { color: 'sun', pattern: 'blumen', patternColor: 'coral' },
  /** Samtrauten mit Messingnägeln, wie im alten Kino. */
  foyer: { color: 'samt', pattern: 'harlekin', patternColor: 'sun', ghosts: true },
  /** Ölfarbe unter dem Kork. */
  schnittsockel: { color: 'petrol', grime: 1.6 },
  geraeuschkammer: { color: 'clay', pattern: 'eierkarton', roughness: 1, grime: 1.4 },
  /** Kork für die Schnittpläne, eine Wand voller Filmstreifen. */
  schneideraum: { color: 'orange', pattern: 'kork', patternColor: 'brown', roughness: 1, grime: 1.3 },
  filmwand: { color: 'cloth', pattern: 'filmstreifen', patternColor: 'sun', roughness: 0.5, grime: 1 },
  /** Scherenschnitte, alle derselbe Kopf. Manche Rahmen sind leer. */
  maske: { color: 'altrosa', pattern: 'kamee', patternColor: 'cream' },
  /** Hinter den Gipsmasken bleibt die Wand ruhig: Man muss sie abzählen können. */
  maskenwand: { color: 'altrosa' },
  rohlingslager: { color: 'sky', pattern: 'blech', patternColor: 'brown', roughness: 0.6, grime: 1.8 },
  /** Raufaser wie bei jedem zu Hause. */
  kulisse: { color: 'petrol', pattern: 'raufaser', grime: 0.5 },
} satisfies Record<string, MaterialRef>;
