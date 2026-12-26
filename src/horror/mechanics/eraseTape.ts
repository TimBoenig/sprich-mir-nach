/**
 * Band löschen (Stimmkabinen, Speicherpunkte). 8 Sekunden Augen zu und völlige Stille:
 * Vollständigkeit −8 %. Mit geschlossenen Augen sieht niemand einen Balken, darum hört man den Fortschritt: Das Band läuft,
 * jede Sekunde einen Ton höher. Bricht es ab, hält es hörbar an. Einmal je Kabinenbesuch (das prüft system.ts). Kein Risiko:
 * Wer bricht, fängt einfach von vorn an. In "Vollabgleich" gibt es das nicht.
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';
import { tr } from '../../i18n/lang';

export interface EraseTapeOptions { needS: number; silentRelDb: number; /** So lange darf Lid oder Mikro flackern, ohne dass alles verloren ist (s). */ graceS: number }
const DEFAULTS: EraseTapeOptions = { needS: 8, silentRelDb: 4, graceS: 0.35 };

export class EraseTape implements Mechanic {
  readonly id = 'erase_tape';
  readonly load = 0;
  readonly needs = { camera: true, mic: true };
  o: EraseTapeOptions;
  progress = 0;
  private off = 0;
  private step = 0;
  constructor(opts: Partial<EraseTapeOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; }

  start(ctx: MechanicContext) {
    ctx.emit({ type: 'line', id: 'erase.start', text: tr('Augen zu. Ganz still. Ich lösche, solange du nichts gibst.'), speaker: 'juna' });
  }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    // Stille zählt nur mit funktionierendem Mikro (mic.md: Stille nie bei Sensorausfall als Erfolg).
    const ok = s.cameraOk && s.micOk && s.eyesClosed && s.relDb < this.o.silentRelDb && !s.voice && !s.transient;
    if (ok) { this.progress += s.dt; this.off = 0; }
    else if (this.progress > 0 && (this.off += s.dt) > this.o.graceS) {
      if (this.step) ctx.emit({ type: 'sound', cue: 'tape_erasing_stop' });
      this.progress = this.off = this.step = 0;
    }
    ctx.emit({ type: 'meter', id: 'erase', value: Math.min(1, this.progress / this.o.needS), visible: true });
    if (ok && this.progress >= this.step + 0.2 && this.step < this.o.needS) ctx.emit({ type: 'sound', cue: 'tape_erasing_step', step: this.step++ });
    if (this.progress >= this.o.needS) {
      ctx.director.erase();
      ctx.emit({ type: 'meter', id: 'erase', value: 0, visible: false });
      return 'passed';
    }
    return 'running';
  }

  stop(ctx: MechanicContext) { ctx.emit({ type: 'meter', id: 'erase', value: 0, visible: false }); }
}
