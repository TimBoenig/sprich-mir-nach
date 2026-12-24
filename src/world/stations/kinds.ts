import type * as THREE from 'three';
import type { CarryItem, PlayerPin, WorldContext } from '../interact/types';
import { Station } from './Station';
import { tr } from '../../i18n/lang';

/**
 * Platz-Station: Der Spieler stellt oder setzt sich an einen festen Platz (Mikrofon, Kamera, Spiegel).
 * Die eigentliche Aufgabe (sprechen, lächeln, Augen zu) wertet der Spielkern über die Sensoren aus
 * und ruft danach complete() oder release() auf.
 */
export class SeatStation extends Station {
  readonly kind = 'platz';
  engaged = false;
  /** Spieler darf selbst wieder aufstehen. */
  allowLeave = true;
  constructor(id: string, ctx: WorldContext, private pin: PlayerPin, private onLook: (status: string, engaged: boolean) => void, readonly promptText: string) { super(id, ctx); }

  prompt(): string | null {
    if (!this.usable) return null;
    if (this.engaged) return this.allowLeave ? tr('Aufstehen') : null;
    return this.promptText;
  }
  use(): void {
    if (!this.usable) return;
    if (this.engaged) { if (this.allowLeave) this.release(); } else this.engage();
  }
  /** Spieler an den Platz binden. */
  engage(): void {
    if (this.engaged || !this.usable) return;
    this.engaged = true; this.status = 'active';
    this.ctx.pinPlayer(this.pin, this.id);
    this.refresh(); this.change('engaged');
  }
  /** Spieler freigeben, ohne die Station abzuschließen. */
  release(): void {
    if (!this.engaged) return;
    this.engaged = false;
    if (this.status === 'active') this.status = 'idle';
    this.ctx.pinPlayer(null);
    this.refresh(); this.change('released');
  }
  override complete(): void { const was = this.engaged; this.engaged = false; if (was) this.ctx.pinPlayer(null); super.complete(); }
  protected override onReset(): void { if (this.engaged) this.ctx.pinPlayer(null); this.engaged = false; }
  protected override refresh(): void { this.onLook(this.status, this.engaged); }
  override dispose(): void { if (this.engaged) this.ctx.pinPlayer(null); }
}

/** Schalterkasten: mehrere Kippschalter, erledigt, wenn sie dem Zielmuster entsprechen. */
export class SwitchStation extends Station {
  readonly kind = 'schalter';
  values: boolean[];
  constructor(id: string, ctx: WorldContext, initial: boolean[], readonly target: boolean[] | null, private onLook: (values: boolean[], status: string) => void) {
    super(id, ctx); this.values = [...initial]; this.initial = [...initial];
  }
  private initial: boolean[];
  flip(i: number, by: 'player' | 'script' = 'player'): void {
    if (by === 'player' && !this.usable) return;
    this.values[i] = !this.values[i];
    this.refresh();
    this.change({ index: i, on: this.values[i], values: [...this.values], by });
    this.check();
  }
  set(values: boolean[]): void { this.values = [...values]; this.refresh(); this.check(); }
  private check(): void {
    if (!this.target) return;
    const n = this.values.filter((v, i) => v === this.target![i]).length;
    this.progress(n / this.values.length);
    if (n === this.values.length && this.status !== 'off') this.complete();
  }
  protected override onReset(): void { this.values = [...this.initial]; }
  protected override refresh(): void { this.onLook(this.values, this.status); }
  protected override saveExtra() { return { values: [...this.values] }; }
  protected override loadExtra(s: Record<string, unknown>) { if (Array.isArray(s.values)) this.values = [...(s.values as boolean[])]; }
}

/** Drehregler: Taste halten dreht hin und her, loslassen im Zielbereich erledigt die Aufgabe. */
export class DialStation extends Station {
  readonly kind = 'regler';
  value = 0;
  private dir = 1;
  private sent = 0;
  constructor(id: string, ctx: WorldContext, readonly targetMin: number, readonly targetMax: number, readonly speed: number, private onLook: (value: number, inTarget: boolean, status: string) => void) { super(id, ctx); }
  get inTarget(): boolean { return this.value >= this.targetMin && this.value <= this.targetMax; }
  turn(dt: number): void {
    if (!this.usable) return;
    this.status = 'active';
    this.value += this.dir * this.speed * dt;
    if (this.value >= 1) { this.value = 1; this.dir = -1; } else if (this.value <= 0) { this.value = 0; this.dir = 1; }
    if (Math.abs(this.value - this.sent) > 0.02) { this.sent = this.value; this.change({ value: this.value, inTarget: this.inTarget }); }
    this.refresh();
  }
  letGo(): void {
    if (this.status !== 'active') return;
    if (this.inTarget) this.complete(); else { this.status = 'idle'; this.fail('daneben'); this.refresh(); }
  }
  setValue(v: number): void { this.value = Math.max(0, Math.min(1, v)); this.refresh(); }
  protected override onReset(): void { this.value = 0; this.dir = 1; }
  protected override refresh(): void { this.onLook(this.value, this.inTarget, this.status); }
  protected override saveExtra() { return { value: this.value }; }
  protected override loadExtra(s: Record<string, unknown>) { if (typeof s.value === 'number') this.value = s.value; }
}

/** Ablage: nimmt einen passenden Gegenstand auf (Tasse auf die Untertasse, Band in die Maschine). */
export class SlotStation extends Station {
  readonly kind = 'ablage';
  item: CarryItem | null = null;
  /** Gegenstand lässt sich wieder herausnehmen. */
  takeBack = true;
  constructor(id: string, ctx: WorldContext, readonly accepts: string[], private anchor: THREE.Object3D, readonly label: string, private completeOnPlace = true) { super(id, ctx); }

  prompt(held: CarryItem | null): string | null {
    if (this.status === 'off') return null;
    if (this.item) return !held && this.takeBack && this.status !== 'done' ? tr('{name} nehmen', { name: this.item.name }) : null;
    if (!held) return null;
    return this.fits(held) ? (this.label === 'hinstellen' ? tr('{name} hinstellen', { name: held.name }) : tr('{name} abstellen', { name: held.name })) : null;
  }
  fits(item: CarryItem): boolean { return this.accepts.some((t) => item.tags.includes(t)); }
  use(held: CarryItem | null): void {
    if (this.status === 'off') return;
    if (this.item) {
      if (!held && this.takeBack && this.status !== 'done') {
        const it = this.item; this.item = null; this.status = 'idle';
        this.ctx.takeItem(it); this.change({ item: null });
      }
      return;
    }
    if (held && this.fits(held)) { const it = this.ctx.releaseItem(); if (it) this.put(it); }
  }
  /** Gegenstand hineinlegen (auch per Skript). */
  put(item: CarryItem): void {
    this.item = item;
    this.anchor.add(item.object);
    item.object.position.set(0, 0, 0); item.object.rotation.set(0, 0, 0); item.object.scale.setScalar(1);
    this.ctx.events.emit('item:place', { item: item.id, slot: this.id });
    this.change({ item: item.id });
    if (this.completeOnPlace) this.complete();
  }
  /** Nach einem Raum-Umbau den Gegenstand still wieder einsetzen. */
  restore(item: CarryItem): void {
    this.item = item; this.anchor.add(item.object);
    item.object.position.set(0, 0, 0); item.object.rotation.set(0, 0, 0); item.object.scale.setScalar(1);
  }
  /** Gegenstand herauslösen, ohne ihn dem Spieler zu geben. */
  eject(): CarryItem | null { const it = this.item; this.item = null; it?.object.removeFromParent(); return it; }
  protected override saveExtra() { return { item: this.item?.id ?? null }; }
}

/** Halte-Station: Taste eine Weile halten (Wasser kochen, gießen, Band spulen). */
export class HoldStation extends Station {
  readonly kind = 'halten';
  elapsed = 0;
  private holding = false;
  constructor(id: string, ctx: WorldContext, readonly seconds: number, readonly needs: string | null, readonly promptText: string, private onLook: (progress: number, holding: boolean, status: string) => void) { super(id, ctx); }
  prompt(held: CarryItem | null): string | null {
    if (!this.usable) return null;
    if (this.needs && !held?.tags.includes(this.needs)) return null;
    return tr('{was} (halten)', { was: this.promptText });
  }
  holdFor(dt: number, held: CarryItem | null): void {
    if (!this.usable || (this.needs && !held?.tags.includes(this.needs))) return;
    if (!this.holding) { this.holding = true; this.change('start'); }
    this.status = 'active';
    this.elapsed += dt;
    this.progress(this.elapsed / this.seconds);
    if (this.elapsed >= this.seconds) { this.holding = false; this.complete(); }
    this.refresh();
  }
  letGo(): void {
    if (!this.holding) return;
    this.holding = false;
    if (this.status === 'active') { this.status = 'idle'; this.change('stop'); }
    this.refresh();
  }
  override update(dt: number): void {
    // Fortschritt läuft langsam zurück, wenn man loslässt
    if (!this.holding && this.status === 'idle' && this.elapsed > 0) { this.elapsed = Math.max(0, this.elapsed - dt * 0.5); this.refresh(); }
  }
  protected override onReset(): void { this.elapsed = 0; this.holding = false; }
  protected override refresh(): void { this.onLook(Math.min(1, this.elapsed / this.seconds), this.holding, this.status); }
  protected override saveExtra() { return { elapsed: this.elapsed }; }
  protected override loadExtra(s: Record<string, unknown>) { if (typeof s.elapsed === 'number') this.elapsed = s.elapsed; }
}

/** Tastenfolge: Knöpfe in der richtigen Reihenfolge drücken. Ein falscher Knopf setzt zurück. */
export class SequenceStation extends Station {
  readonly kind = 'tasten';
  entered: number[] = [];
  constructor(id: string, ctx: WorldContext, readonly order: number[], private onLook: (entered: number[], status: string, wrong: boolean) => void) { super(id, ctx); }
  press(i: number): void {
    if (!this.usable) return;
    this.change({ button: i });
    if (this.order[this.entered.length] === i) {
      this.entered.push(i);
      this.progress(this.entered.length / this.order.length);
      this.onLook(this.entered, this.status, false);
      if (this.entered.length === this.order.length) this.complete();
    } else {
      this.entered = [];
      this.fail('falsch');
      this.onLook(this.entered, this.status, true);
    }
  }
  protected override onReset(): void { this.entered = []; }
  protected override refresh(): void { this.onLook(this.entered, this.status, false); }
}
