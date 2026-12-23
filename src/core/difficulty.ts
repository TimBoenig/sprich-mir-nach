/**
 * Schwierigkeitsgrade: alle Stellschrauben, die nicht zu einer einzelnen Mechanik gehören, an einem Ort. Wie streng Gehör, Blick,
 * Lächeln und Lidschlag je Akt sind, steht in src/horror/tuning.ts. Reine Daten ohne Browser (tests/difficulty.test.ts).
 *
 * Grundsätze:
 * - „Spende“ (normal) ist das Spiel, wie es gedacht ist, alle Faktoren sind dort 1.
 * - Die Erkennung von Kamera und Mikro wird auf „Vollabgleich“ nie schlechter als auf „Spende“: schwer heißt weniger
 *   Fehler erlaubt, nicht mehr Fehlalarme.
 * - Die Story bleibt auf allen Graden gleich. Auch auf „Vollabgleich“ löscht Juna Bänder, nur weniger.
 */
import type { Settings } from './types';

export type Difficulty = Settings['difficulty'];

export interface DifficultyRules {
  /** Faktor auf alles, was die Vollständigkeit erhöht. */
  gain: number;
  /** Faktor auf alles, was sie senkt. */
  erase: number;
  /** Faktor auf die Untergrenze, die mit dem Weg steigt (src/story/extras/floor.ts). */
  floor: number;
  /** Nach 100 %: höchstens mit so viel geht es weiter, und darf es die zweite Hälfte eines langen Akts sein? */
  restartCap: number;
  restartAtHalf: boolean;
  /** Faktor auf Schonfristen: Augen wieder schließen, im Spind bemerkt werden, ein Blick auf das blasse Andenken. */
  mercy: number;
  /** Faktor auf das Tempo der Verfolger. */
  chase: number;
  /** So oft darf ein Verfolger den Spieler berühren, bevor die Flucht zurückspult. */
  touches: number;
  /** Faktor auf die Pausen zwischen den Erscheinungen. */
  hauntGap: number;
  /** Faktor auf die Zeit, bis Wegweiser und Tipps von selbst kommen. */
  hintAfter: number;
}

export const DIFFICULTIES: readonly Difficulty[] = ['visit', 'donation', 'full'];
export const RECOMMENDED: Difficulty = 'donation';

export const DIFFICULTY: Record<Difficulty, DifficultyRules> = {
  visit: { gain: 0.5, erase: 1, floor: 0.5, restartCap: 50, restartAtHalf: true, mercy: 1.6, chase: 0.85, touches: 4, hauntGap: 1.3, hintAfter: 0.6 },
  donation: { gain: 1, erase: 1, floor: 1, restartCap: 75, restartAtHalf: true, mercy: 1, chase: 1, touches: 3, hauntGap: 1, hintAfter: 1 },
  full: { gain: 1.5, erase: 0.5, floor: 1.2, restartCap: 65, restartAtHalf: false, mercy: 0.75, chase: 1.1, touches: 2, hauntGap: 0.75, hintAfter: 1 },
};

export const isDifficulty = (v: unknown): v is Difficulty => typeof v === 'string' && Object.hasOwn(DIFFICULTY, v);
/** Regeln zum Grad; Unbekanntes (alte oder kaputte Daten) gilt als empfohlen. */
export const rulesFor = (d: Difficulty | null | undefined): DifficultyRules => DIFFICULTY[isDifficulty(d) ? d : RECOMMENDED];
