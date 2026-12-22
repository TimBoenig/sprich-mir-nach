import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  SRGBColorSpace,
  SphereGeometry,
  Box3,
  Vector3,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MaterialSpec } from './materials';

/** Was die Figur vom Stil braucht. Passt auf `style.materials` und auf den einfachen Ersatz-Stil der Welt. */
export interface GestaltMaterials { make(spec: never): Material }

/**
 * Die neuen Gruselfiguren. Drei Entwürfe auf demselben Körpergerüst:
 *  - `maske`:       dunkler Kittel, Kopf in Tuch gewickelt, davor die Gipsmaske eines Spenders mit geschlossenen Augen
 *  - `verhuellt`:   Mensch unter einem Abdecklaken, das Gesicht drückt sich durch den Stoff
 *  - `belegschaft`: Angestellte von 1979, deren Gesicht das Band nicht halten kann
 * Im Spiel stehen die Schlafenden (`maske`), die anderen beiden sind als Abwechslung nutzbar.
 * Die Figur steht mit den Füßen im Ursprung und schaut nach +Z.
 * `userData.rig` enthält die Gelenke, `userData.head` und `userData.face` wie bei den alten Rohlingen.
 */
export type GestaltVariant = 'maske' | 'verhuellt' | 'belegschaft';

export interface GestaltPose {
  /** Alle Winkel in Bogenmaß. */
  pelvis?: [number, number, number];
  spine?: [number, number, number];
  neck?: [number, number, number];
  head?: [number, number, number];
  shoulderL?: [number, number, number];
  shoulderR?: [number, number, number];
  elbowL?: number;
  elbowR?: number;
  hipL?: [number, number, number];
  hipR?: [number, number, number];
  kneeL?: number;
  kneeR?: number;
}

export interface GestaltOptions {
  variant: GestaltVariant;
  /** Körpergröße in Metern, Standard 1.93. */
  height?: number;
  pose?: GestaltPose;
  /** Nummer auf dem Schild. */
  number?: number;
  /** Zufallszahl 0 bis 1 für kleine Abweichungen. */
  seed?: number;
  /** Sitzend: kurzer Kittel, Hände auf den Knien. */
  sit?: boolean;
  /** Heller Kittel (Morgenroth). */
  pale?: boolean;
}

export interface GestaltRig {
  pelvis: Group; spine: Group; neck: Group; head: Group;
  shoulderL: Group; shoulderR: Group; elbowL: Group; elbowR: Group;
  hipL: Group; hipR: Group; kneeL: Group; kneeR: Group;
  /** Langer Kittel, falls die Figur einen trägt. */
  coat?: Mesh;
}

type Ring = [y: number, rx: number, rz: number, cx?: number, cz?: number];

// Bilder, Formen und Flächen werden nur einmal gebaut und von allen Figuren geteilt.
const texCache = new Map<string, Texture | undefined>();
const geoCache = new Map<string, BufferGeometry>();
const matCache = new WeakMap<object, Map<string, Material>>();
function tex(key: string, build: () => Texture | undefined): Texture | undefined {
  if (!texCache.has(key)) {
    let t: Texture | undefined;
    try { t = typeof document === 'undefined' ? undefined : build(); } catch { t = undefined; }
    texCache.set(key, t);
  }
  return texCache.get(key);
}
function geo(key: string, build: () => BufferGeometry): BufferGeometry {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = build()));
  return g;
}
function canvas(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } | null {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  return g ? { c, g } : null;
}
function toTexture(c: HTMLCanvasElement): CanvasTexture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Schlauch aus Ellipsen-Ringen entlang der Hochachse, oben und unten geschlossen. */
function loft(input: Ring[], seg = 14): BufferGeometry {
  const rings = [...input].sort((a, b) => a[0] - b[0]);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const n = rings.length;
  for (let i = 0; i < n; i++) {
    const [y, rx, rz, cx = 0, cz = 0] = rings[i];
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      pos.push(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz);
      uv.push(j / seg, i / (n - 1));
    }
  }
  const w = seg + 1;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * w + j, b = (i + 1) * w + j, c = i * w + j + 1, d = (i + 1) * w + j + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const bottom = pos.length / 3;
  pos.push(rings[0][3] ?? 0, rings[0][0], rings[0][4] ?? 0); uv.push(0.5, 0);
  const top = bottom + 1;
  pos.push(rings[n - 1][3] ?? 0, rings[n - 1][0], rings[n - 1][4] ?? 0); uv.push(0.5, 1);
  for (let j = 0; j < seg; j++) {
    idx.push(bottom, j, j + 1);
    idx.push(top, (n - 1) * w + j + 1, (n - 1) * w + j);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const gauss = (dx: number, dy: number, sx: number, sy: number): number => Math.exp(-((dx * dx) / (sx * sx) + (dy * dy) / (sy * sy)));

interface FaceShape { sockets: number; nose: number; mouth: number; brow: number; lids?: number; lips?: number; open?: number }

/** Schädel: Kugel, die zu Hirnschale, Kiefer, Augenhöhlen, Nase und Mund verformt wird. */
function skull(face: FaceShape, scale = 1): BufferGeometry {
  const g = new SphereGeometry(1, 40, 30);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const front = Math.max(0, z);
    let r = 1;
    // Kiefer läuft nach unten schmal zu, Hinterkopf ist voller
    const low = Math.max(0, -y);
    const jaw = 1 - 0.27 * Math.pow(low, 1.8);
    if (z < 0) r *= 1 + 0.1 * -z * (1 - low);
    // Gesicht nur vorn
    if (front > 0) {
      const f = front * front;
      r -= face.sockets * 0.16 * f * (gauss(x - 0.36, y - 0.1, 0.17, 0.12) + gauss(x + 0.36, y - 0.1, 0.17, 0.12));
      r += face.brow * 0.05 * f * gauss(x, y - 0.3, 0.6, 0.09);
      r += face.nose * 0.17 * f * gauss(x, y + 0.12, 0.09, 0.2);
      r += 0.04 * f * (gauss(x - 0.5, y + 0.12, 0.16, 0.12) + gauss(x + 0.5, y + 0.12, 0.16, 0.12));
      r -= face.mouth * 0.07 * f * gauss(x, y + 0.5, 0.26, 0.06);
      r += 0.05 * f * gauss(x, y + 0.8, 0.2, 0.12);
      if (face.lids) {
        // geschlossene Lider wölben sich in der Höhle, `open` drückt sie stattdessen tief ein
        const lid = gauss(x - 0.36, y - 0.09, 0.12, 0.065) + gauss(x + 0.36, y - 0.09, 0.12, 0.065);
        r += face.lids * f * (0.085 - 0.2 * (face.open ?? 0)) * lid;
        r -= face.lids * 0.03 * f * (gauss(x - 0.36, y - 0.055, 0.13, 0.014) + gauss(x + 0.36, y - 0.055, 0.13, 0.014));
        r += 0.08 * f * gauss(x, y - 0.02, 0.05, 0.16);
      }
      if (face.lips) {
        r += face.lips * 0.05 * f * (gauss(x, y + 0.43, 0.19, 0.035) + gauss(x, y + 0.57, 0.16, 0.04));
        r -= face.lips * 0.035 * f * gauss(x, y + 0.5, 0.22, 0.013);
      }
    }
    x *= r * jaw * 0.082 * scale;
    z *= r * (1 - 0.18 * Math.pow(low, 2)) * 0.098 * scale;
    y *= (y < 0 ? 1.06 : 0.97) * 0.112 * scale;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function mesh(geo: BufferGeometry, mat: Material, parent: Object3D, x = 0, y = 0, z = 0): Mesh {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function joint(parent: Object3D, x: number, y: number, z = 0): Group {
  const g = new Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function tagTexture(lines: string[], bg = '#efe2bd', fg = '#2a1a10'): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, 128, 64);
  g.fillStyle = fg; g.textAlign = 'center';
  g.font = 'bold 13px monospace'; g.fillText(lines[0], 64, 22);
  g.font = 'bold 24px monospace'; g.fillText(lines[1] ?? '', 64, 50);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

/** Gesicht, das das Band verschmiert: Augen und Mund werden zeilenweise zur Seite gezogen. */
function smearTexture(seed: number): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6a5c50'; g.fillRect(0, 0, 256, 256);
  // Gesichtsmitte liegt bei u = 0.25 (Blick nach +Z)
  const cx = 64;
  const blob = (x: number, y: number, rx: number, ry: number, col: string): void => {
    g.save(); g.translate(x, y); g.scale(rx, ry); g.fillStyle = col; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
  };
  blob(cx - 14, 119, 9, 6, '#050302');
  blob(cx + 14, 119, 9, 6, '#050302');
  blob(cx, 168, 12, 9, '#070201');
  blob(cx, 146, 3, 8, '#3a2c24');
  // Zeilen verschieben wie bei einem Bandfehler
  let s = Math.floor(seed * 9973) + 7;
  const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const src = g.getImageData(0, 0, 256, 256);
  const out = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const band = Math.floor(y / 3);
    const inFace = y > 100 && y < 186;
    const shift = inFace ? Math.round(Math.sin(band * 1.7 + seed * 20) * 7 + (rnd() - 0.5) * 22) : 0;
    const blur = inFace ? 12 : 0;
    for (let x = 0; x < 256; x++) {
      let r = 0, gg = 0, b = 0, n = 0;
      for (let k = -blur; k <= blur * 3; k += 2) {
        const sx = (x + shift - k + 512) % 256;
        const o = (y * 256 + sx) * 4;
        r += src.data[o]; gg += src.data[o + 1]; b += src.data[o + 2]; n++;
      }
      const o = (y * 256 + x) * 4;
      out.data[o] = r / n; out.data[o + 1] = gg / n; out.data[o + 2] = b / n; out.data[o + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

/** Fleckige Oberfläche (Wachs, Stoff) in einer frei gewählten Farbe, dunkler als die Palette, damit das Taschenlicht sie nicht ausbrennt. */
function mottleTexture(base: [number, number, number], seed: number, contrast = 0.22): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d')!;
  const img = g.createImageData(128, 128);
  let s = Math.floor(seed * 7919) + 11;
  const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const cells: number[] = [];
  for (let i = 0; i < 64; i++) cells.push(rnd());
  const at = (x: number, y: number): number => cells[((y & 7) * 8 + (x & 7))];
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const fx = x / 16, fy = y / 16, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const n = (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
    const k = 1 - contrast + contrast * 2 * n + (rnd() - 0.5) * 0.06;
    const o = (y * 128 + x) * 4;
    img.data[o] = base[0] * k; img.data[o + 1] = base[1] * k; img.data[o + 2] = base[2] * k; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

/** Uniformjacke des Studios: Petrol, Revers, Hemd und orangefarbener Schlips. Vorn liegt bei u = 0.25. */
function jacketTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.drawImage(mottleTexture([38, 74, 78], 0.5, 0.18).image as HTMLCanvasElement, 0, 0, 256, 256);
  const cx = 64;
  // v = 1 ist oben (Hals), Bildzeile 0 ist oben
  g.fillStyle = '#8f8672'; g.beginPath(); g.moveTo(cx - 20, 0); g.lineTo(cx + 20, 0); g.lineTo(cx, 120); g.fill();
  g.fillStyle = '#8a4a1e'; g.beginPath(); g.moveTo(cx - 5, 8); g.lineTo(cx + 5, 8); g.lineTo(cx + 8, 96); g.lineTo(cx, 112); g.lineTo(cx - 8, 96); g.fill();
  g.strokeStyle = '#122c2e'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(cx - 22, 0); g.lineTo(cx, 122); g.lineTo(cx + 22, 0); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.moveTo(cx, 122); g.lineTo(cx, 256); g.stroke();
  g.fillStyle = '#0e2022';
  for (const y of [140, 172, 204]) { g.beginPath(); g.arc(cx + 5, y, 3.2, 0, 7); g.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

/** Vorderschale des Schädels als Maske. `open` 0: Augen zu, 1: Augen sind Löcher. `scream` 0 bis 1 reißt den Kiefer nach unten auf. */
export function maskGeometry(open: number, scream = 0): BufferGeometry {
  const full = skull({ sockets: 0.75, nose: 1, mouth: 0.25, brow: 0.9, lids: 1, lips: 1, open }, 1.07);
  const p = full.getAttribute('position');
  const src = full.getIndex()!;
  const keep: number[] = [];
  for (let i = 0; i < src.count; i += 3) {
    const tri = [src.getX(i), src.getX(i + 1), src.getX(i + 2)];
    if (tri.every((k) => p.getZ(k) > 0.03 + 0.25 * Math.abs(p.getX(k)) * 0 && p.getY(k) > -0.108 && p.getY(k) < 0.092)) keep.push(...tri);
  }
  full.setIndex(keep);
  if (scream > 0) {
    // Mundlinie liegt bei y = -0.063. Alles darunter rutscht nach unten, die Mitte fällt nach innen.
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const low = Math.min(1, Math.max(0, (-0.056 - y) / 0.016));
      const mouth = gauss(x, y + 0.064, 0.03, 0.012);
      p.setXYZ(i, x * (1 - 0.12 * low * scream), y - 0.052 * low * scream, p.getZ(i) - (0.034 * mouth + 0.012 * low) * scream);
    }
    full.computeVertexNormals();
  }
  return full;
}

/**
 * Bandsalat statt Haar: Streifen aus Tonband hängen vom Kopf und zum Teil vor der Maske.
 * `mouth`: stattdessen das Band, das der aufgerissenen Maske aus dem Mund läuft.
 */
function tapeGeometry(mouth: boolean): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let s = mouth ? 977 : 4241;
  const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const strip = (at: (t: number) => [number, number, number], side: (t: number) => [number, number], width: number, n = 7): void => {
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const t = i / n, [x, y, z] = at(t), [sx, sz] = side(t);
      pos.push(x - sx * width, y, z - sz * width, x + sx * width, y, z + sz * width);
      uv.push(0, t, 1, t);
      if (i < n) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
  };
  if (mouth) {
    for (let k = 0; k < 7; k++) {
      const x0 = (rnd() - 0.5) * 0.03, len = 0.3 + rnd() * 0.42, w = rnd() * 6, tw = 2 + rnd() * 4;
      strip((t) => [x0 * (1 + t * 2.4) + Math.sin(t * 7 + w) * 0.012 * t, 0.012 - t * len, 0.075 + Math.sin(Math.min(1, t * 3) * Math.PI / 2) * 0.05 + Math.sin(t * 5 + w) * 0.01],
        (t) => [Math.cos(t * tw + w), Math.sin(t * tw + w)], 0.0062, 9);
    }
  } else {
    // Hinten und seitlich dicht, vorn einzelne Streifen, mehr auf der linken Gesichtshälfte
    const angles: number[] = [];
    for (let k = 0; k < 34; k++) angles.push(-0.25 + (k / 33) * (Math.PI + 0.5) + Math.PI);
    angles.push(0.98, 1.1, 1.17, 2.24, 2.36, 0.62, 0.42, 2.52, 2.75);
    for (const a of angles) {
      const front = Math.sin(a) > 0.35;
      const len = front ? 0.2 + rnd() * 0.17 : 0.27 + rnd() * 0.24, w = rnd() * 6, tw = (rnd() - 0.5) * 3, j = (rnd() - 0.5) * 0.1;
      strip((t) => {
        // Erst über den Scheitel, dann senkrecht fallen
        const over = Math.min(1, t / 0.3), rr = Math.sin(over * Math.PI / 2);
        const fall = Math.max(0, t - 0.2) / 0.8;
        const flare = 1 + fall * (front ? 0.04 : 0.3);
        const wob = Math.sin(t * 8 + w) * 0.006 * t;
        return [Math.cos(a + j * t) * (0.093 * rr * flare + wob), 0.1 + 0.121 * Math.cos(over * Math.PI / 2) - fall * len, Math.sin(a + j * t) * ((front ? 0.124 : 0.112) * rr * flare + wob)];
      }, (t) => [-Math.sin(a + tw * t * t), Math.cos(a + tw * t * t)], 0.0066);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Kittel in einem Stück: hängende Schultern, Falten ab der Taille, zerfranster Saum. v läuft gleichmäßig von Saum (0) bis Kragen (1). */
const COAT_LOW = -0.8, COAT_TOP = 0.475;
function coatGeometry(bunched = false): BufferGeometry {
  const key: Ring[] = [
    [COAT_LOW, 0.225, 0.195, 0, 0.02], [-0.5, 0.2, 0.17, 0, 0.015], [-0.2, 0.172, 0.138], [-0.02, 0.146, 0.1], [0.12, 0.155, 0.106], [0.24, 0.182, 0.122, 0, 0.004],
    [0.32, 0.2, 0.11, 0, -0.006], [0.36, 0.188, 0.095, 0, -0.012], [0.4, 0.12, 0.078, 0, -0.012], [0.43, 0.075, 0.068, 0, -0.008], [COAT_TOP, 0.064, 0.066],
  ];
  const rings: Ring[] = [];
  const N = 34;
  for (let i = 0; i <= N; i++) {
    const y = COAT_LOW + (i / N) * (COAT_TOP - COAT_LOW);
    let k = 0;
    while (k < key.length - 2 && key[k + 1][0] < y) k++;
    const a = key[k], b = key[k + 1], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))), e = t * t * (3 - 2 * t) * 0.5 + t * 0.5;
    const mix = (n: 1 | 2 | 3 | 4): number => (a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * e;
    rings.push([y, mix(1), mix(2), mix(3), mix(4)]);
  }
  const g = loft(rings, 44);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count - 2; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const low = Math.min(1, Math.max(0, (0.02 - y) / 0.75));
    const fold = Math.pow(low, 0.8) * (0.026 * Math.sin(9 * a + 1.4 * Math.sin(2 * a + 0.6) + y * 1.8) + 0.013 * Math.sin(17 * a + 2.2 + y * 3));
    // Querfalten, wo der Stoff an Brust und Bauch zieht
    const pull = 0.0055 * Math.sin(y * 46 + 3.2 * Math.sin(a * 2 + 1)) * Math.max(0, 1 - Math.abs(y - 0.12) * 4);
    const k = 1 + (fold + pull) / Math.max(0.08, Math.hypot(x, z));
    const hem = y < COAT_LOW + 0.001 ? 0.03 * Math.sin(5 * a + 1) + 0.022 * Math.sin(13 * a) + 0.014 * Math.sin(29 * a) : 0;
    if (bunched && y < -0.1) {
      // Beim Kauern und Kriechen rutscht der Rock hoch und bauscht sich, sonst stünde er wie ein Rohr ab.
      const t = (-0.1 - y) / 0.7;
      p.setXYZ(i, x * k * (1 - 0.06 * t), -0.1 - (0.1 * t) + hem * 0.5, z * k * (1 + 0.02 * t));
    } else p.setXYZ(i, x * k, y + hem, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Bild zum Kittel: gemalte Falten, Knopfleiste, Kragen, Ränder von alter Feuchtigkeit. Vorn liegt bei u = 0.25, v = 1 ist oben (Bildzeile 0). */
function coatTexture(pale: boolean): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const base: [number, number, number] = pale ? [146, 136, 114] : [47, 45, 42];
  g.drawImage(mottleTexture(base, pale ? 0.31 : 0.73, pale ? 0.16 : 0.26).image as HTMLCanvasElement, 0, 0, 512, 512);
  let s = 31337;
  const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const row = (y: number): number => (1 - (y - COAT_LOW) / (COAT_TOP - COAT_LOW)) * 512;
  // Falten: dunkle Rinne, daneben eine helle Kante, von der Taille bis zum Saum breiter
  for (let i = 0; i < 26; i++) {
    const x = (i / 26) * 512 + rnd() * 12, top = row(0.05) + rnd() * 120, w = 4 + rnd() * 8;
    for (const [dx, col] of [[0, pale ? 'rgba(60,48,32,0.32)' : 'rgba(4,4,4,0.6)'], [w, pale ? 'rgba(210,200,174,0.25)' : 'rgba(104,100,92,0.32)']] as const) {
      const grd = g.createLinearGradient(0, top, 0, 512);
      grd.addColorStop(0, col.replace(/[\d.]+\)$/, '0)')); grd.addColorStop(0.4, col); grd.addColorStop(1, col);
      g.fillStyle = grd;
      g.beginPath(); g.moveTo(x + dx, top); g.lineTo(x + dx + w, 512); g.lineTo(x + dx - w * 0.4, 512); g.fill();
    }
  }
  const cx = 128, ink = pale ? 'rgba(52,40,26,0.85)' : 'rgba(6,5,5,0.95)';
  // Knopfleiste, bis oben geschlossen, ein Knopf fehlt
  g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + 5, row(0.42)); g.lineTo(cx + 6, 512); g.stroke();
  [0.36, 0.25, 0.14, 0.03, -0.09, -0.21].forEach((y, i) => {
    if (i === 2) return;
    g.fillStyle = ink; g.beginPath(); g.arc(cx - 1, row(y) + 1, 5, 0, 7); g.fill();
    g.fillStyle = pale ? '#8d8068' : '#5d574c'; g.beginPath(); g.arc(cx - 2, row(y), 3.4, 0, 7); g.fill();
  });
  // Stehkragen und Taschen
  g.fillStyle = pale ? 'rgba(70,56,38,0.35)' : 'rgba(0,0,0,0.5)'; g.fillRect(0, row(0.4), 512, 5);
  g.lineWidth = 2.5; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(cx + sx * 30, row(-0.12)); g.lineTo(cx + sx * 58, row(-0.1)); g.stroke(); }
  // Wasserrand vom Saum herauf und dunkle Spur von der Brust abwärts
  for (let i = 0; i < 2; i++) {
    g.strokeStyle = pale ? 'rgba(88,66,34,0.5)' : 'rgba(120,108,84,0.32)'; g.lineWidth = 3 - i;
    g.beginPath();
    for (let x = 0; x <= 512; x += 8) { const y = row(-0.52 - i * 0.09) + Math.sin((x / 512) * Math.PI * 6 + i) * 10 + Math.sin((x / 512) * Math.PI * 22) * 5; if (x) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  }
  const hem = g.createLinearGradient(0, row(-0.5), 0, 512);
  hem.addColorStop(0, 'rgba(12,9,6,0)'); hem.addColorStop(1, 'rgba(12,9,6,0.7)');
  g.fillStyle = hem; g.fillRect(0, row(-0.5), 512, 512);
  for (let i = 0; i < 9; i++) {
    const x = cx - 26 + rnd() * 44, y0 = row(0.38 - rnd() * 0.06), len = 40 + rnd() * 130;
    const grd = g.createLinearGradient(0, y0, 0, y0 + len);
    grd.addColorStop(0, 'rgba(14,8,6,0.65)'); grd.addColorStop(1, 'rgba(14,8,6,0)');
    g.fillStyle = grd; g.fillRect(x, y0, 2 + rnd() * 5, len);
  }
  return toTexture(c);
}

function plasterTexture(seed: number, open = 0, scream = false): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  g.drawImage(mottleTexture([150, 143, 126], seed + 0.2, 0.16).image as HTMLCanvasElement, 0, 0, 512, 512);
  // Das Taschenlicht kommt von vorn und macht jedes Relief flach, darum sind die Schatten des Gesichts aufgemalt.
  // Vorn ist u = 0.25 (x = 128). Augen in Zeile 241, Nasenspitze 292, Mund 341.
  const shade = (x: number, y: number, rx: number, ry: number, col: string): void => {
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grd.addColorStop(0, col); grd.addColorStop(0.55, col.replace(/[\d.]+\)$/, (m) => `${parseFloat(m) * 0.5})`)); grd.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
    g.save(); g.translate(x, y); g.scale(rx, ry); g.fillStyle = grd; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
  };
  const cx = 128;
  for (const sx of [-1, 1]) {
    shade(cx + sx * 30, 237, 31, 25, 'rgba(26,18,14,0.95)');
    shade(cx + sx * 27, 262, 17, 22, 'rgba(44,30,24,0.6)');
    if (open > 0) {
      g.fillStyle = `rgba(0,0,0,${open})`; g.beginPath(); g.ellipse(cx + sx * 30, 240, 14, 11, 0, 0, 7); g.fill();
      // Weit hinten in der Höhle ein nasser Punkt
      g.fillStyle = 'rgba(226,218,196,0.95)'; g.beginPath(); g.arc(cx + sx * 29, 241, 1.9, 0, 7); g.fill();
    }
    else {
      shade(cx + sx * 30, 239, 13, 6, 'rgba(150,140,122,0.5)');
      g.strokeStyle = 'rgba(24,18,14,0.95)'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(cx + sx * 16, 243); g.quadraticCurveTo(cx + sx * 30, 251, cx + sx * 45, 242); g.stroke();
    }
    g.strokeStyle = 'rgba(60,48,38,0.6)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx + sx * 14, 222); g.quadraticCurveTo(cx + sx * 30, 212, cx + sx * 50, 222); g.stroke();
    shade(cx + sx * 9, 268, 5, 30, 'rgba(60,48,38,0.6)');
    shade(cx + sx * 8, 299, 4.5, 3.5, 'rgba(10,6,4,0.95)');
    shade(cx + sx * 48, 300, 16, 34, 'rgba(70,58,44,0.35)');
    shade(cx + sx * 24, 339, 5, 4, 'rgba(30,22,16,0.7)');
  }
  shade(cx, 306, 14, 6, 'rgba(50,40,30,0.55)');
  g.strokeStyle = 'rgba(20,14,10,0.95)'; g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(cx - 23, 339); g.quadraticCurveTo(cx, 345, cx + 23, 339); g.stroke();
  shade(cx, 357, 17, 6, 'rgba(60,48,38,0.6)');
  shade(cx, 392, 30, 10, 'rgba(60,48,38,0.4)');
  // Aus den Augen ist etwas gelaufen und getrocknet
  for (const [x, len, w] of [[cx - 33, 92, 2.4], [cx - 26, 54, 1.6], [cx + 31, 128, 2.6], [cx + 37, 48, 1.4]] as const) {
    const run = g.createLinearGradient(0, 246, 0, 246 + len);
    run.addColorStop(0, 'rgba(18,10,8,0.85)'); run.addColorStop(1, 'rgba(18,10,8,0)');
    g.fillStyle = run; g.fillRect(x, 246, w, len);
  }
  if (scream) {
    g.fillStyle = '#020101'; g.beginPath(); g.ellipse(cx, 341, 24, 15, 0, 0, 7); g.fill();
    shade(cx, 341, 36, 26, 'rgba(12,6,4,0.8)');
  } else {
    // Zugenähter Mund
    g.strokeStyle = 'rgba(14,9,7,0.9)'; g.lineWidth = 1.7;
    for (let i = -4; i <= 4; i++) { const x = cx + i * 5.4 + (i % 2), y = 342 - Math.abs(i) * 0.6; g.beginPath(); g.moveTo(x - 1, y - 7); g.lineTo(x + 1.4, y + 7); g.stroke(); }
  }
  // Riss und vergilbte Ränder
  g.strokeStyle = 'rgba(26,18,14,0.9)'; g.lineWidth = 1.8;
  g.beginPath(); g.moveTo(84, 150); g.lineTo(100, 190); g.lineTo(96, 214); g.lineTo(108, 262); g.lineTo(104, 300); g.lineTo(112, 330); g.stroke();
  g.beginPath(); g.moveTo(100, 190); g.lineTo(122, 198); g.stroke();
  const grd = g.createRadialGradient(cx, 280, 70, cx, 280, 150);
  grd.addColorStop(0, 'rgba(90,70,30,0)'); grd.addColorStop(1, 'rgba(70,50,24,0.6)');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- Laken

const HEAD_Y = 1.74;
const SHOULDER_Y = 1.47;
const sheetY = (v: number): number => {
  if (v < 0.22) return HEAD_Y + 0.125 * Math.cos((v / 0.22) * Math.PI * 0.5);
  if (v < 0.42) return HEAD_Y - ((v - 0.22) / 0.2) * (HEAD_Y - SHOULDER_Y);
  return SHOULDER_Y - ((v - 0.42) / 0.58) * (SHOULDER_Y - 0.3);
};

function sheetTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7b7567'; g.fillRect(0, 0, 512, 512);
  let s = 4711;
  const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const stain = (x: number, y: number, rx: number, ry: number, col: string): void => {
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grd.addColorStop(0, col); grd.addColorStop(0.7, col.replace(/[\d.]+\)$/, '0.25)')); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(x, y); g.scale(rx, ry); g.fillStyle = grd; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
  };
  for (let i = 0; i < 40; i++) stain(rnd() * 512, rnd() * 512, 20 + rnd() * 60, 20 + rnd() * 70, `rgba(70,58,36,${0.12 + rnd() * 0.16})`);
  // Schmutz am Saum (v = 1 ist unten, im Bild oben wegen der Texturrichtung egal: beide Ränder dunkel am Saum)
  const hem = g.createLinearGradient(0, 330, 0, 512);
  hem.addColorStop(0, 'rgba(60,50,40,0)'); hem.addColorStop(1, 'rgba(50,40,30,0.75)');
  g.fillStyle = hem; g.fillRect(0, 330, 512, 182);
  // Nasser Fleck am Mund, läuft nach unten aus. Mund liegt vorn (u = 0.25) knapp unter dem Kopf.
  const mv = 0.265 * 512, mu = 0.25 * 512;
  stain(mu, mv + 4, 26, 22, 'rgba(45,28,20,0.85)');
  for (let i = 0; i < 5; i++) stain(mu - 12 + i * 6 + rnd() * 4, mv + 40 + rnd() * 50, 3.5, 40 + rnd() * 60, 'rgba(60,40,28,0.55)');
  // Augen: zwei schwache dunkle Stellen
  stain(mu - 15, 0.17 * 512, 9, 8, 'rgba(60,45,35,0.5)');
  stain(mu + 15, 0.17 * 512, 9, 8, 'rgba(60,45,35,0.5)');
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

/**
 * Abdecklaken über einer stehenden Person. `look` dreht das Gesicht unter dem Stoff (Bogenmaß),
 * `breath` 0 bis 1 saugt den Stoff in den Mund, `reach` 0 bis 1 hebt eine Hand unter dem Laken.
 */
export function sheetGeometry(look = 0, breath = 0.6, reach = 0.5, target?: BufferGeometry): BufferGeometry {
  const SEG = 72, ROWS = 56;
  const g = target ?? new BufferGeometry();
  const count = (SEG + 1) * (ROWS + 1);
  const pos = target ? (g.getAttribute('position').array as Float32Array) : new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const faceA = Math.PI / 2 - look;
  for (let i = 0; i <= ROWS; i++) {
    const v = i / ROWS;
    for (let j = 0; j <= SEG; j++) {
      const a = (j / SEG) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      let y = sheetY(v);
      // Umriss von Kopf und Schultern in dieser Richtung
      const rHead = 1 / Math.hypot(ca / 0.088, sa / 0.108);
      const rSh = 1 / Math.hypot(ca / 0.275, sa / (sa > 0 ? 0.15 : 0.17));
      let r: number;
      if (v < 0.22) r = rHead * Math.sin((v / 0.22) * Math.PI * 0.5) + 0.004;
      else if (v < 0.42) {
        const t = (v - 0.22) / 0.2;
        r = rHead * (1 - 0.1 * Math.sin(Math.min(1, t * 2.2) * Math.PI)) + (rSh - rHead) * Math.pow(t, 2.6);
      } else {
        const d = (v - 0.42) / 0.58;
        const amp = 0.034 * Math.min(1, d * 2.2);
        r = rSh * (1 - 0.1 * d) + amp * Math.sin(11 * a + 1.6 * Math.sin(2 * a + 0.7) + d * 2.0) + amp * 0.5 * Math.sin(5 * a + 2.1);
        // Saum hängt ungleich
        y -= d * (0.05 * Math.sin(2 * a + 1) + 0.025 * Math.sin(5 * a));
      }
      // Gesicht unter dem Stoff
      let da = a - faceA; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) < 1.3) {
        const lx = -da * 0.1; // seitlicher Abstand von der Gesichtsmitte in Metern
        r -= 0.014 * (gauss(lx - 0.032, y - 1.755, 0.017, 0.013) + gauss(lx + 0.032, y - 1.755, 0.017, 0.013));
        r += 0.016 * gauss(lx, y - 1.722, 0.012, 0.022);
        r -= (0.014 + 0.034 * breath) * gauss(lx, y - 1.682, 0.024, 0.019);
        r += 0.012 * gauss(lx, y - 1.648, 0.03, 0.014);
      }
      // Hand, die sich von innen gegen das Laken hebt
      if (reach > 0) {
        let dh = a - (Math.PI / 2 - 0.55); dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        r += reach * 0.26 * gauss(dh, y - 1.33, 0.2, 0.05) + reach * 0.1 * gauss(dh + 0.05, y - 1.2, 0.3, 0.14);
      }
      const o = (i * (SEG + 1) + j) * 3;
      pos[o] = ca * r; pos[o + 1] = y; pos[o + 2] = sa * r + 0.01;
      const k = (i * (SEG + 1) + j) * 2;
      uv[k] = j / SEG; uv[k + 1] = 1 - v;
    }
  }
  if (!target) {
    const idx: number[] = [];
    const w = SEG + 1;
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < SEG; j++) {
      const a = i * w + j, b = (i + 1) * w + j, c = i * w + j + 1, d = (i + 1) * w + j + 1;
      idx.push(a, c, b, b, c, d);
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(idx);
  } else g.getAttribute('position').needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- Figur

/** Haltungen ohne Kopf: den Kopf führt die Bewegung (gestaltMotion.ts). */
export const POSES: Record<string, GestaltPose> = {
  /** Steht schief: eine Schulter fällt ab, Knie leicht weich. */
  schief: {
    spine: [0.16, 0.08, -0.09], neck: [0.3, 0, 0.18],
    shoulderL: [0.1, 0, -0.1], shoulderR: [-0.12, 0, 0.12], elbowL: 0.12, elbowR: 0.45,
    hipL: [-0.05, 0.1, -0.03], hipR: [-0.1, -0.22, 0.04], kneeL: 0.08, kneeR: 0.2,
  },
  /** Kerzengerade, Arme angelegt. Zu ordentlich. */
  gerade: {
    spine: [0, 0, 0], neck: [0, 0, 0],
    shoulderL: [0, 0, -0.03], shoulderR: [0, 0, 0.03], elbowL: 0.03, elbowR: 0.03,
    hipL: [0, 0.04, 0], hipR: [0, -0.04, 0], kneeL: 0, kneeR: 0,
  },
  /** Körper weggedreht, als hätte sie gerade woanders hingesehen. */
  blick: {
    spine: [0.04, -0.3, 0], neck: [0.05, 0.2, -0.1],
    shoulderL: [0, 0, -0.05], shoulderR: [0.1, 0, 0.06], elbowL: 0.1, elbowR: 0.1,
    hipL: [0, 0.05, -0.02], hipR: [-0.04, -0.1, 0.03], kneeL: 0.04, kneeR: 0.1,
  },
  /** Vornüber gesackt, Arme baumeln. */
  haengend: {
    spine: [0.52, 0.05, 0.06], neck: [0.35, 0, -0.1],
    shoulderL: [-0.45, 0, -0.05], shoulderR: [-0.5, 0, 0.08], elbowL: 0.08, elbowR: 0.16,
    hipL: [-0.12, 0.12, -0.04], hipR: [-0.08, -0.15, 0.05], kneeL: 0.2, kneeR: 0.14,
  },
  /** Nach hinten gelehnt, Hände leicht geöffnet. */
  zurueck: {
    spine: [-0.2, -0.06, 0.05], neck: [-0.12, 0, 0.12],
    shoulderL: [0.12, 0, -0.16], shoulderR: [0.1, 0, 0.18], elbowL: 0.3, elbowR: 0.22,
    hipL: [0.08, 0.1, -0.03], hipR: [0.02, -0.14, 0.04], kneeL: 0.05, kneeR: 0.02,
  },
  /** Ein Arm halb gehoben, ein Schritt nach vorn. */
  greifen: {
    spine: [0.14, 0.1, 0.03], neck: [0.1, -0.1, 0.15],
    shoulderL: [0, 0, -0.06], shoulderR: [-1.05, 0, 0.12], elbowL: 0.1, elbowR: 0.5,
    hipL: [-0.2, 0.1, -0.03], hipR: [0.12, -0.1, 0.04], kneeL: 0.25, kneeR: 0.06,
  },
  /** Mitten im Schritt eingefroren. */
  schritt: {
    spine: [0.1, -0.12, 0], neck: [0.12, 0.1, 0.08],
    shoulderL: [-0.3, 0, -0.06], shoulderR: [0.28, 0, 0.07], elbowL: 0.35, elbowR: 0.15,
    hipL: [0.3, 0.05, -0.02], hipR: [-0.38, -0.08, 0.03], kneeL: 0.5, kneeR: 0.1,
  },
  /** Gegenstück zu `schritt`: das andere Bein vorn. */
  schritt2: {
    spine: [0.14, 0.14, 0.02], neck: [0.14, -0.1, -0.06],
    shoulderL: [0.26, 0, -0.07], shoulderR: [-0.3, 0, 0.06], elbowL: 0.15, elbowR: 0.4,
    hipL: [-0.38, 0.08, -0.03], hipR: [0.3, -0.05, 0.02], kneeL: 0.1, kneeR: 0.5,
  },
  /** Beugt sich um eine Ecke, eine Hand am Rahmen. */
  spaehen: {
    spine: [0.12, 0, -0.46], neck: [0.1, 0, -0.35],
    shoulderL: [-0.2, 0, -0.12], shoulderR: [-1.5, 0, 0.5], elbowL: 0.3, elbowR: 0.9,
    hipL: [-0.06, 0.1, 0.12], hipR: [0.04, -0.1, 0.16], kneeL: 0.12, kneeR: 0.06,
  },
  /** Hände vor dem Gesicht, als würde sie zählen. */
  verbergen: {
    spine: [0.18, 0, 0], neck: [0.25, 0, 0],
    shoulderL: [-0.95, 0.35, 0.1], shoulderR: [-0.95, -0.35, -0.1], elbowL: 2.35, elbowR: 2.35,
    hipL: [0, 0.05, 0], hipR: [0, -0.05, 0], kneeL: 0.04, kneeR: 0.04,
  },
  /** Alles nach vorn, beide Arme zum Spieler. */
  packen: {
    spine: [0.34, 0, 0.05], neck: [-0.1, 0, 0.1],
    shoulderL: [-1.55, 0, 0.12], shoulderR: [-1.75, 0, -0.1], elbowL: 0.35, elbowR: 0.2,
    hipL: [-0.42, 0.05, -0.03], hipR: [0.35, -0.08, 0.03], kneeL: 0.35, kneeR: 0.3,
  },
  /** Kauert mit angezogenen Knien. */
  kauern: {
    pelvis: [0.12, 0, 0], spine: [0.72, 0, 0.04], neck: [0.3, 0, 0],
    shoulderL: [-1.15, 0, 0.2], shoulderR: [-1.05, 0, -0.2], elbowL: 0.9, elbowR: 1.0,
    hipL: [-2.1, 0.16, -0.05], hipR: [-2.05, -0.16, 0.05], kneeL: 2.45, kneeR: 2.4,
  },
  /** Auf allen vieren, der Kopf liegt im Nacken. */
  kriechen: {
    pelvis: [1.42, 0, 0.05], spine: [0.1, 0, 0.08], neck: [-0.95, 0, 0],
    shoulderL: [-1.95, 0, -0.35], shoulderR: [-1.2, 0, 0.4], elbowL: 0.35, elbowR: 0.6,
    hipL: [-1.0, 0.3, -0.3], hipR: [-1.75, -0.3, 0.35], kneeL: 1.3, kneeR: 1.75,
  },
  kriechen2: {
    pelvis: [1.42, 0, -0.05], spine: [0.1, 0, -0.08], neck: [-0.95, 0, 0],
    shoulderL: [-1.2, 0, -0.4], shoulderR: [-1.95, 0, 0.35], elbowL: 0.6, elbowR: 0.35,
    hipL: [-1.75, 0.3, -0.35], hipR: [-1.0, -0.3, 0.3], kneeL: 1.75, kneeR: 1.3,
  },
  sitzen: {
    spine: [0.06, 0, 0], neck: [0.1, 0, 0],
    shoulderL: [-0.5, 0, -0.04], shoulderR: [-0.5, 0, 0.04], elbowL: 0.75, elbowR: 0.75,
    hipL: [-1.5, 0.06, 0], hipR: [-1.5, -0.06, 0], kneeL: 1.5, kneeR: 1.5,
  },
};
/** Gespiegelte Haltung: links und rechts vertauscht. */
function mirrorPose(p: GestaltPose): GestaltPose {
  const m = (r?: [number, number, number]): [number, number, number] | undefined => r && [r[0], -r[1], -r[2]];
  return {
    ...(p.pelvis && { pelvis: m(p.pelvis) }), spine: m(p.spine), neck: m(p.neck), shoulderL: m(p.shoulderR), shoulderR: m(p.shoulderL), elbowL: p.elbowR, elbowR: p.elbowL,
    hipL: m(p.hipR), hipR: m(p.hipL), kneeL: p.kneeR, kneeR: p.kneeL,
  };
}
POSES.spaehen2 = mirrorPose(POSES.spaehen);
/** Haltungen, zwischen denen eine stehende Figur wechselt, wenn niemand hinsieht. */
export const STANDING_POSES = ['schief', 'gerade', 'blick', 'haengend', 'zurueck', 'schritt'] as const;

export function applyPose(rig: GestaltRig, pose: GestaltPose): void {
  const set = (g: Group, r?: [number, number, number]): void => { if (r) g.rotation.set(r[0], r[1], r[2]); };
  const p = pose.pelvis;
  rig.pelvis.rotation.set(p?.[0] ?? 0, p?.[1] ?? 0, p?.[2] ?? 0);
  const coat = rig.coat;
  if (coat) coat.geometry = p ? geo('coat:bunched', () => coatGeometry(true)) : geo('coat', () => coatGeometry());
  set(rig.spine, pose.spine); set(rig.neck, pose.neck); set(rig.head, pose.head);
  set(rig.shoulderL, pose.shoulderL); set(rig.shoulderR, pose.shoulderR);
  set(rig.hipL, pose.hipL); set(rig.hipR, pose.hipR);
  if (pose.elbowL !== undefined) rig.elbowL.rotation.x = -pose.elbowL;
  if (pose.elbowR !== undefined) rig.elbowR.rotation.x = -pose.elbowR;
  if (pose.kneeL !== undefined) rig.kneeL.rotation.x = pose.kneeL;
  if (pose.kneeR !== undefined) rig.kneeR.rotation.x = pose.kneeR;
}

const box = new Box3();
const basePos = new Vector3();
/** Nach einem Haltungswechsel aufrufen: stellt die Figur wieder mit den Füßen auf den Boden. */
export function groundGestalt(root: Group, precise = false): void {
  const body = root.userData.body as Group;
  body.rotation.z = 0;
  body.position.y = 0;
  // Eltern zuerst: Gerade aufgestellte Figuren in tiefer liegenden Räumen versinken sonst im Boden.
  root.updateWorldMatrix(true, true);
  box.setFromObject(body, precise);
  const base = root.getWorldPosition(basePos).y;
  body.position.y = (base - box.min.y) / (root.scale.y || 1);
}

/** Hängt die Figur kopfüber unter eine Decke in `height` Metern über ihrem Ursprung (mit einer Kriechhaltung). */
export function hangGestalt(root: Group, height: number): void {
  const body = root.userData.body as Group;
  body.rotation.z = Math.PI;
  body.position.y = 0;
  root.updateWorldMatrix(true, true);
  box.setFromObject(body, true);
  body.position.y = (root.getWorldPosition(basePos).y + height - box.max.y) / (root.scale.y || 1);
}

export function createGestalt(materials: GestaltMaterials, options: GestaltOptions): Group {
  const v = options.variant;
  const seed = options.seed ?? 0.37;
  const sit = options.sit ?? false;
  const root = new Group();
  root.name = `gestalt-${v}`;
  const body = new Group();
  root.add(body);

  let mats = matCache.get(materials);
  if (!mats) matCache.set(materials, (mats = new Map()));
  const mat = (key: string, spec: () => MaterialSpec): Material => {
    let m = mats!.get(key);
    if (!m) mats!.set(key, (m = materials.make(spec() as never)));
    return m;
  };
  const mottle = (key: string, rgb: [number, number, number], contrast = 0.22): Texture | undefined => tex(`mottle:${key}`, () => mottleTexture(rgb, key.length * 0.137, contrast));

  const dressed = v === 'belegschaft' || v === 'maske';
  const coat = v === 'maske';
  const wax = mat('wax', () => ({ color: 'clay', map: mottle('wax', [128, 112, 98]), roughness: 0.7, grime: 1.3 }));
  const dark = mat('dark', () => ({ color: 'black', grime: 0, roughness: 1 }));
  const suit = !dressed ? wax
    : options.pale ? mat('coatPale', () => ({ color: 'paper', map: mottle('coatPale', [150, 140, 118], 0.14), roughness: 0.95, grime: 1.4 }))
    : coat ? mat('coat', () => ({ color: 'cloth', map: mottle('coat', [52, 50, 46], 0.18), roughness: 0.95, grime: 1.2 }))
    : mat('uniform', () => ({ color: 'petrol', map: mottle('uniform', [38, 74, 78], 0.18), roughness: 0.95, grime: 1.2 }));
  const jacket = coat || !dressed ? suit : mat('jacket', () => ({ color: 'petrol', map: tex('jacket', jacketTexture), roughness: 0.95, grime: 1.2 }));
  const trousers = dressed ? mat('trousers', () => ({ color: 'cloth', map: mottle('trousers', [40, 36, 32], 0.2), roughness: 0.95, grime: 1.2 })) : wax;
  const fat = dressed ? 1.12 : 1;
  const F = `${dressed ? 'd' : 'n'}`;

  // Becken und Rumpf
  const pelvis = joint(body, 0, 0.94);
  mesh(geo(`pelvis${F}`, () => loft(dressed ? [[-0.13, 0.08, 0.075], [-0.05, 0.15, 0.095, 0, -0.01], [0.06, 0.14, 0.085], [0.17, 0.12, 0.08]] : [[-0.13, 0.085, 0.08], [-0.05, 0.16, 0.108, 0, -0.01], [0.06, 0.155, 0.1], [0.17, 0.132, 0.088]], 16)), dressed ? trousers : wax, pelvis);
  const spine = joint(pelvis, 0, 0.14);
  const chestKey = `chest:${v}:${sit ? 's' : 't'}`;
  if (coat && !sit) {
    const pale = !!options.pale;
    root.userData.coat = mesh(geo('coat', () => coatGeometry()), mat(`coatBody${pale}`, () => ({ color: pale ? 'paper' : 'cloth', map: tex(`coat:${pale}`, () => coatTexture(pale)), roughness: 0.95, grime: 1.2 })), spine);
  } else mesh(geo(chestKey, () => {
    const rings: Ring[] = [
      [-0.05, 0.132 * fat, 0.088 * fat], [0.1, 0.148 * fat, 0.098 * fat], [0.24, 0.168 * fat, 0.115 * fat, 0, 0.008],
      [0.33, 0.176 * fat, 0.1 * fat], [0.385, 0.15 * fat, 0.082 * fat], [0.425, 0.075, 0.064], [0.46, 0.05, 0.052],
    ];
    if (dressed) rings.unshift([-0.24, 0.2, 0.165, 0, 0.012], [-0.16, 0.185, 0.145]);
    return loft(rings, 20);
  }), jacket, spine);
  const neck = joint(spine, 0, 0.44);
  mesh(geo('neck', () => loft([[-0.02, 0.05, 0.052], [0.07, 0.043, 0.046], [0.16, 0.045, 0.05]], 10)), v === 'maske' ? dark : wax, neck);
  const head = joint(neck, 0, 0.13);
  head.scale.setScalar(1.1);

  // Kopf
  const face = new Group();
  face.position.set(0, 0.1, 0.1);
  head.add(face);
  if (v === 'maske') {
    // Kopf in dunkles Tuch gewickelt, davor der Gipsabdruck eines Spenders: Augen geschlossen, etwas schief gebunden.
    const wrap = mat('wrap', () => ({ color: 'black', map: mottle('wrap', [30, 28, 26], 0.3), roughness: 1 }));
    mesh(geo('skull:blank', () => skull({ sockets: 0, nose: 0, mouth: 0, brow: 0 })), wrap, head, 0, 0.1, 0);
    const holder = joint(head, 0.004, 0.096, 0.012);
    holder.rotation.set(0.03, 0.05, -0.07);
    const closed = mesh(geo('mask:0', () => maskGeometry(0)), mat('plaster', () => ({ color: 'white', map: tex('plaster:0', () => plasterTexture(0.4, 0)), roughness: 0.9, grime: 1.6 })), holder);
    // Zweite Maske mit offenen Augen. Sie ist nur zu sehen, während der Spieler blinzelt und einen Moment danach.
    const open = mesh(geo('mask:1', () => maskGeometry(1)), mat('plasterOpen', () => ({ color: 'white', map: tex('plaster:1', () => plasterTexture(0.4, 1)), roughness: 0.9, grime: 1.6 })), holder);
    open.visible = false;
    // Dritte Maske: Kiefer aufgerissen, Band läuft heraus. Nur aus nächster Nähe und nur für einen Moment (setFace in gestaltMotion.ts).
    const tape = mat('tape', () => ({ color: 'black', map: mottle('tape', [34, 24, 18], 0.4), roughness: 0.55, grime: 0.2, doubleSided: true }));
    const scream = joint(holder, 0, 0);
    mesh(geo('mask:2', () => maskGeometry(1, 1)), mat('plasterScream', () => ({ color: 'white', map: tex('plaster:2', () => plasterTexture(0.4, 1, true)), roughness: 0.9, grime: 1.6 })), scream);
    mesh(geo('tape:mouth', () => tapeGeometry(true)), tape, scream, 0, -0.095, 0);
    scream.visible = false;
    const hair = mesh(geo('tape:hair', () => tapeGeometry(false).translate(0, -0.1, 0)), tape, head, 0, 0.1, 0);
    hair.receiveShadow = false;
    root.userData.mask = closed;
    root.userData.maskOpen = open;
    root.userData.maskScream = scream;
    root.userData.hair = hair;
    const strap = mesh(geo('strap', () => new CylinderGeometry(0.094, 0.094, 0.012, 24, 1, true)), dark, head, 0, 0.125, -0.004);
    strap.scale.set(0.93, 1, 1.12); strap.rotation.x = 0.12;
  } else {
    const headMat = v === 'belegschaft' ? mat('smear', () => ({ color: 'clay', map: tex('smear', () => smearTexture(0.37)), roughness: 0.75, grime: 0.6 })) : wax;
    const skullGeo = geo('skull:face', () => skull({ sockets: 0.55, nose: 0.8, mouth: 0.4, brow: 0.6 }));
    mesh(skullGeo, headMat, head, 0, 0.1, 0);
    if (v === 'belegschaft') {
      // Frisur von 1979 und zwei Geisterbilder des Kopfes, wie bei schlechtem Empfang
      mesh(geo('hair', () => {
        const g = skull({ sockets: 0, nose: 0, mouth: 0, brow: 0 }, 1.09);
        const hp = g.getAttribute('position');
        for (let i = 0; i < hp.count; i++) {
          const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
          if (z > 0.035 && y < 0.07) hp.setXYZ(i, x * 0.8, y, z * 0.55);
          if (y < -0.07) hp.setXYZ(i, x * 0.8, y, z * 0.7);
        }
        g.computeVertexNormals();
        return g;
      }), mat('hair', () => ({ color: 'black', map: mottle('hair', [16, 11, 8], 0.3), roughness: 0.6, grime: 0.5 })), head, 0, 0.105, -0.004);
      const ghostMat = mat('ghost', () => ({ color: 'clay', map: tex('smear2', () => smearTexture(0.68)), opacity: 0.13, grime: 0 }));
      const ghosts: Mesh[] = [];
      for (const [dx, sx] of [[0.035, 1.1], [-0.05, 1.15]] as const) {
        const gm = mesh(skullGeo, ghostMat, head, dx, 0.1, 0.004);
        gm.scale.set(sx, 1, 1.02); gm.castShadow = false; gm.renderOrder = 2;
        ghosts.push(gm);
      }
      root.userData.ghosts = ghosts;
      mesh(geo('collar', () => loft([[0.4, 0.062, 0.062], [0.47, 0.058, 0.06]], 12)), mat('shirt', () => ({ color: 'cream', map: mottle('shirt', [140, 132, 112], 0.1), grime: 1.4 })), spine);
    }
  }

  // Arme
  const rig: Partial<GestaltRig> = { pelvis, spine, neck, head, coat: root.userData.coat as Mesh | undefined };
  for (const side of [-1, 1] as const) {
    const sh = joint(spine, side * (coat && !sit ? 0.183 : 0.195 * (dressed ? 1.05 : 1)), coat && !sit ? 0.335 : 0.365);
    mesh(geo(`upperArm${F}`, () => loft([[0.045, 0.012 * fat, 0.016 * fat], [0.034, 0.03 * fat, 0.034 * fat], [0.012, 0.044 * fat, 0.047 * fat], [-0.02, 0.05 * fat, 0.053 * fat], [-0.06, 0.05 * fat, 0.053 * fat], [-0.29, 0.038 * fat, 0.04 * fat], [-0.32, 0.036 * fat, 0.036 * fat]], 10)), suit, sh);
    const el = joint(sh, 0, -0.31);
    mesh(geo(`foreArm${F}`, () => loft([[0.02, 0.034 * fat, 0.034 * fat], [-0.06, 0.04 * fat, 0.039 * fat], [-0.28, 0.027 * fat, 0.031 * fat], [-0.31, 0.024, 0.02]], 10)), suit, el);
    // Hand in einem Stück: Finger etwas zu lang, leicht gekrümmt
    const hand = mesh(geo(`hand${side}`, () => {
      const parts: BufferGeometry[] = [loft([[0.01, 0.022, 0.014], [-0.05, 0.04, 0.013], [-0.095, 0.036, 0.011]], 8).toNonIndexed()];
      for (let f = 0; f < 4; f++) {
        const len = [0.108, 0.132, 0.124, 0.09][f];
        const g = new CapsuleGeometry(0.0078, len, 2, 5).toNonIndexed();
        g.translate(0, -len / 2, 0); g.rotateX(-0.3 - f * 0.08); g.translate((f - 1.5) * 0.0185, -0.092, 0);
        parts.push(g);
      }
      const th = new CapsuleGeometry(0.009, 0.05, 2, 5).toNonIndexed();
      th.translate(0, -0.03, 0); th.rotateX(-0.3); th.rotateZ(side * 0.6); th.translate(side * 0.036, -0.03, 0.006);
      parts.push(th);
      const merged = mergeGeometries(parts);
      merged.computeVertexNormals();
      return merged;
    }), coat ? mat('hand', () => ({ color: 'clay', map: mottle('hand', [92, 80, 68], 0.34), roughness: 0.7, grime: 1.5 })) : wax, el, 0, -0.31, 0);
    hand.rotation.y = side * 0.5;
    if (side < 0) { rig.shoulderL = sh; rig.elbowL = el; } else { rig.shoulderR = sh; rig.elbowR = el; }
  }

  // Beine
  const flare = v === 'belegschaft' ? 1 : 0;
  for (const side of [-1, 1] as const) {
    const hip = joint(pelvis, side * 0.088, -0.045);
    mesh(geo(`thigh${F}`, () => loft([[0.03, 0.07 * fat, 0.075 * fat], [-0.02, 0.08 * fat, 0.086 * fat], [-0.12, 0.074 * fat, 0.08 * fat], [-0.4, 0.05 * fat, 0.055 * fat], [-0.44, 0.047 * fat, 0.05 * fat]], 10)), trousers, hip);
    const knee = joint(hip, 0, -0.43);
    mesh(geo(`shin${F}${flare}`, () => loft([[0.02, 0.047 * fat, 0.05 * fat], [-0.1, 0.05 * fat, 0.056 * fat, 0, -0.008], [-0.36, 0.032 + flare * 0.04, 0.036 + flare * 0.045], [-0.42, 0.03 + flare * 0.055, 0.034 + flare * 0.06]], 10)), trousers, knee);
    const foot = mesh(geo('foot', () => new SphereGeometry(1, 12, 8)), dressed ? dark : wax, knee, 0, -0.445, 0.055);
    foot.scale.set(0.043, 0.034, 0.118);
    if (side < 0) { rig.hipL = hip; rig.kneeL = knee; } else { rig.hipR = hip; rig.kneeR = knee; }
  }
  const full = rig as GestaltRig;

  // Schild mit Nummer
  const nr = String(options.number ?? 231).padStart(4, '0');
  const tagMat = mat(`tag:${nr}`, () => ({ color: 'paper', map: tex(`tag:${nr}`, () => tagTexture(['ANDENKEN', `NR. ${nr}`])), grime: 1, doubleSided: true }));
  const tagGeo = geo('tag', () => new PlaneGeometry(0.085, 0.042));
  if (v === 'verhuellt') mesh(tagGeo, tagMat, full.kneeR, 0.05, -0.37, 0.05).rotation.set(0.2, 0.6, 0.3); // Zettel am Knöchel
  else mesh(tagGeo, tagMat, spine, -0.085, 0.27, coat && !sit ? 0.127 : dressed ? 0.131 : 0.117).rotation.set(-0.12, -0.25, 0.04);

  root.userData.rig = full;
  root.userData.body = body;
  root.userData.head = head;
  root.userData.face = face;
  root.scale.setScalar((options.height ?? 1.93) / 1.86);

  if (v === 'verhuellt') {
    // Unter dem Laken steht ein ganzer Körper, zu sehen sind nur Unterschenkel und Füße.
    applyPose(full, { ...POSES.gerade, hipL: [0, 0.12, -0.02], hipR: [0, -0.3, 0.03] });
    body.position.y = 0.012;
    const sheet = mesh(sheetGeometry(0.25, 0.8, 0.55), mat('sheet', () => ({ color: 'white', map: tex('sheet', sheetTexture), roughness: 1, grime: 1.5, doubleSided: true })), root);
    root.userData.sheet = sheet;
  } else {
    applyPose(full, options.pose ?? (sit ? POSES.sitzen : POSES.schief));
    groundGestalt(root);
  }
  return root;
}
