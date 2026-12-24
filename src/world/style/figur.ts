import { augenMitte, ZUSATZ, zusatzformen } from './mimik';
import {
  Bone,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Matrix4,
  Ray,
  Skeleton,
  SkinnedMesh,
  Sphere,
  SRGBColorSpace,
  Texture,
  Vector3,
  type Material,
  type Object3D,
} from 'three';

/**
 * Die menschlichen Figuren: zehn Gäste, je einmal heil (Gast von 1979) und einmal leer (Rohling), dazu die Figuren, die es nur einmal gibt: Dr. Morgenroth, Margit, die Kopie des Spielers und der Lauscher.
 * Form, Gewichte, Gesichtsformen und Oberfläche liegen fertig in `public/figur/` und kommen aus `tools/figur/` (docs/figuren.md).
 * Eine Figur ist ein einziges Netz mit Gelenken. Aus der Ferne wird ein grobes Netz über denselben Punkten gezeichnet.
 */
/** Die gewöhnlichen Gäste, abwechselnd Mann und Frau. Jeder hat ein eigenes Gesicht und eigene Kleidung (`tools/figur/vorlagen.py`). */
export const GAESTE = ['herr', 'oma', 'student', 'sekretaerin', 'opa', 'maedel', 'vertreter', 'dame', 'lehrer', 'mutter'] as const;
export type Gast = (typeof GAESTE)[number];
/** Der wievielte Gast: wer nebeneinander steht, bekommt fortlaufende Nummern und damit verschiedene Leute. */
export const gast = (i: number): Gast => GAESTE[((Math.floor(i) % GAESTE.length) + GAESTE.length) % GAESTE.length];
/** Wer unter dieser ID steht. Dieselbe ID ist immer derselbe Gast, `gang_r_1` bis `gang_r_4` oder die Reihen `lager_r_11` bis `lager_r_34` sind lauter verschiedene. */
export function gastFuer(id: string): Gast {
  const [, name, nr] = /^(.*?)(\d*)$/.exec(id)!;
  let h = 7;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 100003;
  const n = Number(nr || 0);
  return gast(h + (n % 10) + Math.floor(n / 10) * 3);
}
/** Die Erscheinungen im Haus, jede mit eigenem Körper (wesenteile.ts, src/dread). */
export const WESEN = ['pfoertner', 'kameramann', 'tapetenmann', 'blindekuh', 'kauernde'] as const;
export type Wesen = (typeof WESEN)[number];
export const FIGUREN = [...GAESTE, ...GAESTE.map((g) => `${g}_leer` as const), 'morgenroth', 'margit', 'margit_leer', 'kopie', 'lauscher', ...WESEN] as const;
export type FigurName = (typeof FIGUREN)[number];
/** Wie weit die Kopie des Spielers entwickelt ist: weiß wie Fotopapier, halb, ganz (`_voll`). `''` ist der Spieler selbst, ohne dunkle Augenhöhlen (Spiegel, Enden). Nur `kopie` hat mehrere Oberflächen. */
export type Stufe = '' | '_voll' | '_halb' | '_blass';
/** Gesichtsformen, in dieser Reihenfolge gespeichert. */
export const GESICHTER = ['zu', 'offen', 'laecheln', 'schrei'] as const;
/** Alle Gesichtsformen des Netzes: die gespeicherten und die beim Laden gerechneten (mimik.ts). Wer selbst ein Netz baut, braucht so viele Werte. */
export const MIENEN = [...GESICHTER, ...ZUSATZ] as const;
export type Miene = (typeof MIENEN)[number];

export const GELENKE = ['pelvis', 'spine', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'hipL', 'hipR', 'kneeL', 'kneeR',
  'handL', 'handR', 'fingerL', 'fingerR', 'tipL', 'tipR', 'footL', 'footR'] as const;
export type Gelenk = (typeof GELENKE)[number];
/** Zwei Gelenke mehr als in der Datei: die Augäpfel, sie hängen am Kopf. */
export const AUGEN = ['augeL', 'augeR'] as const;
export const AUGE_AB = GELENKE.length;
const ELTERN = [-1, 0, 1, 2, 1, 1, 4, 5, 0, 0, 8, 9, 6, 7, 12, 13, 14, 15, 10, 11];
const KOPF = GELENKE.indexOf('head');

export interface FigurKopf {
  vertices: number; triangles: number; far: number;
  min: number[]; max: number[];
  joints: number[][];
  /** Wo das Nummernschild hängt: Lage am Rumpfgelenk, dann Drehung um X und Y. */
  schild?: number[];
  /** Teile der Figur (Kopf, Haare, Kragen …): erster Punkt und Zahl der Punkte. */
  parts: Record<string, [number, number]>;
  eye: number; top: number; face: number[];
  morphs: { name: string; count: number; scale: number }[];
  blocks: Record<string, number>;
}
export interface FigurForm {
  kopf: FigurKopf;
  nah: BufferGeometry;
  fern: BufferGeometry;
  /** Je Gelenk, danach je Auge. */
  inverses: Matrix4[];
  /** Mitte der Augäpfel in Ruhe. */
  augen: [Vector3, Vector3];
  /** Punkte, die beim Aufstellen den Boden oder die Decke berühren können, je mit dem Gelenk, an dem sie hängen (Lage relativ zum Gelenk). */
  fuehler: { gelenk: number; p: Vector3 }[];
}

const KUGEL = new Sphere(new Vector3(0, 0.9, 0), 1.45);
const strahl = new Ray(), umkehr = new Matrix4(), treffer = new Vector3();
const KASTEN = new Box3(new Vector3(-0.35, 0, -0.25), new Vector3(0.35, 1.8, 0.3));

/**
 * Lange Schöße (Uniform des Pförtners, Margits Strickjacke) hängen in der Datei zur Hälfte am Becken, dann stößt bei jedem Schritt der Schenkel hindurch.
 * Vorn sollen sie dem Schenkel folgen wie die Röcke in `tools/figur/bauen.py`, hinten bleibt der Stoff am Gesäß.
 */
function langerSchoss(kopf: FigurKopf, pos: Float32Array, si: Uint8Array, sw: Uint8Array): void {
  const saum = kopf.parts.saum;
  if (!saum) return;
  const g = (n: Gelenk): number => GELENKE.indexOf(n), hueft = kopf.joints[g('hipL')][1], knie = kopf.joints[g('kneeL')][1], glatt = (x: number, a: number, b: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let unten = Infinity;
  for (let i = saum[0]; i < saum[0] + saum[1]; i++) unten = Math.min(unten, pos[i * 3 + 1]);
  if (unten > hueft - 0.25) {
    // Sakko oder Pullover: Der Saum steht vorn etwas ab, sonst sieht er ausgefranst aus, sobald ein Bein vorsteht
    for (let i = saum[0]; i < saum[0] + saum[1]; i++) {
      const x = pos[i * 3], z = pos[i * 3 + 2], ab = 0.014 * glatt(pos[i * 3 + 1], unten + 0.16, unten + 0.03) * glatt(z, -0.06, 0.03), l = Math.hypot(x, z) || 1;
      pos[i * 3] += (x / l) * ab * 0.6; pos[i * 3 + 2] += (z / l) * ab;
    }
    return;
  }
  // Endet der Rock am Knie, fällt der Saum im Sitzen vorn darüber, statt in der Mitte offen zu stehen
  const kurz = unten > knie - 0.1 ? 0.8 : 0;
  for (let i = saum[0]; i < saum[0] + saum[1]; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], vorn = glatt(z, -0.05, 0.05), alt = [0, 1, 2, 3].reduce((w, c) => w + (si[i * 4 + c] === g('pelvis') ? 0 : sw[i * 4 + c] / 255), 0);
    const bein = Math.max(alt, glatt(y - hueft, 0.045, -0.05) * vorn), rechts = glatt(x, -0.05, 0.05), k = Math.max(glatt(y, knie + 0.05, knie - 0.12) * 0.95, kurz * vorn * glatt(y, unten + 0.14, unten + 0.02));
    // Vier Plätze, fünf Gelenke: Der kleinste Anteil fällt weg
    const teile: [number, number][] = ([[g('pelvis'), 1 - bein], [g('hipR'), bein * rechts * (1 - k)], [g('hipL'), bein * (1 - rechts) * (1 - k)], [g('kneeR'), bein * rechts * k], [g('kneeL'), bein * (1 - rechts) * k]] as [number, number][]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const summe = teile.reduce((w, t) => w + t[1], 0);
    let rest = 255;
    teile.forEach(([j, w], c) => { const v = c === 3 ? rest : Math.min(rest, Math.round((w / summe) * 255)); si[i * 4 + c] = j; sw[i * 4 + c] = v; rest -= v; });
  }
}

/** Liest eine Datei aus `tools/figur/bauen.py`. */
export function leseFigur(buffer: ArrayBuffer): FigurForm {
  const len = new DataView(buffer).getUint32(0, true);
  const kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, len))) as FigurKopf;
  const at = (k: string): number => 4 + len + kopf.blocks[k];
  const n = kopf.vertices;
  const raw = new Uint16Array(buffer, at('position'), n * 3);
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = kopf.min[i % 3] + (raw[i] / 65535) * (kopf.max[i % 3] - kopf.min[i % 3]);
  const nah = new BufferGeometry();
  nah.setAttribute('position', new BufferAttribute(pos, 3));
  // Normalen als Float: 3-Byte-Attribute liegen auf manchen Grafikkarten ungünstig.
  const nb = new Int8Array(buffer, at('normal'), n * 3), nor = new Float32Array(n * 3);
  for (let i = 0; i < nor.length; i++) nor[i] = nb[i] / 127;
  nah.setAttribute('normal', new BufferAttribute(nor, 3));
  nah.setAttribute('uv', new BufferAttribute(new Uint16Array(buffer, at('uv'), n * 2), 2, true));
  const si = new Uint8Array(buffer, at('skinIndex'), n * 4).slice(), sw = new Uint8Array(buffer, at('skinWeight'), n * 4).slice();
  langerSchoss(kopf, pos, si, sw);
  nah.setAttribute('skinIndex', new BufferAttribute(si, 4));
  nah.setAttribute('skinWeight', new BufferAttribute(sw, 4, true));
  nah.setIndex(new BufferAttribute(new Uint16Array(buffer, at('index'), kopf.triangles * 3), 1));
  const fern = new BufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) fern.setAttribute(k, nah.getAttribute(k));
  fern.setIndex(new BufferAttribute(new Uint16Array(buffer, at('far'), kopf.far * 3), 1));
  nah.morphTargetsRelative = true;
  nah.morphAttributes.position = GESICHTER.map((name) => {
    const m = kopf.morphs.find((x) => x.name === name), out = new Float32Array(n * 3);
    if (m) {
      const id = new Uint16Array(buffer, at(`${name}:i`), m.count), d = new Int16Array(buffer, at(`${name}:d`), m.count * 3);
      for (let i = 0; i < m.count; i++) for (let k = 0; k < 3; k++) out[id[i] * 3 + k] = (d[i * 3 + k] / 32767) * m.scale;
    }
    return new BufferAttribute(out, 3);
  });
  for (const f of zusatzformen(kopf, pos, nah.morphAttributes.position[GESICHTER.indexOf('schrei')].array as Float32Array)) nah.morphAttributes.position.push(new BufferAttribute(f, 3));
  for (const g of [nah, fern]) { g.boundingSphere = KUGEL.clone(); g.boundingBox = KASTEN.clone(); }
  // Fühler: je Gelenk die Punkte, die in 14 Richtungen am weitesten außen liegen
  const fuehler: FigurForm['fuehler'] = [];
  const dirs: number[][] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if ((x !== 0 ? 1 : 0) + (y !== 0 ? 1 : 0) + (z !== 0 ? 1 : 0) !== 2 && (x || y || z)) dirs.push([x, y, z]);
  const best = GELENKE.map(() => dirs.map(() => ({ v: -Infinity, i: -1 })));
  for (let i = 0; i < n; i++) {
    // Der Rock hängt zwischen den Gelenken und zählt nicht mit
    if (sw[i * 4] < 200) continue;
    const b = best[si[i * 4]];
    for (let d = 0; d < dirs.length; d++) {
      const v = pos[i * 3] * dirs[d][0] + pos[i * 3 + 1] * dirs[d][1] + pos[i * 3 + 2] * dirs[d][2];
      if (v > b[d].v) { b[d].v = v; b[d].i = i; }
    }
  }
  best.forEach((list, gelenk) => {
    const j = kopf.joints[gelenk];
    for (const i of new Set(list.map((x) => x.i))) if (i >= 0) fuehler.push({ gelenk, p: new Vector3(pos[i * 3] - j[0], pos[i * 3 + 1] - j[1], pos[i * 3 + 2] - j[2]) });
  });
  // Jeder Augapfel bekommt sein eigenes Gelenk. Erst hier, die Fühler oben kennen nur die Gelenke der Datei
  const augen: [Vector3, Vector3] = [augenMitte(kopf, pos, true), augenMitte(kopf, pos, false)];
  AUGEN.forEach((name, a) => { const [von, zahl] = kopf.parts[name] ?? [0, 0]; for (let i = von; i < von + zahl; i++) si[i * 4] = AUGE_AB + a; });
  return { kopf, nah, fern, inverses: [...kopf.joints, ...augen.map((a) => a.toArray())].map((j) => new Matrix4().makeTranslation(-j[0], -j[1], -j[2])), augen, fuehler };
}

// ---------------------------------------------------------------- Laden

const formen = new Map<FigurName, FigurForm>();
const bilder = new Map<string, Texture>();
/** Wer auf seine Form wartet. Gibt `true` zurück, wenn sie da ist. */
const wartend = new Set<() => boolean>();
let geladen: Promise<void> | null = null;

const base = (): string => import.meta.env?.BASE_URL ?? './';
async function holen(name: FigurName): Promise<void> {
  for (let versuch = 0; ; versuch++) {
    try {
      const r = await fetch(`${base()}figur/${name}.bin`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      formen.set(name, leseFigur(await r.arrayBuffer()));
      for (const f of [...wartend]) if (f()) wartend.delete(f);
      return;
    } catch (e) {
      if (versuch >= 2) { console.warn(`[figur] ${name} nicht geladen`, e); return; }
      await new Promise((ok) => setTimeout(ok, 400 * (versuch + 1)));
    }
  }
}
/** Lädt alle Figuren einmal. Wird beim Start des Spiels angestoßen, mehrfach aufrufen schadet nicht. */
export function ladeFiguren(): Promise<void> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return Promise.resolve();
  // Auch die Bilder gleich holen, sonst wäre eine Figur beim Kippen einen Moment lang schwarz
  if (!geladen) { for (const n of FIGUREN) bild(n, ''); bild('kopie', '_voll'); bild('kopie', '_halb'); bild('kopie', '_blass'); }
  return (geladen ??= Promise.all(FIGUREN.map(holen)).then(() => { wartend.clear(); }));
}

/** Oberfläche einer Figur. */
function bild(name: FigurName, stufe: Stufe): Texture {
  const key = name + stufe;
  let t = bilder.get(key);
  if (t) return t;
  bilder.set(key, (t = new Texture()));
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.figur = true; // für warmup.ts
  if (typeof Image !== 'undefined') void male(key, t); // Tests laufen ohne Browser
  return t;
}
/** Bild neben dem Spiel auspacken: Zwanzig Gäste auf einmal hielten es sonst beim ersten Blick in einen vollen Raum an. */
async function male(key: string, t: Texture): Promise<void> {
  const url = `${base()}figur/${key}.webp`, breite = halb ? 512 : 1024;
  let bild: ImageBitmap | HTMLImageElement;
  try {
    const b = await (await fetch(url)).blob();
    bild = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(halb && { resizeWidth: breite, resizeQuality: 'high' as const }) });
    t.flipY = false; // ist schon gedreht, Three.js kann das bei ImageBitmap nicht
  } catch {
    const img = new Image();
    img.src = url;
    try { await img.decode(); } catch (e) { console.warn(`[figur] Bild ${key} nicht geladen`, e); return; }
    bild = img; t.flipY = true;
  }
  if (breite !== (halb ? 512 : 1024)) return; // Grafikstufe hat inzwischen gewechselt, das nächste Bild ist unterwegs
  t.dispose(); // andere Größe braucht neuen Platz auf der Karte
  t.image = bild; t.needsUpdate = true;
}
/** Auf der niedrigsten Grafikstufe halb so breite Bilder: ein Viertel des Speichers, bei 420 Zeilen nicht zu sehen. */
let halb = false;
export function setFigurDetail(niedrig: boolean): void {
  if (halb === niedrig) return;
  halb = niedrig;
  if (typeof Image !== 'undefined') for (const [key, t] of bilder) void male(key, t);
}
/** Bilder der Erscheinungen, die in keinem Raum stehen: warmup.ts lädt sie vorab, sonst hielte das Bild an, wenn eine auftaucht. */
export const wesenBilder = (): Texture[] => WESEN.map((n) => bild(n, ''));
/** Geladene Form, für Wesen, die sich nur einzelne Teile nehmen (src/world/props/nachhall.ts). */
export const figurForm = (name: FigurName): FigurForm | undefined => formen.get(name);

// ---------------------------------------------------------------- Figur

export interface FigurMaterials { make(spec: never): Material }
const matCache = new WeakMap<object, Map<string, Material>>();
/** hell: heller als für die Taschenlampe gemalt, für Orte mit schwachem Licht. */
export function figurMaterial(materials: FigurMaterials, name: FigurName, stufe: Stufe = '', hell = 1): Material {
  let m = matCache.get(materials);
  if (!m) matCache.set(materials, (m = new Map()));
  const key = `${name}${stufe}:${hell}`;
  let mat = m.get(key);
  if (!mat) {
    m.set(key, (mat = materials.make({ color: 'white', figur: true, doubleSided: true, map: bild(name, stufe), roughness: 0.82, grime: hell !== 1 ? 0.3 : name.endsWith('leer') || name === 'lauscher' || (WESEN as readonly string[]).includes(name) ? 0.5 : 0.15 } as never)));
    if (hell !== 1) (mat as unknown as { color: { multiplyScalar(k: number): void } }).color.multiplyScalar(hell);
  }
  return mat;
}

export class Figur {
  readonly mesh: SkinnedMesh;
  readonly gelenke: Record<Gelenk, Bone>;
  /** Liegt vor dem Gesicht, für Spiegel und Webcam-Bild. */
  readonly gesicht: Object3D;
  form: FigurForm | undefined;
  name: FigurName;
  private fern = false;
  private stufe: Stufe = '';
  private readonly bones: Bone[];
  /** Augäpfel, links und rechts. */
  readonly augen: [Bone, Bone];

  constructor(private readonly materials: FigurMaterials, parent: Object3D, name: FigurName) {
    this.name = name;
    this.bones = GELENKE.map((g) => { const b = new Bone(); b.name = g; return b; });
    this.gelenke = Object.fromEntries(GELENKE.map((g, i) => [g, this.bones[i]])) as Record<Gelenk, Bone>;
    ELTERN.forEach((e, i) => (e < 0 ? parent : this.bones[e]).add(this.bones[i]));
    this.augen = AUGEN.map((g) => { const b = new Bone(); b.name = g; this.gelenke.head.add(b); return b; }) as [Bone, Bone];
    this.gesicht = new Bone();
    this.gelenke.head.add(this.gesicht);
    this.mesh = new SkinnedMesh(new BufferGeometry(), figurMaterial(materials, name));
    this.mesh.name = 'figur';
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    this.mesh.morphTargetInfluences = MIENEN.map(() => 0);
    this.mesh.boundingSphere = KUGEL.clone();
    this.mesh.boundingBox = KASTEN.clone();
    // Anklicken trifft einen Quader um die Figur statt 24 000 einzelne Dreiecke.
    this.mesh.raycast = (ray, hits) => {
      const p = strahl.copy(ray.ray).applyMatrix4(umkehr.copy(this.mesh.matrixWorld).invert()).intersectBox(KASTEN, treffer);
      if (!p) return;
      const point = p.clone().applyMatrix4(this.mesh.matrixWorld), distance = point.distanceTo(ray.ray.origin);
      if (distance >= ray.near && distance <= ray.far) hits.push({ distance, point, object: this.mesh });
    };
    parent.add(this.mesh);
    // Grobe Lage der Gelenke, bis die Form geladen ist
    const y = [0.94, 1.08, 1.5, 1.6, 1.44, 1.44, 1.15, 1.15, 0.9, 0.9, 0.5, 0.5, 0.88, 0.88, 0.8, 0.8, 0.77, 0.77, 0.08, 0.08];
    this.lage(GELENKE.map((g, i) => [g.endsWith('L') ? ((i > 7 && i < 12) || i > 17 ? -0.09 : -0.2) : g.endsWith('R') ? ((i > 7 && i < 12) || i > 17 ? 0.09 : 0.2) : 0, y[i], 0]));
    this.gesicht.position.set(0, 0.07, 0.11);
    this.setze(name);
  }

  /** Lage der Gelenke in Ruhe (Meter, Figur steht auf 0). */
  ruhe: number[][] = [];
  private lage(j: number[][]): void {
    this.ruhe = j;
    ELTERN.forEach((e, i) => this.bones[i].position.set(j[i][0] - (e < 0 ? 0 : j[e][0]), j[i][1] - (e < 0 ? 0 : j[e][1]), j[i][2] - (e < 0 ? 0 : j[e][2])));
  }

  /** Tauscht Form und Oberfläche (heil gegen leer). Haltung und Gesicht bleiben. */
  setze(name: FigurName, danach?: () => void): void {
    this.name = name;
    const form = formen.get(name);
    if (!form) {
      if (typeof Image === 'undefined') return;
      void ladeFiguren();
      wartend.add(() => { if (this.name !== name) return true; if (!formen.has(name)) return false; this.setze(name); danach?.(); this.bereit?.(); return true; });
      return;
    }
    this.form = form;
    this.lage(form.kopf.joints);
    const h = form.kopf.joints[KOPF], f = form.kopf.face;
    this.gesicht.position.set(f[0] - h[0], f[1] - h[1], f[2] - h[2]);
    form.augen.forEach((a, i) => this.augen[i].position.set(a.x - h[0], a.y - h[1], a.z - h[2]));
    this.mesh.skeleton?.dispose();
    this.mesh.bind(new Skeleton([...this.bones, ...this.augen], form.inverses), new Matrix4());
    this.netz();
    this.mesh.visible = true;
    danach?.();
  }
  /** Wird gerufen, wenn die Form erst nach dem Bauen ankommt. */
  bereit?: () => void;

  private netz(): void {
    if (!this.form) return;
    this.mesh.geometry = this.fern ? this.form.fern : this.form.nah;
    this.mesh.material = figurMaterial(this.materials, this.name, this.stufe);
  }
  setzeStufe(stufe: Stufe): void { if (stufe !== this.stufe) { this.stufe = stufe; this.netz(); } }
  /** Grobes Netz ab ein paar Metern, mit etwas Abstand zwischen Hin und Her. */
  entfernung(d: number): void {
    const f = this.fern ? d > 3.9 : d > 4.4;
    if (f !== this.fern) { this.fern = f; this.netz(); }
  }
  gesichtsform(name: Miene, wert: number): void { this.mesh.morphTargetInfluences![MIENEN.indexOf(name)] = wert; }
  /** Zeichnet gerade das grobe Netz ohne Gesichtsformen? */
  get grob(): boolean { return this.fern; }
  /** Beide Augen auf einen Punkt richten (Lage relativ zum Kopfgelenk), so weit Augen sich drehen. Rückgabe: wie weit nach unten. */
  blicke(ziel: Vector3, dx = 0, dy = 0): number {
    let nick = 0;
    for (const a of this.augen) {
      const x = ziel.x - a.position.x, y = ziel.y - a.position.y, z = Math.max(0.05, ziel.z - a.position.z);
      nick = Math.min(0.42, Math.max(-0.36, -Math.atan2(y, Math.hypot(x, z)) + dy));
      a.rotation.set(nick, Math.min(0.55, Math.max(-0.55, Math.atan2(x, z) + dx)), 0, 'YXZ');
    }
    return nick;
  }

  /** Tiefster und höchster Punkt in Weltkoordinaten. Vorher `updateWorldMatrix(true, true)` am obersten Knoten aufrufen. */
  hoehe(): { min: number; max: number } {
    let min = Infinity, max = -Infinity;
    for (const f of this.form?.fuehler ?? []) {
      const e = this.bones[f.gelenk].matrixWorld.elements, y = e[1] * f.p.x + e[5] * f.p.y + e[9] * f.p.z + e[13];
      if (y < min) min = y;
      if (y > max) max = y;
    }
    return { min, max };
  }
}
