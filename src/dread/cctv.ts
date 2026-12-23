/**
 * Überwachungsbild: Ein Röhrenmonitor zeigt den Raum, in dem der Spieler gerade steht, von einer Kamera an der
 * Decke, zwei Bilder pro Sekunde. Dort, wo der Spieler steht, steht im Bild eine Schlafende.
 *
 * Die Figuren im Bild gibt es nur für die Deckenkamera: Sie werden für die Aufnahme kurz sichtbar gemacht und
 * danach wieder versteckt. Wer sich umdreht, sieht einen leeren Raum. Die Zahl der Lichter ändert sich nie
 * (Regel aus docs/stability.md), Schatten werden für die Aufnahme nicht neu gerechnet.
 *
 * Mit `film` wird daraus ein alter Spielfilm von genau diesem Raum (story/extras/vertonung.ts): die Kamera hängt an der Leinwand,
 * vergilbtes Bild, und die Szene malt in jedem Bild ihre Schrift darüber. Der Raum selbst wird weiter nur alle paar Zehntel gezeichnet.
 */
import * as THREE from 'three';
import type { GameContext } from '@core';
import type { WorldStage } from './index';

const W = 288, H = 220;
const INTERVAL = 0.5;
/** Film: Bildgröße der Leinwand und Sekunden zwischen zwei Aufnahmen. Wirkt wie ein Projektor, der hängt. */
const FILM_W = 640, FILM_H = 448, FILM_INTERVAL = 0.16;
type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;

/** Jemand, der nur im Bild steht. Weltkoordinaten. */
export interface ImBild { wer: string; x: number; z: number; pose?: string; gesicht?: 'offen' | 'schrei' }
export interface FilmOpts { hoehe: number; /** Öffnungswinkel, sonst 40. */ fov?: () => number; /** Blickpunkt der Kamera (Welt), sonst geradeaus auf den Spieler. */ ziel?: () => THREE.Vector3; /** Grünliches Röhrenbild statt vergilbtem Film. */ roehre?: boolean; /** Von Anfang an fehlt der Spieler im Bild. */ leer?: boolean; /** Zeichnet Schrift und Marken über das Bild, `g` ist leer und w × h groß. */ male: (g: CanvasRenderingContext2D, w: number, h: number) => void }

export interface Cctv {
  /** Kamera einschalten: Bild des aktuellen Raums auf den Monitor `monitor` legen. */
  start(o: { monitor: string; corner: [number, number]; label: string; film?: FilmOpts }): boolean;
  /** Zweite Gestalt im Bild, `distance` Meter hinter dem Spieler. null = niemand. */
  intruder(distance: number | null): void;
  /** Beide sehen in die Kamera. */
  lookUp(): void;
  /** Film: eine Figur, die nur im Bild steht. null = niemand. */
  gast(g: ImBild | null): void;
  /** Film: den Raum nur für die Aufnahme verändern. `fn` gibt zurück, was ihn wieder richtet. */
  nurImBild(fn: (() => () => void) | null): void;
  /** Film: Helligkeit des Raums, 0 = schwarzes Bild, nur die Schrift bleibt. */
  blende(v: number): void;
  /** Film: So laut spricht der Spieler im Bild gerade (0 bis 1). */
  spricht(pegel: number): void;
  /** Film: Miene des Spielers im Bild. */
  miene(m: 'zu' | 'offen' | 'schrei' | null): void;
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

const FILM = /* glsl */ `
uniform sampler2D tScene, tLabel;
uniform float uSeed, uGain, uBlende, uTime, uRoehre;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main() {
  // Der Film steht nicht ruhig im Bildfenster und flackert mit der Lampe
  vec2 weave = (1.0 - uRoehre) * vec2(sin(uTime * 7.3) * 0.0012, sin(uTime * 11.0) * 0.0022 + step(0.985, h(vec2(floor(uTime * 12.0), 3.0))) * 0.03);
  vec3 s = texture2D(tScene, vUv + weave).rgb;
  float l = dot(s, vec3(0.4, 0.5, 0.1)) * uGain;
  l = pow(l / (l + 0.55), 0.85) * uBlende;
  l += (h(floor(vUv * vec2(${FILM_W / 2}.0, ${FILM_H / 2}.0))) - 0.5) * 0.09;
  l *= 0.93 + 0.07 * h(vec2(floor(uTime * 18.0), 1.0));
  // Laufstreifen und Staub
  float x = h(vec2(floor(uTime * 5.0), 9.0));
  l += smoothstep(0.0016, 0.0, abs(vUv.x - x)) * 0.16 * (1.0 - uRoehre);
  l -= smoothstep(0.012, 0.004, length((vUv - vec2(h(vec2(floor(uTime * 9.0), 5.0)), h(vec2(floor(uTime * 9.0), 7.0)))) * vec2(1.43, 1.0))) * 0.25 * (1.0 - uRoehre);
  l *= smoothstep(0.86, 0.4, length(vUv - 0.5));
  vec3 col = mix(mix(vec3(0.05, 0.03, 0.02), vec3(0.03, 0.05, 0.045), uRoehre), mix(vec3(1.0, 0.86, 0.62), vec3(0.72, 0.95, 0.8), uRoehre), clamp(l, 0.0, 1.0));
  vec4 t = texture2D(tLabel, vUv + weave);
  col = mix(col, t.rgb / max(t.a, 0.001), t.a);
  gl_FragColor = vec4(mix(pow(col, vec3(2.2)), col, uRoehre), 1.0); // Der Röhrenmonitor rechnet selbst um, die Leinwand nicht
}`;

export function createCctv(ctx: GameContext, stage: () => WorldStage | null): Cctv & { update(dt: number): void } {
  let run: {
    monitor: string; room: string; label: string; cam: THREE.PerspectiveCamera;
    raw: THREE.WebGLRenderTarget; out: THREE.WebGLRenderTarget; mat: THREE.ShaderMaterial; quad: THREE.Mesh; scene: THREE.Scene;
    canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; film?: FilmOpts;
  } | null = null;
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let left = 0;
  let behind: number | null = null, up = false, gone = false;
  const YOU = 'cctv_du', OTHER = 'cctv_hinter';
  let gast: ImBild | null = null, alter: (() => () => void) | null = null, pegel = 0, gesicht: 'zu' | 'offen' | 'schrei' | null = null;
  const gestalt = (g: ImBild): string => `cctv_${g.wer}`;

  const drawLabel = (): void => {
    if (!run) return;
    const g = run.canvas.getContext('2d');
    if (!g) return;
    if (run.film) {
      g.clearRect(0, 0, FILM_W, FILM_H);
      g.save(); run.film.male(g, FILM_W, FILM_H); g.restore();
      run.tex.needsUpdate = true;
      return;
    }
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
    } else if (run.film) api.setHead?.(0, id === YOU ? 0 : 8, 0);
    else api.setHead?.(0, 6, id === OTHER ? 14 : 0);
    if (run.film && id === YOU) api.setFace?.(gesicht);
    if (run.film && id === YOU) api.lippen?.(pegel > 0.02 ? 'a' : null, 0.5, pegel);
    p.group.visible = true;
    for (const u of p.updaters) u(0.2, ctx.time.now);
    p.group.updateMatrixWorld(true);
    return () => { p.group.visible = false; };
  };

  /** Schrift und Bildstörung über die letzte Aufnahme legen. Kostet fast nichts, deshalb beim Film in jedem Bild. */
  const compose = (): void => {
    if (!run) return;
    const r = ctx.render.renderer, target = r.getRenderTarget();
    run.mat.uniforms.uSeed.value = Math.random() * 100;
    if (run.film) run.mat.uniforms.uTime.value = ctx.time.now % 600;
    drawLabel();
    r.setRenderTarget(run.out); r.render(run.scene, ortho);
    r.setRenderTarget(target);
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
    if (gast) {
      const f = stage()?.world.prop(gestalt(gast))?.api as unknown as Api | undefined;
      f?.setFace?.(gast.gesicht ?? null); f?.setPose?.(gast.pose ?? null, 0);
      undo.push(show(gestalt(gast), gast.x, gast.z, Math.atan2(pl.position.x - gast.x, pl.position.z - gast.z)));
    }
    if (alter) undo.push(alter());
    // Die Kamera folgt dem Spieler. Steht jemand hinter ihm, nimmt sie beide ins Bild.
    const back = (behind ?? 0) * 0.5, floor = s.world.room(run.room)!.def.y ?? 0;
    if (run.film) {
      const z = run.film.ziel?.();
      if (run.film.fov) { run.cam.fov = run.film.fov(); run.cam.updateProjectionMatrix(); }
      if (z) run.cam.lookAt(z); else run.cam.lookAt(run.cam.position.x, floor + 1.32, pl.position.z - 0.8); // steht fest, wie eine Kamera im Studio
    }
    else run.cam.lookAt(pl.position.x + Math.sin(pl.yaw) * back, floor + 0.95, pl.position.z + Math.cos(pl.yaw) * back);
    run.cam.updateMatrixWorld(true);
    const target = r.getRenderTarget(), shadows = r.shadowMap.autoUpdate;
    try {
      r.shadowMap.autoUpdate = false;
      r.setRenderTarget(run.raw); r.render(ctx.render.scene, run.cam);
      compose();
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
      const d = room.def, y = d.y ?? 0, film = o.film, bw = film ? FILM_W : W, bh = film ? FILM_H : H;
      const cam = new THREE.PerspectiveCamera(film ? film.fov?.() ?? 40 : 50, bw / bh, 0.05, 30);
      cam.position.set(d.x + o.corner[0], y + (film?.hoehe ?? (d.h ?? 2.8) - 0.25), d.z + o.corner[1]);
      for (const id of [YOU, OTHER]) {
        s.world.removeProp(id);
        const p = s.world.spawnProp(room.id, { id, type: 'rohling', x: d.w / 2, z: d.d / 2, params: { solid: false, pose: 'gerade', ...(film && id === YOU ? { color: 'paper' } : {}) } });
        if (p) p.group.visible = false;
        if (film && id === YOU) (p?.api as unknown as Api | undefined)?.setGanz?.(true);
      }
      const canvas = document.createElement('canvas');
      canvas.width = bw; canvas.height = bh;
      const tex = new THREE.CanvasTexture(canvas);
      const raw = new THREE.WebGLRenderTarget(film ? bw / 2 : W, film ? bh / 2 : H, { type: THREE.HalfFloatType });
      const out = new THREE.WebGLRenderTarget(bw, bh, { depthBuffer: false });
      const mat = new THREE.ShaderMaterial({
        uniforms: { tScene: { value: raw.texture }, tLabel: { value: tex }, uSeed: { value: 0 }, uRoehre: { value: film?.roehre ? 1 : 0 }, uGain: { value: film ? 7 : 9 }, uBlende: { value: 1 }, uTime: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: film ? FILM : FRAG, depthTest: false, depthWrite: false, toneMapped: false,
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      quad.frustumCulled = false;
      const scene = new THREE.Scene(); scene.add(quad);
      run = { monitor: o.monitor, room: room.id, label: o.label, cam, raw, out, mat, quad, scene, canvas, tex, film };
      behind = null; up = false; gone = film?.leer === true; left = 0; gast = null; alter = null; pegel = 0; gesicht = null;
      const m = mon.api as unknown as Api;
      m.setOn?.(true); m.setTexture?.(out.texture);
      shoot();
      return true;
    },
    intruder(distance) { behind = distance; left = 0; },
    lookUp() { up = true; left = 0; },
    gast(g) {
      const s = stage();
      if (!run || !s) return;
      if (g && !s.world.prop(gestalt(g))) {
        const p = s.world.spawnProp(run.room, { id: gestalt(g), type: 'rohling', x: 1, z: 1, params: { solid: false, wer: g.wer } });
        if (p) p.group.visible = false;
      }
      gast = g; left = 0;
    },
    nurImBild(fn) { alter = fn; left = 0; },
    blende(v) { if (run) run.mat.uniforms.uBlende.value = v; },
    spricht(v) { pegel = v; },
    miene(m) { gesicht = m; },
    empty() { gone = true; behind = null; up = false; left = 0; },
    stop() {
      if (!run) return;
      const s = stage(), m = s?.world.prop(run.monitor)?.api as unknown as Api | undefined;
      m?.setTexture?.(null);
      s?.world.removeProp(YOU); s?.world.removeProp(OTHER);
      if (gast) s?.world.removeProp(gestalt(gast));
      gast = null; alter = null;
      run.raw.dispose(); run.out.dispose(); run.mat.dispose(); run.quad.geometry.dispose(); run.tex.dispose();
      run = null;
    },
    update(dt) {
      if (!run) return;
      if (stage()?.world.currentRoom !== run.room) { api.stop(); return; }
      if ((left -= dt) > 0) { if (run.film) compose(); return; }
      left = run.film ? FILM_INTERVAL : INTERVAL;
      shoot();
    },
  };
  return api;
}
