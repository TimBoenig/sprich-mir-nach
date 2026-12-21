/**
 * Situation 3: Blinzel-Raum (Rohlingslager). "Sie bewegen sich nur, wenn du nicht hinsiehst."
 *
 * Mehrere Rohlinge. Jeder echte Lidschlag (Kamera) lässt alle wachen Rohlinge einen
 * Schritt näher kommen, in neuer Haltung. Augen länger zu oder Kopf real weggedreht:
 * sie laufen frei. Summen (Mikro, stabiler Ton) lässt sie schlafen, solange der Ton
 * hält. Der Spieler geht durch den Raum, die Welt meldet den Ausgang mit complete().
 * Erreicht einer den Spieler: +12 %, zurück zum Speicherpunkt (story.md).
 *
 * Fairness:
 * - Schrittweite nach persönlicher Blinzelrate: Vielblinzler bekommen kleinere Schritte.
 * - Jeder Schritt hörbar (Knarzen) und sichtbar (näher, andere Haltung).
 * - Genau EINE Provokation (lauter Knall, der zum Blinzeln bringt), nur ohne offenen Riss.
 * - Schwierigkeit "Besuch": der erste Lidschlag zählt nicht.
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';

export interface BlinkRoomOptions {
  /** IDs der Rohlinge (Welt platziert sie). */
  blanks: string[];
  /** Startabstand in m. */
  startDistance: number;
  /** s; 0 = bis complete(). */
  duration: number;
  freeSpeed: number;
  /** Erlaubte Lidschläge = erwartete Anzahl × dieser Faktor. */
  blinkAllowance: number;
  /** Erwartete Zeit im Raum in s (für die Schrittweite, wenn duration = 0). */
  expectedS: number;
  humFreezes: boolean;
  awayMoves: boolean;
  provoke: boolean;
  freeBlinks: number;
}

const DEFAULTS: BlinkRoomOptions = {
  blanks: ['blank_1', 'blank_2', 'blank_3'], startDistance: 9, duration: 0, freeSpeed: 1.2,
  blinkAllowance: 1.7, expectedS: 40, humFreezes: true, awayMoves: true, provoke: true, freeBlinks: 0,
};

export class BlinkRoom implements Mechanic {
  readonly id = 'blink_room';
  readonly load = 0.35;
  readonly needs = { camera: true, mic: false };
  o: BlinkRoomOptions;
  dist: Record<string, number> = {};
  step = 1;
  blinks = 0;
  asleep = false;
  private t0 = 0;
  private done = false;
  private provoked = false;
  private lockdown = false;
  private breathWarned = false;
  private lastEmit = 0;
  private lastHum = -10;

  constructor(opts: Partial<BlinkRoomOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; }

  get nearest() { return Math.min(...Object.values(this.dist)); }

  start(ctx: MechanicContext, t: number) {
    this.t0 = t;
    // Leicht gestaffelt, damit nicht alle gleichzeitig ankommen.
    this.o.blanks.forEach((id, i) => { this.dist[id] = this.o.startDistance * (1 + i * 0.12); });
    const secs = this.o.duration || this.o.expectedS;
    const expected = Math.max(4, (ctx.profile.blinkRatePerMin / 60) * secs);
    this.step = clamp(this.o.startDistance / (expected * this.o.blinkAllowance), 0.25, 1.6);
    for (const id of this.o.blanks) ctx.emit({ type: 'entity', id, action: 'spawn', progress: 0 });
  }

  complete() { this.done = true; }
  setLockdown(a: boolean) { this.lockdown = a; }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    if (this.done || (this.o.duration > 0 && s.t - this.t0 >= this.o.duration)) return 'passed';

    // Summen: schlafen, solange der Ton hält (kurze Atempause 0,4 s überbrückt).
    if (s.hum) this.lastHum = s.t;
    const humming = this.o.humFreezes && s.t - this.lastHum < 0.4;
    if (humming !== this.asleep) {
      this.asleep = humming;
      for (const id of this.o.blanks) ctx.emit({ type: 'entity', id, action: humming ? 'sleep' : 'wake' });
    }

    let move = 0;
    if (s.blink && !this.asleep) {
      this.blinks++;
      ctx.director.note('blink');
      if (this.blinks > this.o.freeBlinks) {
        move += this.step;
        ctx.emit({ type: 'sound', cue: 'blank_step', distance: this.nearest });
      }
    }
    const free = (this.o.awayMoves && s.away && s.awayFor > 0.25) || s.eyesClosedFor > 0.45;
    if (free && !this.asleep) move += this.o.freeSpeed * (this.lockdown ? 1.5 : 1) * s.dt;
    if (move > 0) for (const id of this.o.blanks) this.dist[id] = this.dist[id]! - move;

    if (move > 0 && s.t - this.lastEmit > 0.1) {
      this.lastEmit = s.t;
      for (const id of this.o.blanks) ctx.emit({ type: 'entity', id, action: 'step', progress: clamp(1 - this.dist[id]! / this.o.startDistance, 0, 1) });
    }
    ctx.emit({ type: 'meter', id: 'stare', value: Math.min(1, s.eyesOpenFor / (180 / Math.max(5, ctx.profile.blinkRatePerMin))), visible: true });

    const near = this.nearest;
    if (!this.breathWarned && near < 3) { this.breathWarned = true; ctx.emit({ type: 'sound', cue: 'blank_breath', distance: near }); }
    if (this.o.provoke && !this.provoked && near < 4.5 && near > 2 && s.eyesOpenFor > 3 && ctx.director.cracks === 0) {
      this.provoked = true;
      ctx.emit({ type: 'sound', cue: 'startle_bang', pan: ctx.profile.lookAwaySide || 0.6, gain: 1 });
    }

    if (near <= 0) {
      const who = Object.keys(this.dist).find(id => this.dist[id]! <= 0)!;
      ctx.emit({ type: 'entity', id: who, action: 'lunge' });
      ctx.director.reached();
      return 'failed';
    }
    return 'running';
  }

  stop(ctx: MechanicContext) { ctx.emit({ type: 'meter', id: 'stare', value: 0, visible: false }); }
  debug() { return { nearest: this.nearest, step: this.step, asleep: this.asleep, blinks: this.blinks }; }
}

function clamp(v: number, a: number, b: number) { return Math.min(b, Math.max(a, v)); }
