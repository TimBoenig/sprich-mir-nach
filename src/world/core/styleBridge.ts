import * as THREE from 'three';
import type { MatSpec } from './defs';

/**
 * Der Teil des Stils (src/world/style), den die Welt braucht. Der echte Stil erfüllt diese Schnittstelle direkt.
 * Ohne ihn (Tests, Sandkasten ohne Stil) läuft createFallbackStyle.
 */
export interface LampHandle {
  setOn?(on: boolean, fade?: number): void;
  setIntensity?(value: number): void;
  remove?(): void;
  readonly level?: number;
  light?: THREE.Object3D;
}

export interface WorldStyle {
  materials: {
    get(name: never): THREE.Material;
    make(spec: never): THREE.Material;
    /** Röhrenbild für Monitore (auch für das Webcam-Bild). */
    makeScreen?(map: THREE.Texture | null, options?: { tint?: never; brightness?: number; mirror?: boolean }): THREE.Material;
  };
  lights: {
    addLamp(opts: never): unknown;
    sunScale?: number;
    fogScale?: number;
  };
}

export interface LampSpec { position: THREE.Vector3; kind?: 'ceiling' | 'point'; castShadow?: boolean; color?: string; range?: number; intensity?: number; immune?: boolean; flicker?: number; angle?: number }

/** Lampen-Rückgabe des Stils absichern. */
export function asLampHandle(raw: unknown): LampHandle {
  if (raw && typeof raw === 'object') {
    if (raw instanceof THREE.Light) {
      const light = raw; const base = light.intensity;
      return { light, setOn: (on) => { light.intensity = on ? base : 0; }, setIntensity: (v) => { light.intensity = v; }, remove: () => light.removeFromParent() };
    }
    return raw as LampHandle;
  }
  return {};
}

/** Verwaltet die Flächen der Welt: Vorlagen und eigene Flächen werden je Beschreibung nur einmal gebaut. */
export class MaterialCache {
  private made = new Map<string, THREE.Material>();
  private warned = new Set<string>();
  constructor(private style: WorldStyle) {}

  get(ref: string | MatSpec): THREE.Material {
    if (typeof ref === 'string') {
      try { return this.style.materials.get(ref as never); } catch {
        if (!this.warned.has(ref)) { this.warned.add(ref); console.warn(`[world] Materialvorlage ${ref} fehlt, nehme 'prop'`); }
        return this.style.materials.get('prop' as never);
      }
    }
    ref = cleanSpec(ref);
    const key = JSON.stringify(ref, Object.keys(ref).sort());
    let m = this.made.get(key);
    if (!m) { m = this.style.materials.make(ref as never); this.made.set(key, m); }
    return m;
  }

  lamp(spec: LampSpec): LampHandle { return asLampHandle(this.style.lights.addLamp(spec as never)); }
}

/** Farbnamen des Stils (docs/art.md). Ältere Namen werden auf die nächste Farbe gelegt. */
const COLORS = new Set(['tinte', 'gras', 'laub', 'oliv', 'samt', 'altrosa', 'cream', 'orange', 'brown', 'petrol', 'mint', 'sky', 'sun', 'lilac', 'wood', 'coral', 'clay', 'cloth', 'white', 'black', 'paper', 'ink']);
const OLD_COLORS: Record<string, string> = { fog: 'clay' };
function cleanSpec(ref: MatSpec): MatSpec {
  const out = { ...ref } as Record<string, unknown>;
  for (const k of ['color', 'patternColor', 'emissive']) {
    const v = out[k];
    if (typeof v === 'string' && !COLORS.has(v)) out[k] = OLD_COLORS[v] ?? 'cream';
  }
  return out as unknown as MatSpec;
}

/** Palette aus docs/art.md im heilen Zustand. Nur für den Ersatz-Stil. */
const PALETTE: Record<string, number> = {
  cream: 0xead9b0, orange: 0xc96f2a, brown: 0x8a4a22, petrol: 0x2f6f74, mint: 0x8fbf9a, sky: 0x9cc7d8, sun: 0xe2b04a, coral: 0xe2543a, cloth: 0x2a2826,
  gras: 0x7c8f45, laub: 0x5c7a38, oliv: 0x83803f, samt: 0x85354a, altrosa: 0xa85f63, lilac: 0xcdb4f0, wood: 0xd9a066, clay: 0xf1d9c4, ink: 0x5a4636, paper: 0xfffbf2, fog: 0xdff1fa, white: 0xffffff, black: 0x2b2420,
};
const TEMPLATES: Record<string, MatSpec> = {
  wall: { color: 'cream' }, wallAccent: { color: 'petrol' }, wainscot: { color: 'wood' }, trim: { color: 'brown' }, lino: { color: 'cream' }, cloth: { color: 'cloth' }, floor: { color: 'wood' }, carpet: { color: 'orange' }, tiles: { color: 'white' },
  ceiling: { color: 'white' }, wood: { color: 'wood' }, woodQuer: { color: 'wood' }, metal: { color: 'sky' }, plastic: { color: 'cream' }, fabric: { color: 'lilac' },
  plant: { color: 'mint' }, glass: { color: 'sky', opacity: 0.32 }, prop: { color: 'sun' }, danger: { color: 'coral' },
  glow: { color: 'sun', emissive: 'sun' }, rohling: { color: 'clay' },
};

/** Einfacher Ersatz-Stil: matte Farben, Punktlichter. Sieht nicht aus wie das Spiel, reicht aber zum Bauen und Testen. */
export function createFallbackStyle(scene: THREE.Scene): WorldStyle {
  const make = (s: MatSpec): THREE.Material => {
    const hex = PALETTE[s.color] ?? 0xff00ff;
    if (s.emissive) return new THREE.MeshBasicMaterial({ color: PALETTE[s.emissive] ?? hex });
    const op = s.opacity ?? 1;
    return new THREE.MeshLambertMaterial({ color: hex, transparent: op < 1, opacity: op, side: s.doubleSided ? THREE.DoubleSide : THREE.FrontSide });
  };
  const presets = new Map<string, THREE.Material>();
  return {
    materials: {
      get: (name: string) => {
        let m = presets.get(name);
        if (!m) { const t = TEMPLATES[name]; if (!t) throw new Error(`Unbekannte Materialvorlage: ${name}`); presets.set(name, (m = make(t))); }
        return m;
      },
      make,
    },
    lights: {
      addLamp: ({ position, color, range, intensity }: LampSpec) => {
        const light = new THREE.PointLight(PALETTE[color ?? 'sun'] ?? 0xffffff, (intensity ?? 1) * 1.2, range ?? 7, 1.2);
        light.position.copy(position);
        scene.add(light);
        return asLampHandle(light);
      },
    },
  };
}
