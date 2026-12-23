import * as THREE from 'three';
import { ball, cyl, part, picture, put, rbox } from '../build/shapes';
import { Schattenriss, type Steher } from '../build/schattenriss';
import { band, blende, gedreht, lack, rahmen, ring, schlauch, schrauben, stahl } from './geraet';
import { messing } from './moebelbau';
import { registerProp, watched, type PropBuild } from './registry';
import { rng, rod } from './rooms2';
import { tr } from '../../i18n/lang';

/**
 * Das Lichtstudio (docs/world.md, „Lichtstudio“). Die Hohlkehle hinter dem Hocker ist mit Leuchtfarbe gestrichen: Ein Blitz lädt sie auf, und wo
 * jemand im Licht stand, bleibt sein Schatten auf der Wand, wenn er selbst längst weg ist. Davor eine alte Atelierkamera, deren Blende
 * mit den Augen des Spielers zugeht, und zwei Flügel aus Blitzschalen, die vom Hocker aus wie ein Facettenauge aussehen.
 */
const PI = Math.PI, deg = THREE.MathUtils.degToRad;
/** Papierbahn: Breite, Höhe, Radius der Kehle, so weit läuft sie auf dem Boden aus. */
export const KEHLE = { w: 4.4, h: 2.85, r: 0.55, vor: 2.05 } as const;
/** Linse der Studiokamera, vom Fuß der Kehle aus gesehen. */
export const LINSE = { y: 1.36, z: 3.3 } as const;
/** Sekunden, in denen das Nachleuchten auf ein Drittel fällt. Ganz aus geht es nie. */
const HALT = 16, REST = 0.2;
/** Abstand des Schattens von der Wand, Schritt für Schritt. Am Ende fehlt er. */
export const SCHRITTE = [1.2, 1.6, 2.0, 2.35, 2.65] as const;

const frei = <T extends THREE.Mesh>(parent: THREE.Object3D, m: T, x = 0, y = 0, z = 0): T => { m.userData.ownGeometry = m.userData.keep = true; return put(parent, m, x, y, z); };

registerProp('leuchtwand', (b) => {
  /**
   * Ursprung am Boden auf der Rückwand, vorn ist +Z. params: geist (der Schatten vom Nachmittag steht noch da und kommt näher, wenn niemand hinsieht).
   * api: blitz(renderer, objekte, leute) belichtet neu, getLeuchten() 0..1, schritt() wie weit der Geist ist (-1: keiner).
   */
  const { w, h, r, vor } = KEHLE;
  const riss = new Schattenriss(b, { w: w + 0.6, unten: -1.7, oben: h + 0.1 }, 'schatten');
  const u: Record<string, THREE.IUniform> = { uLwRiss: { value: riss.target.texture }, uLwM: { value: riss.matrix }, uLwGlut: { value: 0.1 }, uLwDa: { value: 0 }, uLwAlt: { value: 0 } };
  // Profil der Bahn: senkrecht herunter, Viertelkreis, auf dem Boden aus
  const profil: [number, number][] = [[h, 0.02], [h * 0.6, 0.02], [r, 0.02]];
  for (let i = 1; i <= 10; i++) { const a = (i / 10) * (PI / 2); profil.push([r - Math.sin(a) * (r - 0.012), 0.02 + (1 - Math.cos(a)) * r]); }
  profil.push([0.012, (r + vor) / 2], [0.012, vor]);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  profil.forEach(([y, z], i) => { for (const s of [-1, 1]) { pos.push((s * w) / 2, y, z); uv.push((s + 1) / 2, i / (profil.length - 1)); } if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const mat = b.ctx.style.materials.make({ color: 'white', roughness: 0.95, grime: 0.7, bump: 0.3 } as never) as THREE.MeshStandardMaterial, vorher = mat.onBeforeCompile?.bind(mat), key = mat.customProgramCacheKey?.bind(mat);
  if (vorher && mat.isMeshStandardMaterial) {
    mat.onBeforeCompile = (s, re) => {
      vorher(s, re);
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D uLwRiss; uniform mat4 uLwM; uniform float uLwGlut, uLwDa, uLwAlt; float lwSchatten, lwNah; vec3 lwFarbe;
          float lwH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float lwN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lwH(i), lwH(i + vec2(1, 0)), f.x), mix(lwH(i + vec2(0, 1)), lwH(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <normal_fragment_maps>', `
          { vec4 q = uLwM * vec4(vSbWorldPos, 1.0); vec2 p = q.xy / q.w * 0.5 + 0.5; float innen = step(0.004, p.x) * step(p.x, 0.996) * step(0.004, p.y) * step(p.y, 0.996);
            lwSchatten = innen * uLwDa * smoothstep(0.15, 0.85, texture2D(uLwRiss, p, 0.6 + uLwAlt).a);
            // Der Blitz trifft die Mitte am stärksten
            lwNah = 1.0 - smoothstep(0.1, 0.72, length((p - vec2(0.5, 0.62)) * vec2(1.0, 0.85))) * 0.86;
            // Mit der Rolle gestrichen: Bahnen, dünne Stellen
            float strich = 0.82 + 0.13 * lwN(vec2(vSbWorldPos.z * 9.0, vSbWorldPos.y * 0.7)) + 0.12 * lwN(vSbWorldPos.zy * vec2(46.0, 5.0));
            lwFarbe = mix(vec3(0.10, 0.95, 0.44), vec3(0.30, 1.0, 0.62), uLwGlut) * strich;
            diffuseColor.rgb *= vec3(0.66, 0.92, 0.76) * (0.93 + 0.07 * strich); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.6, 0.78), lwSchatten) * mix(0.55, 1.0, smoothstep(0.0, 0.7, vSbWorldPos.y)); }
          #include <normal_fragment_maps>`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lwFarbe * uLwGlut * lwNah * mix(1.0, 0.035, lwSchatten);');
    };
    mat.customProgramCacheKey = () => `${key?.() ?? ''}:leuchtwand`;
  }
  const bahn = frei(b.group, new THREE.Mesh(geo, mat)); bahn.receiveShadow = true;
  bahn.userData.dispose = () => { riss.dispose(); mat.dispose(); };

  // Aufhängung: Rolle oben, Rohrständer, Klemmen; vorn mit Klebeband auf den Dielen
  const st = stahl(b), dunkel = blende(b);
  put(b.group, cyl(0.075, 0.075, w + 0.1, b.m({ color: 'white', grime: 1 } as never), 18), 0, h + 0.05, 0.075, 0, 0, PI / 2);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.1);
    put(b.group, cyl(0.1, 0.1, 0.02, dunkel, 18), s * (w / 2 + 0.06), h + 0.05, 0.075, 0, 0, PI / 2);
    rod(b.group, [x, 0, 0.075], [x, h + 0.1, 0.075], 0.022, st, 10); put(b.group, cyl(0.05, 0.06, 0.03, dunkel, 14), x, 0.015, 0.075);
    for (const y of [0.9, 1.7, 2.4]) { put(b.group, rbox(0.1, 0.05, 0.03, dunkel, 0), s * (w / 2 + 0.02), y, 0.04); put(b.group, ball(0.014, b.m({ color: 'coral', roughness: 0.5 } as never), 8), s * (w / 2 + 0.03), y, 0.065); }
    for (let i = 0; i < 3; i++) put(b.group, rbox(0.09, 0.002, 0.2, b.m({ color: 'cream', grime: 1.4 } as never), 0), s * (w / 2 - 0.02), 0.015, 0.8 + i * 0.55, 0, s * 0.12 * (i - 1));
  }
  for (let i = 0; i < 5; i++) put(b.group, rbox(0.2, 0.002, 0.07, b.m({ color: 'cream', grime: 1.4 } as never), 0), -1.9 + i * 0.95, 0.015, vor, 0, Math.sin(i * 7) * 0.1);
  put(b.group, b.sign(tr('NACHLEUCHTFARBE\nBitte nicht anlehnen'), { width: 0.34, aspect: 2.6, bg: '#e2b04a', fg: '#1b1512' }), w / 2 + 0.1, 1.35, 0.1);

  // Widerschein auf Boden und Decke, ohne eigene Lampe
  const scheinU = { uK: { value: 0 } }, scheinMat = new THREE.ShaderMaterial({
    uniforms: scheinU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uK; varying vec2 vUv; void main() { float x = abs(vUv.x - 0.5) * 2.0, y = 1.0 - vUv.y; float f = smoothstep(1.0, 0.25, x) * pow(1.0 - y, 1.8); gl_FragColor = vec4(vec3(0.10, 0.95, 0.44) * f * uK, 1.0); }',
  });
  const licht = part('widerschein'); put(b.group, licht);
  const boden = frei(licht, new THREE.Mesh(new THREE.PlaneGeometry(w + 1.4, 3.2), scheinMat), 0, 0.008, vor + 1.6); boden.rotation.x = -PI / 2; boden.renderOrder = 3; boden.userData.dispose = () => scheinMat.dispose();

  const von = new THREE.Vector3(0, LINSE.y, LINSE.z), welt = new THREE.Vector3();
  let ladung = b.p('geist', false) ? 0.25 : 0.6, glut = 0.1, alter = 0, geist = b.p('geist', false) ? 0 : -1, offen = geist >= 0, gesehen = 0, weg = 0;
  /** Der Schatten vom Nachmittag: ohne jemanden, der ihn wirft. */
  const geistLeute = (): Steher[] => {
    if (geist < 0 || geist >= SCHRITTE.length) return [];
    b.group.updateWorldMatrix(true, false);
    b.group.localToWorld(welt.set(0.12, 0, SCHRITTE[geist]));
    return [{ x: welt.x, z: welt.z, rot: b.group.rotation.y, pose: 'gerade' }];
  };
  bahn.onBeforeRender = (renderer) => {
    if (!offen) return;
    const leute = geistLeute();
    if (!riss.bereit(leute)) return;
    offen = false; riss.belichte(renderer, von, [], leute); u.uLwDa.value = 1; u.uLwAlt.value = 1.2;
  };
  b.onUpdate((dt) => {
    const an = b.ctx.roomLightsOn(b.roomId);
    alter += dt;
    if (an) ladung = Math.max(ladung - dt / 6, 0.6); else ladung += (0 - ladung) * Math.min(1, dt / HALT);
    const soll = an ? 0.07 + Math.max(0, ladung - 0.6) * 0.5 : REST + 0.6 * Math.min(1.1, ladung);
    glut += (soll - glut) * Math.min(1, dt * (soll > glut ? 9 : 1.4));
    u.uLwGlut.value = glut; scheinU.uK.value = an ? 0 : glut * 0.2;
    if (geist < 0) { u.uLwAlt.value = Math.min(1.6, alter * 0.03); return; }
    if (watched(b)) { gesehen += dt; weg = 0; } else weg += dt;
    if (geist < SCHRITTE.length && gesehen > 1.5 && weg > 1.2) { geist++; gesehen = 0; offen = true; }
  });
  b.api('blitz', ((renderer: THREE.WebGLRenderer | null, objekte: THREE.Object3D[] = [], leute: Steher[] = []) => {
    geist = -1; offen = false; ladung = 1.25; alter = 0;
    if (!renderer) return;
    riss.belichte(renderer, von, objekte, leute); u.uLwDa.value = 1; u.uLwAlt.value = 0;
  }) as never);
  b.api('getLeuchten', (() => glut) as never);
  b.api('schritt', (() => geist) as never);
  // Bis in die Raumecken: Neben der Wand blieb sonst eine Tasche, in der man hinter dem Tonband festklemmt
  b.collide(w + 1.7, 0.2, h, { cz: 0.08 });
});

// ---------------------------------------------------------------- Blitzflügel

registerProp('blitzfluegel', (b) => {
  /** Fahrbarer Rahmen mit versetzten Reihen aus Blitzschalen, schaut nach +Z. api: blitz(). Glimmt mit dem Raumlicht. */
  const st = stahl(b), dunkel = blende(b), blau = lack(b, 'petrol'), R = 0.15, dx = 0.31, dy = 0.272, y0 = 0.62;
  const plaetze: [number, number][] = [];
  for (let j = 0; j < 8; j++) for (let i = 0; i < (j % 2 ? 3 : 4); i++) plaetze.push([(i - (j % 2 ? 1 : 1.5)) * dx, y0 + j * dy]);
  const H = y0 + 7 * dy + R + 0.06, B = 4 * dx + 0.06;
  for (const s of [-1, 1]) { rod(b.group, [(s * B) / 2, 0.1, -0.04], [(s * B) / 2, H, -0.04], 0.022, blau, 10); put(b.group, rbox(0.06, 0.05, 0.62, blau, 0), (s * B) / 2, 0.11, -0.04); for (const z of [-0.3, 0.22]) put(b.group, cyl(0.045, 0.045, 0.03, dunkel, 14), (s * B) / 2, 0.045, z, 0, 0, PI / 2); }
  for (const y of [0.42, H]) rod(b.group, [-B / 2, y, -0.04], [B / 2, y, -0.04], 0.022, blau, 10);
  for (let j = 0; j < 8; j++) rod(b.group, [-B / 2, y0 + j * dy, -0.075], [B / 2, y0 + j * dy, -0.075], 0.008, st, 6);
  // Kondensatorkasten unten, Kabelbündel nach oben
  put(b.group, rbox(0.62, 0.24, 0.26, dunkel, 0.01), 0, 0.27, -0.1); schrauben(b, b.group, 0.56, 0.18, 0.03, 0.008, 0, 0.27); band(b, b.group, tr('HOCHSPANNUNG'), 0.3, 0, 0.27, 0.034, '#e2b04a', '#1b1512', 5);
  for (const s of [-1, 1]) schlauch(b.group, [[s * 0.2, 0.36, -0.14], [s * 0.34, 0.8, -0.14], [s * 0.1, 1.5, -0.13], [s * 0.3, H - 0.3, -0.12]], 0.012, dunkel, 18);

  const n = plaetze.length, mm = new THREE.Matrix4(), feld = part('schalen'); put(b.group, feld);
  const reihe = (geo: THREE.BufferGeometry, m: THREE.Material, dispose = false): THREE.InstancedMesh => {
    geo.rotateX(PI / 2);
    const im = new THREE.InstancedMesh(geo, m, n); plaetze.forEach(([x, y], i) => im.setMatrixAt(i, mm.makeTranslation(x, y, 0)));
    im.userData.dispose = () => { im.dispose(); if (dispose) m.dispose(); }; im.receiveShadow = true; im.computeBoundingSphere(); return frei(feld, im);
  };
  const lathe = (p: [number, number][], seg = 18): THREE.BufferGeometry => new THREE.LatheGeometry(p.map(([a, c]) => new THREE.Vector2(a, c)), seg);
  // Außen schwarzes Blech, innen gehämmertes Silber
  const huelle = reihe(lathe([[0, -0.07], [0.04, -0.07], [0.05, -0.03], [0.1, 0.0], [R - 0.004, 0.085], [R, 0.09]]), b.m({ color: 'black', roughness: 0.6, grime: 0.8, doubleSided: true } as never)); huelle.castShadow = true;
  reihe(lathe([[0, -0.006], [0.045, 0.0], [0.1, 0.03], [R - 0.012, 0.086], [R, 0.09]]), b.m({ color: 'clay', roughness: 0.32, metalness: 0.6, grime: 0.8, doubleSided: true } as never));
  const birne = new THREE.MeshBasicMaterial({ color: 0x000000 });
  reihe(lathe([[0, 0.085], [0.02, 0.078], [0.03, 0.055], [0.024, 0.03], [0.012, 0.01]].reverse() as [number, number][], 12), birne, true);
  // Der Lichtfleck in der Schale
  const u = { uK: { value: 0 } }, hof = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uK; varying vec2 vUv; void main() { float r = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.8, 0.52) * (smoothstep(1.0, 0.1, r) * 0.55 + smoothstep(0.08, 0.0, abs(r - 0.72)) * 0.12) * uK, 1.0); }' });
  const kreis = new THREE.CircleGeometry(R - 0.012, 20); kreis.rotateX(-PI / 2); kreis.translate(0, 0.087, 0); reihe(kreis, hof, true);

  let blitz = 0, k = 0;
  const warm = new THREE.Color(1, 0.72, 0.4), weiss = new THREE.Color(1, 0.97, 0.9), c = new THREE.Color();
  b.onUpdate((dt) => {
    const soll = b.ctx.roomLightsOn(b.roomId) ? 0.95 : 0;
    k += (soll - k) * Math.min(1, dt * 5); blitz *= Math.exp(-dt * 3.2);
    birne.color.copy(c.copy(warm).lerp(weiss, Math.min(1, blitz))).multiplyScalar(0.035 + k * 1.1 + blitz * 3); u.uK.value = k * 0.7 + blitz * 2.4;
  });
  b.api('blitz', ((stark = 1) => { blitz = stark; }) as never);
  b.anchor('light', put(b.group, new THREE.Object3D(), 0, 1.6, 0.1));
  b.collide(B, 0.34, H, { cz: -0.03 });
});

// ---------------------------------------------------------------- Atelierkamera

/** Alte Plattenkamera auf Gusssäule. Die Linse schaut nach +Z, hinten steht auf der Mattscheibe die Welt kopf. Gibt den Punkt der Linse zurück. */
export function buildAtelierkamera(b: PropBuild, parent: THREE.Object3D): THREE.Object3D {
  const holz = b.m('wood'), gold = messing(b), guss = b.m({ color: 'black', roughness: 0.6, metalness: 0.3, grime: 1.2 } as never), Y = LINSE.y;
  // Fuß mit drei Klauen und Rollen, Säule mit Handrad
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + PI, s = Math.sin(a), c = Math.cos(a);
    schlauch(parent, [[s * 0.03, 0.34, c * 0.03], [s * 0.13, 0.2, c * 0.13], [s * 0.26, 0.11, c * 0.26], [s * 0.34, 0.09, c * 0.34]], 0.026, guss, 12);
    put(parent, cyl(0.042, 0.042, 0.028, guss, 14), s * 0.34, 0.043, c * 0.34, 0, a, PI / 2); ring(parent, 0.042, 0.005, gold, s * 0.34, 0.043, c * 0.34, 0, a + PI / 2);
  }
  put(parent, cyl(0.045, 0.06, 0.5, guss, 16), 0, 0.5, 0); put(parent, cyl(0.032, 0.032, 0.5, stahl(b), 14), 0, 0.95, 0);
  for (const y of [0.3, 0.74]) put(parent, cyl(0.066, 0.066, 0.03, gold, 18), 0, y, 0);
  ring(parent, 0.085, 0.009, gold, 0.13, 0.7, 0, 0, PI / 2); for (let i = 0; i < 3; i++) put(parent, rbox(0.008, 0.165, 0.01, gold, 0), 0.13, 0.7, 0, (i * PI) / 3); rod(parent, [0.03, 0.7, 0], [0.15, 0.7, 0], 0.01, gold, 8);
  // Laufboden aus Nussbaum mit Zahnstangen
  put(parent, rbox(0.34, 0.035, 0.62, holz, 0.006), 0, Y - 0.225, 0.02); for (const s of [-1, 1]) { put(parent, rbox(0.016, 0.012, 0.6, gold, 0), s * 0.12, Y - 0.202, 0.02); put(parent, cyl(0.022, 0.022, 0.02, gold, 14), s * 0.185, Y - 0.215, 0.18, 0, 0, PI / 2); }
  put(parent, cyl(0.09, 0.07, 0.05, guss, 16), 0, Y - 0.265, 0);
  // Rückteil, Balgen, Vorderteil
  const rahmenAn = (size: number, z: number, t: number): void => { for (const s of [-1, 1]) { put(parent, rbox(0.035, size, t, holz, 0), s * (size / 2 - 0.0175), Y, z); put(parent, rbox(size, 0.035, t, holz, 0), 0, Y + s * (size / 2 - 0.0175), z); for (const q of [-1, 1]) put(parent, rbox(0.05, 0.05, t + 0.006, gold, 0), s * (size / 2 - 0.018), Y + q * (size / 2 - 0.018), z); } };
  rahmenAn(0.42, -0.2, 0.075); rahmenAn(0.3, 0.21, 0.04);
  const falten: THREE.Vector2[] = []; for (let i = 0; i <= 18; i++) { const t = i / 18; falten.push(new THREE.Vector2(((0.375 - 0.12 * t) * (i % 2 ? 0.9 : 1)) / Math.SQRT2, t * 0.37)); }
  const balg = new THREE.LatheGeometry(falten, 4, PI / 4).toNonIndexed(); balg.computeVertexNormals();
  put(parent, new THREE.Mesh(balg, b.m({ color: 'coral', pattern: 'leder', patternInObjectSpace: true, roughness: 0.6, grime: 1.6, doubleSided: true } as never)), 0, Y, -0.165, PI / 2);
  put(parent, rbox(0.24, 0.24, 0.02, holz, 0), 0, Y, 0.215);
  // Objektiv: Messingrohr, darin eine echte Blende
  gedreht(parent, [[0.115, 0], [0.115, 0.012], [0.098, 0.016], [0.098, 0.06], [0.104, 0.064], [0.104, 0.078], [0.098, 0.082], [0.098, 0.13], [0.112, 0.134], [0.112, 0.15], [0.1, 0.152], [0.092, 0.146], [0.086, 0.09]], gold, 0, Y, 0.225, 32);
  put(parent, cyl(0.096, 0.096, 0.004, b.m({ color: 'black', roughness: 1 } as never), 24), 0, Y, 0.262, PI / 2);
  const tief = part('tiefe'); put(parent, tief, 0, Y, 0.268);
  const auge = new THREE.MeshBasicMaterial({ color: 0x140604 }); const pup = frei(tief, new THREE.Mesh(new THREE.CircleGeometry(0.062, 24), auge)); pup.userData.dispose = () => auge.dispose();
  const lamellen: THREE.Group[] = [], blatt = [0, 1, 2].map((i) => b.m({ color: (['brown', 'cloth', 'black'] as const)[i], roughness: 0.38, metalness: 0.5, grime: 1.2, doubleSided: true } as never)), N = 9;
  for (let i = 0; i < N; i++) { const g = put(tief, new THREE.Group(), 0, 0, 0.003 + i * 0.0006, 0, 0, (i / N) * PI * 2), f = put(g, new THREE.Group()); put(f, cyl(0.036, 0.036, 0.0008, blatt[i % 3], 20), 0, 0, 0, PI / 2); lamellen.push(f); }
  const glas = new THREE.MeshBasicMaterial({ color: 0x6a86c8, transparent: true, opacity: 0.05, depthWrite: false }), linse = frei(tief, new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 8, 0, PI * 2, 0, 0.75), glas), 0, 0, -0.03); linse.rotation.x = PI / 2; linse.userData.dispose = () => glas.dispose();
  // Mattscheibe: das Studio steht kopf. Nachts sitzt dort jemand.
  const scheibe = picture(0.33, 0.33, (g, W, H) => malMattscheibe(g, W, H, b.p('besetzt', false)), 256), alt = scheibe.material as THREE.MeshStandardMaterial;
  if (alt.map) { scheibe.material = new THREE.MeshBasicMaterial({ map: alt.map, color: new THREE.Color(0.5, 0.5, 0.5) }); alt.dispose(); }
  put(parent, scheibe, 0, Y, -0.241, 0, PI);
  put(parent, rahmen(0.37, 0.37, 0.32, 0.32, 0.008, gold, 0.004), 0, Y, -0.24, 0, PI);
  // Einstelltuch, über den Kasten zurückgeschlagen
  const tuch = new THREE.PlaneGeometry(0.62, 0.86, 14, 16), p = tuch.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), s = p.getY(i) + 0.43, kante = 0.23, falte = Math.sin(x * 34 + s * 5) * 0.012, ueber = Math.max(0, Math.abs(x) - kante);
    p.setXYZ(i, Math.sign(x) * Math.min(Math.abs(x), kante) + Math.sign(x) * (ueber * 0.12 + falte * 0.5), Y + 0.222 - ueber * 2.6 + Math.abs(falte) * 0.6 - Math.max(0, s - 0.42) * 0.22, -0.25 + s * 0.5);
  }
  tuch.computeVertexNormals(); put(parent, new THREE.Mesh(tuch, b.m({ color: 'cloth', pattern: 'stoff', patternColor: 'black', patternInObjectSpace: true, roughness: 1, grime: 0.8, doubleSided: true } as never)), 0, 0, 0);
  // Drahtauslöser
  schlauch(parent, [[0.1, Y, 0.3], [0.2, Y - 0.05, 0.3], [0.24, Y - 0.3, 0.1], [0.23, Y - 0.42, -0.12]], 0.005, b.m({ color: 'coral', roughness: 0.6 } as never), 20); put(parent, cyl(0.011, 0.014, 0.05, gold, 10), 0.23, Y - 0.44, -0.12);

  let auf = 0.6, zu = 0;
  b.onUpdate((dt, t) => {
    zu = Math.max(0, zu - dt);
    // Die Blende macht die Augen mit dem Spieler zu
    const soll = b.ctx.eyesClosed || zu > 0 ? 0 : 0.62 + 0.06 * Math.sin(t * 0.7);
    if (Math.abs(auf - soll) < 0.002) return;
    auf += (soll - auf) * Math.min(1, dt * (soll < auf ? 22 : 7));
    for (const f of lamellen) f.position.x = 0.031 + auf * 0.047;
  });
  for (const f of lamellen) f.position.x = 0.059;
  b.api('blitz', (() => { zu = 0.35; }) as never);
  return put(parent, new THREE.Object3D(), 0, Y, 0.36);
}

function malMattscheibe(g: CanvasRenderingContext2D, W: number, H: number, besetzt: boolean): void {
  g.save(); g.translate(W, H); g.rotate(PI);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#5f8f72'); bg.addColorStop(0.7, '#8fc79f'); bg.addColorStop(1, '#6d9c7c'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = '#17231c'; g.fillRect(0, 0, W * 0.09, H); g.fillRect(W * 0.91, 0, W * 0.09, H);
  const cx = W / 2, sitz = H * 0.66;
  g.strokeStyle = '#2b2a22'; g.lineWidth = W * 0.018; g.beginPath(); g.moveTo(cx, sitz); g.lineTo(cx, H * 0.86); g.stroke();
  g.fillStyle = '#caa04a'; g.beginPath(); g.ellipse(cx, sitz, W * 0.085, H * 0.02, 0, 0, 7); g.fill(); g.fillStyle = '#2b2a22'; g.beginPath(); g.ellipse(cx, H * 0.86, W * 0.08, H * 0.018, 0, 0, 7); g.fill();
  if (besetzt) {
    g.fillStyle = '#0d120f'; g.beginPath(); g.ellipse(cx, H * 0.27, W * 0.055, H * 0.075, 0, 0, 7); g.fill(); g.fillRect(cx - W * 0.025, H * 0.32, W * 0.05, H * 0.06);
    g.beginPath(); g.moveTo(cx - W * 0.13, H * 0.42); g.quadraticCurveTo(cx, H * 0.34, cx + W * 0.13, H * 0.42); g.lineTo(cx + W * 0.1, sitz); g.lineTo(cx - W * 0.1, sitz); g.fill();
    for (const s of [-1, 1]) { g.fillRect(cx + s * W * 0.06 - W * 0.028, sitz - H * 0.02, W * 0.056, H * 0.23); g.fillRect(cx + s * W * 0.125 - W * 0.018, H * 0.42, W * 0.036, H * 0.22); }
  }
  g.restore();
  // Einstellraster, Fadenkreuz, dunkler Rand
  g.strokeStyle = 'rgba(20,16,10,0.4)'; g.lineWidth = 1; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo((i * W) / 8, 0); g.lineTo((i * W) / 8, H); g.moveTo(0, (i * H) / 8); g.lineTo(W, (i * H) / 8); g.stroke(); }
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(5,4,2,0.85)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------- Einrichtung

registerProp('farbrollen', (b) => {
  /** Hintergrundpapier auf Rollen an der Wand, mit Ketten zum Herunterlassen. Ursprung am Boden an der Wand. params: w, farben */
  const w = b.p('w', 2.5), farben = b.p<string[]>('farben', ['coral', 'sun', 'sky', 'lilac', 'orange']), dunkel = blende(b), st = stahl(b), rnd = rng(b.id);
  for (const s of [-1, 1]) { put(b.group, rbox(0.06, 1.5, 0.05, dunkel, 0), s * (w / 2 + 0.06), 2.2, 0.025); }
  farben.forEach((f, i) => {
    const y = 2.84 - i * 0.3, r = 0.075 + rnd() * 0.03, z = 0.17, m = b.m({ color: f, grime: 0.9, roughness: 0.9 } as never), lang = i === farben.length - 1 ? 0.95 : 0.08 + rnd() * 0.14;
    put(b.group, cyl(r, r, w, m, 20), 0, y, z, 0, 0, PI / 2); put(b.group, cyl(0.025, 0.025, w + 0.16, st, 10), 0, y, z, 0, 0, PI / 2);
    put(b.group, rbox(w, lang, 0.004, m, 0), 0, y - lang / 2, z + r); put(b.group, cyl(0.012, 0.012, w, st, 8), 0, y - lang, z + r, 0, 0, PI / 2);
    for (const s of [-1, 1]) put(b.group, rbox(0.03, 0.05, 0.2, dunkel, 0), s * (w / 2 + 0.06), y - 0.03, 0.12);
    put(b.group, cyl(0.045, 0.045, 0.02, dunkel, 14), w / 2 + 0.1, y, z, 0, 0, PI / 2);
    const x = w / 2 + 0.115, unten = 1.15 + i * 0.07; for (const q of [-1, 1]) rod(b.group, [x, y, z + q * 0.04], [x, unten, z + q * 0.028], 0.004, st, 4);
    put(b.group, ball(0.016, m, 8), x, unten, z);
  });
});

registerProp('messlinie', (b) => {
  /** Auf die Dielen gemalte Entfernungsskala von der Kamera zum Hocker (+Z), am Ende ein Kreuz. params: len */
  const len = b.p('len', 2.2), farbe = b.m({ color: 'cream', grime: 2, roughness: 0.95 } as never), rnd = rng(b.id);
  b.group.userData.flach = true;
  const strich = (w: number, d: number, x: number, z: number, ry = 0): void => { put(b.group, rbox(w, 0.002, d, farbe, 0), x, 0.0025, z, 0, ry); };
  for (let z = 0; z < len; z += 0.22) strich(0.022, 0.2 + rnd() * 0.018, 0, z + 0.1);
  for (let i = 0; i <= len * 10; i++) { const l = i % 10 === 0 ? 0.3 : i % 5 === 0 ? 0.18 : 0.09; strich(l - rnd() * 0.015, 0.009, 0, i / 10); }
  for (const s of [-1, 1]) strich(0.3, 0.03, 0, len + 0.08, s * PI / 4);
});

registerProp('leuchtschrift_studio', (b) => {
  /** Kasten mit Birnenrand über der Tür: „Bitte lächeln.“ params: text, w. Geht mit dem Raumlicht an. */
  const w = b.p('w', 1.5), h = 0.42, gold = messing(b), kasten = part('birnen');
  put(b.group, rbox(w + 0.16, h + 0.16, 0.1, b.m({ color: 'coral', roughness: 0.5, grime: 1.1 } as never), 0.012), 0, 0, 0.05); put(b.group, rahmen(w + 0.02, h + 0.02, w - 0.02, h - 0.02, 0.01, gold, 0.01), 0, 0, 0.1);
  put(b.group, b.sign(b.p('text', tr('Bitte lächeln.')), { width: w - 0.02, aspect: (w - 0.02) / (h - 0.02), bg: '#f0e2ba', fg: '#5a1c12' }), 0, 0, 0.104);
  const m = new THREE.MeshBasicMaterial(), n: [number, number][] = [], nx = Math.round(w / 0.125);
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) n.push([-w / 2 - 0.04 + (i * (w + 0.08)) / nx, s * (h / 2 + 0.045)]);
  for (let i = 1; i < 4; i++) for (const s of [-1, 1]) n.push([s * (w / 2 + 0.045), -h / 2 - 0.045 + (i * (h + 0.09)) / 4]);
  const im = frei(kasten, new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 8, 6), m, n.length)), mm = new THREE.Matrix4(); n.forEach(([x, y], i) => im.setMatrixAt(i, mm.makeTranslation(x, y, 0.108))); im.userData.dispose = () => { im.dispose(); m.dispose(); };
  put(b.group, kasten);
  b.onUpdate(() => { const k = b.ctx.roomLightsOn(b.roomId) ? 1 : 0.05; m.color.setRGB(k * 1.25, k * 0.85, k * 0.42); });
});
