import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bake, cyl, part, put, rbox } from '../build/shapes';
import type { MaterialRef } from '../core/defs';
import { stahl, type P3 } from './geraet';
import type { PropBuild } from './registry';

/**
 * Baukasten für Möbel und Lampen (docs/art.md, „Möbel und Lampen“): Nussbaum mit Messing, Polster mit Bauch und Keder,
 * gebogene Schalen, konische Beine, Schirme, die mit dem Raumlicht glimmen. Maße in Metern, +Z ist vorne.
 */
export const PI = Math.PI;
export const grad = THREE.MathUtils.degToRad;

export const nuss = (b: PropBuild): THREE.Material => b.m('wood');
/** Nussbaum mit waagerechter Maserung, für Platten und Zargen. */
export const nussQuer = (b: PropBuild): THREE.Material => b.m('woodQuer');
export const messing = (b: PropBuild): THREE.Material => b.m({ color: 'sun', roughness: 0.34, metalness: 0.85, grime: 0.7 } as never);
export const gummi = (b: PropBuild): THREE.Material => glatt(b, 'black', 0.8);
export const cord = (b: PropBuild, color: string): THREE.Material => b.m({ color, pattern: 'cord', patternInObjectSpace: true, roughness: 1, grime: 1.2 } as never);
export const stoff = (b: PropBuild, color: string, noppen = 'brown'): THREE.Material => b.m({ color, pattern: 'stoff', patternColor: noppen, patternInObjectSpace: true, roughness: 1, grime: 1.2 } as never);
export const leder = (b: PropBuild, color: string): THREE.Material => b.m({ color, pattern: 'leder', patternInObjectSpace: true, roughness: 0.42, grime: 1, bump: 0.5 } as never);
export const geflecht = (b: PropBuild): THREE.Material => b.m({ color: 'sun', pattern: 'geflecht', patternColor: 'ink', patternInObjectSpace: true, roughness: 0.7, grime: 1 } as never);
/** Lack, Schichtstoff, Emaille oder (über 0,6) stumpfe Pappe. Nur zwei Glanzstufen, denn jedes eigene Material kostet einen Zeichenaufruf. */
export const glatt = (b: PropBuild, color: string, roughness = 0.4): THREE.Material => b.m({ color, roughness: roughness < 0.6 ? 0.4 : 0.8, grime: 1.1 } as never);
export { stahl };

const mesh = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => new THREE.Mesh(g, m);
const v3 = (p: P3): THREE.Vector3 => new THREE.Vector3(...p);

/** Teilung einer Kante: zwei Schritte in jeder Rundung, dazwischen `n` gleiche Felder. */
function teilung(h: number, r: number, n: number, grob: boolean): number[] {
  const out = grob ? [-h, -h + r] : [-h, -h + r * 0.586, -h + r];
  for (let i = 1; i < n; i++) out.push(-h + r + ((2 * h - 2 * r) * i) / n);
  if (h - r > 1e-4) out.push(h - r);
  if (!grob) out.push(h - r * 0.586);
  out.push(h);
  return out;
}

const kissenCache = new Map<string, THREE.BufferGeometry>();
export interface KissenOptionen {
  /** Radius der Kanten. */
  r?: number;
  /** Wie weit sich die beiden großen Flächen wölben (Meter). */
  bauch?: number;
  /** Heftknöpfe auf der Vorderseite der dünnsten Achse, Lage von -1 bis 1. */
  knoepfe?: [number, number][];
  /** Felder je Fläche. Mehr nur, wenn Knöpfe Mulden brauchen. */
  fein?: number;
  /** Durchgesessen: Mulde in der oberen Fläche (Meter). */
  mulde?: number;
  /** Rundung in nur einem Schritt: ein Drittel der Dreiecke, für Reihen und kleine Teile. */
  grob?: boolean;
}
/** Polsterkörper mit runden Kanten und Bauch. Die dünnste Achse ist die Dicke. Ursprung in der Mitte. */
export function kissen(w: number, h: number, d: number, mat: THREE.Material, o: KissenOptionen = {}): THREE.Mesh {
  const size = [w, h, d], min = Math.min(w, h, d), dick = size.indexOf(min), r = Math.min(o.r ?? min * 0.32, min * 0.49), bauch = o.bauch ?? min * 0.14, n = o.fein ?? 3;
  const key = [w, h, d, r, bauch, n, o.mulde ?? 0, o.grob ? 1 : 0, JSON.stringify(o.knoepfe ?? 0)].join('|');
  let geo = kissenCache.get(key);
  if (!geo) {
    const c = size.map((s, i) => teilung(s / 2, r, i === dick ? 1 : n, !!o.grob)), pos: number[] = [], idx: number[] = [], p = [0, 0, 0];
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, start = pos.length / 3, nu = c[u].length, nv = c[v].length;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        p[ax] = (s * size[ax]) / 2; p[u] = c[u][i]; p[v] = c[v][j];
        const q = p.map((x, k) => THREE.MathUtils.clamp(x, -(size[k] / 2 - r), size[k] / 2 - r)), e = p.map((x, k) => x - q[k]), l = Math.hypot(...e) || 1;
        const out = q.map((x, k) => x + (e[k] / l) * r);
        // Bauch: große Flächen wölben sich, zu den Rändern hin auslaufend
        const [a1, a2] = [(dick + 1) % 3, (dick + 2) % 3], U = (out[a1] / size[a1]) * 2, V = (out[a2] / size[a2]) * 2, seite = Math.sign(out[dick]) * Math.min(1, Math.abs(out[dick]) / (size[dick] / 2));
        out[dick] += seite * bauch * (1 - U ** 4) * (1 - V ** 4);
        if (seite > 0) {
          if (o.mulde) out[dick] -= o.mulde * Math.exp(-(U * U + V * V) * 2.2);
          for (const [ku, kv] of o.knoepfe ?? []) out[dick] -= min * 0.27 * Math.exp(-((((U - ku) * size[a1]) / 2) ** 2 + (((V - kv) * size[a2]) / 2) ** 2) / 0.0028);
        }
        pos.push(...out);
      }
      for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = start + j * nu + i, b2 = a + 1, c2 = a + nu, d2 = c2 + 1; if (s > 0) idx.push(a, b2, d2, a, d2, c2); else idx.push(a, d2, b2, a, c2, d2); }
    }
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    geo = mergeVertices(geo, 1e-5); geo.computeVertexNormals();
    kissenCache.set(key, geo);
  }
  return mesh(geo, mat);
}

/** Geschlossene Schnur um ein abgerundetes Rechteck in der XZ-Ebene: Keder am Polster, Reling, Ring. */
export function keder(w: number, d: number, r: number, dicke: number, mat: THREE.Material, seg = 4): THREE.Mesh {
  const key = `k|${w}|${d}|${r}|${dicke}|${seg}`;
  let geo = kissenCache.get(key);
  if (!geo) {
    const pos: number[] = [], nor: number[] = [], idx: number[] = [], ring: [number, number, number][] = [];
    for (let e = 0; e < 4; e++) for (let k = 0; k <= seg; k++) { const a = (e + k / seg) * (PI / 2); ring.push([(e === 0 || e === 3 ? 1 : -1) * (w / 2 - r) + Math.cos(a) * r, (e < 2 ? 1 : -1) * (d / 2 - r) + Math.sin(a) * r, a]); }
    const K = 5;
    for (const [x, z, a] of ring) for (let k = 0; k < K; k++) { const t = (k / K) * PI * 2, nr = Math.cos(t), ny = Math.sin(t); nor.push(Math.cos(a) * nr, ny, Math.sin(a) * nr); pos.push(x + Math.cos(a) * nr * dicke, ny * dicke, z + Math.sin(a) * nr * dicke); }
    for (let i = 0; i < ring.length; i++) for (let k = 0; k < K; k++) { const j = (i + 1) % ring.length, l = (k + 1) % K; idx.push(i * K + k, i * K + l, j * K + k, j * K + k, i * K + l, j * K + l); }
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
    kissenCache.set(key, geo);
  }
  return mesh(geo, mat);
}

/** Sitzkissen mit Keder oben und unten. Ursprung in der Mitte. */
export function sitzkissen(parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, naht: THREE.Material, o: KissenOptionen = {}): THREE.Group {
  const g = put(parent, new THREE.Group()), r = o.r ?? h * 0.3;
  put(g, kissen(w, h, d, mat, { ...o, r }));
  for (const s of [-1, 1]) put(g, keder(w - r * 0.5, d - r * 0.5, r * 1.1, 0.006, naht), 0, s * (h / 2 - r * 0.18), 0);
  return g;
}

/** Profilstation einer Schale: Höhe, Tiefe, Breite und wie weit die Ränder nach vorn gezogen sind. */
export type Station = [y: number, z: number, w: number, kelle: number];
/** Gebogene Schale (Formholz, Kunststoff) entlang eines Profils. Die Sitzfläche liegt auf dem Profil, die Dicke geht nach hinten. */
export function schale(profil: Station[], dicke: number, mat: THREE.Material, laengs = 14, quer = 6): THREE.Mesh {
  const kurve = new THREE.CatmullRomCurve3(profil.map(([y, z]) => new THREE.Vector3(0, y, z))), pos: number[] = [], idx: number[] = [], N = quer + 1;
  const wert = (t: number, k: 2 | 3): number => { const f = t * (profil.length - 1), i = Math.min(profil.length - 2, Math.floor(f)), q = f - i, s = q * q * (3 - 2 * q); return profil[i][k] * (1 - s) + profil[i + 1][k] * s; };
  for (const seite of [0, 1]) for (let i = 0; i <= laengs; i++) {
    const t = i / laengs, p = kurve.getPoint(t), n = kurve.getTangent(t), ny = -n.z, nz = n.y; // Normale zur Sitzseite
    const w = wert(t, 2), kelle = wert(t, 3);
    for (let j = 0; j < N; j++) { const u = (j / quer) * 2 - 1, lift = kelle * u * u * u * u - seite * dicke; pos.push((u * w) / 2, p.y + ny * lift, p.z + nz * lift); }
  }
  const M = (laengs + 1) * N, quad = (a: number, b: number, c: number, d: number): void => { idx.push(a, b, c, b, d, c); };
  for (let i = 0; i < laengs; i++) for (let j = 0; j < quer; j++) { const a = i * N + j; quad(a, a + 1, a + N, a + N + 1); quad(M + a + 1, M + a, M + a + N + 1, M + a + N); }
  // Kanten schließen, mit eigenen Ecken, damit sie scharf bleiben
  const kante = (liste: number[], um: boolean): void => {
    const s = pos.length / 3;
    for (const k of liste) for (const m of [k, k + M]) pos.push(pos[m * 3], pos[m * 3 + 1], pos[m * 3 + 2]);
    for (let i = 0; i < liste.length - 1; i++) { const a = s + i * 2; if (um) quad(a, a + 2, a + 1, a + 3); else quad(a, a + 1, a + 2, a + 3); }
  };
  const reihe = (n: number, f: (i: number) => number): number[] => Array.from({ length: n }, (_, i) => f(i));
  kante(reihe(N, (j) => j), false); kante(reihe(N, (j) => laengs * N + j), true);
  kante(reihe(laengs + 1, (i) => i * N), true); kante(reihe(laengs + 1, (i) => i * N + quer), false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return mesh(g, mat);
}

/** Rohr oder Stab zwischen zwei Punkten, auf Wunsch konisch. */
export function stab(parent: THREE.Object3D, a: P3, c: P3, r: number, mat: THREE.Material, r2 = r, seg = 8): THREE.Mesh {
  const p = v3(a), q = v3(c), dir = q.clone().sub(p), m = put(parent, cyl(r2, r, dir.length(), mat, seg), (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}
/** Gebogenes Rohr durch Punkte, Ecken mit Radius `bogen` gerundet. */
export function rohr(parent: THREE.Object3D, pts: P3[], r: number, mat: THREE.Material, bogen = 0.05, seg = 7): THREE.Mesh {
  const path = new THREE.CurvePath<THREE.Vector3>(), P = pts.map(v3);
  let from = P[0];
  for (let i = 1; i < P.length; i++) {
    if (i === P.length - 1) { path.add(new THREE.LineCurve3(from, P[i])); break; }
    const k = Math.min(bogen, P[i].distanceTo(P[i - 1]) * 0.49, P[i].distanceTo(P[i + 1]) * 0.49), a = P[i].clone().lerp(P[i - 1], k / P[i].distanceTo(P[i - 1])), e = P[i].clone().lerp(P[i + 1], k / P[i].distanceTo(P[i + 1]));
    path.add(new THREE.LineCurve3(from, a)); path.add(new THREE.QuadraticBezierCurve3(a, P[i], e)); from = e;
  }
  // Eigene Punkte statt gleicher Abstände: gerade Stücke brauchen keine Teilung
  const punkte: THREE.Vector3[] = [];
  path.curves.forEach((c, i) => { const n = c instanceof THREE.LineCurve3 ? 1 : 4; for (let k = i ? 1 : 0; k <= n; k++) punkte.push(c.getPoint(k / n)); });
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], tang = punkte.map((p, i) => (punkte[i + 1] ?? p).clone().sub(punkte[i - 1] ?? p).normalize());
  let n = new THREE.Vector3(0.31, 0.2, 0.93).cross(tang[0]).normalize();
  punkte.forEach((p, i) => {
    n = n.sub(tang[i].clone().multiplyScalar(n.dot(tang[i]))).normalize();
    const m = tang[i].clone().cross(n);
    for (let k = 0; k < seg; k++) { const a = (k / seg) * PI * 2, d = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(m, Math.sin(a)); nor.push(d.x, d.y, d.z); pos.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); }
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * seg + k, e = (i - 1) * seg + ((k + 1) % seg); idx.push(a, e, a + seg, e, e + seg, a + seg); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return put(parent, mesh(g, mat));
}

/** Konisches Holzbein mit Messingschuh, von oben nach unten. */
export function bein(b: PropBuild, parent: THREE.Object3D, oben: P3, unten: P3, r = 0.024, schuh = true): void {
  const o = v3(oben), u = v3(unten), k = schuh ? o.clone().lerp(u, 0.8) : u, rk = r * 0.62;
  stab(parent, k.toArray() as P3, oben, rk, nuss(b), r, 10);
  if (schuh) stab(parent, unten, k.toArray() as P3, r * 0.5, messing(b), rk + 0.0015, 10);
}

/** Drehkörper aus [Radius, Höhe], Achse nach oben. `falten` legt Plissee in den Mantel. */
export function dreh(parent: THREE.Object3D, profil: [number, number][], mat: THREE.Material, x = 0, y = 0, z = 0, seg = 20, falten = 0): THREE.Mesh {
  const g = new THREE.LatheGeometry(profil.map(([r, h]) => new THREE.Vector2(r, h)), falten ? falten * 2 : seg);
  if (falten) {
    const p = g.getAttribute('position'), je = profil.length;
    for (let i = 0; i < p.count; i++) if (Math.floor(i / je) % 2) { p.setX(i, p.getX(i) * 0.955); p.setZ(i, p.getZ(i) * 0.955); }
    g.computeVertexNormals();
  }
  return put(parent, mesh(g, mat), x, y, z);
}
/** Runde Scheibe oder Rolle, `vorn` legt die Achse nach +Z. */
export function rund(parent: THREE.Object3D, r: number, h: number, mat: THREE.Material, x: number, y: number, z: number, vorn = false, seg = 12): THREE.Mesh {
  return put(parent, cyl(r, r, h, mat, seg), x, y, z, vorn ? PI / 2 : 0);
}
/** Muschelgriff aus Messing vor einer Schublade. */
export function griff(b: PropBuild, parent: THREE.Object3D, x: number, y: number, z: number, w = 0.09): void {
  const m = messing(b);
  put(parent, rbox(w, 0.012, 0.022, m, 0), x, y, z + 0.011); put(parent, rbox(w, 0.026, 0.004, m, 0), x, y - 0.012, z + 0.021);
}

/**
 * Leuchtendes Teil (Schirm, Glas, Röhre), das mit dem Raumlicht an- und ausgeht. Alle Teile mit demselben Paar werden ein Stück.
 * `an` leuchtet, `aus` ist dieselbe Fläche ohne Strom.
 */
export function schein(b: PropBuild, parent: THREE.Object3D, an: MaterialRef, aus: MaterialRef, make: (m: THREE.Material, g: THREE.Object3D) => void): THREE.Group {
  const key = JSON.stringify([an, aus]), alle = (parent.userData.scheine ??= {}) as Record<string, THREE.Group>, on = b.m(an);
  let g = alle[key];
  if (!g) {
    g = alle[key] = put(parent, part('schein'));
    const halter = g, off = b.m(aus);
    let war: boolean | null = null;
    b.onUpdate(() => {
      if (war === null) bake(halter);
      const l = b.ctx.roomLightsOn(b.roomId);
      if (l === war) return;
      war = l;
      halter.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material === on || m.material === off)) m.material = l ? on : off; });
    });
  }
  make(on, g);
  return g;
}
/** Paar aus an und aus für einen farbigen Schirm oder Glas. */
export const schirmPaar = (color: string, stark = 0.85, mehr: Record<string, unknown> = {}): [MaterialRef, MaterialRef] => [
  { color, emissive: color, emissiveIntensity: stark, dimWithLamps: true, grime: 0.4, doubleSided: true, roughness: 0.9, ...mehr } as never,
  { color, grime: 0.9, doubleSided: true, roughness: 0.9, ...mehr } as never,
];
