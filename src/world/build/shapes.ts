import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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

export function label(text: string, opts: LabelOptions = {}): THREE.Mesh {
  const width = opts.width ?? 0.5, aspect = opts.aspect ?? 4;
  const geo = cached(`lb|${r3(width)}|${r3(aspect)}`, () => new THREE.PlaneGeometry(width, width / aspect));
  const hasDom = typeof document !== 'undefined';
  let canvas: HTMLCanvasElement | null = null;
  let tex: THREE.CanvasTexture | null = null;
  let styled: THREE.Material | null = null;
  if (hasDom && !opts.material && !opts.glow && labelMaterial) {
    // Schilder nehmen das Raumlicht an (docs/art.md, Regel 4): Material des Stils mit der Schrift als Bild
    canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = Math.round(512 / aspect);
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    styled = labelMaterial(tex);
  }
  const mat = (opts.material ?? styled ?? new THREE.MeshBasicMaterial({ color: 0xffffff })) as THREE.MeshBasicMaterial;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'label';
  const state = { bg: opts.bg ?? '#F3E6C4', fg: opts.fg ?? '#2A1A10' };
  const draw = (t: string) => {
    mesh.userData.text = t;
    if (!hasDom) return;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = Math.round(512 / aspect);
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      mat.map = tex; mat.needsUpdate = true;
    }
    const g = canvas.getContext('2d');
    if (!g) return;
    g.fillStyle = state.bg; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = state.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = t.split('\n');
    let size = Math.floor((canvas.height * 0.62) / lines.length);
    const fam = opts.font ?? '"Helvetica Neue", Helvetica, Arial, sans-serif';
    g.font = `600 ${size}px ${fam}`;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width), 1);
    if (widest > canvas.width * 0.9) { size = Math.floor((size * canvas.width * 0.9) / widest); g.font = `600 ${size}px ${fam}`; }
    lines.forEach((l, i) => g.fillText(l, canvas!.width / 2, canvas!.height / 2 + (i - (lines.length - 1) / 2) * size * 1.15));
    tex!.needsUpdate = true;
  };
  mesh.userData.setText = draw;
  mesh.userData.setColors = (bg: string, fg: string) => { state.bg = bg; state.fg = fg; draw(mesh.userData.text ?? ''); };
  mesh.userData.dispose = () => { tex?.dispose(); mat.dispose(); (mesh.material as THREE.Material).dispose(); mesh.userData.disposeExtra?.(); };
  draw(text);
  return mesh;
}

/** Gemaltes Bild (Plakat, Anschlag, Bildfläche) im Licht des Raums. Ohne DOM (Tests) eine leere Tafel. */
export function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, px = 384): THREE.Mesh {
  const geo = cached(`pc|${r3(w)}|${r3(h)}`, () => new THREE.PlaneGeometry(w, h));
  let mat: THREE.Material = new THREE.MeshBasicMaterial({ color: 0xcfc4a4 });
  let tex: THREE.CanvasTexture | null = null;
  let redraw: ((d: typeof draw) => void) | undefined;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w >= h ? px : Math.round((px * w) / h); c.height = w >= h ? Math.round((px * h) / w) : px;
    const g = c.getContext('2d');
    if (g) {
      draw(g, c.width, c.height);
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      mat.dispose();
      mat = labelMaterial ? labelMaterial(tex) : new THREE.MeshBasicMaterial({ map: tex });
      redraw = (d) => { if (!tex) return; d(g, c.width, c.height); tex.needsUpdate = true; };
    }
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

/**
 * Fasst alle unbeweglichen Meshes einer Requisite je Material zu einem Mesh zusammen (weniger Zeichenaufrufe).
 * Ausgenommen: alles unter einer part()-Gruppe, Beschriftungen und Meshes mit userData.keep.
 */
export function bake(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byMat = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; shadow: boolean }>();
  const remove: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D) => {
    if (o !== root && (o.userData.keep || o.name === 'label')) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !Array.isArray(m.material) && (!m.userData.ownGeometry || m.userData.baked) && m.children.length === 0) {
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      const g = src.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      let e = byMat.get(m.material);
      if (!e) byMat.set(m.material, (e = { geos: [], shadow: false }));
      e.geos.push(g); e.shadow ||= m.castShadow;
      remove.push(m);
      return;
    }
    for (const c of [...o.children]) walk(c);
  };
  walk(root);
  if (remove.length < 2) return;
  for (const m of remove) { m.removeFromParent(); if (m.userData.baked) m.geometry.dispose(); }
  for (const [mat, e] of byMat) {
    const geo = e.geos.length === 1 ? e.geos[0] : mergeGeometries(e.geos, false);
    if (!geo) continue;
    if (e.geos.length > 1) e.geos.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.ownGeometry = true;
    mesh.userData.baked = true; // darf in einer Sammlung noch einmal zusammengefasst werden
    mesh.castShadow = true; mesh.receiveShadow = true;
    root.add(mesh);
  }
}
