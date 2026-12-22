import * as THREE from 'three';
import type { WorldDef } from '../core/defs';
import { DEFAULT_ROOM_H, sharedEdge, WALL_T } from '../core/defs';

/**
 * Wetter: zieht mit der Geschichte auf. Der Ablauf (WEATHER) und die Blitze sind reine Rechnung und testbar,
 * RainView zeichnet Regen, Aufschläge und Tropfen an den Scheiben. Alles läuft im Shader, ohne neue Lichter.
 */

export interface Sky {
  /** Regen 0 bis 1. */ rain: number;
  /** Bewölkung 0 bis 1. */ cloud: number;
  /** Gewitter 0 bis 1: wie oft und wie nah es blitzt. */ storm: number;
}

/** Wetter ab einem Abschnitt der Geschichte, gilt bis zum nächsten Eintrag. `after`: so viele Sekunden später zieht es erst auf. */
export const WEATHER: (Sky & { phase: string; after?: number })[] = [
  // Der Tag beginnt freundlich. Wer draußen trödelt, bekommt die ersten Tropfen ab.
  { phase: 'act1.start', rain: 0.3, cloud: 0.55, storm: 0.08, after: 35 },
  { phase: 'act1.waiting', rain: 0.4, cloud: 0.65, storm: 0.1 },
  { phase: 'act1.tea', rain: 0.55, cloud: 0.8, storm: 0.15 },
  { phase: 'act2.blind1', rain: 0.6, cloud: 0.9, storm: 0.25 },
  // Nachts allein am Empfang, das Telefon klingelt: Das Gewitter ist da
  { phase: 'act2.foley', rain: 0.8, cloud: 1, storm: 0.7 },
  { phase: 'act2.phone', rain: 1, cloud: 1, storm: 1 },
  { phase: 'act3.lures', rain: 0.75, cloud: 1, storm: 0.6 },
  // Weg durch den Innenhof, mitten hindurch
  { phase: 'act3.dorm', rain: 1, cloud: 1, storm: 1 },
  { phase: 'act3.reverse', rain: 0.6, cloud: 0.9, storm: 0.4 },
  { phase: 'act4.return', rain: 0.75, cloud: 1, storm: 0.7 },
  // Falscher Morgen: kein Tropfen mehr, blauer Himmel. Das stimmt nicht.
  { phase: 'act4.morning', rain: 0, cloud: 0.1, storm: 0 },
  { phase: 'act4.margit', rain: 1, cloud: 1, storm: 1 },
];
export const CLEAR: Sky = { rain: 0, cloud: 0.25, storm: 0 };
/** Echter Morgen am Ende: Es hat aufgehört, alles ist noch nass. */
export const DAWN: Sky = { rain: 0, cloud: 0.3, storm: 0 };

/** Situationen, in denen der Spieler hinhört oder das Mikro ihn misst: kein neuer Blitz, kein Donner. */
export const QUIET: ReadonlySet<string> = new Set(['blind_phase', 'listen', 'voice_lock', 'inventory', 'versteck']);

/** Eintrag, der in diesem Abschnitt gilt. `order` ist die Reihenfolge der Abschnitte. */
export function weatherAt(phase: string, order: readonly string[]): (Sky & { after?: number; phase: string }) | null {
  const at = order.indexOf(phase);
  if (at < 0) return null;
  let hit: (typeof WEATHER)[number] | null = null;
  for (const w of WEATHER) { const i = order.indexOf(w.phase); if (i >= 0 && i <= at) hit = w; }
  return hit;
}

export interface Strike { /** 0 über dem Haus, 1 fern am Horizont. */ far: number; /** Himmelsrichtung im Bogenmaß (0 = Osten, π/2 = Süden). */ angle: number; /** Sekunden bis zum Donner. */ delay: number }

/** Leuchtverlauf eines Blitzes 0 bis 1. Höchstens drei Schläge, danach ein Nachglimmen. `soft`: ein einziges langsames Aufhellen. */
export function flashAt(t: number, soft: boolean): number {
  if (t < 0) return 0;
  if (soft) return t < 1.2 ? 0.3 * Math.sin((t / 1.2) * Math.PI) : 0;
  const hit = (at: number, size: number, fall: number): number => (t < at ? 0 : size * Math.exp(-(t - at) / fall));
  const v = Math.max(hit(0, 0.7, 0.05), hit(0.13, 1, 0.09), hit(0.46, 0.45, 0.16));
  return v < 0.01 ? 0 : v;
}

/** Zieht das Wetter langsam nach und lässt es blitzen. */
export class WeatherClock {
  readonly now: Sky = { ...CLEAR };
  /** Nässe am Boden: kommt mit dem Regen, trocknet langsam. */
  wet = 0;
  flash = 0;
  strike: Strike | null = null;
  /** Einstellung „weniger Lichtblitze“. */
  soft = false;
  private goal: Sky = { ...CLEAR };
  private wait = 0;
  private next = 12;
  private age = 99;

  constructor(private readonly random: () => number = Math.random) {}

  set(goal: Sky, o: { after?: number; instant?: boolean; wet?: number } = {}): void {
    this.goal = { rain: goal.rain, cloud: goal.cloud, storm: goal.storm };
    this.wait = o.after ?? 0;
    if (o.instant && !this.wait) { Object.assign(this.now, this.goal); this.wet = o.wet ?? (this.goal.rain > 0 ? 1 : 0); this.age = 99; this.flash = 0; }
  }

  /** Blitz auslösen. */
  fire(far = this.random(), angle = Math.PI * (0.15 + this.random() * 0.7)): Strike {
    this.age = 0;
    return (this.strike = { far, angle, delay: 0.25 + far * 3.6 });
  }

  /** Gibt einen Blitz zurück, wenn in diesem Moment einer einschlägt. `held`: Die Frist bis zum Aufziehen läuft nicht. */
  update(dt: number, quiet = false, held = false): Strike | null {
    if (this.wait > 0) { if (!held) this.wait -= dt; }
    else for (const k of ['rain', 'cloud', 'storm'] as const) {
      const d = this.goal[k] - this.now[k], step = dt / 22;
      this.now[k] = Math.abs(d) <= step ? this.goal[k] : this.now[k] + Math.sign(d) * step;
    }
    this.wet = this.now.rain > 0.02 ? Math.min(1, this.wet + dt * this.now.rain * 0.08) : Math.max(0, this.wet - dt / 240);
    this.age += dt;
    const k = this.strike ? 1 - this.strike.far * 0.65 : 0;
    this.flash = flashAt(this.age, this.soft) * k;
    if (this.now.storm < 0.05 || quiet) return null;
    this.next -= dt * (0.35 + this.now.storm);
    if (this.next > 0) return null;
    this.next = 14 + this.random() * 26;
    // Je stärker das Gewitter, desto näher
    return this.fire(Math.min(1, Math.max(0.05, 1 - this.now.storm * (0.35 + this.random() * 0.65))));
  }
}

// ---------------------------------------------------------------- Bild

const inside = (r: WorldDef['rooms'][number]): boolean => !r.open && (r.y ?? 0) + (r.h ?? DEFAULT_ROOM_H) + (r.stairs?.rise ?? 0) > 0.3;
const MASK = { x: -20, z: -44, w: 192, h: 224, cell: 0.25 };

/** Wo ein Dach ist, regnet es nicht: ein Bild des Grundrisses mit 25 cm je Punkt. */
export function roofMask(def: WorldDef): Uint8Array {
  const m = new Uint8Array(MASK.w * MASK.h);
  const fill = (x0: number, z0: number, x1: number, z1: number, v: number): void => {
    for (let j = 0; j < MASK.h; j++) for (let i = 0; i < MASK.w; i++) {
      const x = MASK.x + (i + 0.5) * MASK.cell, z = MASK.z + (j + 0.5) * MASK.cell;
      if (x > x0 && x < x1 && z > z0 && z < z1) m[j * MASK.w + i] = v;
    }
  };
  for (const r of def.rooms) if (inside(r)) fill(r.x - 0.2, r.z - 0.2, r.x + r.w + 0.2, r.z + r.d + 0.2, 255);
  for (const r of def.rooms) if (r.open) fill(r.x, r.z, r.x + r.w, r.z + r.d, 0);
  return m;
}
export function roofed(mask: Uint8Array, x: number, z: number): boolean {
  const i = Math.floor((x - MASK.x) / MASK.cell), j = Math.floor((z - MASK.z) / MASK.cell);
  return i >= 0 && j >= 0 && i < MASK.w && j < MASK.h && mask[j * MASK.w + i] > 0;
}

/** Fensterscheiben zwischen drinnen und draußen als Rechtecke (Mitte, Breite, Höhe, Achse). */
export function outerPanes(def: WorldDef): { x: number; y: number; z: number; w: number; h: number; alongX: boolean }[] {
  const out: ReturnType<typeof outerPanes> = [], room = new Map(def.rooms.map((r) => [r.id, r]));
  for (const r of def.rooms) for (const w of r.windows ?? []) {
    const ns = w.side === 'n' || w.side === 's', h = w.height ?? 1.3, y = (r.y ?? 0) + (w.sill ?? 0.9) + h / 2;
    const off = WALL_T / 2, p = w.side === 'n' ? r.z - off : w.side === 's' ? r.z + r.d + off : w.side === 'w' ? r.x - off : r.x + r.w + off;
    out.push(ns ? { x: r.x + w.at, y, z: p, w: w.width, h, alongX: true } : { x: p, y, z: r.z + w.at, w: w.width, h, alongX: false });
  }
  for (const c of def.connections) {
    const a = room.get(c.a), b = room.get(c.b);
    if (c.type !== 'window' || !a || !b || !!a.open === !!b.open) continue;
    const e = sharedEdge(a, b);
    if (!e) continue;
    const at = c.at ?? (e.from + e.to) / 2, h = c.height ?? 1.3, y = (c.sill ?? 0.9) + h / 2, w = c.width ?? 1.4;
    out.push(e.axis === 'x' ? { x: at, y, z: e.plane, w, h, alongX: true } : { x: e.plane, y, z: at, w, h, alongX: false });
  }
  return out;
}

/** Fallende Tropfen je Grafikstufe. */
const DROPS: Record<string, number> = { low: 700, medium: 1800, high: 3000, ultra: 4500 };
const MAX = 4500, SPLASH = 900;
const BOX = [15, 8, 15] as const;

const ROOF_GLSL = /* glsl */ `
uniform sampler2D uRoof;
bool dry(vec2 p) {
  vec2 uv = (p - vec2(${MASK.x.toFixed(1)}, ${MASK.z.toFixed(1)})) / vec2(${(MASK.w * MASK.cell).toFixed(1)}, ${(MASK.h * MASK.cell).toFixed(1)});
  return uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0 && texture2D(uRoof, uv).r > 0.5;
}`;

export class RainView {
  readonly group = new THREE.Group();
  private readonly shared = {
    uTime: { value: 0 }, uRain: { value: 0 }, uCam: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, 0, -1) },
    uTorch: { value: 0 }, uLight: { value: new THREE.Color() }, uRoof: { value: null as THREE.Texture | null }, uFall: { value: 0 },
  };
  private readonly drops: THREE.Mesh;
  private readonly rings: THREE.Mesh;
  private readonly panes: THREE.Mesh;
  private readonly roof: THREE.DataTexture;
  private quality = '';

  constructor(def: WorldDef) {
    this.group.name = 'weather';
    this.roof = new THREE.DataTexture(roofMask(def), MASK.w, MASK.h, THREE.RedFormat);
    this.roof.needsUpdate = true;
    this.shared.uRoof.value = this.roof;
    const quads = (n: number): THREE.BufferGeometry => {
      let s = 1979;
      const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
      const pos = new Float32Array(n * 12), corner = new Float32Array(n * 8), idx = new Uint32Array(n * 6);
      for (let i = 0; i < n; i++) {
        const p = [r(), r(), r()];
        for (let k = 0; k < 4; k++) { pos.set(p, i * 12 + k * 3); corner.set([k & 1 ? 1 : -1, k & 2 ? 1 : 0], i * 8 + k * 2); }
        idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
      }
      return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('aCorner', new THREE.BufferAttribute(corner, 2)).setIndex(new THREE.BufferAttribute(idx, 1));
    };
    const add = (name: string, geo: THREE.BufferGeometry, vertexShader: string, fragmentShader: string, o: Partial<THREE.ShaderMaterialParameters> = {}): THREE.Mesh => {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.shared, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o }));
      m.name = `weather:${name}`;
      m.frustumCulled = false;
      m.renderOrder = 4;
      this.group.add(m);
      return m;
    };
    // Fallende Tropfen: schmale Streifen in einem Kasten, der mit der Kamera zieht
    this.drops = add('drops', quads(MAX), /* glsl */ `
      attribute vec2 aCorner;
      uniform float uRain, uTorch, uFall;
      uniform vec3 uCam, uDir;
      varying float vA, vLit;
      varying vec2 vC;
      ${ROOF_GLSL}
      const vec3 BOX = vec3(${BOX.map((v) => v.toFixed(1)).join(', ')});
      void main() {
        float seed = fract(position.x * 91.7 + position.z * 37.3);
        vec3 fall = vec3(0.10, -1.0, 0.05) * (0.85 + 0.3 * seed);
        vec3 p = mod(position * BOX + fall * uFall - uCam, BOX) - BOX * 0.5 + uCam;
        float len = 0.16 + 0.22 * seed;
        vec3 toCam = normalize(uCam - p), ax = normalize(fall), side = normalize(cross(ax, toCam));
        float d = distance(p, uCam);
        vA = step(seed, 0.25 + uRain * 0.75) * smoothstep(0.35, 1.2, d) * smoothstep(7.4, 4.5, d);
        vLit = uTorch * smoothstep(0.80, 0.97, dot(-toCam, uDir)) / (0.6 + 0.35 * d);
        vC = aCorner;
        gl_Position = p.y < 0.0 || dry(p.xz) || vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0)
          : projectionMatrix * viewMatrix * vec4(p - ax * aCorner.y * len + side * aCorner.x * (0.0028 + 0.0009 * d), 1.0);
      }`, /* glsl */ `
      uniform vec3 uLight;
      varying float vA, vLit;
      varying vec2 vC;
      void main() {
        float a = vA * (1.0 - abs(vC.x)) * smoothstep(0.0, 0.25, vC.y) * smoothstep(1.0, 0.5, vC.y);
        vec3 c = uLight * 0.75 + vec3(0.9, 1.0, 0.95) * vLit * 1.3;
        gl_FragColor = vec4(c, a * 0.5);
      }`);
    // Aufschläge am Boden: kleine Ringe, jeder an wechselnder Stelle
    this.rings = add('rings', quads(SPLASH), /* glsl */ `
      attribute vec2 aCorner;
      uniform float uRain, uTorch, uTime;
      uniform vec3 uCam, uDir;
      varying float vA, vLit, vT;
      varying vec2 vC;
      ${ROOF_GLSL}
      void main() {
        float seed = fract(position.x * 77.1 + position.y * 13.7), t = uTime * (1.7 + seed) + seed * 9.0, n = floor(t);
        vec2 spot = fract(position.xz + n * vec2(0.618, 0.414)) * 11.0;
        vec2 p = mod(spot - uCam.xz, 11.0) - 5.5 + uCam.xz;
        vT = fract(t);
        vC = vec2(aCorner.x, aCorner.y * 2.0 - 1.0);
        vec3 w = vec3(p.x, 0.022, p.y), dir = normalize(w - uCam);
        float d = distance(w, uCam);
        vA = step(seed, uRain) * smoothstep(5.5, 3.0, d);
        vLit = uTorch * smoothstep(0.80, 0.97, dot(dir, uDir)) / (0.6 + 0.35 * d);
        gl_Position = dry(p) || vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w + vec3(vC.x, 0.0, vC.y) * (0.015 + 0.05 * vT), 1.0);
      }`, /* glsl */ `
      uniform vec3 uLight;
      varying float vA, vLit, vT;
      varying vec2 vC;
      void main() {
        float r = length(vC), a = smoothstep(0.35, 0.7, r) * smoothstep(1.0, 0.8, r) * (1.0 - vT) * vA;
        gl_FragColor = vec4(uLight * 0.8 + vec3(0.9, 1.0, 0.95) * vLit, a * 0.6);
      }`, { polygonOffset: true, polygonOffsetFactor: -2 });
    // Scheiben: stehende Tropfen und Rinnsale
    const pos: number[] = [], uv: number[] = [], ix: number[] = [];
    for (const g of outerPanes(def)) {
      const b = pos.length / 3, o = 0.016;
      for (const s of [-1, 1]) for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        pos.push(g.alongX ? g.x + u * g.w / 2 : g.x + s * o, g.y + v * g.h / 2, g.alongX ? g.z + s * o : g.z + u * g.w / 2);
        uv.push((u * g.w) / 2 + b * 1.7, (v * g.h) / 2);
      }
      for (const k of [0, 4]) ix.push(...[0, 1, 2, 2, 1, 3].map((i) => b + k + i));
    }
    const pane = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(ix);
    this.panes = add('panes', pane, /* glsl */ `
      varying vec2 vP;
      varying vec3 vW;
      void main() { vP = uv; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`, /* glsl */ `
      uniform float uTime, uRain, uTorch;
      uniform vec3 uLight, uCam, uDir;
      varying vec2 vP;
      varying vec3 vW;
      vec3 h3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
      // Helle Unterkante, dunkler Rand oben: So sieht ein Wassertropfen im Gegenlicht aus
      vec2 bead(vec2 d, float r) { float l = length(d) / r; return l > 1.0 ? vec2(0.0) : vec2(smoothstep(1.0, 0.75, l), 0.35 + 0.65 * smoothstep(0.5, -0.8, d.y / r) + 0.5 * smoothstep(0.35, 0.0, length(d / r - vec2(-0.3, 0.45)))); }
      void main() {
        vec2 a = vec2(0.0);
        for (int i = 0; i < 2; i++) {
          float size = i == 0 ? 0.030 : 0.075;
          vec2 q = vP / size;
          q.y += h3(vec2(floor(q.x), 3.0 + float(i))).x * 7.0;
          vec2 id = floor(q);
          vec3 h = h3(id + float(i) * 71.0);
          float life = fract(h.z * 7.0 + uTime * (0.05 + 0.05 * h.x));
          vec2 b = bead(fract(q) - 0.2 - h.xy * 0.6, (0.05 + 0.15 * h.z * h.z) * smoothstep(0.0, 0.1, life));
          a = max(a, b * step(h.y, uRain * 0.7) * smoothstep(1.0, 0.85, life));
        }
        // Rinnsale: Ein Tropfen ruckelt abwärts und zieht eine Spur
        float col = floor(vP.x / 0.07);
        vec3 c = h3(vec2(col, 5.0));
        float t = uTime * (0.10 + 0.12 * c.x) + c.y * 7.0, y = 0.75 - fract(t + 0.06 * sin(t * 19.0)) * 1.6;
        float x = (fract(vP.x / 0.07) - 0.5) * 0.07 - 0.012 * sin(vP.y * 17.0 + c.z * 9.0) - 0.006 * sin(vP.y * 43.0);
        float on = step(c.z, uRain * 0.8);
        a = max(a, on * bead(vec2(x, vP.y - y), 0.011));
        a = max(a, on * vec2(0.35, 0.5) * smoothstep(0.0045, 0.001, abs(x)) * step(y, vP.y) * smoothstep(y + 0.7, y, vP.y));
        vec3 dir = normalize(vW - uCam);
        float lit = uTorch * smoothstep(0.80, 0.97, dot(dir, uDir)) / (0.6 + 0.4 * distance(vW, uCam));
        gl_FragColor = vec4((uLight + vec3(0.9, 1.0, 0.95) * lit * 0.8) * a.y, a.x * 0.6);
      }`);
    this.setQuality('medium');
  }

  setQuality(q: string): void {
    if (q === this.quality) return;
    this.quality = q;
    this.drops.geometry.setDrawRange(0, (DROPS[q] ?? DROPS.medium) * 6);
    this.rings.geometry.setDrawRange(0, (q === 'low' ? 200 : q === 'medium' ? 500 : SPLASH) * 6);
  }

  /** visible: Der Spieler ist in einem Raum, von dem aus man nach draußen sieht. light: Farbe des Himmelslichts. torch 0 bis 1. */
  update(dt: number, w: WeatherClock, camera: THREE.Camera, visible: boolean, light: THREE.Color, torch: number): void {
    const u = this.shared, rain = w.now.rain;
    u.uTime.value = (u.uTime.value + dt) % 3600;
    u.uFall.value = (u.uFall.value + dt * 7.5) % 24000;
    u.uRain.value = rain;
    u.uTorch.value = torch;
    u.uLight.value.copy(light);
    camera.getWorldPosition(u.uCam.value);
    camera.getWorldDirection(u.uDir.value);
    this.drops.visible = this.rings.visible = visible && rain > 0.02;
    this.panes.visible = visible && w.wet > 0.05;
    this.group.visible = visible;
  }

  dispose(): void {
    for (const m of [this.drops, this.rings, this.panes]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    this.roof.dispose();
    this.group.removeFromParent();
  }
}
