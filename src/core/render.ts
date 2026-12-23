/**
 * Renderer host. The art/world thread may replace the draw step (post-processing, low-res pass):
 *   ctx.render.setPipeline((dt) => composer.render(dt));
 * and change the internal resolution for a stylised pixel look:
 *   ctx.render.setRenderScale(0.5);
 */
import * as THREE from 'three';
import { installMatrixMemo } from './matrices';
import { MAX_OUTPUT_HEIGHT, type QualityLevel } from './quality';

export type RenderPipeline = (dt: number) => void;
export type ResizeListener = (width: number, height: number) => void;

export class RenderHost {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private pipeline: RenderPipeline | null = null;
  private renderScale = 1;
  private resizeListeners = new Set<ResizeListener>();
  private _quality: QualityLevel = 'medium';
  /** Grafikkontext gerade verloren (Treiber-Neustart). Bis zur Wiederkehr wird nicht gezeichnet. */
  contextLost = false;
  onContextLost: (() => void) | null = null;
  onContextRestored: (() => void) | null = null;
  width = 1;
  height = 1;

  constructor(readonly container: HTMLElement) {
    installMatrixMemo();
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 200);
    this.scene.add(this.camera); // so things can be parented to the camera (hands, flashlight)
    window.addEventListener('resize', () => this.resize());
    // three.js stellt den Kontext selbst wieder her; hier nur der Zustand für den Kern.
    this.canvas.addEventListener('webglcontextlost', () => { this.contextLost = true; this.onContextLost?.(); });
    this.canvas.addEventListener('webglcontextrestored', () => { this.contextLost = false; this.onContextRestored?.(); });
    this.resize();
  }

  get canvas(): HTMLCanvasElement { return this.renderer.domElement; }

  get quality(): QualityLevel { return this._quality; }
  /** Begrenzt die Ausgabeauflösung. Schatten, Lampen und Bandbild stellt der Stil um (Ereignis graphics:quality). */
  setQuality(level: QualityLevel): void {
    this._quality = level;
    this.resize();
  }

  /** Wie groß die Szene gerechnet wird, gemessen an der Grafikstufe (Automatik, Ereignis graphics:scale). */
  sceneScale = 1;

  /** Name der Grafikkarte für den Fehlerbericht. */
  gpuName(): string {
    try {
      const gl = this.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    } catch { return '?'; }
  }

  /** Eigene Szene statt der Spielwelt, solange eine Kamerafahrt (src/kino) dort spielt. */
  stage: THREE.Scene | null = null;

  /** Vom Stil gesetzt: Shader für das erste Bild übersetzen, solange die Ladeanzeige steht. */
  prepare: (() => Promise<void>) | null = null;
  /** Ebenso: der Rest des Hauses, hinter dem Menü. Muss vor dem ersten Abschnitt fertig sein. */
  prepareRest: (() => Promise<void>) | null = null;
  /** Übersetzt der Browser Shader nebenher? Sonst stünde das Menü dabei still. */
  parallel = false;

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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, MAX_OUTPUT_HEIGHT[this._quality] / h) * this.renderScale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    for (const fn of this.resizeListeners) fn(w, h);
  }

  render(dt: number): void {
    if (this.contextLost) return;
    if (this.pipeline) this.pipeline(dt);
    else this.renderer.render(this.stage ?? this.scene, this.camera);
  }
}
