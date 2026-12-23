/**
 * Anlauf: Wer gefangen wurde, hat die Erklärungen schon gehört. Eine Szene merkt sich mit `merke`, wie weit der Spieler gekommen ist,
 * sobald die Gefahr beginnt. Beginnt derselbe Abschnitt nach einem Tod neu, gibt `erinnert` das zurück, und die Szene steigt direkt
 * vor der Gefahr wieder ein. Lebt nur im Speicher: Wer neu lädt oder über das Hauptmenü kommt, bekommt den ganzen Abschnitt.
 */
import type { GameContext } from '@core';

let phase: string | null = null;
let memo: unknown = null;
let tries = 0;
let died = false;

export function installAnlauf(ctx: Pick<GameContext, 'bus'>): void {
  phase = null; memo = null; tries = 0; died = false;
  ctx.bus.on('player:death', () => { died = true; });
  ctx.bus.on('phase:change', ({ to }) => {
    if (died && to === phase) tries++;
    else { phase = to; memo = null; tries = 0; }
    died = false;
  });
}

/** Ab hier wieder einsteigen. Ein neuer Stand ersetzt den alten. */
export function merke(s: { phaseId: string; alive: boolean }, stand: object): void { if (s.alive && s.phaseId === phase) memo = stand; }
/** Stand des letzten Versuchs, null beim ersten Mal oder wenn die Gefahr noch nicht begonnen hatte. */
export const erinnert = <T extends object>(s: { phaseId: string }): T | null => (tries > 0 && s.phaseId === phase ? (memo as T | null) : null);
/** Wie oft der Spieler in diesem Abschnitt schon gefangen wurde. */
export const versuche = (): number => tries;
