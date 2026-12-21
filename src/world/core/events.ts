/** Typisierter Mini-Eventbus der Welt. Der Spielkern kann ihn auf seinen eigenen Bus spiegeln. */

export interface Vec3Like { x: number; y: number; z: number }

export type WorldEventMap = {
  /** Spieler hat einen Raum betreten. */
  'room:enter': { room: string; from: string | null };
  'room:exit': { room: string; to: string | null };
  'door:open': { door: string; by: 'player' | 'script'; position: Vec3Like };
  'door:close': { door: string; slam: boolean; by: 'player' | 'script'; position: Vec3Like };
  /** Spieler hat an einer verschlossenen Tür gerüttelt. */
  'door:locked': { door: string; position: Vec3Like };
  'door:unlock': { door: string; position: Vec3Like };
  'door:lock': { door: string; position: Vec3Like };
  'door:rattle': { door: string; position: Vec3Like };
  /** Fadenkreuz zeigt auf ein benutzbares Objekt (oder auf nichts mehr: id = null). */
  'interact:focus': { id: string | null; kind: string | null; prompt: string | null };
  'interact:use': { id: string; kind: string };
  'item:pickup': { item: string; tags: string[] };
  'item:drop': { item: string; position: Vec3Like };
  'item:place': { item: string; slot: string };
  'station:change': { station: string; kind: string; value: unknown };
  'station:progress': { station: string; kind: string; progress: number };
  'station:complete': { station: string; kind: string };
  'station:fail': { station: string; kind: string; reason: string };
  'trigger:enter': { trigger: string; room: string | null };
  'trigger:exit': { trigger: string; room: string | null };
  /** Ein Schritt. loud 0..1 (schleichen leise, rennen laut). */
  'footstep': { surface: string; loud: number; position: Vec3Like };
  'light:switch': { room: string; on: boolean; by: 'player' | 'script' };
  /** Eine geplante Veränderung der Welt wurde ausgeführt. */
  'mutation:applied': { id: string; when: string };
  'room:variant': { room: string; variant: string | null };
};

export type WorldEventName = keyof WorldEventMap;
type Handler<K extends WorldEventName> = (payload: WorldEventMap[K]) => void;
type AnyHandler = <K extends WorldEventName>(name: K, payload: WorldEventMap[K]) => void;

export class WorldEvents {
  private handlers = new Map<WorldEventName, Set<Handler<never>>>();
  private anyHandlers = new Set<AnyHandler>();

  on<K extends WorldEventName>(name: K, fn: Handler<K>): () => void {
    let set = this.handlers.get(name);
    if (!set) this.handlers.set(name, (set = new Set()));
    set.add(fn as Handler<never>);
    return () => set.delete(fn as Handler<never>);
  }

  /** Alle Ereignisse mithören, z. B. um sie an den Kern-Bus weiterzureichen. */
  onAny(fn: AnyHandler): () => void {
    this.anyHandlers.add(fn);
    return () => this.anyHandlers.delete(fn);
  }

  emit<K extends WorldEventName>(name: K, payload: WorldEventMap[K]): void {
    const set = this.handlers.get(name);
    if (set) for (const fn of [...set]) (fn as Handler<K>)(payload);
    for (const fn of [...this.anyHandlers]) fn(name, payload);
  }
}
