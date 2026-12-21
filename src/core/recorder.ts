/**
 * Ring buffer of the last seconds of sensor + game state, for the fail-replay card
 * ("why did I die?") and stream overlays. Memory only, never stored or uploaded.
 */
import type { SensorHub } from './sensors';

export interface RecorderSample {
  t: number;
  phase: string | null;
  eyesClosed: boolean;
  faceVisible: boolean;
  gesture: string | null;
  headRoll: number;
  micLevel: number;
  micPeak: number;
  speaking: boolean;
  /** Event names that happened since the previous sample. */
  events: string[];
}

export class Recorder {
  readonly hz = 20;
  readonly seconds = 15;
  private buf: RecorderSample[] = [];
  private acc = 0;
  private pendingEvents: string[] = [];

  mark(eventName: string): void {
    if (this.pendingEvents.length < 16) this.pendingEvents.push(eventName);
  }

  update(realDt: number, now: number, phase: string | null, s: SensorHub): void {
    this.acc += realDt;
    const step = 1 / this.hz;
    if (this.acc < step) return;
    this.acc %= step;
    const c = s.camera, m = s.mic;
    this.buf.push({
      t: now, phase,
      eyesClosed: c.eyesClosed, faceVisible: c.faceVisible, gesture: c.gesture, headRoll: c.head.roll,
      micLevel: m.level, micPeak: m.peak, speaking: m.speaking,
      events: this.pendingEvents,
    });
    this.pendingEvents = [];
    const max = this.hz * this.seconds;
    if (this.buf.length > max) this.buf.splice(0, this.buf.length - max);
  }

  /** Snapshot of the last `seconds` (copy). */
  last(seconds = this.seconds): RecorderSample[] {
    return this.buf.slice(-Math.ceil(seconds * this.hz)).map((s) => ({ ...s, events: [...s.events] }));
  }

  clear(): void { this.buf = []; }
}
