import * as THREE from 'three';
import { WorldEvents } from './core/events';
import { cullOutside, FULL_SCREEN, throughOpening, type ScreenRect } from './core/portals';
import { Sammler } from './core/sammler';
import { circleTouchesBox, pointInRect, resolveCircle, type Box } from './core/collision';
import {
  applyPatch, connectionDims, DEFAULT_ROOM_H, floorHeightIn, sharedEdge, validateWorldDef, WALL_T,
  type ConnectionDef, type LampDef, type MaterialRef, type PropDef, type RoomDef, type WorldDef,
} from './core/defs';
import { createFallbackStyle, MaterialCache, type LampHandle, type LampSpec, type WorldStyle } from './core/styleBridge';
import { buildRoomShell, type Opening } from './build/roomShell';
import { setAsleep } from '@core/matrices';
import { disposeTree } from './build/shapes';
import { deckenleuchte, ovalleuchte } from './build/leuchten';
import { buildProp, type PropInstance } from './props/registry';
import { imRaumHalten } from './build/gruen';
import { Door, type DoorState } from './interact/Door';
import { InteractionSystem } from './interact/InteractionSystem';
import type { CarryItem, Interactable, PlayerPin, WorldContext } from './interact/types';
import { PlayerController, PLAYER_RADIUS } from './player/PlayerController';
import { emptyInput, type InputFrame, type PlayerInput } from './player/input';
import type { Station } from './stations/Station';
import { SlotStation } from './stations/kinds';

export interface WorldOptions {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  def: WorldDef;
  /** Der Stil aus src/world/style. Ohne Angabe läuft ein schlichter Ersatz. */
  style?: WorldStyle;
  /** Eingabequelle. Ohne Angabe muss update() ein InputFrame bekommen. */
  input?: PlayerInput;
  /** Fremde Spielersteuerung (im Spiel: die des Kerns). Dann bewegt die Welt den Spieler nicht selbst. */
  player?: WorldPlayer;
  /** Fremdes Interaktionssystem (im Spiel: das des Kerns). */
  interactionHost?: InteractionHost;
}

/** Was die Welt von einer Spielersteuerung braucht. */
export interface WorldPlayer {
  readonly position: { x: number; y: number; z: number };
  readonly yaw: number;
  teleport(x: number, z: number, yaw?: number): void;
  setPin(pin: PlayerPin | null): void;
  unstick(colliders: readonly Box[]): void;
}

export interface InteractionHost {
  add(i: Interactable): void;
  remove(id: string): void;
}

/**
 * Wann eine Veränderung der Welt passieren darf:
 * now: sofort. unseen: sobald der Raum nicht sichtbar ist (Tür zu oder weit weg).
 * offscreen: sobald Raum oder Objekt nicht im Bild ist (auch hinter dem Rücken).
 * eyesClosed: sobald der Spieler die Augen geschlossen hat (Webcam).
 * Geschlossene Augen erfüllen auch unseen und offscreen.
 */
export type MutationWhen = 'now' | 'unseen' | 'offscreen' | 'eyesClosed';

export interface Mutation {
  id: string;
  when: MutationWhen;
  /** Raum, der dafür ungesehen sein muss. */
  room?: string;
  /** Requisite, die dafür nicht im Bild sein darf. */
  prop?: string;
  /** Frühestens nach so vielen Sekunden. */
  delay?: number;
  apply(world: World): void;
}

export type PropOverride = Partial<Pick<PropDef, 'x' | 'z' | 'y' | 'rot'>> & { hidden?: boolean; params?: Record<string, unknown> };

export interface RoomRuntime {
  readonly id: string;
  readonly base: RoomDef;
  variant: string | null;
  /** Aktuelle Beschreibung (Grundraum plus Variante). */
  def: RoomDef;
  group: THREE.Group;
  shellColliders: Box[];
  props: Map<string, PropInstance>;
  lamps: { def: LampDef; handle: LampHandle; fixture?: THREE.Object3D; /** Einzeln geschaltet (setLamp), gilt bis zum nächsten Wechsel des Raumlichts. */ solo?: boolean }[];
  lightsOn: boolean;
  overrides: Map<string, PropOverride>;
  extraProps: PropDef[];
  bounds: THREE.Box3;
  visible: boolean;
  fensterBoxen?: THREE.Box3[];
  /** Fasst stehende Dinge zu wenigen Zeichenaufrufen zusammen. */
  sammler?: Sammler;
  /** Weltzeit, zu der der Raum gebaut wurde. */
  gebaut?: number;
}

interface ConnRuntime { def: ConnectionDef; enabled: boolean; door?: Door }

export interface WorldState {
  rooms: Record<string, { variant: string | null; lightsOn: boolean }>;
  doors: Record<string, DoorState>;
  connections: Record<string, boolean>;
  stations: Record<string, unknown>;
  player: { x: number; z: number; yaw: number };
}

/** Die begehbare Welt: baut Räume aus Daten, bewegt den Spieler, verwaltet Türen, Gegenstände, Stationen und Veränderungen. */
export class World implements WorldContext {
  readonly events = new WorldEvents();
  readonly style: WorldStyle;
  private materials!: MaterialCache;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly def: WorldDef;
  readonly player: WorldPlayer;
  /** Eigene Steuerung und eigenes Fadenkreuz. null, wenn der Kern beides stellt. */
  readonly ownPlayer: PlayerController | null;
  readonly interaction: InteractionSystem | null;
  private host: InteractionHost;
  private interactables = new Map<string, Interactable>();
  readonly root = new THREE.Group();
  private doorGroup = new THREE.Group();
  private looseGroup = new THREE.Group();
  private hand = new THREE.Group();
  readonly rooms = new Map<string, RoomRuntime>();
  private conns = new Map<string, ConnRuntime>();
  private extraColliders: Box[] = [];
  private colliderCache: Box[] | null = null;
  private input?: PlayerInput;
  private current: RoomRuntime | null = null;
  private heldItem: CarryItem | null = null;
  private items = new Map<string, CarryItem>();
  private detached = new Map<string, PropInstance>();
  private stationStates = new Map<string, unknown>();
  private stationIndex = new Map<string, Station>();
  private mutations: (Mutation & { age: number })[] = [];
  private insideTriggers = new Set<string>();
  private firedTriggers = new Set<string>();
  private frustum = new THREE.Frustum();
  private projView = new THREE.Matrix4();
  private pinOwner: string | null = null;
  /** Vom Kamera-Modul gesetzt: Spieler hat die Augen zu. */
  eyesClosed = false;
  stimme = 0;
  /** Laufzeit der Welt in Sekunden. */
  time = 0;
  /** Wie viele Räume weit durch offene Türen gezeichnet wird. */
  viewDepth = 4;

  constructor(opts: WorldOptions) {
    this.scene = opts.scene; this.camera = opts.camera; this.def = opts.def; this.input = opts.input;
    this.hookScene();
    this.style = opts.style ?? createFallbackStyle(opts.scene);
    this.materials = new MaterialCache(this.style);
    const errs = validateWorldDef(opts.def);
    if (errs.length) console.warn('[world] Level hat Baufehler:\n' + errs.join('\n'));
    this.root.name = 'world';
    this.root.add(this.doorGroup, this.looseGroup);
    this.scene.add(this.root);
    if (!this.camera.parent) this.scene.add(this.camera);
    this.hand.position.set(0.26, -0.27, -0.5);
    this.camera.add(this.hand);
    this.interaction = opts.interactionHost ? null : new InteractionSystem(this.events);
    this.host = opts.interactionHost ?? this.interaction!;
    this.ownPlayer = opts.player ? null : new PlayerController(this.camera);
    this.player = opts.player ?? this.ownPlayer!;
    if (this.ownPlayer) this.ownPlayer.floorAt = (x, z) => this.floorHeight(x, z);
    if (this.ownPlayer) this.ownPlayer.onFootstep = (s) => this.events.emit('footstep', { surface: this.surfaceHere(), loud: s.loud, position: { x: s.x, y: 0, z: s.z } });

    for (const r of opts.def.rooms) {
      this.rooms.set(r.id, {
        id: r.id, base: r, variant: null, def: r, group: new THREE.Group(), shellColliders: [], props: new Map(), lamps: [],
        lightsOn: r.lightsOn ?? true, overrides: new Map(), extraProps: [], bounds: new THREE.Box3(), visible: true,
      });
    }
    for (const c of opts.def.connections) this.conns.set(c.id, { def: c, enabled: c.enabled !== false });
    for (const rt of this.rooms.values()) this.buildRoom(rt);
    for (const c of this.conns.values()) this.buildDoor(c);

    const s = opts.def.spawn, sr = this.rooms.get(s.room);
    this.player.teleport((sr?.def.x ?? 0) + s.x, (sr?.def.z ?? 0) + s.z, THREE.MathUtils.degToRad(s.yaw ?? 0));
    this.updateRoomTracking();
    this.updateVisibility();
  }

  // ---------------------------------------------------------------- WorldContext

  mat(ref: MaterialRef): THREE.Material { return this.materials.get(ref); }
  addLamp(spec: LampSpec): LampHandle { return this.materials.lamp({ kind: 'point', ...spec }); }
  get playerPosition() { return this.player.position; }

  pinPlayer(pin: PlayerPin | null, owner: string | null = null): void {
    this.player.setPin(pin);
    this.pinOwner = pin ? owner : null;
  }
  /** Station, an die der Spieler gerade gebunden ist. */
  get pinnedBy(): string | null { return this.pinOwner; }

  held(): CarryItem | null { return this.heldItem; }

  takeItem(item: CarryItem): boolean {
    if (this.heldItem) return false;
    this.items.set(item.id, item);
    this.heldItem = item;
    this.hand.add(item.object);
    item.object.position.set(0, 0, 0);
    item.object.rotation.set(0, -0.4, 0);
    item.object.scale.setScalar(0.8);
    const i = this.interactables.get(item.id);
    if (i) i.enabled = false;
    this.events.emit('item:pickup', { item: item.id, tags: item.tags });
    return true;
  }

  releaseItem(): CarryItem | null {
    const item = this.heldItem;
    if (!item) return null;
    this.heldItem = null;
    item.object.removeFromParent();
    item.object.scale.setScalar(1);
    return item;
  }

  /** Legt den getragenen Gegenstand vor dem Spieler auf den Boden. */
  dropItem(): CarryItem | null {
    const item = this.releaseItem();
    if (!item) return null;
    const f = { x: -Math.sin(this.player.yaw), z: -Math.cos(this.player.yaw) };
    const pos = { x: this.player.position.x + f.x * 0.6, z: this.player.position.z + f.z * 0.6 };
    const fy = this.floorHeight(pos.x, pos.z);
    resolveCircle(pos, 0.15, this.colliders(), fy, fy + 0.5);
    this.placeLoose(item, pos.x, fy, pos.z);
    this.events.emit('item:drop', { item: item.id, position: { x: pos.x, y: fy, z: pos.z } });
    return item;
  }

  /** Gegenstand frei in die Welt legen (überlebt Raum-Umbauten). */
  placeLoose(item: CarryItem, x: number, y: number, z: number): void {
    this.items.set(item.id, item);
    this.looseGroup.add(item.object);
    item.object.position.set(x, y, z);
    item.object.rotation.set(0, this.player.yaw, 0);
    item.object.scale.setScalar(1);
    const i = this.interactables.get(item.id);
    if (i) i.enabled = true;
  }

  item(id: string): CarryItem | undefined { return this.items.get(id); }

  addCollider(box: Box): void { this.extraColliders.push(box); this.colliderCache = null; }
  removeCollider(box: Box): void {
    const i = this.extraColliders.indexOf(box);
    if (i >= 0) { this.extraColliders.splice(i, 1); this.colliderCache = null; }
  }
  addInteractable(i: Interactable): void { this.interactables.set(i.id, i); this.host.add(i); }
  removeInteractable(id: string): void { this.interactables.delete(id); this.host.remove(id); }
  interactable(id: string): Interactable | undefined { return this.interactables.get(id); }
  /** Bodenbelag unter dem Spieler, für Schrittgeräusche. */
  surfaceHere(): string { return this.current?.def.surface ?? 'teppich'; }

  detach(propId: string): void {
    for (const rt of this.rooms.values()) {
      const inst = rt.props.get(propId);
      if (!inst) continue;
      rt.props.delete(propId);
      this.detached.set(propId, inst);
      inst.colliders = [];
      this.colliderCache = null;
      return;
    }
  }

  playerTouches(box: Box): boolean { return circleTouchesBox(this.player.position, PLAYER_RADIUS, box); }

  // ---------------------------------------------------------------- Bauen

  private openingsFor(rt: RoomRuntime): Opening[] {
    const out: Opening[] = [];
    const d = rt.def;
    for (const c of this.conns.values()) {
      if (!c.enabled || (c.def.a !== rt.id && c.def.b !== rt.id)) continue;
      const other = this.rooms.get(c.def.a === rt.id ? c.def.b : c.def.a);
      if (!other) continue;
      const e = sharedEdge(d, other.def);
      if (!e) continue;
      const dims = connectionDims(c.def);
      const at = c.def.at ?? (e.from + e.to) / 2;
      const lift = Math.max(this.levelAt(d, other.def), this.levelAt(other.def, d)) - (d.y ?? 0) + dims.sill;
      out.push({
        side: e.sideA, u0: at - dims.width / 2, u1: at + dims.width / 2, y0: lift, y1: lift + dims.height,
        kind: c.def.type, glass: c.def.type === 'window' && c.def.glass !== false && c.def.a === rt.id, passable: c.def.type !== 'window',
        ohneSchwelle: c.def.id === 'tuer_regie', aussen: c.def.type === 'window' && !!other.def.open,
      });
    }
    for (const w of d.windows ?? []) {
      const base = w.side === 'n' || w.side === 's' ? d.x : d.z;
      const sill = w.sill ?? 0.9, height = w.height ?? 1.3;
      out.push({ side: w.side, u0: base + w.at - w.width / 2, u1: base + w.at + w.width / 2, y0: sill, y1: sill + height, kind: 'window', glass: true, aussen: true });
    }
    return out;
  }

  private buildRoom(rt: RoomRuntime): void {
    rt.def = applyPatch(rt.base, rt.variant ? rt.base.variants?.[rt.variant] : undefined); rt.fensterBoxen = undefined;
    const d = rt.def, h = d.h ?? DEFAULT_ROOM_H;
    const shell = buildRoomShell(d, this.openingsFor(rt), (ref) => this.mat(ref));
    rt.group = shell.group;
    rt.shellColliders = shell.colliders;
    const by = d.y ?? 0;
    rt.bounds.set(new THREE.Vector3(d.x - WALL_T, by, d.z - WALL_T), new THREE.Vector3(d.x + d.w + WALL_T, by + h, d.z + d.d + WALL_T));
    this.root.add(rt.group);

    for (const p of [...(d.props ?? []), ...rt.extraProps]) this.buildPropInto(rt, p);

    for (const l of d.lamps ?? []) {
      const pos = new THREE.Vector3(d.x + l.x, by + (l.y ?? h - 0.08), d.z + l.z);
      const top = by + h;
      const handle = this.addLamp({ position: pos, kind: l.kind ?? 'ceiling', color: l.color ?? 'cream', range: l.range ?? 9, intensity: l.intensity ?? 0.7, immune: !!l.always, flicker: l.flicker ?? 1, angle: l.angle });
      let fixture: THREE.Object3D | undefined;
      if (l.fixture !== 'none') {
        fixture = (l.fixture === 'oval' ? ovalleuchte : deckenleuchte)((ref) => this.mat(ref));
        fixture.position.copy(pos);
        fixture.position.y = top - by; // die Raumgruppe ist schon angehoben
        rt.group.add(fixture);
      }
      rt.lamps.push({ def: l, handle, fixture });
    }
    this.applyLights(rt);
    rt.group.visible = rt.visible;
    rt.sammler = undefined; rt.gebaut = this.time;
    if (this.bau?.rt === rt) this.bau = null;
    this.colliderCache = null;
  }

  private buildPropInto(rt: RoomRuntime, def: PropDef): PropInstance | null {
    if (def.id && this.detached.has(def.id)) return null;
    const ov = def.id ? rt.overrides.get(def.id) : undefined;
    if (ov?.hidden) return null;
    const merged: PropDef = ov ? { ...def, ...ov, params: { ...def.params, ...ov.params } } : def;
    // Requisiten auf einem Podest stehen von selbst auf dessen Höhe
    const base = rt.def.platforms ? floorHeightIn(rt.def, rt.def.x + merged.x, rt.def.z + merged.z) : rt.def.y ?? 0;
    const inst = buildProp(merged, rt.id, rt.def.x, rt.def.z, this, base);
    imRaumHalten(inst.group, rt.def, merged.params?.platz as never); // Zweige bleiben vor Wand und Decke
    rt.props.set(inst.id, inst);
    this.propGroup(rt).add(inst.group);
    for (const i of inst.interactables) this.addInteractable(i);
    if (inst.item) this.items.set(inst.item.id, inst.item);
    if (inst.station) {
      this.stationIndex.set(inst.station.id, inst.station);
      const saved = this.stationStates.get(inst.station.id);
      if (saved !== undefined) {
        inst.station.setState(saved);
        const itemId = (saved as { item?: string | null }).item;
        const it = itemId ? this.items.get(itemId) : undefined;
        if (it && inst.station instanceof SlotStation) inst.station.restore(it);
      }
    }
    this.colliderCache = null;
    return inst;
  }

  private teardownProp(rt: RoomRuntime, inst: PropInstance): void {
    if (inst.station) {
      this.stationStates.set(inst.station.id, inst.station.getState());
      if (inst.station instanceof SlotStation) inst.station.eject();
      inst.station.dispose();
      this.stationIndex.delete(inst.station.id);
      if (this.pinOwner === inst.station.id) this.pinPlayer(null);
    }
    for (const i of inst.interactables) this.removeInteractable(i.id);
    disposeTree(inst.group);
    inst.group.removeFromParent();
    rt.props.delete(inst.id);
    this.colliderCache = null;
  }

  private teardownRoom(rt: RoomRuntime): void {
    for (const inst of [...rt.props.values()]) this.teardownProp(rt, inst);
    for (const l of rt.lamps) l.handle.remove?.();
    rt.lamps = [];
    disposeTree(rt.group);
    rt.group.removeFromParent();
    this.colliderCache = null;
  }

  private rebuildRoom(rt: RoomRuntime): void {
    this.teardownRoom(rt);
    this.buildRoom(rt);
    this.player.unstick(this.colliders());
  }

  private buildDoor(c: ConnRuntime): void {
    if (c.def.type !== 'door') return;
    const a = this.rooms.get(c.def.a), b = this.rooms.get(c.def.b);
    if (!a || !b) return;
    const e = sharedEdge(a.def, b.def);
    if (!e) return;
    const dims = connectionDims(c.def);
    const y = Math.max(this.levelAt(a.def, b.def), this.levelAt(b.def, a.def));
    const door = new Door(this, { id: c.def.id, axis: e.axis, at: c.def.at ?? (e.from + e.to) / 2, plane: e.plane, width: dims.width, height: dims.height, y, rooms: [a.id, b.id] }, c.def.door);
    c.door = door;
    this.doorGroup.add(door.object);
    this.addInteractable(door);
    this.setDoorPresent(c, c.enabled);
  }

  private setDoorPresent(c: ConnRuntime, present: boolean): void {
    if (!c.door) return;
    c.door.object.visible = present;
    c.door.enabled = present;
    if (present) c.door.update(0); else c.door.collider.enabled = false;
  }

  private applyLights(rt: RoomRuntime): void {
    for (const l of rt.lamps) {
      l.handle.setOn?.(rt.visible && (l.solo ?? (rt.lightsOn || !!l.def.always)));
      const bulb = l.fixture?.getObjectByName('bulb');
      if (bulb) bulb.visible = l.solo ?? rt.lightsOn;
    }
  }

  /** Requisiten hängen in einer eigenen Gruppe ohne Höhenversatz, weil sie ihre Höhe selbst tragen. */
  private propGroup(rt: RoomRuntime): THREE.Object3D {
    let g = rt.group.getObjectByName('props');
    if (!g) { g = new THREE.Group(); g.name = 'props'; g.position.y = -(rt.def.y ?? 0); rt.group.add(g); }
    return g;
  }

  /** Bodenhöhe von Raum r an der Wand zu Raum other (bei Treppen: oben oder unten). */
  private levelAt(r: RoomDef, other: RoomDef): number {
    if (!r.stairs) return r.y ?? 0;
    const cx = Math.max(r.x, Math.min(other.x + other.w / 2, r.x + r.w)), cz = Math.max(r.z, Math.min(other.z + other.d / 2, r.z + r.d));
    const e = sharedEdge(r, other);
    if (!e) return r.y ?? 0;
    const px = e.sideA === 'w' ? r.x : e.sideA === 'e' ? r.x + r.w : cx, pz = e.sideA === 'n' ? r.z : e.sideA === 's' ? r.z + r.d : cz;
    return floorHeightIn(r, px, pz);
  }

  /** Bodenhöhe an einer Stelle der Welt. */
  floorHeight(x: number, z: number): number {
    if (this.current && pointInRect(x, z, this.current.def, WALL_T)) return floorHeightIn(this.current.def, x, z);
    for (const rt of this.rooms.values()) if (pointInRect(x, z, rt.def, WALL_T)) return floorHeightIn(rt.def, x, z);
    return this.current ? floorHeightIn(this.current.def, x, z) : 0;
  }

  /** Alle Kollisionsquader der Welt. */
  colliders(): readonly Box[] {
    if (!this.colliderCache) {
      const out: Box[] = [];
      for (const rt of this.rooms.values()) {
        out.push(...rt.shellColliders);
        for (const p of rt.props.values()) out.push(...p.colliders);
      }
      out.push(...this.extraColliders);
      this.colliderCache = out;
    }
    return this.colliderCache;
  }

  // ---------------------------------------------------------------- Abfragen

  room(id: string): RoomRuntime | undefined { return this.rooms.get(id); }
  get currentRoom(): string | null { return this.current?.id ?? null; }
  door(id: string): Door | undefined { return this.conns.get(id)?.door; }
  doors(): Door[] { return [...this.conns.values()].flatMap((c) => (c.door ? [c.door] : [])); }
  station<T extends Station = Station>(id: string): T | undefined { return this.stationIndex.get(id) as T | undefined; }
  stations(): Station[] { return [...this.stationIndex.values()]; }

  prop(id: string): PropInstance | undefined {
    for (const rt of this.rooms.values()) { const p = rt.props.get(id); if (p) return p; }
    return this.detached.get(id);
  }

  /**
   * Begehbare Durchgänge (Türen und Bögen, keine Fenster) mit Mittelpunkt der Öffnung, für Wegweiser (src/guide).
   * open: gerade passierbar (eingeschaltet und nicht abgeschlossen).
   */
  passages(): { id: string; a: string; b: string; x: number; z: number; open: boolean }[] {
    const out: { id: string; a: string; b: string; x: number; z: number; open: boolean }[] = [];
    for (const c of this.conns.values()) {
      if (c.def.type === 'window') continue;
      const ra = this.rooms.get(c.def.a), rb = this.rooms.get(c.def.b);
      if (!ra || !rb) continue;
      const e = sharedEdge(ra.def, rb.def);
      if (!e) continue;
      const at = c.def.at ?? (e.from + e.to) / 2;
      const [x, z] = e.axis === 'z' ? [e.plane, at] : [at, e.plane]; // plane = Mitte der Wand zwischen beiden Räumen
      out.push({ id: c.def.id, a: c.def.a, b: c.def.b, x, z, open: c.enabled && !c.door?.locked });
    }
    return out;
  }

  roomAt(x: number, z: number): string | null {
    for (const rt of this.rooms.values()) if (pointInRect(x, z, rt.def)) return rt.id;
    return null;
  }

  /** Weltposition eines benannten Punkts an einer Requisite (z. B. 'screen', 'face'). */
  anchorPosition(propId: string, anchor: string, out = new THREE.Vector3()): THREE.Vector3 | null {
    const a = this.prop(propId)?.anchors[anchor];
    return a ? a.getWorldPosition(out) : null;
  }

  isRoomVisible(id: string): boolean { return this.rooms.get(id)?.visible ?? false; }

  /** Ist dieser Bereich gerade im Bild? (Sichtkegel, ohne Verdeckung durch Wände.) */
  isOnScreen(box: THREE.Box3): boolean {
    this.camera.updateMatrixWorld();
    this.projView.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView);
    return this.frustum.intersectsBox(box);
  }

  /** Kann der Spieler diese Requisite gerade sehen? Grob: Raum sichtbar und im Sichtkegel. */
  isPropOnScreen(id: string): boolean {
    const p = this.prop(id);
    if (!p) return false;
    const rt = this.rooms.get(p.roomId);
    if (rt && !rt.visible) return false;
    return this.isOnScreen(new THREE.Box3().setFromObject(p.group));
  }

  // ---------------------------------------------------------------- Welt verändern

  /** Veränderung einreihen. Sie wird ausgeführt, sobald ihre Bedingung erfüllt ist. */
  queueMutation(m: Mutation): void {
    this.mutations = this.mutations.filter((x) => x.id !== m.id);
    this.mutations.push({ ...m, age: 0 });
    this.runMutations(0);
  }

  cancelMutation(id: string): void { this.mutations = this.mutations.filter((m) => m.id !== id); }
  pendingMutations(): string[] { return this.mutations.map((m) => m.id); }

  private canApply(m: Mutation & { age: number }): boolean {
    if (m.age < (m.delay ?? 0)) return false;
    if (m.when === 'now' || this.eyesClosed) return true;
    if (m.when === 'eyesClosed') return false;
    const rt = m.room ? this.rooms.get(m.room) : undefined;
    const propInst = m.prop ? this.prop(m.prop) : undefined;
    const propRoom = propInst ? this.rooms.get(propInst.roomId) : undefined;
    if (m.when === 'unseen') {
      const r = rt ?? propRoom;
      return !!r && !r.visible;
    }
    // offscreen
    if (propInst) return !this.isPropOnScreen(propInst.id) && (!rt || rt === propRoom || !rt.visible || (rt !== this.current && !this.isOnScreen(rt.bounds)));
    if (rt) return !rt.visible || (rt !== this.current && !this.isOnScreen(rt.bounds));
    return false;
  }

  private runMutations(dt: number): void {
    if (!this.mutations.length) return;
    for (const m of [...this.mutations]) {
      m.age += dt;
      if (!this.canApply(m)) continue;
      this.mutations.splice(this.mutations.indexOf(m), 1);
      m.apply(this);
      this.events.emit('mutation:applied', { id: m.id, when: m.when });
    }
  }

  /** Raum gegen eine seiner Varianten tauschen (null = Grundzustand). Standard: erst, wenn niemand hinsieht. */
  setRoomVariant(roomId: string, variant: string | null, when: MutationWhen = 'unseen'): void {
    this.queueMutation({
      id: `variant:${roomId}`, when, room: roomId,
      apply: () => {
        const rt = this.rooms.get(roomId);
        if (!rt || rt.variant === variant) return;
        if (variant && !rt.base.variants?.[variant]) { console.warn(`[world] Variante ${variant} fehlt in ${roomId}`); return; }
        rt.variant = variant;
        const patch = variant ? rt.base.variants![variant] : undefined;
        if (patch?.lightsOn !== undefined) rt.lightsOn = patch.lightsOn;
        this.rebuildRoom(rt);
        // Nachbarn neu bauen, falls sich Maße und damit Öffnungen geändert haben
        if (patch?.w !== undefined || patch?.d !== undefined) for (const c of this.conns.values()) {
          if (c.def.a !== roomId && c.def.b !== roomId) continue;
          const o = this.rooms.get(c.def.a === roomId ? c.def.b : c.def.a);
          if (o) this.rebuildRoom(o);
        }
        this.events.emit('room:variant', { room: roomId, variant });
      },
    });
  }

  /** Durchgang zumauern oder wieder öffnen. Die Tür verschwindet mit. */
  setConnectionEnabled(id: string, enabled: boolean, when: MutationWhen = 'unseen'): void {
    const c = this.conns.get(id);
    if (!c) return;
    this.queueMutation({
      id: `conn:${id}`, when, room: c.def.a,
      apply: () => {
        if (c.enabled === enabled) return;
        c.enabled = enabled;
        this.setDoorPresent(c, enabled);
        for (const rid of [c.def.a, c.def.b]) { const rt = this.rooms.get(rid); if (rt) this.rebuildRoom(rt); }
      },
    });
  }

  /** Requisite versetzen, drehen, verstecken oder ihre Parameter ändern. Standard: erst, wenn sie nicht im Bild ist. */
  changeProp(id: string, change: PropOverride, when: MutationWhen = 'offscreen'): void {
    this.queueMutation({ id: `prop:${id}`, when, prop: id, apply: () => this.applyPropChange(id, change) });
  }

  /** Gibt es die Requisite, auch wenn sie gerade versteckt ist? */
  hasProp(id: string): boolean {
    for (const rt of this.rooms.values()) if ([...(rt.def.props ?? []), ...rt.extraProps].some((p) => p.id === id)) return true;
    return false;
  }

  /** Alle Änderungen an einer Requisite zurücknehmen. */
  resetProp(id: string): void {
    for (const rt of this.rooms.values()) {
      const def = [...(rt.def.props ?? []), ...rt.extraProps].find((p) => p.id === id);
      if (!def) continue;
      rt.overrides.delete(id);
      const inst = rt.props.get(id);
      if (inst) this.teardownProp(rt, inst);
      this.buildPropInto(rt, def);
      this.player.unstick(this.colliders());
      return;
    }
  }

  private applyPropChange(id: string, change: PropOverride): void {
    for (const rt of this.rooms.values()) {
      const def = [...(rt.def.props ?? []), ...rt.extraProps].find((p) => p.id === id);
      if (!def) continue;
      const prev = rt.overrides.get(id) ?? {};
      const next = { ...prev, ...change, params: { ...prev.params, ...change.params } };
      rt.overrides.set(id, next);
      const inst = rt.props.get(id);
      const onlyMove = inst && !change.hidden && change.params === undefined && change.y === undefined && inst.group.userData.gruen === undefined; // Pflanzen neu bauen: am neuen Platz ist die Wand woanders
      if (onlyMove && inst) {
        const nx = rt.def.x + (next.x ?? def.x), nz = rt.def.z + (next.z ?? def.z);
        const dx = nx - inst.group.position.x, dz = nz - inst.group.position.z;
        inst.group.position.x = nx; inst.group.position.z = nz;
        if (next.rot !== undefined) inst.group.rotation.y = THREE.MathUtils.degToRad(next.rot);
        for (const b of inst.colliders) { b.minX += dx; b.maxX += dx; b.minZ += dz; b.maxZ += dz; }
      } else {
        if (inst) this.teardownProp(rt, inst);
        this.buildPropInto(rt, def);
      }
      this.player.unstick(this.colliders());
      return;
    }
  }

  /** Neue Requisite zur Laufzeit in einen Raum stellen. Sie bleibt auch nach einem Varianten-Wechsel. */
  spawnProp(roomId: string, def: PropDef): PropInstance | null {
    const rt = this.rooms.get(roomId);
    if (!rt) return null;
    rt.extraProps.push(def);
    return this.buildPropInto(rt, def);
  }

  removeProp(id: string): void {
    for (const rt of this.rooms.values()) {
      const extra = rt.extraProps.some((p) => p.id === id), inst = rt.props.get(id);
      rt.extraProps = rt.extraProps.filter((p) => p.id !== id);
      // Zur Laufzeit hingestellt: ganz vergessen, sonst bliebe sie beim nächsten spawnProp unsichtbar
      if (extra) rt.overrides.delete(id);
      else if (inst) rt.overrides.set(id, { ...rt.overrides.get(id), hidden: true });
      if (inst) this.teardownProp(rt, inst);
    }
  }

  setRoomLights(roomId: string, on: boolean, by: 'player' | 'script' = 'script'): void {
    const rt = this.rooms.get(roomId);
    if (!rt || rt.lightsOn === on) return;
    rt.lightsOn = on;
    for (const l of rt.lamps) l.solo = undefined;
    this.applyLights(rt);
    this.events.emit('light:switch', { room: roomId, on, by });
  }

  /** Eine einzelne Lampe, unabhängig vom Raumlicht: Der Raum gilt weiter als dunkel. Hält, bis das Raumlicht wechselt. */
  setLamp(roomId: string, index: number, on: boolean, o: { level?: number; fade?: number } = {}): void {
    const rt = this.rooms.get(roomId), l = rt?.lamps[index];
    if (!rt || !l) return;
    l.solo = on;
    if (o.level !== undefined) l.handle.setIntensity?.(o.level);
    l.handle.setOn?.(rt.visible && on, o.fade);
    const bulb = l.fixture?.getObjectByName('bulb');
    if (bulb) bulb.visible = on;
  }

  roomLightsOn(roomId: string): boolean { return this.rooms.get(roomId)?.lightsOn ?? false; }

  /** Licht im ganzen Haus an oder aus. */
  setAllLights(on: boolean): void { for (const id of this.rooms.keys()) this.setRoomLights(id, on); }

  /** Vom Kamera-Modul aufrufen. Mit geschlossenen Augen dürfen alle wartenden Veränderungen passieren. */
  setEyesClosed(closed: boolean): void {
    this.eyesClosed = closed;
    if (closed) this.runMutations(0);
  }

  // ---------------------------------------------------------------- Ablauf pro Bild

  update(dt: number, frame?: InputFrame): void {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const input = frame ?? this.input?.read() ?? emptyInput();
    this.ownPlayer?.update(dt, input, this.colliders());
    this.updateRoomTracking();
    for (const c of this.conns.values()) if (c.door && c.enabled) c.door.update(dt);
    this.updateVisibility();
    for (const rt of this.rooms.values()) {
      if (!rt.visible) continue;
      for (const p of rt.props.values()) { for (const u of p.updaters) u(dt, this.time); p.station?.update(dt, this.time); }
    }
    for (const p of this.detached.values()) for (const u of p.updaters) u(dt, this.time);
    this.interaction?.update(dt, this.camera, this.colliders(), { world: this, held: this.heldItem }, input.usePressed, input.useHeld);
    if (this.ownPlayer && input.dropPressed && this.heldItem) this.dropItem();
    this.updateTriggers();
    this.runMutations(dt);
    this.sammeln();
  }

  /** Räume, die man sieht oder gleich sehen kann, in kleinen Schritten zusammenfassen (core/sammler.ts). */
  private sammeln(): void {
    if (!this.bau) {
      const nah = (rt: RoomRuntime): boolean => rt.visible || [...this.conns.values()].some((c) => (c.def.a === rt.id && this.rooms.get(c.def.b)?.visible) || (c.def.b === rt.id && this.rooms.get(c.def.a)?.visible));
      // Frisch umgebaut wird oft noch gerückt und gestellt: kurz warten
      const offen = [...this.rooms.values()].filter((rt) => !rt.sammler && this.time - (rt.gebaut ?? 0) > 0.5);
      const rt = !offen.length ? undefined : offen.find((r) => r === this.current) ?? offen.find((r) => r.visible) ?? offen.find(nah);
      if (!rt) return;
      rt.sammler = new Sammler(rt.group, rt.def.x - WALL_T, rt.def.z - WALL_T);
      this.bau = { rt, schritte: rt.sammler.bauen() };
    }
    const end = performance.now() + 1.5;
    do { if (this.bau.schritte.next().done) { this.bau = null; return; } } while (performance.now() < end);
  }
  private bau: { rt: RoomRuntime; schritte: Generator<void, void, void> } | null = null;

  /**
   * Kamerafahrt (src/kino): Raum, Licht und Sichtbarkeit richten sich nach diesem Punkt statt nach dem Spieler. Gilt sofort,
   * damit nach einem Schnitt schon das erste Bild stimmt. room: fester Raum (Luftaufnahmen). null: wieder der Spieler.
   */
  setEye(at: { x: number; z: number } | null, room?: string): void {
    if (!at && !this.eye) return;
    const r = at && (this.rooms.get(room ?? '') ?? (this.eye && this.current && pointInRect(at.x, at.z, this.current.def, WALL_T) ? this.current : null)
      ?? this.rooms.get(this.roomAt(at.x, at.z) ?? '') ?? this.rooms.get(this.def.spawn.room));
    this.eye = r ?? null;
    const before = this.current;
    this.updateRoomTracking();
    if (this.current !== before) this.updateVisibility();
  }
  private eye: RoomRuntime | null = null;

  private updateRoomTracking(): void {
    if (this.eye) { this.enter(this.eye); return; }
    const p = this.player.position;
    if (this.current && pointInRect(p.x, p.z, this.current.def, WALL_T)) return;
    let next: RoomRuntime | null = null;
    for (const rt of this.rooms.values()) if (pointInRect(p.x, p.z, rt.def, WALL_T)) { next = rt; break; }
    if (next) this.enter(next);
  }

  private enter(next: RoomRuntime): void {
    if (next === this.current) return;
    const prev = this.current;
    this.current = next;
    if (prev) this.events.emit('room:exit', { room: prev.id, to: next.id });
    this.events.emit('room:enter', { room: next.id, from: prev?.id ?? null });
  }

  /** Sichtbar ist der eigene Raum und alles, was durch offene Türen, Bögen, Fenster und Bullaugen erreichbar ist. */
  private updateVisibility(): void {
    const seen = new Set<string>();
    if (this.current) {
      let frontier = [this.current.id];
      seen.add(this.current.id);
      for (let depth = 0; depth < this.viewDepth && frontier.length; depth++) {
        const next: string[] = [];
        for (const id of frontier) for (const c of this.conns.values()) {
          if (!c.enabled || (c.def.a !== id && c.def.b !== id)) continue;
          const open = c.def.type !== 'door' || !!c.door?.isOpen;
          // Durch ein Bullauge sieht man nur den Raum direkt dahinter, nicht weiter.
          if (!open && !c.def.door?.porthole && !c.def.door?.glass) continue;
          const o = c.def.a === id ? c.def.b : c.def.a;
          if (!seen.has(o)) { seen.add(o); if (open) next.push(o); }
        }
        frontier = next;
      }
    } else for (const id of this.rooms.keys()) seen.add(id);
    for (const rt of this.rooms.values()) {
      const v = seen.has(rt.id);
      if (v === rt.visible) continue;
      rt.visible = v; rt.group.visible = v;
      this.applyLights(rt);
    }
    for (const c of this.conns.values()) if (c.door) {
      if (c.enabled) c.door.object.visible = seen.has(c.def.a) || seen.has(c.def.b);
      setAsleep(c.door.object, !c.door.object.visible);
    }
    // Räume, die niemand sieht, führen ihre Lage nicht in jedem Bild nach. Reihum kommt jeder einmal dran, damit nichts lange veraltet.
    let i = 0;
    this.wach = (this.wach + 1) % this.rooms.size;
    for (const rt of this.rooms.values()) setAsleep(rt.group, !rt.visible && i++ !== this.wach);
  }
  private wach = 0;

  /** Öffnung einer Verbindung als Quader in der Welt. Die Höhe ist großzügig, damit Treppen und Podeste sicher drin sind. `genau`: wirkliche Höhe, wo es keine Treppen gibt. */
  private openingBox(c: ConnRuntime, genau = false): THREE.Box3 | null {
    const a = this.rooms.get(c.def.a)?.def, b = this.rooms.get(c.def.b)?.def, e = a && b ? sharedEdge(a, b) : null;
    if (!a || !b || !e) return null;
    const at = c.def.at ?? (e.from + e.to) / 2, dims = connectionDims(c.def), half = dims.width / 2 + 0.05;
    const top = genau && !a.stairs && !b.stairs ? Math.max(a.y ?? 0, b.y ?? 0) + dims.sill + dims.height : Math.max(...[a, b].map((r) => (r.y ?? 0) + (r.h ?? DEFAULT_ROOM_H) + Math.max(0, r.stairs?.rise ?? 0)));
    const low = genau && !a.stairs && !b.stairs ? Math.min(a.y ?? 0, b.y ?? 0) + dims.sill : Math.min(...[a, b].map((r) => (r.y ?? 0) + Math.min(0, r.stairs?.rise ?? 0)));
    const box = this.opening.makeEmpty();
    if (e.axis === 'z') { box.min.set(e.plane - WALL_T, low, at - half); box.max.set(e.plane + WALL_T, top, at + half); }
    else { box.min.set(at - half, low, e.plane - WALL_T); box.max.set(at + half, top, e.plane + WALL_T); }
    return box;
  }
  private readonly opening = new THREE.Box3();

  private windowBoxes(rt: RoomRuntime): THREE.Box3[] {
    return (rt.fensterBoxen ??= (rt.def.windows ?? []).map(({ side, at, width }) => {
      const d = rt.def, y = d.y ?? 0, h = width / 2 + 0.05, quer = side === 'n' || side === 's', box = new THREE.Box3();
      const wand = side === 'n' ? d.z : side === 's' ? d.z + d.d : side === 'w' ? d.x : d.x + d.w, mitte = (quer ? d.x : d.z) + at;
      box.min.set(quer ? mitte - h : wand - 2 * WALL_T, y, quer ? wand - 2 * WALL_T : mitte - h);
      box.max.set(quer ? mitte + h : wand + 2 * WALL_T, y + (d.h ?? DEFAULT_ROOM_H), quer ? wand + 2 * WALL_T : mitte + h);
      return box;
    }));
  }

  /** Steht eine Requisite des Raums außerhalb seiner Wände (Figuren wandern)? Dann darf er nicht ausgeblendet werden. */
  private hasStrays(rt: RoomRuntime): boolean {
    const d = rt.def;
    for (const p of rt.props.values()) if (p.group.visible && !pointInRect(p.group.position.x, p.group.position.z, d, 0.3)) return true;
    return false;
  }

  /** Alles, was im jetzigen Kamerabild gezeichnet würde, dazu Leuchtendes in diesen Räumen, das gerade noch aus ist. */
  inView(): THREE.Object3D[] {
    const show = this.cullRooms(), out = new Set<THREE.Object3D>(), frustum = new THREE.Frustum();
    this.scene.updateMatrixWorld();
    this.camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    this.scene.traverseVisible((o) => { const mesh = o as THREE.Mesh; if (!mesh.isMesh || !o.frustumCulled || mesh.geometry && frustum.intersectsObject(mesh)) out.add(o); });
    for (const rt of this.rooms.values()) if (rt.group.visible) rt.group.traverse((o) => { if (((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.isShaderMaterial) out.add(o); });
    show();
    return [...out];
  }

  /**
   * Blendet für ein einziges Bild alle Räume aus, die durch keine Türöffnung im Blickfeld liegen. `visible` der Räume (Licht,
   * Veränderungen hinter dem Rücken) bleibt unberührt. Der Aufrufer zeichnet und ruft danach die Rückgabe auf.
   * Steht eine Filmkamera vor dem Haus, zählt der Raum im Freien, aus dem sie schaut: Von dort sieht man nur durch Tür und Fenster hinein.
   */
  cullRooms(): () => void {
    const cur = this.current, cam = this.camera.getWorldPosition(this.camPos);
    if (!cur) return () => {};
    const draussen = !pointInRect(cam.x, cam.z, cur.def, 0);
    if (draussen && !(cur.def.open && this.roomAt(cam.x, cam.z) === null)) return () => {};
    this.camera.updateMatrixWorld();
    this.projView.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    /** Räume im Bild und die Ausschnitte des Bildschirms, durch die man sie sieht. */
    const shown = new Map<string, ScreenRect[]>([[cur.id, [FULL_SCREEN]]]), frei: ScreenRect[] = [];
    const add = (id: string, r: ScreenRect): void => { const l = shown.get(id); if (l) l.push(r); else shown.set(id, [r]); };
    const visit = (id: string, clip: ScreenRect, path: string[]): void => {
      if (path.length > this.viewDepth) return;
      for (const c of this.conns.values()) {
        if (!c.enabled || (c.def.a !== id && c.def.b !== id)) continue;
        if (c.def.type === 'door' && !c.door?.isOpen && !c.def.door?.porthole && !c.def.door?.glass) continue;
        const next = c.def.a === id ? c.def.b : c.def.a;
        if (path.includes(next) || !this.rooms.get(next)?.visible) continue;
        const box = this.openingBox(c, draussen), rect = box && throughOpening(box, this.projView, clip);
        if (box && !rect) continue;
        add(next, rect ?? clip);
        visit(next, rect ?? clip, [...path, next]);
      }
      // Fenster ins Freie, hinter denen kein Raum liegt
      const rt = this.rooms.get(id)!;
      if (!rt.def.open) for (const box of this.windowBoxes(rt)) { const rect = throughOpening(box, this.projView, clip); if (rect) frei.push(rect); }
    };
    if (draussen) for (const rt of this.rooms.values()) if (rt.def.open) add(rt.id, FULL_SCREEN);
    visit(cur.id, FULL_SCREEN, [cur.id]);
    // Und von draußen durch dieselben Fenster hinein
    if (cur.def.open) for (const rt of this.rooms.values()) if (rt.visible && !rt.def.open) for (const box of this.windowBoxes(rt)) {
      const rect = throughOpening(box, this.projView, FULL_SCREEN);
      if (rect) { add(rt.id, rect); visit(rt.id, rect, [cur.id, rt.id]); }
    }
    for (const [id, clips] of shown) if (this.rooms.get(id)!.def.open) frei.push(...clips);
    this.frei = frei;
    const hidden = this.kurzWeg;
    for (const rt of this.rooms.values()) if (rt.group.visible && !shown.has(rt.id) && !this.hasStrays(rt)) { rt.group.visible = false; hidden.push(rt.group); }
    // Türen zwischen zwei ausgeblendeten Räumen
    for (const c of this.conns.values()) if (c.door?.object.visible && [c.def.a, c.def.b].every((id) => !this.rooms.get(id)?.group.visible)) { c.door.object.visible = false; hidden.push(c.door.object); }
    // Von der Straße aus sind kleine Dinge hinter den Scheiben nur ein paar Bildpunkte groß
    if (draussen) for (const rt of this.rooms.values()) if (rt.group.visible && !rt.def.open) for (const p of rt.props.values()) {
      if (p.group.visible && this.radius(p.group) < 0.014 * p.group.position.distanceTo(cam)) { p.group.visible = false; hidden.push(p.group); }
    }
    this.ausschnitte = shown;
    return () => { this.ausschnitte = null; this.showCulled(); for (const g of hidden) g.visible = true; hidden.length = 0; };
  }

  /** Alles vor dem Haus (surroundings.ts). Wird nur gezeichnet, wo eine Öffnung ins Freie im Bild ist. */
  kulisse: THREE.Object3D | null = null;
  /** Ausschnitte, in denen das Freie zu sehen ist. */
  private frei: ScreenRect[] = [];
  private ausschnitte: Map<string, ScreenRect[]> | null = null;
  private readonly culled: THREE.Object3D[] = [];
  private showCulled(): void { for (const o of this.culled) o.layers.mask = 1; this.culled.length = 0; }

  /**
   * Zweite Stufe von `cullRooms`: In Nachbarräumen fällt weg, was neben der Türöffnung hinter der Wand liegt. Läuft in
   * `scene.onBeforeRender`, weil three erst dort alle Matrizen für das Bild gerechnet hat, und endet vor den Schatten, damit
   * diese vollständig bleiben.
   */
  private hookScene(): void {
    if (this.hooked) return;
    this.hooked = true;
    this.scene.onBeforeRender = (renderer, _scene, camera) => {
      // Räume, die niemand sieht, reihum: Von dort kann etwas woandershin gehängt worden sein
      let i = 0;
      for (const rt of this.rooms.values()) if (i++ === this.wach || rt.group.visible) rt.sammler?.pruefen(this.kurzWeg);
      const cuts = this.ausschnitte;
      if (!cuts || camera !== this.camera) return;
      const map = (renderer as THREE.WebGLRenderer).shadowMap as THREE.WebGLShadowMap & { render(...a: unknown[]): void; __welt?: boolean };
      if (!map.__welt) {
        map.__welt = true;
        const render = map.render;
        map.render = (...a) => { this.showCulled(); render.apply(map, a); };
      }
      for (const rt of this.rooms.values()) if (rt.group.visible && rt.sammler) for (const k of rt.sammler.koerper) { k.layers.mask = 0; this.culled.push(k); }
      this.projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      for (const [id, clips] of cuts) {
        const rt = this.rooms.get(id)!;
        // Was gerade außerhalb seines Raums steht (wandernde Figuren), bleibt
        cullOutside(rt.group, this.projView, clips, this.culled, (c) => !pointInRect(c.x, c.z, rt.def, WALL_T));
      }
      if (this.kulisse) cullOutside(this.kulisse, this.projView, this.frei, this.culled);
    };
  }
  private hooked = false;
  /** Nur für das laufende Bild unsichtbar. */
  private readonly kurzWeg: THREE.Object3D[] = [];
  private readonly radien = new WeakMap<THREE.Object3D, number>();
  /** Halbe Raumdiagonale einer Requisite, einmal vermessen. */
  private radius(o: THREE.Object3D): number {
    let r = this.radien.get(o);
    if (r === undefined) { const b = new THREE.Box3().setFromObject(o); this.radien.set(o, (r = b.isEmpty() ? Infinity : b.getSize(new THREE.Vector3()).length() / 2)); }
    return r;
  }
  private readonly camPos = new THREE.Vector3();

  private updateTriggers(): void {
    const p = this.player.position;
    for (const rt of this.rooms.values()) for (const t of rt.def.triggers ?? []) {
      const rect = { x: rt.def.x + (t.x ?? 0), z: rt.def.z + (t.z ?? 0), w: t.w ?? rt.def.w, d: t.d ?? rt.def.d };
      const inside = pointInRect(p.x, p.z, rect);
      const was = this.insideTriggers.has(t.id);
      if (inside && !was) {
        this.insideTriggers.add(t.id);
        if (t.once && this.firedTriggers.has(t.id)) continue;
        this.firedTriggers.add(t.id);
        this.events.emit('trigger:enter', { trigger: t.id, room: rt.id });
      } else if (!inside && was) {
        this.insideTriggers.delete(t.id);
        if (!t.once) this.events.emit('trigger:exit', { trigger: t.id, room: rt.id });
      }
    }
  }

  /** Spieler in einen Raum setzen (Koordinaten relativ zur Raumecke). */
  teleportTo(roomId: string, x: number, z: number, yawDeg?: number): void {
    const rt = this.rooms.get(roomId);
    if (!rt) return;
    this.player.teleport(rt.def.x + x, rt.def.z + z, yawDeg === undefined ? undefined : THREE.MathUtils.degToRad(yawDeg));
    this.updateRoomTracking();
    this.updateVisibility();
  }

  // ---------------------------------------------------------------- Speichern

  getState(): WorldState {
    const s: WorldState = { rooms: {}, doors: {}, connections: {}, stations: {}, player: { x: this.player.position.x, z: this.player.position.z, yaw: this.player.yaw } };
    for (const rt of this.rooms.values()) s.rooms[rt.id] = { variant: rt.variant, lightsOn: rt.lightsOn };
    for (const c of this.conns.values()) { s.connections[c.def.id] = c.enabled; if (c.door) s.doors[c.def.id] = c.door.getState(); }
    for (const [id, st] of this.stationStates) s.stations[id] = st;
    for (const st of this.stationIndex.values()) s.stations[st.id] = st.getState();
    return s;
  }

  setState(s: WorldState): void {
    for (const [id, on] of Object.entries(s.connections)) { const c = this.conns.get(id); if (c) { c.enabled = on; this.setDoorPresent(c, on); } }
    for (const [id, st] of Object.entries(s.stations)) this.stationStates.set(id, st);
    for (const rt of this.rooms.values()) {
      const r = s.rooms[rt.id];
      if (r) { rt.variant = r.variant; rt.lightsOn = r.lightsOn; }
      this.teardownRoom(rt); this.buildRoom(rt);
    }
    for (const [id, d] of Object.entries(s.doors)) this.conns.get(id)?.door?.setState(d);
    this.player.teleport(s.player.x, s.player.z, s.player.yaw);
    this.current = null;
    this.updateRoomTracking();
    this.updateVisibility();
  }

  dispose(): void {
    for (const rt of this.rooms.values()) this.teardownRoom(rt);
    for (const c of this.conns.values()) if (c.door) { this.removeInteractable(c.door.id); disposeTree(c.door.object); }
    this.hand.removeFromParent();
    this.root.removeFromParent();
    this.input?.dispose?.();
  }
}

export function createWorld(opts: WorldOptions): World { return new World(opts); }
