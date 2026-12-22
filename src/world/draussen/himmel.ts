import * as THREE from 'three';
import { Mesher } from './mesher';

/** Himmelskuppel: Farbverlauf pro Eckpunkt, dazu im Shader Wolken, Sonne, Mond, Sterne und Blitz. Zieht mit der Kamera mit. */
export const SKY = {
  day: { horizon: '#D6DDC4', mid: '#8FBDCB', zenith: '#4C8AAE', cloudTop: '#EFE8D4', cloudLow: '#A9B7B8' },
  sick: { horizon: '#B9BCA4', mid: '#98A596', zenith: '#7C8B86', cloudTop: '#B4B4A2', cloudLow: '#8E9486' },
  night: { horizon: '#2C3B4A', mid: '#121A24', zenith: '#05070B', cloudTop: '#222D38', cloudLow: '#0C1118' },
  storm: { horizon: '#A3ADAC', mid: '#76848A', zenith: '#566268', cloudTop: '#87939A', cloudLow: '#4C565C' },
  stormNight: { horizon: '#263340', mid: '#141C26', zenith: '#080B10', cloudTop: '#2A3643', cloudLow: '#0B0F15' },
  dawn: { horizon: '#E2543A', mid: '#8E3F3A', zenith: '#1E1A2A', cloudTop: '#3A2230', cloudLow: '#C0502F' },
};
export type SkyKey = keyof typeof SKY.day;

const GLSL = /* glsl */ `
varying vec3 vSky;
uniform vec3 uTop, uLow;
uniform float uDrift, uCover, uFlash, uBolt, uFlashAngle, uTagSonne, uMond, uRot;
float ch(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(ch(i), ch(i + vec2(1, 0)), f.x), mix(ch(i + vec2(0, 1)), ch(i + vec2(1, 1)), f.x), f.y);
}
float cf(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * cn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return s;
}
const vec3 MOND = vec3(0.5876, 0.3216, 0.7422);
const vec3 SONNE = vec3(-0.3741, 0.8729, 0.3118);
// Blitz: Der Himmel leuchtet um den Einschlag auf, bei nahen Schlägen steht ein gezackter Ast darin
vec3 flashed(vec3 c, vec3 d) {
  if (uFlash < 0.001) return c;
  float a = atan(d.z, d.x) - uFlashAngle;
  a -= 6.28318 * floor(a / 6.28318 + 0.5);
  c += vec3(0.50, 0.62, 0.85) * uFlash * (0.05 + 0.34 * exp(-a * a * 2.2 - d.y * 1.2));
  if (uBolt > 0.001) {
    float y = d.y * 9.0, s = uFlashAngle * 31.0;
    float x = a + (cn(vec2(y, s)) - 0.5) * 0.22 + (cn(vec2(y * 4.0, s + 9.0)) - 0.5) * 0.07;
    float b = a + (cn(vec2(y, s)) - 0.5) * 0.22 + (0.42 - d.y) * 0.45 + (cn(vec2(y * 5.0, s + 3.0)) - 0.5) * 0.08;
    float main = 0.0022 / (abs(x) + 0.0016), arm = 0.0011 / (abs(b) + 0.0016) * step(0.16, d.y) * smoothstep(0.42, 0.40, d.y);
    c += vec3(0.85, 0.92, 1.0) * uBolt * 2.0 * (main + arm) * smoothstep(0.62, 0.5, d.y) * step(0.0, d.y);
  }
  return c;
}
vec3 cloudy(vec3 sky) {
  vec3 d = normalize(vSky);
  if (uTagSonne > 0.0) sky += vec3(1.0, 0.86, 0.6) * uTagSonne * (0.22 * pow(max(dot(d, SONNE), 0.0), 5.0) + 0.7 * pow(max(dot(d, SONNE), 0.0), 320.0));
  float nah = 0.0, scheibe = 0.0;
  if (uMond > 0.0) {
    // Sterne: ein Punkt je Zelle, wenige hell, sie flimmern nicht (das tut schon das Band)
    vec2 g = vec2(atan(d.z, d.x) * 46.0, asin(clamp(d.y, -1.0, 1.0)) * 50.0), id = floor(g);
    float h = ch(id), hell = step(0.86, h) * (0.25 + 0.75 * step(0.975, h));
    vec2 o = fract(g) - vec2(0.25 + 0.5 * ch(id + 3.1), 0.25 + 0.5 * ch(id + 8.7));
    sky += vec3(0.72, 0.8, 0.95) * hell * smoothstep(0.13, 0.02, length(o * vec2(cos(asin(clamp(d.y, -1.0, 1.0))), 1.0))) * smoothstep(0.06, 0.3, d.y) * 0.55 * uMond;
    nah = max(dot(d, MOND), 0.0);
    float r = acos(min(nah, 1.0)) / 0.034;
    vec3 seit = normalize(cross(MOND, vec3(0.0, 1.0, 0.0))); vec2 m = vec2(dot(d, seit), dot(d, cross(seit, MOND))) / 0.034;
    float meer = smoothstep(0.42, 0.66, cf(m * 1.3 + 4.0));
    scheibe = smoothstep(1.0, 0.93, r);
    sky = mix(sky, vec3(0.80, 0.80, 0.70) * (1.0 - 0.42 * meer) * (0.72 + 0.28 * sqrt(max(0.0, 1.0 - r * r))), scheibe * uMond);
    sky += vec3(0.42, 0.50, 0.56) * uMond * (0.24 * pow(nah, 160.0) + 0.09 * pow(nah, 14.0)) * (1.0 - scheibe);
  }
  if (uRot > 0.0) {
    // Morgenrot wie auf dem Schild des Studios: große Scheibe am Horizont, von Dunststreifen zerschnitten
    vec3 S = normalize(vec3(0.86, 0.075, -0.5)); float r = acos(clamp(dot(d, S), -1.0, 1.0)) / 0.125;
    float streif = smoothstep(0.32, 0.4, abs(fract(d.y * 34.0) - 0.5) + d.y * 1.5);
    sky += vec3(0.9, 0.34, 0.12) * uRot * (0.55 * exp(-r * r * 0.12) + 0.0);
    sky = mix(sky, vec3(1.0, 0.62, 0.26), smoothstep(1.0, 0.97, r) * streif * uRot);
  }
  if (d.y < 0.01) return flashed(sky, d);
  vec2 p = d.xz / (d.y + 0.16) * 1.25 + vec2(uDrift, uDrift * 0.4);
  float n = cf(p) + 0.12 * (cn(p * 0.5) - 0.5);
  float m = smoothstep(1.0 - uCover - 0.06, 1.0 - uCover + 0.15, n);
  // Unterseite dichter Wolken dunkler, zur Sonne hin leuchtet der Rand
  float weiter = cf(p + vec2(-0.10, 0.09)), thick = smoothstep(1.0 - uCover + 0.0, 1.0 - uCover + 0.28, weiter);
  vec3 wolke = mix(uTop, uLow, thick) * (1.0 + 0.5 * clamp((n - weiter) * 2.6, -0.4, 0.6));
  wolke += vec3(0.42, 0.48, 0.50) * uMond * pow(nah, 22.0) * (0.75 - 0.5 * thick);
  return flashed(mix(sky, wolke, m * 0.94 * smoothstep(0.01, 0.14, d.y) * (1.0 - 0.25 * scheibe)), d);
}`;

export interface HimmelUniforms { uTop: { value: THREE.Color }; uLow: { value: THREE.Color }; uDrift: { value: number }; uCover: { value: number }; uFlash: { value: number }; uBolt: { value: number }; uFlashAngle: { value: number }; uTagSonne: { value: number }; uMond: { value: number }; uRot: { value: number } }

export function himmel(): { geo: THREE.BufferGeometry; mat: THREE.MeshBasicMaterial; uniforms: HimmelUniforms; faerben(hor: THREE.Color, mid: THREE.Color, zen: THREE.Color, dawn: boolean): void } {
  const m = new Mesher();
  m.add(new THREE.SphereGeometry(175, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), '#000', { flip: true });
  const geo = m.build();
  const uniforms: HimmelUniforms = { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uDrift: { value: 0 }, uCover: { value: 0.5 }, uFlash: { value: 0 }, uBolt: { value: 0 }, uFlashAngle: { value: 0 }, uTagSonne: { value: 1 }, uMond: { value: 0 }, uRot: { value: 0 } };
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, depthTest: false });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSky;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSky = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = cloudy(diffuseColor.rgb);');
  };
  const col = geo.getAttribute('color') as THREE.BufferAttribute, pos = geo.getAttribute('position'), c = new THREE.Color();
  return { geo, mat, uniforms, faerben(hor, mid, zen, dawn) {
    for (let i = 0; i < col.count; i++) {
      const t = Math.max(0, pos.getY(i) / 175);
      if (t < 0.22) c.copy(hor).lerp(mid, t / 0.22); else c.copy(mid).lerp(zen, Math.min(1, (t - 0.22) / 0.55));
      // Morgenrot nur im Osten und Süden kräftig
      if (dawn) c.lerp(zen, 0.45 * (1 - Math.max(0, (pos.getX(i) + pos.getZ(i) * 0.5) / 190)) * 0.6);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  } };
}

/** Lichtkegel der Laternen: weicher Schein in der Luft und ein Lichtfleck am Boden, beides nur Bild, keine Lichtquelle. */
export function laternenlicht(heads: { value: THREE.Vector4[] }): { geo: THREE.BufferGeometry; mat: THREE.ShaderMaterial } {
  const pos: number[] = [], nor: number[] = [], info: number[] = [], n = 26, R = 5.4;
  heads.value.forEach((h, i) => {
    const y = h.y - 0.02;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, b = ((k + 1) / n) * Math.PI * 2;
      const ring = (w: number, u: number): void => { const r = 0.16 + (R * 0.72 - 0.16) * u; pos.push(h.x + Math.cos(w) * r, y * (1 - u) + 0.03 * u, h.z + Math.sin(w) * r); nor.push(Math.cos(w), 0.5, Math.sin(w)); info.push(i, u, 0); };
      ring(a, 0); ring(b, 1); ring(a, 1); ring(a, 0); ring(b, 0); ring(b, 1);
      const fleck = (w: number, u: number): void => { pos.push(h.x + Math.cos(w) * R * u, 0.034, h.z + Math.sin(w) * R * u); nor.push(0, 1, 0); info.push(i, u, 1); };
      fleck(a, 0); fleck(b, 1); fleck(a, 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('info', new THREE.Float32BufferAttribute(info, 3));
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uHeads: heads },
    vertexShader: `attribute vec3 info; varying vec3 vI, vN, vP; varying vec2 vF; uniform vec4 uHeads[${heads.value.length}]; varying float vL;
      void main() { vI = info; vN = normal; vP = position; vec4 h = uHeads[int(info.x + 0.5)]; vL = h.w; vF = position.xz - h.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vI, vN, vP; varying vec2 vF; varying float vL;
      void main() {
        if (vL < 0.004) discard;
        float s;
        if (vI.z > 0.5) { float r = length(vF) / ${R.toFixed(1)}; s = 0.46 * pow(max(0.0, 1.0 - r * r), 1.7); }
        else { float f = abs(dot(normalize(vN), normalize(cameraPosition - vP))); s = 0.075 * pow(f, 2.2) * pow(1.0 - vI.y, 1.3) + 0.16 * exp(-vI.y * 22.0) * f; }
        gl_FragColor = vec4(vec3(0.87, 0.39, 0.11) * s * vL, 1.0);
      }`,
  });
  return { geo, mat };
}
