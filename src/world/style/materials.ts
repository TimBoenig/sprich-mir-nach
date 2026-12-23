import {
  Color,
  Vector3,
  DoubleSide,
  ShaderChunk,
  FrontSide,
  MeshStandardMaterial,
  ShaderMaterial,
  type IUniform,
  type Side,
  type Texture,
} from 'three';
import type { DecayParams } from './decay';
import { FIGUR_LOCH, figurShader, hautShader } from './figurShader';
import type { ColorName, Palette } from './palette';
import { disposeTextures, paintTexture, PATTERN_SCALE, type PatternName } from './textures';

export type { PatternName } from './textures';

export interface MaterialSpec {
  /** Grundfarbe als Palettenname. */
  color: ColorName;
  /** Gemaltes Muster, Standard `none` (leicht gesprenkelte Fläche). */
  pattern?: PatternName;
  /** Zweite Farbe des Musters, Standard `ink`. */
  patternColor?: ColorName;
  /** Größe einer Musterwiederholung in Metern. Standard je Muster passend. */
  patternScale?: number;
  /** Muster hängt am Objekt statt an der Welt. Für alles, was sich bewegt. */
  patternInObjectSpace?: boolean;
  /** Wie anfällig die Fläche für Schmutz ist, 0 nie, 1 normal, 2 stark. */
  grime?: number;
  /** 0 spiegelnd glatt, 1 stumpf. Standard 0.85. Glatte Böden glänzen im Taschenlicht. */
  roughness?: number;
  metalness?: number;
  /** Relief aus dem gemalten Muster (Fugen, Dielen, Teppich): 0 glatt, 1 normal. */
  bump?: number;
  /** Selbstleuchten als Palettenname (Leuchtflächen, Aufnahme-Lampen). */
  emissive?: ColorName;
  emissiveIntensity?: number;
  /** Selbstleuchten stirbt mit dem Hauslicht (Deckenleuchten). */
  dimWithLamps?: boolean;
  /** 0 bis 1. Unter 1 wird die Fläche durchsichtig. */
  opacity?: number;
  doubleSided?: boolean;
  /** Harte Facetten statt weicher Rundung. */
  flat?: boolean;
  /** Rußschatten in Menschenform zulassen (nur senkrechte Flächen). An bei den Wand-Vorlagen. */
  ghosts?: boolean;
  /** Bleiches Randlicht 0 bis 1, damit der Umriss auch im Dunkeln steht (Rohlinge). */
  rim?: number;
  /** Eigenes Bild (Schild, Plakat, Türschild) statt eines gemalten Musters. Liegt nach den UVs der Geometrie. */
  map?: Texture;
  /** Bild einer Figur: Der Alphakanal trägt Löcher und Glanz (figurShader.ts). */
  figur?: boolean;
  /** Nur noch aus Rücksicht auf alten Code vorhanden, ohne Wirkung. */
  patternStrength?: number;
  noJitter?: boolean;
}

export const MATERIAL_PRESETS = {
  wall: { color: 'cream', pattern: 'wallpaper', patternColor: 'orange', ghosts: true },
  wallAccent: { color: 'petrol', grime: 1.2, ghosts: true },
  /** Holzverkleidung für die untere Wandhälfte. */
  wainscot: { color: 'wood', pattern: 'panel', patternColor: 'black', roughness: 0.6 },
  floor: { color: 'wood', pattern: 'planks', patternColor: 'black', roughness: 0.5 },
  carpet: { color: 'orange', pattern: 'carpet', grime: 1.4, roughness: 1 },
  /** Linoleum im Schachbrett, glänzt. */
  lino: { color: 'cream', pattern: 'checker', patternColor: 'petrol', roughness: 0.32, grime: 1.2 },
  tiles: { color: 'white', pattern: 'tiles', patternColor: 'petrol', roughness: 0.25, grime: 1.5 },
  ceiling: { color: 'white', pattern: 'ceiling', patternColor: 'clay', grime: 0.8 },
  /** Möbelholz: Nussbaumfurnier. `woodQuer` hat die Maserung waagerecht (Platten, Zargen, Schubladen). */
  wood: { color: 'wood', pattern: 'furnier', patternInObjectSpace: true, roughness: 0.5, grime: 0.7, bump: 0.3 },
  woodQuer: { color: 'wood', pattern: 'furnierquer', patternInObjectSpace: true, roughness: 0.45, grime: 0.7, bump: 0.3 },
  trim: { color: 'brown', roughness: 0.5, grime: 0.5 },
  metal: { color: 'sky', roughness: 0.3, metalness: 0.7, grime: 0.6 },
  plastic: { color: 'cream', roughness: 0.45, grime: 0.5 },
  fabric: { color: 'orange', pattern: 'dots', patternColor: 'brown', patternInObjectSpace: true, roughness: 1 },
  plant: { color: 'mint', grime: 0.3, roughness: 0.7 },
  glass: { color: 'sky', opacity: 0.3, roughness: 0.08, grime: 0.6 },
  prop: { color: 'sun', grime: 0.5, patternInObjectSpace: true, roughness: 0.6 },
  /** Interaktives und später Gefahr: Aufnahme-Rot, leuchtet selbst. */
  danger: { color: 'coral', grime: 0, emissive: 'coral', emissiveIntensity: 2.5 },
  /** Leuchtfläche einer Deckenlampe. Stirbt mit dem Hauslicht. */
  glow: { color: 'white', grime: 0, emissive: 'cream', emissiveIntensity: 2.4, dimWithLamps: true },
  /** Haut der Rohlinge: glatt, bleich, mit Randlicht. */
  rohling: { color: 'clay', grime: 0.1, roughness: 0.55, patternInObjectSpace: true },
  /** Dunkle Kleidung der Rohlinge. */
  cloth: { color: 'cloth', grime: 0, roughness: 1, patternInObjectSpace: true },
} satisfies Record<string, MaterialSpec>;

export type PresetName = keyof typeof MATERIAL_PRESETS;

export interface SharedMaterialUniforms {
  uSbTime: IUniform<number>;
  uSbGrime: IUniform<number>;
  uSbGrimeColor: IUniform<Color>;
  uSbPatternWarp: IUniform<number>;
  uSbGhosts: IUniform<number>;
  /** 1, solange die Nachbearbeitung den Glanz im Alphakanal braucht (Spiegelungen). */
  uSbGloss: IUniform<number>;
  /** Streulicht der Taschenlampe: Fleck, den sie trifft, und was er zurück in den Raum wirft (lights.ts). */
  uSbBouncePos: IUniform<Vector3>;
  uSbBounceColor: IUniform<Color>;
  /** 0 bis 1: Wie wenig das Taschenlicht von einer Figur zeigt (figurShader.ts). */
  uSbScheu: IUniform<number>;
  /** Nässe unter freiem Himmel, 0 trocken bis 1. */
  uSbRain: IUniform<number>;
}

interface Managed {
  material: MeshStandardMaterial;
  spec: MaterialSpec;
}

const NOISE_GLSL = /* glsl */ `
float sbHash3(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float sbNoise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(sbHash3(i), sbHash3(i + vec3(1, 0, 0)), f.x),
        mix(sbHash3(i + vec3(0, 1, 0)), sbHash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(sbHash3(i + vec3(0, 0, 1)), sbHash3(i + vec3(1, 0, 1)), f.x),
        mix(sbHash3(i + vec3(0, 1, 1)), sbHash3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float sbFbm3(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 3; i++) {
    s += a * sbNoise3(p);
    p = p * 2.03 + vec3(11.3, 4.7, 7.1);
    a *= 0.5;
  }
  return s / 0.875;
}
`;


const VERTEX_PARS = /* glsl */ `
varying vec3 vSbWorldPos;
varying vec3 vSbObjPos;
varying vec3 vSbWorldNormal;
varying vec3 vSbObjNormal;
`;

const VERTEX_MAIN = /* glsl */ `
{
  vec4 sbWorld = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    sbWorld = batchingMatrix * sbWorld;
  #endif
  #ifdef USE_INSTANCING
    sbWorld = instanceMatrix * sbWorld;
  #endif
  sbWorld = modelMatrix * sbWorld;
  vSbWorldPos = sbWorld.xyz;
  vSbObjPos = transformed;
  vSbWorldNormal = inverseTransformDirection(transformedNormal, viewMatrix);
  vSbObjNormal = objectNormal;
}
`;

const FRAGMENT_PARS = /* glsl */ `
uniform float uSbTime;
uniform float uSbGrime;
uniform vec3 uSbGrimeColor;
uniform float uSbPatternWarp;
uniform float uSbPatternScale;
uniform float uSbGrimeAmount;
uniform float uSbGhosts;
uniform float uSbGhostAmount;
uniform float uSbRim;
uniform float uSbBump;
uniform float uSbWet;
uniform float uSbRain;
uniform float uSbGloss;
uniform float uSbWear;
uniform vec3 uSbBouncePos;
uniform vec3 uSbBounceColor;
varying vec3 vSbWorldPos;
varying vec3 vSbObjPos;
varying vec3 vSbWorldNormal;
varying vec3 vSbObjNormal;
${NOISE_GLSL}
`;

/** Ersetzt die normale Textur-Abfrage: Die Textur wird aus der Lage im Raum aufgelegt, Geometrie braucht keine UVs. */
const FRAGMENT_MAP = /* glsl */ `
float sbHeight = 0.0;
float sbDamp = 0.0;
float sbPolish = 1.0;
float sbWallness = 1.0 - abs(normalize(vSbWorldNormal).y);
#if defined( USE_MAP ) && defined( SB_PATTERN_UV )
  diffuseColor *= texture2D(map, vMapUv);
#elif defined( USE_MAP )
{
  #ifdef SB_PATTERN_OBJECT
    vec3 sbP = vSbObjPos;
    vec3 sbA = abs(normalize(vSbObjNormal));
  #else
    vec3 sbP = vSbWorldPos;
    vec3 sbA = abs(normalize(vSbWorldNormal));
  #endif
  vec2 sbUv = sbA.y > 0.7 ? sbP.xz : (sbA.x > sbA.z ? sbP.zy : sbP.xy);
  sbUv /= uSbPatternScale;
  if (uSbPatternWarp > 0.0) {
    vec3 wp = sbP * 0.9;
    sbUv += (vec2(sbNoise3(wp), sbNoise3(wp + 31.7)) - 0.5) * uSbPatternWarp;
  }
  vec4 sbTex = texture2D(map, sbUv);
  sbHeight = dot(sbTex.rgb, vec3(0.3, 0.6, 0.1));
  diffuseColor *= sbTex;
}
#endif
{
  // Gebrauch: Flächen sind nie gleichmäßig. Große helle und dunkle Zonen, Glanz mal blank, mal stumpf, oben vergilbt vom Rauch.
  if (uSbWear > 0.0) {
    float broad = sbNoise3(vSbWorldPos * 0.62 + 3.1);
    float mid = sbNoise3(vSbWorldPos * vec3(2.6, 1.5, 2.6) + 17.0);
    diffuseColor.rgb *= 1.0 + (broad * 0.62 + mid * 0.38 - 0.5) * 0.42 * uSbWear;
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.70, 0.52), smoothstep(1.5, 2.9, vSbWorldPos.y + broad * 0.5 - 0.25) * 0.55 * sbWallness * uSbWear);
    sbPolish = 1.0 + (mid * 0.55 + broad * 0.45 - 0.5) * 0.9 * uSbWear;
  }
  float sbG = uSbGrime * uSbGrimeAmount;
  if (sbG > 0.001) {
    vec3 gp = vSbWorldPos;
    float blotch = sbFbm3(gp * 1.15);
    float drip = sbFbm3(vec3(gp.x * 3.2, gp.y * 0.32, gp.z * 3.2) + 5.0);
    float fine = sbNoise3(gp * 9.0);
    float base = mix(blotch, drip, 0.45 * sbWallness) * 0.85 + fine * 0.15;
    // Schmutz kriecht vom Boden und von der Decke
    float low = exp(-max(gp.y, 0.0) * 1.3) * 0.3 + smoothstep(1.9, 2.9, gp.y) * 0.16;
    float g = smoothstep(1.02 - sbG * 0.75, 1.12 - sbG * 0.42, base + low * min(sbG * 1.6, 1.0) + sbG * 0.3);
    vec3 dirty = diffuseColor.rgb * mix(0.6, 0.4, sbG) + uSbGrimeColor * 0.5;
    diffuseColor.rgb = mix(diffuseColor.rgb, dirty, g * min(sbG * 1.25, 1.0) * 0.9);
    // Feuchte Stellen auf dem Boden: glänzen im Taschenlicht
    sbDamp = uSbWet * smoothstep(0.45, 0.62, blotch) * smoothstep(0.25, 0.7, sbG) * (1.0 - sbWallness);
    diffuseColor.rgb *= 1.0 - 0.45 * sbDamp;
  }
  // Regen: Vor dem Haus (z > 6,2) und im Innenhof wird der Boden dunkel, in den Senken stehen Pfützen
  if (uSbRain > 0.001 && vSbWorldPos.y > -0.3 && (vSbWorldPos.z > 6.22 || (vSbWorldPos.x > 10.68 && vSbWorldPos.x < 13.05 && vSbWorldPos.z > -4.25 && vSbWorldPos.z < -0.15))) {
    float up = smoothstep(0.7, 0.95, normalize(vSbWorldNormal).y);
    float pool = smoothstep(0.5, 0.62, sbNoise3(vSbWorldPos * 0.95 + 41.0) * 0.8 + sbNoise3(vSbWorldPos * 3.1) * 0.2);
    diffuseColor.rgb *= 1.0 - uSbRain * mix(0.22, 0.38, up);
    sbDamp = max(sbDamp, uSbRain * up * mix(0.42, 1.0, pool) * max(uSbWet, 0.25));
  }
  // Rußschatten: als hätte hier lange jemand gestanden
  float sbGh = uSbGhosts * uSbGhostAmount;
  if (sbGh > 0.001 && sbWallness > 0.7) {
    vec3 wn = abs(normalize(vSbWorldNormal));
    float along = wn.x > wn.z ? vSbWorldPos.z : vSbWorldPos.x;
    float cell = floor(along / 3.4);
    float h1 = sbHash3(vec3(cell, 7.0, wn.x > wn.z ? 1.0 : 2.0));
    if (h1 < 0.55) {
      float h2 = sbHash3(vec3(cell, 13.0, 5.0));
      vec2 q = vec2(along - (cell + 0.3 + 0.4 * h2) * 3.4, vSbWorldPos.y) / (0.98 + 0.22 * h2);
      float n = sbFbm3(vSbWorldPos * 5.0) - 0.5;
      float head = length(q - vec2(0.02, 1.7)) - 0.12;
      vec2 tb = abs(q - vec2(0.0, 1.14)) - vec2(0.12, 0.3);
      float torso = length(max(tb, 0.0)) + min(max(tb.x, tb.y), 0.0) - 0.09;
      vec2 lb = abs(q - vec2(0.0, 0.4)) - vec2(0.1, 0.44);
      float legs = length(max(lb, 0.0)) + min(max(lb.x, lb.y), 0.0) - 0.05;
      vec2 ab = abs(vec2(abs(q.x) - 0.27, q.y - 0.92)) - vec2(0.015, 0.46);
      float arms = length(max(ab, 0.0)) + min(max(ab.x, ab.y), 0.0) - 0.035;
      float d = min(min(head, torso), min(legs, arms)) + n * 0.09;
      float m = smoothstep(0.06, -0.03, d);
      // Schlieren laufen nach unten aus
      m = max(m, 0.45 * smoothstep(0.16, 0.0, abs(q.x) + n * 0.1) * smoothstep(0.9, 0.0, q.y));
      diffuseColor.rgb *= mix(1.0, 0.07, m * min(1.0, sbGh * (0.8 + h1)));
    }
  }
}
`;

const RIM_MAIN = /* glsl */ `
if (uSbBounceColor.g > 0.0005) {
  vec3 sbL = uSbBouncePos - vSbWorldPos;
  float sbD2 = dot(sbL, sbL);
  float sbN = dot(normalize(vSbWorldNormal) * faceDirection, sbL / sqrt(sbD2 + 1e-4));
  totalEmissiveRadiance += diffuseColor.rgb * uSbBounceColor * (0.22 + 0.78 * max(sbN, 0.0)) / (0.9 + sbD2) * smoothstep(0.1, 1.8, sbD2); // der Fleck selbst wird nicht heller
}
if (uSbRim > 0.0) {
  float sbFres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
  totalEmissiveRadiance += diffuseColor.rgb * sbFres * uSbRim;
}
`;

/**
 * Taschenlicht aus der Nähe: Mit echtem Abfall wäre eine Wand in einem Meter Abstand ein weißer Fleck ohne Muster. Ab vier Metern
 * bleibt es, wie es war, davor steigt es nur noch sanft. Erkannt wird die Lampe am Abfall von genau 1 (lights.ts), alle anderen Lampen haben mehr.
 */
const TORCH_FALLOFF_FROM = 'float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );';
const LIGHTS_PARS = ShaderChunk.lights_pars_begin.replace(
  TORCH_FALLOFF_FROM,
  'float distanceFalloff = decayExponent == 1.0 ? 1.75 / ( lightDistance + 3.0 ) * mix( 0.3, 1.0, smoothstep( 0.2, 2.4, lightDistance ) ) : 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );\n#ifdef SB_FIGUR\nif (decayExponent == 1.0) sbFackel = lightDistance;\n#endif',
);

/**
 * Glanz im Zaum: Ein Glanzpunkt darf aufblitzen, aber nicht als weißer Klecks stehen bleiben. Dazu spiegelt Metall Decke und Boden
 * des Raums, sonst ist es schwarz mit weißen Strichen.
 */
const SPECULAR_MAIN = /* glsl */ `
{
  #if NUM_HEMI_LIGHTS > 0
    vec3 sbR = reflect(-geometryViewDir, normal);
    float sbStreak = 0.75 + 0.5 * sbNoise3(vec3(sbR.x * 3.0, sbR.y * 7.0, sbR.z * 3.0) + vSbWorldPos * 0.35);
    reflectedLight.indirectSpecular += material.specularColorBlended * metalnessFactor * getHemisphereLightIrradiance(hemisphereLights[0], sbR) * RECIPROCAL_PI * sbStreak * 1.5;
  #endif
  float sbPeak = max(reflectedLight.directSpecular.r, max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b));
  reflectedLight.directSpecular /= 1.0 + sbPeak * 1.4;
}
`;

/** Glanz waagerechter Flächen für die Spiegelungen in post.ts: 1 minus Glanz im Alphakanal. */
const GLOSS_MAIN = /* glsl */ `
#ifdef OPAQUE
if (uSbGloss > 0.5) {
  float sbUp = smoothstep(0.9, 0.98, normalize(vSbWorldNormal).y);
  float sbShine = smoothstep(0.62, 0.2, roughnessFactor) * (0.55 + 0.45 * smoothstep(0.1, 0.5, sbHeight));
  gl_FragColor.a = 1.0 - sbUp * clamp(max(sbShine * 0.75, sbDamp), 0.0, 1.0);
}
#endif
`;

/** Relief: Helligkeit der Textur als Höhe, wie eine Bump-Map, aber ohne zweite Texturabfrage. */
const BUMP_MAIN = /* glsl */ `
if (uSbBump > 0.0) {
  vec3 sbSx = normalize(dFdx(-vViewPosition)), sbSy = normalize(dFdy(-vViewPosition));
  vec2 sbDh = vec2(dFdx(sbHeight), dFdy(sbHeight)) * uSbBump * (1.0 - sbDamp);
  vec3 sbR1 = cross(sbSy, normal), sbR2 = cross(normal, sbSx);
  float sbDet = dot(sbSx, sbR1) * faceDirection;
  normal = normalize(abs(sbDet) * normal - sign(sbDet) * (sbDh.x * sbR1 + sbDh.y * sbR2));
}
`;

const WHITE = new Color(1, 1, 1);
const FADED = new Color(0.62, 0.64, 0.64);

/** Fabrik und Verwaltung aller Flächen. Alles, was hier entsteht, kippt mit `decay`. */
export class StyleMaterials {
  readonly uniforms: SharedMaterialUniforms;
  private readonly managed = new Set<Managed>();
  private readonly presets = new Map<PresetName, MeshStandardMaterial>();
  private readonly screens = new Set<ShaderMaterial>();
  private readonly screenShared = { uTime: { value: 0 }, uDecay: { value: 0 }, uTape: { value: 0 } };
  private lampLevel = 1;

  constructor(
    private readonly palette: Palette,
  ) {
    this.uniforms = {
      uSbTime: { value: 0 },
      uSbGrime: { value: 0 },
      uSbGrimeColor: { value: new Color('#17130f') },
      uSbPatternWarp: { value: 0 },
      uSbGhosts: { value: 0 },
      uSbGloss: { value: 0 },
      uSbBouncePos: { value: new Vector3() },
      uSbBounceColor: { value: new Color(0, 0, 0) },
      uSbScheu: { value: 0 },
      uSbRain: { value: 0 },
    };
  }

  /** Eine der fertigen Vorlagen. Wird einmal gebaut und geteilt. */
  get(name: PresetName): MeshStandardMaterial {
    let m = this.presets.get(name);
    if (!m) {
      const spec: MaterialSpec | undefined = MATERIAL_PRESETS[name];
      if (!spec) throw new Error(`Unbekannte Materialvorlage: ${String(name)}`);
      m = this.make(spec);
      m.name = `style:${name}`;
      this.presets.set(name, m);
    }
    return m;
  }

  /** Eine eigene Fläche. `dispose()` am Ergebnis meldet sie wieder ab. */
  make(spec: MaterialSpec): MeshStandardMaterial {
    const opacity = spec.opacity ?? 1;
    const side: Side = spec.doubleSided ? DoubleSide : FrontSide;
    const pattern = spec.pattern ?? 'none';
    const material = new MeshStandardMaterial({
      map: spec.map ?? paintTexture(pattern, this.palette.cssAt0(spec.color), this.palette.cssAt0(spec.patternColor ?? 'ink')),
      roughness: spec.roughness ?? 0.85,
      metalness: spec.metalness ?? 0,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
      side,
      flatShading: spec.flat ?? false,
      alphaTest: spec.figur && opacity >= 1 ? FIGUR_LOCH : 0,
    });
    if (spec.emissive) {
      material.emissive.copy(this.palette.at(spec.emissive, 0));
      material.emissiveIntensity = spec.emissiveIntensity ?? 1;
    }
    if (spec.patternInObjectSpace) material.defines = { ...(material.defines ?? {}), SB_PATTERN_OBJECT: '' };
    if (spec.figur) material.defines = { ...(material.defines ?? {}), SB_FIGUR: '' };
    if (spec.map) material.defines = { ...(material.defines ?? {}), SB_PATTERN_UV: '' };

    const own = {
      uSbPatternScale: { value: spec.patternScale ?? PATTERN_SCALE[pattern] },
      uSbGrimeAmount: { value: spec.grime ?? 1 },
      uSbGhostAmount: { value: spec.ghosts ? 1 : 0 },
      uSbRim: { value: spec.rim ?? 0 },
      uSbBump: { value: spec.map ? 0 : (spec.bump ?? 1) * 1.6 },
      // Nur feste Flächen im Raum. An beweglichen Dingen würden die Zonen beim Tragen wandern.
      uSbWear: { value: spec.patternInObjectSpace || spec.map || spec.emissive || opacity < 1 ? 0 : 1 },
      uSbWet: { value: spec.patternInObjectSpace || spec.map || pattern === 'carpet' || pattern === 'rasen' || pattern === 'hecke' ? 0 : 1 },
    };
    const shared = this.uniforms;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared, own);
      if (spec.figur) (opacity < 1 ? hautShader : figurShader)(shader);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_MAIN}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAGMENT_PARS}`)
        .replace('#include <map_fragment>', FRAGMENT_MAP)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(clamp(roughnessFactor * sbPolish, 0.2, 1.0), 0.22, sbDamp);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BUMP_MAIN}`)
        .replace('#include <lights_pars_begin>', LIGHTS_PARS)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${SPECULAR_MAIN}`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${GLOSS_MAIN}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${RIM_MAIN}`);
    };
    material.customProgramCacheKey = () => `band79:${spec.patternInObjectSpace ? 1 : 0}:${spec.map ? 1 : 0}${spec.figur ? (opacity < 1 ? ':haut' : ':figur') : ''}`;

    const entry: Managed = { material, spec };
    this.managed.add(entry);
    material.addEventListener('dispose', () => this.managed.delete(entry));
    this.applyDecay(entry, 0);
    return material;
  }

  /**
   * Fläche für Röhrenmonitore: Bildzeilen, leichte Wölbung, Bandrauschen.
   * Nimmt jede Textur, auch eine `VideoTexture` mit dem Webcam-Bild.
   */
  makeScreen(map: Texture | null, options: { tint?: ColorName; brightness?: number; mirror?: boolean } = {}): ShaderMaterial {
    const material = new ShaderMaterial({
      uniforms: {
        ...this.screenShared,
        tMap: { value: map },
        uHasMap: { value: map ? 1 : 0 },
        uTint: { value: this.palette.at(options.tint ?? 'white', 0) },
        uBrightness: { value: options.brightness ?? 1.25 },
        uMirror: { value: options.mirror ? 1 : 0 },
        /** 0 normal, 1 nur Rauschen. Für Störungen pro Bildschirm. */
        uStatic: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tMap;
        uniform float uHasMap, uTime, uDecay, uTape, uBrightness, uMirror, uStatic;
        uniform vec3 uTint;
        varying vec2 vUv;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec2 uv = vUv;
          if (uMirror > 0.5) uv.x = 1.0 - uv.x;
          vec2 c = uv - 0.5;
          uv = 0.5 + c * (1.0 + 0.12 * dot(c, c));
          float line = floor(uv.y * 120.0);
          float t = floor(uTime * 30.0);
          float tear = step(1.0 - uTape * 0.25, h(vec2(line * 0.07, t))) * (h(vec2(line, t)) - 0.5) * 0.2 * uTape;
          float roll = fract(uTime * 0.21);
          float bar = smoothstep(0.06, 0.0, abs(uv.y - roll)) * uTape;
          uv.x += tear + bar * 0.03 * sin(uv.y * 300.0);
          vec3 col = vec3(0.04, 0.05, 0.05);
          if (uHasMap > 0.5) col = texture2D(tMap, uv).rgb;
          float l = dot(col, vec3(0.3, 0.6, 0.1));
          col = mix(col, vec3(l), uDecay * 0.85);
          float noise = h(uv * vec2(320.0, 240.0) + t);
          col = mix(col, vec3(noise), clamp(uStatic + uDecay * 0.12 + bar * 0.5, 0.0, 1.0));
          col *= 0.82 + 0.18 * sin(uv.y * 120.0 * 6.2832);
          col *= uTint * uBrightness;
          col *= smoothstep(0.75, 0.45, length(c * vec2(1.0, 1.1)));
          vec2 e = abs(c) * 2.0;
          col *= 1.0 - smoothstep(0.96, 1.0, max(e.x, e.y));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    material.name = 'style:screen';
    this.screens.add(material);
    material.addEventListener('dispose', () => this.screens.delete(material));
    return material;
  }

  /** Vom Stil pro Bild aufgerufen. `lampLevel` ist die Helligkeit des Hauslichts 0 bis 1. */
  update(time: number, params: DecayParams, paletteChanged: boolean, tape: number): void {
    const u = this.uniforms;
    u.uSbTime.value = time;
    u.uSbGrime.value = params.grime;
    u.uSbPatternWarp.value = params.patternWarp;
    u.uSbGhosts.value = params.ghosts;
    this.screenShared.uTime.value = time;
    this.screenShared.uDecay.value = this.palette.decay;
    this.screenShared.uTape.value = Math.min(1, params.tape * 0.5 + tape);
    if (!paletteChanged && this.lampLevel === params.lamp) return;
    this.lampLevel = params.lamp;
    for (const entry of this.managed) this.applyDecay(entry, params.fade);
  }

  dispose(): void {
    for (const { material } of [...this.managed]) material.dispose();
    for (const s of [...this.screens]) s.dispose();
    this.presets.clear();
    disposeTextures();
  }

  private applyDecay({ material, spec }: Managed, fade: number): void {
    // Die Farbe steckt in der Textur. Mit dem Verfall vergraut die Fläche nur.
    material.color.copy(WHITE).lerp(FADED, fade);
    if (spec.emissive) {
      const base = spec.emissiveIntensity ?? 1;
      material.emissiveIntensity = spec.dimWithLamps ? base * this.lampLevel : base;
    }
  }
}
