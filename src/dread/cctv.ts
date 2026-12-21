/**
 * Überwachungsbild: Ein Röhrenmonitor zeigt den Raum, in dem der Spieler gerade steht, von einer Kamera an der
 * Decke, zwei Bilder pro Sekunde. Dort, wo der Spieler steht, steht im Bild eine Schlafende.
 *
 * Die Figuren im Bild gibt es nur für die Deckenkamera: Sie werden für die Aufnahme kurz sichtbar gemacht und
 * danach wieder versteckt. Wer sich umdreht, sieht einen leeren Raum. Die Zahl der Lichter ändert sich nie
 * (Regel aus docs/stability.md), Schatten werden für die Aufnahme nicht neu gerechnet.
 */
import * as THREE from 'three';
import type { GameContext } from '@core';
import type { WorldStage } from './index';

const W = 288, H = 220;
const INTERVAL = 0.5;
type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;

export interface Cctv {
  /** Kamera einschalten: Bild des aktuellen Raums auf den Monitor `monitor` legen. */
  start(o: { monitor: string; corner: [number, number]; label: string }): boolean;
  /** Zweite Gestalt im Bild, `distance` Meter hinter dem Spieler. null = niemand. */
  intruder(distance: number | null): void;
  /** Beide sehen in die Kamera. */
  lookUp(): void;
  /** Der Spieler fehlt im Bild. */
  empty(): void;
  stop(): void;
  readonly active: boolean;
}

declare module '@core/types' {
  interface Services { cctv: Cctv }
}

const FRAG = /* glsl */ `
uniform sampler2D tScene, tLabel;
uniform float uSeed, uGain;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main() {
  vec2 c = vUv - 0.5;
  vec2 uv = 0.5 + c * (1.0 + 0.16 * dot(c, c));
  vec3 s = texture2D(tScene, uv).rgb;
  float l = dot(s, vec3(0.35, 0.5, 0.15)) * uGain;
  l = pow(l / (l + 0.6), 0.8);
  l += (h(floor(uv * vec2(${W}.0, ${H}.0))) - 0.5) * 0.1;
  l *= smoothstep(0.85, 0.35, length(c));
  vec4 t = texture2D(tLabel, vUv);
  vec3 col = mix(vec3(0.72, 1.0, 0.84) * clamp(l, 0.0, 1.0), vec3(0.8, 1.0, 0.9), t.a);
  gl_FragColor = vec4(col * 0.75, 1.0);
}`;

export function createCctv(ctx: GameContext, stage: () => WorldStage | null): Cctv & { update(dt: number): void } {
  let run: {
    monitor: string; room: string; label: string; cam: THREE.PerspectiveCamera;
    raw: THREE.WebGLRenderTarget; out: THREE.WebGLRenderTarget; mat: THREE.ShaderMaterial; quad: THREE.Mesh; scene: THREE.Scene;
    canvas: HTMLCanvasElement; tex: THREE.CanvasTexture;
  } | null = null;
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let left = 0;
  let behind: number | null = null, up = false, gone = false;
  const YOU = 'cctv_du', OTHER = 'cctv_hinter';

  const drawLabel = (): void => {
    if (!run) return;
    const g = run.canvas.getContext('2d');
    if (!g) return;
    const d = new Date(), two = (n: number): string => String(n).padStart(2, '0');
    g.clearRect(0, 0, W, H);
    g.font = '18px VT323, monospace'; g.fillStyle = '#fff';
    g.fillText(run.label, 24, 32);
    g.fillText(`${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`, W - 90, H - 22);
    run.tex.needsUpdate = true;
  };

  /** Figur für die Aufnahme hinstellen; gibt eine Funktion zurück, die sie wieder verschwinden lässt. */
  const show = (id: string, x: number, z: number, rot: number): (() => void) => {
    const p = stage()?.world.prop(id);
    if (!p || !run) return () => {};
    p.group.position.x = x; p.group.position.z = z; p.group.rotation.y = rot;
    const api = p.api as unknown as Api;
    if (up) {
      const c = run.cam.position;
      const yaw = Math.atan2(c.x - x, c.z - z) - rot;
      api.setHead?.(THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(Math.atan2(Math.sin(yaw), Math.cos(yaw))), -100, 100), -38, 0);
    } else api.setHead?.(0, 6, id === OTHER ? 14 : 0);
    p.group.visible = true;
    for (const u of p.updaters) u(0.2, ctx.time.now);
    p.group.updateMatrixWorld(true);
    return () => { p.group.visible = false; };
  };

  const shoot = (): void => {
    const s = stage();
    if (!run || !s) return;
    const r = ctx.render.renderer, pl = ctx.player, undo: (() => void)[] = [];
    if (!gone) undo.push(show(YOU, pl.position.x, pl.position.z, pl.yaw + Math.PI));
    if (behind !== null) {
      const d = s.world.room(run.room)!.def;
      const x = THREE.MathUtils.clamp(pl.position.x + Math.sin(pl.yaw) * behind, d.x + 0.4, d.x + d.w - 0.4);
      const z = THREE.MathUtils.clamp(pl.position.z + Math.cos(pl.yaw) * behind, d.z + 0.4, d.z + d.d - 0.4);
      undo.push(show(OTHER, x, z, Math.atan2(pl.position.x - x, pl.position.z - z)));
    }
    // Die Kamera folgt dem Spieler. Steht jemand hinter ihm, nimmt sie beide ins Bild.
    const back = (behind ?? 0) * 0.5, floor = s.world.room(run.room)!.def.y ?? 0;
    run.cam.lookAt(pl.position.x + Math.sin(pl.yaw) * back, floor + 0.95, pl.position.z + Math.cos(pl.yaw) * back);
    run.cam.updateMatrixWorld(true);
    const target = r.getRenderTarget(), shadows = r.shadowMap.autoUpdate;
    try {
      r.shadowMap.autoUpdate = false;
      r.setRenderTarget(run.raw); r.render(ctx.render.scene, run.cam);
      run.mat.uniforms.uSeed.value = Math.random() * 100;
      drawLabel();
      r.setRenderTarget(run.out); r.render(run.scene, ortho);
    } finally {
      r.setRenderTarget(target);
      r.shadowMap.autoUpdate = shadows;
      for (const u of undo) u();
    }
  };

  const api: Cctv & { update(dt: number): void } = {
    get active() { return !!run; },
    start(o) {
      const s = stage(), room = s?.world.currentRoom ? s.world.room(s.world.currentRoom) : null;
      const mon = s?.world.prop(o.monitor);
      if (!s || !room || !mon || mon.roomId !== room.id) return false;
      api.stop();
      const d = room.def, y = d.y ?? 0;
      const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 30);
      cam.position.set(d.x + o.corner[0], y + (d.h ?? 2.8) - 0.25, d.z + o.corner[1]);
      for (const id of [YOU, OTHER]) {
        s.world.removeProp(id);
        const p = s.world.spawnProp(room.id, { id, type: 'rohling', x: d.w / 2, z: d.d / 2, params: { solid: false, pose: 'gerade' } });
        if (p) p.group.visible = false;
      }
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const tex = new THREE.CanvasTexture(canvas);
      const raw = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
      const out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
      const mat = new THREE.ShaderMaterial({
        uniforms: { tScene: { value: raw.texture }, tLabel: { value: tex }, uSeed: { value: 0 }, uGain: { value: 9 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false,
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      quad.frustumCulled = false;
      const scene = new THREE.Scene(); scene.add(quad);
      run = { monitor: o.monitor, room: room.id, label: o.label, cam, raw, out, mat, quad, scene, canvas, tex };
      behind = null; up = false; gone = false; left = 0;
      const m = mon.api as unknown as Api;
      m.setOn?.(true); m.setTexture?.(out.texture);
      shoot();
      return true;
    },
    intruder(distance) { behind = distance; left = 0; },
    lookUp() { up = true; left = 0; },
    empty() { gone = true; behind = null; up = false; left = 0; },
    stop() {
      if (!run) return;
      const s = stage(), m = s?.world.prop(run.monitor)?.api as unknown as Api | undefined;
      m?.setTexture?.(null);
      s?.world.removeProp(YOU); s?.world.removeProp(OTHER);
      run.raw.dispose(); run.out.dispose(); run.mat.dispose(); run.quad.geometry.dispose(); run.tex.dispose();
      run = null;
    },
    update(dt) {
      if (!run) return;
      if (stage()?.world.currentRoom !== run.room) { api.stop(); return; }
      if ((left -= dt) > 0) return;
      left = INTERVAL;
      shoot();
    },
  };
  return api;
}
