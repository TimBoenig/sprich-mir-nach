import { MicSignals } from './types';

export interface Note { t: number; durationS: number; semitone: number; }
/** Das „Morgenlied“ aus docs/story.md: Sol Mi Sol La Sol, relative Halbtöne. */
export const MORGENLIED = [0, -3, 0, 2, 0];
export const MORGENLIED_FALSCH = [0, -3, 0, 2, -1];

/**
 * Zerlegt gesummte Töne in Noten und vergleicht die letzten Noten relativ (Transposition egal).
 * Verlässlich ist das nur für ruhiges, klares Summen; Toleranz ±0,8 Halbtöne pro Intervall.
 */
export class MelodyTracker {
  notes: Note[] = [];
  private cur: { t0: number; sts: number[]; last: number } | null = null;
  constructor(private o: { minNoteS?: number; maxGapS?: number; keep?: number } = {}) { this.o = { minNoteS: 0.15, maxGapS: 1.2, keep: 12, ...o }; }

  /** Pro Frame aufrufen. Gibt eine fertige Note zurück, sobald sie endet. */
  feed(s: MicSignals): Note | null {
    let done: Note | null = null;
    if (s.humming && s.semitone !== null && s.sensor === 'ok') {
      if (this.cur && Math.abs(s.semitone - median(this.cur.sts)) > 0.9) done = this.close(); // Tonwechsel
      if (!this.cur) this.cur = { t0: s.t, sts: [], last: s.t };
      this.cur.sts.push(s.semitone); this.cur.last = s.t;
    } else if (this.cur && s.t - this.cur.last > 0.08) done = this.close();
    if (this.notes.length && s.t - (this.notes[this.notes.length - 1].t + this.notes[this.notes.length - 1].durationS) > this.o.maxGapS!) this.notes = [];
    return done;
  }
  private close(): Note | null {
    const c = this.cur!; this.cur = null;
    const dur = c.last - c.t0 + 0.02;
    if (dur < this.o.minNoteS!) return null;
    const n = { t: c.t0, durationS: dur, semitone: median(c.sts) };
    this.notes.push(n); if (this.notes.length > this.o.keep!) this.notes.shift();
    return n;
  }
  reset() { this.notes = []; this.cur = null; }

  /** 0..1: wie genau die letzten Noten dem Muster (relative Halbtöne) entsprechen; 0 wenn zu wenig Noten. */
  score(pattern: number[] = MORGENLIED): number {
    const n = pattern.length; if (this.notes.length < n) return 0;
    const tail = this.notes.slice(-n), base = tail[0].semitone;
    let err = 0;
    for (let i = 0; i < n; i++) err += Math.abs(tail[i].semitone - base - pattern[i]);
    const maxErr = 0.8 * n;
    return Math.max(0, 1 - err / (maxErr * 2));
  }
  /** true, wenn jede Note max. 0,8 Halbtöne vom Muster abweicht. */
  matches(pattern: number[] = MORGENLIED): boolean {
    const n = pattern.length; if (this.notes.length < n) return false;
    const tail = this.notes.slice(-n), base = tail[0].semitone;
    return tail.every((x, i) => Math.abs(x.semitone - base - pattern[i]) <= 0.8);
  }
}
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
