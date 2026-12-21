/**
 * Game-time timers (stop while paused). Use tags to cancel everything a phase/mechanic started:
 *   ctx.timers.after(2, () => scare(), 'act2.hall');  ctx.timers.cancelTag('act2.hall');
 * Async scripting:
 *   await ctx.timers.wait(1.5);
 *   await ctx.timers.waitFor(() => ctx.sensors.camera.eyesClosed, 10); // true if met, false on timeout
 */
export interface TimerHandle { cancel(): void; readonly done: boolean; }

interface Timer {
  at: number;
  interval: number | null;
  fn: () => void;
  tag: string | null;
  cancelled: boolean;
  done: boolean;
}

interface Waiter {
  pred: () => boolean;
  deadline: number | null;
  resolve: (ok: boolean) => void;
  tag: string | null;
}

export class Scheduler {
  private timers: Timer[] = [];
  private waiters: Waiter[] = [];
  private _now = 0;

  get now(): number { return this._now; }

  after(seconds: number, fn: () => void, tag: string | null = null): TimerHandle {
    return this.add({ at: this._now + seconds, interval: null, fn, tag, cancelled: false, done: false });
  }

  every(seconds: number, fn: () => void, tag: string | null = null): TimerHandle {
    return this.add({ at: this._now + seconds, interval: Math.max(1e-3, seconds), fn, tag, cancelled: false, done: false });
  }

  wait(seconds: number, tag: string | null = null): Promise<void> {
    return new Promise((resolve) => this.after(seconds, resolve, tag));
  }

  /** Resolves true when pred() is true (checked each update), false after timeout seconds. */
  waitFor(pred: () => boolean, timeout: number | null = null, tag: string | null = null): Promise<boolean> {
    if (pred()) return Promise.resolve(true);
    return new Promise((resolve) => {
      this.waiters.push({ pred, deadline: timeout === null ? null : this._now + timeout, resolve, tag });
    });
  }

  /** Cancels timers with this tag; pending waitFor() with the tag resolve false, wait() never resolves. */
  cancelTag(tag: string): void {
    for (const t of this.timers) if (t.tag === tag) t.cancelled = true;
    const keep: Waiter[] = [];
    for (const w of this.waiters) (w.tag === tag ? w.resolve(false) : keep.push(w));
    this.waiters = keep;
  }

  cancelAll(): void {
    for (const t of this.timers) t.cancelled = true;
    for (const w of this.waiters) w.resolve(false);
    this.waiters = [];
  }

  update(dt: number): void {
    this._now += dt;
    const due = this.timers.filter((t) => !t.cancelled && t.at <= this._now).sort((a, b) => a.at - b.at);
    for (const t of due) {
      if (t.cancelled) continue;
      try { t.fn(); } catch (err) { console.error('[timers]', err); }
      if (t.interval !== null && !t.cancelled) t.at += t.interval;
      else t.done = true;
    }
    this.timers = this.timers.filter((t) => !t.cancelled && !t.done);

    if (this.waiters.length) {
      const keep: Waiter[] = [];
      for (const w of this.waiters) {
        let ok = false;
        try { ok = w.pred(); } catch (err) { console.error('[timers] waitFor', err); }
        if (ok) w.resolve(true);
        else if (w.deadline !== null && this._now >= w.deadline) w.resolve(false);
        else keep.push(w);
      }
      this.waiters = keep;
    }
  }

  private add(t: Timer): TimerHandle {
    this.timers.push(t);
    return {
      cancel: () => { t.cancelled = true; },
      get done() { return t.done || t.cancelled; },
    };
  }
}
