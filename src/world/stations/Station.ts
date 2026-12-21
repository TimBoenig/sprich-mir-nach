import type { WorldContext } from '../interact/types';

export type StationStatus = 'idle' | 'active' | 'done' | 'off';

/** Gemeinsame Basis aller Aufgaben-Stationen. Der Spielkern hört auf station:* und steuert über diese Methoden. */
export abstract class Station {
  status: StationStatus = 'idle';
  abstract readonly kind: string;

  constructor(readonly id: string, protected ctx: WorldContext) {}

  /** Station abschalten (nicht benutzbar) oder wieder freigeben. */
  setEnabled(on: boolean): void {
    if (!on) this.status = 'off';
    else if (this.status === 'off') this.status = 'idle';
    this.refresh();
  }

  get usable(): boolean { return this.status !== 'off' && this.status !== 'done'; }

  /** Als erledigt markieren (auch von außen, z. B. wenn der Kern die Sensor-Aufgabe abnimmt). */
  complete(): void {
    if (this.status === 'done') return;
    this.status = 'done';
    this.refresh();
    this.ctx.events.emit('station:complete', { station: this.id, kind: this.kind });
  }

  fail(reason: string): void { this.ctx.events.emit('station:fail', { station: this.id, kind: this.kind, reason }); }

  /** Zurück auf Anfang. */
  reset(): void { this.status = 'idle'; this.onReset(); this.refresh(); }

  protected change(value: unknown): void { this.ctx.events.emit('station:change', { station: this.id, kind: this.kind, value }); }
  protected progress(p: number): void { this.ctx.events.emit('station:progress', { station: this.id, kind: this.kind, progress: Math.max(0, Math.min(1, p)) }); }

  protected onReset(): void {}
  /** Aussehen an den Zustand anpassen. */
  protected refresh(): void {}
  update(_dt: number, _time: number): void {}

  getState(): unknown { return { status: this.status, ...this.saveExtra() }; }
  setState(s: unknown): void {
    const st = s as { status?: StationStatus };
    if (st?.status) this.status = st.status;
    this.loadExtra(s as Record<string, unknown>);
    this.refresh();
  }
  protected saveExtra(): Record<string, unknown> { return {}; }
  protected loadExtra(_s: Record<string, unknown>): void {}
  dispose(): void {}
}
