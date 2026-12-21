import {
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  PointLight,
  SpotLight,
  Vector3,
  type Camera,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from 'three';
import type { DecayParams } from './decay';
import type { ColorName, Palette } from './palette';

export type Quality = 'low' | 'medium' | 'high';

export interface LampOptions {
  position: Vector3 | [number, number, number];
  /**
   * `ceiling`: Deckenleuchte, strahlt als breiter Kegel nach unten (Standard).
   * `point`: strahlt in alle Richtungen (Tischlampe, Aufnahme-Lampe).
   */
  kind?: 'ceiling' | 'point';
  /** Palettenname, Standard `cream` (warmes Leuchtstofflicht). */
  color?: ColorName;
  /** Relative Helligkeit, 1 ist eine normale Raumleuchte. */
  intensity?: number;
  /** Reichweite in Metern, Standard 9. */
  range?: number;
  /** Wie stark die Lampe beim Verfall flackert, 0 nie, 1 normal. */
  flicker?: number;
  /** Lampe überlebt den Verfall mit voller Farbe und Helligkeit (Aufnahme-Rot, Notlicht). */
  immune?: boolean;
  /** Schlagschatten. Teuer, höchstens zwei bis drei gleichzeitig sichtbare Lampen. */
  castShadow?: boolean;
}

export interface Lamp {
  readonly light: PointLight | SpotLight;
  /** An oder aus, weich über `fade` Sekunden. */
  setOn(on: boolean, fade?: number): void;
  setIntensity(value: number): void;
  /** Aktuelle sichtbare Helligkeit 0 bis 1 inklusive Flackern und Verfall. Für Leuchtflächen und Ton. */
  readonly level: number;
  remove(): void;
}

export interface Flashlight {
  readonly light: SpotLight;
  setOn(on: boolean): void;
  readonly on: boolean;
  /** 1 volle Batterie. Darunter wird das Licht schwächer und flackert. */
  setBattery(level: number): void;
  remove(): void;
}

const CEILING_CANDELA = 60;
const POINT_CANDELA = 14;

function fract(x: number): number {
  return x - Math.floor(x);
}

class LampImpl implements Lamp {
  readonly light: PointLight | SpotLight;
  level = 1;
  private on = 1;
  private target = 1;
  private fadeSpeed = 0;
  private readonly seed = Math.random() * 100;
  private base: number;
  private readonly candela: number;

  constructor(
    private readonly owner: StyleLights,
    private readonly palette: Palette,
    readonly opts: Required<Omit<LampOptions, 'position'>>,
    position: Vector3,
    shadows: boolean,
  ) {
    this.base = opts.intensity;
    if (opts.kind === 'ceiling') {
      const spot = new SpotLight(0xffffff, 0, opts.range, 1.25, 0.7, 1.4);
      spot.position.copy(position);
      spot.target.position.set(position.x, position.y - 3, position.z);
      this.light = spot;
      this.candela = CEILING_CANDELA;
    } else {
      this.light = new PointLight(0xffffff, 0, opts.range, 1.6);
      this.light.position.copy(position);
      this.candela = POINT_CANDELA;
    }
    this.light.name = 'style:lamp';
    if (opts.castShadow) {
      this.light.castShadow = shadows;
      this.light.shadow.mapSize.set(1024, 1024);
      this.light.shadow.bias = -0.002;
      this.light.shadow.normalBias = 0.03;
    }
  }

  setOn(on: boolean, fade = 0): void {
    this.target = on ? 1 : 0;
    this.fadeSpeed = fade > 0 ? 1 / fade : 0;
    if (fade <= 0) this.on = this.target;
  }

  setIntensity(value: number): void {
    this.base = value;
  }

  remove(): void {
    this.owner.removeLamp(this);
  }

  update(dt: number, time: number, p: DecayParams): void {
    if (this.on !== this.target) {
      const step = this.fadeSpeed * dt;
      this.on = this.on < this.target ? Math.min(this.target, this.on + step) : Math.max(this.target, this.on - step);
    }
    const amount = this.opts.immune ? 0 : p.lampFlicker * this.opts.flicker;
    let f = 1;
    if (amount > 0) {
      // Leuchtstoffröhre: Brummen, Aussetzer, kurzes Aufzucken
      const t = time + this.seed;
      const hum = 1 - amount * 0.15 * (0.5 + 0.5 * Math.sin(t * 43));
      const r = fract(Math.sin(Math.floor(t * 11) * 12.9898 + this.seed * 78.233) * 43758.5453);
      const slow = fract(Math.sin(Math.floor(t * 0.7) * 3.17 + this.seed) * 9871.3);
      const drop = r < amount * (0.05 + 0.4 * slow) ? 0.12 : 1;
      f = hum * drop;
    }
    const decayMul = this.opts.immune ? 1 : p.lamp;
    this.level = this.on * f * decayMul;
    this.light.intensity = this.base * this.candela * this.level;
    this.light.visible = this.light.intensity > 0.001;
    if (this.opts.immune) this.palette.at(this.opts.color, 0, this.light.color);
    else {
      // sterbendes Leuchtstofflicht wird grünlich kalt
      this.palette.at(this.opts.color, 0, this.light.color).lerp(COLD, this.palette.decay * 0.7);
    }
  }
}

/** So viele Lampen leuchten höchstens gleichzeitig (die nächsten). Jede kostet Rechenzeit in jedem Bildpunkt. */
const MAX_LAMPS: Record<Quality, { spot: number; point: number }> = {
  low: { spot: 5, point: 3 },
  medium: { spot: 10, point: 6 },
  high: { spot: 10, point: 6 },
};
const COLD = new Color(0.62, 0.82, 0.72);

class FlashlightImpl implements Flashlight {
  readonly light: SpotLight;
  on = true;
  private battery = 1;
  private readonly seed = Math.random() * 100;

  constructor(
    private readonly owner: StyleLights,
    private readonly parent: Object3D,
    shadows: boolean,
  ) {
    this.light = new SpotLight(0xe8f0e4, 26, 22, 0.55, 0.9, 1.3);
    this.light.name = 'style:flashlight';
    // leicht versetzt wie eine Lampe neben dem Objektiv: gibt sichtbare Schatten
    this.light.position.set(0.25, -0.2, 0);
    this.light.target.position.set(0.05, -0.12, -6);
    this.light.castShadow = shadows;
    this.light.shadow.mapSize.set(1024, 1024);
    this.light.shadow.bias = -0.002;
    parent.add(this.light, this.light.target);
  }

  setOn(on: boolean): void {
    this.on = on;
  }

  setBattery(level: number): void {
    this.battery = Math.min(1, Math.max(0, level));
  }

  remove(): void {
    this.parent.remove(this.light, this.light.target);
    this.light.dispose();
    this.owner.flashlights.delete(this);
  }

  update(time: number): void {
    let f = 1;
    const weak = 1 - this.battery;
    if (weak > 0.3) {
      const r = fract(Math.sin(Math.floor((time + this.seed) * 14) * 12.9898) * 43758.5453);
      if (r < (weak - 0.3) * 0.5) f = 0.2;
    }
    this.light.intensity = this.on ? 26 * (0.25 + 0.75 * this.battery) * f : 0;
    // Bleibt auch ausgeschaltet angemeldet: Ändert sich die Zahl der Lichter, übersetzt three.js alle Shader neu,
    // und das Spiel steht beim ersten Einschalten sekundenlang. Nur der Schatten wird dann nicht gerechnet.
    this.light.shadow.autoUpdate = this.on;
  }
}

/** Sonne, Himmelslicht, Nebel, alle Lampen und das Taschenlicht. Gehört dem Stil. */
export class StyleLights {
  readonly sun: DirectionalLight;
  readonly hemi: HemisphereLight;
  readonly fog: FogExp2;
  readonly flashlights = new Set<FlashlightImpl>();
  private readonly lamps = new Set<LampImpl>();
  private readonly sunOffset = new Vector3(-6, 14, 5);
  private readonly tmp = new Vector3();
  private readonly background = new Color(0x000000);
  private shadows = false;
  private limit = MAX_LAMPS.medium;
  /** 1 normal. Die Welt kann die Sonne drinnen dimmen oder ganz ausschalten. Standard 0: das Studio hat Kunstlicht. */
  sunScale = 0;
  /** 1 normal. Zusätzlicher Faktor auf die Nebeldichte, zum Beispiel für einzelne Räume. */
  fogScale = 1;
  /** 1 normal. Grundhelligkeit ohne Lampen, zum Beispiel 0 für fensterlose Räume. */
  ambientScale = 1;

  constructor(
    private readonly scene: Scene,
    private readonly palette: Palette,
    renderer: WebGLRenderer,
    quality: Quality,
  ) {
    this.hemi = new HemisphereLight(0xfff4e0, 0xc9a882, 1);
    this.hemi.name = 'style:hemi';
    this.sun = new DirectionalLight(0xfff1d0, 0);
    this.sun.name = 'style:sun';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    const cam = this.sun.shadow.camera;
    cam.left = -14;
    cam.right = 14;
    cam.top = 14;
    cam.bottom = -14;
    cam.near = 0.5;
    cam.far = 50;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.setQuality(quality);
    this.fog = new FogExp2(0x000000, 0);
    scene.add(this.hemi, this.sun, this.sun.target);
    scene.fog = this.fog;
    scene.background = this.background;
  }

  /** Schatten und Lampenzahl für eine Grafikstufe. */
  setQuality(quality: Quality): void {
    this.shadows = quality !== 'low';
    this.limit = MAX_LAMPS[quality];
    this.sun.castShadow = this.shadows;
    const size = quality === 'high' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    for (const lamp of this.lamps) lamp.light.castShadow = this.shadows && lamp.opts.castShadow;
    this.shadowLamp = null;
    for (const f of this.flashlights) f.light.castShadow = this.shadows;
  }

  /** Richtung, aus der die Sonne kommt (wird normalisiert und auf Abstand gesetzt). */
  setSunDirection(x: number, y: number, z: number): void {
    this.sunOffset.set(x, y, z).normalize().multiplyScalar(18);
  }

  addLamp(options: LampOptions): Lamp {
    const pos = Array.isArray(options.position) ? new Vector3(...options.position) : options.position.clone();
    const lamp = new LampImpl(
      this,
      this.palette,
      {
        kind: options.kind ?? 'ceiling',
        color: options.color ?? 'cream',
        intensity: options.intensity ?? 1,
        range: options.range ?? 9,
        flicker: options.flicker ?? 1,
        immune: options.immune ?? false,
        castShadow: options.castShadow ?? false,
      },
      pos,
      this.shadows,
    );
    this.lamps.add(lamp);
    this.scene.add(lamp.light);
    if ((lamp.light as SpotLight).isSpotLight) this.scene.add((lamp.light as SpotLight).target);
    return lamp;
  }

  removeLamp(lamp: Lamp): void {
    const impl = lamp as LampImpl;
    if (!this.lamps.delete(impl)) return;
    if (this.shadowLamp === impl) this.shadowLamp = null;
    this.scene.remove(impl.light);
    if ((impl.light as SpotLight).isSpotLight) this.scene.remove((impl.light as SpotLight).target);
    impl.light.dispose();
  }

  /**
   * Taschenlicht, das an der Kamera hängt (die Kamera muss in der Szene sein).
   * Es ist vom Verfall unabhängig und im Dunkeln die wichtigste Lichtquelle.
   */
  createFlashlight(camera: Object3D): Flashlight {
    const f = new FlashlightImpl(this, camera, this.shadows);
    this.flashlights.add(f);
    return f;
  }

  update(dt: number, time: number, p: DecayParams, camera: Camera): void {
    this.hemi.intensity = p.hemi * this.ambientScale;
    this.hemi.color.set(0xfff4e0).lerp(COLD, this.palette.decay * 0.6);

    this.sun.intensity = p.sun * this.sunScale;
    // Ohne Sonne (drinnen, nachts) muss ihr Schatten nicht jedes Bild neu gerechnet werden.
    this.sun.shadow.autoUpdate = this.sun.intensity > 0;
    // Anzahl sichtbarer Lichter muss gleich bleiben, sonst baut three.js beim Raumwechsel alle Materialien neu (Ruckler).
    this.sun.visible = true;
    // Schattenbereich wandert in Meterschritten mit der Kamera
    camera.getWorldPosition(this.tmp);
    this.tmp.set(Math.round(this.tmp.x), 0, Math.round(this.tmp.z));
    this.sun.target.position.copy(this.tmp);
    this.sun.position.copy(this.tmp).add(this.sunOffset);
    this.sun.target.updateMatrixWorld();

    this.fog.density = p.fogDensity * this.fogScale;
    for (const lamp of this.lamps) lamp.update(dt, time, p);
    this.pinLightCount(this.tmp2.setFromMatrixPosition(camera.matrixWorld));
    this.updateLampShadow(dt, this.tmp2);
    for (const f of this.flashlights) f.update(time);
  }

  private readonly tmp2 = new Vector3();
  private readonly pool: LampImpl[] = [];

  /**
   * Hält die Zahl der sichtbaren Lampenlichter konstant (Deckenlampen und Punktlichter getrennt).
   * three.js übersetzt alle Shader neu, sobald sich diese Zahl ändert; das war der Ruckler an jeder Tür.
   * Leuchtende Lampen zuerst, dann die nächsten ausgeschalteten als Platzhalter (Helligkeit 0).
   */
  private pinLightCount(cam: Vector3): void {
    const pool = this.pool;
    pool.length = 0;
    for (const l of this.lamps) pool.push(l);
    const dist = (l: LampImpl): number => l.light.position.distanceToSquared(cam);
    pool.sort((a, b) => (Number(b.light.visible) - Number(a.light.visible)) || dist(a) - dist(b));
    let spots = 0, points = 0;
    for (const l of pool) {
      const isSpot = !!(l.light as SpotLight).isSpotLight;
      const n = isSpot ? ++spots : ++points;
      l.light.visible = n <= (isSpot ? this.limit.spot : this.limit.point);
    }
  }

  private shadowLamp: LampImpl | null = null;
  private shadowTick = 0;

  /**
   * Schlagschatten vom Hauslicht: immer genau eine Deckenlampe wirft Schatten, und zwar die nächste leuchtende.
   * Die Zahl der Schattenlichter bleibt so gleich (kein Neuübersetzen der Shader). Beim Wechsel blendet der alte Schatten aus
   * und der neue ein. Gerechnet wird nur jedes vierte Bild und gar nicht, wenn das Hauslicht aus ist.
   */
  private updateLampShadow(dt: number, cam: Vector3): void {
    if (!this.shadows) return;
    const lit = (l: LampImpl | null): boolean => !!l && l.light.visible && l.light.intensity > 0.5;
    let best: LampImpl | null = null, bd = Infinity;
    for (const l of this.lamps) {
      if (!(l.light as SpotLight).isSpotLight || !l.light.visible) continue;
      const p = l.light.position;
      const dy = p.y - cam.y;
      const d = p.distanceTo(cam) + (lit(l) ? 0 : 100) + (dy < 0 || dy > 4 ? 50 : 0);
      if (d < bd) { bd = d; best = l; }
    }
    const cur = this.shadowLamp && this.lamps.has(this.shadowLamp) ? this.shadowLamp : null;
    if (cur && best && best !== cur && cur.light.visible) {
      const curD = cur.light.position.distanceTo(cam) + (lit(cur) ? 0 : 100);
      if (curD < bd + 0.7) best = cur;
    }
    const strength = 0.78;
    if (cur && best !== cur && cur.light.visible && lit(cur) && cur.light.shadow.intensity > 0) {
      cur.light.shadow.intensity = Math.max(0, cur.light.shadow.intensity - dt * 4);
      best = cur;
    }
    if (!best) return;
    if (best !== cur || !best.light.castShadow) {
      for (const l of this.lamps) if (l !== best && (l.light as SpotLight).isSpotLight) l.light.castShadow = false;
      const sh = best.light.shadow as SpotLight['shadow'];
      if (sh.mapSize.x !== 1024) sh.mapSize.set(1024, 1024);
      sh.bias = -0.0015; sh.normalBias = 0.03; sh.radius = 3.5; sh.autoUpdate = false; sh.needsUpdate = true;
      sh.camera.near = 0.15;
      sh.intensity = 0;
      best.light.castShadow = true;
      this.shadowLamp = best;
      return;
    }
    if (bd < 1e8 && best.light.shadow.intensity < strength) best.light.shadow.intensity = Math.min(strength, best.light.shadow.intensity + dt * 4);
    if (lit(best) && ++this.shadowTick % 4 === 0) best.light.shadow.needsUpdate = true;
  }

  dispose(): void {
    for (const lamp of [...this.lamps]) this.removeLamp(lamp);
    for (const f of [...this.flashlights]) f.remove();
    this.scene.remove(this.hemi, this.sun, this.sun.target);
    this.sun.shadow.map?.dispose();
    if (this.scene.fog === this.fog) this.scene.fog = null;
    if (this.scene.background === this.background) this.scene.background = null;
  }
}
