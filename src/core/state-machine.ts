/**
 * Small generic state machine for any mechanic (blind phase, gesture lock, lockdown...).
 *
 *   const sm = new StateMachine<'idle'|'warn'|'blind'>('idle', {
 *     idle:  { update: (dt, t) => {...} },
 *     blind: { enter: () => {...}, exit: () => {...} },
 *   });
 *   sm.go('blind'); sm.update(dt); sm.time // seconds in current state
 */
export interface StateDef<S extends string, C = void> {
  enter?(from: S | null, ctx: C): void;
  update?(dt: number, timeInState: number, ctx: C): void;
  exit?(to: S, ctx: C): void;
  /** Allowed next states; omitted = any. */
  to?: readonly S[];
}

export class StateMachine<S extends string, C = void> {
  private _state: S;
  private _prev: S | null = null;
  private _time = 0;
  private transitioning = false;
  private queued: S | null = null;
  private listeners = new Set<(from: S, to: S) => void>();

  constructor(initial: S, private defs: Partial<Record<S, StateDef<S, C>>>, private ctx?: C) {
    this._state = initial;
    this.defs[initial]?.enter?.(null, this.ctx as C);
  }

  get state(): S { return this._state; }
  get previous(): S | null { return this._prev; }
  /** Seconds spent in the current state. */
  get time(): number { return this._time; }
  is(...states: S[]): boolean { return states.includes(this._state); }

  can(to: S): boolean {
    const allowed = this.defs[this._state]?.to;
    return !allowed || allowed.includes(to);
  }

  go(to: S, force = false): boolean {
    if (!force && !this.can(to)) {
      console.warn(`[sm] transition ${this._state} -> ${to} not allowed`);
      return false;
    }
    if (this.transitioning) {
      this.queued = to;
      return true;
    }
    this.transitioning = true;
    const from = this._state;
    this.defs[from]?.exit?.(to, this.ctx as C);
    this._prev = from;
    this._state = to;
    this._time = 0;
    this.defs[to]?.enter?.(from, this.ctx as C);
    this.transitioning = false;
    for (const fn of this.listeners) fn(from, to);
    if (this.queued !== null) {
      const q = this.queued;
      this.queued = null;
      this.go(q, true);
    }
    return true;
  }

  update(dt: number): void {
    this._time += dt;
    this.defs[this._state]?.update?.(dt, this._time, this.ctx as C);
  }

  onChange(fn: (from: S, to: S) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}
