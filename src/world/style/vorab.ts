/**
 * Shader vorab übersetzen, in Stücken und ohne zu warten: erst, was im Titelbild zu sehen ist, dann der Rest des Hauses hinter dem Menü.
 * three.js kann das nur für eine ganze Szene (`compile`), kennt dabei keine Schatten und rechnet für jedes Mesh, auch wenn hundert andere
 * dasselbe Material tragen.
 */
import { BufferGeometry, DoubleSide, FrontSide, BackSide, Group, MeshDepthMaterial, Mesh, SkinnedMesh, InstancedMesh, type Camera, type Material, type MeshStandardMaterial, type Object3D, type Scene, type WebGLRenderer, type WebGLRenderTarget } from 'three';

type Drawn = Mesh & InstancedMesh & SkinnedMesh & { isPoints?: boolean; isLine?: boolean; isSprite?: boolean };

/** Liste von Objekten, die sich für `compile` wie eine Szene verhält. */
function asScene(list: readonly Object3D[]): Object3D {
  const g = new Group();
  g.traverse = (fn) => { for (const o of list) fn(o); };
  g.traverseVisible = () => { /* Lampen kommen aus der echten Szene */ };
  return g;
}

export const drawable = (o: Object3D): boolean => { const d = o as Drawn; return !!d.material && !!(d.isMesh || d.isPoints || d.isLine || d.isSprite); };

/** Alles am Objekt, was außer dem Material den Shader bestimmt. */
function shape(d: Drawn): string {
  const g = d.geometry;
  return `${d.isInstancedMesh ? 1 : 0}${d.instanceColor ? 1 : 0}${d.isSkinnedMesh ? 1 : 0}${d.receiveShadow ? 1 : 0}${g?.morphAttributes?.position ? g.morphAttributes.position.length : 0}${g ? Object.keys(g.attributes).sort().join() : ''}`;
}

/** Aus der Ferne trägt dieselbe Figur ein Netz ohne Mimik (figur.ts). Das ist ein eigener Shader. */
export function ohneMimik(d: SkinnedMesh): SkinnedMesh {
  const g = new BufferGeometry();
  for (const k of Object.keys(d.geometry.attributes)) g.setAttribute(k, d.geometry.attributes[k]);
  g.setIndex(d.geometry.index);
  const fern = new SkinnedMesh(g, d.material);
  fern.skeleton = d.skeleton; fern.castShadow = d.castShadow; fern.receiveShadow = d.receiveShadow;
  return fern;
}

export class Vorab {
  private seen = new Set<string>();
  private depth = new Map<string, Mesh>();

  constructor(private renderer: WebGLRenderer) {}

  /** Kann der Browser nebenher übersetzen? Sonst steht das Bild bei jedem Shader. */
  get parallel(): boolean { return this.renderer.extensions.has('KHR_parallel_shader_compile'); }

  /** Andere Lampen oder Schatten (Grafikstufe): alles gilt wieder als neu. */
  forget(): void { this.seen.clear(); this.depth.clear(); }

  /** Von jeder Art eines, das noch nicht übersetzt ist. */
  fresh(objects: Iterable<Object3D>): Object3D[] {
    const out: Object3D[] = [];
    for (const o of objects) {
      if (!drawable(o)) continue;
      const d = o as Drawn, kind = shape(d);
      let neu = false;
      for (const m of [d.material].flat() as Material[]) { const key = `${m.uuid}${kind}`; if (!this.seen.has(key)) { this.seen.add(key); neu = true; } }
      if (!neu) continue;
      out.push(o);
      const fern = d.isSkinnedMesh && d.geometry.morphAttributes.position ? ohneMimik(d) : null;
      if (fern) out.push(...this.fresh([fern]));
    }
    return out;
  }

  /** Aufträge an die Grafikkarte geben. Kommt sofort zurück. */
  order(list: readonly Object3D[], scene: Scene, camera: Camera, target: WebGLRenderTarget | null): void {
    if (!list.length) return;
    const r = this.renderer, before = r.getRenderTarget();
    r.setRenderTarget(target);
    r.compile(asScene(list), camera, scene);
    r.setRenderTarget(before);
  }

  /** Dasselbe für die Schatten dieser Objekte: je Seite, Textur, Knochen und Vervielfältigung ein eigener kleiner Shader. */
  orderShadows(list: readonly Object3D[], scene: Scene, camera: Camera, target: WebGLRenderTarget | null): void {
    const neu: Mesh[] = [];
    for (const o of list) {
      const d = o as Drawn, m = d.material as MeshStandardMaterial;
      if (!d.isMesh || Array.isArray(m) || !(d.castShadow || d.userData.imSchatten || d.isSkinnedMesh) || d.customDepthMaterial) continue;
      const cut = m.alphaTest > 0 && !!(m.map || m.alphaMap), key = [shape(d), m.side, !!m.map, !!m.alphaMap, m.alphaTest, cut].join('|');
      if (this.depth.has(key)) continue;
      // So stellt three.js seinen Schatten-Stoff ein (WebGLShadowMap.getDepthMaterial)
      const stoff = new MeshDepthMaterial();
      stoff.side = m.shadowSide ?? (m.side === DoubleSide ? DoubleSide : m.side === FrontSide ? BackSide : FrontSide);
      stoff.map = m.map; stoff.alphaMap = m.alphaMap; stoff.alphaTest = m.alphaTest;
      let copy: Mesh;
      if (d.isSkinnedMesh) { const k = new SkinnedMesh(d.geometry, stoff); k.skeleton = d.skeleton; copy = k; }
      else if (d.isInstancedMesh) { const k = new InstancedMesh(d.geometry, stoff, 1); k.instanceColor = d.instanceColor; copy = k; }
      else copy = new Mesh(d.geometry, stoff);
      copy.receiveShadow = d.receiveShadow;
      this.depth.set(key, copy);
      neu.push(copy);
    }
    if (!neu.length) return;
    // Schatten zeichnet three.js ohne Szene, also ohne Nebel, aber mit denselben Lampen
    const lamps = { traverseVisible: (fn: (o: Object3D) => void) => scene.traverseVisible(fn) } as unknown as Scene;
    this.order(neu, lamps, camera, target);
  }

  /** Wartet, bis alles Bestellte fertig ist. */
  async done(stop?: () => boolean): Promise<void> {
    for (;;) {
      const list = (this.renderer.info.programs ?? []) as unknown as { isReady(): boolean }[];
      if (list.every((p) => p.isReady()) || stop?.()) return;
      await new Promise((ok) => setTimeout(ok, 20));
    }
  }
}
