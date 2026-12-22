import * as THREE from 'three';
import { bake, ball, cyl, label, part, picture, put, rbox, torus } from '../build/shapes';
import { registerProp, type PropBuild } from './registry';
import { rng, rod, useEvent } from './rooms2';
import { tr } from '../../i18n/lang';

/**
 * Der Heizungskeller (docs/world.md, „Heizungskeller“). Der Kessel ist ein Tier: Zwei Ledersäcke sind seine Lungen, zwei Schaulöcher
 * seine Augen, die Hörrohre an der Decke seine Ohren. Er zeigt die Regel der Aufgabe, statt sie nur zu sagen:
 *   dröhnt er (`loud`), pumpen die Säcke, das Feuer steht im Maul, die Rohre klappern mit geschlossenen Deckeln: taub.
 *   ist er still (`still`), hält er die Luft an, die Pupillen und alle Hörrohre drehen sich zum Spieler: Er lauscht.
 */
export type KesselState = 'idle' | 'loud' | 'still' | 'scream';

const deg = THREE.MathUtils.degToRad, PI = Math.PI, PI2 = PI * 2;
const RAUSCHEN = /* glsl */ `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return vn(p) * 0.55 + vn(p * 2.1 + 7.0) * 0.3 + vn(p * 4.3 + 3.0) * 0.15; }
  vec3 hitze(float t) { return mix(mix(vec3(0.10, 0.008, 0.0), vec3(1.0, 0.16, 0.015), smoothstep(0.0, 0.5, t)), vec3(1.7, 0.95, 0.32), smoothstep(0.5, 1.1, t)); }`;

type Uniforms = Record<string, THREE.IUniform>;
/** Leuchtende Fläche mit eigener Rechnung; `body` setzt c (Farbe) und a (Deckkraft) aus uv, uTime, uHeat. */
function feuerMaterial(uniforms: Uniforms, body: string, o: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms, ...o,
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uHeat; varying vec2 vUv; varying vec3 vP; ${RAUSCHEN} void main() { vec3 c = vec3(0.0); float a = 1.0; ${body} gl_FragColor = vec4(c, a); }`,
  });
}
const ADD: THREE.ShaderMaterialParameters = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

function eigen(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, dispose = false): THREE.Mesh {
  const m = put(parent, new THREE.Mesh(geo, mat), x, y, z);
  m.userData.ownGeometry = true;
  if (dispose) m.userData.dispose = () => mat.dispose(); else m.userData.baked = true;
  return m;
}

export interface Duese { at: [number, number, number]; dir: [number, number, number] }
/** Dampfstrahlen aus mehreren Düsen, ein Zeichenaufruf, alles im Shader. Leuchtet im Taschenlicht und im Schein des Feuers. */
export function dampf(b: PropBuild, parent: THREE.Object3D, duesen: Duese[], o: { n?: number; size?: number; reach?: number } = {}): { power(v: number): void } {
  const n = o.n ?? 16, total = n * duesen.length, rnd = rng(b.id + 'dampf');
  const pos = new Float32Array(total * 12), dir = new Float32Array(total * 12), ecke = new Float32Array(total * 8), seed = new Float32Array(total * 4), index: number[] = [];
  for (let i = 0; i < total; i++) {
    const d = duesen[i % duesen.length], s = rnd();
    for (let k = 0; k < 4; k++) { const v = i * 4 + k; pos.set(d.at, v * 3); dir.set(d.dir, v * 3); ecke.set([k % 2 ? 1 : -1, k > 1 ? 1 : -1], v * 2); seed[v] = s; }
    index.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, size] of [['position', pos, 3], ['aDir', dir, 3], ['aEcke', ecke, 2], ['aSeed', seed, 1]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, size));
  g.setIndex(index);
  const u: Uniforms = { uTime: { value: 0 }, uPower: { value: 0 }, uSize: { value: o.size ?? 0.22 }, uReach: { value: o.reach ?? 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec3 aDir; attribute vec2 aEcke; attribute float aSeed; uniform float uTime, uPower, uSize, uReach; varying vec2 vE; varying float vA; varying float vS; varying float vL;
      void main() {
        float t = fract(uTime * (0.55 + aSeed * 0.5) + aSeed * 17.0);
        vec3 p = position + aDir * uReach * (1.0 - pow(1.0 - t, 2.2)) + vec3(sin(aSeed * 90.0 + t * 3.0), t * 1.6, cos(aSeed * 70.0 + t * 2.0)) * 0.16 * t;
        vec4 w = modelMatrix * vec4(p, 1.0), mv = viewMatrix * w;
        vec3 blick = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), hin = w.xyz - cameraPosition; float d = length(hin);
        vL = 0.10 + 0.34 * smoothstep(0.86, 0.98, dot(hin / max(d, 0.01), blick)) / (0.6 + d * 0.35);
        float a = aSeed * 40.0 + t; vec2 e = mat2(cos(a), -sin(a), sin(a), cos(a)) * aEcke;
        mv.xy += e * uSize * (0.2 + t * 1.5);
        vE = aEcke; vS = aSeed; vA = uPower * smoothstep(0.0, 0.06, t) * pow(1.0 - t, 1.6) * smoothstep(0.35, 1.1, d);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec2 vE; varying float vA, vS, vL; ${RAUSCHEN} void main() { float r = length(vE); float a = vA * smoothstep(1.0, 0.15, r) * (0.35 + 0.9 * fbm(vE * 1.7 + vS * 30.0)); gl_FragColor = vec4(vec3(1.0, 0.86, 0.7) * vL, a * 0.62); }`,
  });
  const holder = put(parent, part('dampf')), m = eigen(holder, g, mat, 0, 0, 0, true);
  m.frustumCulled = false; m.renderOrder = 4; m.visible = false;
  let want = 0, now = 0;
  b.onUpdate((dt, t) => { now += (want - now) * Math.min(1, dt * (want > now ? 6 : 1.6)); u.uPower.value = now; u.uTime.value = t % 1000; m.visible = now > 0.02; });
  return { power: (v) => { want = v; } };
}

/** Zifferblatt: cremefarben, roter Bereich, Fabrikname. */
function zifferblatt(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#d8cba4'; g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  const r = w * 0.4, at = (u: number): number => deg(150 + 240 * u);
  g.lineWidth = w * 0.06; g.strokeStyle = '#a8321f'; g.beginPath(); g.arc(0, 0, r * 0.93, at(0.72), at(1)); g.stroke();
  g.strokeStyle = g.fillStyle = '#231a14'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${w * 0.085}px sans-serif`;
  for (let i = 0; i <= 30; i++) {
    const a = at(i / 30), big = i % 5 === 0; g.lineWidth = big ? w * 0.014 : w * 0.006;
    g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a) * r * (big ? 0.82 : 0.9), Math.sin(a) * r * (big ? 0.82 : 0.9)); g.stroke();
    if (big) g.fillText(String(i / 5), Math.cos(a) * r * 0.67, Math.sin(a) * r * 0.67);
  }
  g.font = `600 ${w * 0.05}px sans-serif`; g.fillText('MORGENROT', 0, r * 0.45); g.fillText('atü', 0, r * 0.62);
  g.setTransform(1, 0, 0, 1, 0, 0);
}
/** Rundes Manometer. Ursprung in der Mitte auf der Fläche. */
function manometer(b: PropBuild, parent: THREE.Object3D, r: number, x: number, y: number, z: number): { level(v: number): void; shake(v: number): void } {
  const brass = b.m({ color: 'sun', roughness: 0.45, metalness: 0.6, grime: 1.4 } as never), g = put(parent, new THREE.Group(), x, y, z);
  put(g, cyl(r * 1.12, r * 1.18, 0.05, brass, 28), 0, 0, 0.02, PI / 2);
  const face = eigen(g, new THREE.CircleGeometry(r, 36), picture(r * 2, r * 2, zifferblatt, 256).material as THREE.Material, 0, 0, 0.047, true);
  face.name = 'label';
  eigen(g, new THREE.TorusGeometry(r * 1.06, r * 0.1, 8, 36), brass, 0, 0, 0.05);
  const n = put(g, part('zeiger'), 0, 0, 0.056), ink = b.m({ color: 'black', roughness: 0.6 } as never);
  put(n, rbox(r * 0.05, r * 0.95, 0.004, ink, 0), 0, r * 0.3, 0); put(n, cyl(r * 0.1, r * 0.1, 0.008, brass, 12), 0, 0, 0.002, PI / 2);
  bake(n);
  let want = b.p('level', 0.85), now = want, zittern = 0.012;
  b.onUpdate((dt, t) => { now += (want - now) * Math.min(1, dt * 2); n.rotation.z = deg(120 - 240 * now) + (Math.sin(t * 23) + Math.sin(t * 37.3) * 0.7) * zittern; });
  return { level: (v) => { want = v; }, shake: (v) => { zittern = v; } };
}

// ---------------------------------------------------------------- Der Kessel

const R = 1.2, CY = 1.4, MAUL = { w: 1.12, y0: 0.6, y1: 1.16 }, AUGE = { x: 0.56, y: 1.78, r: 0.125 };

registerProp('ofen', (b) => {
  /**
   * Eingemauerter Kessel, füllt die Wand bis zur Decke. Ursprung am Boden in der Mitte der Vorderseite, vorn ist +Z.
   * api: setState(KesselState), setGlow(0..1), openDoor(an), setOn(an) (Klappe vier Sekunden auf), setLevel(0..1), getLight() (Stärke des Feuerlichts)
   */
  const ziegel = b.m({ color: 'brown', pattern: 'ziegel', patternColor: 'black', grime: 2 } as never), russ = b.m({ color: 'cloth', pattern: 'ziegel', patternColor: 'black', grime: 2 } as never);
  const iron = b.m({ color: 'black', roughness: 0.62, metalness: 0.35, grime: 1.6 } as never), rost = b.m({ color: 'brown', roughness: 0.8, grime: 2 } as never), brass = b.m({ color: 'sun', roughness: 0.45, metalness: 0.6, grime: 1.4 } as never);
  // Mauerwerk mit rundem Loch, darum ein Kranz aus Keilsteinen
  const mauer = new THREE.Shape([[-1.6, 0], [1.6, 0], [1.6, 3], [-1.6, 3]].map(([x, y]) => new THREE.Vector2(x, y)));
  mauer.holes.push(new THREE.Path().absarc(0, CY, R, 0, PI2, true));
  eigen(b.group, new THREE.ExtrudeGeometry(mauer, { depth: 0.3, bevelEnabled: false, curveSegments: 40 }), ziegel, 0, 0, -0.3);
  put(b.group, rbox(3.2, 3, 0.5, russ, 0), 0, 1.5, -2.0);
  for (const s of [-1, 1]) put(b.group, rbox(0.3, 3, 1.5, ziegel, 0), s * 1.45, 1.5, -1.03);
  const kranz = rng(b.id), stein = b.m({ color: 'clay', grime: 2, roughness: 0.95 } as never);
  for (let i = 0; i < 46; i++) { const a = ((i + 0.5) / 46) * PI2; put(b.group, rbox(0.2, 0.155, 0.1, stein, 0), Math.cos(a) * (R + 0.09), CY + Math.sin(a) * (R + 0.09), 0.01 + kranz() * 0.025, 0, 0, a); }
  // Eisenplatte: Augen und Maul sind echte Löcher
  const platte = new THREE.Shape().absarc(0, CY, R, 0, PI2, false) as THREE.Shape;
  for (const s of [-1, 1]) platte.holes.push(new THREE.Path().absarc(s * AUGE.x, AUGE.y, AUGE.r, 0, PI2, true));
  const m0 = new THREE.Path(), hw = MAUL.w / 2;
  m0.moveTo(-hw, MAUL.y0); m0.lineTo(-hw, MAUL.y1 - 0.16); m0.quadraticCurveTo(-hw, MAUL.y1, -hw + 0.22, MAUL.y1); m0.lineTo(hw - 0.22, MAUL.y1); m0.quadraticCurveTo(hw, MAUL.y1, hw, MAUL.y1 - 0.16); m0.lineTo(hw, MAUL.y0); m0.closePath();
  platte.holes.push(m0);
  const asche = new THREE.Path([[-0.34, 0.34], [-0.34, 0.44], [0.34, 0.44], [0.34, 0.34]].map(([x, y]) => new THREE.Vector2(x, y)));
  platte.holes.push(asche);
  eigen(b.group, new THREE.ExtrudeGeometry(platte, { depth: 0.07, bevelEnabled: false, curveSegments: 40 }), iron, 0, 0, -0.17);
  eigen(b.group, new THREE.TorusGeometry(R - 0.05, 0.05, 8, 60), rost, 0, CY, -0.09);
  for (let i = 0; i < 32; i++) { const a = ((i + 0.5) / 32) * PI2; put(b.group, ball(0.026, rost, 7), Math.cos(a) * (R - 0.15), CY + Math.sin(a) * (R - 0.15), -0.095); }
  // Ringe um die Schaulöcher, Angeln der Feuertür
  for (const s of [-1, 1]) {
    eigen(b.group, new THREE.TorusGeometry(AUGE.r + 0.02, 0.026, 8, 30), rost, s * AUGE.x, AUGE.y, -0.085);
    for (const y of [MAUL.y0 + 0.08, MAUL.y1 - 0.2]) put(b.group, rbox(0.1, 0.09, 0.07, rost, 0), -hw - 0.03, y, -0.07);
  }
  for (let i = 0; i < 9; i++) put(b.group, rbox(0.02, 0.1, 0.03, iron, 0), -0.32 + i * 0.08, 0.39, -0.12);
  const schild = put(b.group, b.sign('MORGENROT 1', { width: 0.44, aspect: 5.2, bg: '#1b1512', fg: '#c9a66a' }), 0, 1.46, -0.082);
  put(b.group, rbox(0.48, 0.115, 0.012, brass, 0), 0, 1.46, -0.092); schild.renderOrder = 1;
  const druck = manometer(b, b.group, 0.16, 0, 2.26, -0.1);

  // Feuerraum: man sieht hinein. Darin liegen Spulen.
  const heat: THREE.IUniform = { value: 0.3 }, time: THREE.IUniform = { value: 0 }, u: Uniforms = { uTime: time, uHeat: heat };
  const feuer = put(b.group, part('feuer'));
  eigen(feuer, new THREE.BoxGeometry(1.34, 0.86, 1.3), feuerMaterial(u, `
    float tief = clamp((-vP.z + 0.65) / 1.3, 0.0, 1.0), unten = 1.0 - clamp((vP.y + 0.43) / 0.86, 0.0, 1.0);
    float n = fbm(vec2(vP.x * 6.0 + vP.z * 5.0, vP.y * 5.0 + vP.z * 3.0) + vec2(0.0, -uTime * 0.25));
    float glut = smoothstep(0.42, 0.75, fbm(vP.xz * 9.0 + uTime * 0.05)) * step(vP.y, -0.42);
    c = hitze((tief * 0.55 + unten * 0.35) * (0.25 + uHeat * 0.95) * (0.55 + n * 0.8) + glut * (0.35 + uHeat * 0.7)) * (0.16 + uHeat * 0.2);`, { side: THREE.BackSide }), 0, 0.86, -0.83, true);
  const zunge = feuerMaterial(u, `
    float y = vUv.y, x = vUv.x; vec2 q = vec2(x * 5.0 + vP.z * 9.0, y * 2.2 - uTime * (1.3 + uHeat * 1.6));
    float n = fbm(q + fbm(q * 0.7) * 1.3), hoch = 0.22 + uHeat * 0.85;
    float f = smoothstep(0.0, 0.32, n * hoch * 1.7 - y) * smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.88, x);
    c = hitze(f * (1.15 - y * 0.6)) * f * (0.35 + uHeat * 0.22);`, ADD);
  for (const [z, w] of [[-1.3, 1.2], [-0.95, 1.05], [-0.6, 1.1]] as const) { const g = new THREE.PlaneGeometry(w, 0.8); g.translate(0, 0, z); eigen(feuer, g, zunge, 0, 0.85, 0, z === -1.3); }
  const kohle = put(b.group, part('spulen')), tot = b.m({ color: 'black', grime: 0, roughness: 1 } as never);
  for (const [x, z, s, r] of [[-0.32, -0.6, 0.18, 0.35], [0.2, -0.45, 0.15, -0.5], [0.0, -0.85, 0.21, 0.1], [0.43, -0.7, 0.17, 0.7]] as const) { const g = put(kohle, new THREE.Group(), x, 0.45 + s * 0.8, z, -0.25, r, r); put(g, torus(s, 0.018, tot)); put(g, cyl(s * 0.42, s * 0.42, 0.03, tot, 14), 0, 0, 0, PI / 2); for (let i = 0; i < 3; i++) put(g, rbox(s * 2, 0.03, 0.012, tot, 0), 0, 0, 0, 0, 0, (i * PI) / 3); }
  bake(kohle);
  const spalt = feuerMaterial(u, 'float n = fbm(vUv * vec2(9.0, 2.0) - vec2(0.0, uTime * 0.6)); c = hitze(0.35 + n * 0.5 + uHeat * 0.4) * (0.15 + uHeat * 0.9);');
  eigen(feuer, new THREE.PlaneGeometry(0.7, 0.12), spalt, 0, 0.39, -0.2, true);
  // Augen: Glut hinter Glimmer, davor eine Pupille aus Eisen, die nachsieht
  const iris = feuerMaterial(u, 'vec2 p = vUv - 0.5; float r = length(p) * 2.0, n = fbm(vec2(atan(p.y, p.x) * 2.5, r * 3.0 - uTime * 0.5)); c = hitze(0.95 - r * 0.45 + (n - 0.5) * 0.7 + uHeat * 0.35) * (0.3 + uHeat * 0.8);');
  const pupillen = [-1, 1].map((s) => { eigen(feuer, new THREE.CircleGeometry(AUGE.r + 0.01, 28), iris, s * AUGE.x, AUGE.y, -0.18, s > 0); const p = put(b.group, part('pupille'), s * AUGE.x, AUGE.y, -0.172); put(p, cyl(0.05, 0.05, 0.006, tot, 20), 0, 0, 0, PI / 2); return p; });

  // Feuertür: Zähne. Angel links, schwingt weit auf.
  const door = put(b.group, part('feuertuer'), -hw - 0.02, 0, -0.06), dw = MAUL.w + 0.04;
  put(door, rbox(dw, 0.07, 0.05, iron, 0), dw / 2, MAUL.y0 + 0.01, 0); put(door, rbox(dw, 0.07, 0.05, iron, 0), dw / 2, MAUL.y1 - 0.02, 0);
  for (const x of [0.03, dw - 0.03]) put(door, rbox(0.06, MAUL.y1 - MAUL.y0, 0.05, iron, 0), x, (MAUL.y0 + MAUL.y1) / 2, 0);
  // Gitterstäbe, verzogen von der Hitze. Zwei sind abgebrannt.
  for (let i = 0; i < 10; i++) {
    const x = 0.13 + (i * (dw - 0.26)) / 9, oben = MAUL.y1 - 0.04, unten = MAUL.y0 + 0.03, schief = Math.sin(i * 4.7) * 0.007, mitte: [number, number, number] = [x + schief * 1.8, (oben + unten) / 2 + Math.sin(i * 2.3) * 0.06, 0.012];
    rod(door, [x, oben, 0], mitte, 0.021, iron, 7);
    if (i !== 3 && i !== 7) rod(door, mitte, [x + schief, unten, 0], 0.021, iron, 7); else rod(door, [x + schief, unten + 0.09, 0], [x + schief, unten, 0], 0.021, iron, 7);
  }
  rod(door, [dw - 0.09, 0.8, 0.03], [dw - 0.09, 0.8, 0.12], 0.012, brass); put(door, ball(0.035, brass, 10), dw - 0.09, 0.8, 0.13);
  bake(door);

  // Lungen: Ledersäcke in Eisenrahmen, jeder mit einem Rohr in den Kessel
  const leder = b.m({ color: 'wood', pattern: 'carpet', roughness: 0.75, grime: 2, patternInObjectSpace: true, doubleSided: true } as never), profil: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; profil.push(new THREE.Vector2((i % 2 ? 0.45 : 0.31) * (0.82 + 0.18 * Math.sin(t * PI)), -t)); }
  const saecke = [-1, 1].map((s) => {
    const x = s * 2.06, z = -0.42;
    put(b.group, rbox(0.86, 0.72, 0.8, russ, 0), x, 0.36, z); put(b.group, rbox(0.9, 0.05, 0.84, iron, 0), x, 0.745, z);
    for (const q of [-1, 1]) rod(b.group, [x + q * 0.4, 0.75, z + 0.34], [x + q * 0.4, 3, z + 0.34], 0.02, iron);
    put(b.group, cyl(0.38, 0.38, 0.06, iron, 20), x, 2.42, z); rod(b.group, [x, 2.42, z], [x, 3, z], 0.07, rost); rod(b.group, [x, 2.55, z], [s * 1.55, 2.55, z], 0.07, rost); put(b.group, ball(0.095, rost, 10), x, 2.55, z);
    const sack = put(b.group, part('sack'), x, 2.4, z), haut = eigen(sack, new THREE.LatheGeometry(profil, 26), leder); haut.castShadow = haut.receiveShadow = true;
    const boden = put(b.group, part('sackboden'), x, 1.4, z); put(boden, cyl(0.37, 0.37, 0.05, iron, 20)); put(boden, cyl(0.12, 0.15, 0.12, rost, 12), 0, -0.08, 0); put(boden, torus(0.05, 0.012, brass), 0, -0.17, 0);
    bake(boden);
    return { haut, boden };
  });
  // Dampfsammler quer unter der Decke
  rod(b.group, [-2.5, 2.7, 0.12], [2.5, 2.7, 0.12], 0.13, rost, 16);
  for (const x of [-2.5, -1.3, 0, 1.3, 2.5]) { const f = put(b.group, cyl(0.17, 0.17, 0.05, iron, 16), x, 2.7, 0.12, 0, 0, PI / 2); f.castShadow = true; }
  const zisch = dampf(b, b.group, [{ at: [-1.95, 2.62, 0.25], dir: [-0.25, -0.5, 1] }, { at: [1.85, 2.62, 0.25], dir: [0.3, -0.45, 1] }, { at: [1.0, 0.35, 0.05], dir: [0.7, 0.05, 0.9] }], { n: 18, size: 0.26, reach: 1.1 });
  // Schein auf dem Boden, mit den Schatten der Zähne
  const schein = feuerMaterial(u, `
    float d = 1.0 - vUv.y, breit = 0.36 + d * 0.64, x = (vUv.x - 0.5) * 2.0 / breit;
    float zahn = mix(1.0, 0.45 + 0.55 * smoothstep(-0.3, 0.5, sin((x + 0.08) * 22.0)), (1.0 - uOpen) * smoothstep(0.85, 0.1, d));
    float f = smoothstep(1.0, 0.55, abs(x)) * smoothstep(1.0, 0.15, d) * smoothstep(0.0, 0.07, d) * zahn * (0.75 + 0.5 * vn(vec2(uTime * 7.0, 3.0)));
    c = vec3(1.0, 0.3, 0.05) * f * (0.05 + uHeat * 0.42);`, ADD);
  const offen: THREE.IUniform = { value: 0 }; schein.uniforms.uOpen = offen; schein.fragmentShader = `uniform float uOpen; ${schein.fragmentShader}`;
  const bodenlicht = eigen(put(b.group, part('schein')), new THREE.PlaneGeometry(3.6, 2.7), schein, 0, 0.012, 1.32, true); bodenlicht.rotation.x = -PI / 2; bodenlicht.renderOrder = 3;

  let state: KesselState = 'idle', glow = b.p('glow', 0.4), want = glow, open = 0, wantOpen = 0, shut = 0, atem = 0, luft = 0.5, licht = 0.6;
  const auge = new THREE.Vector3();
  b.onUpdate((dt, t) => {
    time.value = t % 1000;
    const heftig = state === 'loud' || state === 'scream';
    if (shut > 0 && (shut -= dt) <= 0) wantOpen = 0;
    glow += (want - glow) * Math.min(1, dt * 1.8); open += (wantOpen - open) * Math.min(1, dt * 2.4); door.rotation.y = -open * 1.9; offen.value = open;
    // Atem: ruhig, heftig oder angehalten. Angehalten zittert er nur.
    if (state === 'still') luft += (0.93 + Math.sin(t * 19) * 0.006 - luft) * Math.min(1, dt * 2.2);
    else { atem += dt * (state === 'scream' ? 7.5 : heftig ? 3.6 : 1.1); luft += (0.5 + 0.5 * Math.sin(atem) * (heftig ? 1 : 0.6) - luft) * Math.min(1, dt * 9); }
    saecke.forEach(({ haut, boden }, i) => { const l = 0.62 + 0.72 * THREE.MathUtils.clamp(i && heftig ? luft * 0.9 + 0.05 : luft, 0, 1), dick = 1.12 - l * 0.13; haut.scale.set(dick, l, dick); boden.position.y = 2.4 - l; });
    const flackern = 0.86 + 0.1 * Math.sin(t * 11.3) * Math.sin(t * 7.1) + 0.08 * Math.sin(t * 23.7);
    heat.value = THREE.MathUtils.clamp(glow * (heftig ? 0.8 + luft * 0.35 : 0.9) * flackern + open * 0.15, 0, 1.25);
    licht = 0.12 + heat.value * (heftig ? 1.15 : 0.85) + open * 0.2;
    // Die Pupillen folgen dem Spieler. Im Dröhnen verschwinden sie im Feuer.
    b.group.worldToLocal(b.ctx.camera.getWorldPosition(auge));
    pupillen.forEach((p, i) => {
      const x0 = (i ? 1 : -1) * AUGE.x, dx = auge.x - x0, dy = auge.y - AUGE.y, dz = Math.max(0.5, auge.z), l = Math.hypot(dx, dy, dz), k = Math.min(1, dt * (state === 'still' ? 5 : 1.5));
      p.position.x += (x0 + (dx / l) * 0.07 - p.position.x) * k; p.position.y += (AUGE.y + (dy / l) * 0.07 - p.position.y) * k;
      const s = p.scale.x + ((heftig ? 0.25 : state === 'still' ? 1.15 : 0.9) - p.scale.x) * Math.min(1, dt * 4); p.scale.set(s, s, 1);
    });
  });
  b.api('setState', ((v: KesselState) => { state = v; zisch.power(v === 'loud' ? 0.8 : v === 'scream' ? 1 : 0); druck.shake(v === 'loud' ? 0.045 : v === 'scream' ? 0.12 : 0.008); }) as never);
  b.api('setGlow', ((v: number) => { want = v; }) as never);
  b.api('setLevel', ((v: number) => druck.level(v)) as never);
  b.api('openDoor', ((on: boolean) => { wantOpen = on ? 1 : 0; shut = 0; }) as never);
  b.api('setOn', ((on: boolean) => { wantOpen = on ? 1 : 0; shut = on ? 4 : 0; }) as never);
  b.api('getLight', (() => licht) as never);
  const sp = put(b.group, new THREE.Object3D(), 0, 1.0, 0.1); b.anchor('speaker', sp); b.anchor('fire', sp);
  b.collide(5.0, 2.27, 3, { cz: -1.12 });
  useEvent(b, 'ofen', b.p('prompt', null as string | null));
});

// ---------------------------------------------------------------- Ventile und Leitungen

/** Lackierte Tafel mit Schrauben, wie das Gerät in der Regie (stimmregler.ts). Mitte auf der Wand. */
function tafel(b: PropBuild, w: number, h: number, y: number, parent: THREE.Object3D = b.group, t = 0.05): number {
  put(parent, rbox(w + 0.03, h + 0.03, t - 0.012, b.m({ color: 'black', roughness: 0.7 } as never), 0), 0, y, (t - 0.012) / 2);
  put(parent, rbox(w, h, 0.014, b.m({ color: 'petrol', roughness: 0.7, grime: 1.3 } as never), 0), 0, y, t - 0.007);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) put(parent, cyl(0.009, 0.009, 0.006, b.m('metal'), 10), sx * (w / 2 - 0.03), y + sy * (h / 2 - 0.03), t + 0.002, PI / 2);
  return t;
}

registerProp('ventil', (b) => {
  /**
   * Großes Handrad auf einer Tafel mit Nummer, Lampe und Stellungsschild. Aus der offenen Stopfbuchse zischt Dampf, bis es zu ist.
   * params: nr. api: play()/turn(n) dreht, setLoud(an) (Lampe: jetzt drehen), setClosed(an)
   */
  const pipe = b.m({ color: 'brown', roughness: 0.65, grime: 1.8 } as never), rot = b.m({ color: b.p('color', 'coral'), roughness: 0.55, grime: 1.1 } as never), iron = b.m({ color: 'black', roughness: 0.6, metalness: 0.35, grime: 1.4 } as never), Y = 1.14;
  // Tafel sitzt mit Schellen vor dem Rohr, damit man sie aus jeder Richtung lesen kann
  const brett = put(b.group, new THREE.Group(), 0, 0, 0.25);
  for (const y of [1.65, 1.91]) put(b.group, rbox(0.24, 0.035, 0.12, iron, 0), 0, y, 0.2);
  const t = tafel(b, 0.66, 0.42, 1.78, brett);
  put(brett, b.sign(String(b.p('nr', 1)), { width: 0.17, aspect: 0.8, bg: '#e6dcb4', fg: '#2a1c14' }), -0.2, 1.78, t + 0.003);
  put(brett, rbox(0.19, 0.232, 0.004, iron, 0), -0.2, 1.78, t);
  const zeigt = put(brett, label(tr('OFFEN'), { width: 0.3, aspect: 2.9, bg: '#14201d', fg: '#ffb27a', glow: true }), 0.12, 1.69, t + 0.006);
  put(brett, rbox(0.325, 0.128, 0.006, iron, 0), 0.12, 1.69, t);
  put(brett, cyl(0.05, 0.055, 0.03, iron, 18), 0.12, 1.87, t + 0.01, PI / 2);
  const an = b.glow('sun', 2.6), zuM = b.glow('mint', 0.9), aus = b.m({ color: 'brown', roughness: 0.35 } as never), lampe = put(put(brett, part('lampe'), 0.12, 1.87, t + 0.024), ball(0.038, aus, 14)); lampe.scale.z = 0.6;
  // Standrohr, Ventilkörper mit Flanschen, Spindel
  put(b.group, cyl(0.085, 0.085, 1.0, pipe, 16), 0, 0.5, 0.16); put(b.group, cyl(0.085, 0.085, 1.5, pipe, 16), 0, 2.2, 0.16 - 0.0);
  for (const y of [0.05, 0.9, 1.38, 2.3]) { put(b.group, cyl(0.135, 0.135, 0.035, iron, 16), 0, y, 0.16); put(b.group, cyl(0.135, 0.135, 0.035, pipe, 16), 0, y + 0.04, 0.16); for (let i = 0; i < 6; i++) put(b.group, cyl(0.013, 0.013, 0.1, iron, 6), Math.cos((i * PI) / 3) * 0.112, y + 0.02, 0.16 + Math.sin((i * PI) / 3) * 0.112); }
  put(b.group, ball(0.155, pipe, 16), 0, Y, 0.16); put(b.group, cyl(0.1, 0.12, 0.06, iron, 14), 0, Y, 0.3, PI / 2); put(b.group, cyl(0.05, 0.06, 0.08, pipe, 12), 0, Y, 0.35, PI / 2);
  rod(b.group, [0, Y, 0.3], [0, Y, 0.5], 0.018, b.m('metal'), 8);
  const wheel = put(b.group, part('rad'), 0, Y, 0.46);
  eigen(wheel, new THREE.TorusGeometry(0.215, 0.022, 10, 36), rot);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * PI2; rod(wheel, [Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0.015], [Math.cos(a + 0.22) * 0.21, Math.sin(a + 0.22) * 0.21, 0], 0.012, rot, 6); put(wheel, ball(0.026, rot, 8), Math.cos(a + 0.22) * 0.225, Math.sin(a + 0.22) * 0.225, 0); }
  put(wheel, cyl(0.045, 0.05, 0.05, rot, 14), 0, 0, 0.01, PI / 2); put(wheel, cyl(0.02, 0.02, 0.03, iron, 6), 0, 0, 0.045, PI / 2);
  bake(wheel);
  const strahl = dampf(b, b.group, [{ at: [0.05, Y + 0.1, 0.33], dir: [0.75, 0.55, 0.5] }], { n: 16, size: 0.17, reach: 0.8 });
  let target = 0, turned = 0, closed = false, loud = false;
  const show = (): void => { lampe.material = closed ? zuM : loud ? an : aus; strahl.power(closed ? 0 : (loud ? 0.95 : 0.14) * (turned ? 0.6 : 1)); };
  b.onUpdate((dt, time) => { wheel.rotation.z += (target - wheel.rotation.z) * Math.min(1, dt * 2.5); wheel.position.x = loud && !closed ? Math.sin(time * 61) * 0.002 : 0; });
  const set = (on: boolean): void => { closed = on; turned = on ? turned : 0; zeigt.userData.setText(tr(on ? 'ZU' : 'OFFEN')); show(); };
  b.api('turn', ((n = 1) => { target -= n * PI * 1.5; }) as never);
  b.api('play', (() => { target -= PI * 1.5; turned++; show(); }) as never);
  b.api('setLoud', ((on: boolean) => { loud = on; show(); }) as never);
  b.api('setClosed', ((on: boolean) => set(on)) as never);
  b.collide(0.34, 0.4, 2.2, { cz: 0.2 });
  useEvent(b, 'ventil', b.p('prompt', null as string | null), () => { target -= PI * 1.5; });
});

registerProp('druckanzeige', (b) => {
  // Leitstand an der Wand: Manometer und Textschirm auf einer Tafel. Ursprung in der Mitte. api: setText, setLevel(0..1)
  const black = b.m({ color: 'black', roughness: 0.5 } as never), t = tafel(b, 0.66, 0.98, 0.05), m = manometer(b, b.group, 0.2, 0, 0.25, t);
  const s = put(b.group, label(b.p('text', ''), { width: 0.5, aspect: 2.1, glow: true, bg: '#14201d', fg: '#ffb27a' }), 0, -0.2, t + 0.012);
  put(b.group, rbox(0.54, 0.28, 0.012, black, 0), 0, -0.2, t + 0.003);
  for (const [i, c] of ['coral', 'sun', 'mint'].entries()) { put(b.group, cyl(0.022, 0.026, 0.02, black, 14), -0.16 + i * 0.09, -0.385, t + 0.008, PI / 2); put(b.group, cyl(0.015, 0.015, 0.012, b.m({ color: c, roughness: 0.4 } as never), 12), -0.16 + i * 0.09, -0.385, t + 0.02, PI / 2); }
  put(b.group, rbox(0.018, 0.05, 0.05, b.m('metal'), 0), 0.18, -0.385, t + 0.02, 0.5);
  for (const x of [-0.22, 0.2]) rod(b.group, [x, 0.54, 0.03], [x, 1.4, 0.03], 0.018, black);
  b.api('setLevel', ((v: number) => m.level(v)) as never); b.api('setText', ((x: string) => s.userData.setText(x)) as never);
});

registerProp('dampfleitung', (b) => {
  /** Mit Binden umwickelte Leitungen unter der Decke. Ursprung: Raumecke. params: wege ([x, y, z][][]), r */
  const tuch = b.m({ color: 'cream', pattern: 'carpet', grime: 2, roughness: 1 } as never), band = b.m({ color: 'clay', grime: 2, roughness: 1 } as never), iron = b.m({ color: 'black', roughness: 0.6, grime: 1.4 } as never), r = b.p('r', 0.095), rnd = rng(b.id);
  for (const weg of b.p<[number, number, number][][]>('wege', [])) for (let i = 0; i + 1 < weg.length; i++) {
    const a = new THREE.Vector3(...weg[i]), c = new THREE.Vector3(...weg[i + 1]), len = a.distanceTo(c), dir = c.clone().sub(a).normalize();
    rod(b.group, weg[i], weg[i + 1], r, tuch, 14);
    if (i) put(b.group, ball(r * 1.12, band, 12), a.x, a.y, a.z);
    for (let u = 0.25; u < len - 0.1; u += 0.16 + rnd() * 0.3) { const k = put(b.group, cyl(r * 1.05, r * 1.07, 0.035 + rnd() * 0.05, band, 14), a.x + dir.x * u, a.y + dir.y * u, a.z + dir.z * u); k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().applyAxisAngle(new THREE.Vector3(0.3, 1, 0.2).normalize(), (rnd() - 0.5) * 0.35)); }
    if (Math.abs(dir.y) < 0.5) for (let u = 0.7; u < len; u += 1.5) rod(b.group, [a.x + dir.x * u, a.y, a.z + dir.z * u], [a.x + dir.x * u, 3, a.z + dir.z * u], 0.01, iron, 5);
  }
});

// ---------------------------------------------------------------- Die Ohren

registerProp('hoerrohre', (b) => {
  /**
   * Sprechrohre aus allen Zimmern enden hier in Schalltrichtern. Ist der Kessel still, drehen sie sich zum Spieler; dröhnt er, klappern ihre
   * Deckel zu. Ursprung: Raumecke. params: rohre ([x, z, Zimmer][]), y. api: setState(KesselState)
   */
  const brass = b.m({ color: 'sun', roughness: 0.5, metalness: 0.55, grime: 1.6, doubleSided: true, patternInObjectSpace: true } as never), rost = b.m({ color: 'brown', roughness: 0.75, grime: 1.8 } as never), nacht = b.m({ color: 'black', grime: 0, roughness: 1 } as never);
  const Y = b.p('y', 2.2), rnd = rng(b.id), profil = [[0.028, 0], [0.032, 0.1], [0.045, 0.18], [0.075, 0.26], [0.12, 0.32], [0.17, 0.355], [0.178, 0.35]].map(([x, y]) => new THREE.Vector2(x, y));
  const horn = new THREE.LatheGeometry(profil, 24); horn.rotateX(PI / 2); // Öffnung nach +Z
  const list = b.p<[number, number, string][]>('rohre', []).map(([x, z, name]) => {
    rod(b.group, [x, Y, z], [x, 3, z], 0.028, rost, 10); put(b.group, ball(0.05, brass, 12), x, Y, z); put(b.group, cyl(0.05, 0.05, 0.03, rost, 12), x, 2.9, z);
    // Schild hängt quer am Rohr und zeigt zur Raummitte
    const schild = put(b.group, new THREE.Group(), x, Y + 0.3, z, 0, Math.atan2(5 - x, 3 - z), 0);
    put(schild, b.sign(name, { width: 0.34, aspect: 4, bg: '#e6dcb4', fg: '#2a1c14' }), 0, 0, 0.04); put(schild, rbox(0.36, 0.105, 0.008, rost, 0), 0, 0, 0.034);
    const kopf = put(b.group, part('trichter'), x, Y, z); kopf.rotation.order = 'YXZ';
    eigen(kopf, horn.clone(), brass); put(kopf, cyl(0.05, 0.05, 0.01, nacht, 16), 0, 0, 0.17, PI / 2);
    const deckel = put(kopf, part('deckel'), 0, 0.175, 0.36); put(deckel, cyl(0.178, 0.178, 0.008, brass, 22), 0, -0.175, 0, PI / 2); put(deckel, ball(0.02, rost, 8), 0, -0.175, 0.01); bake(deckel);
    bake(kopf);
    return { x, z, kopf, deckel, yaw0: Math.atan2(5 - x, 3 - z) + (rnd() - 0.5) * 0.8, warte: rnd() * 1.4, lid: 0.5, ph: rnd() * 9 };
  });
  horn.dispose();
  const zisch = dampf(b, b.group, list.map((h) => ({ at: [h.x, Y - 0.05, h.z], dir: [Math.sin(h.yaw0) * 0.8, -0.25, Math.cos(h.yaw0) * 0.8] })), { n: 9, size: 0.24, reach: 1.2 });
  let state: KesselState = 'idle', seit = 0;
  const auge = new THREE.Vector3();
  b.onUpdate((dt, t) => {
    seit += dt;
    b.group.worldToLocal(b.ctx.camera.getWorldPosition(auge));
    const lauscht = state === 'still' || state === 'scream';
    for (const h of list) {
      let yaw = h.yaw0, pitch = 0.75, lid = 0.35;
      if (lauscht && seit > h.warte * (state === 'scream' ? 0.1 : 1)) { const dx = auge.x - h.x, dz = auge.z - h.z; yaw = Math.atan2(dx, dz); pitch = Math.min(1.2, Math.atan2(Y - auge.y, Math.hypot(dx, dz))); lid = 1.9; }
      else if (state === 'loud') { pitch = 1.15; lid = Math.max(0, Math.sin(t * 17 + h.ph)) * 0.3; }
      if (state === 'scream') lid = 1.7 + Math.sin(t * 31 + h.ph) * 0.3;
      let d = yaw - h.kopf.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      const k = Math.min(1, dt * (lauscht ? 3.2 : 1.4));
      h.kopf.rotation.y += d * k; h.kopf.rotation.x += (pitch - h.kopf.rotation.x) * k;
      h.kopf.rotation.z = state === 'loud' ? Math.sin(t * 43 + h.ph) * 0.03 : 0;
      h.lid += (lid - h.lid) * Math.min(1, dt * 14); h.deckel.rotation.x = -h.lid;
    }
  });
  b.api('setState', ((v: KesselState) => { if (v !== state) seit = 0; state = v; zisch.power(v === 'scream' ? 0.9 : 0); }) as never);
});

// ---------------------------------------------------------------- Bänder: warm gehalten oder verheizt

registerProp('waermeschrank', (b) => {
  /** Schrank, in dem der Kessel die Bänder warm hält. Von innen beleuchtet, einzelne Spulen drehen sich. Ein Platz ist frei. params: w, h. api: setState(KesselState), setText */
  const w = b.p('w', 2.6), h = b.p('h', 2.1), d = 0.46, lack = b.m({ color: 'petrol', roughness: 0.65, grime: 1.5 } as never), innen = b.m({ color: 'cream', emissive: 'orange', emissiveIntensity: 0.16, grime: 1 } as never), leiste = b.glow('orange', 1.7), black = b.m({ color: 'black', roughness: 0.6 } as never), blech = b.m({ color: 'clay', roughness: 0.55, grime: 1 } as never), band = b.m({ color: 'brown', roughness: 0.45 } as never), papier = b.m({ color: 'paper' });
  put(b.group, rbox(w, h, 0.03, innen, 0), 0, h / 2, -d + 0.02);
  for (const s of [-1, 1]) put(b.group, rbox(0.06, h, d, lack, 0), s * (w / 2 - 0.03), h / 2, -d / 2);
  put(b.group, rbox(w, 0.16, d, lack, 0), 0, 0.08, -d / 2); put(b.group, rbox(w, 0.3, d, lack, 0), 0, h - 0.15, -d / 2);
  const rows = 4, rh = (h - 0.46) / rows, r = Math.min(0.165, rh * 0.42), cols = Math.floor((w - 0.2) / (r * 2 + 0.05)), rnd = rng(b.id), frei = cols + 2;
  const reel = (g: THREE.Object3D): void => { put(g, cyl(r, r, 0.012, blech, 22), 0, 0, 0, PI / 2); put(g, cyl(r * 0.8, r * 0.8, 0.018, band, 20), 0, 0, 0, PI / 2); put(g, cyl(r * 0.3, r * 0.3, 0.024, papier, 14), 0, 0, 0, PI / 2); for (let i = 0; i < 3; i++) put(g, rbox(r * 1.9, r * 0.14, 0.022, blech, 0), 0, 0, 0, 0, 0, (i * PI) / 3); };
  const dreht: { g: THREE.Object3D; v: number }[] = [];
  for (let y = 0; y < rows; y++) {
    const cy = 0.16 + rh * (y + 0.5);
    put(b.group, rbox(w - 0.1, 0.02, d - 0.06, lack, 0), 0, 0.16 + rh * y, -d / 2); put(b.group, rbox(w - 0.16, 0.012, 0.02, leiste, 0), 0, 0.16 + rh * (y + 1) - 0.03, -0.09);
    for (let x = 0; x < cols; x++) {
      const px = (x - (cols - 1) / 2) * ((w - 0.16) / cols), nr = y * cols + x;
      if (nr === frei) { put(b.group, b.sign('0417', { width: 0.2, aspect: 2.4, bg: '#e6dcb4', fg: '#2a1c14' }), px, cy, -d + 0.05); continue; }
      if (rnd() < 0.3 && dreht.length < 9) { const g = put(b.group, part('spule'), px, cy, -0.2, 0, 0, rnd() * 6); reel(g); bake(g); dreht.push({ g, v: (0.4 + rnd()) * (rnd() < 0.5 ? -1 : 1) }); } else reel(put(b.group, new THREE.Group(), px + (rnd() - 0.5) * 0.02, cy, -0.2, 0, 0, rnd() * 6));
    }
  }
  // Glastüren mit Sprossen
  for (const x of [-w / 2 + 0.05, 0, w / 2 - 0.05]) put(b.group, rbox(0.06, h - 0.46, 0.035, lack, 0), x, 0.16 + (h - 0.46) / 2, -0.01);
  put(b.group, rbox(w - 0.1, h - 0.46, 0.006, b.m({ color: 'sky', opacity: 0.1, roughness: 0.5, grime: 1.6 } as never), 0), 0, 0.16 + (h - 0.46) / 2, -0.035);
  for (const s of [-1, 1]) put(b.group, rbox(0.018, 0.16, 0.03, b.m('metal'), 0), s * 0.06, 1.05, 0.02);
  put(b.group, rbox(0.74, 0.21, 0.02, black, 0), 0, h - 0.15, 0.005);
  const s = put(b.group, label(tr('400 STIMMEN\n20 GRAD'), { width: 0.68, aspect: 3.8, glow: true, bg: '#14201d', fg: '#ffb27a' }), 0, h - 0.15, 0.017);
  for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) rod(b.group, [x, h, -d / 2], [x, 3, -d / 2], 0.07, b.m({ color: 'brown', grime: 1.8 } as never), 12);
  let speed = 0.5, now = 0.5; b.onUpdate((dt) => { now += (speed - now) * Math.min(1, dt * 1.5); for (const q of dreht) q.g.rotation.z += dt * q.v * now; });
  b.api('setState', ((v: KesselState) => { speed = v === 'scream' ? 14 : v === 'loud' ? 2.4 : v === 'still' ? 0 : 0.5; }) as never);
  b.api('setText', ((t: string) => s.userData.setText(t)) as never);
  b.collide(w, d, h, { cz: -d / 2 });
});

registerProp('bandhalde', (b) => {
  /** Womit hier geheizt wird: Spulen und Bandsalat statt Kohle. Ursprung am Boden in der Mitte. params: r */
  const r = b.p('r', 0.85), rnd = rng(b.id), band = b.m({ color: 'black', roughness: 0.42, grime: 0.5, doubleSided: true } as never), braun = b.m({ color: 'brown', roughness: 0.45, grime: 0.8, doubleSided: true } as never), blech = b.m({ color: 'clay', roughness: 0.6, grime: 1.6 } as never), hoehe = (q: number): number => r * 0.72 * Math.max(0, 1 - q * q);
  const haufen = new THREE.SphereGeometry(1, 22, 10, 0, PI2, 0, PI / 2), p = haufen.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const k = 0.88 + 0.16 * Math.sin(p.getX(i) * 9 + p.getZ(i) * 5) * Math.cos(p.getZ(i) * 8); p.setXYZ(i, p.getX(i) * r * k, p.getY(i) * r * 0.6 * k, p.getZ(i) * r * 0.85 * k); }
  haufen.computeVertexNormals(); eigen(b.group, haufen, band);
  for (let i = 0; i < 30; i++) {
    const a = rnd() * PI2, q = Math.sqrt(rnd()) * 0.95, s = 0.09 + rnd() * 0.07, g = put(b.group, new THREE.Group(), Math.cos(a) * q * r, hoehe(q) * 0.92 + 0.03, Math.sin(a) * q * r * 0.85, -PI / 2 + Math.sin(a) * q * 0.9 + (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 1.2, rnd() * 6);
    for (const z of [-0.012, 0.012]) { put(g, torus(s, 0.006, blech), 0, 0, z); for (let k = 0; k < 3; k++) put(g, rbox(s * 2, 0.022, 0.004, blech, 0), 0, 0, z, 0, 0, (k * PI) / 3); }
    put(g, cyl(s * 0.75, s * 0.75, 0.018, braun, 16), 0, 0, 0, PI / 2);
  }
  // Loses Band: flache Schlaufen, die über den Haufen und auf den Boden laufen
  for (let i = 0; i < 16; i++) {
    const a = rnd() * PI2, pts: THREE.Vector3[] = [];
    for (let k = 0; k < 7; k++) { const q = 0.25 + (k / 6) * (0.75 + rnd() * 0.35), w = a + Math.sin(k * 1.7 + i) * 0.55; pts.push(new THREE.Vector3(Math.cos(w) * q * r, hoehe(q) + 0.02 + rnd() * 0.1, Math.sin(w) * q * r * 0.85)); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.011, 3); eigen(b.group, g, i % 3 ? band : braun);
  }
  const sh = put(b.group, new THREE.Group(), -r * 0.35, 0.42, r * 0.35, deg(-38), -0.5, 0); rod(sh, [0, 0, 0], [0, 1.15, 0], 0.017, b.m('wood')); put(sh, rbox(0.12, 0.03, 0.03, b.m('wood'), 0), 0, 1.16, 0); put(sh, rbox(0.25, 0.32, 0.012, b.m('metal'), 0), 0, -0.13, 0);
  b.collide(r * 1.5, r * 1.3, 0.6);
});

registerProp('stahlstuetze', (b) => {
  // Genieteter Doppel-T-Träger. params: h, w
  const h = b.p('h', 3), w = b.p('w', 0.24), m = b.m({ color: 'petrol', roughness: 0.6, grime: 2 } as never), rost = b.m({ color: 'brown', roughness: 0.8, grime: 1.8 } as never);
  for (const s of [-1, 1]) put(b.group, rbox(w, h, 0.03, m, 0), 0, h / 2, s * (w / 2 - 0.015));
  put(b.group, rbox(0.03, h, w - 0.04, m, 0), 0, h / 2, 0);
  for (const y of [0.03, h - 0.03]) put(b.group, rbox(w + 0.14, 0.06, w + 0.14, rost, 0), 0, y, 0);
  for (let y = 0.2; y < h - 0.1; y += 0.22) for (const s of [-1, 1]) for (const x of [-1, 1]) put(b.group, ball(0.014, rost, 6), x * (w / 2 - 0.04), y, s * (w / 2 + 0.002));
  b.collide(w, w, h);
});

registerProp('riffelblech', (b) => {
  // Bodenplatten vor dem Kessel mit Ablaufrinne. params: w, d
  const w = b.p('w', 3.4), d = b.p('d', 1.6), m = b.m({ color: 'black', roughness: 0.6, metalness: 0.35, grime: 1.8 } as never), rost = b.m({ color: 'brown', roughness: 0.8, grime: 2 } as never), n = Math.round(w / 0.85);
  for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w; put(b.group, rbox(w / n - 0.015, 0.01, d, m, 0), x, 0.004, 0); for (let k = 0; k < 40; k++) put(b.group, rbox(0.05, 0.005, 0.012, rost, 0), x + ((k % 5) - 2) * 0.16, 0.011, (Math.floor(k / 5) - 3.5) * (d / 8.2), 0, k % 2 ? 0.7 : -0.7, 0); }
});
