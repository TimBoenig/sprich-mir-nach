import * as THREE from 'three';
import { createGestalt, type Wer } from '../style/gestalten';
import { createGestaltMotion, type GestaltMotion } from '../style/gestaltMotion';
import type { PropBuild } from '../props/registry';

/**
 * Zeichnet Körper von einem Punkt aus auf ein Rechteck: als Schattenriss (Leuchtwand im Lichtstudio) oder als Körperbild (Wandabzug in der
 * Dunkelkammer). Nur beim Belichten, nicht jedes Bild. Das Rechteck liegt in der Requisite `b`: x von -w/2 bis w/2, y von `unten` bis `oben`, z = 0.
 * Die Körper kommen in eine eigene Szene ohne Lampen, die Zahl der Lichter im Haus bleibt also gleich.
 */
export interface Rechteck { w: number; unten: number; oben: number }
/** Jemand, der nur für diese Belichtung dasteht (Weltkoordinaten, rot in Bogenmaß). */
export interface Steher { x: number; z: number; y?: number; rot: number; pose?: string; wer?: Wer }

const PX = 512;

export class Schattenriss {
  readonly target: THREE.WebGLRenderTarget;
  /** Welt → Bild: Damit findet jede Fläche ihren Platz auf dem Schattenriss, auch der Boden davor. */
  readonly matrix = new THREE.Matrix4();
  /** Wie oft belichtet wurde. */
  zahl = 0;
  private readonly cam = new THREE.PerspectiveCamera();
  private readonly scene = new THREE.Scene();
  private readonly leute = new Map<string, { fig: THREE.Group; motion: GestaltMotion }>();

  constructor(private readonly b: PropBuild, private readonly r: Rechteck, art: 'schatten' | 'koerper') {
    this.target = new THREE.WebGLRenderTarget(Math.round((PX * r.w) / (r.oben - r.unten)), PX, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.scene.overrideMaterial = art === 'schatten' ? new THREE.MeshBasicMaterial({ color: 0x000000 }) : new THREE.MeshNormalMaterial();
    this.scene.matrixWorldAutoUpdate = false;
    this.cam.matrixAutoUpdate = false; this.cam.matrixWorldAutoUpdate = false;
  }

  private figur(s: Steher, i: number): THREE.Group {
    const wer = s.wer ?? 'kopie', key = `${i}|${wer}|${s.pose ?? ''}`;
    let e = this.leute.get(key);
    if (!e) {
      const sit = s.pose === 'sitzen', fig = createGestalt(this.b.ctx.style.materials as never, { variant: 'gast', wer, sit, height: 1.8, seed: 0.37, number: 417 });
      const motion = createGestaltMotion(fig, { seed: 0.4, sit, id: `riss_${key}` });
      if (!sit) motion.setPose(s.pose ?? 'gerade');
      if (wer !== 'kopie') motion.setZustand('leer');
      this.leute.set(key, (e = { fig, motion }));
    }
    const vorn = new THREE.Vector3(0, 0, -1), at = new THREE.Vector3(0, -50, 0);
    for (let k = 0; k < 8; k++) e.motion.update(0.2, 10 + k * 0.2, { camPos: at, camDir: vorn, eyesClosed: false, liveliness: 1 } as never);
    e.fig.position.set(s.x, s.y ?? 0, s.z); e.fig.rotation.y = s.rot; e.fig.updateMatrixWorld(true);
    return e.fig;
  }

  /** Sind die Körper schon geladen? Vorher wäre das Bild leer. */
  bereit(leute: readonly Steher[]): boolean {
    return leute.every((s, i) => (this.figur(s, i).userData.figur as { mesh: THREE.Mesh } | undefined)?.mesh.visible !== false);
  }

  /** `von`: Lichtquelle in Koordinaten der Requisite (z > 0). */
  belichte(renderer: THREE.WebGLRenderer, von: THREE.Vector3, objekte: readonly THREE.Object3D[], leute: readonly Steher[] = []): void {
    const { r, cam, b } = this, n = 0.05, k = n / von.z;
    b.group.updateWorldMatrix(true, false);
    cam.matrixWorld.copy(b.group.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(von.x, von.y, von.z));
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    cam.projectionMatrix.makePerspective((-r.w / 2 - von.x) * k, (r.w / 2 - von.x) * k, (r.oben - von.y) * k, (r.unten - von.y) * k, n, 30, cam.coordinateSystem);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    this.matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);

    const alle = [...objekte, ...leute.map((s, i) => this.figur(s, i))], sichtbar = alle.map((o) => o.visible);
    for (const o of alle) { o.visible = true; o.updateWorldMatrix(true, true); }
    // Nur gelesen, nicht umgehängt: Die Dinge bleiben, wo sie im Haus hängen
    this.scene.children = alle;
    const ziel = renderer.getRenderTarget(), farbe = renderer.getClearColor(new THREE.Color()), deck = renderer.getClearAlpha(), auto = renderer.autoClear, schatten = renderer.shadowMap.autoUpdate;
    try {
      renderer.shadowMap.autoUpdate = false; renderer.autoClear = true;
      renderer.setClearColor(0xffffff, 0);
      renderer.setRenderTarget(this.target);
      renderer.render(this.scene, cam);
      this.zahl++;
    } finally {
      renderer.setRenderTarget(ziel); renderer.setClearColor(farbe, deck); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = schatten;
      this.scene.children = [];
      alle.forEach((o, i) => { o.visible = sichtbar[i]; });
    }
  }

  dispose(): void { this.target.dispose(); (this.scene.overrideMaterial as THREE.Material).dispose(); this.leute.clear(); }
}
