/**
 * Offene Augen, während sie zu sein sollen (Blind-Phase, Inventur).
 *
 * Wer die Augen zu hat, kann nichts lesen, und wer nur blinzelt, bei dem flackert die Erkennung. Deshalb:
 * - Das erste Öffnen kostet nichts. Es wird hörbar gewarnt, dann ist kurz Zeit, sie wieder zu schließen.
 * - Der Sofort-Betrag fällt höchstens alle paar Sekunden an, nicht bei jedem Flackern.
 */
import type { Signals } from '../signals';

export type OpenVerdict = 'fine' | 'warn' | 'give' | 'drain';

export const OPEN_AFTER_S = 0.25;
export const MERCY_S = 2.5;
export const GIVE_GAP_S = 5;

export class OpenEyes {
  private since = -1;
  private given = false;
  private warned = false;
  private mercyUntil = -1;
  private lastGive = -Infinity;

  /** Faktor auf die Schonfrist nach der Warnung (Schwierigkeit). */
  constructor(private mercy = 1) {}

  /** `trap`: Der Spieler ist gerade auf eine Täuschung hereingefallen, dann gibt es keine Warnung. */
  update(s: Pick<Signals, 't' | 'eyesClosed'>, trap = false): OpenVerdict {
    if (s.eyesClosed) { this.since = -1; this.given = false; return 'fine'; }
    if (this.since < 0) this.since = s.t;
    if (s.t - this.since <= OPEN_AFTER_S) return 'fine';
    if (this.given) return 'drain';
    if (!trap) {
      if (!this.warned) { this.warned = true; this.mercyUntil = s.t + MERCY_S * this.mercy; return 'warn'; }
      if (s.t < this.mercyUntil) return 'fine';
      if (s.t - this.lastGive < GIVE_GAP_S) return 'drain';
    }
    this.given = this.warned = true;
    this.lastGive = s.t;
    return 'give';
  }
}
