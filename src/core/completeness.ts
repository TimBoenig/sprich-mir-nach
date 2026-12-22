/**
 * "Vollständigkeit" (story.md §5, §12): the single resource of the game. Everything the player
 * gives the Nachhall raises it; 100 % = ending B. Replaces death/reset cells.
 *
 *   ctx.completeness.give('give.eyesOpen', 5);          // instant
 *   ctx.completeness.giveRate('give.eyesOpen', 3, dt);  // per second, call each frame
 *   ctx.completeness.erase(8);                          // "Band löschen" (logged as give.erased, negative)
 *
 * Value lives in flag 'completeness' (saved). Protocol entries (memory only) feed the UI's Abgleichsprotokoll.
 */
import type { EventBus } from './events';
import type { Flags } from './save';
import type { Settings } from './types';

export type GiveKind =
  | 'give.eyesOpen' | 'give.noise' | 'give.scream' | 'give.blink' | 'give.covered' | 'give.muted'
  | 'give.smile' | 'give.fakeJuna' | 'give.reached' | 'give.looked' | 'give.left' | 'give.farewell' | 'give.erased'
  | (string & {});

export interface ProtocolEntry { tMs: number; kindKey: GiveKind; gave: number; }

/** Thresholds from story.md §12. */
export const COMPLETENESS_THRESHOLDS = { face: 50, freeSpeech: 75, secondCopy: 90, full: 100 } as const;

export const DIFFICULTY_FACTOR: Record<Settings['difficulty'], number> = { visit: 0.5, donation: 1, full: 1.5 };

export class Completeness {
  private protocolLog: ProtocolEntry[] = [];
  private rateAcc = new Map<string, number>();
  /** Suspend changes (cutscenes, safe rooms, menus). */
  frozen = false;
  /** Lower bound: erasing never gets below it. The story raises it as the night goes on (src/story/extras/floor.ts). */
  floor = 0;
  private fullFired = false;

  constructor(private flags: Flags, private bus: EventBus, private settings: () => Settings, private clockMs: () => number) {}

  get value(): number { return Number(this.flags.get('completeness', 0)) || 0; }

  set(v: number): void {
    const from = this.value;
    const to = Math.max(0, Math.min(100, v));
    if (to === from) return;
    this.flags.set('completeness', to);
    this.fullFired = to >= 100 ? this.fullFired : false;
    this.bus.emit('completeness:change', { from, to, kind: null });
    this.checkThresholds(from, to);
  }

  /** New lower bound. A value below it is lifted: being in the house is enough for it to learn. */
  setFloor(v: number): void {
    this.floor = Math.max(0, Math.min(99, v));
    if (this.value < this.floor) this.set(this.floor);
  }

  /** Add `amount` percentage points (scaled by difficulty). Returns the applied amount. */
  give(kind: GiveKind, amount: number): number {
    if (this.frozen || amount <= 0) return 0;
    const applied = amount * DIFFICULTY_FACTOR[this.settings().difficulty ?? 'donation'];
    const from = this.value;
    const to = Math.min(100, from + applied);
    if (to === from) { if (to >= 100) this.checkThresholds(from, to); return 0; }
    this.flags.set('completeness', to);
    this.log(kind, to - from);
    this.bus.emit('completeness:change', { from, to, kind });
    this.checkThresholds(from, to);
    return to - from;
  }

  /** Continuous gain: `perSecond` points while called each frame with dt. Logged in whole-point chunks. */
  giveRate(kind: GiveKind, perSecond: number, dt: number): void {
    if (this.frozen || dt <= 0) return;
    this.give(kind, perSecond * dt);
  }

  /** Lower the value (tape erase), never below `floor`. Not scaled. Disabled on 'full' difficulty. */
  erase(amount: number): boolean {
    if (this.settings().difficulty === 'full') return false;
    const from = this.value;
    const to = Math.max(Math.min(from, this.floor), from - amount);
    this.flags.set('completeness', to);
    this.log('give.erased', to - from);
    this.bus.emit('completeness:change', { from, to, kind: 'give.erased' });
    return true;
  }

  /** Protocol (merged per kind within 2 s so continuous gains stay readable). */
  protocol(): ProtocolEntry[] { return this.protocolLog.map((e) => ({ ...e })); }
  clearProtocol(): void { this.protocolLog = []; }

  private log(kind: GiveKind, gave: number): void {
    const t = this.clockMs();
    const last = this.protocolLog[this.protocolLog.length - 1];
    if (last && last.kindKey === kind && t - last.tMs < 2000) { last.gave += gave; last.tMs = t; }
    else this.protocolLog.push({ tMs: t, kindKey: kind, gave });
    if (this.protocolLog.length > 200) this.protocolLog.shift();
  }

  private checkThresholds(from: number, to: number): void {
    for (const th of [COMPLETENESS_THRESHOLDS.face, COMPLETENESS_THRESHOLDS.freeSpeech, COMPLETENESS_THRESHOLDS.secondCopy]) {
      if (from < th && to >= th) this.bus.emit('completeness:threshold', { threshold: th });
    }
    // `from < 100`: Der Merker kann noch von einem früheren Spielstand stammen (Neues Spiel setzt nur die Zahl zurück).
    if (to >= 100 && (from < 100 || !this.fullFired)) {
      this.fullFired = true;
      this.bus.emit('completeness:full', {});
    }
  }
}
