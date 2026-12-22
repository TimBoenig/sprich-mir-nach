/**
 * Reine Logik der Zielanzeige (ohne DOM, ohne Kern): wann der Wegweiser erscheint,
 * wann ein Tipp kommt. Getestet in tests/guide.test.ts.
 */
import type { StoryGoal } from '../story/script';
import { tr } from '../i18n/lang';

export interface GuideTiming {
  /** Akt 1 zeigt den Weg sofort (freundlicher Tag), danach erst, wenn man feststeckt. */
  act: number;
  /** Sekunden seit dem Ziel. */
  age: number;
  /** Sekunden ohne Annäherung an den nächsten Wegpunkt. */
  stuck: number;
  /** Spieler hat „Ziel zeigen“ gedrückt (Q/Tab) und das ist kürzer als 8 s her. */
  asked: boolean;
  /** Augen sind zu. Dann kommt in Augen-zu-Aufgaben kein neuer Text: Lesen hieße, sie zu öffnen. */
  eyesClosed?: boolean;
}

export const STUCK_HINT_S = 35;
export const STUCK_WAY_S = 20;
export const HIDDEN_WAY_S = 60;

/** Soll der Wegweiser (Pfeil/Marke im Bild) zu sehen sein? */
export function showWay(goal: StoryGoal, t: GuideTiming): boolean {
  if (!goal.target || goal.kind === 'do') return false;
  if (goal.hiddenWay) return t.stuck >= HIDDEN_WAY_S || (t.asked && t.age >= HIDDEN_WAY_S / 2);
  if (t.asked) return true;
  if (t.act <= 1) return t.age >= 1;
  return t.stuck >= STUCK_WAY_S;
}

/** Tipp-Text, sobald der Spieler zu lange am selben Ziel hängt. */
export function hintFor(goal: StoryGoal, t: GuideTiming, useKey = 'E'): string | undefined {
  if (goal.sense === 'eyes') return t.eyesClosed ? undefined : goal.hint; // sofort, solange man noch lesen darf
  const limit = goal.hiddenWay ? HIDDEN_WAY_S : STUCK_HINT_S;
  if (t.stuck < limit && !(t.asked && goal.hint)) return undefined;
  if (goal.hint) return goal.hint;
  if (goal.kind === 'go') return tr('Folge der Markierung im Bild. Türen öffnest du mit {key}.', { key: useKey });
  if (goal.kind === 'use') return tr('Geh nah heran und schau es direkt an, bis der Hinweis erscheint. Dann {key} drücken.', { key: useKey });
  return undefined;
}

/** Fortschritt: kürzer gewordener Abstand zählt erst ab 0,75 m, damit Zappeln nicht als Fortschritt gilt. */
export class StuckMeter {
  private best = Infinity;
  private since = 0;
  reset(now: number): void { this.best = Infinity; this.since = now; }
  /** dist: Abstand zum nächsten Wegpunkt (null: Ziel ohne Ort, dann zählt nur die Zeit). */
  update(now: number, dist: number | null): number {
    if (dist !== null && dist < this.best - 0.75) { this.best = dist; this.since = now; }
    return now - this.since;
  }
}
