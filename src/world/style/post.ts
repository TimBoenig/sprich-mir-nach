import {
  BufferAttribute,
  BufferGeometry,
  Color,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type WebGLRenderer,
} from 'three';
import type { DecayParams } from './decay';
import type { Quality } from './lights';

const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const BRIGHT_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 uTexel;
uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv + uTexel * vec2(-1.0, -1.0)).rgb
         + texture2D(tColor, vUv + uTexel * vec2(1.0, -1.0)).rgb
         + texture2D(tColor, vUv + uTexel * vec2(-1.0, 1.0)).rgb
         + texture2D(tColor, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(uThreshold, uThreshold + 0.8, l);
  gl_FragColor = vec4(min(c, vec3(6.0)) * k, 1.0);
}`;

const BLUR_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv).rgb * 0.227027;
  c += (texture2D(tColor, vUv + uDir * 1.3846).rgb + texture2D(tColor, vUv - uDir * 1.3846).rgb) * 0.316216;
  c += (texture2D(tColor, vUv + uDir * 3.2308).rgb + texture2D(tColor, vUv - uDir * 3.2308).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}`;

/** Das Bild läuft einmal durch eine alte Kamera und über ein altes Band. */
const TAPE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tBloom;
uniform vec2 uRes;
uniform float uTime, uUseBloom;
uniform float uGain, uSaturation, uRedKeep, uWarm, uNight, uNoise, uBleed, uRinging, uLineJitter, uTape;
uniform float uVignette, uBloom, uCreep;
uniform float uGlitch, uBreath, uEyelid, uFlash, uDarkness;
uniform vec3 uFlashColor;
varying vec2 vUv;

const float LINES = 480.0;   // Zeilen des Bandes
const float HRES = 640.0;    // waagerechte Auflösung des Bandes

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// Kamera: Verstärkung, Tonwertkurve, Gamma
vec3 grab(vec2 uv) {
  return pow(aces(texture2D(tColor, uv).rgb * uGain), vec3(1.0 / 2.2));
}

void main() {
  vec2 uv = vUv;
  vec2 c = uv - 0.5;
  float aspect = uRes.x / uRes.y;

  // Röhrenwölbung, dazu das atmende Bild
  float r2 = dot(c, c);
  float breathe = uBreath * (0.05 + 0.035 * sin(uTime * 1.35));
  uv = 0.5 + c * (1.0 + 0.05 * r2 - breathe * r2 * 2.0);

  float line = floor(uv.y * LINES);
  float t30 = floor(uTime * 30.0);

  // Bandriss: ganze Zeilenblöcke springen zur Seite
  float bandCount = mix(7.0, 26.0, hash12(vec2(t30, 1.7)));
  float band = floor(uv.y * bandCount);
  float tear = step(1.0 - uGlitch * 0.7, hash12(vec2(band, t30)))
             * (hash12(vec2(band + 3.0, t30)) - 0.5) * 0.2 * uGlitch;
  // Laufstreifen wandert durchs Bild, Kopfumschaltung am unteren Rand
  float roll = fract(0.62 + uTime * 0.05);
  float bar = smoothstep(0.03, 0.0, abs(uv.y - roll)) * uTape;
  float headSwitch = smoothstep(0.03, 0.0, uv.y) * smoothstep(0.0, 0.3, uTape);
  float jit = hash12(vec2(line, t30)) - 0.5;
  uv.x += tear + jit * (uLineJitter + bar * 0.02 + uGlitch * 0.006) + headSwitch * 0.02 * sin(uv.y * 700.0 + uTime * 30.0);

  // Helligkeit scharf mit Überschwingern, Farbe verschmiert und nach rechts versetzt
  vec2 px = vec2(1.0 / HRES, 0.0);
  vec3 s0 = grab(uv);
  float y = luma(s0);
  float yb = (luma(grab(uv - px * 1.5)) + luma(grab(uv + px * 1.5)) + y) / 3.0;
  y += (y - yb) * uRinging;
  vec3 cb = vec3(0.0);
  for (int i = -4; i <= 4; i++) cb += grab(uv + px * (float(i) * uBleed + 2.5 + uGlitch * 8.0));
  cb /= 9.0;
  vec3 chroma = cb - luma(cb);
  float redness = smoothstep(0.08, 0.3, cb.r - max(cb.g, cb.b) * 1.15);
  vec3 col = vec3(y) + chroma * mix(uSaturation, max(uSaturation, 1.3), redness * uRedKeep);

  // Lichthöfe
  if (uUseBloom > 0.5) {
    vec3 b = pow(aces(texture2D(tBloom, uv).rgb * uGain * uBloom), vec3(1.0 / 2.2));
    col = 1.0 - (1.0 - clamp(col, 0.0, 1.0)) * (1.0 - b);
  }

  // Bandfarbe: warm vergilbt, später Restlicht-Grün
  col = mix(col, col * vec3(1.06, 1.0, 0.88) + vec3(0.03, 0.015, 0.0), uWarm);
  vec3 night = col * vec3(0.82, 1.0, 0.9) + vec3(0.012, 0.03, 0.028);
  col = mix(col, night, uNight * (1.0 - redness * uRedKeep));

  // Rauschen: grob in der Zeile, im Dunkeln stärker
  float n = hash12(vec2(floor(uv.x * HRES * 0.5) + t30 * 7.0, line + t30)) - 0.5;
  col += n * uNoise * (1.25 - y);
  float snow = hash12(vec2(uv.x * 300.0 + t30, line));
  col = mix(col, vec3(snow), clamp(bar * 0.35 + headSwitch * 0.6 + abs(tear) * 3.0, 0.0, 1.0));
  // einzelne weiße Aussetzer auf dem Band
  float drop = step(1.0 - 0.0015 * (uTape + uGlitch * 4.0), hash12(vec2(line, t30 + 5.0)));
  col = mix(col, vec3(0.9), drop * step(hash12(vec2(t30, line)), uv.x) * 0.7);

  // Zeilenstruktur
  col *= 0.9 + 0.1 * sin(uv.y * LINES * 3.14159);

  // Vignette und kriechendes Dunkel
  float vr = length(c * vec2(1.1, 1.25));
  if (uCreep > 0.0) {
    float ang = atan(c.y, c.x);
    float tongues = vnoise(vec2(ang * 2.2 + 3.0, uTime * 0.22)) * 0.6 + vnoise(vec2(ang * 6.0, uTime * 0.5 + 9.0)) * 0.4;
    vr += (tongues - 0.35) * 0.22 * uCreep;
  }
  col *= 1.0 - smoothstep(0.4, 0.95, vr) * (uVignette + uBreath * 0.1 * (0.5 + 0.5 * sin(uTime * 1.35)));
  col *= 1.0 - uDarkness;

  // Farbblitz
  col = mix(col, uFlashColor, uFlash);

  // Augenlid: schließt sich von oben und unten
  if (uEyelid > 0.0) {
    float open = (1.0 - uEyelid) * 0.78;
    float lid = open * (1.0 - c.x * c.x * 1.1);
    float soft = 0.05 + 0.2 * (1.0 - uEyelid);
    float m = smoothstep(lid, lid - soft, abs(c.y));
    m *= 1.0 - smoothstep(0.92, 1.0, uEyelid);
    col *= m;
  }

  // Bildrand der Röhre
  vec2 e = abs(uv - 0.5) * 2.0;
  col *= 1.0 - smoothstep(0.985, 1.0, max(e.x, e.y));

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export interface PostFx {
  tape: number;
  glitch: number;
  breath: number;
  eyelid: number;
  flash: number;
  flashColor: Color;
  darkness: number;
}

/** Nachbearbeitung: Die Szene wird in Videoauflösung gerendert und dann durch Kamera und Band geschickt. */
export class StylePost {
  private readonly quad: Mesh;
  private readonly quadScene = new Scene();
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private rtScene!: WebGLRenderTarget;
  private rtBloomA: WebGLRenderTarget | null = null;
  private rtBloomB: WebGLRenderTarget | null = null;
  private readonly bright: ShaderMaterial;
  private readonly blur: ShaderMaterial;
  private readonly tape: ShaderMaterial;
  private readonly size = new Vector2(0, 0);
  private readonly inner = new Vector2(1, 1);
  private lines = 540;

  constructor(
    private readonly renderer: WebGLRenderer,
    quality: Quality,
  ) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new Mesh(geo);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    const base = { vertexShader: FULLSCREEN_VERT, depthTest: false, depthWrite: false, toneMapped: false };
    this.bright = new ShaderMaterial({
      ...base,
      fragmentShader: BRIGHT_FRAG,
      uniforms: { tColor: { value: null }, uTexel: { value: new Vector2() }, uThreshold: { value: 1.0 } },
    });
    this.blur = new ShaderMaterial({
      ...base,
      fragmentShader: BLUR_FRAG,
      uniforms: { tColor: { value: null }, uDir: { value: new Vector2() } },
    });
    this.tape = new ShaderMaterial({
      ...base,
      fragmentShader: TAPE_FRAG,
      uniforms: {
        tColor: { value: null },
        tBloom: { value: null },
        uRes: { value: new Vector2(1, 1) },
        uTime: { value: 0 },
        uUseBloom: { value: 0 },
        uGain: { value: 1 },
        uSaturation: { value: 1 },
        uRedKeep: { value: 0 },
        uWarm: { value: 1 },
        uNight: { value: 0 },
        uNoise: { value: 0 },
        uBleed: { value: 1.5 },
        uRinging: { value: 0.8 },
        uLineJitter: { value: 0.001 },
        uTape: { value: 0 },
        uVignette: { value: 0 },
        uBloom: { value: 0 },
        uCreep: { value: 0 },
        uGlitch: { value: 0 },
        uBreath: { value: 0 },
        uEyelid: { value: 0 },
        uFlash: { value: 0 },
        uFlashColor: { value: new Color() },
        uDarkness: { value: 0 },
      },
    });
    this.setQuality(quality);
  }

  /** Bildpuffer für eine Grafikstufe (neu) anlegen. */
  setQuality(quality: Quality): void {
    // Die Szene wird nie höher als so viele Zeilen gerechnet. Das ist der Look und spart Leistung für die Kamera-Erkennung.
    this.lines = quality === 'low' ? 420 : quality === 'medium' ? 540 : 720;
    this.disposeTargets();
    this.rtScene = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      format: RGBAFormat,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      samples: quality === 'low' ? 0 : 4,
      depthBuffer: true,
    });
    const bloomOpts = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
    this.rtBloomA = quality === 'low' ? null : new WebGLRenderTarget(1, 1, bloomOpts);
    this.rtBloomB = quality === 'low' ? null : new WebGLRenderTarget(1, 1, bloomOpts);
    const u = this.tape.uniforms;
    u.tColor.value = this.rtScene.texture;
    u.tBloom.value = this.rtBloomA?.texture ?? null;
    u.uUseBloom.value = this.rtBloomA ? 1 : 0;
    this.size.set(0, 0); // nächstes setSize() gibt den neuen Puffern ihre Größe
  }

  private disposeTargets(): void {
    this.rtScene?.dispose();
    this.rtBloomA?.dispose();
    this.rtBloomB?.dispose();
  }

  setSize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    if (w === this.size.x && h === this.size.y) return;
    this.size.set(w, h);
    const ih = Math.min(h, this.lines);
    const iw = Math.max(1, Math.round((w / h) * ih));
    this.inner.set(iw, ih);
    this.rtScene.setSize(iw, ih);
    this.rtBloomA?.setSize(Math.max(1, iw >> 2), Math.max(1, ih >> 2));
    this.rtBloomB?.setSize(Math.max(1, iw >> 2), Math.max(1, ih >> 2));
    this.tape.uniforms.uRes.value.set(w, h);
  }

  /** Stellgrößen aus der Verfall-Kurve und den Effekten übernehmen. */
  apply(time: number, p: DecayParams, fx: PostFx): void {
    const u = this.tape.uniforms;
    u.uTime.value = time;
    u.uGain.value = p.gain;
    u.uSaturation.value = p.saturation;
    u.uRedKeep.value = p.redKeep;
    u.uWarm.value = p.warm;
    u.uNight.value = p.night;
    u.uNoise.value = p.noise;
    u.uBleed.value = p.bleed;
    u.uRinging.value = p.ringing;
    u.uLineJitter.value = p.lineJitter;
    u.uTape.value = Math.min(1, p.tape + fx.tape);
    u.uVignette.value = p.vignette;
    u.uBloom.value = p.bloom;
    u.uCreep.value = p.creep;
    u.uGlitch.value = fx.glitch;
    u.uBreath.value = Math.min(1, p.breath + fx.breath);
    u.uEyelid.value = fx.eyelid;
    u.uFlash.value = fx.flash;
    u.uFlashColor.value.copy(fx.flashColor);
    u.uDarkness.value = fx.darkness;
  }

  render(scene: Scene, camera: Camera, target: WebGLRenderTarget | null = null): void {
    const r = this.renderer;
    r.setRenderTarget(this.rtScene);
    r.clear();
    r.render(scene, camera);

    if (this.rtBloomA && this.rtBloomB) {
      const tx = 1 / this.rtBloomA.width;
      const ty = 1 / this.rtBloomA.height;
      this.bright.uniforms.tColor.value = this.rtScene.texture;
      this.bright.uniforms.uTexel.value.set(1 / this.inner.x, 1 / this.inner.y);
      this.pass(this.bright, this.rtBloomA);
      for (const spread of [1, 2.2]) {
        this.blur.uniforms.tColor.value = this.rtBloomA.texture;
        this.blur.uniforms.uDir.value.set(tx * spread, 0);
        this.pass(this.blur, this.rtBloomB);
        this.blur.uniforms.tColor.value = this.rtBloomB.texture;
        this.blur.uniforms.uDir.value.set(0, ty * spread);
        this.pass(this.blur, this.rtBloomA);
      }
    }
    this.pass(this.tape, target);
  }

  dispose(): void {
    this.disposeTargets();
    this.bright.dispose();
    this.blur.dispose();
    this.tape.dispose();
    this.quad.geometry.dispose();
  }

  private pass(material: ShaderMaterial, target: WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCamera);
  }
}
