import * as THREE from 'three';
import { bake, ball, cyl, part, put, rbox } from '../build/shapes';
import { blende, gestanzt, lack, ring, stahl } from './geraet';
import { MIKRO, PUBLIKUM, REIHEN, SAAL, SITZE, SPIELERPLATZ } from '../levels/sendesaal';
import { registerProp, type PropBuild } from './registry';
import { rng, rod } from './rooms2';
import { tr } from '../../i18n/lang';

/**
 * Der Sendesaal (docs/world.md, „Sendesaal“) ist das Innere einer Kinoorgel, und das Publikum ist ihre Klaviatur:
 *   pfeifenwerk  32 Pfeifen steigen hinter der Bühne auf, laufen über die Decke und enden als Schalltrichter über je einem Platz.
 *                Macht der Spieler einen Fehler, läuft ein rotes Licht durch eine Pfeife, und wer darunter sitzt, steht auf.
 *                Eine 33. Pfeife hängt über dem Mikrofon und gehört Juna: Summt sie, leuchtet sie golden.
 *   spieltisch   Orgel mit Glassäulen, die mit jeder Stimme steigen. Niemand spielt, die Schuhe stehen noch auf den Pedalen.
 *   schwellwerk  Die Seitenwände sind Schwelljalousien: Wer spricht, dreht sie auf. Dahinter steht der Rest des Publikums.
 *   stimmbogen   Anzeige über der Tafel: wie viele schon mitsprechen.
 * Leuchtendes ist Shader oder Grundfarbe, keine Lampe: Die Zahl der Lichter bleibt gleich.
 */
const PI = Math.PI, clamp = THREE.MathUtils.clamp, deg = THREE.MathUtils.degToRad;
type Uniforms = Record<string, THREE.IUniform>;
const mat = (b: PropBuild, color: string, o: Record<string, unknown> = {}): THREE.Material => b.m({ color, ...o } as never);

/** Material des Stils mit zusätzlichem Leuchten. `kopf` und `rumpf` kommen in den Vertex-Shader, `glut` rechnet das Leuchten aus. */
function glutMaterial(b: PropBuild, name: string, spec: Record<string, unknown>, u: Uniforms, kopf: string, rumpf: string, varyings: string, glut: string): THREE.Material {
  const m = b.ctx.style.materials.make(spec as never) as THREE.MeshStandardMaterial, vorher = m.onBeforeCompile?.bind(m), key = m.customProgramCacheKey?.bind(m);
  if (!vorher || !m.isMeshStandardMaterial) return m;
  m.onBeforeCompile = (s, r) => {
    vorher(s, r);
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${varyings}\n${kopf}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${rumpf}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${varyings}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += ${glut};`);
  };
  m.customProgramCacheKey = () => `${key?.() ?? ''}:orgel:${name}`;
  return m;
}
function eigen(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = put(parent, new THREE.Mesh(geo, m), x, y, z);
  mesh.userData.ownGeometry = mesh.userData.keep = true;
  return mesh;
}
/** Was die Welt meldet: Mikro-Pegel (setLevel) und ob gerade eine Stimme aus einem Lautsprecher kommt (setTalk). */
function stimme(b: PropBuild): { mikro(): number; pegel(t: number): number } {
  let mikro = 0, redet = false;
  b.api('setLevel', ((v: number) => { mikro = v; }) as never);
  b.api('setTalk', ((v: boolean) => { redet = v; }) as never);
  const laut = (): number => clamp((mikro - 0.08) * 2, 0, 1);
  return { mikro: laut, pegel: (t) => Math.max(laut(), redet ? 0.3 + 0.5 * Math.abs(Math.sin(t * 8.1)) * (0.6 + 0.4 * Math.sin(t * 2.7)) : 0) };
}

// ---------------------------------------------------------------- Pfeifen

/** Nummer der Pfeife über Reihe `r`, Platz `s`. JUNA ist die eine über dem Mikrofon. */
export const pfeife = (r: number, s: number): number => s * 4 + r;
export const JUNA = 32;
const PFEIFEN = 33;
/** So lange läuft das Licht von der Bühne bis zum Platz (s). */
export const LAUFZEIT = 0.9;
/** Unterkante der Schalltrichter je Reihe: hoch genug, dass niemandem die Leinwand verdeckt wird. */
export const TRICHTER_Y = [3.42, 3.22, 3.14, 3.08] as const;

interface Punkt { p: THREE.Vector3; r: number }
/** Weg mit runden Ecken: gerade Stücke bleiben zwei Punkte, jede Ecke bekommt ein paar dazu. */
function ecken(pts: [number, number, number][], rund: number, r: number): Punkt[] {
  const v = pts.map((q) => new THREE.Vector3(...q)), out: Punkt[] = [{ p: v[0], r }];
  for (let i = 1; i < v.length - 1; i++) {
    const vor = v[i - 1].clone().sub(v[i]), nach = v[i + 1].clone().sub(v[i]), k = Math.min(rund, vor.length() * 0.49, nach.length() * 0.49);
    const a = v[i].clone().addScaledVector(vor.normalize(), k), c = v[i].clone().addScaledVector(nach.normalize(), k);
    for (let j = 0; j <= 4; j++) { const t = j / 4; out.push({ p: a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(v[i], 2 * t * (1 - t)).addScaledVector(c, t * t), r }); }
  }
  out.push({ p: v[v.length - 1], r });
  return out;
}
/** Sammelt Rohre in einer Geometrie. aNr: Nummer der Pfeife, aWeg: 0 am Fuß, 1 am Trichter. */
class Rohre {
  private readonly pos: number[] = []; private readonly nr: number[] = []; private readonly weg: number[] = []; private readonly idx: number[] = [];
  rohr(punkte: Punkt[], nr: number, seg = 9): void {
    let lang = 0; const l = punkte.map((q, i) => (i ? (lang += q.p.distanceTo(punkte[i - 1].p)) : 0));
    const t = new THREE.Vector3(), alt = new THREE.Vector3(), n = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), c = new THREE.Vector3(), start = this.pos.length / 3;
    punkte.forEach((pt, i) => {
      const a = punkte[Math.max(0, i - 1)].p, e = punkte[Math.min(punkte.length - 1, i + 1)].p;
      t.copy(e).sub(a); if (t.lengthSq() < 1e-9) t.copy(alt); t.normalize();
      if (i === 0) { n.set(1, 0, 0); if (Math.abs(t.x) > 0.9) n.set(0, 0, 1); n.addScaledVector(t, -n.dot(t)).normalize(); } else n.applyQuaternion(q.setFromUnitVectors(alt, t));
      alt.copy(t); c.crossVectors(t, n);
      for (let k = 0; k <= seg; k++) { const w = (k / seg) * PI * 2, x = Math.cos(w) * pt.r, y = Math.sin(w) * pt.r; this.pos.push(pt.p.x + n.x * x + c.x * y, pt.p.y + n.y * x + c.y * y, pt.p.z + n.z * x + c.z * y); this.nr.push(nr); this.weg.push(l[i] / lang); }
      if (i) for (let k = 0; k < seg; k++) { const o = start + (i - 1) * (seg + 1) + k, u = o + seg + 1; this.idx.push(o, o + 1, u, o + 1, u + 1, u); }
    });
  }
  fertig(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('aNr', new THREE.Float32BufferAttribute(this.nr, 1)); g.setAttribute('aWeg', new THREE.Float32BufferAttribute(this.weg, 1));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((this.pos.length / 3) * 2), 2)); g.setIndex(this.idx); g.computeVertexNormals();
    return g;
  }
}

registerProp('pfeifenwerk', (b) => {
  /**
   * Alle Pfeifen. Ursprung: Raumecke. api: puls(reihe, platz) Licht läuft los, der Trichter bleibt danach rot, gast(n) dasselbe für saal_r_<n>,
   * summ() Junas Pfeife, platz(an) nur der Trichter über dem Spielerplatz leuchtet, alle(an) alle Trichter rot, still() alles auf Anfang, rot() Zahl der roten Trichter
   */
  const u: Uniforms = { uPuls: { value: Array.from({ length: PFEIFEN }, () => new THREE.Vector2(-1, 0)) }, uAn: { value: new Array(PFEIFEN).fill(0) }, uHauch: { value: 0 }, uHell: { value: 1 } };
  const messing = glutMaterial(b, 'pfeife', { color: 'sun', roughness: 0.4, metalness: 0.25, grime: 1.3, doubleSided: true }, u,
    `attribute float aNr, aWeg; uniform vec2 uPuls[${PFEIFEN}]; uniform float uAn[${PFEIFEN}]; uniform float uHauch;`,
    `int orgelNr = int(aNr + 0.5); vec2 orgelP = uPuls[orgelNr]; vPfeife = vec4(aWeg, orgelP, uAn[orgelNr]); vJuna = aNr > 31.5 ? 1.0 : 0.0; vHauch = uHauch * (1.0 - smoothstep(0.0, 0.5, aWeg)); vBauch = 0.5 - 0.5 * normal.y;`,
    'varying vec4 vPfeife; varying float vJuna, vHauch, vBauch; uniform float uHell;',
    `mix(vec3(1.0, 0.13, 0.04), vec3(1.0, 0.68, 0.24), vJuna) * (vPfeife.z * (exp(-pow((vPfeife.x - vPfeife.y) / 0.045, 2.0)) + 0.35 * step(vPfeife.x, vPfeife.y) * exp((vPfeife.x - vPfeife.y) * 9.0)) + vPfeife.w * 0.3 * smoothstep(0.86, 1.0, vPfeife.x)) + vec3(1.0, 0.45, 0.12) * vHauch * 0.05 + diffuseColor.rgb * uHell * vBauch * vBauch * smoothstep(0.25, 0.55, vPfeife.x) * 0.2`);
  const holz = mat(b, 'wood', { roughness: 0.42, grime: 1 }), gold = mat(b, 'sun', { roughness: 0.4, metalness: 0.5, grime: 1 }), dunkel = blende(b);
  // Windlade: der Kasten, aus dem alle Pfeifen steigen
  const X0 = 0.52, Y0 = 0.72;
  put(b.group, rbox(0.34, Y0 - 0.3, 7.5, holz, 0.01), X0, (Y0 + 0.3) / 2, 4.5); put(b.group, rbox(0.4, 0.035, 7.56, gold, 0), X0, Y0, 4.5); put(b.group, rbox(0.38, 0.05, 7.54, dunkel, 0), X0, 0.33, 4.5);
  for (let i = 0; i < 8; i++) put(b.group, rbox(0.012, 0.24, 0.8, dunkel, 0), X0 + 0.172, 0.53, 4.5 + (i - 3.5) * 0.92);

  const rohre = new Rohre(), fuss: { z: number; mund: number }[] = [], enden: THREE.Vector3[] = new Array(PFEIFEN);
  for (let s = 0; s < 8; s++) for (let r = 0; r < 4; r++) {
    const nr = pfeife(r, s), z0 = 4.5 + (nr - 15.5) * 0.225, k = Math.abs(z0 - 4.5) / 3.6, kappe = 2.35 + 1.5 * k ** 1.25 + (nr % 2) * 0.05, R = 0.098, D = 0.052;
    const z1 = SITZE[s] + (r - 1.5) * 0.125, x1 = REIHEN[r] - 0.1, unten = TRICHTER_Y[r], y = 4.24;
    const koerper: Punkt[] = ([[Y0, 0.022], [1.06, R], [1.07, R], [kappe, R], [kappe, R + 0.012], [kappe + 0.03, R + 0.012], [kappe + 0.03, R], [kappe + 0.16, D]] as const).map(([h, q]) => ({ p: new THREE.Vector3(X0, h, z0), r: q }));
    const lauf = ecken([[X0, kappe + 0.17, z0], [X0, y, z0], [X0 + 0.5, y, z0], [2.9, y, z1], [x1, y, z1], [x1, unten + 0.34, z1]], 0.24, D);
    const trichter: Punkt[] = ([[0.3, D + 0.012], [0.28, D + 0.012], [0.22, 0.066], [0.12, 0.1], [0.04, 0.155], [0, 0.2], [-0.012, 0.205]] as const).map(([h, q]) => ({ p: new THREE.Vector3(x1, unten + h, z1), r: q }));
    rohre.rohr([...koerper, ...lauf, ...trichter], nr);
    fuss[nr] = { z: z0, mund: 1.2 + 0.1 * k }; enden[nr] = new THREE.Vector3(x1, unten + 0.05, z1);
  }
  // Junas Pfeife: dünner als alle anderen und ein bisschen schief, wie von einem Kind gemalt
  {
    const { x, z } = MIKRO, u0 = 2.72;
    rohre.rohr([...ecken([[X0 + 0.24, 0.3, z + 0.95], [X0 + 0.24, 2.0, z + 0.98], [X0 + 0.42, 2.5, z + 0.8], [X0 + 0.3, 3.1, z + 1.0], [X0 + 0.5, 3.98, z + 0.9], [1.7, 4.06, z + 0.55], [2.5, 3.96, z + 0.16], [x - 0.04, 4.02, z], [x, u0 + 0.3, z]], 0.2, 0.026), ...([[0.2, 0.034], [0.1, 0.06], [0.03, 0.105], [0, 0.13]] as const).map(([h, q]) => ({ p: new THREE.Vector3(x, u0 + h, z), r: q }))], JUNA, 8);
    enden[JUNA] = new THREE.Vector3(x, u0 + 0.03, z);
  }
  const netz = eigen(b.group, rohre.fertig(), messing); netz.receiveShadow = true; netz.name = 'pfeifen';
  // Zwei Joche tragen die Rohre unter der Decke
  for (const x of [4.95, 7.55]) for (const z of [2.275, 6.725]) { put(b.group, rbox(0.06, 0.05, 2.9, dunkel, 0), x, 4.155, z); for (const s of [-1.35, 1.35]) rod(b.group, [x, 4.15, z + s], [x, SAAL.h, z + s], 0.012, dunkel, 6); }

  // Labien: Oberlippe als spitzes Blech, darunter der Aufschnitt, in dem der Wind spricht
  const lippe = new THREE.Shape(); lippe.moveTo(-0.07, 0); lippe.lineTo(0.07, 0); lippe.quadraticCurveTo(0.05, 0.2, 0, 0.33); lippe.quadraticCurveTo(-0.05, 0.2, -0.07, 0); lippe.closePath();
  const blech = new THREE.ExtrudeGeometry(lippe, { depth: 0.02, bevelEnabled: false, curveSegments: 5 }); blech.rotateY(PI / 2);
  const spaltGeo = new THREE.BoxGeometry(0.03, 0.045, 0.132), licht = new THREE.MeshBasicMaterial(), M = new THREE.Matrix4(), C = new THREE.Color();
  const lippen = put(b.group, new THREE.InstancedMesh(blech, mat(b, 'orange', { roughness: 0.36, metalness: 0.4, grime: 1.2 }), 32)), spalten = put(b.group, new THREE.InstancedMesh(spaltGeo, licht, 32));
  const unter = put(b.group, new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.05, 0.14), mat(b, 'orange', { roughness: 0.36, metalness: 0.4, grime: 1.2 }), 32));
  fuss.forEach((f, i) => { lippen.setMatrixAt(i, M.makeTranslation(X0 + 0.082, f.mund + 0.022, f.z)); spalten.setMatrixAt(i, M.makeTranslation(X0 + 0.088, f.mund, f.z)); unter.setMatrixAt(i, M.makeTranslation(X0 + 0.09, f.mund - 0.045, f.z)); spalten.setColorAt(i, C.setRGB(0.01, 0.005, 0.003)); });
  // Licht in den Trichtern
  const scheibe = new THREE.CircleGeometry(0.15, 20); scheibe.rotateX(PI / 2);
  const leuchten = put(b.group, new THREE.InstancedMesh(scheibe, licht, PFEIFEN)), S = new THREE.Vector3(), Q = new THREE.Quaternion();
  enden.forEach((e, i) => { leuchten.setMatrixAt(i, M.compose(e, Q, S.setScalar(i === JUNA ? 0.6 : 1))); leuchten.setColorAt(i, C.setRGB(0.02, 0.012, 0.006)); });
  for (const m of [lippen, spalten, unter, leuchten]) { m.userData.keep = m.userData.ownGeometry = true; m.computeBoundingSphere(); }

  // Weicher Schein unter jedem Trichter und unter Junas Pfeife: Kegel ohne Lampe
  const kegelU: Uniforms = { uFarbe: { value: enden.map(() => new THREE.Color(0, 0, 0)) } };
  const kegelMat = new THREE.ShaderMaterial({ uniforms: kegelU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `uniform vec3 uFarbe[${PFEIFEN}]; varying vec3 vF; varying float vY; varying vec3 vN, vV; void main() { vF = uFarbe[gl_InstanceID]; vY = uv.y; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying vec3 vF; varying float vY; varying vec3 vN, vV; void main() { float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.7); gl_FragColor = vec4(vF * e * vY * vY, 1.0); }' });
  const kegelGeo = new THREE.CylinderGeometry(0.17, 0.42, 1.6, 18, 1, true); kegelGeo.translate(0, -0.8, 0);
  const kegel = put(b.group, new THREE.InstancedMesh(kegelGeo, kegelMat, PFEIFEN)); kegel.renderOrder = 4; kegel.userData.keep = kegel.userData.ownGeometry = true;
  enden.forEach((e, i) => kegel.setMatrixAt(i, M.compose(e, Q, S.set(i === JUNA ? 0.7 : 1, i === JUNA ? 1.25 : 1, i === JUNA ? 0.7 : 1)))); kegel.computeBoundingSphere();
  netz.userData.dispose = () => { messing.dispose(); licht.dispose(); kegelMat.dispose(); for (const m of [lippen, spalten, unter, leuchten, kegel]) m.dispose(); };
  b.collide(0.4, 7.6, 4, { cx: X0, cz: 4.5 });

  const puls = u.uPuls.value as THREE.Vector2[], an = u.uAn.value as number[], soll = new Array<number>(PFEIFEN).fill(0), farbe = kegelU.uFarbe.value as THREE.Color[], st = stimme(b);
  let summen = 0, platz = false, hauch = 0; const eigener = pfeife(SPIELERPLATZ[0], SPIELERPLATZ[1]);
  const los = (nr: number): void => { puls[nr].set(0, 1); soll[nr] = 1; };
  b.api('puls', ((r: number, s: number) => los(pfeife(r, s))) as never);
  b.api('gast', ((n: number) => { const g = PUBLIKUM[n]; if (g) los(pfeife(g[0], g[1])); }) as never);
  b.api('summ', (() => { puls[JUNA].set(0.35, 1); summen = 1.9; }) as never);
  b.api('platz', ((v: boolean) => { platz = v; }) as never);
  b.api('alle', ((v: boolean) => { for (let i = 0; i < 32; i++) { if (v) { puls[i].set(-0.15 * Math.abs(i - 15.5) / 16, 1); soll[i] = 1; } else { puls[i].set(-1, 0); soll[i] = 0; } } }) as never);
  b.api('still', (() => { for (let i = 0; i < PFEIFEN; i++) { puls[i].set(-1, 0); soll[i] = 0; } summen = 0; }) as never);
  b.api('rot', (() => soll.reduce((n, v) => n + v, 0)) as never);
  b.onUpdate((dt, t) => {
    const hell = b.ctx.roomLightsOn(b.roomId), pegel = st.pegel(t); hauch += (pegel - hauch) * Math.min(1, dt * 14); u.uHauch.value = hauch; u.uHell.value = hell ? 1 : 0; summen = Math.max(0, summen - dt);
    for (let i = 0; i < PFEIFEN; i++) {
      const p = puls[i], ist = i === JUNA;
      if (p.y > 0) { p.x += dt / (ist ? 0.7 : LAUFZEIT); if (p.x > 1.02) p.y = Math.max(0, p.y - dt * 1.4); }
      const da = p.y > 0 && p.x < 0.98 ? 0 : soll[i]; an[i] += (da - an[i]) * Math.min(1, dt * (da ? 12 : 3));
      if (ist) { const g = Math.min(1, summen * 1.6) * (0.75 + 0.25 * Math.sin(t * 7)); C.setRGB(0.06 + g, 0.04 + g * 0.68, 0.015 + g * 0.26); farbe[i].setRGB(0.42 * g, 0.28 * g, 0.1 * g); }
      else {
        const w = hell ? 0.62 : platz && i === eigener ? 0.55 : 0, a = an[i], flackern = a > 0.1 ? 0.85 + 0.15 * Math.sin(t * 23 + i * 7) : 1;
        C.setRGB(0.02 + w * (1 - a) + a * 0.95 * flackern, 0.012 + w * 0.6 * (1 - a) + a * 0.1, 0.006 + w * 0.26 * (1 - a) + a * 0.03);
        const s = w * 0.07 * (1 - a); farbe[i].setRGB(s + a * 0.15 * flackern, s * 0.62 + a * 0.016, s * 0.28 + a * 0.006);
      }
      leuchten.setColorAt(i, C);
      if (i < 32) { const q = Math.max(p.y > 0 ? 1 - Math.max(0, p.x) * 1.4 : 0, hauch * (0.35 + 0.65 * Math.abs(Math.sin(i * 2.4 + t * 5))) * 0.55); spalten.setColorAt(i, C.setRGB(0.012 + Math.max(0, q), 0.006 + Math.max(0, q) * 0.3, 0.003 + Math.max(0, q) * 0.08)); }
    }
    leuchten.instanceColor!.needsUpdate = spalten.instanceColor!.needsUpdate = true;
  });
});

// ---------------------------------------------------------------- Spieltisch

registerProp('spieltisch', (b) => {
  /** Kinoorgel, Tasten nach +Z. api: press(an) Tasten, Pedale und Schuhe bewegen sich von selbst, setLevel, setTalk: Die Glassäulen steigen mit der Stimme, saeulen(): höchster Stand */
  const g = b.group, holz = mat(b, 'wood', { roughness: 0.3, grime: 0.6 }), creme = mat(b, 'cream', { roughness: 0.35, grime: 1.1 }), schwarz = mat(b, 'black', { roughness: 0.22, grime: 0.5 }), gold = mat(b, 'sun', { roughness: 0.36, metalness: 0.5, grime: 0.8 }), rnd = rng(b.id);
  for (const [r, y, h, m] of [[0.98, 0.03, 0.06, schwarz], [0.94, 0.075, 0.03, gold], [0.9, 0.11, 0.05, schwarz]] as const) put(g, cyl(r, r, h, m, 44), 0, y, 0.02);
  // Hufeisen: aussen Holz, darauf drei Stufen mit Registerwippen
  const bogen = (ax: number, ay: number, ix: number, iy: number, arm: number): THREE.Shape => {
    const s = new THREE.Shape(), n = 26; s.moveTo(ax, -arm);
    for (let i = 0; i <= n; i++) { const a = (i / n) * PI; s.lineTo(Math.cos(a) * ax, Math.sin(a) * ay); }
    s.lineTo(-ax, -arm); s.lineTo(-ix, -arm);
    for (let i = 0; i <= n; i++) { const a = PI - (i / n) * PI; s.lineTo(Math.cos(a) * ix, Math.sin(a) * iy); }
    s.lineTo(ix, -arm); s.closePath(); return s;
  };
  const stufe = (s: THREE.Shape, y0: number, y1: number, m: THREE.Material): void => { const e = put(g, gestanzt(s, y1 - y0, m, 0.004, 4), 0, y0, 0, -PI / 2); e.userData.baked = e.userData.ownGeometry = true; };
  stufe(bogen(0.8, 0.52, 0.5, 0.24, 0.3), 0.135, 1.0, holz); stufe(bogen(0.83, 0.55, 0.49, 0.23, 0.31), 1.0, 1.03, gold);
  const wippen: THREE.Matrix4[][] = [[], [], [], []], o = new THREE.Object3D();
  for (let k = 0; k < 3; k++) {
    const ix = 0.53 + k * 0.085, iy = 0.26 + k * 0.085, y0 = 1.03 + k * 0.085;
    stufe(bogen(0.79, 0.51, ix, iy, 0.24 - k * 0.05), y0, y0 + 0.085, mat(b, 'brown', { roughness: 0.35, grime: 1.2 }));
    for (let i = 0; i < 23; i++) { const a = deg(3 + (i / 22) * 174); o.position.set(Math.cos(a) * (ix - 0.008), y0 + 0.045, -Math.sin(a) * (iy - 0.008)); o.rotation.set(-0.35, Math.atan2(-Math.cos(a) / ix, Math.sin(a) / iy), 0, 'YXZ'); o.updateMatrix(); wippen[i % 7 === 3 ? 0 : i % 5 === 1 ? 1 : i % 11 === 6 ? 2 : 3].push(o.matrix.clone()); }
  }
  put(g, rbox(1.3, 0.02, 0.3, gold, 0), 0, 1.29, -0.33);
  const wg = new THREE.BoxGeometry(0.036, 0.058, 0.014);
  [mat(b, 'coral', { roughness: 0.4 }), mat(b, 'sun', { roughness: 0.4 }), schwarz, mat(b, 'paper', { roughness: 0.4 })].forEach((m, i) => { const w = put(g, new THREE.InstancedMesh(wg, m, wippen[i].length)); wippen[i].forEach((q, j) => w.setMatrixAt(j, q)); w.userData.keep = true; if (!i) w.userData.ownGeometry = true; });
  // Drei Manuale
  const WEISS = 26, tasten: { x: number; y: number; z: number; schwarz: boolean; tief: number }[] = [];
  for (let k = 0; k < 3; k++) {
    const y = 0.76 + k * 0.085, z = 0.28 - k * 0.13;
    put(g, rbox(0.98, 0.05, 0.2, holz, 0), 0, y - 0.035, z - 0.04); for (const s of [-1, 1]) put(g, rbox(0.045, 0.05, 0.17, schwarz, 0.004), s * 0.468, y + 0.012, z - 0.03);
    for (let i = 0; i < WEISS; i++) { const x = (i - (WEISS - 1) / 2) * 0.0342; tasten.push({ x, y, z, schwarz: false, tief: 0 }); if (![2, 6].includes(i % 7) && i < WEISS - 1) tasten.push({ x: x + 0.0171, y: y + 0.014, z: z - 0.028, schwarz: true, tief: 0 }); }
  }
  put(g, rbox(0.98, 0.5, 0.03, holz, 0), 0, 0.46, -0.08);
  const feld = (dunkel: boolean, geo: THREE.BufferGeometry, m: THREE.Material): { netz: THREE.InstancedMesh; liste: typeof tasten } => { const liste = tasten.filter((q) => q.schwarz === dunkel), netz = put(g, new THREE.InstancedMesh(geo, m, liste.length)); netz.userData.keep = netz.userData.ownGeometry = true; return { netz, liste }; };
  const felder = [feld(false, new THREE.BoxGeometry(0.0325, 0.02, 0.125), creme), feld(true, new THREE.BoxGeometry(0.017, 0.02, 0.075), schwarz)], M = new THREE.Matrix4();
  const legen = (): void => { for (const f of felder) { f.liste.forEach((q, i) => f.netz.setMatrixAt(i, M.makeTranslation(q.x, q.y - q.tief * 0.011, q.z))); f.netz.instanceMatrix.needsUpdate = true; } };
  legen(); felder.forEach((f) => f.netz.computeBoundingSphere());
  // Noten
  put(g, rbox(0.5, 0.36, 0.014, schwarz, 0), 0, 1.44, -0.24, deg(-14)); put(g, b.sign(tr('Morgenrot-Walzer\n— für 0417 —'), { width: 0.34, aspect: 1.1, bg: '#a8976c' }), 0, 1.45, -0.226, deg(-14));
  // Pedale, darauf ein Paar Schuhe. Der Organist fehlt.
  const pedale: THREE.Group[] = [];
  for (let i = 0; i < 13; i++) { const p = put(g, part('pedal'), (i - 6) * 0.068, 0.2, 0.02); put(p, rbox(0.032, 0.022, 0.42, holz, 0), 0, 0, 0.21); if (i % 7 === 1 || i % 7 === 3) put(p, rbox(0.026, 0.04, 0.14, schwarz, 0), 0, 0.03, 0.09); pedale.push(p); }
  const leder = mat(b, 'black', { roughness: 0.28, grime: 1.4 }), schuhe = [3, 8].map((i, k) => {
    const s = put(pedale[i], new THREE.Group(), 0, 0.012, 0.2, 0, (k ? -1 : 1) * 0.12 + PI, 0);
    const kappe = put(s, ball(0.05, leder, 14), 0, 0.03, 0.09); kappe.scale.set(0.92, 0.62, 1.5); put(s, rbox(0.082, 0.05, 0.13, leder, -0.02), 0, 0.035, 0); const schaft = put(s, cyl(0.042, 0.046, 0.075, leder, 14), 0, 0.075, -0.045); schaft.scale.z = 1.25; put(s, cyl(0.034, 0.034, 0.004, mat(b, 'cloth', { roughness: 1 }), 12), 0, 0.113, -0.045); put(s, rbox(0.086, 0.012, 0.25, mat(b, 'brown', { roughness: 0.6 }), 0), 0, 0.004, 0.02); return i;
  });
  pedale.forEach((p) => bake(p));
  // Bank, ein Stück zurückgeschoben, als wäre jemand eben aufgestanden
  const bank = put(g, new THREE.Group(), 0.09, 0, 0.8, 0, 0.16); put(bank, rbox(0.92, 0.06, 0.28, mat(b, 'coral', { roughness: 0.7, grime: 1.6 }), 0.02), 0, 0.61, 0); put(bank, rbox(0.94, 0.05, 0.3, holz, 0), 0, 0.56, 0); for (const s of [-1, 1]) put(bank, rbox(0.045, 0.54, 0.26, holz, 0), s * 0.43, 0.27, 0); put(bank, rbox(0.84, 0.05, 0.03, holz, 0), 0, 0.2, 0);

  // Glassäulen hinter dem Hufeisen. Gezählt wird ab SICHTBAR, darunter verdeckt das Hufeisen die Säulen.
  const N = 9, SICHTBAR = 1.25, u: Uniforms = { uP: { value: new Array(N).fill(0) }, uT: { value: 0 }, uAn: { value: 1 } }, hoch = (i: number): number => 2.55 - Math.abs(i - 4) * 0.2, pos: number[] = [], nor: number[] = [], info: number[] = [], idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const x = (i - 4) * 0.168, h = hoch(i), R = 0.074, y0 = 0.14, SEG = 16, prof: [number, number][] = [[y0, R], [h - R, R], [h - R * 0.45, R * 0.89], [h - R * 0.12, R * 0.47], [h, 0]], start = pos.length / 3;
    prof.forEach(([y, r], j) => { for (let k = 0; k <= SEG; k++) { const a = (k / SEG) * PI * 2, auf = j < 2 ? 0 : (j - 1) / 3; pos.push(x + Math.cos(a) * r, y, -0.6 + Math.sin(a) * r); nor.push(Math.cos(a) * (1 - auf), auf, Math.sin(a) * (1 - auf)); info.push(i, (y - SICHTBAR) / (h - SICHTBAR)); } if (j) for (let k = 0; k < SEG; k++) { const p = start + (j - 1) * (SEG + 1) + k, q = p + SEG + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); } });
    ring(g, R + 0.006, 0.012, gold, x, 1.36, -0.6, PI / 2, 0, 20); ring(g, R + 0.006, 0.014, gold, x, h - R - 0.03, -0.6, PI / 2, 0, 20);
  }
  const glas = new THREE.BufferGeometry(); glas.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); glas.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); glas.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 2)); glas.setIndex(idx);
  const glasMat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: `attribute vec2 aInfo; uniform float uP[${N}]; varying vec2 vI; varying float vP; varying vec3 vN, vV, vL; void main() { vI = aInfo; vP = uP[int(aInfo.x + 0.5)]; vL = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT, uAn; varying vec2 vI; varying float vP; varying vec3 vN, vV, vL;
      void main() {
        float rund = max(0.0, dot(normalize(vN), normalize(vV))), h = vI.y, stand = vP + 0.012 * sin(uT * 9.0 + vI.x * 2.0);
        vec3 farbe = mix(mix(vec3(0.62, 0.05, 0.02), vec3(0.95, 0.28, 0.04), smoothstep(0.2, 0.62, h)), vec3(1.0, 0.72, 0.26), smoothstep(0.6, 1.0, h));
        float voll = 1.0 - smoothstep(stand - 0.02, stand + 0.02, h), rand = exp(-abs(h - stand) * 26.0), riffel = 0.86 + 0.14 * sin(vL.y * 190.0);
        vec3 c = farbe * riffel * (0.1 + voll * 0.75 + rand * 0.5) * (0.3 + 0.7 * rund) * uAn;
        c += vec3(0.16, 0.12, 0.08) * pow(rund, 24.0) * uAn + vec3(0.012, 0.008, 0.006);
        gl_FragColor = vec4(c, 1.0);
      }` });
  const rohr = eigen(g, glas, glasMat); rohr.userData.dispose = () => { glasMat.dispose(); for (const f of felder) f.netz.dispose(); };
  put(g, rbox(1.62, 0.1, 0.24, holz, 0.01), 0, 0.14, -0.6); put(g, rbox(1.56, 0.03, 0.2, gold, 0), 0, 0.2, -0.6);

  let spielt = false, takt = 0; const stand = u.uP.value as number[], ziel = new Array<number>(N).fill(0.3), tritt = pedale.map(() => 0), st = stimme(b);
  b.api('press', ((v: boolean) => { spielt = v; }) as never);
  b.api('saeulen', (() => Math.max(...stand)) as never);
  b.onUpdate((dt, t) => {
    let neu = false;
    if (spielt) {
      for (const q of tasten) if (rnd() < dt * 0.5) q.tief = 1;
      if ((takt -= dt) < 0) { takt = 0.38 + rnd() * 0.3; tritt[schuhe[rnd() < 0.5 ? 0 : 1]] = 1; }
    }
    for (const q of tasten) if (q.tief > 0) { q.tief = Math.max(0, q.tief - dt * 2.6); neu = true; }
    if (neu) legen();
    pedale.forEach((p, i) => { if (tritt[i] > 0) { tritt[i] = Math.max(0, tritt[i] - dt * 2.4); p.rotation.x = Math.sin(tritt[i] * PI) * 0.09; } });
    const l = Math.max(st.pegel(t), spielt ? 0.5 + 0.2 * Math.sin(t * 3.1) : 0);
    u.uT.value = t % 1000; u.uAn.value += ((b.ctx.roomLightsOn(b.roomId) ? 1 : Math.min(1, 0.12 + l)) - u.uAn.value) * Math.min(1, dt * 5);
    for (let i = 0; i < N; i++) { ziel[i] = clamp(0.26 + 0.05 * Math.sin(t * 0.8 + i * 0.9) + l * (0.55 + 0.4 * Math.sin(t * (4 + (i * 1.7) % 3) + i * 2.2)), 0.05, 1); stand[i] += (ziel[i] - stand[i]) * Math.min(1, dt * (ziel[i] > stand[i] ? 11 : 3)); }
  });
  b.collide(1.66, 1.0, 2.1, { cz: -0.2 }); b.collide(0.95, 0.4, 0.65, { cx: 0.09, cz: 0.8 });
});

// ---------------------------------------------------------------- Schwelljalousien

/** Was hinter der Wand steht: vier Reihen Leute auf zwei Rängen, gerechnet statt gebaut. Ein Viereck, der Blick geht scheinbar drei Meter tief. */
const HINTEN = /* glsl */ `
uniform float uVoll, uNah, uMund, uLicht, uT; varying vec3 vP, vCam;
float h1(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main() {
  vec3 d = normalize(vP - vCam); d.z = min(d.z, -0.02);
  const vec3 GLUT = vec3(1.0, 0.13, 0.035);
  float ende = (-3.4 - vP.z) / d.z; vec3 q = vP + d * ende; float rang = floor(q.y / 2.2), y = q.y - rang * 2.2;
  // Rückwand: Glut von unten, Latten
  vec3 c = GLUT * (0.62 * exp(-y * 0.75) + 0.1) * (0.8 + 0.2 * step(0.14, fract(q.x / 0.42)));
  for (int i = 3; i >= 0; i--) {
    float f = float(i), z = -(0.34 + f * 0.78) + (i == 0 ? uNah * 0.26 : uNah * 0.3), t = (z - vP.z) / d.z; q = vP + d * t; rang = floor(q.y / 2.2); y = q.y - rang * 2.2;
    float dunst = 0.02 + 0.085 * f, sx = q.x / 0.5 + f * 0.37 + rang * 0.21, zelle = floor(sx), a = h1(vec3(zelle, f, rang)), e = h1(vec3(zelle, rang, f + 7.0));
    vec2 p = vec2((fract(sx) - 0.5) * 0.5 - (a - 0.5) * 0.09, y); float gross = 1.56 + 0.24 * e;
    // Umriss: Kopf, Hals, Schultern, Körper
    vec2 k = (p - vec2(0.012 * sin(uT * 0.5 + a * 40.0), gross - 0.12)) / vec2(0.08 + 0.012 * e, 0.118);
    float kopf = 1.0 - smoothstep(0.9, 1.06, length(k)), hals = (1.0 - smoothstep(0.04, 0.05, abs(p.x))) * step(p.y, gross - 0.15) * step(gross - 0.34, p.y);
    float s = clamp((gross - 0.25 - p.y) / 0.13, 0.0, 1.0), breit = (0.2 + 0.03 * a) * sqrt(s) - 0.035 * smoothstep(0.2, 0.75, gross - 0.3 - p.y), leib = p.y < gross - 0.25 ? 1.0 - smoothstep(breit - 0.012, breit + 0.004, abs(p.x)) : 0.0;
    float da = max(kopf, max(hals, leib)) * uVoll * step(0.07, h1(vec3(zelle, f * 3.0, rang + 2.0)));
    vec3 figur = GLUT * dunst;
    // Randlicht von hinten; die vorderste Reihe hat Gesichter
    figur += GLUT * 0.3 * smoothstep(0.62, 1.0, length(k)) * kopf / (1.0 + f);
    if (i < 2) {
      float vorn = i == 0 ? 1.0 : 0.4, gesicht = kopf * (1.0 - smoothstep(0.55, 0.95, length(k - vec2(0.0, -0.12))));
      float auge = max(1.0 - smoothstep(0.08, 0.38, length((k - vec2(0.36, 0.12)) * vec2(1.0, 1.4))), 1.0 - smoothstep(0.08, 0.38, length((k - vec2(-0.36, 0.12)) * vec2(1.0, 1.4))));
      float mund = 1.0 - smoothstep(0.55, 1.1, length((k - vec2(0.0, -0.52)) / vec2(0.24 - 0.02 * uMund, 0.035 + uMund * (0.3 + 0.08 * sin(uT * 9.0 + a * 30.0)))));
      figur += vec3(0.44, 0.22, 0.13) * (0.35 + 0.55 * uNah) * vorn * gesicht * (1.0 - 0.95 * max(auge, mund));
    }
    c = mix(c, figur, da);
    // Boden der Ränge
    if (y > 2.06 || q.y < 0.02) c = GLUT * dunst * 0.6 + GLUT * 0.1 * smoothstep(2.09, 2.06, y) * step(0.1, q.y);
  }
  gl_FragColor = vec4(c * uLicht, 1.0);
}`;
const TAKT = 1 / 20;

registerProp('schwellwerk', (b) => {
  /**
   * Wand aus stehenden Klappen. Ursprung am Boden an der Wand, +Z in den Raum. params: w, h, start (1: Bühne auf der Seite +X, -1: -X), weit (Abstand der ersten Klappe von der Bühne).
   * Von selbst folgt sie der Stimme des Spielers: Von der Bühne her dreht sich Klappe für Klappe auf. api: setZwang(0..1 | null) Öffnung erzwingen,
   * setBesetzt(an) stehen Leute dahinter, setNah(0..1) so nah sind sie gerückt, setMund(an) alle Münder offen, setSeite(1 | -1) Durchblick von der Bühne oder von hinten, offen() größte Öffnung
   */
  const w = b.p('w', 4), h = b.p('h', 4.4), start = b.p('start', 1), weit = b.p('weit', 0.6), n = Math.round(w / 0.2), br = w / n;
  const holz = mat(b, 'wood', { roughness: 0.45, grime: 1 }), gold = mat(b, 'sun', { roughness: 0.4, metalness: 0.5, grime: 1 });
  const u: Uniforms = { uVoll: { value: b.p('besetzt', false) ? 1 : 0 }, uNah: { value: 0 }, uMund: { value: 0 }, uLicht: { value: 0 }, uT: { value: 0 } };
  const tiefe = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vP, vCam; void main() { vP = position; vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: HINTEN });
  const flaeche = new THREE.PlaneGeometry(w, h - 0.16); flaeche.translate(0, h / 2, 0.012); const hinten = eigen(b.group, flaeche, tiefe); hinten.name = 'tiefe';
  // Rahmen
  for (const [y, t] of [[0.05, 0.1], [h - 0.04, 0.12]] as const) put(b.group, rbox(w + 0.1, t, 0.23, holz, 0), 0, y, 0.115);
  for (const s of [-1, 1]) put(b.group, rbox(0.06, h, 0.23, holz, 0), s * (w / 2 + 0.03), h / 2, 0.115);
  put(b.group, rbox(w + 0.1, 0.02, 0.24, gold, 0), 0, 0.11, 0.12); put(b.group, rbox(w + 0.1, 0.02, 0.24, gold, 0), 0, h - 0.11, 0.12);
  // Klappen. Auf der Rückseite liegt der rote Schein von hinten.
  const glut = glutMaterial(b, 'klappe', { color: 'wood', roughness: 0.42, grime: 1.1, patternInObjectSpace: true }, { uLicht: u.uLicht }, '', 'float orgelS = -instanceMatrix[0].z; vGlut = normal.z < -0.5 ? abs(orgelS) * smoothstep(-0.11, 0.1, position.x * sign(orgelS)) : abs(normal.x) > 0.5 ? 0.35 * abs(orgelS) * step(0.0, normal.x * orgelS) : 0.0;', 'varying float vGlut;', 'vec3(0.5, 0.07, 0.02) * vGlut');
  const geo = new THREE.BoxGeometry(br * 0.985, h - 0.22, 0.032), klappen = put(b.group, new THREE.InstancedMesh(geo, glut, n)); klappen.userData.keep = klappen.userData.ownGeometry = true; klappen.castShadow = klappen.receiveShadow = true; klappen.name = 'klappen';
  // Licht, das durch die Ritzen auf den Boden fällt
  const streifen = new THREE.ShaderMaterial({ uniforms: { uLicht: u.uLicht, uW: { value: w }, uAuf: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uW, uAuf; varying vec2 v; void main() { float z = 1.0 - v.y, x = (v.x - 0.5) * uW, s = 0.5 + 0.5 * cos(x / ${(br * 2).toFixed(4)} * 6.2832); float a = mix(pow(s, 2.0), 0.4, smoothstep(0.1, 0.9, z)) * exp(-z * 2.6) * smoothstep(0.0, 0.06, v.x) * smoothstep(1.0, 0.94, v.x) * smoothstep(1.0, 0.7, z); gl_FragColor = vec4(vec3(0.62, 0.075, 0.02) * a * uAuf, 1.0); }` });
  const bodenGeo = new THREE.PlaneGeometry(w, 2.3); bodenGeo.rotateX(-PI / 2); bodenGeo.translate(0, 0.02, 1.38); const boden = eigen(b.group, bodenGeo, streifen); boden.renderOrder = 2;
  hinten.userData.dispose = () => { tiefe.dispose(); streifen.dispose(); glut.dispose(); klappen.dispose(); };
  b.collide(w + 0.1, 0.24, h, { cz: 0.12 });

  const spur = new Float32Array(60), auf = new Float32Array(n), o = new THREE.Object3D(), st = stimme(b);
  const weg = Array.from({ length: n }, (_, i) => weit + (start > 0 ? n - 1 - i : i) * br); // Abstand von der Bühne
  let kopf = 0, rest = 0, zwang: number | null = null, voll = u.uVoll.value as number, nah = 0, mund = 0, stelle = true, seite = 1;
  const setze = (): void => { for (let i = 0; i < n; i++) { o.position.set((i + 0.5) * br - w / 2, h / 2, 0.118); o.rotation.y = -start * seite * auf[i] * deg(48); o.updateMatrix(); klappen.setMatrixAt(i, o.matrix); } klappen.instanceMatrix.needsUpdate = true; };
  setze(); klappen.computeBoundingSphere();
  b.api('setZwang', ((v: number | null) => { zwang = v; }) as never);
  b.api('setBesetzt', ((v: boolean) => { voll = v ? 1 : 0; if (Math.max(...auf) < 0.05) u.uVoll.value = voll; }) as never);
  b.api('setNah', ((v: number) => { nah = clamp(v, 0, 1); }) as never);
  b.api('setMund', ((v: boolean) => { mund = v ? 1 : 0; }) as never);
  b.api('setSeite', ((v: number) => { seite = v < 0 ? -1 : 1; setze(); }) as never);
  b.api('offen', (() => Math.max(...auf)) as never);
  b.onUpdate((dt, t) => {
    if ((rest += dt) >= TAKT) { rest = Math.min(rest - TAKT, TAKT); kopf = (kopf + 1) % spur.length; spur[kopf] = Math.max(zwang ?? 0, st.mikro() * 0.62); }
    let summe = 0; stelle = false;
    for (let i = 0; i < n; i++) {
      const alt = auf[i], ziel = spur[(kopf - Math.min(spur.length - 1, Math.round(weg[i] / 6 / TAKT)) + spur.length) % spur.length];
      auf[i] += (ziel - alt) * Math.min(1, dt * (ziel > alt ? 9 : 1.3)); if (Math.abs(ziel - auf[i]) < 0.002) auf[i] = ziel;
      if (auf[i] !== alt) stelle = true; summe += auf[i];
    }
    if (stelle) setze();
    const m = summe / n; hinten.visible = boden.visible = m > 0.004;
    // Wer dahinter steht, wechselt nur, wenn die Wand zu ist
    if (m < 0.02) u.uVoll.value = voll;
    u.uT.value = t % 1000; u.uLicht.value = Math.min(1, m * 5) * (0.92 + 0.08 * Math.sin(t * 11) * Math.sin(t * 3.7)); (streifen.uniforms.uAuf as { value: number }).value = Math.sin(m * PI * 0.5);
    u.uNah.value += (nah - u.uNah.value) * Math.min(1, dt * 2); u.uMund.value += (mund - u.uMund.value) * Math.min(1, dt * 8);
  });
});

// ---------------------------------------------------------------- Anzeige und Boden

registerProp('stimmbogen', (b) => {
  /** Bogen aus Leuchtstäben über der Anzeigetafel, von EINER bis ALLE. Ursprung in der Mitte der Grundlinie, an der Wand. api: setWert(0..1) */
  const N = 25, r0 = 1.86, r1 = 2.2, licht = new THREE.MeshBasicMaterial(), stab = new THREE.BoxGeometry(0.11, r1 - r0, 0.04), dunkel = blende(b), M = new THREE.Matrix4(), C = new THREE.Color(), E = new THREE.Euler(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
  const s = new THREE.Shape(); s.absarc(0, 0, r1 + 0.07, 0, PI, false); s.absarc(0, 0, r0 - 0.07, PI, 0, true); s.closePath();
  put(b.group, gestanzt(s, 0.06, lack(b, 'brown'), 0.006, 40)); for (const r of [r1 + 0.05, r0 - 0.05]) put(b.group, new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 6, 56, PI), stahl(b)), 0, 0, 0.065);
  const staebe = put(b.group, new THREE.InstancedMesh(stab, licht, N)); staebe.userData.keep = staebe.userData.ownGeometry = true;
  for (let i = 0; i < N; i++) { const a = PI - ((i + 0.5) / N) * PI, r = (r0 + r1) / 2; staebe.setMatrixAt(i, M.compose(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.07), Q.setFromEuler(E.set(0, 0, a - PI / 2)), S)); staebe.setColorAt(i, C.setRGB(0.05, 0.03, 0.02)); }
  staebe.computeBoundingSphere(); staebe.userData.dispose = () => { licht.dispose(); staebe.dispose(); };
  for (const [x, t] of [[-1, tr('EINER')], [1, tr('ALLE')]] as const) { put(b.group, rbox(0.5, 0.17, 0.05, dunkel, 0), x * 2.03, -0.12, 0.03); put(b.group, b.sign(t, { width: 0.44, aspect: 3.6, glow: true, bg: '#160d06', fg: x < 0 ? '#ffc65c' : '#ff5a34' }), x * 2.03, -0.12, 0.058); }
  let ist = 1 / N, soll = 1 / N;
  b.api('setWert', ((v: number) => { soll = clamp(v, 1 / N, 1); }) as never);
  b.onUpdate((dt, t) => {
    ist += (soll - ist) * Math.min(1, dt * 2.5); const an = b.ctx.roomLightsOn(b.roomId);
    for (let i = 0; i < N; i++) { const q = i / (N - 1), k = an ? clamp(ist * N - i, 0, 1) * (0.9 + 0.1 * Math.sin(t * 9 + i)) : 0; staebe.setColorAt(i, C.setRGB(0.03 + k * 0.62, 0.018 + k * (0.36 - 0.32 * q), 0.01 + k * (0.1 - 0.085 * q))); }
    staebe.instanceColor!.needsUpdate = true;
  });
});

registerProp('saallaeufer', (b) => {
  /** Läufer im Mittelgang mit Streifen an den Rändern. params: w (Länge), d */
  const w = b.p('w', 8), d = b.p('d', 1.5);
  [['brown', d, 0.003], ['sun', d - 0.12, 0.005], ['coral', d - 0.2, 0.007]].forEach(([c, br, y]) => { const f = new THREE.PlaneGeometry(w, br as number); f.rotateX(-PI / 2); const m = put(b.group, new THREE.Mesh(f, mat(b, c as string, { pattern: 'carpet', roughness: 1, grime: 1.6 })), 0, y as number, 0); m.userData.ownGeometry = m.userData.baked = true; });
  b.group.userData.flach = true;
});
