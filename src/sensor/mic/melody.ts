import { MicSignals } from './types';

export interface Note { t: number; durationS: number; semitone: number; }
/**
 * Das „Morgenlied“ aus docs/story.md: drei Töne wie „Mor-gen-rot“, Sol Mi Do (eine Treppe abwärts).
 * Die falsche Version des Nachhalls fällt am Ende zu tief (Sol Mi Sib) und klingt schief.
 */
export const MORGENLIED = [0, -3, -7];
export const MORGENLIED_FALSCH = [0, -3, -9];

/** Ab so vielen Halbtönen Abstand kann es ein neuer Ton sein. */
const STEP = 1.1;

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
    if (s.semitone !== null && s.sensor === 'ok' && (s.humming || this.cur)) {
      if (!this.cur) this.cur = { t0: s.t, sts: [], last: s.t };
      const c = this.cur;
      // Erst wenn die Tonhöhe ein paar Bilder lang woanders bleibt, ist es ein neuer Ton (Vibrato ist keiner).
      if (c.sts.length >= 3 && Math.abs(s.semitone - median(c.sts.slice(-20))) > STEP) this.away.push({ t: s.t, st: s.semitone });
      else { this.away = []; c.sts.push(s.semitone); c.last = s.t; }
      if (this.away.length >= 4) {
        const next = this.away;
        done = this.close();
        this.cur = { t0: next[next.length - 1].t, sts: [next[next.length - 1].st], last: s.t };
      }
    } else if (this.cur && s.t - this.cur.last > 0.08) done = this.close();
    if (!this.cur && this.notes.length && s.t - (this.notes[this.notes.length - 1].t + this.notes[this.notes.length - 1].durationS) > this.o.maxGapS!) this.notes = [];
    return done;
  }
  private away: { t: number; st: number }[] = [];
  private close(): Note | null {
    const c = this.cur!; this.cur = null; this.away = [];
    const dur = c.last - c.t0 + 0.02;
    if (dur < this.o.minNoteS!) return null;
    const n = { t: c.t0, durationS: dur, semitone: median(c.sts) };
    this.notes.push(n); if (this.notes.length > this.o.keep!) this.notes.shift();
    return n;
  }
  reset() { this.notes = []; this.cur = null; this.away = []; }

  /** Fertige Noten plus der Ton, der gerade läuft, sobald er lang genug ist. */
  private sequence(): Note[] {
    const seq = [...this.notes];
    const c = this.cur;
    if (c && c.last - c.t0 >= this.o.minNoteS!) seq.push({ t: c.t0, durationS: c.last - c.t0, semitone: median(c.sts) });
    return seq;
  }

  /** 0..1: wie genau die letzten Noten dem Muster (relative Halbtöne) entsprechen; 0 wenn zu wenig Noten. */
  score(pattern: number[] = MORGENLIED): number {
    const n = pattern.length; if (this.notes.length < n) return 0;
    const tail = this.notes.slice(-n), base = tail[0].semitone;
    let err = 0;
    for (let i = 0; i < n; i++) err += Math.abs(tail[i].semitone - base - pattern[i]);
    const maxErr = 0.8 * n;
    return Math.max(0, 1 - err / (maxErr * 2));
  }
  /**
   * Wie viele Töne des Musters der Spieler gerade richtig gesummt hat (für die Anzeige): die längste
   * Folge der letzten Noten, die zum Anfang des Musters passt (relativ, Toleranz `tol` Halbtöne).
   * Läuft ein Ton gerade noch, zählt er mit, sobald er lang genug ist.
   */
  progress(pattern: number[] = MORGENLIED, tol = 1.5): number {
    const seq = this.sequence();
    for (let k = Math.min(pattern.length, seq.length); k >= 1; k--) {
      const tail = seq.slice(-k), base = tail[0].semitone;
      if (tail.every((x, i) => Math.abs(x.semitone - base - pattern[i]) <= tol)) return k;
    }
    return 0;
  }

  /**
   * Nachsicht beim Lernen: Es zählt nur die Richtung. Jeder Ton muss hörbar tiefer (oder höher) sein als der
   * vorige, so wie im Muster; wie weit, ist egal (0,7 bis 9 Halbtöne). Liefert die Zahl der getroffenen Töne.
   */
  contour(pattern: number[] = MORGENLIED): number { return this.chain(pattern).length; }

  /** Längste passende Tonfolge, die beim letzten Ton endet. Wackler und Zwischentöne dürfen darin vorkommen. */
  private chain(pattern: number[]): Note[] {
    const seq = this.sequence().slice(-7);
    const fits = (a: Note, b: Note, i: number) => {
      const step = (b.semitone - a.semitone) * Math.sign(pattern[i] - pattern[i - 1]);
      return step >= 0.7 && step <= 9;
    };
    const back = (end: number, need: number): Note[] | null => {
      if (need === 1) return [seq[end]];
      for (let k = end - 1; k >= 0; k--) {
        if (!fits(seq[k], seq[end], need - 1)) continue;
        const rest = back(k, need - 1);
        if (rest) return [...rest, seq[end]];
      }
      return null;
    };
    for (let k = Math.min(pattern.length, seq.length); k >= 1; k--) {
      const c = back(seq.length - 1, k);
      if (c) return c;
    }
    return [];
  }

  /** Tonhöhe des Tons, der gerade läuft, in Halbtönen zum ersten Ton des Anlaufs (für den Punkt in der Anzeige). */
  current(pattern: number[] = MORGENLIED): number | null {
    if (!this.cur) return null;
    const now = median(this.cur.sts.slice(-6));
    const c = this.chain(pattern);
    return c.length >= 2 ? now - c[0].semitone : 0;
  }

  /** true, wenn jede Note max. 0,8 Halbtöne vom Muster abweicht. */
  matches(pattern: number[] = MORGENLIED): boolean {
    const n = pattern.length; if (this.notes.length < n) return false;
    const tail = this.notes.slice(-n), base = tail[0].semitone;
    return tail.every((x, i) => Math.abs(x.semitone - base - pattern[i]) <= 0.8);
  }
}
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
