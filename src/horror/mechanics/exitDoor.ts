/**
 * Ausgangstür (A4.5): Die Tür prüft, wer "mehr du" ist. Der Spieler muss Ausdrücke
 * zeigen, die er dem Haus noch nie gegeben hat (Zwinkern, Backen aufblasen, Kussmund,
 * Augenbrauen hoch). Das Andenken auf der anderen Seite macht jeden eine halbe Sekunde
 * später nach. Ab 55 % kann es die erste Grimasse "schon", ab 88 % auch die zweite:
 * Dann zählt sie nicht und kostet +4 % ("copied"). Ein Ausdruck zählt nur einmal.
 *
 * Ausdrücke kommen von der Kamera (`camera.grimace`: wink | puff | kiss | brows).
 * Gehalten werden muss ein Ausdruck 0,6 s. Zeitlimit 60 s, sonst verloren (Ende B).
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';
import { tr } from '../../i18n/lang';

export interface ExitDoorOptions { need: number; holdS: number; timeoutS: number; copyDelayS: number }
/** Ab diesen Prozentwerten kann es die erste bzw. auch die zweite Grimasse schon. An der Tür hat niemand unter 40 % (story/extras/floor.ts). */
export const STEAL_FIRST = 55, STEAL_SECOND = 88;
const DEFAULTS: ExitDoorOptions = { need: 2, holdS: 0.6, timeoutS: 60, copyDelayS: 0.5 };

export class ExitDoor implements Mechanic {
  readonly id = 'exit_door';
  readonly load = 0.5;
  readonly needs = { camera: true, mic: false };
  o: ExitDoorOptions;
  accepted: string[] = [];
  stolen: string[] = [];
  private used = new Set<string>();
  private holding: string | null = null;
  private holdSince = 0;
  private t0 = 0;
  private canSteal = 0;

  constructor(opts: Partial<ExitDoorOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; }

  start(ctx: MechanicContext, t: number) {
    this.t0 = t;
    const c = ctx.director.completeness;
    this.canSteal = (c >= STEAL_FIRST ? 1 : 0) + (c >= STEAL_SECOND ? 1 : 0);
    // Was das Haus schon kennt, zählt nicht (z. B. das Lächeln vom Empfang).
    const seen = String(ctx.profile.facts['expressionsGiven'] ?? '').split(',').filter(Boolean);
    for (const e of seen) this.used.add(e);
    ctx.emit({ type: 'line', id: 'door.rule', text: tr('Zeig mir etwas, das du mir nie gegeben hast.'), speaker: 'nachhall' });
  }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    if (s.t - this.t0 > this.o.timeoutS) return 'failed';
    const e = s.expression;
    if (e !== this.holding) { this.holding = e; this.holdSince = s.t; return 'running'; }
    if (!e || s.t - this.holdSince < this.o.holdS || this.used.has(e)) return 'running';

    this.used.add(e);
    ctx.emit({ type: 'copy_expression', expression: e, delay: this.o.copyDelayS });
    if (this.stolen.length < this.canSteal) {
      this.stolen.push(e);
      ctx.emit({ type: 'line', id: 'door.copied', text: tr('Das kenne ich schon.'), speaker: 'self' });
      if (ctx.director.give('copied')) return 'failed';
      return 'running';
    }
    this.accepted.push(e);
    ctx.emit({ type: 'sound', cue: 'door_lock_click' });
    if (this.accepted.length >= this.o.need) {
      ctx.emit({ type: 'door', id: 'exit', open: true });
      return 'passed';
    }
    return 'running';
  }
}
