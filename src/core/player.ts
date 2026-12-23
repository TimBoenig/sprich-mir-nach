/**
 * First-person controller: WASD + mouse look, run/crouch, head bob, AABB collisions
 * against world colliders, scripted look-at, camera shake, movement/look locks.
 * position = feet position. Camera sits at position + eyeHeight.
 */
import * as THREE from 'three';
import type { Input } from './input';
import type { Settings } from './types';

/** Übernimmt vorübergehend die Kamera (z. B. nah am Fernseher). Der Spieler steht so lange still. */
export interface CameraView {
  /** Jedes Bild, nachdem der Spieler seine eigene Kamera gesetzt hat. */
  apply(camera: THREE.PerspectiveCamera, dt: number): void;
  /** Hinweis neben der Interaktionstaste. */
  prompt(): string | null;
  close(): void;
}

/** Metres per step. The head bobs with it and the footsteps are played on it (src/audio). */
const STRIDE = { walk: 1.25, run: 1.75, crouch: 0.95 };
/** Half of the way to the target after ln 2 / rate seconds, at any frame rate. */
const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export class PlayerController {
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  radius = 0.28;
  height = 1.75;
  standEye = 1.62;
  /** Anteil des eingestellten Blickfelds. Unter 1 zieht sich das Bild langsam zusammen (Sitzplätze). */
  zoom = 1;
  private zoomNow = 1;
  crouchEye = 1.0;
  walkSpeed = 2.1;
  runSpeed = 3.4;
  crouchSpeed = 0.9;
  /** 0..1 how much running is allowed (stamina / story can lower it). */
  runAllowed = 1;
  /** Disable movement (cutscenes, blind phases). */
  movementLocked = false;
  /** Disable mouse look. */
  lookLocked = false;
  bobAmount = 0.03;
  /** Extra roll applied to the camera (e.g. mirrors the player's real head tilt). */
  extraRoll = 0;
  noclip = false;
  view: CameraView | null = null;

  private eye = this.standEye;
  /** One whole number per step: the foot touches the ground there, the head is lowest. */
  private stepPhase = 0.5;
  /** 0..1.3: how much the head moves, follows the real pace. */
  private bobNow = 0;
  private lean = 0;
  private runZoom = 0;
  private shakeTime = 0;
  private shakeDur = 0;
  private shakeAmp = 0;
  private lookTarget: { from: THREE.Quaternion; yaw: number; pitch: number; t: number; dur: number; fromYaw: number; fromPitch: number; resolve: () => void } | null = null;
  private tmpBox = new THREE.Box3();
  /** Distance walked (for footstep audio). */
  stepDistance = 0;
  /** Counts footfalls, in time with the head. */
  steps = 0;
  /** Set by the interaction system: below 1 the gamepad view gets heavier over something usable. */
  aimFriction = 1;
  isRunning = false;
  isCrouching = false;
  isMoving = false;

  constructor(readonly camera: THREE.PerspectiveCamera) {
    camera.rotation.order = 'YXZ';
  }

  teleport(pos: THREE.Vector3, yaw?: number, pitch = 0): void {
    this.position.copy(pos);
    this.velocity.set(0, 0, 0);
    if (yaw !== undefined) this.yaw = yaw;
    this.pitch = pitch;
    this.lookTarget?.resolve(); // sonst wartet, wer auf die Blickführung wartet, für immer
    this.lookTarget = null;
  }

  /** Smoothly turn the view to a world point. Resolves when done. */
  lookAt(point: THREE.Vector3, duration = 0.8): Promise<void> {
    this.view?.close();
    const eyePos = this.eyePosition();
    const d = point.clone().sub(eyePos);
    const yaw = Math.atan2(-d.x, -d.z);
    const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    // shortest yaw path
    let fromYaw = this.yaw;
    while (yaw - fromYaw > Math.PI) fromYaw += Math.PI * 2;
    while (yaw - fromYaw < -Math.PI) fromYaw -= Math.PI * 2;
    return new Promise((resolve) => {
      this.lookTarget?.resolve();
      this.lookTarget = { from: new THREE.Quaternion(), yaw, pitch, t: 0, dur: Math.max(0.01, duration), fromYaw, fromPitch: this.pitch, resolve };
    });
  }

  shake(amplitude = 0.05, duration = 0.4): void {
    this.shakeAmp = Math.max(this.shakeAmp * (this.shakeTime < this.shakeDur ? 1 : 0), amplitude);
    this.shakeDur = duration;
    this.shakeTime = 0;
  }

  eyePosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.position.x, this.position.y + this.eye, this.position.z);
  }

  forward(out = new THREE.Vector3()): THREE.Vector3 {
    return this.camera.getWorldDirection(out);
  }

  update(dt: number, input: Input, settings: Settings, colliders: readonly THREE.Box3[], floorAt?: (x: number, z: number) => number): void {
    // look
    if (this.lookTarget) {
      const lt = this.lookTarget;
      lt.t += dt;
      const k = Math.min(1, lt.t / lt.dur);
      const e = k * k * (3 - 2 * k);
      this.yaw = lt.fromYaw + (lt.yaw - lt.fromYaw) * e;
      this.pitch = lt.fromPitch + (lt.pitch - lt.fromPitch) * e;
      if (k >= 1) { this.lookTarget = null; lt.resolve(); }
    } else if (!this.lookLocked && !this.view && input.locked) {
      const s = 0.0022 * settings.mouseSensitivity;
      this.yaw -= input.mouseDX * s;
      this.pitch -= input.mouseDY * s * (settings.invertY ? -1 : 1);
      // right stick: fine near the centre, quick at the rim
      const lx = input.padLook.x, ly = input.padLook.y;
      if (lx || ly) {
        const rate = 2.7 * settings.padSensitivity * Math.hypot(lx, ly) * this.aimFriction * dt;
        this.yaw -= lx * rate;
        this.pitch -= ly * rate * 0.75 * (settings.invertY ? -1 : 1);
      }
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.45, 1.45);
    }

    // move
    let fx = 0, fz = 0;
    if (!this.movementLocked && !this.view) {
      if (input.isDown('forward')) fz -= 1;
      if (input.isDown('back')) fz += 1;
      if (input.isDown('left')) fx -= 1;
      if (input.isDown('right')) fx += 1;
      if (input.enabled) { fx += input.padMove.x; fz += input.padMove.y; }
    }
    this.isCrouching = !this.movementLocked && !this.view && input.isDown('crouch');
    const len = Math.hypot(fx, fz);
    this.isMoving = len > 0;
    this.isRunning = this.isMoving && !this.isCrouching && input.isDown('run') && this.runAllowed > 0 && fz < 0;
    const pace = Math.min(1, len); // stick pushed halfway = walk slowly
    const speed = pace * (this.isCrouching ? this.crouchSpeed : this.isRunning ? THREE.MathUtils.lerp(this.walkSpeed, this.runSpeed, this.runAllowed) : this.walkSpeed);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let tx = 0, tz = 0;
    if (len > 0) {
      fx /= len; fz /= len;
      tx = (fx * cos + fz * sin) * speed;
      tz = (-fx * sin + fz * cos) * speed;
    }
    // Loslaufen mit etwas Gewicht, Stehenbleiben sofort.
    const accel = ease(len > 0 ? 11 : 15, dt);
    this.velocity.x += (tx - this.velocity.x) * accel;
    this.velocity.z += (tz - this.velocity.z) * accel;

    const ox = this.position.x, oz = this.position.z;
    this.position.x += this.velocity.x * dt;
    if (!this.noclip) this.resolveAxis(colliders, 'x');
    this.position.z += this.velocity.z * dt;
    if (!this.noclip) this.resolveAxis(colliders, 'z');
    const moved = Math.hypot(this.position.x - ox, this.position.z - oz);
    this.stepDistance += moved;
    if (floorAt) {
      const fy = floorAt(this.position.x, this.position.z);
      this.position.y += (fy - this.position.y) * ease(12, dt);
    }

    // eye height, bob
    const targetEye = this.isCrouching ? this.crouchEye : this.standEye;
    this.eye += (targetEye - this.eye) * ease(8, dt);
    const motion = THREE.MathUtils.clamp(settings.cameraMotion ?? 1, 0, 1);
    // Aus dem wirklich zurückgelegten Weg: Wer gegen eine Wand läuft, wippt nicht und macht keine Schritte.
    const pacing = dt > 0 && moved < 1 ? moved / dt : 0;
    this.bobNow += (Math.min(1.3, pacing / this.walkSpeed) * (this.isCrouching ? 0.8 : 1) - this.bobNow) * ease(9, dt);
    if (pacing < 0.05) this.stepPhase = Math.floor(this.stepPhase) + 0.5;
    else if (moved < 1) {
      const before = Math.floor(this.stepPhase);
      this.stepPhase += moved / (this.isCrouching ? STRIDE.crouch : this.isRunning ? STRIDE.run : STRIDE.walk);
      if (this.isMoving && Math.floor(this.stepPhase) !== before) this.steps++;
    }
    const amp = this.bobAmount * this.bobNow * motion;
    const bob = -Math.cos(this.stepPhase * Math.PI * 2) * amp;
    const sway = Math.cos(this.stepPhase * Math.PI) * amp * 0.6;
    // Seitwärts neigt sich der Kopf kaum merklich, beim Rennen weitet sich der Blick.
    const side = this.isMoving ? fx * pace : 0;
    this.lean += (side * -0.012 * motion - this.lean) * ease(7, dt);
    this.runZoom += ((this.isRunning && pacing > this.walkSpeed ? 0.045 * motion : 0) - this.runZoom) * ease(5, dt);

    // shake
    let sx = 0, sy = 0;
    if (this.shakeTime < this.shakeDur) {
      this.shakeTime += dt;
      const a = this.shakeAmp * (1 - this.shakeTime / this.shakeDur) * motion;
      sx = (Math.random() * 2 - 1) * a;
      sy = (Math.random() * 2 - 1) * a;
    }

    this.camera.position.set(this.position.x + sway * cos, this.position.y + this.eye + bob, this.position.z - sway * sin);
    this.camera.rotation.set(this.pitch + sy, this.yaw + sx, this.extraRoll + this.lean + sway * 0.12);
    const step = dt * 0.03;
    this.zoomNow += THREE.MathUtils.clamp(this.zoom - this.zoomNow, -step * 8, step);
    const fov = settings.fov * this.zoomNow * (this.runZoom < 0.001 ? 1 : 1 + this.runZoom);
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.view?.apply(this.camera, dt);
  }

  private resolveAxis(colliders: readonly THREE.Box3[], axis: 'x' | 'z'): void {
    const p = this.position;
    const r = this.radius;
    for (const b of colliders) {
      if (p.y + this.height <= b.min.y || p.y + 0.3 >= b.max.y) continue; // step over low things
      // closest point on box (xz)
      const cx = THREE.MathUtils.clamp(p.x, b.min.x, b.max.x);
      const cz = THREE.MathUtils.clamp(p.z, b.min.z, b.max.z);
      const dx = p.x - cx, dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const push = r - d;
        if (axis === 'x') p.x += (dx / d) * push; else p.z += (dz / d) * push;
      } else {
        // centre inside box: push out along this axis
        this.tmpBox.copy(b);
        if (axis === 'x') p.x = p.x - b.min.x < b.max.x - p.x ? b.min.x - r : b.max.x + r;
        else p.z = p.z - b.min.z < b.max.z - p.z ? b.min.z - r : b.max.z + r;
      }
    }
  }
}
