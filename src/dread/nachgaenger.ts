/**
 * Der Nachgänger: geht dem Spieler auf dessen eigener Spur nach, durch Türen und Räume, aber nur, solange er nicht angesehen wird.
 * Reine Logik ohne Browser (tests/dread.wesen.test.ts). Darstellung und Ton: wesen.ts.
 *
 * Regeln, die der Spieler ohne Erklärung herausfinden kann:
 *  - Hinsehen hält ihn an. Blinzeln (Webcam) lässt ihn einen Schritt machen.
 *  - Wer ihn lange genug ansieht, wird ihn los.
 *  - Geschlossene Türen halten ihn eine Weile auf.
 *  - Ist er da, atmet er erst. Wer sich dann umdreht, erschrickt nur. Wer es nicht tut, wird berührt.
 */
import type { DifficultyRules } from '@core';
export interface SpurPunkt { x: number; z: number }

/** Weg des Spielers als Kette von Punkten in festem Abstand. */
export class Spur {
  static readonly GAP = 0.35;
  readonly points: SpurPunkt[] = [];
  constructor(private max = 90) {}

  /** Jedes Bild aufrufen. Nach einem Sprung (Neustart, Szene) beginnt die Spur von vorn. */
  add(x: number, z: number): void {
    const last = this.points[this.points.length - 1];
    if (last) {
      const d = Math.hypot(x - last.x, z - last.z);
      if (d < Spur.GAP) return;
      if (d > 1.6) this.points.length = 0;
    }
    this.points.push({ x, z });
    if (this.points.length > this.max) this.points.shift();
  }

  clear(): void { this.points.length = 0; }

  /** Der jüngste Punkt, der mindestens `distance` Meter Weg hinter dem Spieler liegt, samt Rest der Spur bis zum Spieler. */
  behind(distance: number): SpurPunkt[] | null {
    let way = 0;
    for (let i = this.points.length - 1; i > 0; i--) {
      way += Math.hypot(this.points[i].x - this.points[i - 1].x, this.points[i].z - this.points[i - 1].z);
      if (way >= distance) return this.points.slice(i - 1);
    }
    return null;
  }
}

export interface NachgaengerRegeln {
  /** Schrittlänge in Metern und Sekunden je Schritt. */
  step: number; every: number;
  /** So lange muss man ihn insgesamt ansehen, damit er geht. */
  stare: number;
  /** Abstand, in dem er stehen bleibt und atmet, und Zeit bis zur Berührung. */
  reach: number; grace: number;
  /** Danach gibt er von allein auf. */
  life: number;
  /** Zeit vor einer geschlossenen Tür. */
  door: number;
}
export const NACHGAENGER: Record<number, NachgaengerRegeln> = {
  2: { step: 0.5, every: 0.62, stare: 2.6, reach: 1.25, grace: 3.6, life: 60, door: 5 },
  3: { step: 0.55, every: 0.5, stare: 3.6, reach: 1.15, grace: 2.8, life: 75, door: 3.5 },
  4: { step: 0.6, every: 0.44, stare: 4.6, reach: 1.1, grace: 2.2, life: 85, door: 2.5 },
};

/** Regeln je Schwierigkeit: Schrittfolge, Zeit bis zur Berührung und wie lange man ihn ansehen muss. */
export const eased = (r: NachgaengerRegeln, d: Pick<DifficultyRules, 'mercy' | 'chase'>): NachgaengerRegeln =>
  ({ ...r, every: r.every / d.chase, grace: r.grace * d.mercy, stare: r.stare / Math.sqrt(d.mercy) });

export type NachgaengerSignal = 'step' | 'breath' | 'face' | 'touch' | 'knock' | 'open' | 'gone';
export interface NachgaengerSicht {
  player: SpurPunkt;
  seen: boolean;
  blinked: boolean;
  /** Was liegt auf dem nächsten Schritt? `stop`: dorthin geht er nie (sichere Kabine, Treppe, verschlossene Tür). */
  way(from: SpurPunkt, to: SpurPunkt): 'free' | 'door' | 'stop';
}

export class Nachgaenger {
  readonly pos: SpurPunkt;
  /** Blickpunkte, die noch vor ihm liegen. */
  private path: SpurPunkt[];
  private wait: number;
  private stared = 0;
  private age = 0;
  private near = -1;
  private doorFor = -1;
  steps = 0;
  done = false;

  constructor(path: SpurPunkt[], readonly rules: NachgaengerRegeln) {
    this.pos = { ...path[0] };
    this.path = path.slice(1).map((p) => ({ ...p }));
    this.wait = rules.every * 2;
  }

  get distance(): number { return this.last; }
  private last = Infinity;

  private end(s: NachgaengerSignal): NachgaengerSignal { this.done = true; return s; }

  update(dt: number, v: NachgaengerSicht): NachgaengerSignal | null {
    if (this.done) return null;
    this.age += dt;
    const tail = this.path[this.path.length - 1] ?? this.pos;
    if (Math.hypot(v.player.x - tail.x, v.player.z - tail.z) >= Spur.GAP) this.path.push({ ...v.player });
    const d = this.last = Math.hypot(v.player.x - this.pos.x, v.player.z - this.pos.z);

    if (v.seen) {
      // Wer sich umdreht, während er schon hinter einem steht, sieht ihm ins Gesicht.
      if (this.near >= 0 && d < this.rules.reach + 0.9) return this.end('face');
      this.stared += dt;
      if (this.stared >= this.rules.stare) return this.end('gone');
      if (!v.blinked) return null;
      this.wait = 0; // ein Lidschlag, ein Schritt
    } else this.stared = Math.max(0, this.stared - dt * 0.15);
    if (this.age > this.rules.life && this.near < 0) return this.end('gone');

    if (d <= this.rules.reach) {
      if (this.near < 0) { this.near = 0; return 'breath'; }
      this.near += dt;
      return this.near >= this.rules.grace ? this.end('touch') : null;
    }
    // Weggegangen: Die Frist beginnt neu.
    if (this.near >= 0 && d > this.rules.reach + 0.8) this.near = -1;

    this.wait -= dt;
    if (this.wait > 0) return null;
    this.wait = this.rules.every;
    const next = this.ahead(Math.min(this.rules.step, d - this.rules.reach + 0.05));
    const way = v.way(this.pos, next);
    if (way === 'stop') return this.end('gone');
    if (way === 'door') {
      if (this.doorFor < 0) { this.doorFor = 0; return 'knock'; }
      this.doorFor += this.rules.every;
      if (this.doorFor < this.rules.door) return null;
      this.doorFor = -1;
      return 'open';
    }
    this.doorFor = -1;
    this.take(next);
    this.steps++;
    return 'step';
  }

  /** Punkt `len` Meter weiter auf der Spur. */
  private ahead(len: number): SpurPunkt {
    let at: SpurPunkt = this.pos, left = len;
    for (const p of this.path) {
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (d >= left) return { x: at.x + ((p.x - at.x) / d) * left, z: at.z + ((p.z - at.z) / d) * left };
      left -= d; at = p;
    }
    return { ...at };
  }
  private take(to: SpurPunkt): void {
    // Abgelaufene Punkte vergessen
    let left = Math.hypot(to.x - this.pos.x, to.z - this.pos.z) + 1e-6, at: SpurPunkt = this.pos;
    while (this.path.length) {
      const d = Math.hypot(this.path[0].x - at.x, this.path[0].z - at.z);
      if (d > left) break;
      left -= d; at = this.path.shift()!;
    }
    this.pos.x = to.x; this.pos.z = to.z;
  }
}
