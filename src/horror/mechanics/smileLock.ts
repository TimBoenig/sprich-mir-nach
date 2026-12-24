/**
 * Situation 6: Lächel-Schleuse. "Bitte lächeln." 30 Sekunden.
 *
 * Lächeln halten, egal was passiert: Licht aus, ein Rohling direkt vor der Linse,
 * der eigene Schrei, ein Monitor meldet "LÄCHELN NICHT ECHT", obwohl man lächelt
 * (nur um zu verunsichern. Der Satz darf nie nach einem Fehler der Kamera klingen, dafür gibt es die Anzeige
 * `meter smile`, und nach einem Rückfall bleibt er weg).
 * Die letzten 5 Sekunden: "Augen zu. Weiterlächeln."
 * Lächeln bricht ab: +5 %, die Schleuse fällt um `setbackS` Sekunden zurück (nicht mehr ganz auf null:
 * Tim fand den harten Neustart unverständlich, 21.12.).
 * Ab dem dritten Rückfall gibt die Schleuse nach: nichts geht mehr verloren und es kostet nichts, dann liegt es an der Erkennung.
 * Fair: kurze Aussetzer überbrückt das Kamerasignal (0,45 s), dazu 1 s Gnadenzeit hier.
 * Verliert die Kamera das Gesicht (die Lampe geht aus, im echten Zimmer wird es dunkel), hält die Zeit nur an.
 * Erst nach `hiddenS` gilt das als weggegangen.
 * Die Sensor-Anzeige (src/sensor/coach) zeigt den echten Fortschritt über `meter smile`.
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';
import { tr } from '../../i18n/lang';

export interface SmileLockOptions { duration: number; eyesClosedLastS: number; graceS: number; setbackS: number; hiddenS: number; distractions: boolean }
const DEFAULTS: SmileLockOptions = { duration: 30, eyesClosedLastS: 5, graceS: 1.0, setbackS: 10, hiddenS: 5, distractions: true };

/** So viele Rückfälle zählen voll. */
const EASE_AFTER = 2;

type Beat = { at: number; fired: boolean; run: (ctx: MechanicContext) => void };

export class SmileLock implements Mechanic {
  readonly id = 'smile_lock';
  readonly load = 0.35;
  readonly needs = { camera: true, mic: false };
  o: SmileLockOptions;
  held = 0;
  restarts = 0;
  private started = false;
  private beats: Beat[] = [];
  private eyesPhase = false;
  private openSince = -1;
  private hiddenFor = 0;
  private hiddenAt = -Infinity;

  constructor(opts: Partial<SmileLockOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; }

  start(ctx: MechanicContext) {
    ctx.emit({ type: 'line', id: 'smile.ask', text: tr('Bitte lächeln.'), speaker: 'system' });
    this.resetBeats();
  }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    ctx.emit({ type: 'meter', id: 'smile', value: Math.min(1, this.held / this.o.duration), visible: true });
    if (!this.started) {
      if (s.smilingFor > 0.5) this.started = true;
      return 'running';
    }
    this.hiddenFor = s.cameraOk && !s.seen ? this.hiddenFor + s.dt : 0;
    if (this.hiddenFor > 0) this.hiddenAt = s.t;
    if (this.hiddenFor > 0 && this.hiddenFor < this.o.hiddenS) return 'running';
    const justBack = this.hiddenFor === 0 && s.t - this.hiddenAt < this.o.graceS + 0.5;
    const lost = !s.smiling && s.smileLostFor > this.o.graceS && !justBack;
    if (lost) return this.restart(s, ctx, 'smile');

    this.held += s.dt;
    if (this.o.distractions) for (const b of this.beats) if (!b.fired && this.held >= b.at) { b.fired = true; b.run(ctx); }

    const left = this.o.duration - this.held;
    if (left <= this.o.eyesClosedLastS) {
      if (!this.eyesPhase) { this.eyesPhase = true; ctx.emit({ type: 'line', id: 'smile.eyes', text: tr('Augen zu. Weiterlächeln.'), speaker: 'system' }); this.openSince = s.t + 2.5; }
      if (!s.eyesClosed) { if (this.openSince < 0) this.openSince = s.t; } else this.openSince = -1;
      if (this.openSince >= 0 && s.t - this.openSince > 0.4) return this.restart(s, ctx, 'eyesOpen');
    }
    if (this.held >= this.o.duration) {
      ctx.emit({ type: 'meter', id: 'smile', value: 0, visible: false });
      ctx.emit({ type: 'door', id: 'smile_lock', open: true });
      ctx.emit({ type: 'sound', cue: 'lock_release' });
      return 'passed';
    }
    return 'running';
  }

  stop(ctx: MechanicContext) { ctx.emit({ type: 'meter', id: 'smile', value: 0, visible: false }); }
  debug() { return { held: this.held, restarts: this.restarts }; }

  private restart(s: Signals, ctx: MechanicContext, kind: 'smile' | 'eyesOpen'): MechanicStatus {
    this.restarts++;
    const eased = this.restarts > EASE_AFTER;
    if (!eased) this.held = Math.max(0, this.held - this.o.setbackS);
    this.started = false; this.eyesPhase = false; this.openSince = -1; this.hiddenFor = 0;
    // Beats that lie behind the new position stay fired; the ones ahead come again.
    for (const b of this.beats) if (b.at > this.held) b.fired = false;
    ctx.emit({ type: 'line', id: 'smile.restart', text: kind === 'eyesOpen' ? eased ? tr('AUGEN ZU.') : tr('AUGEN AUF. ZURÜCK.') : eased ? tr('Bitte lächeln.') : tr('LÄCHELN VERLOREN. ZURÜCK.'), speaker: 'system' });
    void s;
    if (eased) return 'running';
    return ctx.director.give(kind) ? 'failed' : 'running';
  }

  private resetBeats() {
    const d = this.o.duration;
    this.beats = [
      { at: d * 0.17, fired: false, run: c => { c.emit({ type: 'damage', kind: 'blackout', intensity: 0.8 }); c.emit({ type: 'sound', cue: 'lights_out' }); } },
      { at: d * 0.37, fired: false, run: c => c.emit({ type: 'entity', id: 'blank_lens', action: 'spawn', progress: 1 }) },
      { at: d * 0.55, fired: false, run: c => {
        const scream = c.profile.voiceClips.find(x => x.startsWith('SCHREI'));
        if (scream) c.emit({ type: 'voice_echo', clip: scream, pan: 0, distance: 0.5, transform: 'none' });
        else c.emit({ type: 'sound', cue: 'nachhall_laugh_close', distance: 0.5 });
      } },
      { at: d * 0.7, fired: false, run: c => { if (!this.restarts) c.emit({ type: 'line', id: 'smile.notReal', text: tr('LÄCHELN NICHT ECHT'), speaker: 'system' }); } },
    ];
  }
}
