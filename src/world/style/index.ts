import {
  Bone, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, NoToneMapping, PlaneGeometry, Skeleton, SkinnedMesh, Sprite, SpriteMaterial, Texture, Uint16BufferAttribute, Vector2, Vector3,
  type Material, type PerspectiveCamera, type Scene, type MeshStandardMaterial, type Object3D, type ShaderMaterial, type SpotLight, type WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { decayParams, decayStage, type DecayParams } from './decay';
import { Dust } from './dust';
import { ladeFiguren, setFigurDetail } from './figur';
import { StyleLights, TORCH_CANDELA, type Quality } from './lights';
import { StyleMaterials } from './materials';
import { COLOR_NAMES, Palette, type ColorName } from './palette';
import { moodFor } from './mood';
import { StylePost, type HazeInput, type PostFx } from './post';
import { QUALITY } from './quality';
import { setTextureDetail } from './textures';
import { Vorab } from './vorab';

export { DECAY_STAGES, decayParams, decayStage } from './decay';
export type { DecayParams, DecayStageId } from './decay';
export { createRohling } from './figures';
export type { RohlingOptions } from './figures';
export { StyleLights } from './lights';
export type { Flashlight, Lamp, LampOptions, Quality } from './lights';
export { createTapeOsd } from './osd';
export type { TapeOsd } from './osd';
export { MATERIAL_PRESETS, StyleMaterials } from './materials';
export type { MaterialSpec, PatternName, PresetName } from './materials';
export { COLOR_NAMES, PALETTE_KEYS, Palette } from './palette';
export type { ColorName } from './palette';

export interface StyleOptions {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  /** Grafikstufe, Bedeutung in quality.ts. Standard `medium`. */
  quality?: Quality;
  /** Startwert des Verfalls, Standard 0. */
  decay?: number;
  /** Wie schnell der Verfall seinem Zielwert folgt, in Einheiten pro Sekunde. Standard 0.05. */
  decaySpeed?: number;
  /** Der Stil zieht das Sichtfeld bei hohem Verfall leicht zu. Standard an. */
  controlFov?: boolean;
  /** Blitze und Bildrisse abschwächen und zeitlich begrenzen (Lichtempfindlichkeit). */
  reduceFlashing?: boolean;
}

export interface StyleFx {
  /** Bandriss: Stärke 0 bis 1, Dauer in Sekunden. Für Schocks. */
  glitch(strength?: number, duration?: number): void;
  /** Kurzer Farbblitz über das ganze Bild. */
  flash(color?: ColorName, duration?: number, strength?: number): void;
  /** Augenlid: 0 offen, 1 zu. Für Augen-zu-Phasen, direkt aus dem Kamerawert. */
  setEyelid(amount: number): void;
  /** Bild atmet: 0 ruhig, 1 stark. Zum Beispiel aus dem Mikro-Pegel. */
  setBreath(amount: number): void;
  /** Dauerhafte Bandstörung zusätzlich zum Verfall: 0 aus, 1 stark. */
  setTape(amount: number): void;
  /** Bild abdunkeln: 0 normal, 1 schwarz. Für Licht-aus und Blenden. */
  setDarkness(amount: number): void;
}

interface Envelope {
  strength: number;
  duration: number;
  age: number;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Der gesamte Look des Spiels hinter einer Schnittstelle. */
export class Style {
  readonly palette = new Palette();
  readonly materials: StyleMaterials;
  readonly lights: StyleLights;
  readonly fx: StyleFx;
  /** Aktuelle Stellgrößen, nur lesen. */
  readonly params: DecayParams;
  /** Laufzeit in Sekunden, treibt alle Animationen des Looks. */
  time = 0;

  private readonly renderer: WebGLRenderer;
  private readonly scene: Scene;
  private readonly camera: PerspectiveCamera;
  private readonly post: StylePost;
  private readonly dust: Dust;
  private readonly opts: Required<Pick<StyleOptions, 'decaySpeed' | 'controlFov' | 'reduceFlashing'>>;
  private readonly bufferSize = new Vector2();
  private readonly camPos = new Vector3();
  private readonly haze: HazeInput = { torch: null, sun: null, lamps: [], density: 0, sunDensity: 0 };
  private readonly glitches: Envelope[] = [];
  private readonly state: PostFx = {
    tape: 0,
    glitch: 0,
    breath: 0,
    eyelid: 0,
    flash: 0,
    flashColor: new Color(),
    darkness: 0,
    mood: [1, 1, 1],
    brightness: 1,
  };
  private flashEnv: Envelope | null = null;
  private room: string | null = null;
  private lastFlashAt = -10;
  private current: number;
  private target: number;
  private speed: number;
  private appliedDecay = -1;
  private baseFov: number;

  constructor(options: StyleOptions) {
    this.renderer = options.renderer;
    // Die Farbstimmung macht der Stil selbst, eine zweite Tonwertkurve würde die Pastelltöne verfälschen.
    this.renderer.toneMapping = NoToneMapping;
    this.scene = options.scene;
    this.vorab = new Vorab(this.renderer);
    this.camera = options.camera;
    this.opts = {
      decaySpeed: options.decaySpeed ?? 0.05,
      controlFov: options.controlFov ?? true,
      reduceFlashing: options.reduceFlashing ?? false,
    };
    const quality = options.quality ?? 'medium';
    this.quality = this.wanted = quality;
    this.current = this.target = clamp01(options.decay ?? 0);
    this.speed = this.opts.decaySpeed;
    this.baseFov = this.camera.fov;
    this.params = decayParams(this.current);
    this.setDetail(quality);
    this.materials = new StyleMaterials(this.palette);
    this.lights = new StyleLights(this.scene, this.palette, this.renderer, quality);
    this.lights.ruhig = this.opts.reduceFlashing;
    this.post = new StylePost(this.renderer, quality);
    this.dust = new Dust(this.scene);
    this.dust.setCount(QUALITY[quality].dust);
    this.fx = this.createFx();
    this.update(0);
  }

  /** Aktueller Verfall 0 bis 1 (folgt dem Zielwert weich). */
  get decay(): number {
    return this.current;
  }

  get decayTarget(): number {
    return this.target;
  }

  /** Benannte Stufe, die dem aktuellen Wert am nächsten liegt. */
  get stage() {
    return decayStage(this.current);
  }

  /**
   * Zielwert setzen. Ohne Optionen wandert der Look langsam dorthin.
   * `instant` springt sofort (Schock), `speed` gibt das Tempo in Einheiten pro Sekunde vor.
   */
  setDecay(value: number, options: { instant?: boolean; speed?: number } = {}): void {
    this.target = clamp01(value);
    this.speed = options.speed ?? this.opts.decaySpeed;
    if (options.instant) this.current = this.target;
  }

  /** Sichtfeld, von dem der Stil ausgeht. Aufrufen, wenn das Spiel das Sichtfeld selbst ändert. */
  setBaseFov(fov: number): void {
    this.baseFov = fov;
    this.appliedDecay = -1;
  }

  /** Bildhelligkeit aus den Einstellungen, 1 normal. */
  setBrightness(value: number): void {
    this.state.brightness = Math.min(1.5, Math.max(0.5, value || 1));
  }

  setReduceFlashing(on: boolean): void {
    this.opts.reduceFlashing = this.lights.ruhig = on;
  }

  /** Der Spieler ist in einem anderen Raum: Farbstimmung nachziehen. */
  setRoom(room: string | null): void { this.room = room; }

  /** Szene kleiner rechnen (Automatik), 1 ist voll. */
  setScale(scale: number): void { this.post.setScale(scale); }

  /**
   * Grafikstufe im laufenden Spiel wechseln. Andere Schatten und Lampen bedeuten andere Shader: Die werden erst nebenher übersetzt,
   * so lange gilt die alte Stufe. Sonst stünde das Bild sekundenlang, und zwar gerade auf den langsamen Rechnern.
   */
  setQuality(quality: Quality): void {
    this.wanted = quality;
    if (quality === this.quality) return;
    if (!this.prepared) { this.vorab.forget(); this.apply(quality); return; }
    if (this.switching) return; // sieht am Ende selbst nach, was inzwischen gewünscht ist
    this.switching = true;
    void (async () => {
      while (this.wanted !== this.quality) {
        const next = this.wanted, before = this.quality;
        const later = this.laterMaterials();
        this.lights.setQuality(next);
        this.lights.update(0, this.time, this.params, this.camera);
        this.vorab.forget();
        const all: Object3D[] = [];
        for (const root of [this.scene, later]) root.traverse((o) => all.push(o));
        this.order(all);
        this.lights.setQuality(before);
        this.lights.update(0, this.time, this.params, this.camera);
        const until = performance.now() + 60000;
        await this.vorab.done(() => performance.now() > until);
        const shadows = QUALITY[before].shadow === 0 && QUALITY[this.wanted].shadow > 0;
        this.apply(this.wanted);
        if (shadows) this.warmShadows(later);
        this.keepPrograms();
      }
    })().catch((e) => { console.warn('[style] Grafikstufe', e); this.apply(this.wanted); }).finally(() => { this.switching = false; });
  }
  private quality: Quality;
  private wanted: Quality;
  private prepared = false;
  private switching = false;

  private apply(quality: Quality): void {
    this.quality = this.wanted = quality;
    this.lights.setQuality(quality);
    this.post.setQuality(quality);
    this.dust.setCount(QUALITY[quality].dust);
    this.setDetail(quality);
  }

  private setDetail(quality: Quality): void {
    const q = QUALITY[quality];
    setFigurDetail(quality === 'low');
    setTextureDetail(q.texture, Math.min(q.anisotropy, this.renderer.capabilities.getMaxAnisotropy()), (t) => this.renderer.initTexture(t));
  }

  /** Einmal pro Bild, vor `render()`. */
  update(dt: number): void {
    this.time += dt;
    if (this.current !== this.target) {
      const step = this.speed * dt;
      this.current =
        this.current < this.target ? Math.min(this.target, this.current + step) : Math.max(this.target, this.current - step);
    }
    const changed = this.current !== this.appliedDecay;
    if (changed) {
      this.appliedDecay = this.current;
      this.palette.setDecay(this.current);
      decayParams(this.current, this.params);
      if (this.opts.controlFov) {
        this.camera.fov = this.baseFov * this.params.fovScale;
        this.camera.updateProjectionMatrix();
      }
    }

    // Bandrisse: ausgelöste und zufällige kleine bei hohem Verfall
    const p = this.params;
    if (p.tears > 0.02 && !this.opts.reduceFlashing && Math.random() < p.tears * 0.35 * dt) {
      this.glitches.push({ strength: 0.25 + Math.random() * 0.4 * p.tears, duration: 0.06 + Math.random() * 0.2, age: 0 });
    }
    let glitch = 0;
    for (let i = this.glitches.length - 1; i >= 0; i--) {
      const g = this.glitches[i];
      g.age += dt;
      if (g.age >= g.duration) this.glitches.splice(i, 1);
      else glitch = Math.max(glitch, g.strength * Math.sqrt(1 - g.age / g.duration));
    }
    this.state.glitch = glitch;
    if (this.flashEnv) {
      this.flashEnv.age += dt;
      const k = 1 - this.flashEnv.age / this.flashEnv.duration;
      this.state.flash = k > 0 ? this.flashEnv.strength * k * k : 0;
      if (k <= 0) this.flashEnv = null;
    }

    const mood = moodFor(this.room, this.current), ease = 1 - Math.exp(-dt * 1.6);
    for (const i of [0, 1, 2] as const) this.state.mood[i] += (mood[i] - this.state.mood[i]) * ease;

    this.materials.update(this.time, p, changed, this.state.tape + glitch);
    this.lights.update(dt, this.time, p, this.camera);
    this.materials.uniforms.uSbBouncePos.value.copy(this.lights.bouncePos);
    this.materials.uniforms.uSbBounceColor.value.copy(this.lights.bounceColor);
    this.materials.uniforms.uSbScheu.value = this.lights.scheu;
    this.materials.uniforms.uSbRain.value = this.lights.weather.wet;
    let torch = 0;
    for (const f of this.lights.flashlights) torch = Math.max(torch, f.light.intensity / TORCH_CANDELA);
    this.dust.update(this.time, this.camera, torch, p.lamp * (1 - this.current));
    this.post.apply(this.time, dt, p, this.state);
  }

  /**
   * Shader fürs erste Bild übersetzen (style/vorab.ts): nur, was `visible` liefert, dazu die Bildschritte. Wartet, bis sie fertig sind.
   */
  async prepareFirst(visible: () => Object3D[]): Promise<void> {
    this.update(0); // legt fest, welche Lampen leuchten; davon hängen die Shader ab
    this.post.prepare();
    this.order(visible());
    // Schatten werfen auch Dinge außerhalb des Bilds, und es sind nur wenige kleine Shader
    if (this.lights.sun.castShadow) { const all: Object3D[] = []; this.scene.traverse((o) => all.push(o)); this.vorab.orderShadows(all, this.scene, this.camera, this.post.sceneTarget); }
    await this.vorab.done();
    this.keepPrograms();
  }

  /**
   * Der Rest des Hauses, in kleinen Stücken hinter dem Titelbild. Ohne das käme es als Standbild beim ersten Blick und noch einmal
   * beim Betreten neuer Räume. `spaeter`: Dinge, die noch nicht im Haus stehen. `fremd`: Shader anderer Szenen, sobald die Figuren da sind.
   */
  async prepareRest(spaeter: readonly Object3D[] = [], fremd?: () => void): Promise<void> {
    const later = this.laterMaterials(), all = (): Object3D[] => { const l: Object3D[] = []; this.scene.traverse((o) => l.push(o)); for (const root of [later, ...spaeter]) root.traverse((o) => l.push(o)); return l; };
    this.holdShaders(later);
    const rounds = async (): Promise<void> => {
      const level = this.quality, list = this.vorab.fresh(all());
      for (let i = 0; i < list.length;) {
        if (level !== this.quality) return rounds(); // Stufe inzwischen gewechselt: andere Lampen, andere Shader
        const end = performance.now() + 6;
        do { this.orderFresh(list.slice(i, i + 12)); i += 12; } while (i < list.length && performance.now() < end);
        await new Promise((ok) => setTimeout(ok, 0));
      }
    };
    await rounds();
    // Ohne geladene Formen fehlt den Figuren die Mimik im Shader: Er würde beim ersten Blick auf eine Figur neu übersetzt.
    await Promise.race([ladeFiguren(), new Promise((ok) => setTimeout(ok, 15000))]);
    this.holdShaders(later);
    await rounds();
    fremd?.();
    await this.vorab.done();
    this.warmShadows(later);
    this.prepared = true;
    this.keepPrograms();
  }
  /** Übersetzt der Browser nebenher, ohne das Bild anzuhalten? */
  get parallel(): boolean { return this.vorab.parallel; }
  private readonly vorab: Vorab;
  private order(objects: Iterable<Object3D>): void { this.orderFresh(this.vorab.fresh(objects)); }
  private orderFresh(list: Object3D[]): void {
    this.vorab.order(list, this.scene, this.camera, this.post.sceneTarget);
    if (this.lights.sun.castShadow) this.vorab.orderShadows(list, this.scene, this.camera, this.post.sceneTarget);
  }

  /**
   * Eigene Shader (Aquarium, Orgel, Blitzlampen …) hängen in three.js am Material: Wird der Raum neu gebaut und ist es kurz das
   * letzte seiner Art, gilt derselbe Quelltext danach als neu und wird noch einmal übersetzt. Ein Muster je Shader hält ihn fest.
   */
  private holdShaders(into: Group): void {
    const found: Mesh[] = [];
    this.scene.traverse((o) => {
      const m = (o as Mesh).material as ShaderMaterial | Material[] | undefined;
      if (!m || Array.isArray(m) || !m.isShaderMaterial) return;
      const kind = [(o as InstancedMesh).isInstancedMesh ? 1 : 0, (o as InstancedMesh).instanceColor ? 1 : 0, m.side, m.transparent, JSON.stringify(m.defines ?? null), m.vertexShader, m.fragmentShader].join('|');
      if (this.held.has(kind)) return;
      this.held.add(kind);
      found.push(o as Mesh);
    });
    for (const o of found) {
      const m = (o.material as ShaderMaterial).clone();
      m.visible = false; // wird übersetzt, aber nie gezeichnet
      let copy: Mesh = new Mesh(o.geometry, m);
      if ((o as InstancedMesh).isInstancedMesh) {
        const i = new InstancedMesh(o.geometry, m, 1);
        if ((o as InstancedMesh).instanceColor) i.setColorAt(0, new Color());
        copy = i;
      }
      copy.receiveShadow = o.receiveShadow;
      into.add(copy);
    }
  }
  private readonly held = new Set<string>();

  /**
   * Schatten haben eigene kleine Shader, die `compileAsync` nicht kennt: je Seite, mit und ohne Textur, Knochen, Mimik, vervielfältigt.
   * Von jeder Art, die es im Haus gibt, wirft ein winziges Muster hinter der Kamera einmal Schatten. Zweimal gezeichnet, weil sich
   * beim ersten Bild die Lampen noch sortieren.
   */
  private warmShadows(later: Group): void {
    if (!this.lights.sun.castShadow) return;
    const kinds = new Map<string, Mesh>();
    const note = (root: Object3D): void => root.traverse((o) => {
      const mesh = o as InstancedMesh & SkinnedMesh, m = mesh.material as MeshStandardMaterial | undefined;
      if (!mesh.isMesh || !m || Array.isArray(m) || !(mesh.castShadow || mesh.userData.imSchatten || mesh.isSkinnedMesh)) return;
      const key = [!!mesh.isInstancedMesh, !!mesh.instanceColor, !!mesh.isSkinnedMesh, !!mesh.geometry.morphAttributes.position, m.side, !!m.map, m.alphaTest].join();
      if (!kinds.has(key)) kinds.set(key, mesh);
    });
    note(this.scene);
    note(later);
    const casters = new Group();
    for (const o of kinds.values() as Iterable<InstancedMesh & SkinnedMesh>) {
      let copy: Mesh;
      if (o.isSkinnedMesh) { const k = new SkinnedMesh(o.geometry, o.material); k.bind(o.skeleton, new Matrix4()); copy = k; }
      else if (o.isInstancedMesh) { const k = new InstancedMesh(o.geometry, o.material, 1); if (o.instanceColor) k.setColorAt(0, new Color()); copy = k; }
      else copy = new Mesh(o.geometry, o.material);
      copy.castShadow = true;
      copy.scale.setScalar(0.001);
      casters.add(copy);
    }
    this.camera.updateWorldMatrix(true, false);
    casters.position.set(0, 0, 3).applyMatrix4(this.camera.matrixWorld);
    this.scene.add(casters);
    for (let i = 0; i < 2; i++) {
      this.scene.traverse((o) => { if ((o as SpotLight).isLight && o.castShadow) (o as SpotLight).shadow.needsUpdate = true; });
      this.render();
    }
    this.scene.remove(casters);
  }

  /** Räume werden bei Abschnittswechseln neu gebaut. Three.js wirft dabei Shader weg, die kurz niemand nutzt, und übersetzt sie gleich wieder. */
  private keepPrograms(): void {
    for (const p of (this.renderer.info.programs ?? []) as { usedTimes: number }[]) if (!this.kept.has(p)) { this.kept.add(p); p.usedTimes++; }
  }
  private kept = new WeakSet<object>();
  private frames = 0;

  /**
   * Muster der Materialien, die erst im Lauf des Spiels auftauchen: Bildschirm, Schein um sprechende Lautsprecher,
   * Flecken und Sonnenlicht einzelner Abschnitte. Auch die Form zählt: das Sonnenlicht hat keine Normalen. Bleiben bestehen, sonst wirft Three.js die Shader wieder weg.
   */
  private laterMaterials(): Group {
    if (this.later) return this.later;
    const group = new Group(), map = new Texture(), plane = new PlaneGeometry(0.01, 0.01);
    const bare = new BufferGeometry().setAttribute('position', plane.getAttribute('position')).setAttribute('uv', plane.getAttribute('uv'));
    const glow = { transparent: true, depthWrite: false, toneMapped: false };
    const add = (m: Material, shape: BufferGeometry = plane): Mesh => { const o = new Mesh(shape, m); group.add(o); return o; };
    add(this.materials.makeScreen(null));
    add(new MeshBasicMaterial(glow));
    add(new MeshBasicMaterial({ ...glow, side: DoubleSide, forceSinglePass: true }));
    add(new MeshBasicMaterial({ ...glow, side: DoubleSide, forceSinglePass: true, map }), bare);
    add(this.materials.make({ color: 'white', map, opacity: 0.98, grime: 0 })).receiveShadow = true;
    add(this.materials.make({ color: 'white', map, figur: true, opacity: 0.98, grime: 0 })).receiveShadow = true; // Webcam-Gesicht der Kopie (game/mirrorFace.ts)
    { // Figuren aus der Ferne: Knochen, aber keine Mimik
      const g = plane.clone(), n = g.getAttribute('position').count;
      g.setAttribute('skinIndex', new Uint16BufferAttribute(new Uint16Array(n * 4), 4)).setAttribute('skinWeight', new Float32BufferAttribute(new Float32Array(n * 4), 4));
      const far = new SkinnedMesh(g, this.materials.make({ color: 'white', map, roughness: 0.82, grime: 0.15 }));
      far.receiveShadow = true;
      far.bind(new Skeleton([new Bone()]));
      group.add(far);
    }
    for (const fog of [true, false]) { // Lämpchen und Birnen, einzeln und als Feld
      const m = new MeshBasicMaterial({ fog }), field = new InstancedMesh(plane, new MeshBasicMaterial({ fog }), 1);
      field.setColorAt(0, new Color());
      add(m); group.add(field);
    }
    { // Kugeln im Kaugummi-Automaten (src/eggs)
      const balls = new InstancedMesh(plane, new MeshLambertMaterial(), 1);
      balls.setColorAt(0, new Color());
      group.add(balls);
    }
    group.add(new Sprite(new SpriteMaterial({ ...glow, map })));
    return (this.later = group);
  }
  private later: Group | null = null;

  /** Ersetzt `renderer.render(scene, camera)`. Optional in ein eigenes Ziel. `stage`: fremde Szene mit eigenem Licht, gleiches Bandbild. */
  render(target: WebGLRenderTarget | null = null, stage: Scene | null = null): void {
    this.renderer.getDrawingBufferSize(this.bufferSize);
    this.post.setSize(this.bufferSize.x, this.bufferSize.y);
    this.camera.getWorldPosition(this.camPos);
    if (stage) {
      this.camera.updateWorldMatrix(true, false); // hängt an der Spielwelt, die hier nicht gezeichnet wird
      this.post.render(stage, this.camera, target, null);
      return;
    }
    let torch: HazeInput['torch'] = null;
    for (const f of this.lights.flashlights) if (f.light.intensity > (torch?.intensity ?? 0)) torch = f.light;
    this.haze.torch = torch;
    this.haze.sun = this.lights.sun.intensity > 0 ? this.lights.sun : null;
    this.haze.lamps = this.lights.glowing(this.camPos);
    this.haze.density = this.params.haze;
    this.haze.sunDensity = this.params.haze * (this.lights.outdoors ? (this.lights.weather.flash > 0.05 ? 0.07 : 0.3) : 1);
    this.materials.uniforms.uSbGloss.value = this.post.reflects ? 1 : 0;
    this.post.render(this.scene, this.camera, target, this.haze);
    this.materials.uniforms.uSbGloss.value = 0;
    if (++this.frames % 240 === 0) this.keepPrograms(); // auch, was erst im Spiel dazukam
  }

  /**
   * Farben und Maße für Menüs als CSS-Variablen. Beispiel:
   * `for (const [k, v] of Object.entries(style.cssVars())) root.style.setProperty(k, v)`
   */
  cssVars(): Record<string, string> {
    const vars: Record<string, string> = {};
    for (const name of COLOR_NAMES) vars[`--c-${name}`] = this.palette.css(name);
    const p = this.params;
    vars['--decay'] = this.current.toFixed(3);
    vars['--radius'] = `${p.uiRadius.toFixed(1)}px`;
    vars['--shadow-alpha'] = (0.25 * (1 - this.current)).toFixed(3);
    vars['--grain'] = p.noise.toFixed(3);
    vars['--wobble'] = `${(p.lineJitter * 1000).toFixed(2)}px`;
    vars['--letter-spacing'] = `${(-0.03 * this.current).toFixed(3)}em`;
    return vars;
  }

  dispose(): void {
    this.materials.dispose();
    this.lights.dispose();
    this.post.dispose();
    this.dust.dispose();
    if (this.opts.controlFov) {
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private createFx(): StyleFx {
    return {
      glitch: (strength = 0.7, duration = 0.3) => {
        const s = this.opts.reduceFlashing ? Math.min(strength, 0.35) : strength;
        this.glitches.push({ strength: clamp01(s), duration: Math.max(0.02, duration), age: 0 });
      },
      flash: (color = 'white', duration = 0.15, strength = 0.85) => {
        if (this.opts.reduceFlashing) {
          // höchstens ein schwacher Blitz pro Sekunde
          if (this.time - this.lastFlashAt < 1) return;
          strength = Math.min(strength, 0.3);
          duration = Math.max(duration, 0.4);
        }
        this.lastFlashAt = this.time;
        // Blitze behalten ihre heile Farbe, damit Rot auch im Dunkeln knallt
        this.palette.at(color, 0, this.state.flashColor).convertLinearToSRGB();
        this.flashEnv = { strength: clamp01(strength), duration: Math.max(0.02, duration), age: 0 };
      },
      setEyelid: (amount) => {
        this.state.eyelid = clamp01(amount);
      },
      setBreath: (amount) => {
        this.state.breath = clamp01(amount);
      },
      setTape: (amount) => {
        this.state.tape = clamp01(amount);
      },
      setDarkness: (amount) => {
        this.state.darkness = clamp01(amount);
      },
    };
  }
}

/** Baut den Look auf und hängt Licht, Nebel und Hintergrund in die Szene. */
export function createStyle(options: StyleOptions): Style {
  return new Style(options);
}
