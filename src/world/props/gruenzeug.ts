import * as THREE from 'three';
import { put, rbox } from '../build/shapes';
import { istGruen } from '../build/gruen';
import { registerProp, type PropBuild } from './registry';
import { dreh, glatt, messing, nuss, PI, rund, stab } from './moebelbau';

/** Zimmerpflanzen: Fensterblatt, Gummibaum, Bogenhanf, Palme, dazu Töpfe aus glasierter Keramik. */

// ---- Blätter: ein gebogenes Blatt mit Mittelrippe, einmal je Form angelegt
const leafCache = new Map<string, THREE.BufferGeometry>();
/** Blatt entlang +Z, Ansatz im Ursprung. bend biegt die Spitze nach unten, fold knickt es an der Mittelrippe. */
function leafGeo(len: number, w: number, bend: number, fold = 0.25): THREE.BufferGeometry {
  const key = `${len.toFixed(2)}|${w.toFixed(2)}|${bend.toFixed(2)}|${fold}`;
  let g = leafCache.get(key);
  if (!g) {
    g = new THREE.PlaneGeometry(1, 1, 2, 4);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const side = p.getX(i) * 2, t = p.getY(i) + 0.5;
      const half = (w / 2) * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94) ** 0.75);
      p.setXYZ(i, side * half, -bend * len * t * t + Math.abs(side) * half * fold, t * len * (1 - bend * 0.25 * t));
    }
    g.computeVertexNormals();
    leafCache.set(key, g);
  }
  return g;
}
const leafMat = (b: PropBuild, i: number) => b.m({ color: i % 3 === 0 ? 'mint' : 'laub', pattern: 'none', grime: 0.9, doubleSided: true, roughness: 0.55 } as never);
export function leaf(b: PropBuild, parent: THREE.Object3D, i: number, len: number, w: number, bend: number, x: number, y: number, z: number, yaw: number, lift: number): void {
  const holder = put(parent, new THREE.Group(), x, y, z, 0, yaw, 0);
  put(holder, new THREE.Mesh(leafGeo(len, w, bend), leafMat(b, i)), 0, 0, 0, -lift).castShadow = true;
}

/** Fensterblatt: Herzform mit Einschnitten, die Lappen hängen einzeln leicht durch. Ansatz im Ursprung, Spitze nach +Z. */
let fensterblatt: THREE.BufferGeometry | null = null;
function fensterGeo(): THREE.BufferGeometry {
  if (fensterblatt) return fensterblatt;
  const pos: number[] = [], idx: number[] = [], n = 6;
  const rand = (t: number): number => 0.5 * Math.sin(PI * Math.min(1, 0.16 + t * 0.84) ** 0.9) + 0.02;
  const hoehe = (x: number, z: number): number => -0.34 * z * z - 0.5 * x * x + Math.abs(x) * 0.16;
  const p = (x: number, z: number, tief = 0): number => { pos.push(x, hoehe(x, z) - tief, z); return pos.length / 3 - 1; };
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    // Lappen i: am Mittelnerv breit angewachsen, außen durch einen Schlitz vom nächsten getrennt und schräg nach vorn gezogen
    const t0 = i / n, t1 = (i + 1) / n, luft = i < n - 1 ? 0.3 / n : 0, vor = 0.12 * (1 - t0), hinten = i === 0 ? -0.14 : 0;
    const a = p(0, t0), b = p(0, t1), a2 = p(s * rand(t0) * 0.45, t0 + vor * 0.45 + hinten * 0.5), b2 = p(s * rand(t1) * 0.45, t1 + vor * 0.45 - luft * 0.25);
    const m = (t0 + t1) / 2, a3 = p(s * rand(t0) * 0.96, Math.min(1.04, t0 + vor + hinten), 0.03), b3 = p(s * rand(t1) * 0.92, Math.min(1.04, t1 + vor - luft), 0.03), sp = p(s * rand(m) * 1.07, Math.min(1.05, m + vor), 0.06);
    const q = (...e: number[]): void => { if (s > 0) idx.push(...e); else idx.push(e[0], e[2], e[1]); };
    q(a, b, a2); q(b, b2, a2); q(a2, b2, a3); q(b2, b3, a3); q(a3, b3, sp);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return (fensterblatt = g);
}
/** Schwertblatt des Bogenhanfs, wächst nach oben und dreht sich dabei. */
function schwert(h: number, w: number, dreh0: number, neig: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 2, 6), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const s = p.getX(i) * 2, t = p.getY(i) + 0.5, b = (w / 2) * (t > 0.7 ? 1 - ((t - 0.7) / 0.3) ** 1.6 : 0.62 + 0.38 * Math.sin((t / 0.7) * PI * 0.5)), a = dreh0 + t * 1.1; p.setXYZ(i, Math.cos(a) * s * b, t * h, Math.sin(a) * s * b + neig * t * t * h + (1 - Math.abs(s)) * 0.012); }
  g.computeVertexNormals();
  return g;
}

/** Topf mit Erde, Rand auf 0,325 mal s. Je Pflanze andere Machart. */
function topf(b: PropBuild, s: number, farbe: string, art: number): void {
  const g = b.group, erde = b.m({ color: 'black', roughness: 1, grime: 1.6 } as never);
  if (farbe === 'wood') {
    // Kübel aus Dauben mit Eisenreifen
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * PI * 2; put(g, rbox(0.105 * s, 0.31 * s, 0.022 * s, nuss(b), 0), Math.sin(a) * 0.185 * s, 0.17 * s, Math.cos(a) * 0.185 * s, 0, a, 0); }
    for (const y of [0.09, 0.255]) dreh(g, [[0.2 * s, 0], [0.206 * s, 0], [0.206 * s, 0.022 * s], [0.2 * s, 0.022 * s]], glatt(b, 'black', 0.8), 0, y * s, 0, 24);
  } else if (art === 0) {
    // Schale im Nussbaumgestell
    dreh(g, [[0, 0.13], [0.1, 0.132], [0.16, 0.16], [0.19, 0.22], [0.196, 0.3], [0.204, 0.322], [0.198, 0.335], [0.184, 0.326]].map(([r, h]) => [r * s, h * s] as [number, number]), glatt(b, farbe), 0, 0, 0, 24);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.3, c = Math.cos(a), q = Math.sin(a); stab(g, [c * 0.215 * s, 0, q * 0.215 * s], [c * 0.198 * s, 0.25 * s, q * 0.198 * s], 0.009 * s, nuss(b), 0.013 * s); stab(g, [0, 0.12 * s, 0], [c * 0.205 * s, 0.12 * s, q * 0.205 * s], 0.008 * s, nuss(b), 0.008 * s, 6); }
  } else {
    // Übertopf mit umlaufenden Rillen auf Untersetzer
    const prof: [number, number][] = [[0, 0.01], [0.135, 0.01]];
    for (let i = 0; i < 6; i++) { const y = 0.03 + i * 0.043, r = 0.15 + i * 0.008; prof.push([r, y], [r + 0.008, y + 0.02], [r, y + 0.04]); }
    prof.push([0.2, 0.295], [0.212, 0.305], [0.212, 0.332], [0.198, 0.336], [0.186, 0.326]);
    dreh(g, prof.map(([r, h]) => [r * s, h * s] as [number, number]), glatt(b, farbe), 0, 0, 0, 24);
    dreh(g, [[0, 0.004], [0.17, 0.004], [0.2, 0.012], [0.206, 0.024], [0.198, 0.024], [0.18, 0.012], [0, 0.012]].map(([r, h]) => [r * s, h * s] as [number, number]), art === 1 ? glatt(b, 'brown') : messing(b), 0, 0, 0, 24);
  }
  rund(g, 0.19 * s, 0.01, erde, 0, 0.318 * s, 0, false, 18);
}

registerProp('pflanze', (b) => {
  /** params: size, pot, kind ('palme' | 'monstera' | 'gummibaum' | 'bogenhanf' | 'busch'). `busch` heißt: im Haus sucht sich jede Pflanze ihre Art selbst. */
  const s = b.p('size', 1), pot = b.p<string>('pot', 'orange'), g = b.group;
  let seed = 3; for (const c of b.id) seed = (seed * 31 + c.charCodeAt(0)) % 2147483647;
  const wahl = seed % 3, rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let kind = b.p<string>('kind', 'busch');
  if (kind === 'busch') kind = pot === 'wood' ? 'gummibaum' : ['monstera', 'gummibaum', 'bogenhanf'][wahl];
  topf(b, s, pot, kind === 'palme' ? 1 : (seed >> 3) % 3);
  const gruen = leafMat(b, 1), ast = b.m({ color: 'laub', roughness: 0.7 } as never);
  if (kind === 'palme') {
    // Zimmerpalme: Stamm aus Blattnarben, überhängende Wedel aus einzelnen Fiedern
    const rinde = nuss(b);
    for (let i = 0; i < 11; i++) dreh(g, [[(0.034 - i * 0.0008) * s, 0], [(0.044 - i * 0.001) * s, 0.06 * s], [(0.03 - i * 0.0008) * s, 0.075 * s]], rinde, Math.sin(i * 0.32) * 0.014 * s, (0.31 + i * 0.07) * s, 0, 8);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * PI * 2 + rnd() * 0.4, lift = i < 3 ? 1.15 : 0.25 + rnd() * 0.75, len = (0.6 + rnd() * 0.2) * s, frond = put(g, new THREE.Group(), 0, 1.09 * s, 0, 0, a, 0), n = 9;
      for (let k = 1; k <= n; k++) {
        const t = k / n, z = t * len * 0.95, y = (lift * t - 1.05 * t * t) * len, fl = (0.25 - Math.abs(t - 0.45) * 0.24) * s;
        for (const side of [-1, 1]) leaf(b, frond, i, fl, 0.034 * s, 0.5, 0, y, z, side * (1.15 - t * 0.55), 0.1 - t * 0.5);
        const t0 = (k - 1) / n; stab(frond, [0, (lift * t0 - 1.05 * t0 * t0) * len, t0 * len * 0.95], [0, y, z], 0.006 * s, ast, 0.004 * s, 4);
      }
    }
  } else if (kind === 'monstera') {
    // Fensterblatt: lange Stiele aus der Mitte, große geschlitzte Blätter, eine Kletterstange
    rund(g, 0.02 * s, 0.75 * s, b.m({ color: 'brown', roughness: 1, grime: 1.5 } as never), 0, 0.68 * s, 0, false, 8);
    const n = 13;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), a = i * 2.4 + rnd() * 0.3, y0 = (0.34 + t * 0.62) * s, out = (0.2 + rnd() * 0.12 - t * 0.09) * s, y1 = y0 + (0.12 + rnd() * 0.12) * s, gr = (0.3 - t * 0.1 + rnd() * 0.04) * s, c = Math.cos(a), q = Math.sin(a);
      stab(g, [0, y0 - 0.06 * s, 0], [q * out, y1, c * out], 0.007 * s, ast, 0.005 * s, 5);
      const h = put(g, new THREE.Group(), q * out, y1, c * out, 0, a, 0), m = put(h, new THREE.Mesh(fensterGeo(), leafMat(b, i % 5 ? 1 : 0)), 0, 0, 0, 0.3 + rnd() * 0.45, 0, (rnd() - 0.5) * 0.5); m.scale.set(gr, gr, gr);
    }
  } else if (kind === 'bogenhanf') {
    const saum = b.m({ color: 'sun', roughness: 0.6, doubleSided: true, grime: 0.8 } as never);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4, r = 0.028 * Math.sqrt(i) * s, h = (0.95 - i * 0.03 + rnd() * 0.16) * s, w = (0.075 + rnd() * 0.02) * s, d = rnd() * 3, ng = 0.06 + i * 0.011;
      const halter = put(g, new THREE.Group(), Math.sin(a) * r, 0.31 * s, Math.cos(a) * r, 0, a, 0);
      put(halter, new THREE.Mesh(schwert(h, w, d, ng), saum)); const innen = schwert(h * 0.985, w * 0.74, d, ng);
      for (const v of [-0.0022, 0.0022]) put(halter, new THREE.Mesh(innen, gruen), Math.sin(d + 0.55) * -v, 0, Math.cos(d + 0.55) * v);
    }
  } else {
    // Gummibaum: mehrere Triebe, große Blätter im Wechsel, rote Blattscheiden an den Spitzen
    for (let st = 0; st < 5; st++) {
      const a = st * 1.3 + rnd(), out = st ? 0.09 + rnd() * 0.05 : 0, top = (st ? 0.75 + rnd() * 0.3 : 1.15) * s;
      const x0 = Math.cos(a) * out * 0.5 * s, z0 = Math.sin(a) * out * 0.5 * s, x1 = Math.cos(a) * out * 2.2 * s, z1 = Math.sin(a) * out * 2.2 * s, n = Math.round((top / s - 0.4) / 0.05);
      stab(g, [x0, 0.3 * s, z0], [x1, top, z1], 0.013 * s, b.m({ color: 'brown', roughness: 1, grime: 1.5 } as never), 0.007 * s, 6);
      stab(g, [x1, top, z1], [x1 * 1.05, top + 0.07 * s, z1 * 1.05], 0.006 * s, glatt(b, 'coral'), 0.0015 * s, 5);
      for (let k = 0; k <= n; k++) { const t = 0.15 + (0.85 * k) / n; leaf(b, g, st + k, (0.23 + rnd() * 0.08) * s, 0.135 * s, 0.25 + rnd() * 0.35, x0 + (x1 - x0) * t, 0.3 * s + (top - 0.3 * s) * t, z0 + (z1 - z0) * t, k * 2.4 + st, k === n ? 1.2 : 0.55 - rnd() * 0.5); }
    }
  }
  istGruen(g, 0.22 * s);
  b.collide(0.42 * s, 0.42 * s, 1.2 * s);
});

