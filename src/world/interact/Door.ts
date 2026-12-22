import * as THREE from 'three';
import { WALL_T, type DoorOptions } from '../core/defs';
import { makeBox, type Box } from '../core/collision';
import { ball, cyl, disc, label, put, rbox, torus } from '../build/shapes';
import type { Interactable, UseContext, WorldContext } from './types';
import { tr } from '../../i18n/lang';

export interface DoorPlacement {
  id: string;
  /** Achse, entlang der die Wand läuft. */
  axis: 'x' | 'z';
  /** Mitte der Öffnung entlang der Wand und Lage der Wandmitte quer dazu. */
  at: number; plane: number;
  width: number; height: number;
  /** Höhe der Schwelle. */
  y?: number;
  rooms: [string, string];
}

export interface DoorState { angle: number; locked: boolean }

const OPEN_ANGLE = THREE.MathUtils.degToRad(100);

/** Drehtür zwischen zwei Räumen. Schwingt vom Spieler weg, kann klemmen, rütteln, zuschlagen. */
export class Door implements Interactable {
  readonly id: string;
  readonly kind = 'door';
  readonly object: THREE.Group;
  readonly rooms: [string, string];
  enabled = true;
  range = 2.4;
  locked: boolean;
  /** Aktueller Öffnungswinkel im Bogenmaß (Vorzeichen = Richtung). */
  angle = 0;
  private target = 0;
  private speed = 5;
  private slamming = false;
  private rattleT = 0;
  private autoCloseT = 0;
  private lastBy: 'player' | 'script' = 'script';
  private wasClosed = true;
  /** Tempo des Blatts und Nachfedern, nur für das Auge. */
  private swing = 0;
  private rebound = 0; private reboundDir = 1; private reboundT = 9;
  readonly collider: Box;
  private pivot: THREE.Group;
  private base: number;
  private hingeX: number; private hingeZ: number;
  readonly center: THREE.Vector3;
  private sign?: THREE.Mesh;
  /** Text, wenn die Tür verschlossen ist und man es schon probiert hat. */
  private knownLocked = false;

  constructor(private ctx: WorldContext, readonly place: DoorPlacement, readonly opts: DoorOptions = {}) {
    this.id = place.id;
    this.rooms = place.rooms;
    this.locked = opts.locked ?? false;
    const { axis, at, plane, width, height } = place;
    const y0 = place.y ?? 0;
    const hingeMin = (opts.hinge ?? 'min') === 'min';
    const hu = at + (hingeMin ? -1 : 1) * (width / 2 - 0.02);
    this.hingeX = axis === 'x' ? hu : plane;
    this.hingeZ = axis === 'x' ? plane : hu;
    this.base = axis === 'x' ? (hingeMin ? 0 : Math.PI) : hingeMin ? -Math.PI / 2 : Math.PI / 2;
    this.center = axis === 'x' ? new THREE.Vector3(at, y0 + height / 2, plane) : new THREE.Vector3(plane, y0 + height / 2, at);

    this.object = new THREE.Group();
    this.object.name = `door:${this.id}`;
    this.pivot = put(this.object, new THREE.Group(), this.hingeX, y0, this.hingeZ);
    const pw = width - 0.05, ph = height - 0.03;
    const thick = opts.heavy ? 0.09 : 0.05;
    const panelMat = ctx.mat({ color: opts.color ?? 'mint' });
    if (opts.glass) {
      put(this.pivot, rbox(pw - 0.12, ph - 0.12, 0.02, ctx.mat('glass'), 0.005), pw / 2, ph / 2 + 0.01, 0);
      for (const s of [0, 1]) {
        put(this.pivot, rbox(0.07, ph, thick, panelMat, 0.02), s ? pw - 0.035 : 0.035, ph / 2 + 0.01, 0);
        put(this.pivot, rbox(pw, 0.07, thick, panelMat, 0.02), pw / 2, s ? ph - 0.025 : 0.045, 0);
      }
    } else {
      const panel = put(this.pivot, rbox(pw, ph, thick, panelMat, 0.02), pw / 2, ph / 2 + 0.01, 0);
      panel.castShadow = true;
    }
    const knobMat = ctx.mat({ color: 'sun' });
    for (const s of [-1, 1]) {
      put(this.pivot, cyl(0.015, 0.015, 0.06, knobMat, 8), pw - 0.1, 1.02, s * (thick / 2 + 0.03), Math.PI / 2);
      put(this.pivot, ball(0.04, knobMat, 10), pw - 0.1, 1.02, s * (thick / 2 + 0.07));
    }
    if (opts.porthole) {
      const glass = ctx.mat('glass');
      for (const s of [-1, 1]) {
        put(this.pivot, disc(0.16, glass), pw / 2, 1.55, s * (thick / 2 + 0.004), 0, s > 0 ? 0 : Math.PI);
        put(this.pivot, torus(0.17, 0.02, knobMat), pw / 2, 1.55, s * (thick / 2 + 0.004));
      }
    }
    if (opts.label) {
      for (const s of [-1, 1]) {
        // Ohne eigenes Material: Mit dem Material des Stils blieb das Schild leer (die Schrift kam nicht an).
        const plate = label(opts.label, { width: Math.min(0.62, pw - 0.16), aspect: 3.6 });
        if (s > 0) this.sign = plate;
        put(this.pivot, plate, pw / 2, opts.porthole ? 1.2 : 1.6, s * (thick / 2 + 0.004), 0, s > 0 ? 0 : Math.PI);
      }
    }

    const t = WALL_T;
    this.collider = axis === 'x'
      ? makeBox(at - width / 2, plane - t, at + width / 2, plane + t, y0, y0 + height, opts.glass ? 'glass' : 'wall', `door:${this.id}`)
      : makeBox(plane - t, at - width / 2, plane + t, at + width / 2, y0, y0 + height, opts.glass ? 'glass' : 'wall', `door:${this.id}`);
    ctx.addCollider(this.collider);
    if (opts.open) { this.angle = this.target = OPEN_ANGLE; this.wasClosed = false; }
    this.speed = opts.heavy ? 2.2 : 5;
    this.apply();
  }

  get isOpen(): boolean { return Math.abs(this.angle) > 0.06; }
  /** 0 = zu, 1 = ganz offen. */
  get openness(): number { return Math.min(1, Math.abs(this.angle) / OPEN_ANGLE); }

  prompt(): string | null {
    if (this.target !== 0) return tr('Schließen');
    if (this.locked && this.knownLocked) return tr('Verschlossen');
    return tr('Öffnen');
  }

  use(ctx: UseContext): void {
    if (this.target !== 0) { this.close({ by: 'player' }); return; }
    if (this.locked) {
      const key = this.opts.key;
      if (key && ctx.held?.tags.includes(key)) { this.unlock(); this.open('player'); return; }
      this.knownLocked = true;
      this.rattle();
      this.ctx.events.emit('door:locked', { door: this.id, position: this.center });
      return;
    }
    this.open('player');
  }

  /** Öffnet die Tür. Sie schwingt vom Spieler weg. amount 0..1 für „nur einen Spalt“. */
  open(by: 'player' | 'script' = 'script', amount = 1): void {
    if (this.target !== 0 && amount === 1 && Math.abs(this.target) >= OPEN_ANGLE - 1e-3) return;
    const p = this.ctx.playerPosition;
    // Richtung, in die sich die Türkante bei positivem Winkel bewegt
    const mx = -Math.sin(this.base), mz = -Math.cos(this.base);
    const side = (p.x - this.hingeX) * mx + (p.z - this.hingeZ) * mz;
    const dir = this.angle !== 0 ? Math.sign(this.angle) : side > 0 ? -1 : 1;
    const wasShut = this.target === 0;
    this.target = dir * OPEN_ANGLE * THREE.MathUtils.clamp(amount, 0.02, 1);
    this.slamming = false;
    this.lastBy = by;
    this.autoCloseT = this.opts.autoClose ?? 0;
    if (wasShut) this.ctx.events.emit('door:open', { door: this.id, by, position: this.center });
  }

  /** Schließt. slam: knallt zu. force: schließt auch, wenn der Spieler im Rahmen steht (er wird hinausgeschoben). */
  close(o: { slam?: boolean; force?: boolean; by?: 'player' | 'script' } = {}): void {
    this.target = 0;
    this.slamming = !!o.slam;
    this.forceClose = !!o.force || !!o.slam;
    this.lastBy = o.by ?? 'script';
  }
  private forceClose = false;

  toggle(by: 'player' | 'script' = 'script'): void { if (this.target !== 0) this.close({ by }); else this.open(by); }

  lock(): void {
    if (this.locked) return;
    this.locked = true;
    this.ctx.events.emit('door:lock', { door: this.id, position: this.center });
  }

  unlock(): void {
    if (!this.locked) return;
    this.locked = false; this.knownLocked = false;
    this.ctx.events.emit('door:unlock', { door: this.id, position: this.center });
  }

  /** Jemand rüttelt von der anderen Seite. */
  rattle(seconds = 0.45): void {
    this.rattleT = seconds;
    this.ctx.events.emit('door:rattle', { door: this.id, position: this.center });
  }

  setLabel(text: string): void { this.sign?.userData.setText(text); }

  getState(): DoorState { return { angle: this.target, locked: this.locked }; }
  setState(s: DoorState): void {
    this.locked = s.locked; this.target = this.angle = s.angle; this.wasClosed = s.angle === 0; this.apply();
  }

  update(dt: number): void {
    if (this.autoCloseT > 0 && this.target !== 0) {
      this.autoCloseT -= dt;
      if (this.autoCloseT <= 0) this.close();
    }
    if (this.angle !== this.target) {
      const closing = this.target === 0;
      const blocked = closing && !this.forceClose && Math.abs(this.angle) < 0.9 && this.ctx.playerTouches(this.collider);
      if (!blocked) {
        const k = this.slamming ? 14 : this.speed;
        const diff = this.target - this.angle;
        // Eine Tür hat Gewicht: Sie kommt erst in Schwung und federt am Ende kurz nach
        this.swing += (Math.sign(diff) * Math.max(Math.abs(diff) * k, this.slamming ? 6 : 0.9) - this.swing) * (1 - Math.exp(-dt / (this.slamming ? 0.03 : this.opts.heavy ? 0.16 : 0.08)));
        const step = this.swing * dt;
        if (step * diff > 0 && Math.abs(step) >= Math.abs(diff)) { this.angle = this.target; this.settle(closing); } else this.angle += step;
      } else this.swing = 0;
    } else this.swing = 0;
    this.reboundT += dt;
    if (this.rattleT > 0) this.rattleT = Math.max(0, this.rattleT - dt);
    const closed = this.angle === 0;
    if (closed && !this.wasClosed) {
      this.ctx.events.emit('door:close', { door: this.id, slam: this.slamming, by: this.lastBy, position: this.center });
      this.slamming = false; this.forceClose = false;
    }
    this.wasClosed = closed;
    this.apply();
  }

  /** Angekommen: Offen schwingt sie nach, zugeschlagen prallt sie einmal vom Rahmen ab. */
  private settle(closing: boolean): void {
    this.reboundT = 0;
    this.rebound = closing ? (this.slamming ? 0.03 : 0.006) : 0.028;
    this.reboundDir = Math.sign(this.swing) * (closing ? -1 : 1);
    this.swing = 0;
  }

  private apply(): void {
    const wobble = this.rattleT > 0 ? Math.sin(this.rattleT * 70) * 0.025 * Math.min(1, this.rattleT * 6) : 0;
    // Geschlossen darf das Blatt nur zu der Seite ausschlagen, von der es kam
    const wave = Math.sin(this.reboundT * (this.angle === 0 ? 24 : 9)), after = this.reboundT < 1 ? this.reboundDir * this.rebound * Math.exp(-this.reboundT * (this.angle === 0 ? 11 : 5)) * (this.angle === 0 ? Math.abs(wave) : wave) : 0;
    this.pivot.rotation.y = this.base + this.angle + wobble + after;
    this.collider.enabled = Math.abs(this.angle) < 0.15;
  }
}
