/**
 * Situation 2: Lauschen. Die AUFNAHME-Lampe leuchtet: Es hört durch dein Mikro.
 *
 * Pegel unter der Schwelle halten (relativ zur gemessenen Raumruhe; Atmen und Lüfter
 * zählen nicht). Die Zeiger an der Wand zeigen den echten Pegel (meter 'noise').
 * Die Lampe kann dauerhaft an sein oder in Wellen an- und ausgehen (dann gibt es
 * Fenster für Stimmschlösser).
 *
 * Provokationen (nie in den ersten 5 s, mindestens 8 s Abstand, nur bei leuchtender Lampe):
 * eine Frage aus fremden Schnipseln ("Ist / da / jemand?"), ein plötzliches Geräusch,
 * der eigene Schrei (falls aufgenommen), das eigene Lachen, Junas Witz aus Akt 1.
 * Wer antwortet, lacht oder erschrickt, gibt ihm etwas.
 *
 * Kosten (story.md): +2 % je halbe Sekunde über der Schwelle. Schrei: global +6 % (senses.ts).
 */
import type { Signals } from '../signals';
import type { Mechanic, MechanicContext, MechanicStatus } from './mechanic';

export type Provocation = 'question' | 'bang' | 'own_scream' | 'own_laugh' | 'juna_joke' | 'name';

const BUILTIN: Provocation[] = ['question', 'bang', 'own_scream', 'own_laugh', 'juna_joke', 'name'];

export interface ListenOptions {
  /** AUFNAHME-Lampen, die an- und ausgehen (Welt-IDs). */
  lamps: string[];
  /** Dauer in s; 0 = bis complete() (z. B. Flur durchquert). */
  duration: number;
  /** Lampe: dauerhaft an oder Wellen [an, aus] in s. */
  waves: [number, number] | null;
  marginDb: number;
  /** Eingebaute Provokationen oder Story-Zeilen-IDs (werden als Zeile des Nachhalls abgespielt). */
  provocations: (Provocation | string)[];
}

const DEFAULTS: ListenOptions = { lamps: ['record'], duration: 40, waves: null, marginDb: 8, provocations: ['question', 'bang'] };

/** Schrecksekunde, nachdem die Lampe angegangen ist: Wer gerade noch sprach, darf aufhören. */
const REACT_S = 1;

export class Listen implements Mechanic {
  readonly id = 'listen';
  readonly load = 0.3;
  readonly needs = { camera: false, mic: true };
  o: ListenOptions;
  lampOn = true;
  private t0 = 0;
  private lampT = 0;
  private done = false;
  private loudSince = -1;
  private given = false;
  private nextProvoke = 0;
  private queue: (Provocation | string)[] = [];
  private lockdown = false;

  constructor(opts: Partial<ListenOptions> = {}) { this.o = { ...DEFAULTS, ...opts }; }

  start(ctx: MechanicContext, t: number) {
    this.t0 = t; this.lampT = t;
    this.queue = [...this.o.provocations];
    this.nextProvoke = t + 5 + ctx.rng.range(2, 6);
    this.setLamp(true, ctx);
  }

  complete() { this.done = true; }
  setLockdown(a: boolean) { this.lockdown = a; }

  update(s: Signals, ctx: MechanicContext): MechanicStatus {
    if (this.done || (this.o.duration > 0 && s.t - this.t0 >= this.o.duration)) { this.cleanup(ctx); return 'passed'; }

    if (this.o.waves) {
      const [on, off] = this.o.waves;
      if (s.t - this.lampT >= (this.lampOn ? on : off)) { this.lampT = s.t; this.setLamp(!this.lampOn, ctx); }
    }

    const noise = s.micOk ? Math.max(0, s.relDb) / this.o.marginDb : 0;
    ctx.emit({ type: 'meter', id: 'noise', value: Math.min(1, noise), visible: true });
    if (!this.lampOn || s.t - this.lampT < REACT_S) { this.loudSince = -1; this.given = false; return 'running'; }

    if (this.queue.length && s.t >= this.nextProvoke) {
      this.provoke(this.queue.shift()!, ctx);
      this.nextProvoke = s.t + Math.max(8, ctx.rng.range(8, 14));
    }

    const loud = noise >= 1 || s.transient;
    if (loud) { if (this.loudSince < 0) this.loudSince = s.t; } else { this.loudSince = -1; this.given = false; }
    // Toleranz-Puffer: 0,3 s, damit ein anspringender Lüfter nicht sofort straft.
    if (this.loudSince >= 0 && (s.t - this.loudSince >= 0.3 || s.transient)) {
      if (!this.given) {
        this.given = true;
        if (ctx.director.give(s.voice ? 'voice' : 'noise', 2)) return 'failed';
      } else if (ctx.director.drain('noise', s.dt)) return 'failed';
    }
    return 'running';
  }

  stop(ctx: MechanicContext) { this.cleanup(ctx); }
  debug() { return { lampOn: this.lampOn, left: this.queue }; }

  private setLamp(on: boolean, ctx: MechanicContext) {
    this.lampOn = on;
    for (const id of this.o.lamps) ctx.emit({ type: 'lamp', id, on });
    ctx.emit({ type: 'sound', cue: on ? 'record_lamp_on' : 'record_lamp_off', gain: 0.5 });
  }

  private cleanup(ctx: MechanicContext) {
    if (this.lampOn) this.setLamp(false, ctx);
    ctx.emit({ type: 'meter', id: 'noise', value: 0, visible: false });
  }

  private provoke(p: Provocation | string, ctx: MechanicContext) {
    const clips = ctx.profile.voiceClips;
    const side = ctx.profile.lookAwaySide || (ctx.rng.chance(0.5) ? -1 : 1);
    const scream = clips.find(c => c.startsWith('SCHREI'));
    const echo = (clip: string, distance: number, transform: 'none' | 'stutter' = 'none') => ctx.emit({ type: 'voice_echo', clip, pan: side * 0.6, distance, transform });
    const question = () => ctx.emit({ type: 'sound', cue: 'nachhall_question_is_someone_there', pan: side * 0.6, distance: 3 });
    if (p === 'own_scream') { if (scream) echo(scream, 4); else question(); }
    else if (p === 'question') question();
    else if (p === 'bang') ctx.emit({ type: 'sound', cue: 'sudden_bang', pan: -side * 0.8, distance: 2, gain: 1 });
    else if (p === 'own_laugh' && clips.includes('LACHEN')) echo('LACHEN', 3);
    else if (p === 'own_laugh' || p === 'juna_joke') ctx.emit({ type: 'sound', cue: 'juna_joke_tape', distance: 5 });
    else if (p === 'name') { if (clips.includes('NAME')) echo('NAME', 2.5, 'stutter'); }
    else if (!BUILTIN.includes(p as Provocation)) ctx.emit({ type: 'line', id: p, text: '', speaker: 'nachhall' });
  }
}
