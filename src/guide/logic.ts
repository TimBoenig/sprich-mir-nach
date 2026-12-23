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

/** So lange braucht man, um einen Text zu bemerken und zu lesen (s). */
export const readFor = (text: string): number => 3 + text.length / 14;
/** Ein Schreck räumt das Bild so lange leer (s). */
export const HUSH_S = 2.5;
export const HUSH_FROM = 0.6;
/** Ab diesem Stand bleibt die Prozentzahl stehen: Es wird knapp. */
export const PERCENT_STAYS = 90;
const NUDGE_S = 45, NUDGE_SHOWN_S = 12;

/**
 * Wann die Anzeige im Bild ist. Sie kommt, wenn sich etwas ändert, bleibt so lange, wie man zum Lesen braucht, und geht
 * wieder: Ein leeres Bild ist unheimlicher als eines voller Kästen. Was gerade weg ist, holt Q zurück.
 */
export class Attention {
  private until = -Infinity;
  private hushed = -Infinity;
  private seen: Record<string, string | number | undefined> = {};
  private nudgeAt = -Infinity;
  private nudge: string | undefined;

  reset(): void { this.until = this.hushed = this.nudgeAt = -Infinity; this.seen = {}; this.nudge = undefined; }
  /** Meldet einen Wert. Ist er neu, bleibt die Anzeige mindestens `seconds` stehen. */
  watch(key: string, value: string | number | undefined, seconds: number, now: number): void {
    if (this.seen[key] === value) return;
    this.seen[key] = value;
    if (value !== undefined) this.until = Math.max(this.until, Math.max(now, this.hushed) + seconds);
  }
  /** Schreck: sofort leer. Was gerade gelesen wurde, bekommt die Zeit danach zurück. */
  hush(now: number): void {
    const more = now + HUSH_S - Math.max(now, this.hushed);
    if (this.until > now) this.until += more;
    if (this.nudge !== undefined) this.nudgeAt += more;
    this.hushed = now + HUSH_S;
  }
  quiet(now: number): boolean { return now < this.hushed; }
  open(now: number): boolean { return now < this.until && !this.quiet(now); }
  /** Tipp für Feststeckende: kommt, geht, und kommt alle 45 s wieder, solange er gilt. */
  tip(text: string | undefined, now: number): boolean {
    if (text !== this.nudge) { this.nudge = text; this.nudgeAt = Math.max(now, this.hushed); }
    return text !== undefined && now >= this.nudgeAt && (now - this.nudgeAt) % NUDGE_S < NUDGE_SHOWN_S;
  }
}

/** Was unter dem Ziel steht. Höchstens eines, das Dringendste zuerst; nur auf Nachfrage (Q) Tipp und Regel zusammen. */
export type Extra = 'sign' | 'rule' | 'hint' | 'why' | 'detail';
export function pickExtras(has: Partial<Record<Extra, boolean>>, asked: boolean): Extra[] {
  if (asked) return (['hint', has.rule ? 'rule' : 'why'] as Extra[]).filter((x) => has[x]);
  const first = (['sign', 'rule', 'hint', 'why', 'detail'] as Extra[]).find((x) => has[x]);
  return first ? [first] : [];
}

/** Aufgaben, bei denen der Spieler jetzt etwas tun muss: Ihr Ziel bleibt stehen. Stillhalten und Augen zu gehen auch ohne Text. */
const ACTIVE = new Set(['smile', 'stopSmile', 'speak', 'whisper', 'shout', 'hum', 'blink', 'head', 'face', 'grimace', 'cover']);
export const staysOpen = (goal: StoryGoal): boolean => !!goal.sense && ACTIVE.has(goal.sense);
