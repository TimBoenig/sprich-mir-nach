import { shadowOnly } from './shapes';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEFAULT_ROOM_H, WALL_T, type RoomDef, type Side } from '../core/defs';
import { makeBox, type Box } from '../core/collision';
import type * as T from 'three';
import type { MaterialRef } from '../core/defs';
import { leiste, PROFIL, rahmenZug } from './profile';

export type MatFn = (ref: MaterialRef) => T.Material;

/** Öffnung in einer Wand, in Weltkoordinaten entlang der Wand (u) und in der Höhe (y). */
export interface Opening {
  side: Side;
  u0: number; u1: number;
  y0: number; y1: number;
  kind: 'door' | 'arch' | 'window';
  /** Diese Raumseite setzt die Glasscheibe ein (bei Innenfenstern nur eine der beiden). */
  glass?: boolean;
  /** Durchgang ohne Kollision (Tür, Bogen). Fenster sperren immer. */
  passable?: boolean;
  /** Fenster ins Freie: bekommt Flügelrahmen, Mittelpfosten, Griff und Fensterbank. */
  aussen?: boolean;
  /** Tür ohne Schwelle (unter der Regietür scheint Licht hervor). */
  ohneSchwelle?: boolean;
}

/** Diese Räume behalten glatte Leisten: Sie werden eigens gestaltet. Türrahmen und Fenster bekommen sie trotzdem. */
const GLATT = new Set(['empfang', 'wartezimmer', 'archiv', 'junas_zimmer', 'tiefenarchiv', 'rohlingslager', 'abgleich', 'abgleich_spiegel']);
const muster = (ref: MaterialRef | undefined): string => (typeof ref === 'object' && ref ? String((ref as { pattern?: string }).pattern ?? '') : '');

export interface RoomShell {
  group: THREE.Group;
  colliders: Box[];
}

interface Piece { u0: number; u1: number; y0: number; y1: number }

/** Wand in Stücke um die Öffnungen herum zerlegen. */
export function wallPieces(uStart: number, uEnd: number, h: number, openings: Opening[]): Piece[] {
  const out: Piece[] = [];
  let cursor = uStart;
  for (const o of [...openings].sort((a, b) => a.u0 - b.u0)) {
    const u0 = Math.max(o.u0, cursor), u1 = Math.min(o.u1, uEnd);
    if (u1 <= u0) continue;
    if (u0 > cursor + 1e-4) out.push({ u0: cursor, u1: u0, y0: 0, y1: h });
    if (o.y0 > 1e-4) out.push({ u0, u1, y0: 0, y1: Math.min(o.y0, h) });
    if (o.y1 < h - 1e-4) out.push({ u0, u1, y0: o.y1, y1: h });
    cursor = u1;
  }
  if (uEnd > cursor + 1e-4) out.push({ u0: cursor, u1: uEnd, y0: 0, y1: h });
  return out;
}

function boxGeo(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ);
  g.translate((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
  return g;
}

/** Decke mit rundem Loch, 10 cm dick. */
function lochDecke(minX: number, minZ: number, maxX: number, maxZ: number, y: number, x: number, z: number, r: number): THREE.BufferGeometry {
  const s = new THREE.Shape([[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]].map(([a, b]) => new THREE.Vector2(a, b)));
  s.holes.push(new THREE.Path().absarc(x, z, r, 0, Math.PI * 2, true));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 32 });
  g.rotateX(Math.PI / 2); g.translate(0, y + 0.1, 0); // Form liegt in XY: y wird z, Dicke geht nach unten
  g.setIndex([...Array(g.getAttribute('position').count).keys()]); // Fugen mit Kästen brauchen einen Index
  return g;
}

function mergedMesh(geos: THREE.BufferGeometry[], mat: THREE.Material, name: string): THREE.Mesh | null {
  if (!geos.length) return null;
  const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  if (geos.length > 1) geos.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, mat);
  mesh.name = name;
  mesh.userData.ownGeometry = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Baut Boden, Decke, Wände, Fußleisten, Fenster und Rahmen eines Raums in Weltkoordinaten. */
export function buildRoomShell(def: RoomDef, openings: Opening[], mat: MatFn): RoomShell {
  const group = new THREE.Group();
  group.name = `room:${def.id}`;
  const colliders: Box[] = [];
  /** Wände und Decke halten das Licht auf: Sonne, Mond und Blitz kommen nur durch die Fenster herein. */
  const cast: THREE.BufferGeometry[] = [];
  const h = def.h ?? DEFAULT_ROOM_H;
  const T = WALL_T;
  const x0 = def.x, x1 = def.x + def.w, z0 = def.z, z1 = def.z + def.d;
  const owner = `room:${def.id}`;

  const floorGeos = [boxGeo(x0 - T, -0.1, z0 - T, x1 + T, 0, z1 + T)];
  const st = def.stairs;
  if (st) {
    // Stufen als massive Blöcke, oben ein Podest. Gelaufen wird auf einer gedachten Rampe (floorHeightIn).
    const alongZ = st.high === 'n' || st.high === 's';
    const len = alongZ ? def.d : def.w, run = len - st.topLanding - st.bottomLanding;
    const flip = st.high === 'n' || st.high === 'w';
    const block = (u0: number, u1: number, top: number) => {
      const a = flip ? len - u1 : u0, b = flip ? len - u0 : u1;
      floorGeos.push(alongZ ? boxGeo(x0, 0, z0 + a, x1, top, z0 + b) : boxGeo(x0 + a, 0, z0, x0 + b, top, z1));
    };
    for (let i = 0; i < st.steps; i++) block(st.bottomLanding + (run * i) / st.steps, st.bottomLanding + (run * (i + 1)) / st.steps + 0.001, (st.rise * (i + 1)) / st.steps);
    block(len - st.topLanding, len + T, st.rise);
  }
  const floor = mergedMesh(floorGeos, mat(def.floor ?? 'floor'), 'floor');
  if (floor) group.add(floor);
  if (!def.open) {
    const ceil = mergedMesh([def.deckenloch ? lochDecke(x0 - T, z0 - T, x1 + T, z1 + T, h, x0 + def.deckenloch.x, z0 + def.deckenloch.z, def.deckenloch.r) : boxGeo(x0 - T, h, z0 - T, x1 + T, h + 0.1, z1 + T)], mat(def.ceiling ?? 'ceiling'), 'ceiling');
    if (ceil) { group.add(ceil); cast.push(ceil.geometry.clone()); }
  }

  const trim: THREE.BufferGeometry[] = [];
  const panel: THREE.BufferGeometry[] = [];
  const panelH = def.open || def.wainscot === false ? 0 : typeof def.wainscot === 'number' ? def.wainscot : 0.9;
  const glass: THREE.BufferGeometry[] = [];
  const messing: THREE.BufferGeometry[] = [];
  /** Holzverkleidung mit Rahmen und Friesen, sonst nur Leisten auf Farbe oder Fliesen. */
  const fein = !GLATT.has(def.id) && !def.open, getaefelt = fein && !def.wainscotMaterial && panelH > 0;
  const rohbau = /ziegel|schalung/.test(muster(def.wall));
  const sides: Side[] = ['n', 'e', 's', 'w'];
  for (const side of sides) {
    const alongX = side === 'n' || side === 's';
    const uStart = alongX ? x0 - T : z0, uEnd = alongX ? x1 + T : z1;
    // Die Wandscheibe liegt außerhalb des Raumrechtecks. inner = Wandfläche zum Raum, outer = Wandmitte zum Nachbarn.
    const inner = side === 'n' ? z0 : side === 's' ? z1 : side === 'w' ? x0 : x1;
    const sign = side === 'n' || side === 'w' ? -1 : 1;
    const outer = inner + sign * T;
    const lo = Math.min(inner, outer), hi = Math.max(inner, outer);
    const mine = openings.filter((o) => o.side === side);
    const pieces = wallPieces(uStart, uEnd, h, mine);
    const hidden = def.walls?.[side]?.hidden === true;
    const geos: THREE.BufferGeometry[] = [];
    /** Punkt auf der Wandfläche: entlang der Wand, Höhe, Abstand in den Raum. */
    const ort = (u: number, y: number, t: number): [number, number, number] => alongX ? [u, y, inner - sign * t] : [inner - sign * t, y, u];
    if (fein && !hidden && !st && !rohbau && !mine.some((o) => o.y1 > h - 0.09)) trim.push(leiste(PROFIL.decke, alongX ? x0 : z0, alongX ? x1 : z1, (l, v, t) => ort(l, h - v, t)));
    for (const p of pieces) {
      if (!hidden) geos.push(alongX ? boxGeo(p.u0, p.y0, lo, p.u1, p.y1, hi) : boxGeo(lo, p.y0, p.u0, hi, p.y1, p.u1));
      colliders.push(alongX ? makeBox(p.u0, lo, p.u1, hi, p.y0, p.y1, 'wall', owner) : makeBox(lo, p.u0, hi, p.u1, p.y0, p.y1, 'wall', owner));
      // Unten Holzverkleidung bis 0,90 m, darüber eine Leiste, unten die Fußleiste (docs/art.md, Regel 3)
      if (!hidden && !st && p.y0 === 0) {
        const u0 = Math.max(p.u0, alongX ? x0 : z0), u1 = Math.min(p.u1, alongX ? x1 : z1);
        const slab = (list: THREE.BufferGeometry[], ya: number, yb: number, depth: number) => {
          const a = inner, b = inner - sign * depth;
          list.push(alongX ? boxGeo(u0, ya, Math.min(a, b), u1, yb, Math.max(a, b)) : boxGeo(Math.min(a, b), ya, u0, Math.max(a, b), yb, u1));
        };
        if (u1 > u0) {
          if (panelH > 0) {
            const top = Math.min(panelH, p.y1);
            slab(panel, 0.1, top, 0.012);
            if (p.y1 >= panelH + 0.05) { if (fein) trim.push(leiste(PROFIL.brust, u0, u1, (l, v, t) => ort(l, panelH + v, t))); else slab(trim, panelH, panelH + 0.05, 0.024); }
            if (getaefelt && top > 0.6 && u1 - u0 > 0.3) {
              // Rahmen vor den Brettern: oben und unten ein Fries, dazwischen Lisenen auf den Fugen der gemalten Bretter (0,8 m)
              slab(panel, 0.1, 0.17, 0.019); slab(panel, top - 0.09, top, 0.019);
              const lisene = (m: number, b: number): void => { const a = Math.max(u0, m - b), c = Math.min(u1, m + b); panel.push(alongX ? boxGeo(a, 0.17, Math.min(inner, inner - sign * 0.019), c, top - 0.09, Math.max(inner, inner - sign * 0.019)) : boxGeo(Math.min(inner, inner - sign * 0.019), 0.17, a, Math.max(inner, inner - sign * 0.019), top - 0.09, c)); };
              for (let k = Math.ceil((u0 + 0.16) / 0.8); k * 0.8 < u1 - 0.16; k++) lisene(k * 0.8, 0.03);
              lisene(u0, 0.05); lisene(u1, 0.05);
            }
          }
          if (p.y1 >= h - 1e-4 || panelH > 0) { if (fein) trim.push(leiste(PROFIL.sockel, u0, u1, (l, v, t) => ort(l, v, t))); else slab(trim, 0, 0.1, 0.025); }
        }
      }
    }
    const wallMat = mat(def.walls?.[side]?.material ?? def.wall ?? 'wall');
    const wall = mergedMesh(geos, wallMat, `wall:${side}`);
    if (wall) { group.add(wall); cast.push(wall.geometry.clone()); }

    for (const o of mine) {
      if (!o.passable) colliders.push(alongX ? makeBox(o.u0, lo, o.u1, hi, o.y0, o.y1, 'glass', owner) : makeBox(lo, o.u0, hi, o.u1, o.y0, o.y1, 'glass', owner));
      if (hidden) continue;
      if (o.glass) {
        const m = (lo + hi) / 2;
        glass.push(alongX ? boxGeo(o.u0, o.y0, m - 0.01, o.u1, o.y1, m + 0.01) : boxGeo(m - 0.01, o.y0, o.u0, m + 0.01, o.y1, o.u1));
      }
      // Laibung: vier dünne Bretter von der Wandmitte bis zur Wandfläche, davor die Bekleidung mit Profil
      const f0 = Math.min(outer, inner), f1 = Math.max(outer, inner), e = 0.012; // ragt etwas in die Öffnung, damit nichts flimmert
      const bar = (list: THREE.BufferGeometry[], u0: number, u1: number, ya: number, yb: number, a = f0, b = f1) => list.push(alongX ? boxGeo(u0, ya, a, u1, yb, b) : boxGeo(a, ya, u0, b, yb, u1));
      const fenster = o.kind === 'window';
      bar(trim, o.u0 - e, o.u0 + e, o.y0, o.y1); bar(trim, o.u1 - e, o.u1 + e, o.y0, o.y1); bar(trim, o.u0, o.u1, o.y1 - e, o.y1 + e);
      if (fenster) bar(trim, o.u0, o.u1, o.y0 - e, o.y0 + e);
      trim.push(...rahmenZug(PROFIL.bekleidung, o.u0, o.u1, o.y0, o.y1, ort, fenster));
      if (o.kind === 'door' && !o.ohneSchwelle) {
        // Schwelle aus Messing, jede Seite ihre Hälfte, mit zwei Riefen
        for (const [a, b, y] of [[0, 1, 0.005], [0.12, 0.3, 0.008], [0.5, 0.68, 0.008]] as const) bar(messing, o.u0 + e, o.u1 - e, o.y0, o.y0 + y, Math.min(outer + (inner - outer) * a, outer + (inner - outer) * b), Math.max(outer + (inner - outer) * a, outer + (inner - outer) * b));
      }
      if (o.aussen && !def.open) {
        const m = outer, z = (t: number): [number, number] => [Math.min(m, m - sign * t), Math.max(m, m - sign * t)], [r0, r1] = z(0.045), [s0, s1] = z(0.06), b = 0.045;
        for (const [ua, ub] of [[o.u0, o.u0 + b], [o.u1 - b, o.u1]]) bar(trim, ua, ub, o.y0, o.y1, r0, r1);
        for (const [ya, yb] of [[o.y0, o.y0 + b], [o.y1 - b, o.y1]]) bar(trim, o.u0, o.u1, ya, yb, r0, r1);
        const mitte = (o.u0 + o.u1) / 2;
        if (o.u1 - o.u0 > 1.5) {
          bar(trim, mitte - 0.035, mitte + 0.035, o.y0, o.y1, r0, r1);
          bar(trim, mitte - 0.012, mitte + 0.012, o.y0, o.y1, s0, s1);
          const y = o.y0 + (o.y1 - o.y0) * 0.45, [g0, g1] = z(0.075), [h0, h1] = [m - sign * 0.09, m - sign * 0.075].sort((p, q) => p - q);
          bar(messing, mitte - 0.014, mitte + 0.014, y - 0.04, y + 0.04, g0, g1); bar(messing, mitte - 0.008, mitte + 0.008, y - 0.1, y + 0.012, h0, h1);
        }
        // Fensterbank: ragt fünf Zentimeter vor, darunter eine Kehle
        const [w0, w1] = [m, inner - sign * 0.055].sort((p, q) => p - q);
        bar(trim, o.u0 - 0.09, o.u1 + 0.09, o.y0 - 0.02, o.y0 + 0.014, Math.min(inner, inner - sign * 0.055), Math.max(inner, inner - sign * 0.055));
        bar(trim, o.u0, o.u1, o.y0, o.y0 + 0.014, w0, w1);
      }
    }
  }
  const body = mergedMesh(cast, shadowOnly, 'shadow');
  if (body) { body.castShadow = true; body.receiveShadow = false; group.add(body); }
  const panelMesh = mergedMesh(panel, mat(def.wainscotMaterial ?? 'wainscot'), 'wainscot');
  if (panelMesh) group.add(panelMesh);
  const trimMesh = mergedMesh(trim, mat('trim'), 'trim');
  if (trimMesh) group.add(trimMesh);
  const messingMesh = mergedMesh(messing, mat({ color: 'sun', roughness: 0.42, metalness: 0.5, grime: 1.4 } as MaterialRef), 'messing');
  if (messingMesh) group.add(messingMesh);
  const glassMesh = mergedMesh(glass, mat('glass'), 'glass');
  if (glassMesh) group.add(glassMesh);
  const baseY = def.y ?? 0;
  if (baseY !== 0) {
    group.position.y = baseY;
    for (const c of colliders) { c.minY += baseY; c.maxY += baseY; }
  }
  return { group, colliders };
}
