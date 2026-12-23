import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DepthTexture,
  Matrix4,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Camera,
  type DirectionalLight,
  type PerspectiveCamera,
  type SpotLight,
  type WebGLRenderer,
} from 'three';
import type { DecayParams } from './decay';
import type { Lamp } from './lights';
import { QUALITY, type Quality } from './quality';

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

/**
 * Nachziehen der Kameraröhre: Helle Stellen bleiben einen Moment stehen und verglimmen rötlich.
 * Zieht man die Kamera an einer Lampe vorbei, bleibt eine Spur im Bild, wie bei Fernsehkameras von 1979.
 */
const LAG_FRAG = /* glsl */ `
uniform sampler2D tColor, tPrev;
uniform float uKeep;
varying vec2 vUv;
void main() {
  vec3 old = clamp(texture2D(tPrev, vUv).rgb, 0.0, 6.0) * uKeep * vec3(1.0, 0.93, 0.88) - 0.002;
  gl_FragColor = vec4(max(texture2D(tColor, vUv).rgb, old), 1.0);
}`;

/**
 * Belichtungsautomatik der Kamera, ein einziger Bildpunkt. Misst mittenbetont, zählt die hellste Stelle der Bildmitte extra
 * (sonst überstrahlen Schilder im Taschenlicht) und regelt träge: Leuchtet man eine Wand aus der Nähe an,
 * blendet sie erst und wird dann heruntergeregelt. Hochgeregelt wird kaum, Dunkelheit soll dunkel bleiben.
 */
const METER_FRAG = /* glsl */ `
uniform sampler2D tColor, tPrev;
uniform vec2 uRate;
uniform float uGain, uPeak;
void main() {
  float sum = 0.0, w = 0.0, peak = 0.0;
  for (int y = 0; y < 8; y++) for (int x = 0; x < 12; x++) {
    vec2 uv = (vec2(float(x), float(y)) + 0.5) / vec2(12.0, 8.0);
    vec3 c = min(texture2D(tColor, uv).rgb, vec3(3.0));
    float k = 0.35 + smoothstep(0.75, 0.1, length(uv - 0.5));
    float l = max(dot(c, vec3(0.3, 0.55, 0.15)), 0.0);
    sum += l * k;
    peak = max(peak, min(l, 1.4) * smoothstep(0.45, 0.15, length(uv - 0.5)));
    w += k;
  }
  float goal = clamp(pow(0.24 / max((sum / w + peak * uPeak) * uGain, 0.001), 0.7), 0.42, 1.12);
  float old = texture2D(tPrev, vec2(0.5)).r;
  if (!(old > 0.3 && old < 1.5)) old = goal; // erster Durchgang oder frisch wiederhergestellter Grafikkontext
  gl_FragColor = vec4(mix(old, goal, goal < old ? uRate.x : uRate.y), 0.0, 0.0, 1.0);
}`;

/**
 * Kontaktschatten (Umgebungsverdeckung) aus der Tiefe: dunkelt Raumecken, Fugen und die Stellen ab, an denen Möbel stehen.
 * Halbe Auflösung, AO_STEPS Proben auf einer Spirale. Das Restrauschen verschwindet im Weichzeichner und im Bandrauschen.
 */
const AO_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tDepth;
uniform vec2 uTexel, uProj, uClip;
uniform float uRadius;
varying vec2 vUv;
float viewZ(vec2 uv) {
  float d = texture2D(tDepth, uv).x * 2.0 - 1.0;
  return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - d * (uClip.y - uClip.x));
}
vec3 viewPos(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * uProj * z, -z); }
// Mitte des Tiefenpixels. In halber Auflösung liegt vUv genau auf der Grenze zweier Pixel: Ohne Einrasten nimmt der
// Treiber mal den einen, mal den anderen, die Normale kippt und auf Decken und Böden stehen dunkle Streifen (Safari).
vec2 snap(vec2 uv) { return (floor(uv / uTexel + 0.25) + 0.5) * uTexel; }
void main() {
  vec2 c = snap(vUv);
  float z = viewZ(c);
  if (z > 26.0) { gl_FragColor = vec4(1.0); return; }
  vec3 p = viewPos(c, z);
  // Kleinere Differenz nehmen, damit Kanten keine falschen Normalen bekommen
  vec2 ex = vec2(uTexel.x, 0.0), ey = vec2(0.0, uTexel.y);
  vec3 r = viewPos(c + ex, viewZ(c + ex)) - p, l = p - viewPos(c - ex, viewZ(c - ex));
  vec3 u = viewPos(c + ey, viewZ(c + ey)) - p, b = p - viewPos(c - ey, viewZ(c - ey));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
  float a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float occ = 0.0;
  for (int i = 0; i < AO_STEPS; i++) {
    float k = (float(i) + 0.5) / float(AO_STEPS);
    float ang = a + float(i) * 2.4;
    vec2 q = snap(c + vec2(cos(ang), sin(ang)) * (k * uRadius / z) / uProj * 0.5);
    vec3 v = viewPos(q, viewZ(q)) - p;
    float d2 = dot(v, v);
    occ += max(0.0, dot(v, n) / sqrt(d2 + 1e-4) - 0.12) * smoothstep(uRadius * uRadius * 1.6, 0.0, d2);
  }
  float ao = clamp(1.0 - occ * 2.4 / float(AO_STEPS), 0.0, 1.0);
  gl_FragColor = vec4(vec3(mix(ao, 1.0, smoothstep(14.0, 26.0, z))), 1.0);
}`;

/**
 * Spiegelungen auf glatten, waagerechten Flächen (Linoleum, nasser Beton, polierte Dielen). Wie stark eine Fläche spiegelt,
 * schreibt ihr Material in den Alphakanal der Szene (1 minus Glanz, siehe materials.ts). Der Strahl läuft im Bildraum.
 */
const REFLECT_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tColor, tDepth;
uniform vec2 uProj, uClip;
uniform vec3 uUp;
varying vec2 vUv;
float viewZ(vec2 uv) {
  float d = texture2D(tDepth, uv).x * 2.0 - 1.0;
  return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - d * (uClip.y - uClip.x));
}
void main() {
  gl_FragColor = vec4(0.0);
  float gloss = clamp(1.0 - texture2D(tColor, vUv).a, 0.0, 1.0);
  if (gloss < 0.02) return;
  float z = viewZ(vUv);
  if (z > 40.0) return;
  vec3 p = vec3((vUv * 2.0 - 1.0) * uProj * z, -z);
  vec3 v = normalize(p);
  float n1 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float n2 = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  // Raue Flächen streuen: die Normale zittert ein wenig, der Weichzeichner macht daraus einen matten Schein
  vec3 n = normalize(uUp + (vec3(n1, n2, fract(n1 + n2 * 7.0)) - 0.5) * mix(0.13, 0.035, gloss));
  vec3 r = reflect(v, n);
  float t = 0.05 + 0.02 * z, prev = 0.0;
  float grow = pow(14.0 / t, 1.0 / float(RAY_STEPS));
  t *= mix(1.0, grow, n1);
  vec3 col = vec3(0.0);
  float hit = 0.0;
  for (int i = 0; i < RAY_STEPS; i++) {
    vec3 q = p + r * t;
    if (q.z > -0.05) break;
    vec2 uv = (q.xy / (-q.z * uProj)) * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float gap = -q.z - viewZ(uv);
    if (gap > 0.0 && gap < (t - prev) * 1.6 + 0.12) {
      float a = prev, b = t;
      for (int k = 0; k < 5; k++) {
        float m = 0.5 * (a + b);
        q = p + r * m;
        uv = (q.xy / (-q.z * uProj)) * 0.5 + 0.5;
        if (-q.z > viewZ(uv)) b = m; else a = m;
      }
      vec2 e = smoothstep(vec2(0.0), vec2(0.08), uv) * smoothstep(vec2(1.0), vec2(0.9), uv);
      col = texture2D(tColor, uv).rgb;
      col /= 1.0 + max(col.r, max(col.g, col.b)) * 0.35; // gespiegelte Lampen: Schein statt weißer Streifen
      hit = e.x * e.y * smoothstep(14.0, 8.0, t);
      break;
    }
    prev = t;
    t *= grow;
  }
  float fres = 0.16 + 0.84 * pow(1.0 - max(dot(-v, uUp), 0.0), 3.0);
  gl_FragColor = vec4(col * hit * gloss * fres, 1.0);
}`;

/**
 * Dunst in der Luft: Das Taschenlicht wird zum sichtbaren Kegel, Figuren und Möbel werfen darin Schattenstreifen.
 * Um die nächsten brennenden Lampen liegt ein Schein (geschlossene Formel, ohne Schritte).
 */
const HAZE_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2DShadow;
uniform sampler2D tDepth;
uniform sampler2DShadow tShadow;
uniform float uHasShadow, uTime, uDensity;
uniform vec2 uProj, uClip;
uniform mat4 uCamWorld, uShadowMat;
uniform vec3 uTorchPos, uTorchDir, uTorchColor;
uniform vec2 uTorchCone;
uniform sampler2DShadow tSunShadow;
uniform mat4 uSunMat;
uniform vec3 uSunDir, uSunColor;
uniform vec4 uGlow[4];
uniform vec3 uGlowColor[4];
varying vec2 vUv;
float viewZ(vec2 uv) {
  float d = texture2D(tDepth, uv).x * 2.0 - 1.0;
  return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - d * (uClip.y - uClip.x));
}
float h3(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  vec3 ray = vec3((vUv * 2.0 - 1.0) * uProj, -1.0);
  float len = length(ray);
  vec3 dir = ray / len;
  float reach = min(viewZ(vUv) * len, 13.0);
  vec3 col = vec3(0.0);
  if (uTorchColor.g > 0.001) {
    vec3 ro = uCamWorld[3].xyz, rd = mat3(uCamWorld) * dir;
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uTime * 7.13);
    float sum = 0.0, last = 0.0;
    for (int i = 0; i < HAZE_STEPS; i++) {
      float k = (float(i) + jit) / float(HAZE_STEPS);
      float t = reach * k * k;
      vec3 w = ro + rd * t, l = w - uTorchPos;
      float d = length(l);
      float cone = smoothstep(uTorchCone.x, uTorchCone.y, dot(l / max(d, 0.001), uTorchDir));
      if (cone > 0.0) {
        float lit = 1.0;
        if (uHasShadow > 0.5) {
          vec4 s = uShadowMat * vec4(w, 1.0);
          s.xyz /= s.w;
          if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 && s.z < 1.0) lit = texture(tShadow, vec3(s.xy, s.z - 0.0005));
        }
        float smoke = 0.35 + 1.3 * n3(w * 1.7 + vec3(uTime * 0.07, -uTime * 0.05, uTime * 0.04)) * n3(w * 4.1 - uTime * 0.06);
        sum += lit * cone * cone * smoke * smoothstep(0.35, 2.4, d) / (1.0 + d * d * 0.16) * (t - last);
      }
      last = t;
    }
    col += uTorchColor * sum * uDensity;
  }
  // Sonnenstrahlen, die durch Fenster und Baumkronen fallen
  if (uSunColor.g > 0.0001) {
    vec3 ro = uCamWorld[3].xyz, rd = mat3(uCamWorld) * dir;
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uTime * 7.13);
    float sum = 0.0;
    for (int i = 0; i < HAZE_STEPS; i++) {
      vec3 w = ro + rd * reach * (float(i) + jit) / float(HAZE_STEPS);
      vec4 s = uSunMat * vec4(w, 1.0);
      if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 && s.z < 1.0)
        sum += texture(tSunShadow, vec3(s.xy, s.z - 0.001)) * (0.55 + 0.9 * n3(w * 1.3 + vec3(uTime * 0.05, -uTime * 0.03, 0.0)));
    }
    float toward = max(dot(rd, uSunDir), 0.0);
    col += uSunColor * sum * reach / float(HAZE_STEPS) * (0.5 + 1.6 * toward * toward * toward);
  }
  // Schein um Lampen: Integral von 1 / Abstand² entlang des Sehstrahls
  for (int i = 0; i < 4; i++) {
    if (uGlow[i].w <= 0.0) continue;
    vec3 c = uGlow[i].xyz;
    float b = dot(c, dir);
    float h = sqrt(max(dot(c, c) - b * b, 0.0) + 0.012);
    float far = smoothstep(uGlow[i].w, uGlow[i].w * 0.3, h);
    col += uGlowColor[i] * far * (atan((reach - b) / h) + atan(b / h)) / h;
  }
  gl_FragColor = vec4(min(col, vec3(4.0)), 1.0);
}`;

/** Setzt Spiegelung und Dunst auf die Szene, noch im linearen Licht, damit Lichthöfe und Band beides mitnehmen. */
const MIX_FRAG = /* glsl */ `
uniform sampler2D tColor, tReflect, tHaze;
uniform float uUseReflect, uUseHaze;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv).rgb;
  if (uUseReflect > 0.5) c += texture2D(tReflect, vUv).rgb;
  if (uUseHaze > 0.5) c += texture2D(tHaze, vUv).rgb;
  gl_FragColor = vec4(c, 1.0);
}`;

/** Das Bild läuft einmal durch eine alte Kamera und über ein altes Band. */
const TAPE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tBloom, tHalo, tMeter;
uniform sampler2D tAo;
uniform float uUseAo;
uniform vec2 uRes;
uniform float uTime, uUseBloom;
uniform float uContrast, uSplit, uHalation;
uniform float uGain, uSaturation, uRedKeep, uWarm, uNight, uNoise, uBleed, uRinging, uLineJitter, uTape;
uniform float uVignette, uBloom, uCreep;
uniform vec3 uMood;
uniform float uGlitch, uBreath, uEyelid, uFlash, uDarkness, uBrightness;
uniform vec3 uFlashColor;
varying vec2 vUv;

const float SHOULDER = 0.5;  // ab hier werden Lichter gestaucht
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
float gExpo = 1.0; // Belichtungsautomatik
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// Kamera: Verstärkung, Tonwertkurve, Gamma
vec3 grab(vec2 uv) {
  // Teils je Farbkanal, mehr nach Helligkeit: So bleiben helle Farben farbig, statt nach Gelb zu kippen
  vec3 c = max(texture2D(tColor, uv).rgb * uGain * gExpo, 0.0);
  float m = max(c.r, max(c.g, c.b)) + 1e-4;
  // Weiche Schulter: Was heller ist als eine weiße Wand, wird gestaucht statt abgeschnitten. Muster und Schrift bleiben im Licht lesbar.
  float s = m > SHOULDER ? SHOULDER + (m - SHOULDER) / (1.0 + (m - SHOULDER) * 0.62) : m;
  c *= s / m;
  m = s;
  return pow(mix(aces(c), c / m * aces(vec3(m)).x, 0.68), vec3(1.0 / (2.2 * uBrightness))); // Helligkeit aus den Einstellungen: vor dem Rauschen, sonst wird es mit verstärkt
}

void main() {
  vec2 uv = vUv;
  vec2 c = uv - 0.5;
  gExpo = clamp(texture2D(tMeter, vec2(0.5)).r, 0.3, 1.5);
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
  // Zeitfehler des Bandes: Nachbarzeilen wandern gemeinsam, senkrechte Kanten wellen sich, statt zu zerfransen
  float jit = (vnoise(vec2(line * 0.045, t30 * 0.6)) - 0.5) * 0.75 + (hash12(vec2(line, t30)) - 0.5) * 0.28;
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

  // Kontaktschatten, auf hellen Leuchtflächen schwächer
  if (uUseAo > 0.5) col *= mix(texture2D(tAo, uv).r, 1.0, smoothstep(0.86, 1.0, y) * 0.7);

  // Filmkurve um einen festen Mittelwert, danach Schatten blaugrün und Lichter warm
  col = clamp(col, 0.0, 1.0);
  vec3 bent = col * col * (3.0 - 2.0 * col);
  col = mix(col, bent, uContrast * mix(1.0, 0.35, smoothstep(0.5, 0.85, luma(col)))); // Schatten voll, Lichter nur halb: sonst brennt Helles aus
  float tone = luma(col);
  col += uSplit * (vec3(-0.022, 0.006, 0.020) * smoothstep(0.02, 0.16, tone) * smoothstep(0.55, 0.12, tone)
                 + vec3(0.030, 0.008, -0.030) * smoothstep(0.45, 0.9, tone));

  // Lichthöfe
  if (uUseBloom > 0.5) {
    vec3 b = pow(aces(texture2D(tBloom, uv).rgb * uGain * gExpo * uBloom), vec3(1.0 / 2.2));
    b = 1.0 - (1.0 - b) * (1.0 - pow(aces(texture2D(tHalo, uv).rgb * vec3(1.0, 0.24, 0.07) * uGain * gExpo * uHalation * 0.3), vec3(1.0 / 2.2)));
    col = 1.0 - (1.0 - clamp(col, 0.0, 1.0)) * (1.0 - b);
  }

  // Bandfarbe: warm vergilbt, später Restlicht-Grün
  col = mix(col, col * vec3(1.06, 1.0, 0.88) + vec3(0.03, 0.015, 0.0), uWarm);
  vec3 night = col * vec3(0.82, 1.0, 0.9) + vec3(0.012, 0.03, 0.028);
  col = mix(col, night, uNight * (1.0 - redness * uRedKeep));

  // Farbstimmung des Raums, bei gleicher Helligkeit. Aufnahme-Rot bleibt rot.
  vec3 mood = col * uMood;
  col = mix(mood * (luma(col) + 0.001) / (luma(mood) + 0.001), col, redness * uRedKeep);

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

/** Wie dicht die Sonne in der Luft steht, je Meter. */
const SUN_HAZE = 0.05;

function setDefine(m: ShaderMaterial, name: string, value: number): void {
  if (m.defines[name] === value) return;
  m.defines[name] = value;
  m.needsUpdate = true;
}

export interface PostFx {
  tape: number;
  glitch: number;
  breath: number;
  eyelid: number;
  flash: number;
  flashColor: Color;
  darkness: number;
  /** Farbstimmung des Raums (mood.ts), 1 ist neutral. */
  mood: [number, number, number];
  /** Einstellung des Spielers, 1 normal. */
  brightness: number;
}

/** Licht, das im Dunst sichtbar wird. */
export interface HazeInput {
  torch: SpotLight | null;
  /** Sonne mit Schattenbild, nur wenn sie scheint. */
  sun: DirectionalLight | null;
  /** Hellste nahe Lampen, höchstens vier. */
  lamps: Lamp[];
  density: number;
  /** Dunst in den Sonnenstrahlen, im Freien dünner. */
  sunDensity: number;
}

/** Nachbearbeitung: Die Szene wird in Videoauflösung gerendert und dann durch Kamera und Band geschickt. */
export class StylePost {
  private readonly quad: Mesh;
  private readonly quadScene = new Scene();
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private rtScene!: WebGLRenderTarget;
  private rtBloomA: WebGLRenderTarget | null = null;
  private rtBloomB: WebGLRenderTarget | null = null;
  private rtHaloA: WebGLRenderTarget | null = null;
  private rtHaloB: WebGLRenderTarget | null = null;
  private rtLagA: WebGLRenderTarget | null = null;
  private rtLagB: WebGLRenderTarget | null = null;
  private rtMeterA!: WebGLRenderTarget;
  private rtMeterB!: WebGLRenderTarget;
  private rtAoA: WebGLRenderTarget | null = null;
  private rtAoB: WebGLRenderTarget | null = null;
  private rtMix: WebGLRenderTarget | null = null;
  private rtHazeA: WebGLRenderTarget | null = null;
  private rtHazeB: WebGLRenderTarget | null = null;
  private rtReflectA: WebGLRenderTarget | null = null;
  private rtReflectB: WebGLRenderTarget | null = null;
  private readonly ao: ShaderMaterial;
  private readonly haze: ShaderMaterial;
  private readonly reflect: ShaderMaterial;
  private readonly mix: ShaderMaterial;
  private readonly tmp = new Vector3();
  private readonly bright: ShaderMaterial;
  private readonly lag: ShaderMaterial;
  private readonly meter: ShaderMaterial;
  private readonly blur: ShaderMaterial;
  private readonly tape: ShaderMaterial;
  private readonly size = new Vector2(0, 0);
  private readonly inner = new Vector2(1, 1);
  private lines = 540;
  private scale = 1;

  /** Szene mit weniger Zeilen rechnen als die Stufe vorsieht. Das Bandbild darüber bleibt in voller Größe. */
  setScale(scale: number): void {
    if (scale === this.scale) return;
    this.scale = scale;
    this.size.set(0, 0); // nächstes setSize() rechnet neu
  }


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
    this.lag = new ShaderMaterial({
      ...base,
      fragmentShader: LAG_FRAG,
      uniforms: { tColor: { value: null }, tPrev: { value: null }, uKeep: { value: 0 } },
    });
    this.meter = new ShaderMaterial({
      ...base,
      fragmentShader: METER_FRAG,
      uniforms: { tColor: { value: null }, tPrev: { value: null }, uRate: { value: new Vector2(1, 1) }, uGain: { value: 1 }, uPeak: { value: 0 } },
    });
    this.ao = new ShaderMaterial({
      ...base,
      defines: { AO_STEPS: 10 },
      fragmentShader: AO_FRAG,
      uniforms: { tDepth: { value: null }, uTexel: { value: new Vector2() }, uProj: { value: new Vector2() }, uClip: { value: new Vector2() }, uRadius: { value: 0.55 } },
    });
    this.haze = new ShaderMaterial({
      ...base,
      defines: { HAZE_STEPS: 8 },
      fragmentShader: HAZE_FRAG,
      uniforms: {
        tDepth: { value: null }, tShadow: { value: null }, uHasShadow: { value: 0 }, uTime: { value: 0 }, uDensity: { value: 0 },
        uProj: { value: new Vector2() }, uClip: { value: new Vector2() }, uCamWorld: { value: new Matrix4() }, uShadowMat: { value: new Matrix4() },
        uTorchPos: { value: new Vector3() }, uTorchCone: { value: new Vector2(0.8, 0.985) }, uTorchDir: { value: new Vector3() }, uTorchColor: { value: new Vector3() },
        tSunShadow: { value: null }, uSunMat: { value: new Matrix4() }, uSunDir: { value: new Vector3() }, uSunColor: { value: new Vector3() },
        uGlow: { value: [0, 1, 2, 3].map(() => new Vector4()) }, uGlowColor: { value: [0, 1, 2, 3].map(() => new Vector3()) },
      },
    });
    this.reflect = new ShaderMaterial({
      ...base,
      defines: { RAY_STEPS: 18 },
      fragmentShader: REFLECT_FRAG,
      uniforms: { tColor: { value: null }, tDepth: { value: null }, uProj: { value: new Vector2() }, uClip: { value: new Vector2() }, uUp: { value: new Vector3() } },
    });
    this.mix = new ShaderMaterial({
      ...base,
      fragmentShader: MIX_FRAG,
      uniforms: { tColor: { value: null }, tReflect: { value: null }, tHaze: { value: null }, uUseReflect: { value: 0 }, uUseHaze: { value: 0 } },
    });
    this.tape = new ShaderMaterial({
      ...base,
      fragmentShader: TAPE_FRAG,
      uniforms: {
        tColor: { value: null },
        tBloom: { value: null },
        tHalo: { value: null },
        tMeter: { value: null },
        uContrast: { value: 0 },
        uSplit: { value: 0 },
        uHalation: { value: 0 },
        tAo: { value: null },
        uUseAo: { value: 0 },
        uRes: { value: new Vector2(1, 1) },
        uTime: { value: 0 },
        uUseBloom: { value: 0 },
        uGain: { value: 1 },
        uSaturation: { value: 1 },
        uRedKeep: { value: 0 },
        uWarm: { value: 1 },
        uNight: { value: 0 },
        uMood: { value: new Vector3(1, 1, 1) },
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
        uDarkness: { value: 0 }, uBrightness: { value: 1 },
      },
    });
    this.setQuality(quality);
  }

  /** Bildpuffer für eine Grafikstufe (neu) anlegen. */
  setQuality(quality: Quality): void {
    // Die Szene wird nie höher als so viele Zeilen gerechnet. Das ist der Look und spart Leistung für die Kamera-Erkennung.
    const q = QUALITY[quality];
    this.lines = q.lines;
    this.disposeTargets();
    this.rtScene = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      format: RGBAFormat,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      samples: q.msaa,
      depthBuffer: true,
    });
    if (q.ao || q.haze || q.reflect) this.rtScene.depthTexture = new DepthTexture(1, 1);
    if (q.ao) {
      setDefine(this.ao, 'AO_STEPS', q.ao);
      const aoOpts = { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
      this.rtAoA = new WebGLRenderTarget(1, 1, aoOpts);
      this.rtAoB = new WebGLRenderTarget(1, 1, aoOpts);
    } else this.rtAoA = this.rtAoB = null;
    const bloomOpts = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
    this.rtBloomA = !q.bloom ? null : new WebGLRenderTarget(1, 1, bloomOpts);
    this.rtBloomB = !q.bloom ? null : new WebGLRenderTarget(1, 1, bloomOpts);
    const pair = (on: boolean): [WebGLRenderTarget | null, WebGLRenderTarget | null] =>
      on ? [new WebGLRenderTarget(1, 1, bloomOpts), new WebGLRenderTarget(1, 1, bloomOpts)] : [null, null];
    [this.rtHaloA, this.rtHaloB] = pair(q.bloom);
    [this.rtLagA, this.rtLagB] = pair(q.bloom);
    [this.rtMeterA, this.rtMeterB] = pair(true) as [WebGLRenderTarget, WebGLRenderTarget];
    [this.rtHazeA, this.rtHazeB] = pair(q.haze > 0);
    [this.rtReflectA, this.rtReflectB] = pair(q.reflect > 0);
    if (q.haze) setDefine(this.haze, 'HAZE_STEPS', q.haze);
    if (q.reflect) setDefine(this.reflect, 'RAY_STEPS', q.reflect);
    this.rtMix = q.haze || q.reflect ? new WebGLRenderTarget(1, 1, bloomOpts) : null;
    this.mix.uniforms.uUseHaze.value = q.haze ? 1 : 0;
    this.mix.uniforms.uUseReflect.value = q.reflect ? 1 : 0;
    const u = this.tape.uniforms;
    u.tColor.value = (this.rtMix ?? this.rtScene).texture;
    u.tBloom.value = this.rtBloomA?.texture ?? null;
    u.tHalo.value = this.rtHaloA?.texture ?? null;
    u.uUseBloom.value = this.rtBloomA ? 1 : 0;
    u.tAo.value = this.rtAoA?.texture ?? null;
    u.uUseAo.value = this.rtAoA ? 1 : 0;
    this.size.set(0, 0); // nächstes setSize() gibt den neuen Puffern ihre Größe
  }

  private disposeTargets(): void {
    this.rtScene?.depthTexture?.dispose();
    this.rtScene?.dispose();
    this.rtAoA?.dispose();
    this.rtAoB?.dispose();
    this.rtBloomA?.dispose();
    this.rtBloomB?.dispose();
    for (const t of [this.rtHaloA, this.rtHaloB, this.rtLagA, this.rtLagB, this.rtMeterA, this.rtMeterB, this.rtMix, this.rtHazeA, this.rtHazeB, this.rtReflectA, this.rtReflectB]) t?.dispose();
  }

  setSize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    if (w === this.size.x && h === this.size.y) return;
    this.size.set(w, h);
    const ih = Math.min(h, Math.round(this.lines * this.scale));
    const iw = Math.max(1, Math.round((w / h) * ih));
    this.inner.set(iw, ih);
    this.rtScene.setSize(iw, ih);
    this.rtAoA?.setSize(Math.max(1, iw >> 1), Math.max(1, ih >> 1));
    this.rtAoB?.setSize(Math.max(1, iw >> 1), Math.max(1, ih >> 1));
    this.rtBloomA?.setSize(Math.max(1, iw >> 2), Math.max(1, ih >> 2));
    this.rtBloomB?.setSize(Math.max(1, iw >> 2), Math.max(1, ih >> 2));
    for (const t of [this.rtLagA, this.rtLagB]) t?.setSize(Math.max(1, iw >> 2), Math.max(1, ih >> 2));
    for (const t of [this.rtHaloA, this.rtHaloB]) t?.setSize(Math.max(1, iw >> 3), Math.max(1, ih >> 3));
    this.rtMix?.setSize(iw, ih);
    for (const t of [this.rtHazeA, this.rtHazeB]) t?.setSize(Math.max(1, Math.round(iw / 2.5)), Math.max(1, Math.round(ih / 2.5)));
    for (const t of [this.rtReflectA, this.rtReflectB]) t?.setSize(Math.max(1, iw >> 1), Math.max(1, ih >> 1));
    this.tape.uniforms.uRes.value.set(w, h);
  }

  /** Stellgrößen aus der Verfall-Kurve und den Effekten übernehmen. */
  apply(time: number, dt: number, p: DecayParams, fx: PostFx): void {
    const u = this.tape.uniforms;
    this.lag.uniforms.uKeep.value = Math.exp(-dt / p.lag);
    // Schnell herunter, langsam wieder hinauf, wie eine alte Kameraautomatik
    (this.meter.uniforms.uRate.value as Vector2).set(1 - Math.exp(-dt * 3.2), 1 - Math.exp(-dt * 0.9));
    this.meter.uniforms.uGain.value = p.gain;
    this.meter.uniforms.uPeak.value = 0.16 * p.night; // im Hellen sollen Lampen im Bild den Raum nicht abdunkeln
    u.uContrast.value = p.contrast;
    u.uSplit.value = p.split;
    u.uHalation.value = p.halation;
    u.uTime.value = time;
    u.uGain.value = p.gain;
    u.uSaturation.value = p.saturation;
    u.uRedKeep.value = p.redKeep;
    u.uWarm.value = p.warm;
    u.uNight.value = p.night;
    (u.uMood.value as Vector3).set(...fx.mood);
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
    u.uBrightness.value = fx.brightness;
  }

  /** Brauchen die Flächen einen Glanzwert im Alphakanal? */
  get reflects(): boolean { return !!this.rtReflectA; }

  /** Shader der Szene für den jetzigen Stand der Lampen übersetzen. */
  compileScene(scene: Scene, camera: Camera): Promise<unknown> {
    const r = this.renderer, before = r.getRenderTarget();
    r.setRenderTarget(this.rtScene); // das Ziel bestimmt Farbraum und Tonwerte und damit den Shader
    const ready = r.compileAsync(scene, camera);
    r.setRenderTarget(before);
    return ready;
  }

  /** Shader der Szene und aller benutzten Bildstufen vorab übersetzen. Wartet, bis die Grafikkarte fertig ist. */
  async prepare(scene: Scene, camera: Camera): Promise<void> {
    const r = this.renderer, jobs: Promise<unknown>[] = [];
    jobs.push(this.compileScene(scene, camera));
    r.setRenderTarget(this.rtScene);
    const quad = (m: ShaderMaterial): void => { this.quad.material = m; jobs.push(r.compileAsync(this.quadScene, this.quadCamera)); };
    if (this.rtAoA) quad(this.ao);
    if (this.rtHazeA) quad(this.haze);
    if (this.rtReflectA) quad(this.reflect);
    if (this.rtMix) quad(this.mix);
    quad(this.lag);
    quad(this.meter);
    if (this.rtBloomA) quad(this.bright);
    if (this.rtBloomA || this.rtAoA) quad(this.blur);
    r.setRenderTarget(null);
    quad(this.tape);
    await Promise.all(jobs);
  }

  render(scene: Scene, camera: Camera, target: WebGLRenderTarget | null = null, haze: HazeInput | null = null): void {
    const r = this.renderer;
    r.setRenderTarget(this.rtScene);
    r.clear();
    r.render(scene, camera);

    if (this.rtAoA && this.rtAoB) {
      const cam = camera as PerspectiveCamera;
      const u = this.ao.uniforms, m = cam.projectionMatrix.elements;
      u.tDepth.value = this.rtScene.depthTexture;
      u.uTexel.value.set(1 / this.inner.x, 1 / this.inner.y);
      u.uProj.value.set(1 / m[0], 1 / m[5]);
      u.uClip.value.set(cam.near, cam.far);
      this.pass(this.ao, this.rtAoB);
      this.blur.uniforms.tColor.value = this.rtAoB.texture;
      this.blur.uniforms.uDir.value.set(1 / this.rtAoB.width, 0);
      this.pass(this.blur, this.rtAoA);
      this.blur.uniforms.tColor.value = this.rtAoA.texture;
      this.blur.uniforms.uDir.value.set(0, 1 / this.rtAoB.height);
      this.pass(this.blur, this.rtAoB);
      this.tape.uniforms.tAo.value = this.rtAoB.texture;
    }

    if (this.rtMix) this.compose(camera as PerspectiveCamera, haze);

    // Belichtung messen, das Ergebnis vom letzten Bild ist der Ausgangswert
    const lit = (this.rtMix ?? this.rtScene).texture;
    this.meter.uniforms.tColor.value = lit;
    this.meter.uniforms.tPrev.value = this.rtMeterA.texture;
    this.pass(this.meter, this.rtMeterB);
    [this.rtMeterA, this.rtMeterB] = [this.rtMeterB, this.rtMeterA];
    this.tape.uniforms.tMeter.value = this.rtMeterA.texture;

    if (this.rtBloomA && this.rtBloomB) {
      const tx = 1 / this.rtBloomA.width;
      const ty = 1 / this.rtBloomA.height;
      this.bright.uniforms.tColor.value = lit;
      this.bright.uniforms.uTexel.value.set(1 / this.inner.x, 1 / this.inner.y);
      this.pass(this.bright, this.rtBloomA);
      let source = this.rtBloomA;
      if (this.rtLagA && this.rtLagB) {
        this.lag.uniforms.tColor.value = this.rtBloomA.texture;
        this.lag.uniforms.tPrev.value = this.rtLagA.texture;
        this.pass(this.lag, this.rtLagB);
        [this.rtLagA, this.rtLagB] = [this.rtLagB, this.rtLagA];
        source = this.rtLagA;
      }
      for (const spread of [1, 2.2]) {
        this.blur.uniforms.tColor.value = source.texture;
        source = this.rtBloomA;
        this.blur.uniforms.uDir.value.set(tx * spread, 0);
        this.pass(this.blur, this.rtBloomB);
        this.blur.uniforms.tColor.value = this.rtBloomB.texture;
        this.blur.uniforms.uDir.value.set(0, ty * spread);
        this.pass(this.blur, this.rtBloomA);
      }
      if (this.rtHaloA && this.rtHaloB) {
        this.blur.uniforms.tColor.value = this.rtBloomA.texture;
        this.blur.uniforms.uDir.value.set(1 / this.rtHaloA.width, 0);
        this.pass(this.blur, this.rtHaloB);
        this.blur.uniforms.tColor.value = this.rtHaloB.texture;
        this.blur.uniforms.uDir.value.set(0, 1 / this.rtHaloA.height);
        this.pass(this.blur, this.rtHaloA);
        this.soften(this.rtHaloA, this.rtHaloB, 2);
      }
    }
    this.pass(this.tape, target);
  }

  /** Spiegelung und Dunst rechnen, weichzeichnen und auf die Szene legen. */
  private compose(cam: PerspectiveCamera, haze: HazeInput | null): void {
    const m = cam.projectionMatrix.elements, depth = this.rtScene.depthTexture;
    if (this.rtReflectA && this.rtReflectB) {
      const u = this.reflect.uniforms;
      u.tColor.value = this.rtScene.texture;
      u.tDepth.value = depth;
      u.uProj.value.set(1 / m[0], 1 / m[5]);
      u.uClip.value.set(cam.near, cam.far);
      u.uUp.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse);
      this.pass(this.reflect, this.rtReflectA);
      this.soften(this.rtReflectA, this.rtReflectB, 1);
      this.mix.uniforms.tReflect.value = this.rtReflectA.texture;
    }
    if (this.rtHazeA && this.rtHazeB) {
      const u = this.haze.uniforms, torch = haze?.torch ?? null, density = haze?.density ?? 0;
      u.tDepth.value = depth;
      u.uTime.value = this.tape.uniforms.uTime.value % 600;
      u.uProj.value.set(1 / m[0], 1 / m[5]);
      u.uClip.value.set(cam.near, cam.far);
      u.uCamWorld.value.copy(cam.matrixWorld);
      u.uDensity.value = density;
      u.uTorchColor.value.setScalar(0);
      const map = torch?.castShadow ? torch.shadow.map?.depthTexture ?? null : null;
      u.uHasShadow.value = map ? 1 : 0;
      u.tShadow.value = map;
      if (torch && torch.intensity > 0) {
        const c = torch.color, k = torch.intensity * 0.0022;
        u.uTorchColor.value.set(c.r * k, c.g * k, c.b * k);
        u.uTorchCone.value.set(Math.cos(torch.angle * 0.975), Math.cos(torch.angle * 0.263));
        u.uTorchPos.value.setFromMatrixPosition(torch.matrixWorld);
        u.uTorchDir.value.setFromMatrixPosition(torch.target.matrixWorld).sub(u.uTorchPos.value).normalize();
        u.uShadowMat.value.copy(torch.shadow.matrix);
      }
      const sun = haze?.sun ?? null, sunMap = sun?.castShadow ? sun.shadow.map?.depthTexture ?? null : null;
      u.tSunShadow.value = sunMap;
      u.uSunColor.value.setScalar(0);
      if (sun && sunMap) {
        const c = sun.color, k = sun.intensity * haze!.sunDensity * SUN_HAZE;
        u.uSunColor.value.set(c.r * k, c.g * k * 0.94, c.b * k * 0.8);
        u.uSunDir.value.copy(sun.position).sub(sun.target.position).normalize();
        u.uSunMat.value.copy(sun.shadow.matrix);
      }
      for (let i = 0; i < 4; i++) {
        const l = haze?.lamps[i]?.light, g = u.uGlow.value[i] as Vector4;
        if (!l) { g.w = 0; continue; }
        const p = this.tmp.copy(l.position).applyMatrix4(cam.matrixWorldInverse), c = l.color;
        g.set(p.x, p.y, p.z, 3.2);
        const k = l.intensity * density * 0.0008;
        (u.uGlowColor.value[i] as Vector3).set(c.r * k, c.g * k, c.b * k);
      }
      this.pass(this.haze, this.rtHazeA);
      this.soften(this.rtHazeA, this.rtHazeB, 1.2);
      this.mix.uniforms.tHaze.value = this.rtHazeA.texture;
    }
    this.mix.uniforms.tColor.value = this.rtScene.texture;
    this.pass(this.mix, this.rtMix);
  }

  /** Weichzeichnen in beiden Richtungen, Ergebnis wieder in a. */
  private soften(a: WebGLRenderTarget, b: WebGLRenderTarget, spread: number): void {
    const u = this.blur.uniforms;
    u.tColor.value = a.texture;
    u.uDir.value.set(spread / a.width, 0);
    this.pass(this.blur, b);
    u.tColor.value = b.texture;
    u.uDir.value.set(0, spread / a.height);
    this.pass(this.blur, a);
  }

  dispose(): void {
    this.disposeTargets();
    this.haze.dispose();
    this.reflect.dispose();
    this.mix.dispose();
    this.bright.dispose();
    this.lag.dispose();
    this.meter.dispose();
    this.ao.dispose();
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
