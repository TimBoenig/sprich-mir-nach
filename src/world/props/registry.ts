import * as THREE from 'three';
import type { MaterialRef, PropDef } from '../core/defs';
import { rotatedFootprint, type Box } from '../core/collision';
import type { CarryItem, Interactable, WorldContext } from '../interact/types';
import type { Station } from '../stations/Station';
import { FASSUNGEN, bildDa, fassung, ladeBild } from '../build/bilder';
import { bake, label, type LabelOptions } from '../build/shapes';

/** Eine gebaute Requisite im Raum. */
export interface PropInstance {
  id: string;
  def: PropDef;
  roomId: string;
  group: THREE.Group;
  colliders: Box[];
  interactables: Interactable[];
  updaters: ((dt: number, time: number) => void)[];
  /** Benannte Punkte am Objekt, z. B. 'screen', 'face', 'top'. Für Horror, Ton und Oberfläche. */
  anchors: Record<string, THREE.Object3D>;
  /** Frei benutzbare Funktionen der Requisite, z. B. setText, ring, spin. */
  api: Record<string, (...args: never[]) => unknown>;
  station?: Station;
  item?: CarryItem;
}

/** Werkzeugkasten für eine Requisiten-Fabrik. Lokale Achsen: +Z ist vorne, Ursprung am Boden in der Mitte. */
export interface PropBuild {
  readonly inst: PropInstance;
  readonly id: string;
  readonly group: THREE.Group;
  readonly ctx: WorldContext;
  readonly roomId: string;
  /** Parameter lesen, mit Vorgabe. */
  p<T>(name: string, fallback: T): T;
  m(ref: MaterialRef): THREE.Material;
  /** Selbstleuchtende Fläche in einer Palettenfarbe. */
  glow(color: string, intensity?: number): THREE.Material;
  /** Beschriftete Tafel, die mit dem Stil altert. */
  sign(text: string, opts?: LabelOptions): THREE.Mesh;
  /** Bildschirm mit Röhrenbild-Material, falls der Stil eines hat. */
  screen(text: string, opts?: LabelOptions): THREE.Mesh;
  /** Kollisionsquader in lokalen Maßen (Breite X, Tiefe Z, Höhe), optional versetzt. */
  collide(w: number, d: number, h: number, o?: { cx?: number; cz?: number; y0?: number }): void;
  interact(i: Interactable): void;
  onUpdate(fn: (dt: number, time: number) => void): void;
  anchor(name: string, obj: THREE.Object3D): void;
  api(name: string, fn: (...args: never[]) => unknown): void;
}

export type PropFactory = (b: PropBuild) => void;

const factories = new Map<string, PropFactory>();

export function registerProp(type: string, factory: PropFactory): void { factories.set(type, factory); }
export function hasProp(type: string): boolean { return factories.has(type); }
export function propTypes(): string[] { return [...factories.keys()].sort(); }

let anon = 0;

export function buildProp(def: PropDef, roomId: string, originX: number, originZ: number, ctx: WorldContext, baseY = 0): PropInstance {
  const factory = factories.get(def.type);
  const group = new THREE.Group();
  const id = def.id ?? `${roomId}#${def.type}${anon++}`;
  group.name = `prop:${id}`;
  const wx = originX + def.x, wz = originZ + def.z, rot = THREE.MathUtils.degToRad(def.rot ?? 0);
  group.position.set(wx, baseY + (def.y ?? 0), wz);
  group.rotation.y = rot;
  const inst: PropInstance = { id, def, roomId, group, colliders: [], interactables: [], updaters: [], anchors: {}, api: {} };
  const params = def.params ?? {};
  const b: PropBuild = {
    inst, id, group, ctx, roomId,
    p: (name, fallback) => (params[name] === undefined ? fallback : (params[name] as never)),
    m: (ref) => ctx.mat(ref),
    glow: (color, intensity = 1.5) => ctx.mat({ color, emissive: color, emissiveIntensity: intensity, grime: 0 }),
    sign: (text, opts = {}) => label(text, opts),
    screen: (text, opts = {}) => {
      const mesh = label(text, { ...opts, glow: true });
      const map = (mesh.material as THREE.MeshBasicMaterial).map;
      if (map && ctx.style.materials.makeScreen) { const old = mesh.material as THREE.Material; mesh.material = ctx.style.materials.makeScreen(map, {}); mesh.userData.disposeExtra = () => old.dispose(); }
      return mesh;
    },
    collide: (w, d, h, o = {}) => {
      const cx = o.cx ?? 0, cz = o.cz ?? 0;
      const c = Math.cos(rot), s = Math.sin(rot);
      const y0 = baseY + (def.y ?? 0) + (o.y0 ?? 0);
      inst.colliders.push(rotatedFootprint(wx + cx * c + cz * s, wz - cx * s + cz * c, w, d, rot, y0, y0 + h, 'prop', id));
    },
    interact: (i) => { inst.interactables.push(i); },
    onUpdate: (fn) => { inst.updaters.push(fn); },
    anchor: (name, obj) => { inst.anchors[name] = obj; },
    api: (name, fn) => { inst.api[name] = fn; },
  };
  if (factory) { factory(b); bake(group); }
  else {
    // Unbekannter Typ: auffälliger Platzhalter statt Absturz.
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), ctx.mat('danger'));
    mesh.position.y = 0.2; mesh.userData.ownGeometry = true;
    group.add(mesh);
    console.warn(`[world] Unbekannte Requisite: ${def.type}`);
  }
  return inst;
}

/** Schaut der Spieler gerade ungefähr zu dieser Requisite? */
export function watched(b: PropBuild): boolean {
  if (b.ctx.eyesClosed) return false;
  const c = b.ctx.camera.matrixWorld.elements, p = b.group.matrixWorld.elements;
  const dx = p[12] - c[12], dz = p[14] - c[14], l = Math.hypot(dx, dz) || 1;
  const fl = Math.hypot(c[8], c[10]) || 1;
  return (-c[8] * dx - c[10] * dz) / (l * fl) > 0.5;
}
export const decayOf = (b: PropBuild): number => (b.ctx.style as { decay?: number }).decay ?? 0;

/** Ein Bild wechselt mit dem Verfall die Fassung (FASSUNGEN in build/bilder.ts), aber nie, während jemand hinsieht. */
export function wechselBild(b: PropBuild, mesh: THREE.Mesh, ref: string): void {
  if (!FASSUNGEN[ref.split(':')[0]]) return;
  let da = ref, weg = 0;
  b.onUpdate((dt) => {
    weg = watched(b) ? 0 : weg + dt;
    const soll = fassung(ref, decayOf(b));
    if (soll === da) return;
    if (!bildDa(soll)) { void ladeBild(soll); return; }
    if (weg < 0.4) return;
    da = soll;
    mesh.userData.setBild(soll);
  });
}
