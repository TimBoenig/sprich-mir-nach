import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ball, cyl, part, put, rbox } from '../build/shapes';
import { registerProp, type PropBuild } from './registry';
import { rng, roomGlow, useEvent } from './rooms2';
import { tr } from '../../i18n/lang';

/**
 * Das Wartezimmer (docs/world.md, „Wartezimmer“): eine Aquariumsäule vom Boden bis zur Decke, darum ein rundes Sofa.
 * Der Schwarm hört zu: Wer spricht, dem malt er ein Lächeln. Nach dem Kippen (params.starr) hängt er reglos im Wasser, alle Nasen
 * zeigen auf den Spieler, und wer spricht oder zu lange hineinsieht, den sieht ein großes Auge an. Es blinzelt nur, wenn er blinzelt,
 * einen Moment später. (Mund und Sonne gehören dem Empfang nebenan.)
 * Wasser, Fische und Lichtnetze sind Shader ohne eigene Lampe. Die Zahl der Lichter bleibt gleich.
 */
const PI = Math.PI, PI2 = PI * 2;
/** Glas: Radius, Unter- und Oberkante. */
export const SAEULE = { r: 0.55, y0: 0.86, y1: 2.4, h: 2.8 };
/** Rundes Sofa: Sitztiefe von innen nach außen, Sitzhöhe. */
export const RUNDSOFA = { innen: 0.74, aussen: 1.12, sitz: 0.46 };
export const SCHWARM = 88;

type U = Record<string, THREE.IUniform>;
type V3 = [number, number, number];

const NETZ = /* glsl */ `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float netz(vec2 p, float t) {
    p += vec2(vn(p * 0.7 + t * 0.21), vn(p * 0.7 + 9.0 - t * 0.17)) * 1.5;
    float a = 1.0 - abs(2.0 * vn(p + vec2(t * 0.23, 0.0)) - 1.0), b = 1.0 - abs(2.0 * vn(p * 1.35 + vec2(3.0, -t * 0.19)) - 1.0);
    return pow(max(a, b), 9.0) * 0.6 + pow(a * b, 5.0);
  }`;

function eigen(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, own = false): THREE.Mesh {
  const m = put(parent, new THREE.Mesh(geo, mat));
  m.userData.ownGeometry = true;
  if (own) m.userData.dispose = () => mat.dispose(); else m.userData.baked = true;
  return m;
}

/** Einfarbiges Teil eines Fischs. `wedel` sagt je Ecke, wie stark sie mit dem Schwanz schlägt. */
function teil(geo: THREE.BufferGeometry, farbe: (x: number, y: number, z: number) => V3, wedel: (x: number, y: number) => number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.getAttribute('position'), c = new Float32Array(p.count * 3), w = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { c.set(farbe(p.getX(i), p.getY(i), p.getZ(i)), i * 3); w[i] = wedel(p.getX(i), p.getY(i)); }
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aWedel', new THREE.BufferAttribute(w, 1));
  return g;
}
/** Flache Flosse aus Punkten in der XY-Ebene. */
function flosse(punkte: [number, number][], drehX = 0): THREE.BufferGeometry {
  const s = new THREE.Shape(punkte.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ShapeGeometry(s);
  if (drehX) g.rotateX(drehX);
  return g;
}
const ORANGE: V3 = [0.95, 0.27, 0.04], HELL: V3 = [0.95, 0.72, 0.42], ROT: V3 = [0.8, 0.12, 0.03], SCHWARZ: V3 = [0.015, 0.012, 0.01];

/** Kleiner Goldfisch, Nase zeigt nach +X, sieben Zentimeter lang. */
function kleinerFisch(): THREE.BufferGeometry {
  const leib = new THREE.SphereGeometry(1, 9, 7); leib.scale(0.034, 0.016, 0.0105);
  const w = (x: number): number => Math.max(0, 0.012 - x) * 0.32;
  return mergeGeometries([
    teil(leib, (_x, y) => (y < -0.005 ? HELL : ORANGE), w),
    teil(flosse([[-0.026, 0], [-0.056, 0.017], [-0.049, 0], [-0.056, -0.017]]), () => ROT, w),
    teil(flosse([[0.008, 0.013], [-0.018, 0.024], [-0.02, 0.01]]), () => ROT, w),
  ])!;
}
/** Herr Schuppe: dreißig Zentimeter, Schleierschwanz, runde Augen ohne Lider. */
function herrSchuppe(): THREE.BufferGeometry {
  const leib = new THREE.SphereGeometry(1, 30, 22), p = leib.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = x < 0 ? 1 - 0.42 * x * x : 1 - 0.1 * x; p.setXYZ(i, x * 0.115, p.getY(i) * 0.074 * k, p.getZ(i) * 0.05 * k); }
  leib.computeVertexNormals();
  const w = (x: number): number => Math.max(0, 0.02 - x) * 0.3;
  const haut = (x: number, y: number): V3 => {
    if (y < -0.034 - x * 0.12) return HELL;
    const schuppe = 0.82 + 0.18 * Math.sin(x * 210) * Math.sin(y * 230);
    return [ORANGE[0] * schuppe, ORANGE[1] * schuppe, ORANGE[2] * schuppe];
  };
  const teile = [
    teil(leib, haut, w),
    // Schleierschwanz aus zwei gespreizten Lappen
    ...[-0.45, 0.45].map((a) => teil(flosse([[-0.095, 0.012], [-0.15, 0.075], [-0.235, 0.098], [-0.2, 0.03], [-0.225, -0.02], [-0.215, -0.085], [-0.15, -0.066], [-0.095, -0.012]], a), (x) => (x < -0.17 ? HELL : ROT), w)),
    teil(flosse([[0.035, 0.066], [0.0, 0.122], [-0.055, 0.116], [-0.075, 0.05]]), (_x, y) => (y > 0.1 ? HELL : ROT), w),
    teil(flosse([[-0.03, -0.056], [-0.065, -0.11], [-0.085, -0.098], [-0.07, -0.045]]), () => ROT, w),
  ];
  for (const s of [-1, 1]) {
    const seite = flosse([[0.04, -0.02], [0.012, -0.066], [-0.022, -0.07], [0.012, -0.018]]); seite.rotateX(s * -0.75); seite.translate(0, 0, s * 0.03);
    const auge = new THREE.SphereGeometry(0.021, 14, 10); auge.translate(0.074, 0.02, s * 0.033);
    const pupille = new THREE.SphereGeometry(0.0135, 12, 8); pupille.translate(0.082, 0.021, s * 0.0425);
    teile.push(teil(seite, () => ROT, () => 0.004), teil(auge, () => [1.15, 1.0, 0.7], () => 0), teil(pupille, () => SCHWARZ, () => 0));
  }
  const mund = new THREE.TorusGeometry(0.0105, 0.0055, 7, 14); mund.rotateY(PI / 2); mund.translate(0.112, -0.012, 0);
  const schlund = new THREE.CircleGeometry(0.0105, 12); schlund.rotateY(PI / 2); schlund.translate(0.1135, -0.012, 0);
  teile.push(teil(mund, () => HELL, () => 0), teil(schlund, () => SCHWARZ, () => 0));
  return mergeGeometries(teile)!;
}
/** Grund mit Wasserpflanzen in der Strömung. Statt eines Schatzes liegt ein Studiomikrofon im Sand, daraus steigen die Blasen. */
function grund(rnd: () => number, starr: boolean): THREE.BufferGeometry {
  const teile: THREE.BufferGeometry[] = [], ruhig = (): number => 0, sand = new THREE.SphereGeometry(SAEULE.r - 0.01, 30, 5, 0, PI2, 0, PI / 2);
  sand.scale(1, 0.13, 1); sand.translate(0, SAEULE.y0, 0);
  teile.push(teil(sand, (x, _y, z) => { const k = (starr ? 0.42 : 0.8) + 0.2 * Math.sin(x * 34 + Math.sin(z * 21) * 1.4); return [0.62 * k, 0.45 * k, 0.24 * k]; }, ruhig));
  for (let i = 0; i < 18; i++) {
    const a = rnd() * PI2, r = 0.12 + rnd() * 0.36, s = 0.025 + rnd() * 0.05, g = new THREE.SphereGeometry(s, 8, 6), c: V3 = i % 3 ? [0.32, 0.29, 0.25] : [0.5, 0.2, 0.09];
    g.scale(1, 0.6, 1); g.translate(Math.cos(a) * r, SAEULE.y0 + 0.07, Math.sin(a) * r); teile.push(teil(g, () => c, ruhig));
  }
  const lage = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.35, 0.4, 0.7)).setPosition(-0.2, SAEULE.y0 + 0.17, 0.18);
  for (const [g, c] of [[new THREE.CylinderGeometry(0.034, 0.024, 0.19, 14), [0.05, 0.05, 0.055]], [new THREE.SphereGeometry(0.055, 16, 12).translate(0, 0.13, 0), [0.62, 0.64, 0.6]], [new THREE.CylinderGeometry(0.057, 0.057, 0.014, 16).translate(0, 0.11, 0), [0.8, 0.5, 0.12]]] as [THREE.BufferGeometry, V3][]) teile.push(teil(g.applyMatrix4(lage), () => c, ruhig));
  for (let i = 0; i < 26; i++) {
    const a = rnd() * PI2, r = 0.14 + rnd() * 0.3, h = 0.25 + rnd() * rnd() * 0.95, b = 0.022 + rnd() * 0.022, g = new THREE.PlaneGeometry(b, h, 1, 9), p = g.getAttribute('position'), neig = (rnd() - 0.5) * 0.16;
    for (let k = 0; k < p.count; k++) { const v = p.getY(k) / h + 0.5; p.setXYZ(k, p.getX(k) * (1 - v * v * 0.85) + neig * v * v, v * h, Math.sin(v * 7 + i) * 0.014); }
    g.computeVertexNormals(); g.rotateY(rnd() * PI); g.translate(Math.cos(a) * r, SAEULE.y0 + 0.05, Math.sin(a) * r);
    const rot = i % 6 === 0;
    teile.push(teil(g, (_x, y) => { const v = (y - SAEULE.y0) / 1.1; return rot ? [0.42 + v * 0.3, 0.06, 0.07] : [0.05 + v * 0.16, 0.24 + v * 0.3, 0.06 + v * 0.03]; }, (_x, y) => (y - SAEULE.y0) ** 2 * 0.07));
  }
  return mergeGeometries(teile)!;
}

/** Alles, was im Wasser schwimmt oder wächst: Licht von oben, nach hinten hin vom Wasser verschluckt. */
function wasserMaterial(u: U, schlag: THREE.IUniform): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...u, uSchlag: schlag }, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 color; attribute float aWedel; uniform float uTime, uSchlag; uniform vec3 uMitte; varying vec3 vC, vN, vW; varying float vTief;
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = modelMatrix * instanceMatrix;
        #endif
        vec3 p = position; float ph = m[3].y * 31.0 + m[0].x * 0.6;
        p.z += sin(uTime * uSchlag + p.x * 26.0 + p.y * 3.0 + ph) * aWedel;
        vec4 w = m * vec4(p, 1.0);
        vec2 hin = normalize(cameraPosition.xz - uMitte.xz);
        vTief = clamp(0.5 - dot(w.xz - uMitte.xz, hin) / 1.05, 0.0, 1.0);
        vC = color; vN = normalize(mat3(m) * normal); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLicht, uStarr; varying vec3 vC, vN, vW; varying float vTief; ${NETZ}
      void main() {
        vec3 n = normalize(vN), hin = normalize(cameraPosition - vW);
        if (dot(n, hin) < 0.0) n = -n;
        float oben = 0.42 + 0.58 * clamp(n.y * 0.6 + 0.5, 0.0, 1.0), vorn = 0.45 + 0.55 * max(0.0, dot(n, hin));
        vec3 c = vC * oben * vorn * (1.15 + 0.7 * netz(vW.xz * 7.0 + vW.y * 2.0, uTime));
        c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.95, 1.1, 0.8), uStarr * 0.62);
        c = mix(c, mix(vec3(0.02, 0.34, 0.36), vec3(0.03, 0.09, 0.05), uStarr), vTief * 0.62);
        gl_FragColor = vec4(c * uLicht, 1.0);
      }`,
  });
}

/** Ein Fisch des Schwarms: Bahn im Kreis und der Platz, an dem er starr im Wasser hängt. */
interface Fisch { a: number; r: number; y: number; v: number; ph: number; gruppe: number; p: THREE.Vector3; d: THREE.Vector3 }

/** Platz von Fisch i im Bild, x nach rechts, y nach oben (Meter). offen: wie weit das Auge auf ist. */
export function bildPlatz(i: number, n: number, form: 'laecheln' | 'auge', offen = 1): { x: number; y: number; dx: number; dy: number } {
  if (form === 'auge') {
    const lid = Math.round(n * 0.5), iris = Math.round(n * 0.29), hoch = (x: number): number => 0.225 * offen * Math.max(0, 1 - (x / 0.43) ** 2) ** 0.8;
    if (i < lid) {
      const oben = i % 2 === 0, x = -0.43 + 0.86 * ((Math.floor(i / 2) + 0.5) / Math.ceil(lid / 2)), y = hoch(x);
      return { x, y: oben ? y : -y * 0.86, dx: 1, dy: (oben ? -1 : 0.86) * x * offen * 2.2 };
    }
    const aussen = i < lid + iris, k = aussen ? (i - lid) / iris : (i - lid - iris) / (n - lid - iris), a = k * PI2, q = aussen ? 0.165 : k * 5 % 1 < 0.4 ? 0.03 : 0.062;
    const x = Math.cos(a) * q, y = Math.sin(a) * q, h = hoch(x);
    return { x, y: Math.max(-h * 0.86, Math.min(h, y)), dx: -Math.sin(a), dy: Math.cos(a) * offen };
  }
  const kreis = Math.round(n * 0.54), augen = Math.round(n * 0.18), mund = n - kreis - augen;
  if (i < kreis) { const a = (i / kreis) * PI2; return { x: Math.cos(a) * 0.38, y: Math.sin(a) * 0.38, dx: -Math.sin(a), dy: Math.cos(a) }; }
  if (i < kreis + augen) { const k = i - kreis, s = k % 2 ? 1 : -1, a = (Math.floor(k / 2) / Math.ceil(augen / 2)) * PI2; return { x: s * 0.14 + Math.cos(a) * 0.03, y: 0.1 + Math.sin(a) * 0.052, dx: -Math.sin(a), dy: Math.cos(a) }; }
  const a = PI * (1.14 + 0.72 * ((i - kreis - augen) / Math.max(1, mund - 1)));
  return { x: Math.cos(a) * 0.235, y: Math.sin(a) * 0.235 + 0.02, dx: -Math.sin(a), dy: Math.cos(a) };
}

registerProp('aquarium', (b) => {
  /**
   * Aquariumsäule mit Herrn Schuppe, der nie blinzelt, und einem Schwarm. Ursprung am Boden in der Mitte. params: starr (nach dem Kippen).
   * anchors.fisch. api: stare(an), setFishVisible(an), setLevel(Pegel 0..1, verteilt GameWorld), form() (was der Schwarm gerade zeigt), offen() (Lid des Auges 0..1).
   */
  const { r: R, y0: Y0, y1: Y1, h: H } = SAEULE, starr = b.p('starr', false), rnd = rng(b.id), mitte = new THREE.Vector3();
  const holz = b.m({ color: 'wood', pattern: 'panel', patternColor: 'black', roughness: 0.5 } as never), messing = b.m({ color: 'sun', roughness: 0.42, metalness: 0.6, grime: 0.8 } as never), dunkel = b.m({ color: 'black', roughness: 0.6 } as never);
  put(b.group, cyl(R + 0.05, R + 0.05, Y0 - 0.02, holz, 40), 0, (Y0 - 0.02) / 2, 0);
  put(b.group, cyl(R + 0.09, R + 0.03, 0.1, dunkel, 40), 0, Y1 + 0.05, 0); put(b.group, cyl(R + 0.09, R + 0.09, H - Y1 - 0.1, holz, 40), 0, (H + Y1 + 0.1) / 2, 0);
  for (const [y, h, d] of [[Y0 - 0.005, 0.022, 0.056], [Y1 + 0.1, 0.018, 0.1], [H - 0.03, 0.018, 0.1]] as const) put(b.group, cyl(R + d, R + d, h, messing, 40), 0, y, 0);
  for (const w of [-PI / 2, PI / 2]) put(b.group, b.sign(tr('Bitte sprechen.\nDie Fische hören gern zu.'), { width: 0.74, aspect: 4.6 }), Math.sin(w) * (R + 0.105), Y1 + 0.235, Math.cos(w) * (R + 0.105), 0, w);

  const u = { uTime: { value: 0 }, uLicht: { value: 1 }, uStarr: { value: starr ? 1 : 0 }, uMitte: { value: mitte } } satisfies U;
  const wasser = put(b.group, part('wasser'));
  // Rückwand des Wassers: leuchtet von oben, Lichtbahnen wandern
  const hinten = new THREE.CylinderGeometry(R - 0.004, R - 0.004, Y1 - Y0, 48, 1, true);
  eigen(wasser, hinten, new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; varying float vV; void main() { vP = position; vV = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uLicht, uStarr; varying vec3 vP; varying float vV; ${NETZ}
      void main() {
        vec3 heil = mix(vec3(0.0, 0.10, 0.17), vec3(0.05, 0.50, 0.50), smoothstep(0.0, 1.0, vV)), tot = mix(vec3(0.004, 0.018, 0.012), vec3(0.055, 0.15, 0.075), vV * vV);
        vec3 c = mix(heil, tot, uStarr);
        vec2 q = normalize(vP.xz);
        float bahn = vn(q * 5.0 + vec2(vP.y * 0.5, uTime * 0.12)) * vn(q * 11.0 - vec2(uTime * 0.16, vP.y * 0.8));
        c *= 0.62 + 1.7 * bahn * vV;
        c += mix(vec3(0.10, 0.42, 0.36), vec3(0.03, 0.06, 0.02), uStarr) * netz(q * 4.0 + vec2(vP.y * 2.6), uTime * 0.8) * (0.22 + 0.5 * vV);
        c += mix(vec3(0.5, 0.9, 0.75), vec3(0.06, 0.12, 0.05), uStarr) * smoothstep(0.9, 1.0, vV) * 0.55;
        c = mix(c, c * (0.6 + 0.5 * vn(vP.xy * 5.0 + uTime * 0.05)), uStarr);
        gl_FragColor = vec4(c * uLicht, 1.0);
      }`,
  }), true).position.y = (Y0 + Y1) / 2;

  const glas = eigen(wasser, new THREE.CylinderGeometry(R, R, Y1 - Y0, 48, 1, true), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vN, vV3; varying float vV; void main() { vV = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV3 = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: /* glsl */ `
      uniform float uLicht, uStarr; varying vec3 vN, vV3; varying float vV;
      void main() {
        vec3 n = normalize(vN), v = normalize(vV3); float rand = pow(1.0 - max(0.0, dot(n, v)), 2.4);
        float seite = dot(n, normalize(cross(vec3(0.0, 1.0, 0.0), v)));
        float glanz = (smoothstep(0.045, 0.0, abs(seite + 0.66)) + 0.45 * smoothstep(0.018, 0.0, abs(seite + 0.55)) + 0.3 * smoothstep(0.03, 0.0, abs(seite - 0.74))) * smoothstep(0.02, 0.14, vV) * smoothstep(0.99, 0.86, vV);
        vec3 c = mix(vec3(0.10, 0.50, 0.50), vec3(0.05, 0.10, 0.06), uStarr) * uLicht + vec3(0.75, 0.95, 0.9) * glanz * (0.25 + 0.4 * uLicht);
        gl_FragColor = vec4(c, clamp(0.05 + rand * 0.6 + glanz * 0.4, 0.0, 0.85));
      }`,
  }), true);
  glas.position.y = (Y0 + Y1) / 2; glas.renderOrder = 5;

  // Lichtnetze an Decke und Boden rund um die Säule
  for (const [y, dreh, innen, aussen, kraft] of [[H - 0.012, PI / 2, R + 0.1, 2.15, 0.34], [0.022, -PI / 2, RUNDSOFA.aussen - 0.1, 2.2, 0.2]] as const) {
    const g = new THREE.RingGeometry(innen, aussen, 48, 1); g.rotateX(dreh);
    const m = eigen(wasser, g, new THREE.ShaderMaterial({
      uniforms: { ...u, uR: { value: [innen, aussen, kraft] } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime, uLicht, uStarr, uR[3]; varying vec3 vP; ${NETZ} void main() { float r = length(vP.xz), k = smoothstep(uR[1], uR[0], r); gl_FragColor = vec4(mix(vec3(0.25, 0.95, 0.85), vec3(0.12, 0.3, 0.14), uStarr) * netz(vP.xz * 3.4, uTime * 0.9) * k * uR[2] * uLicht, 1.0); }`,
    }), true);
    m.position.y = y; m.renderOrder = 2;
  }

  // Blasen: zwei Schnüre, alles im Shader
  const nB = starr ? 5 : 44, bp = new Float32Array(nB * 12), be = new Float32Array(nB * 8), bs = new Float32Array(nB * 4), bi: number[] = [];
  for (let i = 0; i < nB; i++) {
    const s = rnd(), q = i % 3 ? [-0.24, 0.2] : [0.26, -0.16];
    for (let k = 0; k < 4; k++) { const v = i * 4 + k; bp.set([q[0], Y0 + 0.14, q[1]], v * 3); be.set([k % 2 ? 1 : -1, k > 1 ? 1 : -1], v * 2); bs[v] = s; }
    bi.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2);
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('aEcke', new THREE.BufferAttribute(be, 2)); bg.setAttribute('aSeed', new THREE.BufferAttribute(bs, 1)); bg.setIndex(bi);
  const blasen = eigen(wasser, bg, new THREE.ShaderMaterial({
    uniforms: { ...u, uWeg: { value: Y1 - Y0 - 0.16 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec2 aEcke; attribute float aSeed; uniform float uTime, uWeg, uStarr; varying vec2 vE; varying float vA;
      void main() {
        float t = fract(uTime * (0.16 + aSeed * 0.12) * (1.0 - uStarr * 0.7) + aSeed * 13.0);
        vec3 p = position + vec3(sin(t * 19.0 + aSeed * 40.0) * 0.022 * (0.3 + t), t * uWeg, cos(t * 15.0 + aSeed * 70.0) * 0.022 * (0.3 + t));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += aEcke * (0.007 + 0.013 * fract(aSeed * 7.7)) * (0.7 + 0.6 * t);
        vE = aEcke; vA = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.96, t); gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'uniform float uLicht; varying vec2 vE; varying float vA; void main() { float r = length(vE), k = smoothstep(1.0, 0.85, r) * smoothstep(0.45, 0.95, r) + smoothstep(0.35, 0.0, length(vE - vec2(-0.35, 0.4))); gl_FragColor = vec4(vec3(0.5, 0.95, 0.9) * k * vA * uLicht * 0.8, 1.0); }',
  }), true);
  blasen.frustumCulled = false; blasen.renderOrder = 3;

  eigen(wasser, grund(rnd, starr), wasserMaterial(u, { value: starr ? 0.25 : 1.1 }), true);

  // ---- Schwarm
  const schwarmMat = wasserMaterial(u, { value: starr ? 0.8 : 11 }), schwarm = new THREE.InstancedMesh(kleinerFisch(), schwarmMat, SCHWARM);
  schwarm.name = 'schwarm'; schwarm.frustumCulled = false; schwarm.userData.ownGeometry = true; schwarm.userData.dispose = () => { schwarmMat.dispose(); schwarm.dispose(); };
  wasser.add(schwarm);
  const fische: Fisch[] = Array.from({ length: SCHWARM }, (_, i) => {
    const gruppe = i % 3;
    return { gruppe, a: gruppe * 2.1 + rnd() * 1.7, r: 0.24 + rnd() * 0.22, y: rnd(), v: (gruppe === 1 ? -1 : 1) * (0.42 + rnd() * 0.12), ph: rnd() * PI2, p: new THREE.Vector3(0, 1.5, 0), d: new THREE.Vector3(1, 0, 0) };
  });

  // ---- Herr Schuppe
  const flossen = { value: starr ? 0 : 5 }, fisch = put(b.group, part('fisch'), 0.3, 1.5, 0);
  eigen(fisch, herrSchuppe(), wasserMaterial(u, flossen), true).name = 'herr_schuppe';
  let zwang = false, bahn = 0, starrWinkel = PI;

  // Geduld, bis der Schwarm sich sammelt, und der Lidschlag, den er nachmacht
  let pegel = 0, redet = 0, halten = 0, bild = 0, offen = 1, blick = PI, zu = false, nachmachen = -1;
  const auge = new THREE.Vector3(), ziel = new THREE.Vector3(), soll = new THREE.Vector3(), n = new THREE.Vector3(), rechts = new THREE.Vector3(), vorn = new THREE.Vector3();
  const mat = new THREE.Matrix4(), ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0);
  let zuletzt = -1, schreck = 0;
  const klopf = new THREE.Vector3();
  b.onUpdate((dt, t) => {
    dt = Math.min(dt, 0.1);
    b.group.getWorldPosition(mitte);
    b.group.worldToLocal(b.ctx.camera.getWorldPosition(auge));
    const nah = Math.hypot(auge.x, auge.z), hin = Math.atan2(auge.z, auge.x);
    u.uTime.value = t % 1000;
    // Ohne Hauslicht glimmt nur noch die Lampe unter dem Deckel
    const licht = starr ? 0.62 + Math.sin(t * 1.7) * 0.03 : b.ctx.roomLightsOn(b.roomId) ? 1 : 0.45;
    u.uLicht.value += (licht - u.uLicht.value) * Math.min(1, dt * 3);

    // Der Schwarm sammelt sich, wenn jemand in der Nähe wirklich spricht
    b.ctx.camera.getWorldDirection(ex); ey.set(mitte.x - ez.setFromMatrixPosition(b.ctx.camera.matrixWorld).x, 0, mitte.z - ez.z).normalize();
    const hinsehen = ex.x * ey.x + ex.z * ey.z, starrtHinein = starr && nah < 2.4 && hinsehen > 0.95;
    redet = Math.max(0, Math.min(1.2, redet + (pegel > 0.2 && nah < 4 ? dt * 1.6 : starrtHinein ? dt * 0.22 : -dt * 0.5)));
    if (redet > 0.55) halten = 4.2; else halten = Math.max(0, halten - dt);
    bild += ((halten > 0 ? 1 : 0) - bild) * Math.min(1, dt * (halten > 0 ? 1.9 : 1.1));
    // Er blinzelt, eine gute halbe Sekunde später blinzelt das Auge
    if (b.ctx.eyesClosed && !zu) nachmachen = 0.75;
    zu = b.ctx.eyesClosed;
    if (nachmachen >= 0) nachmachen -= dt;
    offen += ((nachmachen >= 0 && nachmachen < 0.24 ? 0.03 : 1) - offen) * Math.min(1, dt * 13);
    // Das Bild dreht sich mit dem Spieler, aber träge: Wer herumgeht, sieht die Fische nachrücken
    let d = hin - blick; d = Math.atan2(Math.sin(d), Math.cos(d)); blick += d * Math.min(1, dt * 2.5);
    n.set(Math.cos(blick), 0, Math.sin(blick)); rechts.set(n.z, 0, -n.x);
    const mitteY = Math.max(Y0 + 0.5, Math.min(Y1 - 0.5, auge.y)), form = starr ? 'auge' : 'laecheln', sprung = zuletzt < 0;
    zuletzt = t;
    schreck = Math.max(0, schreck - dt * 0.75);
    for (let i = 0; i < SCHWARM; i++) {
      const f = fische[i];
      if (starr) { const w = f.ph + f.a; soll.set(Math.cos(w) * f.r, Y0 + 0.24 + f.y * 1.12 + Math.sin(t * 0.35 + f.ph) * 0.006, Math.sin(w) * f.r); vorn.copy(auge).sub(soll); }
      else {
        const w = f.a + t * f.v + Math.sin(t * 0.31 + f.gruppe * 2) * 0.5, y = Y0 + 0.62 + f.gruppe * 0.24 + (f.y - 0.5) * 0.36 + Math.sin(t * 0.4 + f.gruppe * 2.2) * 0.17 + Math.sin(t * 1.3 + f.ph) * 0.012;
        soll.set(Math.cos(w) * f.r, y, Math.sin(w) * f.r); vorn.set(-Math.sin(w) * Math.sign(f.v), Math.cos(t * 0.4 + f.gruppe * 2.2) * 0.14, Math.cos(w) * Math.sign(f.v));
      }
      if (bild > 0.01) {
        const q = bildPlatz(i, SCHWARM, form, offen), tief = Math.sqrt(Math.max(0, (R - 0.07) ** 2 - q.x * q.x));
        ziel.copy(rechts).multiplyScalar(q.x).addScaledVector(n, tief); ziel.y = mitteY + q.y + Math.sin(t * 2 + f.ph) * 0.004;
        const k = Math.max(0, Math.min(1, bild * 1.5 - (i % 11) * 0.045)), s = k * k * (3 - 2 * k);
        soll.lerp(ziel, s);
        ez.copy(rechts).multiplyScalar(q.dx); ez.y = q.dy; vorn.normalize().lerp(ez.normalize(), s);
      }
      vorn.normalize();
      if (schreck > 0.01) { // weg von der Stelle, an der es klopft
        ex.copy(f.p).sub(klopf); const weite = ex.length() || 1; soll.addScaledVector(ex, (schreck * 0.34) / weite / (0.35 + weite)); soll.y = Math.max(Y0 + 0.2, Math.min(Y1 - 0.2, soll.y));
        const rand = Math.hypot(soll.x, soll.z), max = R - 0.09; if (rand > max) { soll.x *= max / rand; soll.z *= max / rand; }
      }
      f.p.lerp(soll, sprung ? 1 : Math.min(1, dt * (starr && bild > 0.8 ? 16 : 6 + schreck * 9))); f.d.lerp(vorn, sprung ? 1 : Math.min(1, dt * (starr && bild < 0.1 ? 1.2 : 5)));
      ex.copy(f.d).normalize(); ez.crossVectors(ex, Math.abs(ex.y) > 0.94 ? n : OBEN).normalize(); ey.crossVectors(ez, ex);
      schwarm.setMatrixAt(i, mat.makeBasis(ex, ey, ez).setPosition(f.p));
    }
    schwarm.instanceMatrix.needsUpdate = true;

    // Herr Schuppe kommt an die Scheibe, sobald jemand davorsteht, und sieht ihn an. Er blinzelt nie.
    if (starr) {
      // Er schwimmt nicht mehr. Aber wenn man wieder hinsieht, hängt er auf der Seite, auf der man steht.
      if (sprung || b.ctx.eyesClosed || hinsehen < 0.35) starrWinkel = hin;
      fisch.position.set(Math.cos(starrWinkel) * 0.36, 1.24 + Math.sin(t * 0.5) * 0.005, Math.sin(starrWinkel) * 0.36);
      fisch.rotation.set(0.28, -starrWinkel + 0.42, 0.1);
      return;
    }
    const schaut = zwang || nah < 2.3;
    if (!schaut) bahn += dt * 0.42;
    const a = schaut ? hin : bahn, weit = schaut ? 0.35 : 0.27;
    soll.set(Math.cos(a) * weit, schaut ? Math.min(1.72, auge.y - 0.08) + Math.sin(t * 1.1) * 0.012 : 1.62 + Math.sin(t * 0.37) * 0.3, Math.sin(a) * weit);
    fisch.position.lerp(soll, sprung ? 1 : Math.min(1, dt * 2.2));
    if (!schaut) bahn = Math.atan2(fisch.position.z, fisch.position.x) + 0.18;
    // Etwas schräg, damit man das Auge sieht
    const dreh = schaut ? -hin + 0.5 + Math.sin(t * 0.6) * 0.06 : -(a + PI / 2);
    let e = dreh - fisch.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); fisch.rotation.y += e * (sprung ? 1 : Math.min(1, dt * 3));
  });
  // Jemand klopft ans Glas (Weltpunkt). Tags fährt der Schwarm auseinander, nachts rührt sich keiner (false).
  b.api('klopfen', ((welt: THREE.Vector3) => { if (starr) return false; b.group.worldToLocal(klopf.copy(welt)); schreck = 1; halten = 0; return true; }) as never);
  b.api('stare', ((on: boolean) => { zwang = on; }) as never);
  b.api('setFishVisible', ((on: boolean) => { fisch.visible = on; }) as never);
  b.api('setLevel', ((v: number) => { pegel = v; }) as never);
  b.api('form', (() => (bild > 0.5 ? (starr ? 'auge' : 'laecheln') : null)) as never);
  b.api('offen', (() => offen) as never);
  b.anchor('fisch', fisch);
  b.collide(R * 2 + 0.1, R * 2 + 0.1, H);
  useEvent(b, 'aquarium', b.p('prompt', tr('Fisch ansehen')));
});

/** Ringstück mit weicher Kante, liegt flach, Unterkante bei y = 0. */
function ringstueck(innen: number, aussen: number, von: number, bis: number, hoch: number, kante: number): THREE.BufferGeometry {
  const s = new THREE.Shape(), i = innen + kante, a = aussen - kante, dv = kante / innen, da = kante / aussen;
  s.absarc(0, 0, a, von + da, bis - da, false); s.absarc(0, 0, i, bis - dv, von + dv, true); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: hoch - kante * 2, bevelEnabled: true, bevelSize: kante, bevelThickness: kante, bevelSegments: 3, curveSegments: 7 });
  g.translate(0, 0, kante); g.rotateX(-PI / 2);
  return g;
}

registerProp('rundsofa', (b) => {
  /** Rundes Sofa um eine Säule, man sitzt mit dem Rücken zur Mitte. params: n (Plätze), color, cushion */
  const { innen, aussen, sitz } = RUNDSOFA, n = b.p('n', 10), stoff = (color: string): THREE.Material => b.m({ color, pattern: 'carpet', patternScale: 0.02, patternStrength: 0.25, roughness: 1 } as never);
  const sitzStoff = stoff(b.p('color', 'orange')), lehne = stoff(b.p('lehne', 'coral')), holz = b.m('wood'), messing = b.m({ color: 'sun', roughness: 0.42, metalness: 0.6 } as never);
  put(b.group, cyl(aussen - 0.12, aussen - 0.12, 0.2, b.m({ color: 'black', roughness: 0.8 } as never), 40), 0, 0.1, 0);
  put(b.group, cyl(aussen - 0.02, aussen - 0.02, 0.09, holz, 48), 0, 0.245, 0); put(b.group, cyl(aussen - 0.012, aussen - 0.012, 0.014, messing, 48), 0, 0.262, 0);
  for (let i = 0; i < n; i++) {
    const v = (i / n) * PI2, w = ((i + 1) / n) * PI2, m = (v + w) / 2;
    eigen(b.group, ringstueck(innen - 0.06, aussen, v + 0.008, w - 0.008, 0.18, 0.035), sitzStoff).position.y = sitz - 0.18;
    eigen(b.group, ringstueck(SAEULE.r + 0.075, innen + 0.02, v + 0.01, w - 0.01, 0.46, 0.03), lehne).position.y = sitz - 0.08;
    for (const [q, y] of [[-0.13, 0.62], [0.13, 0.62], [0, 0.72]] as const) put(b.group, ball(0.013, holz, 6), Math.cos(m + q) * (innen + 0.02), y, -Math.sin(m + q) * (innen + 0.02));
  }
  // Rund genug zum Herumgehen: drei Quader, die zusammen ein Achteck ergeben
  for (const [bw, bt] of [[0.98, 0.55], [0.78, 0.78], [0.55, 0.98]] as const) b.collide(aussen * 2 * bw * 0.97, aussen * 2 * bt * 0.97, sitz);
  b.collide(innen * 1.8, innen * 1.8, sitz + 0.38);
});

registerProp('lichtkranz', (b) => {
  /** Ringe aus Holz unter der Decke, dazwischen ein Kranz aus Milchglas. Ursprung in der Mitte auf Deckenhöhe. params: r (Holzringe), kranz [innen, aussen], n */
  const holz = b.m({ color: 'wood', roughness: 0.55 } as never), [ki, ka] = b.p<[number, number]>('kranz', [1.12, 1.4]), n = b.p('n', 14);
  for (const r of b.p<number[]>('r', [1.06, 1.46, 2.06])) { const p = [[r - 0.035, 0], [r - 0.035, -0.13], [r + 0.035, -0.13], [r + 0.035, 0]].map(([x, y]) => new THREE.Vector2(x, y)); eigen(b.group, new THREE.LatheGeometry(p, 56).toNonIndexed(), b.m({ color: 'wood', roughness: 0.55, doubleSided: true } as never)).geometry.computeVertexNormals(); }
  for (let i = 0; i < n; i++) {
    const v = (i / n) * PI2, w = ((i + 1) / n) * PI2;
    roomGlow(b, b.group, (m) => { const g = ringstueck(ki, ka, v + 0.012, w - 0.012, 0.05, 0.006), mesh = new THREE.Mesh(g, m); mesh.userData.ownGeometry = mesh.userData.baked = true; return put(new THREE.Group(), mesh, 0, -0.085, 0); }, 'cream');
    put(b.group, rbox(ka - ki + 0.02, 0.09, 0.02, holz, 0), Math.cos(v) * (ki + ka) / 2, -0.05, -Math.sin(v) * (ki + ka) / 2, 0, v, 0);
  }
});

registerProp('wellenband', (b) => {
  /** Farbstreifen, die als Wellen an der Wand entlanglaufen, wie eine Wasserlinie. Ursprung links unten auf der Wand (vom Raum aus gesehen). params: w (ganze Meter, damit sie über die Ecke passt), farben, t (Dicke), hub */
  const w = b.p('w', 5), farben = b.p('farben', ['petrol', 'sky', 'orange', 'sun']), t = b.p('t', 0.075), hub = b.p('hub', 0.045), n = Math.round(w * 16);
  farben.forEach((c, i) => {
    const s = new THREE.Shape(), y = (x: number): number => i * t + Math.sin(x * PI2) * hub;
    s.moveTo(0, y(0)); for (let k = 1; k <= n; k++) s.lineTo((k / n) * w, y((k / n) * w)); for (let k = n; k >= 0; k--) s.lineTo((k / n) * w, y((k / n) * w) + t * 1.02); s.closePath();
    eigen(b.group, new THREE.ShapeGeometry(s), b.m({ color: c, grime: 1.2, roughness: 0.9 } as never)).position.z = 0.003;
  });
});

registerProp('bilderleuchte', (b) => {
  /** Messingschiene über einer Bilderreihe, leuchtet nach unten. Ursprung in der Mitte auf der Wand. params: w */
  const w = b.p('w', 3), messing = b.m({ color: 'sun', roughness: 0.42, metalness: 0.6 } as never);
  put(b.group, rbox(w, 0.035, 0.07, messing, 0), 0, 0, 0.13);
  for (let i = 0; i <= Math.round(w); i++) put(b.group, rbox(0.02, 0.02, 0.12, messing, 0), -w / 2 + 0.06 + (i / Math.round(w)) * (w - 0.12), 0.01, 0.06);
  roomGlow(b, b.group, (m) => put(new THREE.Group(), rbox(w - 0.06, 0.012, 0.045, m, 0), 0, -0.022, 0.13), 'cream');
});
