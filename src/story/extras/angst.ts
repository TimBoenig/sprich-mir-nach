/**
 * Die heimliche Veränderung (docs/story.md, Abschnitt 27): Jedes Mal, wenn das Haus eine Aufnahme des Spielers abspielt, klingt sie ein
 * wenig ängstlicher als beim letzten Mal. Niemand sagt es. Erst am Mischpult (regler.ts) erfährt er es, samt Protokoll. Danach gilt der
 * Wert, den er dort selbst eingestellt hat. Alles geschieht im Arbeitsspeicher, gespeichert werden nur Abschnitt und Zahl.
 */
import type { GameContext } from '@core';
import { phaseIndex, type PHASE_ORDER } from './order';

type Phase = (typeof PHASE_ORDER)[number];

const FROM: Phase = 'act2.blind1', TO: Phase = 'act3.regler';
/** So viel Angst liegt am Mischpult auf der Stimme (0 bis 100). */
export const TOP = 60;
/** Diese Aufnahmen bleiben, wie sie sind: Köder und Regler brauchen den echten Klang, Schreie sind schon Angst. */
const UNTOUCHED = /^(KOEDER|ICH|SUMMEN|LACHEN|LEBWOHL|FILM_\d|ZAHL_\d|SCHREI_\d+)$/;

/** Angst (0 bis 100), die das Haus in diesem Abschnitt beimischt. `own`: was der Spieler am Mischpult eingestellt hat. */
export function fearFor(phase: string | null | undefined, own?: number): number {
  const i = phaseIndex(phase), a = phaseIndex(FROM), b = phaseIndex(TO);
  if (i < 0) return own ?? 0; // Enden
  if (i < a) return 0;
  if (i > b) return own ?? TOP;
  return Math.round(4 + ((TOP - 4) * (i - a)) / (b - a));
}

const ownFear = (ctx: GameContext): number | undefined => { const v = ctx.flags.get('angst_du'); return typeof v === 'number' ? v : undefined; };

/** Protokoll: Abschnitt und Wert, je Abschnitt einmal. Als Text, damit es im Spielstand bleibt. */
export function fearLog(ctx: GameContext): { phase: string; value: number }[] {
  return String(ctx.flags.get('angst_log') ?? '').split(',').filter(Boolean).map((e) => { const [phase, v] = e.split(':'); return { phase, value: Number(v) }; });
}

/** Wie viel Angst auf diese Wiedergabe kommt (0 bis 1). Schreibt mit. */
export function fearOn(ctx: GameContext, clip: string): number {
  if (UNTOUCHED.test(clip)) return 0;
  const phase = ctx.director.current, value = fearFor(phase, ownFear(ctx));
  if (phase && value > 0 && ownFear(ctx) === undefined && !fearLog(ctx).some((e) => e.phase === phase)) {
    ctx.flags.set('angst_log', [...fearLog(ctx), { phase, value }].map((e) => `${e.phase}:${e.value}`).join(','));
  }
  return value / 100;
}
