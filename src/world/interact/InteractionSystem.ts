import * as THREE from 'three';
import { greifStrahl } from '@core/layers';
import { raycastBoxes, type Box } from '../core/collision';
import type { WorldEvents } from '../core/events';
import type { Interactable, UseContext } from './types';

const DEFAULT_RANGE = 2.2;

/** Findet, worauf der Spieler schaut, und leitet Benutzen, Halten und Loslassen weiter. */
export class InteractionSystem {
  private items = new Map<string, Interactable>();
  private raycaster = greifStrahl();
  private origin = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private center = new THREE.Vector2(0, 0);
  focused: Interactable | null = null;
  private holding: Interactable | null = null;
  private lastPrompt: string | null = null;
  enabled = true;

  constructor(private events: WorldEvents) {}

  add(i: Interactable): void {
    this.items.set(i.id, i);
    i.object.traverse((o) => { o.userData.interactable = i.id; });
  }

  remove(id: string): void {
    const i = this.items.get(id);
    if (!i) return;
    if (this.focused === i) this.setFocus(null, null);
    if (this.holding === i) this.holding = null;
    this.items.delete(id);
  }

  get(id: string): Interactable | undefined { return this.items.get(id); }
  all(): Interactable[] { return [...this.items.values()]; }

  private isVisible(o: THREE.Object3D): boolean {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  }

  /** Was liegt unter dem Fadenkreuz? Wände und geschlossene Türen verdecken. */
  pick(camera: THREE.Camera, colliders: readonly Box[]): Interactable | null {
    camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.center, camera);
    this.origin.copy(this.raycaster.ray.origin);
    this.dir.copy(this.raycaster.ray.direction);
    const roots: THREE.Object3D[] = [];
    let far = 0;
    for (const i of this.items.values()) {
      if (!i.enabled || !this.isVisible(i.object)) continue;
      roots.push(i.object);
      far = Math.max(far, i.range ?? DEFAULT_RANGE);
    }
    if (!roots.length) return null;
    this.raycaster.far = far;
    const hits = this.raycaster.intersectObjects(roots, true);
    if (!hits.length) return null;
    const wall = raycastBoxes(this.origin.x, this.origin.y, this.origin.z, this.dir.x, this.dir.y, this.dir.z, colliders, far, 'wall');
    for (const hit of hits) {
      if (wall !== null && wall < hit.distance - 0.12) return null;
      let o: THREE.Object3D | null = hit.object;
      let id: string | undefined;
      for (; o && !id; o = o.parent) id = o.userData.interactable;
      const it = id ? this.items.get(id) : undefined;
      if (!it || !it.enabled) continue;
      if (hit.distance > (it.range ?? DEFAULT_RANGE)) continue;
      return it;
    }
    return null;
  }

  private setFocus(i: Interactable | null, prompt: string | null): void {
    if (this.focused === i && this.lastPrompt === prompt) return;
    this.focused = i; this.lastPrompt = prompt;
    this.events.emit('interact:focus', { id: i?.id ?? null, kind: i?.kind ?? null, prompt });
  }

  update(dt: number, camera: THREE.Camera, colliders: readonly Box[], ctx: UseContext, usePressed: boolean, useHeld: boolean): void {
    if (!this.enabled) { this.setFocus(null, null); this.holding = null; return; }
    let target = this.pick(camera, colliders);
    let prompt = target ? target.prompt(ctx) : null;
    if (target && prompt === null) target = null;
    if (!target) prompt = null;
    this.setFocus(target, prompt);

    if (this.holding && (!useHeld || this.holding !== target)) {
      this.holding.release?.(ctx);
      this.holding = null;
    }
    if (target && usePressed) {
      this.events.emit('interact:use', { id: target.id, kind: target.kind });
      target.use(ctx);
      if (target.hold) this.holding = target;
    }
    if (this.holding && useHeld) this.holding.hold?.(ctx, dt);
  }

  /** Aktuellen Einblendetext neu berechnen lassen, z. B. nach einem Zustandswechsel. */
  currentPrompt(): string | null { return this.lastPrompt; }
}
