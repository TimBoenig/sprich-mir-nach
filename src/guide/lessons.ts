/**
 * Einweisung: zeigt eine Taste genau dann, wenn sie zum ersten Mal gebraucht wird, und verschwindet, sobald
 * der Spieler sie benutzt hat. Wer von selbst losläuft, sieht sie nie. Reine Logik, getestet in tests/lessons.test.ts;
 * gezeichnet wird in src/guide/index.ts.
 */
export type LessonId = 'look' | 'move' | 'run' | 'hint' | 'torch';

/** Was gerade passiert. Wird jedes Bild übergeben. */
export interface LessonView {
  dt: number;
  /** Der Spieler kann sich frei bewegen und muss auf nichts anderes achten (kein Menü, keine Sensor-Aufgabe). */
  free: boolean;
  /** Blickrichtung (rad) und Ort (m). */
  yaw: number; pitch: number; x: number; z: number;
  /** Abstand zum nächsten Wegpunkt, null ohne Ziel mit Ort. */
  dist: number | null;
  act: number;
  /** Der Wegweiser ist gerade nicht zu sehen, ließe sich aber zeigen. */
  wayHidden: boolean;
  /** Das Taschenlicht ist gerade an. */
  torch: boolean;
  pressed(action: 'run' | 'hint' | 'flashlight'): boolean;
}

/** So lange darf der Spieler es selbst herausfinden (s). */
const PATIENCE: Record<LessonId, number> = { look: 1.5, move: 1.5, run: 1.5, hint: 8, torch: 2 };
/** Danach verschwindet der Hinweis auch ungenutzt (s). Umsehen und Gehen bleiben, bis es klappt. */
const SHOWN_MAX: Record<LessonId, number> = { look: Infinity, move: Infinity, run: 8, hint: 12, torch: 9 };
const ORDER: LessonId[] = ['look', 'move', 'torch', 'hint', 'run'];
const LOOK_RAD = 0.45;
const MOVE_M = 1.2;
/** Erst bei einem längeren Weg lohnt sich Rennen. */
const RUN_M = 7;
/** Größere Sprünge in einem Bild sind Türen, Szenenwechsel oder geführte Blicke. */
const JUMP_M = 0.8, JUMP_RAD = 0.7;

export class Lessons {
  private turned = 0;
  private walked = 0;
  private last: { yaw: number; pitch: number; x: number; z: number } | null = null;
  private waited: Partial<Record<LessonId, number>> = {};
  private shown = 0;
  private now: LessonId | null = null;

  /** `learned` merkt sich Gelerntes über Abschnitte und Spielstände hinweg. */
  constructor(private known: (id: LessonId) => boolean, private learned: (id: LessonId) => void) {}

  reset(): void { this.turned = this.walked = this.shown = 0; this.last = null; this.waited = {}; this.now = null; }

  /** Gibt zurück, welcher Hinweis jetzt zu sehen ist. */
  update(v: LessonView): LessonId | null {
    const l = this.last;
    this.last = { yaw: v.yaw, pitch: v.pitch, x: v.x, z: v.z };
    if (!v.free) return null;
    if (l) {
      const turn = Math.abs(Math.atan2(Math.sin(v.yaw - l.yaw), Math.cos(v.yaw - l.yaw))) + Math.abs(v.pitch - l.pitch);
      const step = Math.hypot(v.x - l.x, v.z - l.z);
      if (turn < JUMP_RAD) this.turned += turn;
      if (step < JUMP_M) this.walked += step;
    }
    if (this.turned > LOOK_RAD) this.learn('look');
    if (this.walked > MOVE_M) this.learn('move');
    if (v.pressed('run')) this.learn('run');
    if (v.pressed('hint')) this.learn('hint');
    if (v.pressed('flashlight')) this.learn('torch');

    if (this.now) {
      this.shown += v.dt;
      if (this.shown > SHOWN_MAX[this.now]) this.learn(this.now);
      else return this.now;
    }
    for (const id of ORDER) {
      if (this.known(id)) continue;
      if (!this.wanted(id, v)) { this.waited[id] = 0; continue; }
      const w = this.waited[id] = (this.waited[id] ?? 0) + v.dt;
      if (w >= PATIENCE[id]) { this.now = id; this.shown = 0; return id; }
      if (id === 'look') return null; // erst umsehen, dann gehen
    }
    return null;
  }

  private wanted(id: LessonId, v: LessonView): boolean {
    switch (id) {
      case 'look': return true;
      case 'move': return v.dist !== null;
      case 'run': return this.known('move') && v.dist !== null && v.dist > RUN_M;
      case 'hint': return v.act >= 2 && v.wayHidden;
      case 'torch': return v.act >= 2 && v.torch;
    }
  }

  private learn(id: LessonId): void {
    if (!this.known(id)) this.learned(id);
    if (this.now === id) { this.now = null; this.shown = 0; }
  }
}
