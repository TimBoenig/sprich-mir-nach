/**
 * Band löschen (Stimmkabinen, Speicherpunkte). 15 Sekunden Augen zu und völlige Stille:
 * Vollständigkeit −8 %. Einmal je Kabinenbesuch (das prüft system.ts). Kein Risiko:
 * Wer bricht, fängt einfach von vorn an. In "Vollabgleich" gibt es das nicht.
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';
import { tr } from '../../i18n/lang';

export interface EraseTapeOptions { needS: number; silentRelDb: number }
const DEFAULTS: EraseTapeOptions = { needS: 15, silentRelDb: 4 };

export class EraseTape implements Mechanic {
  readonly id = 'erase_tape';
  readonly load = 0;
  readonly needs = { camera: true, mic: true };
  o: EraseTapeOptions;
  progress = 0;
  constructor(opts: Partial<EraseTapeOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; }

  start(ctx: MechanicContext) {
    ctx.emit({ type: 'line', id: 'erase.start', text: tr('Augen zu. Ganz still. Ich lösche, solange du nichts gibst.'), speaker: 'juna' });
  }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    // Stille zählt nur mit funktionierendem Mikro (mic.md: Stille nie bei Sensorausfall als Erfolg).
    const ok = s.cameraOk && s.micOk && s.eyesClosed && s.relDb < this.o.silentRelDb && !s.voice && !s.transient;
    this.progress = ok ? this.progress + s.dt : 0;
    ctx.emit({ type: 'meter', id: 'erase', value: Math.min(1, this.progress / this.o.needS), visible: true });
    ctx.emit({ type: 'sound', cue: ok ? 'tape_erasing_loop' : 'tape_erasing_stop', gain: 0.4 });
    if (this.progress >= this.o.needS) {
      ctx.director.erase();
      ctx.emit({ type: 'meter', id: 'erase', value: 0, visible: false });
      return 'passed';
    }
    return 'running';
  }

  stop(ctx: MechanicContext) { ctx.emit({ type: 'meter', id: 'erase', value: 0, visible: false }); }
}
