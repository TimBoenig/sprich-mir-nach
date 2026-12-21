/**
 * Renderer host. The art/world thread may replace the draw step (post-processing, low-res pass):
 *   ctx.render.setPipeline((dt) => composer.render(dt));
 * and change the internal resolution for a stylised pixel look:
 *   ctx.render.setRenderScale(0.5);
 */
import * as THREE from 'three';

export type RenderPipeline = (dt: number) => void;
export type ResizeListener = (width: number, height: number) => void;

export class RenderHost {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private pipeline: RenderPipeline | null = null;
  private renderScale = 1;
  private resizeListeners = new Set<ResizeListener>();
  width = 1;
  height = 1;

  constructor(readonly container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 200);
    this.scene.add(this.camera); // so things can be parented to the camera (hands, flashlight)
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  get canvas(): HTMLCanvasElement { return this.renderer.domElement; }

  setPipeline(fn: RenderPipeline | null): void { this.pipeline = fn; }

  setRenderScale(scale: number): void {
    this.renderScale = THREE.MathUtils.clamp(scale, 0.1, 2);
    this.resize();
  }

  onResize(fn: ResizeListener): () => void {
    this.resizeListeners.add(fn);
    fn(this.width, this.height);
    return () => this.resizeListeners.delete(fn);
  }

  resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * this.renderScale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    for (const fn of this.resizeListeners) fn(w, h);
  }

  render(dt: number): void {
    if (this.pipeline) this.pipeline(dt);
    else this.renderer.render(this.scene, this.camera);
  }
}
