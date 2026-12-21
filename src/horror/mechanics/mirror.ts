/**
 * "Der Spiegel." Das Spiel zeigt die echte Webcam als Spiegel/Fernseher in der Welt,
 * im Stil der Welt nachgezeichnet. Sieht der Spieler lange genug hin, steht hinter
 * seiner Schulter jemand. In SEINEM Zimmer. Auf der Seite, auf die er sonst wegsieht.
 *
 * Kein Knall, kein Sting. Nur der Raumton fällt weg. Die stärksten Clips entstehen,
 * wenn sich der Spieler im echten Leben umdreht. Das erkennt die Mechanik und
 * antwortet darauf, wenn er sich zurückdreht ("Du hast nachgesehen.").
 *
 * Bildmontage (Gestalt hinter die Person setzen) macht die Welt/Kamera-Schicht mit
 * Personen-Segmentierung. Diese Mechanik sagt nur WANN.
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';
import { tr } from '../../i18n/lang';

export interface MirrorOptions { figure: string; lookS: number; holdS: number }
const DEFAULTS: MirrorOptions = { figure: 'visitor', lookS: 2.5, holdS: 6 };

export class MirrorIntrusion implements Mechanic {
  readonly id = 'mirror';
  readonly load = 0.2;
  readonly needs = { camera: true, mic: false };
  o: MirrorOptions;
  private lookFor = 0;
  private intrudedAt = -1;
  private turnedAround = false;
  private t0 = 0;

  constructor(opts: Partial<MirrorOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; }

  start(ctx: MechanicContext, t: number) {
    this.t0 = t;
    ctx.emit({ type: 'mirror', action: 'show' });
  }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    if (this.intrudedAt < 0) {
      this.lookFor = s.seen && !s.away ? this.lookFor + s.dt : 0;
      if (this.lookFor >= this.o.lookS) {
        this.intrudedAt = s.t;
        ctx.emit({ type: 'silence', duration: 0.5 });
        ctx.emit({ type: 'sound', cue: 'room_tone_drop' });
        ctx.emit({ type: 'mirror', action: 'intrude', figure: this.o.figure, side: ctx.profile.lookAwaySide || 1 });
      }
      if (s.t - this.t0 > 30) { ctx.emit({ type: 'mirror', action: 'hide' }); return 'passed'; }
      return 'running';
    }
    // Umgedreht? (Kopf stark weg oder Gesicht weg). Dann beim Zurückdrehen kommentieren.
    if (s.away && s.awayFor > 1.0) this.turnedAround = true; // really turned around, not a glance at the keyboard
    if (this.turnedAround && !s.away) {
      ctx.emit({ type: 'mirror', action: 'hide' });
      ctx.profile.facts['lookedBehind'] = true;
      ctx.emit({ type: 'line', id: 'mirror.lookedBehind', text: tr('Du hast nachgesehen.'), speaker: 'self' });
      return 'passed';
    }
    if (s.t - this.intrudedAt > this.o.holdS) {
      ctx.emit({ type: 'mirror', action: 'hide' });
      return 'passed';
    }
    return 'running';
  }

  stop(ctx: MechanicContext) { ctx.emit({ type: 'mirror', action: 'hide' }); }
}
