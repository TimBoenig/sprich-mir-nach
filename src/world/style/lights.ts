import {
  CanvasTexture,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  PointLight,
  Quaternion,
  SpotLight,
  Vector3,
  type Camera,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from 'three';
import type { DecayParams } from './decay';
import type { ColorName, Palette } from './palette';
import { QUALITY, type Quality } from './quality';

export type { Quality } from './quality';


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
  /** Halber Öffnungswinkel im Bogenmaß, nur `ceiling`. Standard 1,25 (breite Deckenleuchte). */
  angle?: number;
}

export interface Lamp {
  readonly light: PointLight | SpotLight;
  /** An oder aus, weich über `fade` Sekunden. */
  setOn(on: boolean, fade?: number): void;
  setIntensity(value: number): void;
  /** Zucken einer eigentlich toten Lampe, 0 bis 1: übergeht Schalter und Verfall. Für Lichtmomente (src/grusellicht). */
  setZucken(level: number): void;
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
/** Helligkeit einer zuckenden Deckenlampe, gemessen an einer normalen Raumleuchte. */
const ZUCK_STAERKE = 0.36;
const POINT_CANDELA = 14;
export const TORCH_CANDELA = 26;
/** So weit darf der Lichtkegel dem Blick höchstens nachhängen (Bogenmaß). */
const SWAY_MAX = 0.11;
/** Kegel der Taschenlampe (halber Winkel) und Reichweite: gewöhnlich und in finsteren Räumen. */
const TORCH_ANGLE = 0.66, TORCH_ANGLE_FINSTER = 0.48;
const TORCH_RANGE = 24, TORCH_RANGE_FINSTER = 14;
/** Anteil des Taschenlichts, den der getroffene Fleck in den Raum zurückwirft. */
const BOUNCE = 0.85;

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
      const spot = new SpotLight(0xffffff, 0, opts.range, opts.angle, opts.angle < 1 ? 0.35 : 0.7, 1.4);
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

  setZucken(level: number): void {
    this.zucken = level;
  }
  private zucken = 0;

  remove(): void {
    this.owner.removeLamp(this);
  }

  update(dt: number, time: number, p: DecayParams, power = 1): void {
    if (this.on !== this.target) {
      const step = this.fadeSpeed * dt;
      this.on = this.on < this.target ? Math.min(this.target, this.on + step) : Math.max(this.target, this.on - step);
    }
    const amount = this.opts.immune ? 0 : p.lampFlicker * this.opts.flicker;
    let f = 1;
    if (amount > 0) {
      // Leuchtstoffröhre: Brummen, Aussetzer, kurzes Aufzucken
      const t = time + this.seed;
      const hum = 1 - amount * (this.owner.ruhig ? 0 : 0.15) * (0.5 + 0.5 * Math.sin(t * 43));
      const r = fract(Math.sin(Math.floor(t * 11) * 12.9898 + this.seed * 78.233) * 43758.5453);
      const slow = fract(Math.sin(Math.floor(t * 0.7) * 3.17 + this.seed) * 9871.3);
      // Mit „Flackern und Blitze reduzieren“ bleibt nur das Brummen, und das kaum sichtbar
      const drop = !this.owner.ruhig && r < amount * (0.05 + 0.4 * slow) ? 0.12 : 1;
      f = hum * drop;
    }
    const decayMul = this.opts.immune ? 1 : p.lamp * power;
    this.level = this.on * f * decayMul;
    this.light.intensity = this.base * this.candela * this.level;
    if (this.zucken > 0) {
      this.level = Math.max(this.level, this.zucken);
      this.light.intensity = Math.max(this.light.intensity, ZUCK_STAERKE * this.candela * this.zucken);
    }
    this.light.visible = this.light.intensity > 0.001;
    if (this.opts.immune) this.palette.at(this.opts.color, 0, this.light.color);
    else {
      // sterbendes Leuchtstofflicht wird grünlich kalt
      this.palette.at(this.opts.color, 0, this.light.color).lerp(COLD, this.palette.decay * 0.7);
    }
  }
}

/**
 * Lichtbild einer echten Taschenlampe: heller Kern, Ringe vom Reflektor, weicher Rand mit schwachem Streulicht, ein Kratzer im Glas.
 */
function torchCookie(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const s = 512, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  if (!g) return null;
  const img = g.createImageData(s, s), d = img.data;
  const bump = (r: number, at: number, w: number): number => Math.exp(-(((r - at) / w) ** 2));
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (x / s - 0.5) * 2, dy = (y / s - 0.5) * 2, r = Math.hypot(dx * 1.02, dy), a = Math.atan2(dy, dx);
    let v = 0.5 * Math.exp(-((r / 0.3) ** 2)) + 0.44 / (1 + Math.exp((r - 0.58) * 13)) + 0.16 * (1 - Math.min(1, r)) + 0.07 * bump(r, 0.56, 0.05) + 0.06 * bump(r, 0.34, 0.03) - 0.07 * bump(r, 0.44, 0.035);
    v *= 1 + 0.035 * Math.sin(a * 3 + 1) + 0.025 * Math.sin(a * 7 + r * 9);
    v *= 1 - 0.22 * bump(dx * 0.8 + dy * 0.6, 0.21, 0.012) * bump(dx * 0.6 - dy * 0.8, 0.1, 0.22);
    v *= r > 0.98 ? 0 : Math.min(1, (0.98 - r) * 8);
    const i = (y * s + x) * 4, o = Math.max(0, Math.min(255, v * 235));
    d[i] = o; d[i + 1] = o; d[i + 2] = o * (r > 0.5 ? 0.92 : 1); d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.name = 'style:torch';
  return t;
}
const COLD = new Color(0.62, 0.82, 0.72);
const SUN = new Color(0xfff1d0), GREY = new Color(0xc4d0d2), MOONLIGHT = new Color(0x7fa0b4), BLITZ = new Color(0xc8dcff);
/** Stärke von Mondlicht und Blitz, wenn weather.moon oder weather.flash 1 ist. */
const MOON = 0.5, FLASH = 3.2;
/** Der Mond steht im Südosten über den Häusern gegenüber, wie am Himmel gemalt (surroundings.ts), nur höher: So reicht er durch die Fenster. */
const MOON_FROM = new Vector3(8, 11, 12);

class FlashlightImpl implements Flashlight {
  readonly light: SpotLight;
  on = true;
  private battery = 1;
  private readonly seed = Math.random() * 100;

  constructor(
    private readonly owner: StyleLights,
    private readonly parent: Object3D,
    shadowSize: number,
  ) {
    this.light = new SpotLight(0xe8f0e4, TORCH_CANDELA, TORCH_RANGE, TORCH_ANGLE, 0.25, 1.0);
    this.light.map = torchCookie();
    this.light.name = 'style:flashlight';
    // leicht versetzt wie eine Lampe neben dem Objektiv: gibt sichtbare Schatten
    this.light.position.set(0.25, -0.2, 0);
    this.light.target.position.set(0.05, -0.12, -6);
    this.light.castShadow = shadowSize > 0;
    this.light.shadow.mapSize.set(shadowSize || 1024, shadowSize || 1024);
    this.light.shadow.bias = -0.002;
    this.light.shadow.radius = 2;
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
    this.light.map?.dispose();
    this.light.dispose();
    this.owner.flashlights.delete(this);
  }

  private readonly lag = new Quaternion();
  private readonly now = new Quaternion();
  private started = false;

  /** Die Lampe liegt in der Hand: Sie folgt dem Blick einen Moment später und steht nie ganz still. */
  private sway(dt: number, time: number): void {
    this.parent.getWorldQuaternion(this.now);
    if (!this.started) { this.lag.copy(this.now); this.started = true; }
    this.lag.slerp(this.now, 1 - Math.exp(-dt * 13));
    const off = this.lag.angleTo(this.now);
    if (off > SWAY_MAX) this.lag.slerp(this.now, 1 - SWAY_MAX / off);
    this.light.target.position.set(
      0.05 + 0.045 * Math.sin(time * 0.9) + 0.02 * Math.sin(time * 2.3 + 1),
      -0.12 + 0.05 * Math.sin(time * 1.25 + 2),
      -6,
    ).applyQuaternion(this.lag).applyQuaternion(this.now.invert());
  }

  update(dt: number, time: number, finster = 0): void {
    this.sway(dt, time);
    this.light.angle = TORCH_ANGLE + (TORCH_ANGLE_FINSTER - TORCH_ANGLE) * finster;
    this.light.distance = TORCH_RANGE + (TORCH_RANGE_FINSTER - TORCH_RANGE) * finster;
    let f = 1;
    const weak = 1 - this.battery;
    if (weak > 0.3 && !this.owner.ruhig) {
      const r = fract(Math.sin(Math.floor((time + this.seed) * 14) * 12.9898) * 43758.5453);
      if (r < (weak - 0.3) * 0.5) f = 0.2;
    }
    this.light.intensity = this.on ? TORCH_CANDELA * (0.25 + 0.75 * this.battery) * f * this.owner.fackel : 0;
    // Bleibt auch ausgeschaltet angemeldet: Ändert sich die Zahl der Lichter, übersetzt three.js alle Shader neu,
    // und das Spiel steht beim ersten Einschalten sekundenlang. Nur der Schatten wird dann nicht gerechnet.
    this.light.shadow.autoUpdate = this.on;
  }
}

function resizeShadow(light: SpotLight, size: number): void {
  const sh = light.shadow;
  if (!size || sh.mapSize.x === size) return;
  sh.mapSize.set(size, size);
  sh.map?.dispose();
  sh.map = null;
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
  private spec = QUALITY.medium;
  /** 1 normal. Die Welt kann die Sonne drinnen dimmen oder ganz ausschalten. Standard 0: das Studio hat Kunstlicht. */
  sunScale = 0;
  /** 1 normal. Zusätzlicher Faktor auf die Nebeldichte, zum Beispiel für einzelne Räume. */
  fogScale = 1;
  /** 1 normal. Grundhelligkeit ohne Lampen, zum Beispiel 0 für fensterlose Räume. */
  ambientScale = 1;
  /**
   * 0 normal, 1 finster: Man sieht fast nur, was die Taschenlampe trifft. Enger Kegel, kaum Streulicht, hinten verschluckt es das Licht.
   * Welche Räume das sind, steht in world/game/finster.ts.
   */
  finster = 0;
  /** 1: Die Augen haben sich ohne Lampe ans Dunkel gewöhnt, die Umrisse sind wieder da. */
  adapted = 0;
  /** Lichtregie (src/grusellicht): Anteil des Taschenlichts und des Hauslichts, 1 normal. */
  fackel = 1;
  hauslicht = 1;
  /** Wie wenig das Taschenlicht von Figuren zeigt, 0 alles, 1 fast nur den Umriss (figurShader.ts). */
  scheu = 0;
  /** Kein schnelles Flackern (Einstellung „Flackern und Blitze reduzieren“). */
  ruhig = false;

  /**
   * Wetter (world/game/weather.ts): Wolken nehmen der Sonne Kraft, nachts scheint der Mond, Blitze kommen aus `angle`.
   * Alles läuft über das eine Sonnenlicht, damit die Zahl der Lichter gleich bleibt. `wet`: Nässe des Bodens draußen.
   * `dip`: Das Hauslicht sackt beim nahen Einschlag kurz ab.
   */
  readonly weather = { cloud: 0, moon: 0, flash: 0, angle: 0, wet: 0, dip: 0 };
  private flashing = false;
  private sunTick = 0;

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
    this.spec = QUALITY[quality];
    this.shadows = this.spec.shadow > 0;
    this.sun.castShadow = this.shadows;
    const size = this.spec.shadow || 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    for (const lamp of this.lamps) lamp.light.castShadow = this.shadows && lamp.opts.castShadow;
    this.shadowLamp = null;
    for (const f of this.flashlights) { f.light.castShadow = this.shadows; resizeShadow(f.light, size); }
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
        angle: options.angle ?? 1.25,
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
    const f = new FlashlightImpl(this, camera, this.spec.shadow);
    this.flashlights.add(f);
    return f;
  }

  update(dt: number, time: number, p: DecayParams, camera: Camera): void {
    // Draußen kommt das Licht von Mond und Blitz auch vom ganzen Himmel, drinnen nur als Schimmer durch die Fenster
    const w = this.weather;
    const rest = 1 - 0.86 * this.finster * (1 - this.adapted);
    this.hemi.intensity = p.hemi * this.ambientScale * rest * (this.outdoors ? 1 - 0.3 * w.cloud : 1) + (w.moon * 0.12 + w.flash * 1.1) * (this.outdoors ? 1 : this.shadows ? 0.2 : 0.45);
    this.hemi.color.copy(this.sky).lerp(COLD, this.palette.decay * 0.6);

    const day = p.sun * this.sunScale * (1 - 0.72 * w.cloud);
    // Ohne Schatten (Stufe Niedrig) scheint das Licht durch Wände: drinnen nur ein Hauch
    const leak = this.shadows || this.outdoors ? 1 : 0.2;
    const flash = w.flash * FLASH * leak, moon = w.moon * MOON * leak;
    this.sun.intensity = day + moon + flash;
    if (flash > day + moon) this.sun.color.copy(BLITZ);
    else if (day > 0) this.sun.color.copy(SUN).lerp(GREY, w.cloud * 0.8);
    else this.sun.color.copy(MOONLIGHT);
    // Anzahl sichtbarer Lichter muss gleich bleiben, sonst baut three.js beim Raumwechsel alle Materialien neu (Ruckler).
    this.sun.visible = true;
    // Schattenbereich wandert in Meterschritten mit der Kamera
    camera.getWorldPosition(this.tmp);
    this.tmp.set(Math.round(this.tmp.x), 0, Math.round(this.tmp.z));
    const moved = !this.tmp.equals(this.sun.target.position), was = this.flashing;
    this.flashing = flash > 0.02 && flash > day + moon;
    this.sun.target.position.copy(this.tmp);
    if (this.flashing) this.sun.position.set(Math.cos(w.angle) * 15, 7.5, Math.sin(w.angle) * 15).add(this.tmp);
    else this.sun.position.copy(this.tmp).add(day > 0 ? this.sunOffset : MOON_FROM);
    // Ohne Licht von draußen muss kein Schatten gerechnet werden. Mond und Blitz stehen still: Es genügt jedes sechste Bild.
    this.sun.shadow.autoUpdate = day > 0;
    if (day <= 0 && this.sun.intensity > 0 && (moved || was !== this.flashing || ++this.sunTick % 6 === 0 || !this.sun.shadow.map)) this.sun.shadow.needsUpdate = true;
    // Sofort, nicht erst beim Zeichnen: Der Schatten wird bei Mond und Blitz nicht jedes Bild neu gerechnet
    this.sun.updateMatrixWorld();
    this.sun.target.updateMatrixWorld();

    this.fog.density = p.fogDensity * this.fogScale;
    for (const lamp of this.lamps) lamp.update(dt, time, p, (1 - w.dip) * this.hauslicht);
    this.pinLightCount(this.tmp2.setFromMatrixPosition(camera.matrixWorld));
    this.updateLampShadow(dt, this.tmp2);
    for (const f of this.flashlights) f.update(dt, time, this.finster);
    this.updateIndirect(dt);
  }

  /** Farbe des Lichts, das von oben kommt, und des Lichts, das der Boden zurückwirft. Folgt dem Raum. */
  private readonly sky = new Color(0xfff4e0);
  private readonly skyGoal = new Color(0xfff4e0);
  private readonly groundGoal = new Color(0xc9a882);
  private readonly tint = new Color();
  outdoors = false;
  readonly bouncePos = new Vector3();
  readonly bounceColor = new Color(0, 0, 0);
  private readonly bounceGoal = new Vector3();
  private readonly bounceTint = new Color(0, 0, 0);
  private bounceLive = false;

  /** Boden und Himmel des Raums färben das Streulicht: orangefarbener Teppich macht Wände und Decke warm. */
  setRoomTint(floor: ColorName, outdoors: boolean): void {
    this.outdoors = outdoors;
    this.skyGoal.set(outdoors ? 0xb4d2f0 : 0xf2efe8);
    this.palette.at(floor, 0, this.groundGoal);
    // Auf gleiche Helligkeit bringen: Der Boden gibt nur den Farbton vor, sonst wären Räume mit dunklem Boden zu finster
    const l = this.groundGoal.r * 0.3 + this.groundGoal.g * 0.59 + this.groundGoal.b * 0.11;
    this.groundGoal.multiplyScalar(0.42 / Math.max(0.05, l)).lerp(this.tint.set(0xb8aa98), 0.7);
  }

  /** Wohin die Taschenlampe leuchtet. `null`, wenn sie nichts trifft. */
  setTorchHit(at: { x: number; y: number; z: number } | null, surface: ColorName = 'cream'): void {
    if (!at) { this.bounceTint.setScalar(0); return; }
    this.bounceGoal.set(at.x, at.y, at.z);
    this.palette.at(surface, this.palette.decay, this.bounceTint).lerp(this.tint.setScalar(0.5), 0.35);
  }

  private updateIndirect(dt: number): void {
    const k = dt > 0 ? 1 - Math.exp(-dt * 2.5) : 1;
    this.sky.lerp(this.skyGoal, k);
    this.hemi.groundColor.lerp(this.groundGoal, k);
    let torch = 0;
    for (const f of this.flashlights) torch = Math.max(torch, f.light.intensity / TORCH_CANDELA);
    const fast = this.bounceLive ? 1 - Math.exp(-dt * 14) : 1;
    this.bouncePos.lerp(this.bounceGoal, fast);
    this.bounceLive = torch > 0;
    // Die Farbe folgt dem Treffer weich, die Helligkeit der Lampe sofort (Flackern)
    this.tintNow.lerp(this.bounceTint, fast);
    this.bounceColor.copy(this.tintNow).multiplyScalar(torch * BOUNCE * (1 - 0.8 * this.finster));
  }
  private readonly tintNow = new Color(0, 0, 0);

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
      l.light.visible = n <= (isSpot ? this.spec.spot : this.spec.point);
    }
  }

  /** Die Lampen, deren Schein im Dunst am stärksten zu sehen ist (für post.ts). */
  glowing(cam: Vector3): Lamp[] {
    const score = (l: LampImpl): number => l.light.intensity / (1 + l.light.position.distanceToSquared(cam));
    return [...this.lamps].filter((l) => l.light.visible && l.light.intensity > 0.2).sort((a, b) => score(b) - score(a)).slice(0, 4);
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
      resizeShadow(best.light as SpotLight, this.spec.shadow);
      sh.bias = -0.0015; sh.normalBias = 0.03; sh.radius = 3.5; sh.autoUpdate = false; sh.needsUpdate = true;
      sh.camera.near = 0.15;
      sh.intensity = 0;
      best.light.castShadow = true;
      this.shadowLamp = best;
      return;
    }
    if (bd < 1e8 && best.light.shadow.intensity < strength) best.light.shadow.intensity = Math.min(strength, best.light.shadow.intensity + dt * 4);
    if (lit(best) && ++this.shadowTick % this.spec.shadowEvery === 0) best.light.shadow.needsUpdate = true;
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
