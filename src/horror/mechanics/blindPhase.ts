/**
 * Situation 1: Blind-Phase. "Augen zu. Jetzt. Bitte."
 *
 * Der Nachhall sieht nur durch die Augen des Spielers. Augen zu macht ihn blind,
 * den Spieler aber auch. Es zählt nur Ton: nackte Schritte, Glas, Atem vor dem Gesicht.
 * Ende nur durch Junas Summen (Morgenlied) plus "Jetzt."
 *
 * Täuschungen (fair, weil in Akt 1 gelernt: "Echt ist nur, was erst summt"):
 *   no_hum       Junas Stimme sagt "Jetzt", ohne vorher zu summen
 *   own_voice    die eigene Stimme: "Du kannst die Augen jetzt aufmachen" (Clip S4)
 *   whisper      das eigene Flüstern am Ohr: "Schlaf gut" (Clip FLUESTERN)
 *   wrong_hum    Akt 4: Summen mit dem letzten Ton zu tief (schief), dann "Jetzt"
 *   long_silence lange Stille, die sich wie ein Fehler im Spiel anfühlt
 *
 * Clip-Moment für Streams: Solange die Augen zu sind, zeigt die Welt den Rohling direkt
 * vor der Kamera (Entity `<id>_unseen`). Der Spieler sieht ihn nie, der Chat schon. Deshalb steht er erst da, wenn die Augen
 * sicher zu sind, und ist weg, bevor Juna summt: Sonst blitzt er beim Schließen oder beim erlaubten Öffnen auf und wirkt wie ein Fehler.
 * Wer zu früh öffnet, sieht ihn eine Sekunde lang direkt vor sich (lunge).
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';
import { tr } from '../../i18n/lang';
import { OpenEyes } from './openEyes';

export type FakeStyle = 'no_hum' | 'own_voice' | 'whisper' | 'wrong_hum' | 'long_silence';

export interface BlindPhaseOptions {
  entityId: string;
  /** Dauer des Durchgangs in s (story: 20 s beim ersten Mal). */
  passage: number;
  fakes: FakeStyle[];
  /** dB über Raumruhe, ab der es hört. */
  quietMarginDb: number;
  /** Faktor auf die Schonfrist bei offenen Augen (Schwierigkeit). */
  mercy: number;
  closeWithinS: number;
  /** Bild nicht ganz schwarz machen, damit Zuschauer den Rohling sehen. */
  viewerReveal: boolean;
  /** Story-Zeilen-IDs, die während des Durchgangs verteilt gespielt werden (Nachhall, Atmen, Schnipsel). */
  lines: string[];
}

const DEFAULTS: BlindPhaseOptions = { entityId: 'blank', passage: 20, fakes: [], quietMarginDb: 8, mercy: 1, closeWithinS: 6, viewerReveal: true, lines: [] };
const HUM_S = 3.6;        // Morgenlied: 5 Töne à 0,6 s, letzter doppelt
const FAKE_WINDOW_S = 4;  // so lange nach einer Täuschung zählt Öffnen als "geglaubt"

/** Erst so lange nach dem Schließen steht der Rohling im Bild (s). */
const UNSEEN_AFTER = 0.6;

const PROWL_FROM = 2.5;   // ab dann hört man es gehen (Sekunden nach dem Schließen)

type Stage = 'instruct' | 'passage' | 'hum' | 'now';

export class BlindPhase implements Mechanic {
  readonly id = 'blind_phase';
  readonly load = 0.4;
  readonly needs = { camera: true, mic: true };
  o: BlindPhaseOptions;
  stage: Stage = 'instruct';
  /** Wie oft der Spieler einer Täuschung geglaubt hat (für Story/Erfolge). */
  fooled = 0;
  private stageT = 0;
  private passageLen = 0;
  private fakes: { at: number; style: FakeStyle; fired: boolean }[] = [];
  private fakeWindowUntil = -1;
  private eyes: OpenEyes;
  private lateGiven = false;
  private loudSince = -1;
  private loudGiven = false;
  private unseen = false;
  private lockdown = false;
  private warned = false;
  private nextProwl = PROWL_FROM;
  private hushUntil = -1;
  private lineAt: { at: number; id: string }[] = [];

  constructor(opts: Partial<BlindPhaseOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; this.eyes = new OpenEyes(this.o.mercy); }

  start(ctx: MechanicContext, t: number) {
    this.stageT = t;
    ctx.emit({ type: 'line', id: 'blind.close', text: tr('Augen zu. Jetzt. Bitte.'), speaker: 'juna' });
    ctx.emit({ type: 'sound', cue: 'blind_intro' });
    const silence = this.o.fakes.filter(f => f === 'long_silence').length;
    this.passageLen = this.o.passage + silence * 8;
    // Täuschungen gleichmäßig verteilt, nie in den ersten 5 s, nie in den letzten 3 s.
    const real = this.o.fakes;
    const slot = (this.passageLen - 8) / Math.max(1, real.length);
    real.forEach((style, i) => this.fakes.push({ at: 5 + slot * i + ctx.rng.range(0, slot * 0.7), style, fired: false }));
    this.o.lines.forEach((id, i) => this.lineAt.push({ at: 3 + ((this.passageLen - 5) / this.o.lines.length) * i, id }));
  }

  setLockdown(a: boolean) { this.lockdown = a; }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    const since = s.t - this.stageT;
    ctx.emit({ type: 'eyelid', amount: s.eyes * (this.o.viewerReveal ? 0.85 : 1) });
    const noise = s.micOk ? Math.max(0, s.relDb) / this.o.quietMarginDb : 0;
    ctx.emit({ type: 'meter', id: 'noise', value: Math.min(1, noise), visible: true });

    if (this.stage === 'instruct') {
      if (s.eyesClosedFor > 0.8) { this.enter('passage', s.t, ctx); return 'running'; }
      if (!this.warned && since > this.o.closeWithinS * 0.6) {
        this.warned = true;
        ctx.emit({ type: 'sound', cue: 'blind_approach' });
        ctx.emit({ type: 'line', id: 'blind.close2', text: tr('Bitte.'), speaker: 'juna' });
      }
      // Wer nicht schließt, sieht es kommen: gibt Augen-offen wie in der Phase selbst.
      if (since > this.o.closeWithinS && !s.eyesClosed) {
        const first = !this.lateGiven;
        this.lateGiven = true;
        return this.eyesOpen(s, ctx, false, first);
      }
      return 'running';
    }

    if (this.stage === 'passage') {
      this.showUnseen(s, ctx, since);
      this.prowl(ctx, since);
      while (this.lineAt[0] && since >= this.lineAt[0].at) ctx.emit({ type: 'line', id: this.lineAt.shift()!.id, text: '', speaker: 'nachhall' });
      for (const f of this.fakes) if (!f.fired && since >= f.at) { f.fired = true; this.playFake(f.style, ctx); if (f.style !== 'long_silence') this.fakeWindowUntil = s.t + FAKE_WINDOW_S + (f.style === 'wrong_hum' ? HUM_S : 0); }
      const st = this.checkEyes(s, ctx);
      if (st !== 'running') return st;
      if (this.checkNoise(s, ctx, noise)) return 'failed';
      if (since >= this.passageLen * (this.lockdown ? 1.4 : 1)) this.enter('hum', s.t, ctx);
      return 'running';
    }

    if (this.stage === 'hum') {
      // Während des echten Summens ist Öffnen nach den ersten Tönen schon in Ordnung (nachsichtig).
      if (since < HUM_S * 0.65) {
        const st = this.checkEyes(s, ctx);
        if (st !== 'running') return st;
      } else if (s.eyesOpenFor > 0.3) return this.pass(ctx);
      if (since >= HUM_S) this.enter('now', s.t, ctx);
      return 'running';
    }

    // now: "Jetzt." Augen auf = bestanden. Wer weiter wartet, kommt nach 6 s auch durch.
    if (s.eyesOpenFor > 0.3 || since > 6) return this.pass(ctx);
    return 'running';
  }

  stop(ctx: MechanicContext) { this.cleanup(ctx); }
  debug() { return { stage: this.stage, fooled: this.fooled, fakes: this.fakes }; }

  private checkEyes(s: Signals, ctx: MechanicContext): MechanicStatus {
    const fooled = s.t <= this.fakeWindowUntil;
    const v = this.eyes.update(s, fooled);
    if (v === 'fine') return 'running';
    if (v === 'warn') {
      ctx.emit({ type: 'sound', cue: 'blank_turns_to_you', distance: 0.5 });
      ctx.emit({ type: 'line', id: 'blind.keepClosed', text: tr('Nicht aufmachen.'), speaker: 'juna' });
      return 'running';
    }
    return this.eyesOpen(s, ctx, fooled, v === 'give');
  }

  private eyesOpen(s: Signals, ctx: MechanicContext, trustedFake: boolean, first: boolean): MechanicStatus {
    if (first) {
      ctx.emit({ type: 'entity', id: this.o.entityId, action: 'lunge' });
      ctx.emit({ type: 'line', id: 'blind.keepClosed', text: tr('Nicht aufmachen.'), speaker: 'juna' });
      if (trustedFake) { this.fooled++; this.fakeWindowUntil = -1; }
      const end = trustedFake ? ctx.director.give('fakeJuna', 5) : ctx.director.give('eyesOpen');
      return end ? 'failed' : 'running';
    }
    return ctx.director.drain('eyesOpen', s.dt) ? 'failed' : 'running';
  }

  private checkNoise(s: Signals, ctx: MechanicContext, noise: number): boolean {
    const loud = noise >= 1 || s.transient;
    if (loud) { if (this.loudSince < 0) this.loudSince = s.t; } else { this.loudSince = -1; this.loudGiven = false; }
    if (this.loudSince < 0 || (s.t - this.loudSince < 0.3 && !s.transient)) return false;
    if (!this.loudGiven) {
      this.loudGiven = true;
      ctx.emit({ type: 'sound', cue: 'blank_turns_to_you', distance: 0.5 });
      return ctx.director.give('noise', 2);
    }
    return ctx.director.drain('noise', s.dt);
  }

  private showUnseen(s: Signals, ctx: MechanicContext, since: number) {
    const on = s.eyesClosed && s.eyesClosedFor > UNSEEN_AFTER;
    if (on === this.unseen) return;
    this.unseen = on;
    ctx.emit({ type: 'entity', id: this.o.entityId + '_unseen', action: on ? 'spawn' : 'despawn', progress: Math.min(1, since / Math.max(1, this.passageLen)) });
  }

  /**
   * Was der Spieler mit geschlossenen Augen hört: nackte Schritte, die von hinten kommen, ihn einmal ganz umrunden,
   * dabei näher rücken und vor seinem Gesicht stehen bleiben. Danach nur noch Atem. Die Welt stellt den Rohling an
   * dieselbe Stelle, damit der Chat sieht, was der Spieler nur hört.
   */
  private prowl(ctx: MechanicContext, since: number) {
    if (since < this.nextProwl) return;
    const id = this.o.entityId + '_unseen';
    const p = Math.min(1, (since - PROWL_FROM) / Math.max(4, this.passageLen * 0.7));
    const angle = 150 + 570 * p, distance = 4.5 * (1 - p) + 0.7;
    const hushed = since < this.hushUntil;
    if (this.unseen) ctx.emit({ type: 'entity', id, action: 'step', progress: p, angle, distance });
    if (p < 1) {
      this.nextProwl = since + ctx.rng.range(0.7, 0.95);
      if (!hushed) ctx.emit({ type: 'sound', cue: 'barefoot_steps', angle, distance });
    } else {
      this.nextProwl = since + ctx.rng.range(2.4, 3.6);
      if (!hushed) ctx.emit({ type: 'sound', cue: 'blank_breath', angle: 0, distance: 0.45 });
    }
  }

  private enter(stage: Stage, t: number, ctx: MechanicContext) {
    this.stage = stage; this.stageT = t;
    if (stage === 'passage') ctx.emit({ type: 'sound', cue: 'passage_start' });
    if (stage === 'hum') {
      this.unseen = false;
      ctx.emit({ type: 'entity', id: this.o.entityId + '_unseen', action: 'despawn' });
      ctx.emit({ type: 'sound', cue: 'juna_hum_true' });
    }
    if (stage === 'now') { ctx.emit({ type: 'line', id: 'blind.now', text: 'Jetzt.', speaker: 'juna' }); }
  }

  private pass(ctx: MechanicContext): MechanicStatus { this.cleanup(ctx); return 'passed'; }

  private cleanup(ctx: MechanicContext) {
    ctx.emit({ type: 'entity', id: this.o.entityId + '_unseen', action: 'despawn' });
    ctx.emit({ type: 'eyelid', amount: 0 });
    ctx.emit({ type: 'meter', id: 'noise', value: 0, visible: false });
  }

  private playFake(style: FakeStyle, ctx: MechanicContext) {
    const clips = ctx.profile.voiceClips;
    const noHum = () => { ctx.emit({ type: 'sound', cue: 'fake_juna_now' }); ctx.emit({ type: 'line', id: 'blind.fakeNow', text: tr('Okay. Jetzt.'), speaker: 'juna' }); };
    if (style === 'own_voice') {
      if (clips.includes('S4')) ctx.emit({ type: 'voice_echo', clip: 'S4', pan: 0, distance: 1, transform: 'none' });
      else noHum();
    } else if (style === 'no_hum') noHum();
    else if (style === 'whisper') {
      if (clips.includes('FLUESTERN')) ctx.emit({ type: 'voice_echo', clip: 'FLUESTERN', pan: ctx.profile.lookAwaySide || 0.9, distance: 0.2, transform: 'none' });
      else ctx.emit({ type: 'sound', cue: 'fake_whisper_ear' });
    } else if (style === 'wrong_hum') ctx.emit({ type: 'sound', cue: 'morgenlied_wrong_then_now' });
    else { this.hushUntil = this.nextProwl + 8; ctx.emit({ type: 'silence', duration: 8 }); }
  }
}
