/**
 * Situation 7: Inventur. Der Spieler steht zwischen den Schlafenden, und etwas zählt die Reihe ab.
 *
 * Wer nicht auffallen will, muss sein wie sie: Augen zu, still, und der echte Körper vor der Kamera
 * bewegt sich nicht (camera.motion). Die Zahlen kommen näher, bei der eigenen Nummer bleibt es stehen.
 * Die Falle ist höflich: Alle antworten mit „Hier.“, nur wer selbst antwortet, verrät sich.
 *
 * Fairness: Die erste Bewegung warnt nur (Atem dreht sich zum Spieler), erst die nächste kostet.
 * Bewegung zählt erst ab 0,35 s am Stück; Atmen, Schlucken und ein einzelnes Zucken sind erlaubt.
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';
import { OpenEyes } from './openEyes';
import { tr } from '../../i18n/lang';

export interface InventoryOptions {
  entityId: string;
  /** Story-Zeilen mit Zeitpunkt in Sekunden, seit die Augen zu sind. */
  lines: { at: number; id: string }[];
  /** Zeitpunkt, an dem es direkt vor dem Spieler stehen bleibt. */
  arriveAt: number;
  /** Ende des Zählens, danach summt Juna und sagt „Jetzt.“ */
  duration: number;
  quietMarginDb: number;
  /** Faktor auf die Schonfrist bei offenen Augen (Schwierigkeit). */
  mercy: number;
  /** Bewegung vor der Kamera (0..1), ab der es hinsieht. */
  motionLimit: number;
  closeWithinS: number;
}

const DEFAULTS: InventoryOptions = { entityId: 'inventur', lines: [], arriveAt: 20, duration: 40, quietMarginDb: 8, mercy: 1, motionLimit: 0.28, closeWithinS: 8 };
const HUM_S = 3.6;
const STEP_S = 0.85;

type Stage = 'instruct' | 'count' | 'hum' | 'now';

export class Inventory implements Mechanic {
  readonly id = 'inventory';
  readonly load = 0.45;
  readonly needs = { camera: true, mic: true };
  o: InventoryOptions;
  stage: Stage = 'instruct';
  /** Wie oft sich der Spieler bewegt hat (die erste Bewegung ist nur eine Warnung). */
  moved = 0;
  private stageT = 0;
  private queue: { at: number; id: string }[] = [];
  private nextStep = 1.5;
  private nextBreath = 0;
  private eyes: OpenEyes;
  private lateGiven = false;
  private loudSince = -1;
  private loudGiven = false;
  private moveSince = -1;
  private moveRest = -1;

  constructor(opts: Partial<InventoryOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; this.eyes = new OpenEyes(this.o.mercy); }

  start(_ctx: MechanicContext, t: number) {
    this.stageT = t;
    this.queue = [...this.o.lines].sort((a, b) => a.at - b.at);
  }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    const since = s.t - this.stageT;
    ctx.emit({ type: 'eyelid', amount: s.eyes * 0.85 });
    const noise = s.micOk ? Math.max(0, s.relDb) / this.o.quietMarginDb : 0;
    ctx.emit({ type: 'meter', id: 'noise', value: Math.min(1, noise), visible: true });

    if (this.stage === 'instruct') {
      if (s.eyesClosedFor > 0.8) { this.enter('count', s.t, ctx); return 'running'; }
      if (since > this.o.closeWithinS && !s.eyesClosed) {
        const first = !this.lateGiven;
        this.lateGiven = true;
        return this.eyesOpen(s, ctx, first);
      }
      return 'running';
    }
    if (this.stage === 'now') return s.eyesOpenFor > 0.3 || since > 6 ? this.pass(ctx) : 'running';
    if (this.stage === 'hum') {
      if (since > HUM_S * 0.65 && s.eyesOpenFor > 0.3) return this.pass(ctx);
      if (since >= HUM_S) this.enter('now', s.t, ctx);
      return 'running';
    }

    while (this.queue[0] && since >= this.queue[0].at) ctx.emit({ type: 'line', id: this.queue.shift()!.id, text: '', speaker: 'nachhall' });
    this.walk(since, ctx);
    if (this.checkEyes(s, ctx) || this.checkNoise(s, ctx, noise) || this.checkMotion(s, ctx)) return 'failed';
    if (since >= this.o.duration) this.enter('hum', s.t, ctx);
    return 'running';
  }

  stop(ctx: MechanicContext) { this.cleanup(ctx); }
  debug() { return { stage: this.stage, moved: this.moved }; }

  /** Es kommt die Reihe entlang: von links außen, zwischen den Zahlen ein paar Schritte, dann steht es vor dir. */
  private walk(since: number, ctx: MechanicContext) {
    const p = Math.min(1, since / this.o.arriveAt);
    if (p < 1) {
      if (since < this.nextStep) return;
      this.nextStep = since + STEP_S;
      // Bei jeder Zahl bleibt es stehen.
      if (this.o.lines.some((l) => since > l.at - 0.3 && since < l.at + 2)) return;
      const angle = -85 * (1 - p), distance = 6 * (1 - p) + 0.8;
      ctx.emit({ type: 'sound', cue: 'barefoot_steps', angle, distance });
      ctx.emit({ type: 'entity', id: this.o.entityId + '_unseen', action: 'step', progress: p, angle, distance });
    } else if (since >= this.nextBreath) {
      if (!this.nextBreath) ctx.emit({ type: 'entity', id: this.o.entityId + '_unseen', action: 'step', progress: 1, angle: 0, distance: 0.75 });
      this.nextBreath = since + ctx.rng.range(2.6, 4);
      ctx.emit({ type: 'sound', cue: 'blank_breath', angle: 0, distance: 0.45 });
    }
  }

  private checkEyes(s: Signals, ctx: MechanicContext): boolean {
    const v = this.eyes.update(s);
    if (v === 'fine') return false;
    if (v === 'warn') {
      ctx.emit({ type: 'sound', cue: 'blank_turns_to_you', angle: 0, distance: 0.5 });
      ctx.emit({ type: 'line', id: 'blind.keepClosed', text: tr('Nicht aufmachen.'), speaker: 'juna' });
      return false;
    }
    return this.eyesOpen(s, ctx, v === 'give') === 'failed';
  }

  private eyesOpen(s: Signals, ctx: MechanicContext, first: boolean): MechanicStatus {
    if (!first) return ctx.director.drain('eyesOpen', s.dt) ? 'failed' : 'running';
    ctx.emit({ type: 'entity', id: this.o.entityId, action: 'lunge' });
    return ctx.director.give('eyesOpen') ? 'failed' : 'running';
  }

  private checkNoise(s: Signals, ctx: MechanicContext, noise: number): boolean {
    if (noise < 1 && !s.transient) { this.loudSince = -1; this.loudGiven = false; return false; }
    if (this.loudSince < 0) this.loudSince = s.t;
    if (s.t - this.loudSince < 0.3 && !s.transient) return false;
    if (this.loudGiven) return ctx.director.drain('noise', s.dt);
    this.loudGiven = true;
    ctx.emit({ type: 'sound', cue: 'blank_turns_to_you', angle: 0, distance: 0.4 });
    return ctx.director.give(s.voice ? 'voice' : 'noise', 2);
  }

  private checkMotion(s: Signals, ctx: MechanicContext): boolean {
    // Ohne Bild gibt es keine Bewegung zu messen; das Abdecken bestrafen die Sinne des Hauses.
    if (!s.cameraOk || s.motion < this.o.motionLimit) { this.moveSince = -1; return false; }
    if (this.moveSince < 0) this.moveSince = s.t;
    if (s.t - this.moveSince < 0.35 || s.t < this.moveRest) return false;
    this.moveRest = s.t + 2.5;
    this.moved++;
    ctx.emit({ type: 'sound', cue: 'blank_turns_to_you', angle: ctx.rng.chance(0.5) ? -40 : 40, distance: 0.6 });
    return this.moved > 1 && ctx.director.give('moved');
  }

  private enter(stage: Stage, t: number, ctx: MechanicContext) {
    this.stage = stage; this.stageT = t;
    if (stage === 'count') ctx.emit({ type: 'entity', id: this.o.entityId + '_unseen', action: 'spawn', angle: -85, distance: 6 });
    if (stage === 'hum') {
      ctx.emit({ type: 'entity', id: this.o.entityId + '_unseen', action: 'despawn' });
      ctx.emit({ type: 'sound', cue: 'juna_hum_true' });
    }
    if (stage === 'now') ctx.emit({ type: 'line', id: 'blind.now', text: 'Jetzt.', speaker: 'juna' });
  }

  private pass(ctx: MechanicContext): MechanicStatus { this.cleanup(ctx); return 'passed'; }

  private cleanup(ctx: MechanicContext) {
    ctx.emit({ type: 'entity', id: this.o.entityId + '_unseen', action: 'despawn' });
    ctx.emit({ type: 'eyelid', amount: 0 });
    ctx.emit({ type: 'meter', id: 'noise', value: 0, visible: false });
  }
}
