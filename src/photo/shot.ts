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

const SIZE = 384;
const FLASH = 5;
type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;
type Lights = { lights?: { flashlights?: Set<{ light: THREE.SpotLight }> } };

const FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform float uSeed, uGain;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main() {
  vec3 s = texture2D(tScene, vUv).rgb * uGain;
  s = pow(s / (s + 0.55), vec3(0.72));
  float l = dot(s, vec3(0.35, 0.5, 0.15));
  s = mix(vec3(l), s, 0.62);
  s = s * vec3(1.06, 0.98, 0.82) + vec3(0.05, 0.055, 0.045);
  s += (h(floor(vUv * ${SIZE}.0)) - 0.5) * 0.06;
  s *= mix(0.55, 1.0, smoothstep(0.78, 0.3, length(vUv - 0.5)));
  gl_FragColor = vec4(clamp(s, 0.0, 1.0), 1.0);
}`;

/** Wer im Bild steht und dort, wo er steht, sonst nicht zu sehen ist (Weltkoordinaten, rot in Bogenmaß). */
export interface Extra { x: number; z: number; rot: number; arms?: number; you?: boolean; pose?: 'sitzen' }
export interface ShotOptions { eye: THREE.Vector3; yaw: number; pitch: number; objects?: THREE.Object3D[]; figures?: Extra[] }

export function createShooter(ctx: GameContext, stage: () => WorldStage | null): { take(o: ShotOptions): HTMLCanvasElement } {
  let kit: { cam: THREE.PerspectiveCamera; raw: THREE.WebGLRenderTarget; out: THREE.WebGLRenderTarget; mat: THREE.ShaderMaterial; scene: THREE.Scene; ortho: THREE.OrthographicCamera; px: Uint8Array } | null = null;
  const build = () => {
    const raw = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType });
    const mat = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: raw.texture }, uSeed: { value: 0 }, uGain: { value: 1.6 } },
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
    const p = s.world.spawnProp(room.id, { id, type: 'rohling', x, z, rot: THREE.MathUtils.radToDeg(f.rot), params: { solid: false, pose: f.pose ?? 'gerade', ...(f.you ? { color: 'petrol' } : {}) } });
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
      const lamps = [...((stage()?.style as Lights | undefined)?.lights?.flashlights ?? [])].map((f) => ({ light: f.light, was: f.light.intensity }));
      const target = r.getRenderTarget(), shadows = r.shadowMap.autoUpdate;
      try {
        for (const l of lamps) l.light.intensity = TORCH_CANDELA * FLASH;
        r.shadowMap.autoUpdate = false;
        r.setRenderTarget(k.raw); r.render(ctx.render.scene, k.cam);
        k.mat.uniforms.uSeed.value = Math.random() * 100;
        r.setRenderTarget(k.out); r.render(k.scene, k.ortho);
        r.readRenderTargetPixels(k.out, 0, 0, SIZE, SIZE, k.px);
      } finally {
        r.setRenderTarget(target);
        r.shadowMap.autoUpdate = shadows;
        for (const l of lamps) l.light.intensity = l.was;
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
