import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Oberflächen der Kulisse. Das Muster rechnet der Shader aus der Lage im Raum (material.ts), es braucht weder Texturen noch weitere Zeichenaufrufe. */
export const ART = {
  glatt: 0, putz: 1, klinker: 2, pfanne: 3, asphalt: 4, lack: 5, hecke: 6, holz: 7, chrom: 8, rippen: 9, platten: 10, kies: 11, glas: 12, acker: 13, wald: 14, beton: 15,
} as const;
export type Art = (typeof ART)[keyof typeof ART];

export function fromTris(p: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return g;
}

export const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6).toNonIndexed(),
  cyl10: new THREE.CylinderGeometry(0.5, 0.5, 1, 10).toNonIndexed(),
  cyl20: new THREE.CylinderGeometry(0.5, 0.5, 1, 20).toNonIndexed(),
  taper: new THREE.CylinderGeometry(0.3, 0.5, 1, 6).toNonIndexed(),
  taper10: new THREE.CylinderGeometry(0.3, 0.5, 1, 10).toNonIndexed(),
  cone: new THREE.ConeGeometry(0.5, 1, 7).toNonIndexed(),
  pyramid: new THREE.ConeGeometry(0.7071, 1, 4, 1, false, Math.PI / 4).toNonIndexed(),
  blob: new THREE.IcosahedronGeometry(0.5, 1),
  blobLow: new THREE.IcosahedronGeometry(0.5, 0),
  ball: new THREE.SphereGeometry(0.5, 12, 8).toNonIndexed(),
  dome: new THREE.SphereGeometry(0.5, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(),
  quad: new THREE.PlaneGeometry(1, 1).toNonIndexed(),
  disc: new THREE.CircleGeometry(0.5, 14).toNonIndexed(),
  roof: fromTris([-0.5, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5, -0.5, 0, 0.5, 0, 1, -0.5, -0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0.5, 0, -0.5, 0, 1, 0.5, 0.5, 0, 0.5]),
  gables: fromTris([-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5, 0, 1, -0.5]),
};

export interface Place { x?: number; y?: number; z?: number; sx?: number; sy?: number; sz?: number; rx?: number; ry?: number; rz?: number; flip?: boolean; /** Weiche Normalen der Vorlage statt harter Facetten. */ weich?: boolean }
export interface Range { start: number; count: number }

/** Sammelt Dreiecke mit Farbe und Oberfläche pro Eckpunkt. Alles landet am Ende in einer Geometrie. */
export class Mesher {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  readonly arten: number[] = [];
  /** Für Scheiben: Lage auf der Scheibe und Zufallszahl (negativ: keine Fensterscheibe). */
  readonly scheibe: number[] = [];
  /** Oberfläche der nächsten Teile, siehe `mit`. */
  art: Art = ART.glatt;
  seed = -1;
  private frames: THREE.Matrix4[] = [new THREE.Matrix4()];
  private readonly m = new THREE.Matrix4();
  private readonly nm = new THREE.Matrix3();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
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

  /** Oberfläche für alles, was in fn gebaut wird. */
  mit(art: Art, fn: () => void): void { const old = this.art; this.art = art; fn(); this.art = old; }

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: Place = {}): Range {
    this.e.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ');
    this.q.setFromEuler(this.e);
    this.m.compose(this.v.set(p.x ?? 0, p.y ?? 0, p.z ?? 0), this.q, this.s.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1));
    this.m.premultiply(this.frames[this.frames.length - 1]);
    this.nm.getNormalMatrix(this.m);
    const a = geo.getAttribute('position'), na = p.weich ? geo.getAttribute('normal') : undefined, uv = this.seed >= 0 ? geo.getAttribute('uv') : undefined;
    const idx = geo.getIndex();
    const n = idx ? idx.count : a.count;
    const start = this.pos.length / 3;
    this.c.set(color);
    const order = p.flip ? [0, 2, 1] : [0, 1, 2], [A, B, C] = this.tri;
    for (let t = 0; t < n; t += 3) {
      const ids = order.map((o) => (idx ? idx.getX(t + o) : t + o));
      ids.forEach((i, k) => this.tri[k].fromBufferAttribute(a, i).applyMatrix4(this.m));
      const fx = (B.y - A.y) * (C.z - A.z) - (B.z - A.z) * (C.y - A.y), fy = (B.z - A.z) * (C.x - A.x) - (B.x - A.x) * (C.z - A.z), fz = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
      const l = Math.hypot(fx, fy, fz) || 1;
      if (fy / l < -0.99 && A.y < 0.06 && A.y > -0.5) continue; // Unterseiten am Boden sieht niemand
      ids.forEach((i, k) => {
        const T = this.tri[k];
        this.pos.push(T.x, T.y, T.z);
        if (na) { this.v.fromBufferAttribute(na, i).applyMatrix3(this.nm).normalize(); this.nor.push(this.v.x, this.v.y, this.v.z); } else this.nor.push(fx / l, fy / l, fz / l);
        this.col.push(this.c.r, this.c.g, this.c.b);
        this.arten.push(this.art);
        this.scheibe.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, this.seed);
      });
    }
    return { start, count: this.pos.length / 3 - start };
  }

  /** Quader, Ursprung unten in der Mitte. */
  box(color: THREE.ColorRepresentation, x: number, y0: number, z: number, w: number, h: number, d: number, ry = 0): Range {
    return this.add(UNIT.box, color, { x, y: y0 + h / 2, z, sx: w, sy: h, sz: d, ry });
  }

  /** Senkrechte Fläche, die nach +Z zeigt (lokal). */
  panel(color: THREE.ColorRepresentation, x: number, y: number, z: number, w: number, h: number, ry = 0): Range {
    return this.add(UNIT.quad, color, { x, y, z, sx: w, sy: h, ry });
  }

  /** Rundstab zwischen zwei Punkten. */
  stab(color: THREE.ColorRepresentation, a: [number, number, number], b: [number, number, number], r: number, geo = UNIT.cyl6): Range {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
    return this.add(geo, color, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, sx: r * 2, sy: l, sz: r * 2, ry: Math.atan2(d.x, d.z), rx: Math.acos(d.y / l), weich: true });
  }

  /** Rohr durch mehrere Punkte. */
  rohr(color: THREE.ColorRepresentation, pts: [number, number, number][], r: number, seg = 10, rund = 7): Range {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rund);
    const out = this.add(g, color, { weich: true });
    g.dispose();
    return out;
  }

  get triangles(): number { return this.pos.length / 9; }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('art', new THREE.Float32BufferAttribute(this.arten, 1));
    if (this.scheibe.some((v, i) => i % 3 === 2 && v >= 0)) g.setAttribute('scheibe', new THREE.Float32BufferAttribute(this.scheibe, 3));
    g.computeBoundingSphere();
    return g;
  }
}

/** Seitenriss (Länge, Höhe) auf die Breite `w` aufziehen, Kanten gerundet, Mitte bei x = 0. Länge liegt auf Z. `form` verzieht danach jeden Punkt. */
export function profil(shape: THREE.Shape, w: number, fase: number, form?: (v: THREE.Vector3) => void, crease = 0.6, seg = 8): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: w - 2 * fase, bevelEnabled: fase > 0, bevelSize: fase, bevelThickness: fase, bevelSegments: 2, curveSegments: seg });
  g.translate(0, 0, -(w - 2 * fase) / 2);
  g.rotateY(-Math.PI / 2); // Länge von X auf Z
  if (form) {
    const p = g.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); form(v); p.setXYZ(i, v.x, v.y, v.z); }
  }
  g.deleteAttribute('uv');
  const out = toCreasedNormals(g, crease);
  g.dispose();
  return out;
}
