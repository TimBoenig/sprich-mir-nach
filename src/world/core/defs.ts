/**
 * Beschreibende Daten der Welt. Ein Level ist reines Datenobjekt (WorldDef), der Baukasten macht
 * daraus Geometrie, Kollision und benutzbare Objekte. Dadurch lassen sich Räume später austauschen.
 *
 * Koordinaten: 1 Einheit = 1 Meter. X zeigt nach Osten, Z nach Süden, Y nach oben.
 * Seiten eines Raums: n (kleines Z), s (großes Z), w (kleines X), e (großes X).
 * Räume sind Rechtecke. Benachbarte Räume lassen genau WALL_GAP Abstand (dort steht die Wand).
 */

export const WALL_T = 0.1;          // jede Raumseite baut ihre eigene Wandhälfte
export const WALL_GAP = WALL_T * 2; // Abstand zwischen zwei benachbarten Räumen
export const DEFAULT_ROOM_H = 2.8;

export type Side = 'n' | 'e' | 's' | 'w';

/** Name einer Stil-Vorlage ('wall', 'floor', ...) oder Farbe aus der Palette samt Muster. */
export type MaterialRef = string | MatSpec;

/** Eigene Fläche. Entspricht MaterialSpec des Stils (src/world/style). Farben nur als Palettennamen. */
export interface MatSpec {
  color: string;
  pattern?: string;
  patternColor?: string;
  patternScale?: number;
  patternStrength?: number;
  patternInObjectSpace?: boolean;
  grime?: number;
  roughness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  doubleSided?: boolean;
  /** Rußschatten in Menschenform zulassen (wie bei der Vorlage `wall`). */
  ghosts?: boolean;
  noJitter?: boolean;
}

export interface WindowDef {
  side: Side;
  /** Mitte des Fensters, gemessen entlang der Wand ab der Raumecke mit kleinem X bzw. Z. */
  at: number;
  width: number;
  height?: number;
  sill?: number;
}

export interface LampDef {
  id?: string;
  x: number; z: number; y?: number;
  color?: string;
  range?: number;
  intensity?: number;
  /** 'ceiling' strahlt als Kegel nach unten (Standard), 'point' in alle Richtungen (Wandlampe, Feuer). */
  kind?: 'ceiling' | 'point';
  /** Bleibt an, auch wenn das Raumlicht aus ist, und stirbt nicht mit dem Verfall (Ofenglut, Notlicht). */
  always?: boolean;
  flicker?: number;
  /** Halber Öffnungswinkel im Bogenmaß, nur 'ceiling'. Standard 1,25. */
  angle?: number;
  /** Sichtbarer Lampenkörper. 'none' für reines Licht. */
  fixture?: 'ceiling' | 'oval' | 'none';
}

export interface PropDef {
  id?: string;
  type: string;
  /** Position relativ zur Raumecke mit kleinem X und Z. */
  x: number; z: number; y?: number;
  /** Drehung um Y in Grad. 0 heißt: Vorderseite zeigt nach Süden (+Z). */
  rot?: number;
  params?: Record<string, unknown>;
}

export interface TriggerDef {
  id: string;
  /** Rechteck relativ zur Raumecke. Ohne Angabe: der ganze Raum. */
  x?: number; z?: number; w?: number; d?: number;
  once?: boolean;
}

/** Alles, was eine Raum-Variante überschreiben darf. */
export interface RoomPatch {
  h?: number;
  w?: number; d?: number;
  floor?: MaterialRef; wall?: MaterialRef; ceiling?: MaterialRef;
  /** Holzverkleidung unten an der Wand: Höhe in Metern (Standard 0.9) oder false für kahle Wände (Beton, Akustik, Studio). */
  wainscot?: number | false;
  /** Anderer Belag für den Sockel, z. B. Fliesen oder Ölfarbe. Standard ist die Holzverkleidung. */
  wainscotMaterial?: MaterialRef;
  walls?: Partial<Record<Side, { material?: MaterialRef; hidden?: boolean }>>;
  surface?: string;
  windows?: WindowDef[];
  lamps?: LampDef[];
  /** Ersetzt die ganze Requisitenliste. */
  props?: PropDef[];
  /** Feiner: einzelne Requisiten entfernen, hinzufügen oder verändern (nach id). */
  removeProps?: string[];
  addProps?: PropDef[];
  changeProps?: Record<string, Partial<PropDef>>;
  lightsOn?: boolean;
}

export interface RoomDef extends RoomPatch {
  id: string;
  /** Anzeigename, z. B. für Türschilder. */
  name?: string;
  x: number; z: number;
  w: number; d: number;
  /** Höhe des Bodens über Null (Untergeschoss: negativ). Bei Treppen: die untere Ebene. */
  y?: number;
  /** Macht den Raum zum Treppenhaus. Die Raumhöhe h zählt ab der unteren Ebene. */
  stairs?: StairsDef;
  /** Podeste (Bühne): erhöhte Flächen in Raumkoordinaten, ringsum mit einer kurzen Rampe begehbar. */
  platforms?: { x: number; z: number; w: number; d: number; h: number }[];
  /** Geräuschname des Bodens für Schritte: 'teppich', 'linoleum', 'fliese', 'holz', 'beton'. */
  surface?: string;
  /** Kein Dach (Außenbereich). */
  open?: boolean;
  /** Rundes Loch in der Decke (Raumkoordinaten), dahinter baut eine Requisite den Schacht. */
  deckenloch?: { x: number; z: number; r: number };
  triggers?: TriggerDef[];
  variants?: Record<string, RoomPatch>;
  tags?: string[];
}

export interface StairsDef {
  /** Seite, an der die Treppe oben ankommt. */
  high: Side;
  /** Höhenunterschied in Metern. */
  rise: number;
  steps: number;
  /** Ebene Podeste oben und unten (Meter). */
  topLanding: number; bottomLanding: number;
}

/** Bodenhöhe eines Raums an einer Stelle (Weltkoordinaten). */
export function floorHeightIn(r: RoomDef, x: number, z: number): number {
  let base = r.y ?? 0;
  for (const p of r.platforms ?? []) {
    const lx = x - r.x, lz = z - r.z;
    // Abstand zum Podest, 25 cm Rampe außen herum
    const out = Math.max(p.x - lx, lx - p.x - p.w, p.z - lz, lz - p.z - p.d);
    base = Math.max(base, (r.y ?? 0) + p.h * Math.max(0, Math.min(1, 1 - out / 0.25)));
  }
  const s = r.stairs;
  if (!s) return base;
  const alongZ = s.high === 'n' || s.high === 's';
  const len = alongZ ? r.d : r.w;
  let u = alongZ ? z - r.z : x - r.x;
  if (s.high === 'n' || s.high === 'w') u = len - u;
  const run = len - s.topLanding - s.bottomLanding;
  return base + s.rise * Math.max(0, Math.min(1, (u - s.bottomLanding) / run));
}

export interface DoorOptions {
  /** Glastür: durchsichtig, man sieht in den Nachbarraum. */
  glass?: boolean;
  locked?: boolean;
  open?: boolean;
  /** Schließt nach so vielen Sekunden von selbst. */
  autoClose?: number;
  /** Gegenstand mit diesem Merkmal schließt auf. */
  key?: string;
  color?: string;
  /** Rundes Bullauge in der Tür. */
  porthole?: boolean;
  label?: string;
  /** Schwere Tür (Schallschutz): öffnet langsamer. */
  heavy?: boolean;
  /** Angel am Ende mit kleinem ('min') oder großem ('max') Koordinatenwert. */
  hinge?: 'min' | 'max';
}

export interface ConnectionDef {
  id: string;
  a: string; b: string;
  type: 'door' | 'arch' | 'window';
  /** Mitte der Öffnung als Weltkoordinate entlang der gemeinsamen Wand. Ohne Angabe: Mitte der Überlappung. */
  at?: number;
  width?: number;
  height?: number;
  sill?: number;
  /** Nur bei window. false: offener Durchbruch ohne Scheibe, trotzdem kein Durchgang. */
  glass?: boolean;
  door?: DoorOptions;
  /** false: Öffnung ist zugemauert (lässt sich später einschalten). */
  enabled?: boolean;
}

export interface WorldDef {
  id: string;
  rooms: RoomDef[];
  connections: ConnectionDef[];
  spawn: SpawnDef;
  /** Benannte Startpunkte für Checkpoints und Sprünge. */
  spawns?: Record<string, SpawnDef>;
}

/** Startpunkt: Koordinaten relativ zur Raumecke, yaw in Grad (0 = Blick nach Norden, 90 = nach Westen). */
export interface SpawnDef { room: string; x: number; z: number; yaw?: number }

/** Variante auf eine Raumbeschreibung anwenden. */
export function applyPatch(base: RoomDef, patch: RoomPatch | undefined): RoomDef {
  if (!patch) return base;
  const { removeProps, addProps, changeProps, ...rest } = patch;
  const out: RoomDef = { ...base, ...rest };
  if (patch.walls) out.walls = { ...base.walls, ...patch.walls };
  let props = (patch.props ?? base.props ?? []).map((p) => ({ ...p }));
  if (removeProps) props = props.filter((p) => !p.id || !removeProps.includes(p.id));
  if (changeProps) props = props.map((p) => (p.id && changeProps[p.id] ? { ...p, ...changeProps[p.id], params: { ...p.params, ...changeProps[p.id].params } } : p));
  if (addProps) props = props.concat(addProps);
  out.props = props;
  return out;
}

export interface SharedEdge {
  /** Seite von Raum a, an der b liegt. */
  sideA: Side; sideB: Side;
  /** Überlappung entlang der Wand in Weltkoordinaten. */
  from: number; to: number;
  /** Achse, entlang der die Wand läuft. */
  axis: 'x' | 'z';
  /** Weltkoordinate der Wandmitte quer zur Wand. */
  plane: number;
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;

export function sharedEdge(a: RoomDef, b: RoomDef): SharedEdge | null {
  const ov = (a0: number, a1: number, b0: number, b1: number) => [Math.max(a0, b0), Math.min(a1, b1)] as const;
  if (near(a.x + a.w + WALL_GAP, b.x) || near(b.x + b.w + WALL_GAP, a.x)) {
    const aWest = near(b.x + b.w + WALL_GAP, a.x);
    const [from, to] = ov(a.z, a.z + a.d, b.z, b.z + b.d);
    if (to - from <= 0) return null;
    return { sideA: aWest ? 'w' : 'e', sideB: aWest ? 'e' : 'w', from, to, axis: 'z', plane: aWest ? a.x - WALL_T : a.x + a.w + WALL_T };
  }
  if (near(a.z + a.d + WALL_GAP, b.z) || near(b.z + b.d + WALL_GAP, a.z)) {
    const aNorth = near(b.z + b.d + WALL_GAP, a.z);
    const [from, to] = ov(a.x, a.x + a.w, b.x, b.x + b.w);
    if (to - from <= 0) return null;
    return { sideA: aNorth ? 'n' : 's', sideB: aNorth ? 's' : 'n', from, to, axis: 'x', plane: aNorth ? a.z - WALL_T : a.z + a.d + WALL_T };
  }
  return null;
}

export const CONNECTION_DEFAULTS = {
  door: { width: 1.0, height: 2.1, sill: 0 },
  arch: { width: 1.6, height: 2.3, sill: 0 },
  window: { width: 1.6, height: 1.2, sill: 0.95 },
} as const;

export function connectionDims(c: ConnectionDef) {
  const d = CONNECTION_DEFAULTS[c.type];
  return { width: c.width ?? d.width, height: c.height ?? d.height, sill: c.sill ?? d.sill };
}

/** Prüft ein Level auf Baufehler. Leere Liste heißt: alles in Ordnung. */
export function validateWorldDef(def: WorldDef): string[] {
  const errs: string[] = [];
  const byId = new Map<string, RoomDef>();
  for (const r of def.rooms) {
    if (byId.has(r.id)) errs.push(`Raum ${r.id} doppelt`);
    byId.set(r.id, r);
    if (r.w <= 0 || r.d <= 0) errs.push(`Raum ${r.id} hat keine Fläche`);
  }
  for (let i = 0; i < def.rooms.length; i++) for (let j = i + 1; j < def.rooms.length; j++) {
    const a = def.rooms[i], b = def.rooms[j];
    // Mit halber Lücke aufblasen: Räume dürfen sich auch nicht in die Wand des Nachbarn schieben.
    const g = WALL_T - 1e-3;
    if (a.x - g < b.x + b.w + g && b.x - g < a.x + a.w + g && a.z - g < b.z + b.d + g && b.z - g < a.z + a.d + g) errs.push(`Räume ${a.id} und ${b.id} überlappen oder stehen zu dicht`);
  }
  const ids = new Set<string>();
  for (const c of def.connections) {
    if (ids.has(c.id)) errs.push(`Verbindung ${c.id} doppelt`);
    ids.add(c.id);
    const a = byId.get(c.a), b = byId.get(c.b);
    if (!a || !b) { errs.push(`Verbindung ${c.id}: Raum fehlt`); continue; }
    const e = sharedEdge(a, b);
    if (!e) { errs.push(`Verbindung ${c.id}: ${c.a} und ${c.b} haben keine gemeinsame Wand`); continue; }
    const { width } = connectionDims(c);
    const at = c.at ?? (e.from + e.to) / 2;
    if (at - width / 2 < e.from + 0.05 - 1e-6 || at + width / 2 > e.to - 0.05 + 1e-6) errs.push(`Verbindung ${c.id}: Öffnung ragt über die gemeinsame Wand hinaus`);
  }
  const spawnRoom = byId.get(def.spawn.room);
  if (!spawnRoom) errs.push('Startpunkt: Raum fehlt');
  for (const r of def.rooms) {
    const seen = new Set<string>();
    for (const p of r.props ?? []) {
      if (p.id) { if (seen.has(p.id)) errs.push(`Requisite ${p.id} doppelt in ${r.id}`); seen.add(p.id); }
      // Ohne sichtbare Nordwand darf dahinter noch etwas stehen (die Reihe im Spiegel)
      if (p.z < 0 && r.walls?.n?.hidden) continue;
      if (p.x < 0 || p.z < 0 || p.x > r.w || p.z > r.d) errs.push(`Requisite ${p.id ?? p.type} liegt außerhalb von ${r.id}`);
    }
    for (const v of Object.keys(r.variants ?? {})) {
      const patched = applyPatch(r, r.variants![v]);
      if (patched.w !== r.w || patched.d !== r.d) {
        for (const o of def.rooms) if (o !== r) {
          const g = WALL_T - 1e-3;
          if (patched.x - g < o.x + o.w + g && o.x - g < patched.x + patched.w + g && patched.z - g < o.z + o.d + g && o.z - g < patched.z + patched.d + g) errs.push(`Variante ${v} von ${r.id} stößt an ${o.id}`);
        }
      }
    }
  }
  return errs;
}
