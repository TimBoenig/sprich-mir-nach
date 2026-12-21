import * as THREE from 'three';
import { moveCircle, resolveCircle, type Box } from '../core/collision';
import type { PlayerPin } from '../interact/types';
import type { InputFrame } from './input';

export const PLAYER_RADIUS = 0.3;
const EYE_STAND = 1.62, EYE_SNEAK = 1.15;
const SPEED_WALK = 2.3, SPEED_RUN = 4.3, SPEED_SNEAK = 1.1;

export interface Footstep { loud: number; x: number; z: number }

/** Ego-Steuerung: gehen, rennen, schleichen, umsehen, Kopfwippen, Schritte. Die Kamera wird hier gesetzt. */
export class PlayerController {
  readonly position = { x: 0, y: 0, z: 0 };
  yaw = 0; pitch = 0;
  private vx = 0; private vz = 0;
  private eye = EYE_STAND;
  private bobT = 0; private stride = 0;
  /** Bewegung gesperrt (Zwischensequenz, Blind-Phase ...). Umsehen bleibt möglich. */
  frozen = false;
  /** Umsehen gesperrt. */
  lookLocked = false;
  /** Tempo-Faktor von außen (Angst, zäher Boden). */
  speedFactor = 1;
  /** Kopfwippen 0..1. */
  bobAmount = 1;
  /** Zusätzliches Kamerazittern in Metern (für Schocks). */
  shake = 0;
  /** Wie laut sich der Spieler gerade bewegt, 0..1. */
  noise = 0;
  /** Momentanes Tempo in m/s. */
  speed = 0;
  sneaking = false;
  private pin: PlayerPin | null = null;
  private look: { target: THREE.Vector3; t: number; hold: number } | null = null;
  onFootstep: ((s: Footstep) => void) | null = null;
  /** Bodenhöhe an einer Stelle (Treppen, Untergeschoss). */
  floorAt: ((x: number, z: number) => number) | null = null;
  private tmp = new THREE.Vector3();

  constructor(readonly camera: THREE.PerspectiveCamera) {
    camera.rotation.order = 'YXZ';
  }

  teleport(x: number, z: number, yaw?: number): void {
    this.position.x = x; this.position.z = z; this.vx = this.vz = 0;
    if (this.floorAt) this.position.y = this.floorAt(x, z);
    if (yaw !== undefined) this.yaw = yaw;
    this.applyCamera(0);
  }

  /** Versetzt den Spieler, ohne dass er es merkt: Blickrichtung und Schwung bleiben (für Schleifen-Flure). */
  shift(dx: number, dz: number): void { this.position.x += dx; this.position.z += dz; this.applyCamera(0); }

  setPin(pin: PlayerPin | null): void { this.pin = pin; }
  get pinned(): boolean { return this.pin !== null; }

  /** Dreht den Blick weich auf einen Punkt und hält ihn dort für hold Sekunden. */
  forceLook(target: { x: number; y: number; z: number }, seconds = 0.6, hold = 0): void {
    this.look = { target: new THREE.Vector3(target.x, target.y, target.z), t: Math.max(0.01, seconds), hold };
  }

  /** Blickrichtung als Einheitsvektor in der Bodenebene. */
  forward(): { x: number; z: number } { return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) }; }

  private aim(target: { x: number; y: number; z: number }): { yaw: number; pitch: number } {
    const dx = target.x - this.position.x, dz = target.z - this.position.z, dy = target.y - this.eye - this.position.y;
    return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  update(dt: number, input: InputFrame, colliders: readonly Box[]): void {
    // Umsehen
    if (this.look) {
      const a = this.aim(this.look.target);
      const k = Math.min(1, dt / this.look.t);
      let dy = a.yaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.yaw += dy * Math.min(1, k * 3 + 0.02); this.pitch += (a.pitch - this.pitch) * Math.min(1, k * 3 + 0.02);
      this.look.t -= dt;
      if (this.look.t <= 0) { this.look.hold -= dt; if (this.look.hold <= 0) this.look = null; else this.look.t = 0.05; }
    } else if (!this.lookLocked) {
      this.yaw += input.lookX; this.pitch += input.lookY;
      if (this.pin?.lookAt && this.pin.lookLimit !== undefined) {
        const a = this.aim(this.pin.lookAt); const lim = THREE.MathUtils.degToRad(this.pin.lookLimit);
        let dy = this.yaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        this.yaw = a.yaw + THREE.MathUtils.clamp(dy, -lim, lim);
        this.pitch = THREE.MathUtils.clamp(this.pitch, a.pitch - lim, a.pitch + lim);
      }
    }
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.45, 1.45);

    // Bewegung
    let targetEye = EYE_STAND;
    if (this.pin) {
      const k = Math.min(1, dt * 6);
      this.position.x += (this.pin.x - this.position.x) * k; this.position.z += (this.pin.z - this.position.z) * k;
      this.vx = this.vz = 0; this.speed = 0; this.noise = 0;
      targetEye = this.pin.eyeHeight ?? EYE_STAND;
    } else {
      this.sneaking = input.sneak;
      if (this.sneaking) targetEye = EYE_SNEAK;
      let mx = this.frozen ? 0 : input.moveX, mz = this.frozen ? 0 : input.moveZ;
      const len = Math.hypot(mx, mz);
      if (len > 1) { mx /= len; mz /= len; }
      const max = (this.sneaking ? SPEED_SNEAK : input.run && mz > 0 ? SPEED_RUN : SPEED_WALK) * this.speedFactor;
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const wx = (mx * cos - mz * sin) * max, wz = (-mx * sin - mz * cos) * max;
      const k = Math.min(1, dt * (len > 0 ? 10 : 12));
      this.vx += (wx - this.vx) * k; this.vz += (wz - this.vz) * k;
      const before = { x: this.position.x, z: this.position.z };
      moveCircle(this.position, this.vx * dt, this.vz * dt, PLAYER_RADIUS, colliders, this.position.y + 0.25, this.position.y + 1.7);
      const moved = Math.hypot(this.position.x - before.x, this.position.z - before.z);
      this.speed = dt > 0 ? moved / dt : 0;
      const loud = this.sneaking ? 0.15 : this.speed > SPEED_WALK * 1.2 ? 1 : 0.5;
      this.noise = this.speed > 0.3 ? loud : 0;
      // Schritte
      this.stride += moved;
      const strideLen = this.sneaking ? 0.55 : this.speed > SPEED_WALK * 1.2 ? 1.0 : 0.72;
      if (this.stride >= strideLen) { this.stride = 0; this.onFootstep?.({ loud, x: this.position.x, z: this.position.z }); }
      if (this.speed < 0.2) this.stride = Math.min(this.stride, strideLen * 0.5);
      this.bobT += moved * (Math.PI / strideLen);
    }
    if (this.floorAt) { const fy = this.floorAt(this.position.x, this.position.z); this.position.y += (fy - this.position.y) * Math.min(1, dt * 14); }
    this.eye += (targetEye - this.eye) * Math.min(1, dt * 8);
    this.applyCamera(dt);
  }

  /** Aus Hindernissen herausschieben, z. B. wenn sich die Welt um den Spieler verändert hat. */
  unstick(colliders: readonly Box[]): void { resolveCircle(this.position, PLAYER_RADIUS, colliders, this.position.y + 0.25, this.position.y + 1.7); }

  get eyeHeight(): number { return this.eye; }

  private applyCamera(_dt: number): void {
    const moving = Math.min(1, this.speed / SPEED_WALK);
    const bob = Math.sin(this.bobT * 2) * 0.028 * this.bobAmount * moving;
    const sway = Math.cos(this.bobT) * 0.012 * this.bobAmount * moving;
    const s = this.shake;
    this.tmp.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, 0);
    this.camera.position.set(this.position.x + this.tmp.x, this.position.y + this.eye + bob + this.tmp.y, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, sway * 0.5);
    this.camera.updateMatrixWorld();
  }
}
