/** Small, allocation-free smoothing helpers. All times are in milliseconds. */

/** Exponential moving average with a time constant, frame-rate independent. */
export function ema(prev: number, value: number, dtMs: number, tauMs: number): number {
  if (!Number.isFinite(prev)) return value;
  if (tauMs <= 0 || dtMs <= 0) return dtMs <= 0 ? prev : value;
  const a = 1 - Math.exp(-dtMs / tauMs);
  return prev + (value - prev) * a;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * A value that only switches after the new raw value has been observed
 * continuously for a minimum time. Used to debounce flickering detections.
 */
export class Debounced<T> {
  value: T;
  /** Time of the last accepted change. */
  changedAt: number;
  private candidate: T | undefined;
  private candidateSince = -1;

  constructor(
    initial: T,
    /** How long a raw value must persist before it is accepted. May depend on the target value. */
    private holdMs: number | ((next: T, current: T) => number),
    t0 = 0,
  ) {
    this.value = initial;
    this.changedAt = t0;
  }

  update(raw: T, t: number): T {
    if (raw === this.value) {
      this.candidateSince = -1;
      this.candidate = undefined;
      return this.value;
    }
    if (this.candidateSince < 0 || raw !== this.candidate) {
      this.candidate = raw;
      this.candidateSince = t;
    }
    const need = typeof this.holdMs === 'function' ? this.holdMs(raw, this.value) : this.holdMs;
    if (t - this.candidateSince >= need) {
      this.value = raw;
      this.changedAt = t;
      this.candidateSince = -1;
      this.candidate = undefined;
    }
    return this.value;
  }

  /** Force a value immediately. */
  set(v: T, t: number): void {
    if (v !== this.value) this.changedAt = t;
    this.value = v;
    this.candidateSince = -1;
    this.candidate = undefined;
  }

  forMs(t: number): number {
    return Math.max(0, t - this.changedAt);
  }
}

/** Boolean debounce with separate on/off hold times. */
export class DebouncedBool extends Debounced<boolean> {
  constructor(onMs: number, offMs: number, initial = false, t0 = 0) {
    super(initial, (next) => (next ? onMs : offMs), t0);
  }
}

/** Counts timestamps inside a sliding window (e.g. blinks per minute). */
export class WindowCounter {
  private times: number[] = [];
  private firstT = -1;
  constructor(private windowMs: number) {}

  add(t: number): void {
    if (this.firstT < 0) this.firstT = t;
    this.times.push(t);
  }

  /** Events per minute, extrapolated while less than one window has elapsed. */
  ratePerMinute(t: number): number {
    if (this.firstT < 0) this.firstT = t;
    while (this.times.length && t - this.times[0] > this.windowMs) this.times.shift();
    const span = Math.max(10_000, Math.min(this.windowMs, t - this.firstT));
    return (this.times.length * 60_000) / span;
  }

  reset(): void {
    this.times.length = 0;
    this.firstT = -1;
  }
}

/**
 * The player's own resting level of a value: a percentile over a sliding window. One sample per 100 ms;
 * `value` is null until about one second was seen, then recomputed twice a second.
 */
export class RestLevel {
  value: number | null = null;
  private samples: { t: number; v: number }[] = [];
  private nextAt = 0;
  constructor(private windowMs: number, private share: number) {}

  add(v: number, t: number): void {
    const last = this.samples[this.samples.length - 1];
    if (last && t - last.t < 100) return;
    this.samples.push({ t, v });
    while (t - this.samples[0].t > this.windowMs) this.samples.shift();
    if (t < this.nextAt || this.samples.length < 8) return;
    this.nextAt = t + 500;
    const sorted = this.samples.map((x) => x.v).sort((a, b) => a - b);
    this.value = sorted[Math.floor((sorted.length - 1) * this.share)];
  }
}
