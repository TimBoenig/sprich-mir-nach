import * as THREE from 'three';
import { ART } from './mesher';
import { LAMPS } from './plan';

/**
 * Material der Kulisse: ein Lambert-Material für alles. Die Oberfläche je Eckpunkt (`art`, mesher.ts) wählt ein gerechnetes Muster:
 * Dachpfannen, Klinker, Putz, Asphalt, Lack, Laub. In der Ferne blenden die Muster aus, bevor sie flimmern.
 * Dazu Regen (dunkel, spiegelnde Laternen), Dunst und im Lack der gespiegelte Himmel.
 */
export interface KulissenUniforms {
  uWet: { value: number }; uHaze: { value: number }; uHazeColor: { value: THREE.Color }; uSky: { value: THREE.Color }; uZenit: { value: THREE.Color };
  /** Wie hell sich Himmel in Lack und Glas spiegelt. */
  uSpiegel: { value: number }; uHeads: { value: THREE.Vector4[] };
}
const is = (n: number): string => `abs(vArt - ${n.toFixed(1)}) < 0.5`;

export const RAUSCHEN = /* glsl */ `
float kh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float kn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(kh(i), kh(i + vec2(1, 0)), f.x), mix(kh(i + vec2(0, 1)), kh(i + vec2(1, 1)), f.x), f.y);
}`;

const MUSTER = /* glsl */ `
vec3 kN = normalize(vUp);
#ifndef USE_INSTANCING
{
  // Waagerechte Lage auf der Fläche (Fassaden stehen nach den Himmelsrichtungen) und Höhe, bei Dächern entlang der Schräge
  float quer = abs(kN.x) > abs(kN.z) ? vFar.z : vFar.x;
  float flach = max(length(kN.xz), 0.05);
  vec2 w = vec2(quer, vFar.y / flach), b = abs(kN.y) > 0.7 ? vFar.xz : vec2(quer, vFar.y);
  float px = length(fwidth(vFar)); // Größe eines Bildpunkts in Metern
  #define FERN(s) (1.0 - smoothstep(0.25, 0.9, px / (s)))
  float grob = kn(b * 0.7), fein = kn(b * 9.0);
  vec3 c = diffuseColor.rgb;
  if (${is(ART.pfanne)}) {
    // Dachpfannen: jede Reihe wirft einen Schatten auf die nächste, jede Pfanne ist ein bisschen anders gebrannt, Moos in den Senken
    vec2 q = vec2(w.x / 0.23, w.y / 0.33), id = floor(q), f = fract(q);
    float k = FERN(0.3);
    c *= mix(1.0, (0.78 + 0.44 * kh(id)) * (0.72 + 0.42 * sin(f.x * 3.14159)) * (0.62 + 0.45 * smoothstep(1.0, 0.72, f.y)), k);
    c = mix(c, vec3(0.16, 0.19, 0.08), smoothstep(0.56, 0.8, kn(w * vec2(0.55, 0.9) + 3.7) * 0.8 + kn(w * 3.1) * 0.2) * 0.38);
    c *= 0.88 + 0.24 * grob;
  } else if (${is(ART.klinker)}) {
    vec2 q = vec2(w.x / 0.25, vFar.y / 0.083); q.x += 0.5 * mod(floor(q.y), 2.0);
    vec2 id = floor(q), f = fract(q);
    float k = FERN(0.12), fuge = max(smoothstep(0.07, 0.02, f.x), smoothstep(0.2, 0.08, f.y)), t = kh(id);
    vec3 stein = c * (0.72 + 0.5 * t); stein = mix(stein, stein * vec3(0.55, 0.5, 0.62), step(0.86, t));
    c = mix(c * 0.98, mix(stein, c * 0.62 + vec3(0.05, 0.045, 0.04), fuge * 0.8), k) * (0.86 + 0.28 * grob);
  } else if (${is(ART.putz)}) {
    // Rauputz mit Regenläufern unter der Traufe und Spritzwasser am Sockel
    float lauf = kn(vec2(w.x * 5.5, vFar.y * 0.45)) * smoothstep(0.3, 2.6, vFar.y);
    c *= 0.9 + 0.13 * grob + 0.12 * (fein - 0.5) * FERN(0.15);
    c *= 1.0 - 0.13 * smoothstep(0.5, 0.95, lauf) - 0.3 * exp(-max(vFar.y, 0.0) * 2.4) * (0.5 + fein * 0.5);
  } else if (${is(ART.asphalt)}) {
    // Gewalzter Teer: hellere Fahrspuren, Risse mit Teer vergossen, Ölflecken
    float korn = kh(floor(vFar.xz * 38.0)), spur = 0.5 + 0.5 * cos((vFar.z - 13.75) / 3.5 * 6.2832 * 2.0);
    c *= 0.82 + 0.2 * grob + 0.1 * spur + (korn - 0.5) * 0.34 * FERN(0.05);
    float riss = abs(kn(vFar.xz * 0.42 + 9.0) - 0.5) + abs(kn(vFar.xz * 2.7) - 0.5) * 0.09;
    c *= 1.0 - 0.5 * smoothstep(0.016, 0.004, riss) * FERN(0.12);
    c *= 1.0 - 0.32 * smoothstep(0.7, 0.86, kn(vec2(vFar.x * 0.5, vFar.z * 1.4) + 21.0));
  } else if (${is(ART.hecke)}) {
    vec2 q = b * 11.0; float blatt = kn(q) * 0.55 + kn(q * 2.3 + 5.0) * 0.45;
    c *= mix(0.9, 0.35 + 1.25 * blatt, FERN(0.12)) * (0.78 + 0.44 * kn(b * 1.7)) * (0.62 + 0.38 * smoothstep(0.0, 0.7, vFar.y));
  } else if (${is(ART.holz)}) {
    float q = w.x / 0.14, f = fract(q), id = floor(q);
    c *= mix(1.0, (0.76 + 0.44 * kh(vec2(id, 3.0))) * (1.0 - 0.6 * step(f, 0.09)) * (0.86 + 0.26 * kn(vec2(w.x * 60.0, vFar.y * 2.4 + id * 7.0))), FERN(0.14)) * (0.88 + 0.22 * grob);
  } else if (${is(ART.rippen)}) {
    float f = fract(vFar.y / 0.13);
    c *= mix(1.0, 0.72 + 0.4 * smoothstep(0.0, 0.3, f) - 0.2 * smoothstep(0.75, 1.0, f), FERN(0.1)) * (0.9 + 0.18 * grob);
  } else if (${is(ART.platten)}) {
    vec2 q = vFar.xz / 0.5, id = floor(q), f = abs(fract(q) - 0.5);
    c *= mix(1.0, (0.84 + 0.28 * kh(id)) * (1.0 - 0.5 * step(0.47, max(f.x, f.y))), FERN(0.1)) * (0.86 + 0.24 * grob + 0.12 * (fein - 0.5));
  } else if (${is(ART.kies)}) {
    // Bekiestes Flachdach: Körner, Bahnen, Laub und Pfützenränder
    c *= mix(1.0, 0.72 + 0.56 * kh(floor(vFar.xz * 26.0)), FERN(0.06)) * (0.78 + 0.4 * grob);
    c *= 1.0 - 0.3 * smoothstep(0.62, 0.72, kn(vFar.xz * 0.45 + 13.0)) - 0.18 * step(fract(vFar.x / 1.05), 0.05) * FERN(0.1);
  } else if (${is(ART.beton)}) {
    c *= 0.86 + 0.2 * grob + 0.14 * (fein - 0.5) * FERN(0.12);
    c *= 1.0 - 0.3 * smoothstep(0.58, 0.85, kn(vec2(w.x * 2.6, vFar.y * 0.3) + 4.0)) * step(abs(kN.y), 0.5);
  } else if (${is(ART.acker)}) {
    c *= mix(1.0, 0.78 + 0.4 * smoothstep(0.2, 0.8, abs(fract(vFar.x / 1.1 + kn(vFar.xz * 0.05)) - 0.5) * 2.0), FERN(0.9)) * (0.84 + 0.32 * kn(vFar.xz * 0.09));
  } else if (${is(ART.wald)}) {
    // Waldrand in der Ferne: Kronen als dunkle und helle Tupfen, unten Schatten
    float a = atan(vFar.z - 5.0, vFar.x - 5.0) * 95.0;
    c *= 0.66 + 0.6 * kn(vec2(a * 0.6, vFar.y * 0.55)) * smoothstep(0.0, 9.0, vFar.y + 3.0) + 0.16 * kn(vec2(a * 2.0, vFar.y * 1.6));
  } else c *= 0.93 + 0.14 * grob;
  diffuseColor.rgb = c;
}
#endif`;

const SPIEGEL = /* glsl */ `
vec3 ray = vFar - cameraPosition;
float lackig = ${is(ART.lack)} ? 1.0 : ${is(ART.chrom)} ? 2.0 : ${is(ART.glas)} ? 3.0 : 0.0;
#ifdef USE_INSTANCING
lackig = 0.0;
#endif
if (lackig > 0.0) {
  // Himmel oben, dunkler Horizont, Straße unten: die eine Linie, an der man Autolack erkennt
  vec3 v = normalize(ray), r = reflect(v, kN);
  float linie = smoothstep(-0.04, 0.05, r.y - 0.05 * (kn(vec2(atan(r.x, r.z) * 7.0, 2.0)) - 0.2)), fres = pow(1.0 - clamp(-dot(v, kN), 0.0, 1.0), 4.0);
  vec3 welt = mix(vec3(0.05, 0.05, 0.055), mix(uSky, uZenit, smoothstep(0.1, 0.8, r.y)), linie) * uSpiegel;
  float s = pow(max(dot(r, normalize(vec3(-6.0, 14.0, 5.0))), 0.0), 90.0) * uSpiegel;
  if (lackig < 1.5) outgoingLight = outgoingLight * 0.92 + welt * (0.07 + 0.55 * fres) + vec3(1.0, 0.93, 0.78) * s * 0.55;
  else if (lackig < 2.5) outgoingLight = outgoingLight * 0.45 + welt * 0.6 + vec3(s * 0.8);
  else outgoingLight = outgoingLight * 0.5 + welt * (0.22 + 0.7 * fres) + vec3(s * 0.6);
  for (int i = 0; i < ${LAMPS.length}; i++) { vec3 l = normalize(uHeads[i].xyz - vFar); outgoingLight += vec3(1.0, 0.58, 0.26) * uHeads[i].w * pow(max(dot(r, l), 0.0), 60.0) * 0.8; }
}
// Laternenlicht auf Hauswänden, Autos und Hecken, damit die Kegel nicht in der Luft hängen
for (int i = 0; i < ${LAMPS.length}; i++) {
  vec3 l = uHeads[i].xyz - vFar; float d = length(l);
  outgoingLight += diffuseColor.rgb * vec3(1.0, 0.56, 0.24) * uHeads[i].w * max(dot(kN, l / d) * 0.8 + 0.2, 0.0) * smoothstep(11.5, 3.0, d) * 1.1 * smoothstep(0.1, 0.55, l.y / d);
}
float ground = step(0.9, vUp.y) * step(vFar.y, 0.05) * uWet;
outgoingLight *= 1.0 - 0.35 * uWet * step(0.3, vUp.y) - 0.2 * ground;
if (ground > 0.01) {
  vec3 r = normalize(vec3(ray.x, -ray.y, ray.z));
  float lache = 0.45 + 0.9 * smoothstep(0.42, 0.7, kn(vFar.xz * 0.55 + 31.0));
  outgoingLight += uSky * ground * lache * 0.5 * pow(1.0 - r.y, 4.0);
  for (int i = 0; i < ${LAMPS.length}; i++) {
    vec3 l = normalize(uHeads[i].xyz - vFar);
    // Senkrecht verwischt: So stehen Lichter in nassem Asphalt
    float side = abs(l.x * r.z - l.z * r.x) / max(0.05, length(l.xz) * length(r.xz)) + (kn(vFar.xz * 6.0) - 0.5) * 0.05, up = l.y - r.y;
    outgoingLight += vec3(1.0, 0.55, 0.22) * uHeads[i].w * ground * lache * 0.55 * exp(-side * side * 260.0 - up * up * 7.0) * step(0.0, dot(l.xz, r.xz));
  }
}
outgoingLight = mix(outgoingLight, uHazeColor, uHaze * (1.0 - exp(-max(0.0, length(ray) - 30.0) * 0.012)));
#include <opaque_fragment>`;

/** `geteilt`: Regler eines anderen Kulissenmaterials mitbenutzen, dann ändern sich beide zusammen. */
export function kulissenMaterial(geteilt?: KulissenUniforms): { mat: THREE.MeshLambertMaterial; uniforms: KulissenUniforms } {
  const uniforms: KulissenUniforms = geteilt ?? {
    uWet: { value: 0 }, uHaze: { value: 0 }, uHazeColor: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uZenit: { value: new THREE.Color() }, uSpiegel: { value: 1 },
    uHeads: { value: LAMPS.map((l) => new THREE.Vector4(l.x, 6.8, l.z + l.dir * 2.25, 0)) },
  };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFar, vUp;\nvarying float vArt;\n#ifndef USE_INSTANCING\nattribute float art;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvFar = (instanceMatrix * vec4(position, 1.0)).xyz;\nvArt = 0.0;\n#else\nvFar = position;\nvArt = art;\n#endif\nvUp = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFar, vUp;
        varying float vArt;
        uniform float uWet, uHaze, uSpiegel;
        uniform vec3 uHazeColor, uSky, uZenit;
        uniform vec4 uHeads[${LAMPS.length}];
        ${RAUSCHEN}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${MUSTER}`)
      .replace('#include <opaque_fragment>', SPIEGEL);
  };
  return { mat, uniforms };
}

/**
 * Fensterscheiben und alles, was leuchtet. Farbe pro Eckpunkt wie bisher; auf Scheiben (`scheibe`: Lage und Zufallszahl) liegen
 * Gardinen, eine Topfpflanze oder Lampe dahinter und am Tag der gespiegelte Himmel.
 */
export function scheibenMaterial(uniforms: KulissenUniforms): { mat: THREE.MeshBasicMaterial; uTag: { value: number } } {
  const uTag = { value: 1 }, mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTag, uSky: uniforms.uSky, uZenit: uniforms.uZenit });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 scheibe;\nvarying vec3 vScheibe;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvScheibe = scheibe;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vScheibe;
      uniform float uTag;
      uniform vec3 uSky, uZenit;
      ${RAUSCHEN}`).replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      if (vScheibe.z >= 0.0) {
        vec2 q = vScheibe.xy; float s = vScheibe.z;
        float rand = abs(q.x - 0.5) * 2.0, weit = 0.45 + 0.4 * fract(s * 7.3);
        float falte = 0.72 + 0.28 * sin(q.x * (46.0 + 20.0 * fract(s * 3.1)) + sin(q.y * 5.0) * 0.6);
        float gardine = smoothstep(weit - 0.03 + (1.0 - q.y) * 0.1, weit + (1.0 - q.y) * 0.1, rand);
        float store = step(0.5, fract(s * 11.7)) * smoothstep(0.62, 0.64, q.y); // Scheibengardine oben
        float stoff = max(gardine, store);
        // Hinter der Gardine: eine Stehlampe oder ein Gummibaum
        vec2 g = vec2((q.x - 0.3 - 0.4 * fract(s * 5.9)) * 1.25, q.y);
        float blatt = smoothstep(0.02, 0.0, length((g - vec2(0.0, 0.34)) * vec2(1.0, 0.62)) - 0.13 - 0.05 * sin(atan(g.x, g.y - 0.3) * 7.0)) * step(fract(s * 17.3), 0.55) * (1.0 - stoff);
        float schein = exp(-dot(g - vec2(0.1, 0.62), g - vec2(0.1, 0.62)) * 6.0);
        diffuseColor.rgb *= mix(0.62 + 0.75 * schein, falte * 0.95 + 0.12, stoff) * (1.0 - 0.85 * blatt) * (0.75 + 0.25 * smoothstep(0.0, 0.2, q.y));
        if (uTag > 0.0) {
          vec3 stoffTag = mix(vec3(0.62, 0.58, 0.48), vec3(0.5, 0.36, 0.2), step(0.72, fract(s * 23.0))) * falte;
          float streif = smoothstep(0.32, 0.36, fract(q.x * 0.6 + q.y * 0.45 + s)) * smoothstep(0.62, 0.58, fract(q.x * 0.6 + q.y * 0.45 + s));
          diffuseColor.rgb = mix(diffuseColor.rgb, stoffTag * 0.75 * uTag, stoff * 0.75);
          diffuseColor.rgb += mix(uSky, uZenit, 0.4 + 0.6 * q.y) * uTag * (0.1 + 0.16 * q.y + 0.05 * streif);
        }
      }`);
  };
  return { mat, uTag };
}
