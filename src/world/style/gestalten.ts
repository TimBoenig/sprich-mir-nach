import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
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
import { Figur, gast, type FigurName, type Gast, type Gelenk, type Wesen } from './figur';
import type { MaterialSpec } from './materials';
import { zubehoer } from './zubehoer';

/** Was die Figur vom Stil braucht. Passt auf `style.materials` und auf den einfachen Ersatz-Stil der Welt. */
export interface GestaltMaterials { make(spec: never): Material }

/**
 * Die Figuren im Spiel: Gäste von 1979, von denen nur die Hülle geblieben ist. Körper, Kleidung und Gesicht kommen aus `figur.ts`.
 *  - Vor dem Kippen sehen sie aus wie gewöhnliche Menschen in Sonntagskleidung (`heil`), danach sind es dieselben Leute, grau, leer und verdreckt (`leer`).
 *  - `gast`: einer der zehn Gäste, je nach Zufallszahl. `maske` und `belegschaft` sind alte Namen dafür.
 *  - `verhuellt`: dieselbe Figur unter einem Abdecklaken, das Gesicht drückt sich durch den Stoff.
 * Die Figur steht mit den Füßen im Ursprung und schaut nach +Z.
 * `userData.rig` enthält die Gelenke, `userData.figur` das Netz, `userData.head` und `userData.face` den Kopf und den Punkt vor dem Gesicht.
 */
export type GestaltVariant = 'gast' | 'maske' | 'verhuellt' | 'belegschaft';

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

export type Wer = Gast | 'morgenroth' | 'margit' | 'kopie' | 'lauscher' | Wesen;
/** Wer nicht nach dem Verfall geht: `heil` und `leer` stehen fest. `form`: Es gibt nur einen Körper, auch wenn die Figur sich leer bewegt. */
const EIGEN: Partial<Record<Wer, { zustand?: 'heil' | 'leer'; form?: FigurName; schild?: boolean; gross?: number }>> = {
  morgenroth: { zustand: 'heil', form: 'morgenroth' },
  lauscher: { zustand: 'leer', form: 'lauscher' },
  kopie: { zustand: 'leer', form: 'kopie', schild: true },
  // Die Erscheinungen (wesenteile.ts). `gross`: größer als ein Gast
  pfoertner: { zustand: 'leer', form: 'pfoertner', gross: 1.06 },
  kameramann: { zustand: 'leer', form: 'kameramann' },
  tapetenmann: { zustand: 'leer', form: 'tapetenmann', gross: 1.08 },
  blindekuh: { zustand: 'leer', form: 'blindekuh' },
  kauernde: { zustand: 'leer', form: 'kauernde' },
};
export const festerZustand = (wer: string): 'heil' | 'leer' | undefined => EIGEN[wer as Wer]?.zustand;
/** Der Vater und der Lauscher tragen keine Nummer, die Kopie immer. */
export const ohneSchild = (wer: string): boolean => !!festerZustand(wer) && !EIGEN[wer as Wer]?.schild;
export const formName = (wer: string, leer: boolean): FigurName => EIGEN[wer as Wer]?.form ?? ((leer ? `${wer}_leer` : wer) as FigurName);

export interface GestaltOptions {
  /** Standard `gast`. */
  variant?: GestaltVariant;
  /** Körpergröße des Herrn in Metern, Standard 1.80. Die Dame ist entsprechend kleiner. */
  height?: number;
  pose?: GestaltPose;
  /** Nummer auf dem Schild. */
  number?: number;
  /** Zufallszahl 0 bis 1 für kleine Abweichungen. */
  seed?: number;
  /** Sitzend, Hände auf den Knien. */
  sit?: boolean;
  /** Wer dasteht. Ohne Angabe entscheidet `seed`. */
  wer?: Wer;
  /** Von Anfang an leer statt heil. */
  leer?: boolean;
}

export type GestaltRig = Record<Gelenk, Object3D>;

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
  /** So steht ein gewöhnlicher Mensch und wartet. */
  locker: {
    spine: [0.02, 0.04, 0.01], neck: [0.02, 0, 0],
    shoulderL: [0.04, 0, -0.03], shoulderR: [-0.06, 0, 0.03], elbowL: 0.12, elbowR: 0.2,
    hipL: [0, -0.14, -0.03], hipR: [-0.06, 0.16, 0.03], kneeL: 0, kneeR: 0.12,
  },
  /** Hände vor dem Bauch zusammengelegt, wie jemand, der höflich wartet. */
  hoeflich: {
    spine: [0.02, 0, 0], neck: [0.04, 0, 0],
    shoulderL: [-0.08, 0.72, -0.04], shoulderR: [-0.1, -0.74, 0.04], elbowL: 1.05, elbowR: 0.98,
    hipL: [0, -0.08, -0.02], hipR: [0, 0.1, 0.02], kneeL: 0.02, kneeR: 0.02,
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
  /** Morgenroth im Sessel: zurückgesunken, Kopf geneigt, Unterarme auf den Lehnen. */
  versunken: {
    pelvis: [-0.3, 0, 0.02], spine: [0.24, 0, 0.03], neck: [0.08, 0, 0],
    shoulderL: [-0.2, 0, -0.26], shoulderR: [-0.14, 0, 0.28], elbowL: 0.84, elbowR: 0.86,
    hipL: [-1.2, 0.16, -0.05], hipR: [-1.24, -0.12, 0.05], kneeL: 1.42, kneeR: 1.5,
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
/** Vor dem Kippen: nichts davon fällt auf. */
export const HEILE_POSES = ['locker', 'gerade', 'hoeflich'] as const;
/** Danach: Haltungen, zwischen denen eine stehende Figur wechselt, wenn niemand hinsieht. */
export const STANDING_POSES = ['schief', 'gerade', 'blick', 'haengend', 'zurueck', 'schritt'] as const;

export function applyPose(rig: GestaltRig, pose: GestaltPose): void {
  const set = (g: Object3D, r?: [number, number, number]): void => { if (r) g.rotation.set(r[0], r[1], r[2]); };
  set(rig.pelvis, pose.pelvis ?? [0, 0, 0]);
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
/** Tiefster und höchster Punkt des Körpers in Weltkoordinaten. */
function hoehe(root: Group): { min: number; max: number } {
  const figur = root.userData.figur as Figur | undefined;
  if (figur?.form) return figur.hoehe();
  box.setFromObject(root.userData.body as Group);
  return { min: box.min.y, max: box.max.y };
}
/** Nach einem Haltungswechsel aufrufen: stellt die Figur wieder mit den Füßen auf den Boden. */
export function groundGestalt(root: Group): void {
  const body = root.userData.body as Group;
  body.rotation.z = 0;
  body.position.y = 0;
  // Eltern zuerst: Gerade aufgestellte Figuren in tiefer liegenden Räumen versinken sonst im Boden.
  root.updateWorldMatrix(true, true);
  const { min } = hoehe(root), base = root.getWorldPosition(basePos).y;
  if (Number.isFinite(min)) body.position.y = (base - min) / (root.scale.y || 1);
}

/** Hängt die Figur kopfüber unter eine Decke in `height` Metern über ihrem Ursprung (mit einer Kriechhaltung). */
export function hangGestalt(root: Group, height: number): void {
  const body = root.userData.body as Group;
  body.rotation.z = Math.PI;
  body.position.y = 0;
  root.updateWorldMatrix(true, true);
  const { max } = hoehe(root);
  if (Number.isFinite(max)) body.position.y = (root.getWorldPosition(basePos).y + height - max) / (root.scale.y || 1);
}

const materialFor = (materials: GestaltMaterials, key: string, spec: () => MaterialSpec): Material => {
  let mats = matCache.get(materials);
  if (!mats) matCache.set(materials, (mats = new Map()));
  let m = mats.get(key);
  if (!m) mats.set(key, (m = materials.make(spec() as never)));
  return m;
};

/** Gipsabdruck eines Gesichts, einmal mit geschlossenen und einmal mit offenen Augen (Requisite `gipsmaske`). */
export function gipsmaske(materials: GestaltMaterials, offen: boolean): { geo: BufferGeometry; mat: Material } {
  const k = offen ? 1 : 0;
  return {
    geo: geo(`mask:${k}`, () => maskGeometry(k)),
    mat: materialFor(materials, `plaster:${k}`, () => ({ color: 'white', map: tex(`plaster:${k}`, () => plasterTexture(0.4, k)), roughness: 0.9, grime: 1.6 })),
  };
}

/** Größe, für die die Haltungen und das Laken gebaut sind. */
const NORM = 1.8;

export function createGestalt(materials: GestaltMaterials, options: GestaltOptions = {}): Group {
  const verhuellt = options.variant === 'verhuellt';
  const seed = options.seed ?? 0.37;
  const sit = options.sit ?? false;
  const root = new Group();
  root.name = `gestalt-${options.variant ?? 'gast'}`;
  const body = new Group();
  root.add(body);
  const wer = verhuellt ? 'herr' : options.wer ?? gast(seed * 71.3);
  const figur = new Figur(materials, body, formName(wer, !!options.leer));
  const rig: GestaltRig = figur.gelenke;

  // Schild mit Nummer
  const SCHILD: Partial<Record<Wer, [number, number]>> = { margit: [0.17, 0.2], kopie: [0.2, 0.15] };
  const nr = String(options.number ?? 231).padStart(4, '0');
  const tag = mesh(geo('tag', () => new PlaneGeometry(0.085, 0.042)),
    materialFor(materials, `tag:${nr}`, () => ({ color: 'paper', map: tex(`tag:${nr}`, () => tagTexture(['ANDENKEN', `NR. ${nr}`])), grime: 1, doubleSided: true })), verhuellt ? rig.kneeR : rig.spine);
  if (verhuellt) { tag.position.set(0.05, -0.34, 0.06); tag.rotation.set(0.2, 0.6, 0.3); }
  else { const [ty, tz] = SCHILD[wer] ?? [0.17, 0.185]; tag.position.set(-0.085, ty, tz); tag.rotation.set(-0.16, -0.32, 0.04); }
  root.userData.schildLage = (): void => { const s = verhuellt ? undefined : figur.form?.kopf.schild; if (s) { tag.position.set(s[0], s[1], s[2]); tag.rotation.set(s[3], s[4], 0.04); } };

  // Die Nummer bekommt erst, wer nicht mehr nach Hause geht
  tag.visible = verhuellt || ((!!options.leer || festerZustand(wer) === 'leer') && !ohneSchild(wer));
  root.userData.schild = tag;
  root.userData.rig = rig;
  root.userData.figur = figur;
  root.userData.wer = wer;
  root.userData.body = body;
  root.userData.head = rig.head;
  root.userData.face = figur.gesicht;
  root.scale.setScalar(((options.height ?? 1.8) / NORM) * (EIGEN[wer]?.gross ?? 1));

  const stehen = (): void => {
    if (verhuellt) return;
    root.userData.schildLage();
    groundGestalt(root);
  };
  if (verhuellt) {
    // Unter dem Laken steht ein ganzer Körper, zu sehen sind nur Unterschenkel und Füße.
    applyPose(rig, { ...POSES.gerade, hipL: [0, 0.12, -0.02], hipR: [0, -0.3, 0.03] });
    body.scale.set(0.86, 0.97, 0.86);
    rig.head.scale.setScalar(0.8);
    const sheet = mesh(sheetGeometry(0.25, 0.8, 0.55), materialFor(materials, 'sheet', () => ({ color: 'white', map: tex('sheet', sheetTexture), roughness: 1, grime: 1.5, doubleSided: true })), root);
    root.userData.sheet = sheet;
  } else {
    applyPose(rig, options.pose ?? (sit ? POSES.sitzen : options.leer ? POSES.schief : POSES.locker));
    stehen();
  }
  figur.bereit = stehen;
  if (!verhuellt) root.userData.zubehoer = zubehoer(wer, rig, figur, materials);
  return root;
}
