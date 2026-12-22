/**
 * Look-at interaction: register objects, core raycasts from the screen centre each frame,
 * shows the prompt via UiApi and calls onInteract on the 'interact' action.
 *
 *   const off = ctx.interaction.add({ id: 'fusebox.1', object: mesh, prompt: 'Sicherung tauschen', onInteract: () => {...} });
 */
import * as THREE from 'three';
import type { GameContext } from './context';

export interface Interactable {
  id: string;
  object: THREE.Object3D;
  /** Text or function (dynamic prompts). null = not shown but still interactable. */
  prompt: string | null | (() => string | null);
  /** Max distance in metres (default 2.2). */
  range?: number;
  enabled?: boolean | (() => boolean);
  onInteract(ctx: GameContext): void;
  /** Called when focus enters/leaves (highlight). */
  onFocus?(focused: boolean): void;
}

export class InteractionSystem {
  private items = new Map<string, Interactable>();
  private ray = new THREE.Raycaster();
  private centre = new THREE.Vector2(0, 0);
  private focused: Interactable | null = null;
  enabled = true;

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
    let hit: Interactable | null = null;
    const view = ctx.player.view;
    if (this.enabled && !view && ctx.input.locked && this.items.size) {
      const objs: THREE.Object3D[] = [];
      const owner = new Map<THREE.Object3D, Interactable>();
      for (const it of this.items.values()) {
        const en = typeof it.enabled === 'function' ? it.enabled() : it.enabled ?? true;
        if (!en || !it.object.visible) continue;
        objs.push(it.object);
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
    }
    if (hit !== this.focused) {
      this.focused?.onFocus?.(false);
      hit?.onFocus?.(true);
      this.focused = hit;
      ctx.bus.emit('interact:focus', { id: hit?.id ?? null, prompt: hit ? resolvePrompt(hit) : null });
    }
    ctx.services.get('ui').showPrompt(view ? view.prompt() : hit ? resolvePrompt(hit) : null);
    if (hit && ctx.input.wasPressed('interact')) {
      ctx.bus.emit('interact:use', { id: hit.id });
      try { hit.onInteract(ctx); } catch (e) { console.error(`[interaction] ${hit.id}`, e); }
    }
  }
}

function resolvePrompt(it: Interactable): string | null {
  return typeof it.prompt === 'function' ? it.prompt() : it.prompt;
}
