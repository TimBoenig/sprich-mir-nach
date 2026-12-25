/**
 * Look-at interaction: register objects, core raycasts from the screen centre each frame,
 * shows the prompt via UiApi and calls onInteract on the 'interact' action.
 *
 *   const off = ctx.interaction.add({ id: 'fusebox.1', object: mesh, prompt: 'Sicherung tauschen', onInteract: () => {...} });
 */
import * as THREE from 'three';
import type { GameContext } from './context';
import { greifStrahl } from './layers';

/** Nah genug und ungefähr hingewandt genügt, ohne genau zu zielen (Stühle, große Requisiten). Meter und Grad, waagerecht gemessen. */
export interface Near { radius: number; deg: number }

export interface Interactable {
  id: string;
  object: THREE.Object3D;
  /** Text or function (dynamic prompts). null = not shown but still interactable. */
  prompt: string | null | (() => string | null);
  /** Max distance in metres (default 2.2). */
  range?: number;
  near?: Near;
  enabled?: boolean | (() => boolean);
  /** Beiwerk (src/anfassen): tritt zurück, sobald am selben Ding etwas anderes zu tun ist. */
  beiwerk?: boolean;
  onInteract(ctx: GameContext): void;
  /** Called when focus enters/leaves (highlight). */
  onFocus?(focused: boolean): void;
}

/** Kleines (Karten, Schilder, Schlüssel) gilt auch als getroffen, wenn der Blick so knapp daneben oder von hinten darauf geht. */
const NEAR_MISS = 0.3, SMALL = 0.7;
/** Seconds: a press this much too early or too late still works. */
const EARLY = 0.14, LATE = 0.12;

export class InteractionSystem {
  private sizes = new WeakMap<THREE.Object3D, { centre: THREE.Vector3; small: boolean }>();
  private items = new Map<string, Interactable>();
  private ray = greifStrahl();
  private centre = new THREE.Vector2(0, 0);
  private focused: Interactable | null = null;
  enabled = true;
  /** Pressed a moment before the view arrived, or a moment after it slipped off: both count. */
  private pressedAt = -1;
  private slipped: { item: Interactable; at: number } | null = null;

  add(item: Interactable): () => void {
    this.items.set(item.id, item);
    // Startet ein Abschnitt neu, darf das Aufräumen des alten Durchgangs den neuen Eintrag nicht löschen.
    return () => { if (this.items.get(item.id) === item) this.remove(item.id); };
  }

  remove(id: string): void {
    if (this.focused?.id === id) this.focused = null;
    this.items.delete(id);
  }

  get(id: string): Interactable | undefined { return this.items.get(id); }
  get focusedId(): string | null { return this.focused?.id ?? null; }

  update(ctx: GameContext): void {
    const now = ctx.time?.now ?? 0;
    let hit: Interactable | null = null;
    const view = ctx.player.view;
    if (this.enabled && !view && ctx.input.locked && this.items.size) {
      const objs: THREE.Object3D[] = [];
      const owner = new Map<THREE.Object3D, Interactable>();
      for (const it of this.items.values()) {
        const en = typeof it.enabled === 'function' ? it.enabled() : it.enabled ?? true;
        if (!en || !it.object.visible) continue;
        const other = owner.get(it.object);
        if (other && it.beiwerk) continue;
        if (!other) objs.push(it.object);
        owner.set(it.object, it);
      }
      this.ray.setFromCamera(this.centre, ctx.render.camera);
      this.ray.far = 4;
      const hits = this.ray.intersectObjects(objs, true);
      for (const h of hits) {
        let o: THREE.Object3D | null = h.object;
        while (o && !owner.has(o)) o = o.parent;
        if (!o) continue;
        const it = owner.get(o)!;
        if (h.distance <= (it.range ?? 2.2)) hit = it;
        break;
      }
      hit ??= this.nearMiss(owner) ?? this.close(owner);
    }
    if (hit !== this.focused) {
      this.focused?.onFocus?.(false);
      hit?.onFocus?.(true);
      this.slipped = this.focused && !hit && !view ? { item: this.focused, at: now } : null;
      this.focused = hit;
      ctx.bus.emit('interact:focus', { id: hit?.id ?? null, prompt: hit ? resolvePrompt(hit) : null });
    }
    ctx.services.get('ui').showPrompt(view ? view.prompt() : hit ? resolvePrompt(hit) : null);
    ctx.player.aimFriction = hit && ctx.settings?.padAssist !== false ? 0.55 : 1;
    const pressed = ctx.input.wasPressed('interact');
    let use = pressed || (now - this.pressedAt < EARLY && now >= this.pressedAt) ? hit : null;
    if (pressed && !hit && !view && this.enabled && ctx.input.locked) {
      const s = this.slipped;
      if (s && now - s.at < LATE && this.items.get(s.item.id) === s.item && s.item.object.visible && (typeof s.item.enabled === 'function' ? s.item.enabled() : s.item.enabled ?? true)) use = s.item;
      else {
        this.pressedAt = now;
        ctx.bus.emit('interact:miss', {});
      }
    }
    if (view || !this.enabled) this.pressedAt = -1;
    if (use) {
      this.pressedAt = -1;
      this.slipped = null;
      ctx.gamepad?.rumble(0.18, 45);
      ctx.bus.emit('interact:use', { id: use.id });
      try { use.onInteract(ctx); } catch (e) { console.error(`[interaction] ${use.id}`, e); }
    }
  }

  /** Das Kleine, an dem der Blick am knappsten vorbeigeht. Zählt nur, wenn nichts genau getroffen ist. */
  private nearMiss(items: Map<THREE.Object3D, Interactable>): Interactable | null {
    const at = new THREE.Vector3(), { origin, direction } = this.ray.ray;
    let best: Interactable | null = null, off = NEAR_MISS;
    for (const [object, it] of items) {
      const range = it.range ?? 2.2;
      if (at.setFromMatrixPosition(object.matrixWorld).distanceTo(origin) > range + SMALL) continue;
      let size = this.sizes.get(object);
      if (!size) {
        const box = new THREE.Box3().setFromObject(object), d = box.getSize(new THREE.Vector3());
        size = { centre: object.worldToLocal(box.getCenter(new THREE.Vector3())), small: !box.isEmpty() && Math.max(d.x, d.y, d.z) < SMALL };
        this.sizes.set(object, size);
      }
      if (!size.small || object.localToWorld(at.copy(size.centre)).distanceTo(origin) > range) continue;
      if (at.clone().sub(origin).dot(direction) <= 0) continue;
      const miss = this.ray.ray.distanceToPoint(at);
      if (miss < off) { off = miss; best = it; }
    }
    return best;
  }

  /** Direkt davor stehen genügt, wenn der Gegenstand `near` hat. Zählt als Letztes: Alles Angesehene geht vor. */
  private close(items: Map<THREE.Object3D, Interactable>): Interactable | null {
    const at = new THREE.Vector3(), { origin, direction } = this.ray.ray, look = Math.atan2(direction.x, direction.z);
    let best: Interactable | null = null, least = Infinity;
    for (const [object, it] of items) {
      if (!it.near) continue;
      at.setFromMatrixPosition(object.matrixWorld).sub(origin);
      const d = Math.hypot(at.x, at.z);
      if (d > it.near.radius) continue;
      // Wer fast darauf steht, hat keine Richtung mehr dazu.
      const turn = d < 0.35 ? 0 : Math.abs(THREE.MathUtils.euclideanModulo(Math.atan2(at.x, at.z) - look + Math.PI, Math.PI * 2) - Math.PI);
      if (turn <= THREE.MathUtils.degToRad(it.near.deg) && turn < least) { least = turn; best = it; }
    }
    return best;
  }
}

function resolvePrompt(it: Interactable): string | null {
  return typeof it.prompt === 'function' ? it.prompt() : it.prompt;
}
