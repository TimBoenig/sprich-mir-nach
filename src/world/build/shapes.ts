import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { lazyTexture } from './lazyTexture';

/** Leuchtschilder: etwas unter Weiß, sonst blenden sie im dunklen Raum. */
const GLOW_LABEL = 0xadadad;

/** Formen-Helfer im Spielzeug-Look: abgerundete Kanten, wenige Polygone. Geometrien werden geteilt und nie freigegeben. */

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g as T;
}
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Quader mit abgerundeten Kanten (Standard 2,5 cm). Ursprung in der Mitte. */
export function rbox(w: number, h: number, d: number, mat: THREE.Material, bevel = 0.025): THREE.Mesh {
  // Eckig und nüchtern (docs/art.md, Regel 1): Kanten nur noch auf ausdrücklichen Wunsch gerundet (bevel < 0).
  // Größere Körper bekommen eine schmale Fase: Sie fängt das Licht wie eine echte Möbelkante.
  const min = Math.min(w, h, d);
  const fase = bevel > 0 && min >= 0.09 ? Math.min(0.014, min * 0.12) : 0;
  const b = bevel < 0 ? Math.max(0, Math.min(-bevel, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)) : fase;
  const key = `rb|${r3(w)}|${r3(h)}|${r3(d)}|${r3(b)}`;
  const geo = cached(key, () => (b < 0.004 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, bevel < 0 ? 2 : 1, b)));
  return new THREE.Mesh(geo, mat);
}

export function cyl(rTop: number, rBottom: number, h: number, mat: THREE.Material, seg = 14): THREE.Mesh {
  const geo = cached(`cy|${r3(rTop)}|${r3(rBottom)}|${r3(h)}|${seg}`, () => new THREE.CylinderGeometry(rTop, rBottom, h, seg));
  return new THREE.Mesh(geo, mat);
}

export function ball(r: number, mat: THREE.Material, seg = 12): THREE.Mesh {
  const geo = cached(`sp|${r3(r)}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))));
  return new THREE.Mesh(geo, mat);
}

export function capsule(r: number, len: number, mat: THREE.Material): THREE.Mesh {
  const geo = cached(`ca|${r3(r)}|${r3(len)}`, () => new THREE.CapsuleGeometry(r, len, 4, 10));
  return new THREE.Mesh(geo, mat);
}

export function disc(r: number, mat: THREE.Material, seg = 20, arc = Math.PI * 2): THREE.Mesh {
  const geo = cached(`di|${r3(r)}|${seg}|${r3(arc)}`, () => new THREE.CircleGeometry(r, seg, 0, arc));
  return new THREE.Mesh(geo, mat);
}

export function torus(r: number, tube: number, mat: THREE.Material): THREE.Mesh {
  const geo = cached(`to|${r3(r)}|${r3(tube)}`, () => new THREE.TorusGeometry(r, tube, 6, 18));
  return new THREE.Mesh(geo, mat);
}

/** Mesh positionieren und an ein Elternobjekt hängen. */
export function put<T extends THREE.Object3D>(parent: THREE.Object3D, obj: T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): T {
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz);
  parent.add(obj);
  return obj;
}

export interface LabelOptions {
  /** Breite der Tafel in Metern. Höhe ergibt sich aus dem Seitenverhältnis. */
  width?: number;
  aspect?: number;
  bg?: string; fg?: string;
  font?: string;
  /** Selbstleuchtend (Bildschirm, Leuchtschild). */
  glow?: boolean;
  /** Untergrund: Email mit Randlinie und Rostnarben oder ein benutztes Blatt Papier. Ohne Angabe glatt. */
  art?: 'emaille' | 'papier';
  /** Eigenes Material (z. B. vom Stil), das die Schrift als Bild bekommt. Wird mit der Tafel freigegeben. */
  material?: THREE.Material;
}

/**
 * Beschriftete Tafel (Türschild, Bildschirmtext). Schrift ist die eine Ausnahme von „keine Bildtexturen“:
 * Der Text wird zur Laufzeit auf ein Canvas gemalt. Ohne DOM (Tests) entsteht eine leere Tafel.
 * userData.setText(text) ändert den Text später.
 */
let labelMaterial: ((map: THREE.Texture) => THREE.Material) | null = null;
/** Der Stil liefert das Material für beleuchtete Schilder. null: selbstleuchtende Ersatztafeln. */
export function setLabelMaterial(fn: ((map: THREE.Texture) => THREE.Material) | null): void { labelMaterial = fn; }

/** Alter eines Schilds oder Zettels, immer gleich für denselben Text. */
function untergrund(g: CanvasRenderingContext2D, w: number, h: number, art: 'emaille' | 'papier', fg: string, text: string): void {
  let n = 7; for (const c of text) n = (n * 31 + c.charCodeAt(0)) % 2147483647;
  const r = (): number => (n = (n * 16807) % 2147483647) / 2147483647;
  g.save();
  if (art === 'emaille') {
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(255,250,235,0.22)'); v.addColorStop(0.3, 'rgba(255,250,235,0)'); v.addColorStop(1, 'rgba(70,40,15,0.2)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    // Randlinie mit eingezogenen Ecken, wie auf Straßenschildern
    const a = Math.max(5, h * 0.07), k = Math.max(6, h * 0.1);
    g.strokeStyle = fg; g.lineWidth = Math.max(2, h * 0.018); g.beginPath();
    g.moveTo(a + k, a); g.lineTo(w - a - k, a); g.arc(w - a, a, k, Math.PI, Math.PI / 2, true); g.lineTo(w - a, h - a - k); g.arc(w - a, h - a, k, -Math.PI / 2, Math.PI, true);
    g.lineTo(a + k, h - a); g.arc(a, h - a, k, 0, -Math.PI / 2, true); g.lineTo(a, a + k); g.arc(a, a, k, Math.PI / 2, 0, true); g.closePath(); g.stroke();
    // Abgeplatzte Stellen am Rand, darunter Rost, der nach unten läuft
    for (let i = 0; i < 4; i++) {
      const x = r() < 0.5 ? r() * w * 0.03 : w * (0.97 + r() * 0.03), y = h * r(), q = h * (0.015 + r() * 0.035);
      const lauf = g.createLinearGradient(0, y, 0, y + h * 0.4); lauf.addColorStop(0, 'rgba(120,58,20,0.4)'); lauf.addColorStop(1, 'rgba(120,58,20,0)');
      g.fillStyle = lauf; g.fillRect(x - q * 0.5, y, q, h * 0.4);
      for (const [c, f] of [['#7a3d18', 1.35], ['#22150e', 0.8]] as const) { g.fillStyle = c; g.beginPath(); for (let j = 0; j < 7; j++) { const b = (j / 7) * Math.PI * 2, d = q * f * (0.7 + r() * 0.6); g.lineTo(x + Math.cos(b) * d, y + Math.sin(b) * d); } g.closePath(); g.fill(); }
    }
  } else {
    // Papier: Falz, Fleck vom Becher, dunkler Rand
    const e = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.62);
    e.addColorStop(0, 'rgba(90,55,20,0)'); e.addColorStop(1, 'rgba(90,55,20,0.3)'); g.fillStyle = e; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(70,45,20,0.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h * (0.48 + r() * 0.04)); g.lineTo(w, h * (0.48 + r() * 0.04)); g.stroke();
    g.strokeStyle = 'rgba(255,250,230,0.35)'; g.beginPath(); g.moveTo(0, h * 0.5 + 2); g.lineTo(w, h * 0.5 + 2); g.stroke();
    if (r() < 0.6) { g.strokeStyle = 'rgba(96,52,18,0.24)'; g.lineWidth = h * 0.016; g.beginPath(); g.arc(w * (0.75 + r() * 0.2), h * (0.7 + r() * 0.2), h * 0.17, r() * 6, r() * 6 + 5.2); g.stroke(); }
  }
  g.restore();
}

export function label(text: string, opts: LabelOptions = {}): THREE.Mesh {
  const width = opts.width ?? 0.5, aspect = opts.aspect ?? 4;
  const geo = cached(`lb|${r3(width)}|${r3(aspect)}`, () => new THREE.PlaneGeometry(width, width / aspect));
  const hasDom = typeof document !== 'undefined';
  const state = { bg: opts.bg ?? '#F3E6C4', fg: opts.fg ?? '#2A1A10', text };
  const image = hasDom ? lazyTexture(512, Math.round(512 / aspect), (g, w, h) => {
    g.fillStyle = state.bg; g.fillRect(0, 0, w, h);
    if (opts.art) untergrund(g, w, h, opts.art, state.fg, state.text);
    g.fillStyle = state.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = state.text.split('\n');
    const breit = opts.art === 'emaille' ? 0.76 : 0.9;
    let size = Math.floor((h * (opts.art === 'emaille' ? 0.56 : 0.62)) / lines.length);
    const fam = opts.font ?? '"Helvetica Neue", Helvetica, Arial, sans-serif';
    g.font = `600 ${size}px ${fam}`;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width), 1);
    if (widest > w * breit) { size = Math.floor((size * w * breit) / widest); g.font = `600 ${size}px ${fam}`; }
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.15));
  }) : null;
  const tex = image?.texture ?? null;
  if (tex) tex.colorSpace = THREE.SRGBColorSpace;
  // Schilder nehmen das Raumlicht an (docs/art.md, Regel 4): Material des Stils mit der Schrift als Bild
  const styled = tex && !opts.material && !opts.glow && labelMaterial ? labelMaterial(tex) : null;
  const mat = (opts.material ?? styled ?? new THREE.MeshBasicMaterial({ color: GLOW_LABEL })) as THREE.MeshBasicMaterial;
  if (tex && !styled) { mat.map = tex; mat.needsUpdate = true; }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'label';
  const draw = (t: string) => { mesh.userData.text = state.text = t; image?.repaint(); };
  mesh.userData.setText = draw;
  mesh.userData.setColors = (bg: string, fg: string) => { state.bg = bg; state.fg = fg; draw(state.text); };
  mesh.userData.dispose = () => { tex?.dispose(); mat.dispose(); (mesh.material as THREE.Material).dispose(); mesh.userData.disposeExtra?.(); };
  mesh.userData.text = text;
  return mesh;
}

/** Material im Raumlicht für ein selbst gemaltes Bild. */
export const bildMaterial = (map: THREE.Texture | null): THREE.Material => (map && labelMaterial ? labelMaterial(map) : new THREE.MeshBasicMaterial(map ? { map } : { color: 0xcfc4a4 }));

/** Gemaltes Bild (Plakat, Anschlag, Bildfläche) im Licht des Raums. Ohne DOM (Tests) eine leere Tafel. */
export function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, px = 384): THREE.Mesh {
  const geo = cached(`pc|${r3(w)}|${r3(h)}`, () => new THREE.PlaneGeometry(w, h));
  let mat: THREE.Material = new THREE.MeshBasicMaterial({ color: 0xcfc4a4 });
  let tex: THREE.CanvasTexture | null = null;
  let redraw: ((d: typeof draw) => void) | undefined;
  if (typeof document !== 'undefined') {
    let male = draw;
    const lazy = lazyTexture(w >= h ? px : Math.round((px * w) / h), w >= h ? Math.round((px * h) / w) : px, (g, W, H) => male(g, W, H));
    tex = lazy.texture;
    tex.colorSpace = THREE.SRGBColorSpace;
    mat.dispose();
    mat = labelMaterial ? labelMaterial(tex) : new THREE.MeshBasicMaterial({ map: tex });
    redraw = (d) => { if (!tex) return; male = d; lazy.repaint(); };
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'label';
  // Später neu malen, z. B. wenn eine Bilddatei geladen ist (bilder.ts)
  mesh.userData.redraw = redraw;
  mesh.userData.dispose = () => { tex?.dispose(); tex = null; (mesh.material as THREE.Material).dispose(); };
  return mesh;
}

/** Gibt Dinge frei, die pro Objekt angelegt wurden (Beschriftungen, zusammengefasste Wandgeometrie). */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (typeof o.userData.dispose === 'function') o.userData.dispose();
    if (o.userData.ownGeometry && (o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose();
  });
}

/** Gruppe, deren Inhalt beim Zusammenfassen unberührt bleibt (bewegliche oder einzeln ansprechbare Teile). */
export function part(name?: string): THREE.Group {
  const g = new THREE.Group();
  if (name) g.name = name;
  g.userData.keep = true;
  return g;
}

/** Geometrien mit ihrer Lage zu einer zusammenfassen. Schreibt direkt in die fertigen Felder: Das läuft beim Start tausendfach. `nurForm`: Normalen und UV bleiben leer. */
export function mergeGeometrien(parts: readonly { geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }[], nurForm = false): THREE.BufferGeometry {
  let verts = 0, count = 0;
  for (const { geo } of parts) { const n = geo.attributes.position.count; verts += n; count += geo.index ? geo.index.count : n; }
  const pos = new Float32Array(verts * 3), nor = new Float32Array(nurForm ? 0 : verts * 3), uv = new Float32Array(nurForm ? 0 : verts * 2);
  const index = verts > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  const nm = new THREE.Matrix3();
  let v = 0, k = 0;
  for (const { geo, matrix } of parts) {
    const { position: p, normal: n, uv: t } = geo.attributes, idx = geo.index;
    const e = matrix.elements, f = nm.getNormalMatrix(matrix).elements;
    for (let i = 0; i < p.count; i++) {
      const o = (v + i) * 3, x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (n && !nurForm) {
        const a = n.getX(i), b = n.getY(i), c = n.getZ(i);
        const nx = f[0] * a + f[3] * b + f[6] * c, ny = f[1] * a + f[4] * b + f[7] * c, nz = f[2] * a + f[5] * b + f[8] * c;
        const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        nor[o] = nx * l; nor[o + 1] = ny * l; nor[o + 2] = nz * l;
      }
      if (t && !nurForm) { uv[(v + i) * 2] = t.getX(i); uv[(v + i) * 2 + 1] = t.getY(i); }
    }
    if (idx) for (let i = 0; i < idx.count; i++) index[k++] = v + idx.getX(i);
    else for (let i = 0; i < p.count; i++) index[k++] = v + i;
    v += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

/** Im Bild unsichtbar, wirft nur Schatten. */
export const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
shadowOnly.name = 'nur-schatten';
/** Ab so vielen Materialien lohnt sich ein eigener Schattenkörper. */
const SHADOW_BODY_FROM = 4;
/** Kleinere Teile (Radius in Metern: Schrauben, Knopfrippen, Teilstriche) fehlen im Schattenkörper, die Schattenkarte zeigt sie ohnehin nicht. */
const SHADOW_MIN = 0.025;

/**
 * Fasst alle unbeweglichen Meshes einer Requisite je Material zu einem Mesh zusammen (weniger Zeichenaufrufe).
 * Ausgenommen: alles unter einer part()-Gruppe, Beschriftungen und Meshes mit userData.keep.
 * `userData.flach` an der Wurzel: liegt flach an Wand oder Tür und wirft gar keinen Schatten (spart Dreiecke und Aufrufe).
 * Requisiten aus vielen Materialien werfen ihren Schatten mit einem gemeinsamen Körper statt mit jedem Teil einzeln.
 */
export function bake(root: THREE.Object3D): void {
  const flach = root.userData.flach === true;
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byMat = new Map<THREE.Material, { geo: THREE.BufferGeometry; matrix: THREE.Matrix4 }[]>();
  const remove: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    if (o !== root && (o.userData.keep || o.name === 'label')) return;
    const m = o as THREE.Mesh;
    if (m.material === shadowOnly) { remove.push(m); return; } // kommt unten neu
    if (m.isMesh && !Array.isArray(m.material) && (!m.userData.ownGeometry || m.userData.baked) && m.children.length === 0) {
      let e = byMat.get(m.material);
      if (!e) byMat.set(m.material, (e = []));
      e.push({ geo: m.geometry, matrix: new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld) });
      remove.push(m);
      return;
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  if (remove.length < 2) return;
  const solid = [...byMat.keys()].filter((m) => m.side === THREE.FrontSide && !m.transparent);
  const together = !flach && solid.length >= SHADOW_BODY_FROM;
  for (const [mat, parts] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometrien(parts), mat);
    mesh.userData.ownGeometry = true;
    mesh.userData.baked = true; // darf in einer Sammlung noch einmal zusammengefasst werden
    mesh.castShadow = !flach && !(together && solid.includes(mat)); mesh.receiveShadow = true;
    root.add(mesh);
  }
  if (together) {
    const all = solid.flatMap((m) => byMat.get(m)!);
    const big = all.filter((p) => { if (!p.geo.boundingSphere) p.geo.computeBoundingSphere(); return p.geo.boundingSphere!.radius * p.matrix.getMaxScaleOnAxis() >= SHADOW_MIN; });
    const body = new THREE.Mesh(mergeGeometrien(big.length ? big : all), shadowOnly);
    body.userData.ownGeometry = body.userData.baked = true;
    body.castShadow = true;
    root.add(body);
  }
  for (const m of remove) { m.removeFromParent(); if (m.userData.baked) m.geometry.dispose(); }
}
