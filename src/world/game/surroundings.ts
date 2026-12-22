import * as THREE from 'three';

/**
 * Die Umgebung von Studio Morgenrot: eine Vorstadtstraße von 1979.
 * Gartenzaun, Gehweg, Straße, Nachbarhäuser, Bäume, Laternen, Bushaltestelle, Himmel und Ferne.
 *
 * Alles ist Kulisse: Der Spieler kommt nicht über den Vorplatz hinaus, deshalb gibt es hier keine Kollision.
 * Fast alles steckt in einem einzigen Mesh mit Farben pro Eckpunkt (ein Zeichenaufruf).
 * Mit Nacht und Verfall wird es unheimlicher: Fenster gehen aus, Laternen sterben, Gestalten stehen
 * unter der Laterne und kommen näher, sobald man nicht hinsieht.
 */

export type OutsideMode = 'day' | 'night' | 'dawn';

export interface SurroundingsOptions {
  /** Material des Stils für nahe Flächen (Zaun, Gehweg, Wiese). Ohne Stil gibt es einfache Ersatzmaterialien. */
  make?: (spec: Record<string, unknown>) => THREE.Material;
}

export interface Surroundings {
  readonly group: THREE.Group;
  setVisible(on: boolean): void;
  setMode(mode: OutsideMode): void;
  /** Pro Bild. decay 0 bis 1. eyesClosed: Der Spieler hat die Augen zu (Gestalten dürfen umziehen). */
  update(dt: number, decay: number, camera: THREE.Camera, eyesClosed?: boolean): void;
  /** Wetter pro Bild (weather.ts), alles 0 bis 1. angle: Himmelsrichtung des Blitzes, far: 0 nah, 1 fern. */
  setWeather(w: { rain: number; cloud: number; wet: number; flash: number; angle: number; far: number }): void;
  /** Farbe des Himmelslichts: So hell leuchten Regentropfen. */
  readonly light: THREE.Color;
  /** Für Tests und die Bildraten-Prüfung. */
  stats(): { meshes: number; triangles: number; watchers: number; litWindows: number; lampsOn: number };
  dispose(): void;
}

// ---------------------------------------------------------------- Lageplan (Weltkoordinaten: X Osten, Z Süden)

/** Bereich, der dem Haus gehört. Dort darf nichts von der Umgebung stehen. */
export const HOUSE_KEEPOUT = { x0: -17, x1: 18.6, z0: -42, z1: 11.3 };
/** Straße: Gehweg, Fahrbahn, Gehweg. */
export const STREET = { paveNear: 11.75, road0: 13.75, road1: 20.75, paveFar: 22.75, x0: -95, x1: 105 };
const GATE = { x0: 3.15, x1: 4.85 };
const FENCE_Z = 11.5;

export interface HouseSpec {
  x: number; z: number; w: number; d: number;
  /** Wohin die Haustür zeigt, in Grad: 0 Süden, 180 Norden, 90 Osten, -90 Westen. */
  face: number;
  wallH: number; roofH: number;
  /** Giebel zur Straße (First quer zur Front) statt Traufe. */
  gable?: boolean;
  wall: string; roof: string; door?: string;
  garage?: -1 | 1;
  /** Ohne Fenster und Tür (zweite Reihe). */
  plain?: boolean;
  /** Fenster an der Seite, die zum Studio zeigt (-1 links, 1 rechts von der Haustür aus). */
  sideWindows?: -1 | 1;
}

const WALLS = { cream: '#D8CBA6', white: '#D9D3C4', clinker: '#8E5236', yellow: '#CDAA62', grey: '#B4AEA0' };
const ROOFS = { red: '#6E3524', dark: '#3A3432', brown: '#5A3A28' };

export const HOUSES: HouseSpec[] = [
  // gegenüber, Haustür nach Norden zur Straße
  { x: -46, z: 31.5, w: 9, d: 8, face: 180, wallH: 2.9, roofH: 1.8, wall: WALLS.yellow, roof: ROOFS.dark, door: '#2F6F74' },
  { x: -30, z: 31.5, w: 10, d: 8, face: 180, wallH: 5.4, roofH: 2.6, wall: WALLS.cream, roof: ROOFS.red, door: '#8A4A22', garage: 1 },
  { x: -14.5, z: 31.5, w: 13, d: 8, face: 180, wallH: 2.9, roofH: 1.7, wall: WALLS.white, roof: ROOFS.dark, door: '#C96F2A' },
  { x: 4, z: 31.8, w: 8.6, d: 8.5, face: 180, wallH: 5.2, roofH: 3.4, gable: true, wall: WALLS.clinker, roof: ROOFS.dark, door: '#D9D3C4' },
  { x: 19.5, z: 31.5, w: 12, d: 8, face: 180, wallH: 2.9, roofH: 1.7, wall: WALLS.yellow, roof: ROOFS.brown, door: '#2F6F74', garage: -1 },
  { x: 36, z: 31.5, w: 9.5, d: 8, face: 180, wallH: 5.4, roofH: 2.6, wall: WALLS.white, roof: ROOFS.red, door: '#8A4A22' },
  { x: 52, z: 31.5, w: 11, d: 8, face: 180, wallH: 2.9, roofH: 1.8, wall: WALLS.cream, roof: ROOFS.dark, door: '#C96F2A' },
  // zweite Reihe dahinter, nur Umrisse
  { x: -38, z: 53, w: 10, d: 8, face: 180, wallH: 5.2, roofH: 2.6, wall: WALLS.grey, roof: ROOFS.dark, plain: true },
  { x: -21, z: 55, w: 11, d: 8, face: 180, wallH: 3, roofH: 1.8, wall: WALLS.cream, roof: ROOFS.red, plain: true },
  { x: -4, z: 52, w: 9, d: 8, face: 180, wallH: 5.4, roofH: 3, gable: true, wall: WALLS.white, roof: ROOFS.brown, plain: true },
  { x: 13, z: 55, w: 11, d: 8, face: 180, wallH: 5.2, roofH: 2.6, wall: WALLS.grey, roof: ROOFS.dark, plain: true },
  { x: 30, z: 53, w: 10, d: 8, face: 180, wallH: 3, roofH: 1.8, wall: WALLS.yellow, roof: ROOFS.red, plain: true },
  { x: 47, z: 55, w: 10, d: 8, face: 180, wallH: 5.2, roofH: 2.6, wall: WALLS.cream, roof: ROOFS.dark, plain: true },
  // unsere Straßenseite: Nachbarn links und rechts vom Studio
  { x: -24.5, z: 2.5, w: 10, d: 8, face: 0, wallH: 5.4, roofH: 2.6, wall: WALLS.white, roof: ROOFS.red, door: '#2F6F74', sideWindows: -1 },
  { x: 27.5, z: 2, w: 10, d: 8.5, face: 0, wallH: 2.9, roofH: 1.8, wall: WALLS.clinker, roof: ROOFS.dark, door: '#D9D3C4', sideWindows: 1 },
  { x: -41, z: 2.5, w: 10, d: 8, face: 0, wallH: 2.9, roofH: 1.8, wall: WALLS.cream, roof: ROOFS.brown, door: '#8A4A22' },
  { x: 44, z: 2, w: 10, d: 8, face: 0, wallH: 5.4, roofH: 2.6, wall: WALLS.yellow, roof: ROOFS.red, door: '#2F6F74' },
];

export interface LampSpec { x: number; z: number; /** Ausleger zeigt nach Süden (1) oder Norden (-1). */ dir: 1 | -1; /** Geht bei diesem Verfall aus. */ dies: number; flicker?: boolean }
export const LAMPS: LampSpec[] = [
  { x: 6.5, z: 21.3, dir: -1, dies: 2, flicker: true }, // gegenüber der Tür, bleibt bis zum Schluss
  { x: -22, z: 21.3, dir: -1, dies: 0.78 },
  { x: 34, z: 21.3, dir: -1, dies: 0.88 },
  { x: -9.5, z: 13.2, dir: 1, dies: 0.7 },
  { x: 21, z: 13.2, dir: 1, dies: 0.95 },
];

export type TreeKind = 'laub' | 'tanne' | 'birke' | 'pappel';
export interface TreeSpec { x: number; z: number; kind: TreeKind; s: number }
/** So weit reicht die Krone vom Stamm weg (mal s), passend zu buildTree. */
export const CROWN: Record<TreeKind, number> = { laub: 2.8, tanne: 1.7, birke: 1.6, pappel: 1.6 };

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const inRect = (x: number, z: number, r: { x0: number; x1: number; z0: number; z1: number }, pad = 0): boolean => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad;
const houseRect = (h: HouseSpec) => (Math.abs(h.face) === 90 ? { x0: h.x - h.d / 2, x1: h.x + h.d / 2, z0: h.z - h.w / 2, z1: h.z + h.w / 2 } : { x0: h.x - h.w / 2 - (h.garage ? 3.6 : 0), x1: h.x + h.w / 2 + (h.garage ? 3.6 : 0), z0: h.z - h.d / 2, z1: h.z + h.d / 2 });

export const TREES: TreeSpec[] = (() => {
  const out: TreeSpec[] = [
    // Vorgärten gegenüber
    { x: -3.3, z: 26.4, kind: 'tanne', s: 1.5 }, { x: 10.9, z: 25.6, kind: 'tanne', s: 1.35 },
    { x: -22.9, z: 24.8, kind: 'laub', s: 1.1 }, { x: -7.5, z: 25.4, kind: 'birke', s: 1.1 }, { x: 16.4, z: 24.6, kind: 'laub', s: 0.9 },
    { x: 27.5, z: 25.3, kind: 'birke', s: 1.2 }, { x: 43.6, z: 25, kind: 'laub', s: 1.2 }, { x: -38.5, z: 25, kind: 'tanne', s: 1.2 },
    // neben dem Studio
    { x: 19.4, z: 2.0, kind: 'birke', s: 1.25 }, { x: 19.4, z: 8.2, kind: 'laub', s: 1.0 }, { x: 22.4, z: -6.5, kind: 'tanne', s: 1.5 },
    { x: -15.2, z: 9.2, kind: 'laub', s: 1.15 }, { x: -18, z: -6, kind: 'tanne', s: 1.6 }, { x: -17.2, z: 1.5, kind: 'birke', s: 1.1 },
    { x: 21.5, z: -15, kind: 'laub', s: 1.4 }, { x: -18.5, z: -18, kind: 'laub', s: 1.5 },
  ];
  // Pappelreihe hinter dem Haus: ragt über das Dach
  for (let x = -26; x <= 44; x += 7) out.push({ x: x + (x % 2 ? 0.8 : -0.6), z: -47 - ((x * 7) % 5), kind: 'pappel', s: 1 + ((x * 13) % 7) / 20 });
  // Streubäume in der Ferne
  const rnd = mulberry(1979);
  let guard = 0;
  while (out.length < 78 && guard++ < 2000) {
    const a = rnd() * Math.PI * 2, r = 36 + rnd() * 52;
    const x = 5 + Math.cos(a) * r, z = 8 + Math.sin(a) * r;
    if (inRect(x, z, HOUSE_KEEPOUT, 3)) continue;
    if (z > STREET.paveNear - 2 && z < STREET.paveFar + 2) continue;
    if (HOUSES.some((h) => inRect(x, z, houseRect(h), 2.5))) continue;
    const k = rnd();
    out.push({ x, z, kind: k < 0.5 ? 'laub' : k < 0.8 ? 'tanne' : k < 0.92 ? 'birke' : 'pappel', s: 0.9 + rnd() * 0.9 });
  }
  return out;
})();

/** Wo die Gestalten stehen. Stufe 1 ab Verfall 0.65, Stufe 2 ab 0.8, Stufe 3 ab 0.92 (nur nachts). */
export const WATCHER_STAGES: { x: number; z: number }[][] = [
  [],
  [{ x: 7.3, z: 21.9 }],
  [{ x: 4.0, z: 12.7 }, { x: 7.3, z: 21.9 }],
  [{ x: 4.0, z: 11.95 }, { x: 7.6, z: 12.2 }, { x: 0.4, z: 12.3 }, { x: 15.4, z: 3.1 }, { x: 7.3, z: 21.9 }, { x: -3.6, z: 7.7 }],
];
export function watcherStage(mode: OutsideMode, decay: number): number {
  if (mode !== 'night') return 0;
  return decay >= 0.92 ? 3 : decay >= 0.8 ? 2 : decay >= 0.65 ? 1 : 0;
}

// ---------------------------------------------------------------- Geometrie sammeln

const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6).toNonIndexed(),
  cyl10: new THREE.CylinderGeometry(0.5, 0.5, 1, 10).toNonIndexed(),
  taper: new THREE.CylinderGeometry(0.3, 0.5, 1, 6).toNonIndexed(),
  cone: new THREE.ConeGeometry(0.5, 1, 7).toNonIndexed(),
  pyramid: new THREE.ConeGeometry(0.7071, 1, 4, 1, false, Math.PI / 4).toNonIndexed(),
  blob: new THREE.IcosahedronGeometry(0.5, 1),
  blobLow: new THREE.IcosahedronGeometry(0.5, 0),
  quad: new THREE.PlaneGeometry(1, 1).toNonIndexed(),
  disc: new THREE.CircleGeometry(0.5, 14).toNonIndexed(),
  roof: fromTris([-0.5, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5, -0.5, 0, 0.5, 0, 1, -0.5, -0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0.5, 0, -0.5, 0, 1, 0.5, 0.5, 0, 0.5]),
  gables: fromTris([-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5, 0, 1, -0.5]),
};
function fromTris(p: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return g;
}

interface Place { x?: number; y?: number; z?: number; sx?: number; sy?: number; sz?: number; rx?: number; ry?: number; rz?: number; flip?: boolean }
export interface Range { start: number; count: number }

/** Sammelt Dreiecke mit Farbe pro Eckpunkt. Alles landet am Ende in einer Geometrie. */
class Mesher {
  readonly pos: number[] = [];
  readonly col: number[] = [];
  private frames: THREE.Matrix4[] = [new THREE.Matrix4()];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly c = new THREE.Color();

  /** Ein zweiter Sammler, der dieselben Bezugsrahmen benutzt (Fensterscheiben am Haus). */
  follow(other: Mesher): this { this.frames = other.frames; return this; }

  /** Alles innerhalb von fn steht relativ zu (x, z), um rotDeg gedreht. */
  at(x: number, z: number, rotDeg: number, fn: () => void, y = 0): void {
    const f = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(rotDeg)).setPosition(x, y, z);
    this.frames.push(new THREE.Matrix4().multiplyMatrices(this.frames[this.frames.length - 1], f));
    fn();
    this.frames.pop();
  }

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: Place = {}): Range {
    this.e.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ');
    this.q.setFromEuler(this.e);
    this.m.compose(this.v.set(p.x ?? 0, p.y ?? 0, p.z ?? 0), this.q, new THREE.Vector3(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1));
    this.m.premultiply(this.frames[this.frames.length - 1]);
    const a = geo.getAttribute('position');
    const idx = geo.getIndex();
    const n = idx ? idx.count : a.count;
    const start = this.pos.length / 3;
    this.c.set(color);
    const order = p.flip ? [0, 2, 1] : [0, 1, 2];
    for (let t = 0; t < n; t += 3) {
      for (const o of order) {
        const i = idx ? idx.getX(t + o) : t + o;
        this.v.fromBufferAttribute(a, i).applyMatrix4(this.m);
        this.pos.push(this.v.x, this.v.y, this.v.z);
        this.col.push(this.c.r, this.c.g, this.c.b);
      }
    }
    return { start, count: n };
  }

  /** Quader, Ursprung unten in der Mitte. */
  box(color: THREE.ColorRepresentation, x: number, y0: number, z: number, w: number, h: number, d: number, ry = 0): Range {
    return this.add(UNIT.box, color, { x, y: y0 + h / 2, z, sx: w, sy: h, sz: d, ry });
  }

  /** Senkrechte Fläche, die nach +Z zeigt (lokal). */
  panel(color: THREE.ColorRepresentation, x: number, y: number, z: number, w: number, h: number, ry = 0): Range {
    return this.add(UNIT.quad, color, { x, y, z, sx: w, sy: h, ry });
  }

  get triangles(): number { return this.pos.length / 9; }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals(); // ohne Index: harte Facetten
    g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------- Bauteile

interface Glow { range: Range; kind: 'window' | 'tv' | 'special' | 'lamp' | 'beacon' | 'tower'; /** Fenster: bleibt nachts an, bis der Verfall diesen Wert erreicht. */ until: number; lamp?: number; seed: number }

function buildHouse(m: Mesher, glass: Mesher, glows: Glow[], h: HouseSpec, rnd: () => number): void {
  const rot = h.face; // lokale Front zeigt nach +Z, face 0 = Süden
  m.at(h.x, h.z, rot, () => {
    const { w, d, wallH, roofH } = h;
    m.box(h.wall, 0, 0, 0, w, wallH, d);
    m.box('#6b6358', 0, 0, 0, w + 0.06, 0.35, d + 0.06); // Sockel
    const over = 0.5;
    if (h.gable) {
      m.add(UNIT.roof, h.roof, { y: wallH, sx: w + over * 2, sy: roofH, sz: d + over * 2 });
      m.add(UNIT.gables, h.wall, { y: wallH, sx: w, sy: roofH * (w / (w + over * 2)), sz: d + 0.02 });
    } else {
      m.add(UNIT.roof, h.roof, { y: wallH, sx: d + over * 2, sy: roofH, sz: w + over * 2, ry: Math.PI / 2 });
      m.add(UNIT.gables, h.wall, { y: wallH, sx: d, sy: roofH * (d / (d + over * 2)), sz: w + 0.02, ry: Math.PI / 2 });
    }
    m.box('#5a4a40', w * 0.22, wallH + roofH * 0.35, -d * 0.12, 0.6, roofH * 0.9, 0.6); // Schornstein
    if (h.garage) {
      const gx = h.garage * (w / 2 + 1.7);
      m.box(h.wall, gx, 0, -d / 2 + 3, 3.4, 2.4, 6);
      m.box('#3a3432', gx, 2.4, -d / 2 + 3, 3.6, 0.12, 6.2);
      m.panel('#B9B4A2', gx, 1.05, -d / 2 + 6.02, 2.6, 2.0);
    }
    if (h.plain) return;
    const f = d / 2;
    // Haustür mit Stufe und Vordach
    const doorX = h.gable ? -w * 0.22 : w * 0.12;
    m.box('#8f8a80', doorX, 0, f + 0.5, 1.6, 0.16, 1.0);
    m.panel(h.door ?? '#8A4A22', doorX, 1.2, f + 0.03, 1.0, 2.05);
    m.box('#4a4038', doorX, 2.35, f + 0.45, 1.9, 0.08, 0.9);
    const win = (x: number, y: number, ww: number, hh: number, kind: Glow['kind'], side = 0): void => {
      // side 0: Front, sonst Seitenwand
      const ry = side === 0 ? 0 : side * Math.PI / 2;
      const px = side === 0 ? x : side * (w / 2 + 0.03), pz = side === 0 ? f + 0.03 : x;
      const ox = side === 0 ? 0 : side * 0.02, oz = side === 0 ? 0.02 : 0;
      m.panel('#E6E0D0', px, y, pz, ww + 0.16, hh + 0.16, ry);
      const until = kind === 'window' ? 0.55 + rnd() * 0.4 : 2;
      const lit = kind !== 'window' || rnd() < 0.38;
      glows.push({ range: glass.panel('#000000', px + ox, y, pz + oz, ww, hh, ry), kind, until: lit ? until : 0, seed: rnd() });
      // Fensterkreuz
      m.panel('#E6E0D0', px + ox * 2, y, pz + oz * 2, 0.06, hh, ry);
    };
    const special = h.gable && h.wall === WALLS.clinker;
    const cols = Math.max(2, Math.round(w / 3.6));
    for (let i = 0; i < cols; i++) {
      const x = -w / 2 + (w / cols) * (i + 0.5);
      if (Math.abs(x - doorX) < 1.3) continue;
      win(x, 1.55, 1.5, 1.2, special && i === cols - 1 ? 'tv' : 'window');
    }
    if (wallH > 4.5) for (let i = 0; i < cols; i++) win(-w / 2 + (w / cols) * (i + 0.5), 4.05, 1.3, 1.15, 'window');
    if (h.gable) win(0, wallH + roofH * 0.33, 1.1, 1.0, special ? 'special' : 'window');
    if (h.sideWindows) {
      for (const z of [-d * 0.22, d * 0.22]) {
        win(z, 1.55, 1.3, 1.15, 'window', h.sideWindows);
        if (wallH > 4.5) win(z, 4.05, 1.2, 1.1, 'window', h.sideWindows);
      }
    }
  });
}

function buildTree(m: Mesher, t: TreeSpec, rnd: () => number): void {
  const s = t.s, far = Math.hypot(t.x - 5, t.z - 8) > 30;
  const blob = far ? UNIT.blobLow : UNIT.blob;
  const greens = ['#6A9A72', '#5C8C66', '#77A67C', '#527F5E'];
  const g = greens[Math.floor(rnd() * greens.length)];
  m.at(t.x, t.z, rnd() * 360, () => {
    if (t.kind === 'laub') {
      m.add(UNIT.taper, '#5E4028', { y: 1.5 * s, sx: 0.5 * s, sy: 3 * s, sz: 0.5 * s });
      m.add(blob, g, { y: 4.6 * s, sx: 4.6 * s, sy: 4.0 * s, sz: 4.4 * s });
      m.add(far ? UNIT.blobLow : blob, greens[1], { x: 1.3 * s, y: 3.7 * s, z: 0.5 * s, sx: 3 * s, sy: 2.6 * s, sz: 3 * s });
      if (!far) m.add(blob, greens[2], { x: -1.2 * s, y: 4.0 * s, z: -0.6 * s, sx: 2.9 * s, sy: 2.6 * s, sz: 2.8 * s });
    } else if (t.kind === 'tanne') {
      m.add(UNIT.cyl6, '#4E3622', { y: 0.6 * s, sx: 0.35 * s, sy: 1.2 * s, sz: 0.35 * s });
      const c = ['#3F6A56', '#38604E', '#325646'];
      m.add(UNIT.cone, c[0], { y: 2.2 * s, sx: 3.4 * s, sy: 3 * s, sz: 3.4 * s });
      m.add(UNIT.cone, c[1], { y: 3.9 * s, sx: 2.6 * s, sy: 2.8 * s, sz: 2.6 * s });
      m.add(UNIT.cone, c[2], { y: 5.5 * s, sx: 1.7 * s, sy: 2.6 * s, sz: 1.7 * s });
    } else if (t.kind === 'birke') {
      m.add(UNIT.cyl6, '#D8D4C6', { y: 2.4 * s, sx: 0.22 * s, sy: 4.8 * s, sz: 0.22 * s });
      m.add(UNIT.cyl6, '#3a3632', { y: 1.4 * s, sx: 0.235 * s, sy: 0.12 * s, sz: 0.235 * s });
      m.add(UNIT.cyl6, '#3a3632', { y: 2.7 * s, sx: 0.23 * s, sy: 0.1 * s, sz: 0.23 * s });
      m.add(blob, '#8DB07A', { y: 5.2 * s, sx: 2.4 * s, sy: 3.2 * s, sz: 2.3 * s });
      m.add(blob, '#7FA46E', { x: 0.7 * s, y: 4.0 * s, sx: 1.8 * s, sy: 2.2 * s, sz: 1.8 * s });
    } else {
      m.add(UNIT.cyl6, '#5E4028', { y: 1.2 * s, sx: 0.5 * s, sy: 2.4 * s, sz: 0.5 * s });
      m.add(blob, '#557F60', { y: 8.5 * s, sx: 3.2 * s, sy: 14.5 * s, sz: 3.2 * s });
    }
  });
}

function buildCar(m: Mesher, x: number, z: number, rot: number, body: string, van = false): void {
  m.at(x, z, rot, () => {
    const dark = '#1d1b1a';
    if (van) {
      m.box(body, 0, 0.42, 0, 1.78, 0.78, 4.3);
      m.box('#D8CBA6', 0, 1.2, 0, 1.76, 0.78, 4.28);
      m.box('#3b4a52', 0, 1.36, 2.12, 1.5, 0.5, 0.06);
      for (const s of [-1, 1]) m.box('#3b4a52', s * 0.885, 1.36, 0.5, 0.02, 0.46, 2.6);
    } else {
      m.box(body, 0, 0.38, 0, 1.62, 0.52, 4.1);
      m.box(body, 0, 0.9, -0.2, 1.5, 0.5, 2.1);
      m.box('#3b4a52', 0, 0.94, -0.2, 1.52, 0.38, 1.9);
      m.box('#3b4a52', 0, 0.94, -0.2, 1.36, 0.38, 2.12);
      m.box('#b9b6ae', 0, 0.4, 2.08, 1.66, 0.1, 0.08);
      m.box('#b9b6ae', 0, 0.4, -2.08, 1.66, 0.1, 0.08);
    }
    const wz = van ? 1.35 : 1.3, wx = van ? 0.82 : 0.76;
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.add(UNIT.cyl10, dark, { x: a * wx, y: 0.31, z: b * wz, sx: 0.62, sy: 0.2, sz: 0.62, rz: Math.PI / 2 });
  });
}

/** Jägerzaun: gekreuzte Latten zwischen Pfosten, entlang X von x0 bis x1. */
function buildFence(m: Mesher, x0: number, x1: number, z: number, color: string): void {
  const h = 0.85;
  for (let x = x0; x <= x1 + 1e-3; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 2.2))) m.box(color, x, 0, z, 0.1, h + 0.12, 0.1);
  const step = 0.3, len = h * 1.32;
  for (let x = x0 + step / 2; x < x1; x += step) {
    for (const s of [-1, 1]) m.add(UNIT.box, color, { x, y: h / 2 + 0.06, z: z + s * 0.025, sx: 0.045, sy: len, sz: 0.022, rz: s * Math.PI / 4 });
  }
  m.box(color, (x0 + x1) / 2, 0.14, z, x1 - x0, 0.05, 0.035);
  m.box(color, (x0 + x1) / 2, h - 0.08, z, x1 - x0, 0.05, 0.035);
}

function buildHedge(m: Mesher, x0: number, z0: number, x1: number, z1: number, h = 1.1): void {
  m.box('#4F7A5A', (x0 + x1) / 2, 0, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.7, h, Math.abs(z1 - z0) + 0.7);
}

// ---------------------------------------------------------------- Himmel

const SKY = {
  day: { horizon: '#DCE6D8', mid: '#9CC7D8', zenith: '#6FA6C4', cloudTop: '#F4F0E4', cloudLow: '#C9D2CE' },
  sick: { horizon: '#B9BCA4', mid: '#98A596', zenith: '#7C8B86', cloudTop: '#B4B4A2', cloudLow: '#8E9486' },
  night: { horizon: '#2C3B4A', mid: '#121A24', zenith: '#05070B', cloudTop: '#222D38', cloudLow: '#0C1118' },
  storm: { horizon: '#A3ADAC', mid: '#76848A', zenith: '#566268', cloudTop: '#87939A', cloudLow: '#4C565C' },
  stormNight: { horizon: '#263340', mid: '#141C26', zenith: '#080B10', cloudTop: '#2A3643', cloudLow: '#0B0F15' },
  dawn: { horizon: '#E2543A', mid: '#8E3F3A', zenith: '#1E1A2A', cloudTop: '#3A2230', cloudLow: '#C0502F' },
};
type SkyKey = keyof typeof SKY.day;

const CLOUD_GLSL = /* glsl */ `
varying vec3 vSky;
uniform vec3 uTop, uLow;
uniform float uDrift, uCover, uFlash, uBolt, uFlashAngle;
float ch(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(ch(i), ch(i + vec2(1, 0)), f.x), mix(ch(i + vec2(0, 1)), ch(i + vec2(1, 1)), f.x), f.y);
}
float cf(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * cn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return s;
}
// Blitz: Der Himmel leuchtet um den Einschlag auf, bei nahen Schlägen steht ein gezackter Ast darin
vec3 flashed(vec3 c, vec3 d) {
  if (uFlash < 0.001) return c;
  float a = atan(d.z, d.x) - uFlashAngle;
  a -= 6.28318 * floor(a / 6.28318 + 0.5);
  c += vec3(0.50, 0.62, 0.85) * uFlash * (0.05 + 0.34 * exp(-a * a * 2.2 - d.y * 1.2));
  if (uBolt > 0.001) {
    float y = d.y * 9.0, s = uFlashAngle * 31.0;
    float x = a + (cn(vec2(y, s)) - 0.5) * 0.22 + (cn(vec2(y * 4.0, s + 9.0)) - 0.5) * 0.07;
    float b = a + (cn(vec2(y, s)) - 0.5) * 0.22 + (0.42 - d.y) * 0.45 + (cn(vec2(y * 5.0, s + 3.0)) - 0.5) * 0.08;
    float main = 0.0022 / (abs(x) + 0.0016), arm = 0.0011 / (abs(b) + 0.0016) * step(0.16, d.y) * smoothstep(0.42, 0.40, d.y);
    c += vec3(0.85, 0.92, 1.0) * uBolt * 2.0 * (main + arm) * smoothstep(0.62, 0.5, d.y) * step(0.0, d.y);
  }
  return c;
}
vec3 cloudy(vec3 sky) {
  vec3 d = normalize(vSky);
  if (d.y < 0.01) return flashed(sky, d);
  vec2 p = d.xz / (d.y + 0.16) * 1.25 + vec2(uDrift, uDrift * 0.4);
  float n = cf(p) + 0.12 * (cn(p * 0.5) - 0.5);
  float m = smoothstep(1.0 - uCover - 0.06, 1.0 - uCover + 0.17, n);
  // Unterseite dichter Wolken dunkler, Rand hell
  float thick = smoothstep(1.0 - uCover + 0.02, 1.0 - uCover + 0.3, cf(p + vec2(0.06, 0.1)));
  return flashed(mix(sky, mix(uTop, uLow, thick), m * 0.92 * smoothstep(0.01, 0.16, d.y)), d);
}`;

// ---------------------------------------------------------------- Zusammenbau

export function createSurroundings(scene: THREE.Scene, opts: SurroundingsOptions = {}): Surroundings {
  const group = new THREE.Group();
  group.name = 'surroundings';
  const rnd = mulberry(417);
  const owned: { geo: THREE.BufferGeometry; mat: THREE.Material; ownMat: boolean }[] = [];
  const mesh = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, ownMat = true): THREE.Mesh => {
    const o = new THREE.Mesh(geo, mat);
    o.name = `surroundings:${name}`;
    o.matrixAutoUpdate = false;
    owned.push({ geo, mat, ownMat });
    group.add(o);
    return o;
  };
  const styled = (spec: Record<string, unknown>, fallback: number): THREE.Material => (opts.make ? opts.make(spec) : new THREE.MeshLambertMaterial({ color: fallback }));

  // ---- Wiese
  const grassGeo = new THREE.PlaneGeometry(420, 420);
  grassGeo.rotateX(-Math.PI / 2);
  const grass = mesh('grass', grassGeo, styled({ color: 'gras', pattern: 'rasen', patternScale: 2.6, grime: 0.5 }, 0x7c8f45));
  grass.position.set(5, -0.035, 0); grass.updateMatrix();
  grass.receiveShadow = true;

  // ---- Kulisse (ein Mesh)
  const m = new Mesher();
  const glass = new Mesher().follow(m);
  const glows: Glow[] = [];
  const S = STREET;
  const sx = (S.x0 + S.x1) / 2, sw = S.x1 - S.x0;
  // Fahrbahn, Bordsteine, Mittelstreifen
  m.box('#55545a', sx, -0.1, (S.road0 + S.road1) / 2, sw, 0.1, S.road1 - S.road0);
  for (const z of [S.road0 - 0.08, S.road1 + 0.08]) m.box('#A9A498', sx, -0.1, z, sw, 0.2, 0.16);
  for (let x = S.x0 + 2; x < S.x1; x += 9) m.box('#D8D2C2', x, -0.1, (S.road0 + S.road1) / 2, 3, 0.105, 0.12);
  // Kanaldeckel und Flickstellen: kleine Unregelmäßigkeiten
  m.add(UNIT.cyl10, '#3e3d42', { x: 1.2, y: 0.003, z: 16.2, sx: 0.7, sy: 0.006, sz: 0.7 });
  m.box('#4a494f', 14, -0.1, 18.9, 3.2, 0.104, 1.4);
  m.box('#4d4c52', -8, -0.1, 15.1, 2.2, 0.103, 2.0);
  // Einfahrt und Parkplatz des Studios (links vom Vorplatz)
  m.box('#B9AF98', -7, -0.1, 6.6, 9.5, 0.11, 9.6);
  // Zufahrten und Gartenwege gegenüber
  for (const h of HOUSES) {
    if (h.plain) continue;
    const front = h.face === 180 ? h.z - h.d / 2 : h.z + h.d / 2;
    const street = h.face === 180 ? S.paveFar : S.paveNear;
    const doorX = h.x + (h.face === 180 ? -1 : 1) * (h.gable ? -h.w * 0.22 : h.w * 0.12);
    m.box('#C4BBA6', doorX, -0.1, (front + street) / 2, 1.2, 0.108, Math.abs(front - street));
    if (h.garage) {
      const gx = h.x + (h.face === 180 ? -1 : 1) * h.garage * (h.w / 2 + 1.7);
      m.box('#9d978a', gx, -0.1, (front + street) / 2, 2.8, 0.107, Math.abs(front - street) + 2);
    }
  }

  for (const h of HOUSES) buildHouse(m, glass, glows, h, rnd);
  for (const t of TREES) buildTree(m, t, rnd);

  // Hecken und Zäune der Nachbarn
  buildHedge(m, -13.4, -8, -13.4, 11.2, 1.5); // Grenze zum linken Nachbarn
  buildHedge(m, -29.5, 11.3, -14.2, 11.3, 1.0);
  buildHedge(m, -46, 11.3, -33, 11.3, 1.2);
  buildHedge(m, 22.6, 11.3, 32.5, 11.3, 1.0);
  buildHedge(m, 39, 11.3, 49, 11.3, 1.3);
  buildHedge(m, 20.6, -7, 20.6, 7.5, 1.3); // Grenze zum rechten Nachbarn
  for (const [a, b] of [[-51, -41.5], [-35.5, -22.5], [-20.5, -9], [-1.5, 1.5], [7, 13], [25.5, 31], [41, 47]]) buildHedge(m, a, 23.4, b, 23.4, 0.9);
  // Wäscheleine im Garten rechts: Laken, die nachts nicht mehr ganz leer aussehen
  for (const z of [0.8, 5.4]) { m.box('#8f8a80', 17.3, 0, z, 0.07, 1.95, 0.07); m.box('#8f8a80', 17.3, 1.9, z, 1.3, 0.05, 0.05); }
  for (const x of [16.75, 17.85]) m.box('#6b6660', x, 1.9, 3.1, 0.012, 0.012, 4.6);
  m.box('#E4DED0', 16.75, 0.62, 2.1, 0.02, 1.28, 1.7);
  m.box('#D8CBA6', 16.75, 0.75, 4.3, 0.02, 1.15, 1.3);
  m.box('#C96F2A', 17.85, 1.25, 1.6, 0.02, 0.65, 0.5);
  m.box('#2F6F74', 17.85, 1.15, 2.4, 0.02, 0.75, 0.55);
  m.box('#E4DED0', 17.85, 0.7, 4.1, 0.02, 1.2, 1.6);

  // Autos
  buildCar(m, 13.2, 19.75, 90, '#B8622A');
  buildCar(m, -13, 19.75, 90, '#3F6F74');
  buildCar(m, 26.5, 14.75, -90, '#D2C7A6');
  buildCar(m, -5.2, 6.2, 0, '#C96F2A', true); // der Bus vom Studio
  buildCar(m, -9.3, 7.2, 0, '#7A6A4A');

  // Laternen (Peitschenmast)
  const lampHeads: THREE.Vector3[] = [];
  LAMPS.forEach((l, i) => {
    m.add(UNIT.taper, '#9a978e', { x: l.x, y: 3.1, z: l.z, sx: 0.2, sy: 6.2, sz: 0.2 });
    m.add(UNIT.cyl6, '#9a978e', { x: l.x, y: 6.45, z: l.z + l.dir * 0.42, sx: 0.09, sy: 1.1, sz: 0.09, rx: l.dir * 0.95 });
    m.add(UNIT.cyl6, '#9a978e', { x: l.x, y: 6.82, z: l.z + l.dir * 1.45, sx: 0.08, sy: 1.3, sz: 0.08, rx: l.dir * 1.45 });
    const hz = l.z + l.dir * 2.25;
    m.box('#8a877e', l.x, 6.86, hz, 0.34, 0.12, 0.95);
    glows.push({ range: glass.box('#000000', l.x, 6.8, hz, 0.26, 0.06, 0.8), kind: 'lamp', until: l.dies, lamp: i, seed: rnd() });
    lampHeads.push(new THREE.Vector3(l.x, 6.8, hz));
  });

  // Bushaltestelle gegenüber
  m.at(-4.2, 22.0, 180, () => {
    m.box('#2F6F74', 0, 0, -0.55, 3.2, 2.2, 0.06);
    for (const s of [-1, 1]) m.box('#2F6F74', s * 1.6, 0, 0, 0.06, 2.2, 1.1);
    m.box('#3a3432', 0, 2.2, 0.1, 3.5, 0.08, 1.5);
    m.box('#8A4A22', 0, 0.42, -0.3, 2.4, 0.06, 0.38);
    for (const s of [-1, 1]) m.box('#55545a', s * 1.0, 0, -0.3, 0.06, 0.42, 0.3);
    // Haltestellenschild: gelbe Scheibe mit grünem H
    m.add(UNIT.cyl6, '#9a978e', { x: 2.4, y: 1.4, z: 0.5, sx: 0.07, sy: 2.8, sz: 0.07 });
    m.add(UNIT.cyl10, '#E2B04A', { x: 2.4, y: 2.75, z: 0.5, sx: 0.62, sy: 0.04, sz: 0.62, rx: Math.PI / 2 });
    for (const s of [-1, 1]) m.box('#2E6A48', 2.4 + s * 0.12, 2.55, 0.525, 0.07, 0.4, 0.01);
    m.box('#2E6A48', 2.4, 2.715, 0.525, 0.24, 0.07, 0.01);
  });
  // Litfaßsäule und Telefonzelle auf unserer Seite
  m.add(UNIT.cyl10, '#D8CBA6', { x: 11.4, y: 1.5, z: 12.8, sx: 1.3, sy: 3.0, sz: 1.3 });
  m.add(UNIT.cyl10, '#5a5046', { x: 11.4, y: 3.08, z: 12.8, sx: 1.5, sy: 0.16, sz: 1.5 });
  m.add(UNIT.cone, '#5a5046', { x: 11.4, y: 3.36, z: 12.8, sx: 1.3, sy: 0.4, sz: 1.3 });
  m.add(UNIT.cyl10, '#6b6358', { x: 11.4, y: 0.15, z: 12.8, sx: 1.4, sy: 0.3, sz: 1.4 });
  const posters = ['#C96F2A', '#2F6F74', '#E2B04A', '#E4DED0', '#8A4A22'];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3, ph = 0.7 + ((i * 37) % 5) * 0.12;
    m.add(UNIT.quad, posters[i % posters.length], { x: 11.4 + Math.sin(a) * 0.665, y: 1.0 + (i % 2) * 1.05 + ph / 2 - 0.3, z: 12.8 + Math.cos(a) * 0.665, sx: 0.5, sy: ph, ry: a });
  }
  m.at(-11.6, 12.7, 0, () => { // gelbe Telefonzelle
    m.box('#D9A93E', 0, 0, 0, 0.95, 2.3, 0.95);
    for (const r of [0, 1, 2, 3]) m.add(UNIT.quad, '#3b4a52', { x: Math.sin(r * Math.PI / 2) * 0.48, y: 1.3, z: Math.cos(r * Math.PI / 2) * 0.48, sx: 0.7, sy: 1.5, ry: r * Math.PI / 2 });
    m.box('#b58a2c', 0, 2.3, 0, 1.02, 0.1, 1.02);
  });
  // Briefkasten und Studioschild am Tor
  m.box('#9a978e', 5.5, 0, 11.95, 0.07, 1.0, 0.07);
  m.box('#E2B04A', 5.5, 1.0, 11.95, 0.42, 0.5, 0.26);
  m.box('#1d1b1a', 5.5, 1.36, 12.085, 0.3, 0.035, 0.01);
  // Strommasten mit Leitung die Straße entlang (hinter den Häusern gegenüber)
  for (let x = -60; x <= 70; x += 26) {
    m.add(UNIT.cyl6, '#4E3A28', { x, y: 4.5, z: 40.5, sx: 0.26, sy: 9, sz: 0.26 });
    m.box('#4E3A28', x, 8.5, 40.5, 0.1, 0.1, 1.8);
    if (x + 26 <= 70) for (const dz of [-0.75, 0.75]) {
      m.add(UNIT.box, '#222', { x: x + 6.5, y: 8.25, z: 40.5 + dz, sx: 13.1, sy: 0.03, sz: 0.03, rz: -0.045 });
      m.add(UNIT.box, '#222', { x: x + 19.5, y: 8.25, z: 40.5 + dz, sx: 13.1, sy: 0.03, sz: 0.03, rz: 0.045 });
    }
  }

  // Sendemast auf dem Studiodach, mit rotem Licht
  const MAST = { x: 9.2, z: 2.2, y0: 3.2, h: 13 };
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.add(UNIT.box, '#8a877e', { x: MAST.x + a * 0.22, y: MAST.y0 + MAST.h / 2, z: MAST.z + b * 0.22, sx: 0.05, sy: MAST.h, sz: 0.05, rz: a * 0.022, rx: -b * 0.022 });
  for (let y = 1; y < MAST.h; y += 1.5) m.box(y % 3 < 1.5 ? '#B8482E' : '#D9D3C4', MAST.x, MAST.y0 + y, MAST.z, 0.62 - y * 0.024, 0.06, 0.62 - y * 0.024);
  m.box('#6b6358', MAST.x, MAST.y0 - 0.28, MAST.z, 1.2, 0.38, 1.2); // muss über der Zimmerdecke (2,8 m) beginnen
  glows.push({ range: glass.add(UNIT.blobLow, '#000000', { x: MAST.x, y: MAST.y0 + MAST.h + 0.15, z: MAST.z, sx: 0.36, sy: 0.36, sz: 0.36 }), kind: 'beacon', until: 2, seed: 0 });
  // Außenhaut des Studios, wo sie vom Empfang aus durch das Westfenster zu sehen ist (Räume dahinter werden sonst ausgeblendet)
  m.add(UNIT.quad, WALLS.cream, { x: -1.4, y: 1.65, z: -0.12, sx: 2.6, sy: 3.3 });
  m.add(UNIT.quad, WALLS.cream, { x: -2.7, y: 1.65, z: -15.1, sx: 30, sy: 3.3, ry: -Math.PI / 2 });
  m.add(UNIT.quad, '#3a3432', { x: -1.4, y: 3.42, z: -0.1, sx: 2.9, sy: 0.3 });

  // Ferne: zwei Baumkulissen und Landmarken
  const ring = (radius: number, base: number, amp: number, color: string, seg: number, seed: number): void => {
    const r = mulberry(seed);
    const hs = Array.from({ length: seg }, () => base + r() * amp);
    const P = (i: number, y: number): [number, number, number] => { const a = (i / seg) * Math.PI * 2; return [5 + Math.cos(a) * radius, y, 5 + Math.sin(a) * radius]; };
    const tris: number[] = [];
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      // Sichtseite zeigt nach innen
      tris.push(...P(i, -1), ...P(i, hs[i]), ...P(j, hs[j]), ...P(i, -1), ...P(j, hs[j]), ...P(j, -1));
    }
    m.add(fromTris(tris), color);
  };
  ring(92, 7, 7, '#55806A', 72, 11);
  ring(128, 12, 12, '#7C9C94', 60, 23);
  // Kirchturm
  m.at(-62, 86, 20, () => { m.box('#B4AEA0', 0, 0, 0, 5, 24, 5); m.add(UNIT.pyramid, '#3a3432', { y: 30, sx: 5.4, sy: 12, sz: 5.4 }); m.box('#B4AEA0', 9, 0, 0, 14, 11, 7); m.add(UNIT.roof, '#6E3524', { x: 9, y: 11, sx: 7.6, sy: 4.5, sz: 14.4, ry: Math.PI / 2 }); });
  // Wohnblock am Horizont
  m.at(70, 82, -28, () => {
    m.box('#A9A498', 0, 0, 0, 34, 26, 12);
    m.box('#8f8a80', 0, 26, 0, 6, 3, 6);
    for (let fy = 0; fy < 7; fy++) for (let fx = 0; fx < 9; fx++) {
      const lit = rnd() < 0.2;
      glows.push({ range: glass.panel('#000000', -14.4 + fx * 3.6, 3 + fy * 3.3, -6.05, 2.2, 1.5, Math.PI), kind: 'tower', until: lit ? 0.6 + rnd() * 0.38 : 0, seed: rnd() });
    }
  });
  // Hochspannungsmasten
  for (const [x, z] of [[-78, -40], [-96, 20], [-58, -96]] as const) {
    m.at(x, z, 30, () => {
      for (const a of [-1, 1]) for (const b of [-1, 1]) m.add(UNIT.box, '#6b6660', { x: a * 1.6, y: 15, z: b * 1.6, sx: 0.3, sy: 30.4, sz: 0.3, rz: a * 0.105, rx: -b * 0.105 });
      for (const y of [19, 24, 29]) m.box('#6b6660', 0, y, 0, 15 - (y - 19) * 0.5, 0.35, 0.35);
      for (const y of [6, 12]) m.box('#6b6660', 0, y, 0, 6.6 - y * 0.2, 0.25, 6.6 - y * 0.2);
    });
  }

  const farMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Regen: Straße und Wege werden dunkel und spiegeln die Laternen, die Ferne verschwindet im Dunst
  const wetness = {
    uWet: { value: 0 }, uHaze: { value: 0 }, uHazeColor: { value: new THREE.Color() }, uSky: { value: new THREE.Color() },
    uHeads: { value: LAMPS.map((l) => new THREE.Vector4(l.x, 6.8, l.z + l.dir * 2.25, 0)) },
  };
  farMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wetness);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFar, vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFar = position; vUp = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFar, vUp;
        uniform float uWet, uHaze;
        uniform vec3 uHazeColor, uSky;
        uniform vec4 uHeads[${LAMPS.length}];`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        vec3 ray = vFar - cameraPosition;
        float ground = step(0.9, vUp.y) * step(vFar.y, 0.05) * uWet;
        outgoingLight *= 1.0 - 0.35 * uWet * step(0.3, vUp.y) - 0.2 * ground;
        if (ground > 0.01) {
          vec3 r = normalize(vec3(ray.x, -ray.y, ray.z));
          outgoingLight += uSky * ground * 0.5 * pow(1.0 - r.y, 4.0);
          for (int i = 0; i < ${LAMPS.length}; i++) {
            vec3 l = normalize(uHeads[i].xyz - vFar);
            // Senkrecht verwischt: So stehen Lichter in nassem Asphalt
            float side = abs(l.x * r.z - l.z * r.x) / max(0.05, length(l.xz) * length(r.xz)), up = l.y - r.y;
            outgoingLight += vec3(1.0, 0.55, 0.22) * uHeads[i].w * ground * 0.55 * exp(-side * side * 260.0 - up * up * 7.0) * step(0.0, dot(l.xz, r.xz));
          }
        }
        outgoingLight = mix(outgoingLight, uHazeColor, uHaze * (1.0 - exp(-max(0.0, length(ray) - 8.0) * 0.013)));
        #include <opaque_fragment>`);
  };
  const far = mesh('far', m.build(), farMat);
  far.frustumCulled = false;

  // ---- Zaun und Gehweg nah am Spieler: Material des Stils (altert und verschmutzt mit)
  const near = new Mesher();
  buildFence(near, -1.2, GATE.x0, FENCE_Z, '#ffffff');
  buildFence(near, GATE.x1, 20.4, FENCE_Z, '#ffffff');
  for (const x of [GATE.x0, GATE.x1]) { near.box('#ffffff', x, 0, FENCE_Z, 0.16, 1.25, 0.16); near.box('#ffffff', x, 1.25, FENCE_Z, 0.22, 0.05, 0.22); }
  // Gartentor, steht offen
  for (const s of [-1, 1]) {
    const hx = s < 0 ? GATE.x0 : GATE.x1;
    near.at(hx, FENCE_Z, s * 100, () => {
      for (let i = 0; i < 5; i++) near.box('#ffffff', -s * (0.1 + i * 0.16), 0.1, 0, 0.06, 0.85 + (i === 2 ? 0.06 : 0), 0.025);
      near.box('#ffffff', -s * 0.42, 0.25, 0.02, 0.78, 0.05, 0.03);
      near.box('#ffffff', -s * 0.42, 0.75, 0.02, 0.78, 0.05, 0.03);
    });
  }
  const fence = mesh('fence', near.build(), styled({ color: 'wood', pattern: 'panel', patternColor: 'black', grime: 1 }, 0x7a4a26));
  fence.castShadow = true;
  const pave = new Mesher();
  for (const [z0, z1] of [[S.paveNear, S.road0 - 0.16], [S.road1 + 0.16, S.paveFar]]) pave.add(UNIT.quad, '#ffffff', { x: sx, y: 0.012, z: (z0 + z1) / 2, sx: sw, sy: z1 - z0, rx: -Math.PI / 2 });
  // Plattenweg vom Tor zum Gehweg
  pave.add(UNIT.quad, '#ffffff', { x: 4, y: 0.012, z: (11.2 + S.paveNear) / 2, sx: 1.6, sy: S.paveNear - 11.2, rx: -Math.PI / 2 });
  const paving = mesh('paving', pave.build(), styled({ color: 'clay', pattern: 'tiles', patternColor: 'brown', patternScale: 0.5, grime: 1.3 }, 0xd9d0c4));
  paving.receiveShadow = true;

  // ---- Leuchtendes: Fensterscheiben, Laternenköpfe, Mastlicht (unbeleuchtetes Material, Farben pro Eckpunkt)
  const glassGeo = glass.build();
  const glassCol = glassGeo.getAttribute('color') as THREE.BufferAttribute;
  const glowMesh = mesh('glow', glassGeo, new THREE.MeshBasicMaterial({ vertexColors: true }));
  glowMesh.frustumCulled = false;

  // ---- Lichtkegel und Lichtflecken der Laternen (additiv)
  const coneTris: number[] = [], coneW: number[] = [], coneLamp: number[] = [];
  LAMPS.forEach((l, i) => {
    const head = lampHeads[i], n = 14, R = 4.6;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
      const b0 = [head.x + Math.cos(a0) * R, 0.03, head.z + Math.sin(a0) * R], b1 = [head.x + Math.cos(a1) * R, 0.03, head.z + Math.sin(a1) * R];
      // Fleck am Boden
      coneTris.push(head.x, 0.03, head.z, ...b1, ...b0); coneW.push(1, 0, 0);
      // Kegel in der Luft
      coneTris.push(head.x, head.y, head.z, ...b0, ...b1); coneW.push(0.09, 0, 0);
      for (let q = 0; q < 6; q++) coneLamp.push(i);
    }
  });
  const coneGeo = fromTris(coneTris);
  const coneCol = new THREE.Float32BufferAttribute(new Float32Array(coneTris.length), 3);
  coneGeo.setAttribute('color', coneCol);
  coneGeo.computeBoundingSphere();
  const cones = mesh('lampLight', coneGeo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  cones.frustumCulled = false;
  cones.renderOrder = 3;

  // ---- Himmel: Kuppel, Wolken, Mond. Zieht mit der Kamera mit.
  const skyM = new Mesher();
  const skyKind: number[] = [];
  const tag = (r: Range, k: number): void => { for (let i = 0; i < r.count; i++) skyKind.push(k); };
  tag(skyM.add(new THREE.SphereGeometry(175, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), '#000', { flip: true }), 0);
  tag(skyM.add(UNIT.disc, '#000', { x: 95, y: 52, z: 120, sx: 9, sy: 9, ry: Math.PI + Math.atan2(95, 120), rx: 0.3 }), 2);
  const skyGeo = skyM.build();
  const skyCol = skyGeo.getAttribute('color') as THREE.BufferAttribute;
  const skyPos = skyGeo.getAttribute('position') as THREE.BufferAttribute;
  // Wolken entstehen im Shader aus Rauschen auf einer gedachten Ebene über der Straße und ziehen langsam
  const clouds = { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uDrift: { value: 0 }, uCover: { value: 0.5 }, uFlash: { value: 0 }, uBolt: { value: 0 }, uFlashAngle: { value: 0 } };
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, depthTest: false });
  skyMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, clouds);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSky;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSky = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${CLOUD_GLSL}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = cloudy(diffuseColor.rgb);');
  };
  const sky = mesh('sky', skyGeo, skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  sky.matrixAutoUpdate = true;

  // ---- Gestalten: schwarze Umrisse, die kein Licht annehmen
  const wm = new Mesher();
  for (const s of [-1, 1]) {
    wm.add(UNIT.taper, '#000', { x: s * 0.11, y: 0.5, sx: 0.21, sy: 1.0, sz: 0.21, rx: Math.PI });
    wm.add(UNIT.cyl6, '#000', { x: s * 0.32, y: 1.0, sx: 0.12, sy: 1.08, sz: 0.12, rz: s * 0.06 });
  }
  wm.add(UNIT.taper, '#000', { y: 1.27, sx: 0.54, sy: 0.66, sz: 0.3, rx: Math.PI });
  wm.add(UNIT.cyl6, '#000', { y: 1.62, sx: 0.1, sy: 0.14, sz: 0.1 });
  wm.add(UNIT.blob, '#000', { x: 0.035, y: 1.82, sx: 0.21, sy: 0.28, sz: 0.23, rz: -0.3 });
  const watcherGeo = wm.build();
  const watcherMat = new THREE.MeshBasicMaterial({ color: 0x020202 });
  owned.push({ geo: watcherGeo, mat: watcherMat, ownMat: true });
  const maxWatchers = Math.max(...WATCHER_STAGES.map((s) => s.length));
  const watchers = Array.from({ length: maxWatchers }, (_, i) => {
    const o = new THREE.Mesh(watcherGeo, watcherMat);
    o.name = `surroundings:watcher${i}`;
    o.visible = false;
    o.scale.setScalar(1.06 + (i % 3) * 0.03);
    group.add(o);
    return o;
  });
  // Umriss im Giebelfenster gegenüber
  const windowFigure = new THREE.Mesh(watcherGeo, watcherMat);
  windowFigure.name = 'surroundings:windowFigure';
  windowFigure.position.set(4, 5.2 + 3.4 * 0.33 - 1.95, 27.5);
  windowFigure.rotation.y = Math.PI;
  windowFigure.visible = false;
  group.add(windowFigure);

  scene.add(group);

  // ---------------------------------------------------------------- Zustand
  let mode: OutsideMode = 'day';
  let decay = 0, time = 0, glowTimer = 0, skyKey = '';
  let cloud = 0;
  const light = new THREE.Color();
  let stage = 0;
  const lampLevel = LAMPS.map(() => 0);
  const ca = new THREE.Color(), cb = new THREE.Color(), cc = new THREE.Color();
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sphere = new THREE.Sphere(new THREE.Vector3(), 1.3);
  const camPos = new THREE.Vector3();
  let litWindows = 0;

  const skyColor = (key: SkyKey, target: THREE.Color): THREE.Color => {
    if (mode === 'night') return target.set(SKY.night[key]).lerp(cc.set(SKY.stormNight[key]), cloud);
    if (mode === 'dawn') return target.set(SKY.dawn[key]);
    return target.set(SKY.day[key]).lerp(cc.set(SKY.sick[key]), Math.min(1, decay * 1.6)).lerp(cc.set(SKY.storm[key]), cloud * 0.95);
  };
  const paintSky = (): void => {
    const key = `${mode}|${mode === 'day' ? Math.round(decay * 40) : 0}|${Math.round(cloud * 50)}`;
    if (key === skyKey) return;
    skyKey = key;
    const hor = skyColor('horizon', new THREE.Color()), mid = skyColor('mid', new THREE.Color()), zen = skyColor('zenith', new THREE.Color());
    skyColor('cloudTop', clouds.uTop.value); skyColor('cloudLow', clouds.uLow.value);
    // Mit dem Verfall zieht der Himmel zu
    clouds.uCover.value = THREE.MathUtils.lerp(mode === 'day' ? 0.44 + 0.22 * Math.min(1, decay * 1.6) : 0.52, 0.86, cloud);
    light.copy(hor).multiplyScalar(mode === 'night' ? 2.4 : 0.9);
    wetness.uHazeColor.value.copy(hor).multiplyScalar(mode === 'night' ? 0.8 : 0.92);
    wetness.uSky.value.copy(hor);
    const moon = mode === 'night' ? ca.set('#B9BEAE') : mode === 'dawn' ? ca.set('#8E3F3A').lerp(hor, 0.3) : ca.copy(mid).lerp(cb.set('#ffffff'), 0.35);
    for (let i = 0; i < skyCol.count; i++) {
      const k = skyKind[i];
      if (k === 0) {
        const t = Math.max(0, skyPos.getY(i) / 175);
        // Morgenrot nur im Osten und Süden kräftig
        const glowSide = mode === 'dawn' ? 0.55 + 0.45 * Math.max(0, (skyPos.getX(i) + skyPos.getZ(i) * 0.5) / 190) : 1;
        if (t < 0.22) cb.copy(hor).lerp(mid, t / 0.22); else cb.copy(mid).lerp(zen, Math.min(1, (t - 0.22) / 0.55));
        if (glowSide < 1) cb.lerp(zen, (1 - glowSide) * 0.6);
        skyCol.setXYZ(i, cb.r, cb.g, cb.b);
      } else skyCol.setXYZ(i, moon.r, moon.g, moon.b);
    }
    skyCol.needsUpdate = true;
  };

  const WARM = new THREE.Color('#F2B866'), COLD = new THREE.Color('#9FB4C8'), SODIUM = new THREE.Color('#F0A860'), RED = new THREE.Color('#E2543A'), GLASS = new THREE.Color('#34434B');
  const fill = (r: Range, c: THREE.Color, k = 1): void => { for (let i = r.start; i < r.start + r.count; i++) glassCol.setXYZ(i, c.r * k, c.g * k, c.b * k); };
  const paintGlow = (): void => {
    const dayLight = mode === 'day' ? (1 - decay * 0.5) * (1 - cloud * 0.4) : mode === 'dawn' ? 0.12 : 0;
    litWindows = 0;
    for (const g of glows) {
      if (g.kind === 'lamp') {
        const l = LAMPS[g.lamp!];
        let lv = mode === 'night' && decay < l.dies ? 1 : mode === 'dawn' ? 0 : 0;
        if (lv && l.flicker && decay > 0.75) {
          // die letzte Laterne stottert
          const n = Math.sin(time * 31 + g.seed * 9) * Math.sin(time * 7.3) * Math.sin(time * 1.9 + 2);
          lv = n > 0.35 - (decay - 0.75) * 1.2 ? 0.12 : 1;
        } else if (lv && decay > l.dies - 0.06) lv = Math.sin(time * 40 + g.seed * 20) > 0 ? 1 : 0.3; // kurz vor dem Ausfall
        lampLevel[g.lamp!] = lv;
        wetness.uHeads.value[g.lamp!].w = lv;
        if (lv > 0) fill(g.range, SODIUM, 1.6 * lv); else fill(g.range, ca.set('#C9C4B4'), dayLight * 0.9);
      } else if (g.kind === 'beacon') {
        const on = mode !== 'day' && (decay > 0.9 ? true : time % 2.4 < 1.2);
        fill(g.range, on ? RED : ca.set('#6a2a20'), on ? 1.8 : dayLight);
      } else {
        let lit = mode === 'night' && decay < g.until;
        if (g.kind === 'special') lit = mode === 'night';
        if (lit) litWindows++;
        if (g.kind === 'tv' && mode === 'night') {
          const f = 0.5 + 0.5 * Math.abs(Math.sin(time * 5.1 + Math.sin(time * 1.7) * 3)) * (Math.sin(time * 0.31) > -0.6 ? 1 : 0.25);
          fill(g.range, COLD, f * 0.9);
        } else if (lit) fill(g.range, g.kind === 'tower' ? (g.seed > 0.5 ? WARM : COLD) : WARM, g.kind === 'special' ? 1.25 : 0.75 + g.seed * 0.4);
        else fill(g.range, GLASS, dayLight * (0.8 + g.seed * 0.4));
      }
    }
    glassCol.needsUpdate = true;
    // Lichtkegel
    const arr = coneCol.array as Float32Array;
    for (let i = 0; i < coneLamp.length; i++) {
      const k = lampLevel[coneLamp[i]] * coneW[Math.floor(i / 3) * 3 + (i % 3)] * 0.5;
      arr[i * 3] = SODIUM.r * k; arr[i * 3 + 1] = SODIUM.g * k; arr[i * 3 + 2] = SODIUM.b * k;
    }
    coneCol.needsUpdate = true;
    cones.visible = mode === 'night';
  };

  const inView = (x: number, z: number): boolean => { sphere.center.set(x, 1.1, z); return frustum.intersectsSphere(sphere); };
  /** Gestalten ziehen nur um, wenn weder der alte noch der neue Platz im Bild ist. */
  const placeWatchers = (camera: THREE.Camera, eyesClosed: boolean, force = false): void => {
    const want = watcherStage(mode, decay);
    if (want === stage && !force) return;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(pm.multiplyMatrices((camera as THREE.PerspectiveCamera).projectionMatrix, camera.matrixWorldInverse));
    const spots = WATCHER_STAGES[want];
    let allDone = true;
    watchers.forEach((w, i) => {
      const s = spots[i];
      const free = force || eyesClosed || !group.visible || ((!w.visible || !inView(w.position.x, w.position.z)) && (!s || !inView(s.x, s.z)));
      const same = s ? w.visible && Math.abs(w.position.x - s.x) < 0.01 && Math.abs(w.position.z - s.z) < 0.01 : !w.visible;
      if (same) return;
      if (!free) { allDone = false; return; }
      if (!s) { w.visible = false; return; }
      w.visible = true;
      w.position.set(s.x, 0, s.z);
      // schaut zur Haustür, bei den Seitenfenstern zum Fenster
      const tx = s.x > 14 ? 13.2 : s.x < -2 ? 0 : 4.4, tz = s.x > 14 ? 3.4 : s.x < -2 ? 4.7 : 6.2;
      w.rotation.y = Math.atan2(tx - s.x, tz - s.z);
    });
    if (allDone) stage = want;
  };

  const api: Surroundings = {
    group,
    light,
    setWeather(w) {
      cloud = w.cloud;
      wetness.uWet.value = w.wet;
      wetness.uHaze.value = w.rain * 0.85;
      clouds.uFlash.value = w.flash;
      clouds.uBolt.value = w.far < 0.6 ? w.flash : 0;
      clouds.uFlashAngle.value = w.angle;
    },
    setVisible(on) { group.visible = on; },
    setMode(next) {
      if (next === mode) return;
      mode = next;
      // Im Morgenrot steht die Straße als dunkler Umriss vor dem roten Himmel, nachts kühl
      farMat.color.set(mode === 'dawn' ? '#5a3d3c' : mode === 'night' ? '#aebcd0' : '#ffffff');
      // Wechsel zwischen Tag und Nacht passiert, wenn der Spieler ohnehin nichts sieht: Gestalten sofort setzen
      stage = -1;
      paintSky(); paintGlow();
    },
    update(dt, d, camera, eyesClosed = false) {
      time += dt;
      decay = THREE.MathUtils.clamp(d, 0, 1);
      if (stage === -1) placeWatchers(camera, eyesClosed, true); else placeWatchers(camera, eyesClosed);
      if (!group.visible) return;
      camera.getWorldPosition(camPos);
      sky.position.set(camPos.x, 0, camPos.z);
      clouds.uDrift.value = time * 0.004;
      paintSky();
      glowTimer -= dt;
      if (glowTimer <= 0) { glowTimer = mode === 'night' ? 0.05 : 0.5; paintGlow(); }
      windowFigure.visible = mode === 'night' && decay >= 0.7;
    },
    stats() {
      let triangles = 0, meshes = 0;
      group.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh && me.visible) { meshes++; triangles += (me.geometry.index ? me.geometry.index.count : me.geometry.getAttribute('position').count) / 3; } });
      return { meshes, triangles, watchers: watchers.filter((w) => w.visible).length, litWindows, lampsOn: lampLevel.filter((l) => l > 0).length };
    },
    dispose() {
      scene.remove(group);
      for (const o of owned) { o.geo.dispose(); if (o.ownMat && !opts.make) o.mat.dispose(); else if (o.mat instanceof THREE.MeshBasicMaterial || o.mat === farMat) o.mat.dispose(); }
    },
  };
  paintSky(); paintGlow();
  return api;
}
