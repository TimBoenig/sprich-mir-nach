/**
 * Situation 4: Stimmschloss. Die Tür öffnet nur auf die Stimme des Spielers.
 *
 * Sprechen ist laut. Leuchtet gleichzeitig die AUFNAHME-Lampe (Lauschen läuft parallel
 * oder `waves` hier), muss der Spieler flüstern (unter der Schwelle) oder das Fenster
 * zwischen zwei Aufnahmen treffen. Kein Inhalt wird geprüft (keine Spracherkennung),
 * nur Stimme über die geforderte Dauer.
 *
 * Wer bei dunkler Lampe anfängt, wird nie bestraft (Tim, 24.12.): Solange er redet, geht sie nicht an. Nach dem Angehen bleibt
 * eine Schrecksekunde, und was darin noch klingt, darf ausklingen.
 *
 * Variante `trap` (A3.3, die falsche Juna): Eine Stimme wie Juna, aber ohne Summen,
 * bittet "Sag einfach deinen Namen". Wer spricht, gehorcht: +15 % und
 * "Danke, [NAME]". Wer 20 s still bleibt, hört die echte Juna summen, und
 * gegenüber geht eine Klappe auf. Ergebnis steht danach in `obeyed`.
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';
import { tr } from '../../i18n/lang';

export interface VoiceLockOptions {
  doorId: string;
  /** Benötigte Sprechdauer in s (summiert). */
  needS: number;
  /** AUFNAHME in Wellen [an, aus] in s, oder null = Lampe aus. */
  waves: [number, number] | null;
  marginDb: number;
  trap: boolean;
  trapWaitS: number;
  /** Ab dann zählt jedes anhaltende Geräusch deutlich über dem Raum: Manches Mikrofon macht aus der Stimme ein Rauschen. */
  anySoundS: number;
  /** Ab dann geht die Tür auch so auf. Hier darf niemand an seinem Mikrofon scheitern. */
  giveUpS: number;
}

const DEFAULTS: VoiceLockOptions = { doorId: 'voice_lock', needS: 1.5, waves: null, marginDb: 8, trap: false, trapWaitS: 20, anySoundS: 25, giveUpS: 75 };

/** Schrecksekunde, nachdem die Lampe angegangen ist. */
const REACT_S = 1;
/** So lange muss es danach einmal still sein, bis wieder gezählt wird. Höchstens so lange darf der Satz noch ausklingen. */
const GAP_S = 0.35, FADE_S = 4;
/** Höchstens so lange hält Reden oder Lärm die Lampe aus. */
const HOLD_S = 8;

export class VoiceLock implements Mechanic {
  readonly id = 'voice_lock';
  readonly load = 0.2;
  readonly needs = { camera: false, mic: true };
  o: VoiceLockOptions;
  spoken = 0;
  obeyed = false;
  lampOn = false;
  private t0 = 0;
  private lampT = 0;
  private quietSince = 0;
  private loudGiven = false;
  /** Der Laut hat angefangen, als er noch erlaubt war. */
  private free = true;
  private lastLoud = -Infinity;
  /** Hier ist gerade um die Stimme gebeten: Lautes Sprechen ist dann auch kein Schrei. */
  get wantsVoice() { return !this.o.trap && (!this.lampOn || this.free); }

  constructor(opts: Partial<VoiceLockOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; }

  start(ctx: MechanicContext, t: number) {
    this.t0 = t; this.lampT = t; this.quietSince = t;
    if (this.o.trap) {
      ctx.emit({ type: 'line', id: 'lock.fakeJuna', text: tr('Sag einfach deinen Namen, dann geht sie auf.'), speaker: 'juna' });
    } else {
      ctx.emit({ type: 'line', id: 'lock.ask', text: tr('STIMMPROBE ERFORDERLICH'), speaker: 'system' });
      if (this.o.waves) this.setLamp(true, ctx);
    }
  }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    if (this.o.trap) return this.trapUpdate(s, ctx);

    const noise = s.micOk ? Math.max(0, s.relDb) / this.o.marginDb : 0;
    const sounding = s.voice || noise >= 1 || s.transient;
    if (sounding) this.lastLoud = s.t;
    if (this.o.waves) {
      const [on, off] = this.o.waves, over = s.t - this.lampT - (this.lampOn ? on : off);
      const talking = !this.lampOn && s.t - this.lastLoud < 0.6 && over < HOLD_S;
      if (over >= 0 && !talking) { this.lampT = s.t; this.setLamp(!this.lampOn, ctx); }
    }
    const lit = s.t - this.lampT;
    if (!this.lampOn) this.free = true;
    else if (this.free && lit > REACT_S && (s.t - this.lastLoud > GAP_S || lit > REACT_S + FADE_S)) this.free = false;
    const age = s.t - this.t0;
    if (s.voice) this.spoken += s.dt;
    else if (age > this.o.anySoundS && !this.lampOn && s.micOk && s.loudFor > 0.3) this.spoken += s.dt * 0.6;
    if (age > this.o.giveUpS && !this.lampOn) this.spoken = this.o.needS;
    ctx.emit({ type: 'meter', id: 'voice', value: Math.min(1, this.spoken / this.o.needS), visible: true });

    if (this.lampOn && !this.free && (noise >= 1 || s.transient)) {
      if (!this.loudGiven) { this.loudGiven = true; if (ctx.director.give(s.voice ? 'voice' : 'noise', 2)) return 'failed'; }
      else if (ctx.director.drain('noise', s.dt)) return 'failed';
    } else this.loudGiven = false;

    if (this.spoken >= this.o.needS) {
      ctx.emit({ type: 'door', id: this.o.doorId, open: true });
      ctx.emit({ type: 'sound', cue: 'voice_lock_open' });
      this.cleanup(ctx);
      return 'passed';
    }
    return 'running';
  }

  stop(ctx: MechanicContext) { this.cleanup(ctx); }

  private trapUpdate(s: Signals, ctx: MechanicContext): MechanicStatus {
    if (s.voice) { this.spoken += s.dt; this.quietSince = s.t; }
    if (this.spoken >= 0.6) {
      this.obeyed = true;
      ctx.emit({ type: 'line', id: 'lock.thanks', text: 'Danke.', speaker: 'nachhall' });
      if (ctx.profile.voiceClips.includes('NAME')) ctx.emit({ type: 'voice_echo', clip: 'NAME', pan: 0, distance: 1, transform: 'none' });
      return ctx.director.give('fakeJuna') ? 'failed' : 'passed';
    }
    if (s.t - this.quietSince >= this.o.trapWaitS) {
      ctx.emit({ type: 'sound', cue: 'juna_hum_true', pan: -0.8 });
      ctx.emit({ type: 'door', id: this.o.doorId + '_hatch', open: true });
      return 'passed';
    }
    return 'running';
  }

  private setLamp(on: boolean, ctx: MechanicContext) {
    this.lampOn = on;
    ctx.emit({ type: 'lamp', id: 'record', on });
  }

  private cleanup(ctx: MechanicContext) {
    if (this.lampOn) this.setLamp(false, ctx);
    ctx.emit({ type: 'meter', id: 'voice', value: 0, visible: false });
  }
}
