import * as THREE from 'three';

/**
 * Baumkronen der Umgebung (surroundings.ts). Jede Art wird zweimal gebaut, nah und fern, und dann nur noch vervielfältigt (InstancedMesh).
 * Eine Krone ist ein dunkler Kern aus verbeulten Ballen mit Blattbüscheln darauf. Die Normalen zeigen von der Kronenmitte weg:
 * So liegt weiches Licht auf der ganzen Krone, statt dass man die einzelnen Flächen sieht. Stämme bleiben in der Kulisse.
 */
export type TreeKind = 'laub' | 'tanne' | 'birke' | 'pappel';
export interface TreeSpec { x: number; z: number; kind: TreeKind; s: number }
/** So weit reicht die Krone höchstens vom Stamm weg (mal s). Die Geometrie wird darauf begrenzt. */
export const CROWN: Record<TreeKind, number> = { laub: 2.8, tanne: 1.7, birke: 1.6, pappel: 1.6 };

type V3 = [number, number, number];
type Rnd = () => number;

class Crown {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  private readonly c = new THREE.Color();
  constructor(private readonly mid: V3, private readonly squash: number, private readonly reach: number) {}

  /** Ein Dreieck. Licht von der Kronenmitte aus, unten und innen dunkler. `both`: auch von hinten sichtbar. */
  tri(a: V3, b: V3, c: V3, color: string, light: number, both = false): void {
    this.c.set(color);
    for (const order of both ? [[a, b, c], [a, c, b]] : [[a, b, c]]) for (const p of order) {
      const r = Math.hypot(p[0], p[2]), k = r > this.reach ? this.reach / r : 1;
      this.pos.push(p[0] * k, p[1], p[2] * k);
      const nx = p[0] - this.mid[0], ny = (p[1] - this.mid[1]) * this.squash + 0.35, nz = p[2] - this.mid[2], l = Math.hypot(nx, ny, nz) || 1;
      this.nor.push(nx / l, ny / l, nz / l);
      const shade = light * (0.62 + 0.38 * Math.min(1, Math.max(0, 0.5 + (ny / l) * 0.8)));
      this.col.push(this.c.r * shade, this.c.g * shade, this.c.b * shade);
    }
  }

  /** Verbeulter Ballen. */
  ball(at: V3, size: V3, color: string, light: number, detail: number, r: Rnd): void {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.getAttribute('position'), seed = r() * 50;
    const v = (i: number): V3 => {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const bump = 1 + 0.13 * Math.sin(x * 4.1 + seed) * Math.sin(y * 3.7 + seed * 1.7) + 0.09 * Math.sin(z * 6.3 + seed * 0.6);
      return [at[0] + x * size[0] * bump, at[1] + y * size[1] * bump, at[2] + z * size[2] * bump];
    };
    for (let i = 0; i < p.count; i += 3) this.tri(v(i), v(i + 1), v(i + 2), color, light);
    g.dispose();
  }

  /** Blattbüschel: ein geknickter, spitzer Fetzen, der von der Oberfläche absteht. `hang`: Zug nach unten (Birke) oder oben (Pappel). */
  tuft(at: V3, out: V3, size: number, color: string, light: number, hang: number, r: Rnd): void {
    const a = r() * 6.283, tilt = 0.35 + r() * 0.5;
    const side: V3 = [Math.cos(a), (r() - 0.5) * 0.9, Math.sin(a)];
    const tip: V3 = [at[0] + out[0] * size * tilt + side[2] * size * 0.55, at[1] + (out[1] * tilt + hang) * size, at[2] + out[2] * size * tilt - side[0] * size * 0.55];
    const w = size * (0.34 + r() * 0.2);
    const l: V3 = [at[0] - side[0] * w, at[1] - side[1] * w, at[2] - side[2] * w], q: V3 = [at[0] + side[0] * w, at[1] + side[1] * w, at[2] + side[2] * w];
    const back: V3 = [at[0] - side[2] * size * 0.4, at[1] - hang * size * 0.3 + (r() - 0.5) * size * 0.4, at[2] + side[0] * size * 0.4];
    this.tri(l, q, tip, color, light, true);
    this.tri(q, l, back, color, light * 0.88, true);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

interface Ball { at: V3; size: V3 }

/** Büschel gleichmäßig über alle Ballen verteilen, große bekommen mehr. */
function leaves(c: Crown, balls: Ball[], n: number, size: number, colors: string[], hang: number, r: Rnd): void {
  const area = balls.map((b) => b.size[0] * b.size[1]), sum = area.reduce((a, b) => a + b, 0);
  balls.forEach((b, i) => {
    const count = Math.round((n * area[i]) / sum);
    for (let k = 0; k < count; k++) {
      const y = 1 - (2 * (k + 0.5)) / count, q = Math.sqrt(1 - y * y), a = k * 2.39996 + r() * 0.6;
      const out: V3 = [Math.cos(a) * q, y, Math.sin(a) * q], d = 0.9 + r() * 0.16;
      c.tuft([b.at[0] + out[0] * b.size[0] * d, b.at[1] + y * b.size[1] * d, b.at[2] + out[2] * b.size[2] * d], out, size * (0.7 + r() * 0.6), colors[Math.floor(r() * colors.length)], 0.82 + r() * 0.36, hang, r);
    }
  });
}

/** Krone einer Art, Stamm im Ursprung, für s = 1. */
export function crownGeometry(kind: TreeKind, far: boolean, r: Rnd): THREE.BufferGeometry {
  const detail = far ? 0 : 1;
  if (kind === 'laub') {
    const c = new Crown([0, 3.9, 0], 1.1, CROWN.laub);
    const balls: Ball[] = [
      { at: [0.1, 5.1, -0.1], size: [1.35, 1.15, 1.3] }, { at: [1.15, 4.2, 0.4], size: [1.2, 0.95, 1.15] }, { at: [-1.15, 4.35, 0.35], size: [1.2, 1.0, 1.1] },
      { at: [-0.35, 4.0, -1.15], size: [1.25, 0.95, 1.1] }, { at: [0.3, 3.55, 1.25], size: [1.05, 0.75, 0.95] }, { at: [0.75, 5.0, -0.75], size: [0.95, 0.85, 0.9] },
    ];
    for (const b of balls) c.ball(b.at, b.size, '#3F5230', 0.72, detail, r);
    leaves(c, balls, far ? 120 : 720, far ? 0.72 : 0.33, ['#5E7440', '#6C8247', '#566B3B', '#7A8C4C'], 0.05, r);
    return c.build();
  }
  if (kind === 'birke') {
    const c = new Crown([0, 4.6, 0], 0.7, CROWN.birke);
    const balls: Ball[] = [
      { at: [0, 6.0, 0], size: [0.6, 0.85, 0.6] }, { at: [0.45, 5.0, 0.2], size: [0.7, 0.8, 0.65] }, { at: [-0.45, 4.7, -0.25], size: [0.7, 0.85, 0.7] }, { at: [0.15, 3.8, -0.3], size: [0.75, 0.6, 0.7] },
    ];
    for (const b of balls) c.ball(b.at, [b.size[0] * 0.8, b.size[1] * 0.85, b.size[2] * 0.8], '#5B6B38', 0.75, detail, r);
    leaves(c, balls, far ? 60 : 210, far ? 0.62 : 0.4, ['#8A9A55', '#98A35A', '#7D8E4E', '#A9A656'], -0.5, r);
    return c.build();
  }
  if (kind === 'pappel') {
    const c = new Crown([0, 8, 0], 0.18, CROWN.pappel);
    const balls: Ball[] = [];
    for (let i = 0; i < 6; i++) { const w = [0.85, 1.15, 1.2, 1.05, 0.8, 0.48][i]; balls.push({ at: [(r() - 0.5) * 0.35, 3.0 + i * 2.25, (r() - 0.5) * 0.35], size: [w, 1.7, w] }); }
    for (const b of balls) c.ball(b.at, b.size, '#3D4D30', 0.75, detail, r);
    leaves(c, balls, far ? 110 : 260, far ? 0.85 : 0.62, ['#5A6E40', '#66794A', '#4F6239'], 0.75, r);
    return c.build();
  }
  // Tanne: Kranz über Kranz hängende Äste, dazwischen sieht man ins Dunkle
  const c = new Crown([0, 2.6, 0], 0.35, CROWN.tanne);
  const rings = far ? 10 : 13, arms = far ? 7 : 10, top = 6.9;
  // Dunkler Kern, sonst schweben die Kränze einzeln in der Luft
  for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283, b = ((k + 1) / 7) * 6.283, w = 0.95; c.tri([0, 6.6, 0], [Math.cos(b) * w, 0.95, Math.sin(b) * w], [Math.cos(a) * w, 0.95, Math.sin(a) * w], '#34473A', 0.78); }
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1), y = 0.95 + t * 5.35, len = (1.62 - 1.36 * t) * (0.92 + r() * 0.16), turn = r() * 6.28;
    for (let k = 0; k < arms; k++) {
      const a = turn + (k / arms) * 6.283 + (r() - 0.5) * 0.25, L = len * (0.7 + r() * 0.42), w = (2.4 * L) / arms, cx = Math.cos(a), cz = Math.sin(a);
      const root: V3 = [0, y + 0.42 + 0.12 * L, 0], tip: V3 = [cx * L, y - (0.1 + r() * 0.3) * L, cz * L];
      const m = 0.62, l: V3 = [cx * L * m - cz * w, y - 0.12 * L, cz * L * m + cx * w], q: V3 = [cx * L * m + cz * w, y - 0.12 * L, cz * L * m - cx * w];
      const color = ['#3C5340', '#344A3A', '#455C44'][Math.floor(r() * 3)], light = 0.8 + r() * 0.35;
      c.tri(root, l, q, color, light * 0.72, true);
      c.tri(l, tip, q, color, light * 1.12, true);
    }
  }
  for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283, b = ((k + 1) / 5) * 6.283; c.tri([0, top, 0], [Math.cos(b) * 0.2, 6.1, Math.sin(b) * 0.2], [Math.cos(a) * 0.2, 6.1, Math.sin(a) * 0.2], '#455C44', 1); }
  return c.build();
}

/** Es ist November: Ein Teil des Laubs ist gelb oder rostig, Nadeln bleiben grün. Werte sind Faktoren auf die Blattfarbe. */
const TINTS: Record<TreeKind, V3[]> = {
  laub: [[1, 1, 1], [0.92, 0.95, 1], [1.12, 1.0, 0.85], [1.75, 1.05, 0.6], [1.6, 0.78, 0.5]],
  birke: [[1, 1, 1], [1.35, 1.12, 0.62], [1.5, 1.15, 0.55]],
  pappel: [[1, 1, 1], [1.1, 1.02, 0.85], [1.4, 1.12, 0.65]],
  tanne: [[1, 1, 1], [0.88, 0.94, 1.02], [1.08, 1.04, 0.92]],
};

/** Alle Kronen: je Art und Entfernung ein Zeichenaufruf. */
export function buildCrowns(trees: readonly TreeSpec[], isFar: (t: TreeSpec) => boolean, r: Rnd): { name: string; geo: THREE.BufferGeometry; count: number; place(mesh: THREE.InstancedMesh): void }[] {
  const out: ReturnType<typeof buildCrowns> = [];
  for (const kind of Object.keys(CROWN) as TreeKind[]) for (const far of [false, true]) {
    const list = trees.filter((t) => t.kind === kind && isFar(t) === far);
    if (!list.length) continue;
    const spots = list.map((t) => ({ t, turn: r() * 6.283, tall: 0.93 + r() * 0.14, tint: TINTS[kind][Math.floor(r() * TINTS[kind].length)], light: 0.9 + r() * 0.2 }));
    out.push({
      name: `${kind}${far ? 'Fern' : ''}`, geo: crownGeometry(kind, far, r), count: list.length,
      place(mesh) {
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
        spots.forEach(({ t, turn, tall, tint, light }, i) => {
          mesh.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, 0, t.z), q.setFromAxisAngle(up, turn), new THREE.Vector3(t.s, t.s * tall, t.s)));
          mesh.setColorAt(i, c.setRGB(tint[0] * light, tint[1] * light, tint[2] * light));
        });
        mesh.computeBoundingSphere();
      },
    });
  }
  return out;
}
