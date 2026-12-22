import type { TreeSpec } from '../game/baeume';

/** Lageplan der Umgebung als Daten: Häuser, Bäume, Laternen, Autos, Baukörper des Studios. Gebaut wird in den Nachbardateien. */

// ---------------------------------------------------------------- Lageplan (Weltkoordinaten: X Osten, Z Süden)

/** Bereich, der dem Haus gehört. Dort darf nichts von der Umgebung stehen. */
export const HOUSE_KEEPOUT = { x0: -17, x1: 18.6, z0: -42, z1: 11.3 };
/** Straße: Gehweg, Fahrbahn, Gehweg. */
export const STREET = { paveNear: 11.75, road0: 13.75, road1: 20.75, paveFar: 22.75, x0: -95, x1: 105 };
export const GATE = { x0: 3.15, x1: 4.85 };
export const FENCE_Z = 11.5;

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

export const WALLS = { cream: '#D8CBA6', white: '#D9D3C4', clinker: '#8E5236', yellow: '#CDAA62', grey: '#B4AEA0' };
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

export const isFarTree = (t: TreeSpec): boolean => Math.hypot(t.x - 5, t.z - 8) > 46;

export function mulberry(seed: number): () => number {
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
export function watcherStage(mode: 'day' | 'night' | 'dawn', decay: number): number {
  if (mode !== 'night') return 0;
  return decay >= 0.92 ? 3 : decay >= 0.8 ? 2 : decay >= 0.65 ? 1 : 0;
}


// ---------------------------------------------------------------- Studio von außen

export interface Baukoerper { x0: number; x1: number; z0: number; z1: number; /** Oberkante des Dachs. */ h: number }
/**
 * So sieht das Studio von draußen aus. Von den Räumen ist draußen nur das Vorderhaus gebaut, alles dahinter blendet die Welt aus.
 * Die Rechtecke folgen den Räumen; was unter der Erde liegt oder den Blick aus dem Westfenster verstellt, fehlt.
 */
export const STUDIO: Baukoerper[] = [
  { x0: -0.1, x1: 13.35, z0: -0.2, z1: 6.15, h: 3.2 }, // Vorderhaus: Empfang, Wartezimmer
  { x0: -6.35, x1: -0.1, z0: -0.2, z1: 3.5, h: 3.5 }, // Foyer
  { x0: -12.55, x1: -6.35, z0: -0.2, z1: 5.0, h: 3.2 }, // Geräuschkammer
  { x0: -14.75, x1: -2.5, z0: -9.35, z1: -0.2, h: 5.4 }, // Sendesaal
  { x0: -2.5, x1: 5.9, z0: -18.3, z1: -0.2, h: 3.2 }, // Regie, Kabine, Sonnengang
  { x0: 5.9, x1: 10.6, z0: -4.3, z1: -0.2, h: 3.2 }, // Teeküche
  { x0: 5.9, x1: 13.1, z0: -10.7, z1: -4.3, h: 3.6 }, // Lichtstudio
  { x0: 5.9, x1: 15.1, z0: -18.3, z1: -10.7, h: 3.4 }, // Rohlingslager
  { x0: 0.7, x1: 16.1, z0: -20.5, z1: -18.3, h: 3.0 }, // Hinterhaus
  { x0: 0.7, x1: 5.9, z0: -28.7, z1: -20.5, h: 3.2 }, // Abgleich
];
/** Kante des Innenhofs: ein Loch im Baukörper, dort bauen die Räume ihre Wände selbst. */
export const HOF = { x0: 10.6, x1: 13.35, z0: -4.3, z1: -0.2 };
/** Hier stehen echte Wände mit Fenstern (Empfang, Wartezimmer). */
const ECHT = { x0: -0.2, x1: 13.5, z0: 3.5, z1: 6.3 };

export interface Aussenkante { x0: number; z0: number; x1: number; z1: number; nx: number; nz: number; h: number }
/** Außenwände: Kanten der Baukörper, an denen kein anderer steht (oder nur ein niedrigerer: dann die Stufe `von` bis `h`). */
export function aussenkanten(): (Aussenkante & { von: number })[] {
  const out: (Aussenkante & { von: number })[] = [];
  const xs = [...new Set([...STUDIO.flatMap((b) => [b.x0, b.x1]), HOF.x0, HOF.x1])].sort((a, b) => a - b), zs = [...new Set([...STUDIO.flatMap((b) => [b.z0, b.z1]), HOF.z0, HOF.z1])].sort((a, b) => a - b);
  const at = (x: number, z: number): number => STUDIO.find((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)?.h ?? 0;
  const hof = (x: number, z: number): boolean => inRect(x, z, HOF);
  const e = 0.01;
  const kante = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number): void => {
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, h = at(mx - nx * e, mz - nz * e), von = at(mx + nx * e, mz + nz * e);
    if (h <= von || hof(mx + nx * e, mz + nz * e)) return;
    // Das Vorderhaus hat echte Wände: Süden ganz, Osten ganz, Westen bis ans Foyer
    if (von === 0 && h === STUDIO[0].h && inRect(mx - nx * e, mz - nz * e, STUDIO[0]) && (nz === 1 || nx === 1 || (nx === -1 && inRect(mx, mz, ECHT)))) return;
    out.push({ x0, z0, x1, z1, nx, nz, h, von });
  };
  for (let i = 0; i < xs.length; i++) for (let k = 0; k < zs.length; k++) {
    if (k + 1 < zs.length) { kante(xs[i], zs[k], xs[i], zs[k + 1], 1, 0); kante(xs[i], zs[k], xs[i], zs[k + 1], -1, 0); }
    if (i + 1 < xs.length) { kante(xs[i], zs[k], xs[i + 1], zs[k], 0, 1); kante(xs[i], zs[k], xs[i + 1], zs[k], 0, -1); }
  }
  return out;
}

export type AutoArt = 'limousine' | 'kombi' | 'kugel' | 'bus';
export interface AutoSpec { x: number; z: number; /** 0: Front nach Süden, 90: nach Osten. */ rot: number; art: AutoArt; farbe: string }
export const AUTOS: AutoSpec[] = [
  { x: 13.2, z: 19.75, rot: 90, art: 'limousine', farbe: '#B8562A' },
  { x: -13, z: 19.75, rot: 90, art: 'kugel', farbe: '#3F7A78' },
  { x: 26.5, z: 14.75, rot: -90, art: 'kombi', farbe: '#CDBE8E' },
  { x: -5.2, z: 6.9, rot: 0, art: 'bus', farbe: '#C96F2A' }, // der Bus vom Studio
  { x: -9.3, z: 7.9, rot: 0, art: 'limousine', farbe: '#6A5A34' },
  { x: -34, z: 14.75, rot: -90, art: 'kugel', farbe: '#B9A23C' },
  { x: 41, z: 19.75, rot: 90, art: 'limousine', farbe: '#7C8E7A' },
];

/** Sonne am Tag (style/lights.ts, sunOffset): Danach richten sich die gemalten Schatten. */
export const SONNE = { x: -6, y: 14, z: 5 };
