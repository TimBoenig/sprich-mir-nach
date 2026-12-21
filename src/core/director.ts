/**
 * Director = the story state machine. Acts contain phases; phases are registered by
 * story/horror/ui modules. Exactly one phase is active.
 *
 *   ctx.director.register({
 *     id: 'act1.fuses', act: 'act1', checkpoint: true,
 *     enter(ctx) { ... }, update(ctx, dt) { ... }, exit(ctx) { ... },
 *   });
 *   ctx.director.goto('act1.fuses');
 *
 * Timers started with tag = phase id are cancelled automatically on exit.
 */
import type { GameContext } from './context';
import type { ActId } from './types';

export interface PhaseDef {
  id: string;
  act: ActId;
  /** Autosave when entering (respawn point after death). */
  checkpoint?: boolean;
  /** Spawn id passed to world.getSpawn() when respawning/jumping here. */
  spawn?: string;
  /** Default next phase for director.advance(). */
  next?: string;
  /** Registered by core stubs; a real module registering the same id replaces it silently. */
  fallback?: boolean;
  enter?(ctx: GameContext, from: string | null): void | Promise<void>;
  update?(ctx: GameContext, dt: number, timeInPhase: number): void;
  exit?(ctx: GameContext, to: string): void;
}

export class Director {
  private phases = new Map<string, PhaseDef>();
  private _current: PhaseDef | null = null;
  private _time = 0;
  private pending: string | null = null;
  private busy = false;
  private ctx!: GameContext;

  attach(ctx: GameContext): void { this.ctx = ctx; }

  register(def: PhaseDef): void {
    const existing = this.phases.get(def.id);
    if (existing && !existing.fallback && !def.fallback) console.warn(`[director] phase "${def.id}" registered twice, last wins`);
    if (existing && !existing.fallback && def.fallback) return;
    this.phases.set(def.id, def);
  }

  registerMany(defs: PhaseDef[]): void { defs.forEach((d) => this.register(d)); }
  has(id: string): boolean { return this.phases.has(id); }
  get(id: string): PhaseDef | undefined { return this.phases.get(id); }
  list(): PhaseDef[] { return [...this.phases.values()]; }

  get current(): string | null { return this._current?.id ?? null; }
  get act(): ActId { return this._current?.act ?? 'boot'; }
  get currentDef(): PhaseDef | null { return this._current; }
  /** Seconds in current phase (game time). */
  get time(): number { return this._time; }

  /** Switch phase. Safe to call from inside enter/update/exit (queued). */
  goto(id: string): void {
    if (!this.phases.has(id)) {
      console.error(`[director] unknown phase "${id}"`);
      return;
    }
    if (this.busy) { this.pending = id; return; }
    this.busy = true;
    const ctx = this.ctx;
    const prev = this._current;
    const next = this.phases.get(id)!;
    try {
      if (prev) {
        try { prev.exit?.(ctx, id); } catch (e) { console.error(`[director] exit ${prev.id}`, e); }
        ctx.timers.cancelTag(prev.id);
      }
      this._current = next;
      this._time = 0;
      if (!prev || prev.act !== next.act) ctx.bus.emit('act:change', { from: prev?.act ?? null, to: next.act });
      ctx.bus.emit('phase:change', { from: prev?.id ?? null, to: id, act: next.act });
      ctx.save.data.act = next.act;
      ctx.save.data.phase = id;
      if (next.checkpoint) ctx.save.checkpoint(id);
      // Enden und Menüs haben keinen Startpunkt und sind kein Stand zum Weiterspielen.
      else if (next.act !== 'boot' && next.act !== 'ending' && next.spawn) ctx.save.autosave(id);
      try {
        const r = next.enter?.(ctx, prev?.id ?? null);
        if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch((e) => this.enterFailed(id, e));
      } catch (e) { this.enterFailed(id, e); }
    } finally {
      this.busy = false;
    }
    if (this.pending) {
      const p = this.pending;
      this.pending = null;
      this.goto(p);
    }
  }

  /** Ohne `enter` läuft der Abschnitt nicht weiter: melden, damit der Kern einen Neustart anbietet. */
  private enterFailed(id: string, error: unknown): void {
    console.error(`[director] enter ${id}`, error);
    this.ctx.bus.emit('game:stuck', { phase: id, error });
  }

  /** Go to current phase's `next`. */
  advance(): void {
    const n = this._current?.next;
    if (n) this.goto(n);
    else console.warn(`[director] phase "${this.current}" has no next`);
  }

  update(dt: number): void {
    if (!this._current) return;
    this._time += dt;
    try { this._current.update?.(this.ctx, dt, this._time); } catch (e) { console.error(`[director] update ${this._current.id}`, e); }
  }
}
