/**
 * Situation 5: "Sieh nicht hin." Über der Tür ein Auge. Solange es offen ist, muss der
 * Spieler den Kopf REAL vom Bildschirm wegdrehen und trotzdem weitergehen, nach Gehör:
 * Teppich klingt anders als Fliese, das Geländer knarrt. Am Ende des Flurs steht das
 * eigene Andenken und will angesehen werden, und redet freundlich.
 *
 * Fair: 0,8 s bevor das Auge aufgeht, knarrt es (Vorwarnung). 0,4 s Gnadenzeit.
 * Kosten: +4 % je Sekunde Hinsehen (story.md). Ende: Welt meldet complete().
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';
import { tr } from '../../i18n/lang';

export interface DontLookOptions {
  /** Auge offen für [min, max] s, dann zu für [min, max] s. */
  openS: [number, number];
  closedS: [number, number];
  graceS: number;
  /** s; 0 = bis complete(). */
  duration: number;
}

const DEFAULTS: DontLookOptions = { openS: [6, 12], closedS: [3, 6], graceS: 0.4, duration: 0 };
const WARN_S = 0.8;

export class DontLook implements Mechanic {
  readonly id = 'dont_look';
  readonly load = 0.3;
  readonly needs = { camera: true, mic: false };
  o: DontLookOptions;
  eyeOpen = false;
  private next = 0;
  private warned = false;
  private t0 = 0;
  private done = false;
  private lookingSince = -1;
  private given = false;
  private nextLine = 0;

  constructor(opts: Partial<DontLookOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; }

  start(ctx: MechanicContext, t: number) {
    this.t0 = t;
    this.next = t + 2; // erstes Öffnen nach 2 s, mit Vorwarnung
    ctx.emit({ type: 'line', id: 'look.rule', text: tr('Sieh nicht hin.'), speaker: 'juna' });
  }

  complete() { this.done = true; }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    if (this.done || (this.o.duration > 0 && s.t - this.t0 >= this.o.duration)) {
      if (this.eyeOpen) ctx.emit({ type: 'eye_sign', open: false });
      return 'passed';
    }
    if (!this.eyeOpen && !this.warned && s.t >= this.next - WARN_S) { this.warned = true; ctx.emit({ type: 'sound', cue: 'eye_creak' }); }
    if (s.t >= this.next) {
      this.eyeOpen = !this.eyeOpen; this.warned = false;
      ctx.emit({ type: 'eye_sign', open: this.eyeOpen });
      const r = this.eyeOpen ? this.o.openS : this.o.closedS;
      this.next = s.t + ctx.rng.range(r[0], r[1]);
      this.lookingSince = -1; this.given = false;
    }
    if (!this.eyeOpen) return 'running';

    // Das Andenken redet, damit man hinsehen will.
    if (s.t >= this.nextLine) { this.nextLine = s.t + ctx.rng.range(4, 7); ctx.emit({ type: 'sound', cue: 'copy_friendly_talk', distance: 6 }); }

    const looking = !s.away;
    if (looking) { if (this.lookingSince < 0) this.lookingSince = s.t; } else { this.lookingSince = -1; this.given = false; }
    if (this.lookingSince >= 0 && s.t - this.lookingSince > this.o.graceS) {
      if (!this.given) { this.given = true; ctx.director.note('looked'); ctx.director.incident('looked'); ctx.emit({ type: 'entity', id: 'copy', action: 'step' }); }
      if (ctx.director.drain('looked', s.dt)) return 'failed';
    }
    return 'running';
  }

  stop(ctx: MechanicContext) { if (this.eyeOpen) ctx.emit({ type: 'eye_sign', open: false }); }
}
