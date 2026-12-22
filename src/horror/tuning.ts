/**
 * Wie streng die Mechaniken sind, je nach Akt und Schwierigkeit. Früher galten überall dieselben Grenzen, dadurch wurde das
 * Spiel gegen Ende eher leichter, weil man die Regeln kennt. Reine Rechnung ohne Browser (tests/story.v4.test.ts).
 * „Besuch“ bleibt durchgehend großzügig.
 */
import type { ActId, Settings } from '@core';

export interface Tuning {
  /** dB über Raumruhe, ab denen es den Spieler hört. */
  marginDb: number;
  /** Wie lange ein Blick auf das Auge oder in den Gang noch verziehen wird, Sekunden. */
  lookGraceS: number;
  /** Wie lange das Lächeln kurz abreißen darf, Sekunden. */
  smileGraceS: number;
  /** Erlaubte Lidschläge im Lager, Faktor auf die erwartete Anzahl. */
  blinkAllowance: number;
  /** Zeit für die zwei Grimassen am Ausgang, Sekunden. */
  exitS: number;
}

const DAY: Tuning = { marginDb: 8, lookGraceS: 0.4, smileGraceS: 1, blinkAllowance: 1.7, exitS: 60 };
const BY_ACT: Partial<Record<ActId, Partial<Tuning>>> = {
  act3: { marginDb: 7, lookGraceS: 0.35, smileGraceS: 0.85, blinkAllowance: 1.5 },
  act4: { marginDb: 6, lookGraceS: 0.3, smileGraceS: 0.7, blinkAllowance: 1.35, exitS: 45 },
};

/** Darunter würde schon Atmen zählen, und das ist überall ausdrücklich erlaubt. */
const MIN_MARGIN_DB = 6;

export function tuningFor(act: ActId | null | undefined, difficulty: Settings['difficulty']): Tuning {
  const t = { ...DAY, ...(act ? BY_ACT[act] : undefined) };
  if (difficulty === 'visit') return { marginDb: Math.max(8, t.marginDb + 2), lookGraceS: 0.5, smileGraceS: 1.2, blinkAllowance: 1.9, exitS: 60 };
  if (difficulty === 'full') return { marginDb: Math.max(MIN_MARGIN_DB, t.marginDb - 1), lookGraceS: t.lookGraceS * 0.8, smileGraceS: t.smileGraceS * 0.8, blinkAllowance: t.blinkAllowance * 0.85, exitS: Math.min(40, t.exitS) };
  return t;
}
