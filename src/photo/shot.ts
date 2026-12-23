/**
 * Ein Foto aufnehmen: Verborgenes gibt es nur für diese eine Aufnahme. Es wird sichtbar gemacht, in ein eigenes Ziel
 * gezeichnet und sofort wieder versteckt (gleiches Verfahren wie das Überwachungsbild in src/dread/cctv.ts).
 * Die Zahl der Lichter bleibt gleich: Als Blitz wird das vorhandene Taschenlicht kurz heller.
 */
import * as THREE from 'three';
import type { GameContext } from '@core';
import type { WorldStage } from '../dread';
import { TORCH_CANDELA } from '../world/style/lights';
import { FOV } from './frame';

const SIZE = 640, GRAIN = 384;
const FLASH = 5;
type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;
type Lights = { materials?: { uniforms?: { uSbScheu?: { value: number } } }; lights?: { flashlights?: Set<{ light: THREE.SpotLight }> } };

const FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform float uSeed;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main() {
  // Belichtungsmesser: Aus der Nähe überstrahlt der Blitz sonst helles Papier, aus der Ferne bleibt alles schwarz.
  float lum = 0.0;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++)
    lum += log(0.02 + dot(min(textureLod(tScene, (vec2(float(x), float(y)) + 0.5) / 4.0, 6.0).rgb, vec3(8.0)), vec3(0.35, 0.5, 0.15)));
  vec3 s = texture2D(tScene, vUv).rgb * clamp(0.34 / exp(lum / 16.0), 0.1, 3.0);
  s = pow(s / (s + 0.55), vec3(0.72));
  float l = dot(s, vec3(0.35, 0.5, 0.15));
  s = mix(vec3(l), s, 0.62);
  s = s * vec3(1.06, 0.98, 0.82) + vec3(0.05, 0.055, 0.045);
  s += (h(floor(vUv * ${GRAIN}.0)) - 0.5) * 0.06;
  s *= mix(0.55, 1.0, smoothstep(0.78, 0.3, length(vUv - 0.5)));
  gl_FragColor = vec4(clamp(s, 0.0, 1.0), 1.0);
}`;

/** Wer im Bild steht und dort, wo er steht, sonst nicht zu sehen ist (Weltkoordinaten, rot in Bogenmaß). */
export interface Extra { x: number; z: number; rot: number; arms?: number; you?: boolean; pose?: 'sitzen'; params?: Record<string, unknown> }
export interface ShotOptions { eye: THREE.Vector3; yaw: number; pitch: number; objects?: THREE.Object3D[]; figures?: Extra[] }

/** Ein Kopf, der sich während der Aufnahme bewegt hat: nur noch ein Strich quer durchs Bild. `at` und `size` in halben Bildbreiten. */
export function smear(c: HTMLCanvasElement, at: { x: number; y: number }, size: number): void {
  const g = c.getContext('2d'), half = c.width / 2, r = (size * half) / 2;
  if (!g || r < 2) return;
  const cx = half + at.x * half, cy = half - at.y * half;
  const src = document.createElement('canvas');
  src.width = src.height = Math.ceil(r * 2.4);
  const k = src.getContext('2d')!, m = src.width / 2;
  k.drawImage(c, cx - m, cy - m, src.width, src.height, 0, 0, src.width, src.height);
  // weiche Kante, sonst sieht man das ausgeschnittene Quadrat
  const soft = k.createRadialGradient(m, m, r * 0.55, m, m, m);
  soft.addColorStop(0, '#000'); soft.addColorStop(1, 'transparent');
  k.globalCompositeOperation = 'destination-in';
  k.fillStyle = soft; k.fillRect(0, 0, src.width, src.height);
  const wide = r * 1.5, n = 40;
  // Reihenfolge gemischt: Sonst liegt das letzte Bild obenauf, und an einem Ende ist das Gesicht wieder scharf.
  for (let i = 0; i < n; i++) {
    const t = ((i * 17) % n) / (n - 1) * 2 - 1;
    g.globalAlpha = 0.13;
    g.drawImage(src, cx - m + t * wide, cy - m + Math.sin(t * 2.6) * r * 0.12);
  }
  g.globalAlpha = 1;
}

/** Licht und Ziel an Weltpunkte setzen, egal woran sie hängen. */
function aimLight(light: THREE.SpotLight, at: THREE.Vector3, to: THREE.Vector3): void {
  for (const [o, p] of [[light, at], [light.target, to]] as const) { o.parent?.updateWorldMatrix(true, false); o.position.copy(o.parent ? o.parent.worldToLocal(p) : p); o.updateMatrixWorld(true); }
}

export function createShooter(ctx: GameContext, stage: () => WorldStage | null): { take(o: ShotOptions): HTMLCanvasElement } {
  let kit: { cam: THREE.PerspectiveCamera; raw: THREE.WebGLRenderTarget; out: THREE.WebGLRenderTarget; mat: THREE.ShaderMaterial; scene: THREE.Scene; ortho: THREE.OrthographicCamera; px: Uint8Array } | null = null;
  const build = () => {
    const raw = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const mat = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: raw.texture }, uSeed: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    const scene = new THREE.Scene(); scene.add(quad);
    const cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 30);
    cam.rotation.order = 'YXZ';
    return { cam, raw, out: new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false }), mat, scene, ortho: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), px: new Uint8Array(SIZE * SIZE * 4) };
  };
  const figure = (f: Extra, i: number): (() => void) => {
    const s = stage(), room = s?.world.currentRoom ? s.world.room(s.world.currentRoom) : null;
    if (!s || !room) return () => {};
    const id = `foto_gestalt_${i}`, d = room.def, m = 0.35;
    const x = THREE.MathUtils.clamp(f.x - d.x, m, d.w - m), z = THREE.MathUtils.clamp(f.z - d.z, m, d.d - m);
    s.world.removeProp(id);
    const p = s.world.spawnProp(room.id, { id, type: 'rohling', x, z, rot: THREE.MathUtils.radToDeg(f.rot), params: { solid: false, pose: f.pose ?? 'gerade', ...(f.you ? { color: 'petrol' } : {}), ...f.params } });
    if (!p) return () => {};
    const api = p.api as unknown as Api;
    if (f.arms) api.setArms?.(f.arms, f.arms);
    p.group.visible = true;
    for (let k = 0; k < 6; k++) for (const u of p.updaters) u(0.2, ctx.time.now);
    p.group.updateMatrixWorld(true);
    return () => s.world.removeProp(id);
  };
  return {
    take(o) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIZE;
      const g = canvas.getContext('2d');
      if (!g) return canvas;
      const k = (kit ??= build()), r = ctx.render.renderer;
      const undo = (o.figures ?? []).map(figure);
      k.cam.position.copy(o.eye); k.cam.rotation.set(o.pitch, o.yaw, 0); k.cam.updateMatrixWorld(true);
      for (const obj of o.objects ?? []) { obj.visible = true; obj.updateMatrixWorld(true); }
      const lamps = [...((stage()?.style as Lights | undefined)?.lights?.flashlights ?? [])].map((f) => ({ light: f.light, was: f.light.intensity, angle: f.light.angle, soft: f.light.penumbra, shadow: f.light.shadow.intensity, at: f.light.position.clone(), to: f.light.target.position.clone() }));
      // Der Blitz zeigt, was die Taschenlampe verschweigt: Figuren sind auf dem Foto ganz zu sehen
      const scheu = (stage()?.style as Lights | undefined)?.materials?.uniforms?.uSbScheu, verborgen = scheu?.value ?? 0;
      if (scheu) scheu.value = 0;
      const target = r.getRenderTarget(), shadows = r.shadowMap.autoUpdate;
      try {
        // Das Foto entsteht oft hinter dem Spieler: Blitz an die Kamera, breiter Kegel ohne Schatten, sonst ist die Gestalt halb schwarz
        for (const { light } of lamps) { light.intensity = TORCH_CANDELA * FLASH; light.angle = 1.15; light.penumbra = 1; light.shadow.intensity = 0;
          aimLight(light, k.cam.localToWorld(new THREE.Vector3(0.12, 0.1, 0)), k.cam.localToWorld(new THREE.Vector3(0, 0, -6)));
        }
        r.shadowMap.autoUpdate = false;
        r.setRenderTarget(k.raw); r.render(ctx.render.scene, k.cam);
        k.mat.uniforms.uSeed.value = Math.random() * 100;
        r.setRenderTarget(k.out); r.render(k.scene, k.ortho);
        r.readRenderTargetPixels(k.out, 0, 0, SIZE, SIZE, k.px);
      } finally {
        if (scheu) scheu.value = verborgen;
        r.setRenderTarget(target);
        r.shadowMap.autoUpdate = shadows;
        for (const l of lamps) { l.light.intensity = l.was; l.light.angle = l.angle; l.light.penumbra = l.soft; l.light.shadow.intensity = l.shadow; l.light.position.copy(l.at); l.light.target.position.copy(l.to); l.light.updateMatrixWorld(true); l.light.target.updateMatrixWorld(true); }
        for (const obj of o.objects ?? []) obj.visible = false;
        for (const u of undo) u();
      }
      const img = g.createImageData(SIZE, SIZE), row = SIZE * 4;
      for (let y = 0; y < SIZE; y++) img.data.set(k.px.subarray((SIZE - 1 - y) * row, (SIZE - y) * row), y * row);
      g.putImageData(img, 0, 0);
      return canvas;
    },
  };
}
