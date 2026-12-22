import * as THREE from 'three';
import { bake, ball, cyl, part, put, rbox } from '../build/shapes';
import { band, blende, gedreht, lack, maleZeiger, rahmen, ring, schrauben, skala, stahl } from './geraet';
import { registerProp, type PropBuild } from './registry';
import { rng, rod, useEvent } from './rooms2';
import { tr } from '../../i18n/lang';

/**
 * Der Hallraum (docs/world.md, „Hallraum“): eine runde Kammer aus dunkelrotem Wachs. In Wachs schnitt man die ersten Tonaufnahmen,
 * hier haben sich die Stimmen selbst eingeschnitten: Rillen in der Wand, drei Schallmuscheln voller Münder. Der Raum zeigt die Regel der Aufgabe selbst:
 *   Die Stimme des Spielers läuft als Lichtwelle über Boden und Wände. Trifft sie eine offene Muschel, gehen dort die Münder auf und werfen sie
 *   zurück, röter als vorher. Hinter einem zugezogenen Vorhang bleibt die Welle weg. Ein Mund auf Augenhöhe hört nicht mit den anderen auf (NACHKLANG).
 * Winkel zählen wie rot in den Requisiten: 0 Süden, 90 Osten, 180 Norden, 270 Westen. Alles in Raumkoordinaten um MITTE.
 */
export const KAMMER = { x: 5.2, z: 5, r: 4.1, muschel: 1.5, y: 1.6, tief: 0.85, h: 3.25, offen: [30, 55], tor: 2.3 } as const;
/** Wohin die drei Muscheln schauen: Süd, West, Nord, in der Reihenfolge der Vorhänge. */
export const MUSCHELN = [0, 270, 180] as const;
/** Tempo der Lichtwelle (m/s). Langsam genug, dass man ihr nachsehen kann. */
export const TEMPO = 3.4;
/** Vorhangschienen: Halbmesser, Bogen (rad), Höhe, so weit hängt das Bündel hinter dem Griff, Griff vor der Mitte der Muschel (Grad). */
export const SCHIENE = { r: KAMMER.r - 0.27, weit: 0.98, h: 3.0, vor: 0.17, griff: 23 } as const;
/** So lange spricht der eine Mund noch nach, wenn alle anderen schon schweigen (s). Dieselbe Zahl steht auf der Tafel am Eingang. */
export const NACHKLANG = 11;
/** Wachs und schwarzer Schellack: Farbe auf Weiß gelegt, die Palette kennt so dunkles Rot nicht. */
const TON = { wand: 'vec3(0.62, 0.135, 0.105)', glatt: 'vec3(0.5, 0.11, 0.085)', mund: 'vec3(0.95, 0.36, 0.28)', boden: 'vec3(0.15, 0.115, 0.105)' } as const;
const WELLEN = 10, deg = THREE.MathUtils.degToRad, PI = Math.PI;
const wickel = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const am = (a: number, r: number, y = 0): THREE.Vector3 => new THREE.Vector3(KAMMER.x + Math.sin(a) * r, y, KAMMER.z + Math.cos(a) * r);

/** Abstand der Wand von der Mitte: Zylinder, darin drei Mulden, oben eine Kehle zur Decke. */
function wandRadius(a: number, y: number): number {
  let mulde = 0;
  for (const m of MUSCHELN) { const d = Math.hypot(wickel(a - deg(m)) * KAMMER.r, y - KAMMER.y) / KAMMER.muschel; if (d < 1) mulde = 1 - d * d; }
  const k = Math.max(0, y - 2.85) / 0.4;
  return KAMMER.r + KAMMER.tief * mulde - (mulde > 0 ? 0 : 0.4 * (1 - Math.sqrt(Math.max(0, 1 - k * k))));
}

// ---------------------------------------------------------------- Lichtwellen

interface Welle { x: number; z: number; alter: number; kraft: number; art: number; tiefe: number; traf: number }
type Uniforms = Record<string, THREE.IUniform>;
const WELLEN_GLSL = /* glsl */ `
uniform vec4 uHallW[${WELLEN}]; uniform float uHallArt[${WELLEN}];
/** Front einer Welle: heller Kamm, dahinter ein paar schwächere. */
float hallKamm(float x) { return exp(-x * x * 34.0) + (x < 0.0 ? 0.3 * exp(x * 1.5) * (0.5 + 0.5 * cos(x * 17.0)) : 0.0); }
vec3 hallWellen(vec3 p) {
  vec3 c = vec3(0.0);
  for (int i = 0; i < ${WELLEN}; i++) {
    vec4 w = uHallW[i]; if (w.w <= 0.0) continue;
    float f = w.z * ${TEMPO.toFixed(1)}, d = distance(p, vec3(w.x, ${(-3 + KAMMER.y).toFixed(1)}, w.y));
    vec3 farbe = uHallArt[i] > 1.5 ? vec3(1.0, 0.66, 0.24) : mix(vec3(1.0, 0.9, 0.7), vec3(1.0, 0.17, 0.08), uHallArt[i]);
    c += farbe * w.w * hallKamm(d - f) / (1.0 + f * 0.16);
  }
  return c;
}
float hallMund(vec3 p, float zufall) {
  float o = 0.0;
  for (int i = 0; i < ${WELLEN}; i++) {
    vec4 w = uHallW[i]; if (w.w <= 0.0) continue;
    float s = w.z - distance(p, vec3(w.x, ${(-3 + KAMMER.y).toFixed(1)}, w.y)) / ${TEMPO.toFixed(1)} - zufall * 0.22;
    if (s > 0.0) o = max(o, smoothstep(0.0, 0.16, s) * exp(-s * 0.95) * min(1.0, w.w * 1.7));
  }
  return o;
}`;

/** Material aus der Fabrik des Stils, das zusätzlich die Lichtwellen trägt. `mund` lässt die Lippen aufgehen. */
function wachs(b: PropBuild, spec: Record<string, unknown>, u: Uniforms, art: 'wand' | 'boden' | 'mund' | 'glatt'): THREE.Material {
  const m = b.ctx.style.materials.make(spec as never) as THREE.MeshStandardMaterial, vorher = m.onBeforeCompile?.bind(m), schluessel = m.customProgramCacheKey?.bind(m);
  if (!vorher || !m.isMeshStandardMaterial) return m;
  const c = new THREE.Vector3(KAMMER.x, 0, KAMMER.z).add(b.group.position);
  m.onBeforeCompile = (s, r) => {
    vorher(s, r);
    Object.assign(s.uniforms, u);
    if (art === 'mund') {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec3 aAuf, aAufN; attribute float aTief; attribute vec3 aGast; uniform vec3 uHallZu; uniform float uHallT; uniform float uHallNach; varying float vTief;\n${WELLEN_GLSL}`)
        .replace('#include <beginnormal_vertex>', `
          vec3 hallOrt = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float hallZu = aGast.z < 0.5 ? uHallZu.x : aGast.z < 1.5 ? uHallZu.y : uHallZu.z;
          float hallAuf = max(hallMund(hallOrt, aGast.x) * (0.55 + 0.45 * min(aGast.y, 1.0)), 0.1 * max(0.0, sin(uHallT * 5.3 + aGast.x * 60.0) * sin(uHallT * 0.9 + aGast.y * 50.0))) * (1.0 - hallZu);
          if (aGast.y > 1.5) hallAuf = max(hallAuf, uHallNach * (0.5 + 0.35 * sin(uHallT * 8.7) + 0.15 * sin(uHallT * 21.0)) * (1.0 - hallZu));
          vTief = aTief;
          vec3 objectNormal = normalize(mix(normal, aAufN, hallAuf));`)
        .replace('#include <begin_vertex>', 'vec3 transformed = mix(position, aAuf, hallAuf);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTief;')
        .replace('#include <normal_fragment_maps>', 'diffuseColor.rgb *= 1.0 - vTief;\n#include <normal_fragment_maps>');
    }
    // Schall, der im Wachs stehen geblieben ist: Rillen, die von jeder Muschel und von der Maschine ausgehen
    const muscheln = MUSCHELN.map((w) => { const p = am(deg(w), KAMMER.r, 0).add(b.group.position); return `distance(vSbWorldPos, vec3(${p.x.toFixed(3)}, ${(-3 + KAMMER.y).toFixed(2)}, ${p.z.toFixed(3)}))`; });
    const rillen = art === 'wand' ? `
      float hallH = 0.0;
      ${muscheln.map((d) => `{ float d = ${d} - ${KAMMER.muschel.toFixed(2)}; hallH += d > 0.1 ? sin(d * 34.0) * exp(-d * 0.55) : 0.0; }`).join('\n')}
      sbHeight += hallH * 0.011; diffuseColor.rgb *= 1.0 + 0.16 * hallH;` : art === 'boden' ? `
      float hallD = length(vSbWorldPos.xz - vec2(${c.x.toFixed(3)}, ${c.z.toFixed(3)})), hallH = sin(hallD * 21.0) * smoothstep(0.7, 1.1, hallD) * exp(-hallD * 0.12);
      sbHeight += hallH * 0.012; diffuseColor.rgb *= 1.0 + 0.2 * hallH;` : '';
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${WELLEN_GLSL}`)
      .replace('#include <normal_fragment_maps>', `diffuseColor.rgb *= ${TON[art]};\n${rillen}\n#include <normal_fragment_maps>`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (diffuseColor.rgb * 0.6 + 0.3) * hallWellen(vSbWorldPos);');
  };
  m.customProgramCacheKey = () => `${schluessel?.() ?? ''}:hall:${art}`;
  return m;
}

/** Mund: rundes Stück Gesicht zwischen Nase und Kinn. Zwei Fassungen, zu und auf, dazwischen blendet der Shader. Radius 1, vorn +Z. */
export function mundForm(fein = true): THREE.BufferGeometry {
  const N = fein ? 16 : 10, REIHEN = fein ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 2, 3, 5, 6, 7, 8], K = REIHEN.length; // 256 oder 140 Dreiecke, davon gibt es über 400
  const bauen = (auf: number): { pos: number[]; tief: number[] } => {
    const pos: number[] = [], tief: number[] = [], a = 0.6 - 0.12 * auf, oben = 0.015 + 0.24 * auf, unten = 0.015 + 0.44 * auf;
    for (const k of REIHEN) for (let i = 0; i < N; i++) {
      const f = (i / N) * PI * 2, cx = Math.cos(f), sy = Math.sin(f), s = Math.abs(sy), hoch = sy > 0, bogen = hoch ? 0.075 * Math.exp(-((cx / 0.17) ** 2)) : 0;
      const ex = cx * a, ey = (hoch ? oben : unten) * sy, dick = (hoch ? 0.2 : 0.25) * s ** 0.6, lx = ex + cx * 0.04, ly = ey + Math.sign(sy) * dick - bogen;
      // Nasenspitze oben, Kinn unten, Wangen an den Seiten: so weit steht das Gesicht aus der Wand
      const mitte = Math.exp(-((cx / 0.42) ** 2)), gesicht = hoch ? 0.1 + 0.3 * mitte * s : 0.1 + 0.2 * mitte * s;
      const kreis = (r: number): [number, number] => [cx * r, sy * r - (hoch ? 0 : 0.1 * auf * mitte * r)];
      let p: [number, number, number], t = 0;
      if (k === 0) { p = [ex * 0.02, ey * 0.02, -0.1 - 0.06 * auf]; t = 0.98; }
      else if (k === 1) { p = [ex * 0.9, ey * 0.88, -0.02 - 0.08 * auf]; t = 0.95; }
      else if (k === 2) { p = [ex, ey, 0.12]; t = 0.5; }
      else if (k === 3) { p = [ex + (lx - ex) * 0.4, ey + (ly - ey) * 0.4, 0.14 + 0.2 * s]; }
      else if (k === 4) { p = [ex + (lx - ex) * 0.75, ey + (ly - ey) * 0.75, 0.13 + 0.16 * s]; }
      else if (k === 5) { p = [lx, ly, 0.1]; t = 0.3 * s; }
      else if (k === 6) { const [x, y] = kreis(0.74); p = [lx + (x - lx) * 0.4, ly + (y - ly) * 0.4, hoch ? 0.12 + 0.05 * mitte : 0.06]; t = hoch ? 0 : 0.12; }
      else if (k === 7) { const [x, y] = kreis(0.8); p = [x, y, gesicht]; }
      else { const [x, y] = kreis(1.02); p = [x, y, -0.1]; t = 0.15; }
      pos.push(...p); tief.push(t);
    }
    return { pos, tief };
  };
  const idx: number[] = [];
  for (let k = 0; k < K - 1; k++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = k * N + i, c = k * N + j; idx.push(a, a + N, c, c, a + N, c + N); }
  const [zu, auf] = [0, 1].map((o) => { const f = bauen(o), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData.tief = f.tief; return g; });
  zu.setAttribute('aAuf', auf.getAttribute('position')); zu.setAttribute('aAufN', auf.getAttribute('normal')); zu.setAttribute('aTief', new THREE.Float32BufferAttribute(zu.userData.tief as number[], 1));
  zu.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(N * K * 2), 2));
  return zu;
}

/** Plätze in einer Muschel: [Abstand von der Mitte, Anzahl]. */
const RINGE: [number, number][] = [[0.32, 14], [0.475, 18], [0.635, 23], [0.81, 26], [1.0, 28], [1.225, 30]];

function netz(b: PropBuild, parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const m = put(parent, new THREE.Mesh(geo, mat)); m.userData.ownGeometry = m.userData.keep = true; m.receiveShadow = true; return m;
}

registerProp('schallkammer', (b) => {
  /**
   * Die ganze Kammer. Ursprung: Raumecke. api: stimme(x, z, stärke) je Schritt mit der Stimme des Spielers, welle(x, z, stärke, art) eine einzelne Welle
   * (art 0 Spieler, 1 Nachhall, 2 Juna), zu(nr 1 bis 3, an) Muschel verhängt, still() alle Wellen weg, wellen() Zahl der laufenden Wellen. Weltkoordinaten.
   */
  const u: Uniforms = { uHallW: { value: Array.from({ length: WELLEN }, () => new THREE.Vector4()) }, uHallArt: { value: new Array(WELLEN).fill(0) }, uHallZu: { value: new THREE.Vector3() }, uHallT: { value: 0 }, uHallNach: { value: 0 } };
  const eigene: THREE.Material[] = [], mat = (spec: Record<string, unknown>, art: Parameters<typeof wachs>[3]): THREE.Material => { const m = wachs(b, spec, u, art); eigene.push(m); return m; };
  const wand = mat({ color: 'white', grime: 0.45, roughness: 0.5, doubleSided: true }, 'wand'), boden = mat({ color: 'white', grime: 0.5, roughness: 0.42 }, 'boden'), glatt = mat({ color: 'white', grime: 0.35, roughness: 0.5, doubleSided: true }, 'glatt'), lippen = mat({ color: 'white', grime: 0.3, roughness: 0.42, patternInObjectSpace: true }, 'mund');
  const bau = put(b.group, part('kammer')), nacht = b.m({ color: 'black', grime: 0, roughness: 1 } as never), messing = b.m({ color: 'sun', roughness: 0.45, metalness: 0.6, grime: 1.2 } as never), ziegel = b.m({ color: 'clay', pattern: 'ziegel', patternColor: 'black', grime: 2 } as never);
  // Wand
  const NA = 216, NY = 26, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NA; i++) { const a = (i / NA) * PI * 2, y = (j / NY) * (KAMMER.h - 0.01); pos.push(...am(a, wandRadius(a, y), y).toArray()); }
  const [tor0, tor1] = KAMMER.offen;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) {
    const g = ((i + 0.5) / NA) * 360, y = ((j + 0.5) / NY) * KAMMER.h;
    if (g > tor0 && g < tor1 && y < KAMMER.tor) continue;
    const k = j * (NA + 1) + i; idx.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1);
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); wg.setIndex(idx); wg.computeVertexNormals();
  netz(b, bau, wg, wand);
  // Decke: ein Tropfen, der in die falsche Richtung gefallen ist. Boden: Rillen wie auf einer Platte.
  const decke = new THREE.LatheGeometry(Array.from({ length: 40 }, (_, i) => { const r = (i / 39) * 3.95; return new THREE.Vector2(r, 3.17 - 0.32 * Math.exp(-((r / 0.34) ** 2)) + 0.05 * Math.sin(r * 11.5) * Math.exp(-r * 0.45) * Math.min(1, r * 2)); }), 48);
  decke.translate(KAMMER.x, 0, KAMMER.z); netz(b, bau, decke, glatt);
  const platte = new THREE.CircleGeometry(KAMMER.r + 0.06, 72); platte.rotateX(-PI / 2); platte.translate(KAMMER.x, 0.012, KAMMER.z); netz(b, bau, platte, boden);
  // Wülste um die Muscheln
  for (const m of MUSCHELN) {
    const kurve = new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => { const f = (i / 48) * PI * 2, d = KAMMER.muschel + 0.02; return am(deg(m) + (Math.cos(f) * d) / KAMMER.r, KAMMER.r - 0.01, KAMMER.y + Math.sin(f) * d); }), true);
    netz(b, bau, new THREE.TubeGeometry(kurve, 96, 0.07, 8, true), glatt);
  }
  // Vorhangschienen gehören zum Raum: Hingen sie am Vorhang, läge dessen Mitte für Blick und Wegweiser unter der Decke
  for (const m of MUSCHELN) {
    const von = deg(m - SCHIENE.griff) - SCHIENE.vor, y = SCHIENE.h + 0.06;
    put(bau, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 20 }, (_, i) => am(von - 0.03 + (i / 19) * (SCHIENE.weit + 0.06), SCHIENE.r, y))), 40, 0.022, 8), messing)).userData.ownGeometry = false;
    for (const q of [0, 0.5, 1]) { const p = am(von + q * SCHIENE.weit, SCHIENE.r); rod(bau, [p.x, y, p.z], [p.x, 3.2, p.z], 0.012, messing, 6); }
  }
  // Der Durchbruch: Wangen aus Wachs, dahinter der rohe Vorraum
  for (const g of KAMMER.offen) { const p = am(deg(g), KAMMER.r + 0.06, KAMMER.tor / 2); put(bau, rbox(0.12, KAMMER.tor, 0.3, glatt, 0), p.x, p.y, p.z, 0, deg(g), 0); }
  for (let k = 0; k < 6; k++) { const g = tor0 + ((k + 0.5) / 6) * (tor1 - tor0), p = am(deg(g), KAMMER.r + 0.06, KAMMER.tor); put(bau, rbox(0.33, 0.12, 0.3, glatt, 0), p.x, p.y, p.z, 0, deg(g), 0); }
  const s0 = am(deg(tor0), KAMMER.r + 0.1), s1 = am(deg(tor1), KAMMER.r + 0.1);
  put(bau, rbox(0.12, KAMMER.h, 10 - s0.z, ziegel, 0), s0.x - 0.02, KAMMER.h / 2, (10 + s0.z) / 2); put(bau, rbox(11 - s1.x, KAMMER.h, 0.12, ziegel, 0), (11 + s1.x) / 2, KAMMER.h / 2, s1.z - 0.04);

  // Münder
  const formen = [mundForm(false), mundForm(true)], rnd = rng(b.id), o = new THREE.Object3D(), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const platz = (w: number, dx: number, dy: number): THREE.Vector3 => { const a = deg(w) + dx / KAMMER.r, y = KAMMER.y + dy; return am(a, wandRadius(a, y) - 0.025, y); };
  MUSCHELN.forEach((w, nr) => {
    const listen: { m: THREE.Matrix4; g: number[] }[][] = [[], []]; // kleine Münder innen, große außen, die sieht man aus der Nähe
    for (const [d, n] of RINGE) for (let i = 0; i < n; i++) {
      const f = ((i + (d * 10) % 1) / n) * PI * 2, dx = Math.cos(f) * d, dy = Math.sin(f) * d, p = platz(w, dx, dy);
      X.copy(platz(w, dx + 0.03, dy)).sub(platz(w, dx - 0.03, dy)).normalize(); Y.copy(platz(w, dx, dy + 0.03)).sub(platz(w, dx, dy - 0.03)).normalize(); Z.crossVectors(X, Y).normalize();
      if (Z.dot(am(0, 0, KAMMER.y).sub(p)) < 0) { X.negate(); Z.negate(); }
      Y.crossVectors(Z, X);
      o.position.copy(p); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); o.rotateZ((rnd() - 0.5) * 0.26); o.scale.setScalar(((PI * d) / n) * (0.93 + rnd() * 0.08)); o.scale.y *= 0.94 + rnd() * 0.1; o.updateMatrix();
      listen[d < 0.9 ? 0 : 1].push({ m: o.matrix.clone(), g: [rnd(), nr === 2 && d === 1.0 && i === 0 ? 2 : rnd(), nr] });
    }
    listen.forEach((liste, i) => {
      const geo = formen[i].clone(); geo.setAttribute('aGast', new THREE.InstancedBufferAttribute(new Float32Array(liste.flatMap((e) => e.g)), 3));
      const feld = put(bau, new THREE.InstancedMesh(geo, lippen, liste.length)); liste.forEach((e, k) => feld.setMatrixAt(k, e.m));
      feld.name = 'muender'; feld.receiveShadow = true; feld.userData.keep = feld.userData.ownGeometry = true; feld.computeBoundingSphere();
    });
    // In der Mitte der Schlund, durch den der Schall zurückkommt
    const kehle = put(bau, new THREE.Group()); kehle.position.copy(am(deg(w), KAMMER.r + KAMMER.tief - 0.03, KAMMER.y)); kehle.rotation.y = deg(w) + PI;
    put(kehle, cyl(0.19, 0.19, 0.02, nacht, 32), 0, 0, 0.012, PI / 2); ring(kehle, 0.2, 0.03, glatt, 0, 0, 0.03); for (let i = -2; i <= 2; i++) rod(kehle, [i * 0.07, -Math.sqrt(0.036 - (i * 0.07) ** 2), 0.03], [i * 0.07, Math.sqrt(0.036 - (i * 0.07) ** 2), 0.03], 0.006, messing, 6);
  });
  for (const f of formen) f.dispose();
  bake(bau);

  // Wand als Kette kleiner Kästen: Eckige Kollision, runder Raum
  for (let i = 0; i < 56; i++) { const g = (i / 56) * 360; if (g > tor0 - 1 && g < tor1 + 1) continue; const p = am(deg(g), KAMMER.r + 0.1); b.collide(0.42, 0.42, 3.2, { cx: p.x, cz: p.z }); }
  b.collide(0.14, 10 - s0.z, 3.2, { cx: s0.x - 0.02, cz: (10 + s0.z) / 2 }); b.collide(11 - s1.x, 0.14, 3.2, { cx: (11 + s1.x) / 2, cz: s1.z - 0.04 });

  // Wellen: laufen, treffen Muscheln, kommen zurück
  const wellen: Welle[] = [], zu = [false, false, false], zuJetzt = u.uHallZu.value as THREE.Vector3;
  const muschelAt = MUSCHELN.map((w) => am(deg(w), KAMMER.r + 0.3).add(b.group.position));
  let seit = 9, sprach = 99;
  const los = (x: number, z: number, kraft: number, art: number, tiefe = 0, traf = 0): void => {
    if (kraft < 0.05) return;
    if (wellen.length >= WELLEN) { const schwach = wellen.reduce((m, w, i) => (w.kraft / (1 + w.alter) < wellen[m].kraft / (1 + wellen[m].alter) ? i : m), 0); wellen.splice(schwach, 1); }
    wellen.push({ x, z, alter: 0, kraft, art, tiefe, traf });
  };
  b.onUpdate((dt, t) => {
    seit += dt; (u.uHallT as { value: number }).value = t % 1000;
    (u.uHallNach as { value: number }).value = 1 - THREE.MathUtils.smoothstep(sprach += dt, NACHKLANG - 2, NACHKLANG);
    for (let k = 0; k < 3; k++) zuJetzt.setComponent(k, zuJetzt.getComponent(k) + ((zu[k] ? 1 : 0) - zuJetzt.getComponent(k)) * Math.min(1, dt * 2));
    for (const w of [...wellen]) {
      w.alter += dt;
      if (w.tiefe < 2) muschelAt.forEach((m, k) => {
        if (w.traf & (1 << k) || w.alter * TEMPO < Math.hypot(m.x - w.x, m.z - w.z)) return;
        w.traf |= 1 << k;
        if (!zu[k]) los(m.x, m.z, w.kraft * 0.42, w.art > 1.5 ? 2 : Math.min(1, w.art + 0.4), w.tiefe + 1, 1 << k); // die eigene Muschel hat sie schon verlassen
      });
      if (w.alter > 3.4) wellen.splice(wellen.indexOf(w), 1);
    }
    const v = u.uHallW.value as THREE.Vector4[], art = u.uHallArt.value as number[];
    for (let i = 0; i < WELLEN; i++) { const w = wellen[i]; if (w) { v[i].set(w.x, w.z, w.alter, w.kraft * (1 - THREE.MathUtils.smoothstep(w.alter, 2.2, 3.4))); art[i] = w.art; } else v[i].w = 0; }
  });
  b.api('stimme', ((x: number, z: number, kraft: number) => { if (kraft > 0 && seit > 0.5) { seit = sprach = 0; los(x, z, Math.min(1.6, 0.35 + kraft * 0.6), 0); } }) as never);
  b.api('welle', ((x: number, z: number, kraft = 1, art = 0) => los(x, z, kraft, art)) as never);
  b.api('zu', ((nr: number, on: boolean) => { zu[nr - 1] = on; }) as never);
  b.api('still', (() => { wellen.length = 0; }) as never);
  b.api('wellen', (() => wellen.length) as never);
  bau.userData.dispose = () => { for (const m of eigene) m.dispose(); };
});

// ---------------------------------------------------------------- Vorhänge

registerProp('schallvorhang', (b) => {
  /**
   * Schwerer Filz auf gebogener Schiene vor einer Muschel. Ursprung ist der rote Griff (Ziel und Blick landen dort), er wandert beim Zuziehen mit dem Stoff.
   * Die Requisite steht auf dem Kreis um KAMMER und schaut zur Mitte. Zugezogen wird zu wachsenden Winkeln hin. params: nr. api: close(zu)
   */
  const RS = SCHIENE.r, WEIT = SCHIENE.weit, H = SCHIENE.h, filz = b.m({ color: 'petrol', roughness: 1, grime: 0.9, doubleSided: true, patternInObjectSpace: true } as never), messing = b.m({ color: 'sun', roughness: 0.4, metalness: 0.6, grime: 1 } as never), rot = b.m({ color: 'coral', roughness: 0.5, grime: 0.4 } as never), dark = blende(b);
  /** Punkt auf dem Bogen: w Winkel ab dem Griff, r Abstand von der Kreismitte. Lokal +Z zeigt zur Mitte. */
  const am2 = (w: number, r: number, y: number): THREE.Vector3 => new THREE.Vector3(-Math.sin(w) * r, y, RS - Math.cos(w) * r);
  const VOR = SCHIENE.vor;
  const N = 147, R = 5, FALTEN = 21, geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * (R + 1) * 3), idx: number[] = [];
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i; idx.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((N + 1) * (R + 1) * 2), 2)); geo.setIndex(idx);
  const halter = put(b.group, part('filz')), stoff = put(halter, new THREE.Mesh(geo, filz)); stoff.userData.ownGeometry = true; stoff.castShadow = stoff.receiveShadow = true; stoff.frustumCulled = false;
  const ENG = VOR / WEIT + 0.02;
  let k = ENG, want = ENG, tempo = 0;
  const griff = put(b.group, part('griff'));
  const legen = (): void => {
    const amp = 0.05 + 0.075 * (1 - k);
    for (let j = 0; j <= R; j++) {
      const v = j / R, y = H * (1 - v) + 0.03, schwung = tempo * 0.16 * v * v;
      for (let i = 0; i <= N; i++) {
        const q = i / N, f = q * FALTEN * PI * 2, w = -VOR + q * k * WEIT - schwung * q + Math.sin(f * 0.5 + v * 2) * 0.004 * (1 - k), tief = Math.sin(f + 0.5 * Math.sin(v * 2.4 + q * 9)) * amp * (0.75 + 0.35 * v) + Math.sin(q * 31 + 1) * 0.02 * v;
        const p = am2(w, RS + tief, y); pos.set([p.x, p.y, p.z], (j * (N + 1) + i) * 3);
      }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.boundingBox = geo.boundingSphere = null;
    const vorn = am2(-VOR + k * WEIT - tempo * 0.03, RS - 0.16, 1.2); griff.position.copy(vorn); griff.rotation.y = VOR - k * WEIT;
  };
  // Griff: rotes Holz an einer Kordel, darüber die Nummer in Leuchtfarbe, damit man ihn im Dunkeln findet
  put(griff, rbox(0.06, 0.34, 0.06, rot, 0)); for (const y of [-0.18, 0.18]) put(griff, cyl(0.04, 0.04, 0.03, messing, 12), 0, y, 0); rod(griff, [0, 0.19, 0], [0, 0.85, -0.03], 0.012, rot, 6);
  put(griff, cyl(0.095, 0.095, 0.012, dark, 28), 0, 0.4, 0.02, PI / 2);
  const zahl = put(griff, b.sign(String(b.p('nr', 1)), { width: 0.12, aspect: 1, glow: true, bg: '#1a1614', fg: '#b9e6b4' }), 0, 0.4, 0.032); ring(griff, 0.095, 0.006, b.glow('mint', 0.8), 0, 0.4, 0.028); zahl.renderOrder = 1;
  bake(griff); legen();
  b.onUpdate((dt) => {
    if (k === want && tempo === 0) return;
    const alt = k; k = k < want ? Math.min(want, k + dt * 0.5) : Math.max(want, k - dt * 0.5);
    const v = dt > 0 ? (k - alt) / dt : 0; tempo += (v * 2 - tempo) * Math.min(1, dt * 4); if (k === want && Math.abs(tempo) < 0.01) tempo = 0;
    legen();
  });
  b.api('close', ((on: boolean) => { want = on ? 1 : ENG; if (!on) { k = want; tempo = 0; legen(); } }) as never);
  // Unsichtbare Fläche zum Anfassen: das ganze geraffte Bündel, nicht nur der schmale Griff
  const touch = put(b.group, part('anfassen'), 0, H / 2, 0.02); touch.add(new THREE.Mesh(new THREE.BoxGeometry(0.95, H, 0.3), new THREE.MeshBasicMaterial({ visible: false })));
  useEvent(b, 'filzvorhang', b.p('prompt', null as string | null));
});

// ---------------------------------------------------------------- Maschine

/** Trichter mit gewelltem Rand, Achse +Z, Öffnung bei z = 0,78. */
function trichterForm(dicke: number): THREE.BufferGeometry {
  const NT = 11, NS = 45, pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= NT; j++) for (let i = 0; i <= NS; i++) {
    const t = j / NT, a = (i / NS) * PI * 2, r = (0.045 + 0.1 * t + 0.29 * t ** 4) * (1 + 0.055 * t ** 5 * Math.cos(a * 9)) + dicke;
    pos.push(Math.cos(a) * r, Math.sin(a) * r, 0.8 * t - 0.05 * t ** 9 + 0.018 * t ** 6 * Math.cos(a * 9));
  }
  for (let j = 0; j < NT; j++) for (let i = 0; i < NS; i++) { const k = j * (NS + 1) + i; idx.push(k, k + 1, k + NS + 1, k + 1, k + NS + 2, k + NS + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Das Innere der Trichter: tiefes Rot, nach hinten schwarz wie ein Rachen. Die Palette kennt nur das helle Aufnahme-Rot. */
function rachenrot(b: PropBuild): THREE.Material {
  const m = b.ctx.style.materials.make({ color: 'coral', roughness: 0.6, grime: 0.8, doubleSided: true, patternInObjectSpace: true } as never) as THREE.MeshStandardMaterial, vorher = m.onBeforeCompile?.bind(m), key = m.customProgramCacheKey?.bind(m);
  if (!vorher || !m.isMeshStandardMaterial) return m;
  m.onBeforeCompile = (s, r) => { vorher(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'diffuseColor.rgb *= vec3(0.85, 0.5, 0.48) * smoothstep(-0.05, 0.75, vSbObjPos.z);\n#include <normal_fragment_maps>'); };
  m.customProgramCacheKey = () => `${key?.() ?? ''}:rachen`;
  return m;
}

registerProp('hallanlage', (b) => {
  /**
   * Der Lautsprecher in der Mitte: drei Trichter, je einer auf eine Muschel, vorn ein Pult mit dem Telefon von 1979 (eigene Requisite) unter Glas.
   * Von seinem Kopf läuft ein einziges Band an der Decke zu jeder Muschel und zurück. api: run(an) (aus: das Band sackt herunter), spricht(sekunden)
   */
  const rotY = b.group.rotation.y, front = lack(b), dark = blende(b), steel = stahl(b), schwarz = b.m({ color: 'black', roughness: 0.4, metalness: 0.2, grime: 0.8 } as never), rot = b.m({ color: 'coral', roughness: 0.5, grime: 0.9 } as never), rachen = rachenrot(b), messing = b.m({ color: 'sun', roughness: 0.4, metalness: 0.6, grime: 1 } as never);
  gedreht(b.group, [[0, 0], [0.66, 0], [0.66, 0.07], [0.58, 0.1], [0.56, 0.16], [0.4, 0.2], [0.36, 0.3], [0.33, 0.85], [0.3, 1.1], [0.2, 1.24], [0.17, 1.32]], front, 0, 0, 0, 40).rotation.set(0, 0, 0);
  for (const [r, y] of [[0.585, 0.11], [0.37, 0.25], [0.315, 1.06]]) ring(b.group, r, 0.012, messing, 0, y, 0, PI / 2);
  put(b.group, ball(0.24, schwarz, 28), 0, KAMMER.y, 0); ring(b.group, 0.243, 0.012, messing, 0, KAMMER.y, 0, PI / 2);
  put(b.group, cyl(0.05, 0.08, 0.9, front, 18), 0, 2.2, 0); put(b.group, cyl(0.17, 0.17, 0.035, steel, 32), 0, 2.72, 0); put(b.group, cyl(0.15, 0.15, 0.05, dark, 32), 0, 2.76, 0); put(b.group, cyl(0.17, 0.17, 0.012, steel, 32), 0, 2.79, 0);
  // Trichter
  const innen = trichterForm(0), aussen = trichterForm(0.008), glut = new THREE.MeshBasicMaterial({ color: 0x000000 }), schluende = put(b.group, part('schluende'));
  for (const w of MUSCHELN) {
    const g = put(b.group, new THREE.Group(), 0, KAMMER.y, 0, 0, deg(w) - rotY, 0);
    for (const [geo, m] of [[innen, rachen], [aussen, schwarz]] as const) { const t = put(g, new THREE.Mesh(geo.clone(), m), 0, 0, 0.2); t.castShadow = true; t.userData.ownGeometry = t.userData.baked = true; }
    ring(g, 0.062, 0.014, messing, 0, 0, 0.24);
    const s = put(schluende, new THREE.Group(), 0, KAMMER.y, 0, 0, deg(w) - rotY, 0); put(s, new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), glut), 0, 0, 0.44);
  }
  innen.dispose(); aussen.dispose();
  schluende.userData.dispose = () => { glut.dispose(); rachen.dispose(); };
  // Pult
  const Z = 0.5, pult = put(b.group, new THREE.Group(), 0, 0, Z);
  put(pult, rbox(0.78, 0.98, 0.5, front, 0.01), 0, 0.49, 0); put(pult, rbox(0.84, 0.04, 0.56, b.m('wood'), 0.01), 0, 1.0, 0); schrauben(b, pult, 0.7, 0.88, 0.25, 0.009, 0, 0.5);
  put(pult, skala(0.24, 0.16, (g, w, h) => maleZeiger(g, w, h, 'dB'), 0.6, 220), -0.2, 0.78, 0.2525); put(pult, rahmen(0.27, 0.19, 0.235, 0.155, 0.014, dark, 0.008, 0.01), -0.2, 0.78, 0.25);
  const nadel = put(pult, part('zeiger'), -0.2, 0.7, 0.257); put(nadel, rbox(0.003, 0.125, 0.001, dark, 0), 0, 0.0625, 0);
  // Messerschalter: der eine große Hebel im Raum
  put(pult, rbox(0.24, 0.42, 0.012, dark, 0), 0.2, 0.68, 0.256); put(pult, rahmen(0.27, 0.45, 0.235, 0.415, 0.012, steel, 0.008, 0.01), 0.2, 0.68, 0.25);
  for (const x of [-0.05, 0.05]) { put(pult, rbox(0.03, 0.06, 0.045, messing, 0), 0.2 + x, 0.81, 0.28); put(pult, rbox(0.03, 0.06, 0.045, messing, 0), 0.2 + x, 0.56, 0.28); }
  const hebel = put(pult, part('hebel'), 0.2, 0.57, 0.29); for (const x of [-0.05, 0.05]) put(hebel, rbox(0.014, 0.27, 0.02, messing, 0), x, 0.13, 0); put(hebel, rbox(0.13, 0.025, 0.025, messing, 0), 0, 0.25, 0.01); put(hebel, cyl(0.02, 0.024, 0.13, rot, 14), 0, 0.25, 0.08, PI / 2); put(hebel, ball(0.03, rot, 14), 0, 0.25, 0.15); bake(hebel);
  const an = b.glow('coral', 3), aus = b.m({ color: 'brown' }), birne = put(put(pult, part('lampe'), -0.2, 0.6, 0.262), ball(0.02, an, 14)); ring(pult, 0.026, 0.006, steel, -0.2, 0.6, 0.256);
  put(pult, b.sign(tr('NICHT ABSCHALTEN'), { width: 0.6, aspect: 7, bg: '#efe6cf', fg: '#7a1f16' }), 0, 0.36, 0.2525); put(pult, rahmen(0.63, 0.115, 0.6, 0.086, 0.008, steel, 0.004), 0, 0.36, 0.25);
  band(b, pult, tr('16. 11. 1979, 7 Uhr 52'), 0.36, -0.12, 0.985, 0.282, '#1a1614', '#f2e6cc', 13);
  // Glasglocke über dem Telefon
  const glocke = new THREE.LatheGeometry([[0.33, 0], [0.33, 0.2], [0.3, 0.29], [0.2, 0.36], [0, 0.385]].map(([x, y]) => new THREE.Vector2(x, y)), 36); glocke.scale(1.12, 1, 0.76);
  put(pult, new THREE.Mesh(glocke, b.m({ color: 'sky', opacity: 0.13, roughness: 0.35, grime: 0.5, doubleSided: true } as never)), 0, 1.02, 0); put(pult, ball(0.022, messing, 12), 0, 1.415, 0);

  // Das eine Band: Kopf, Muschel, Kopf, Muschel, ohne Anfang
  const ecken: THREE.Vector3[] = [], OBEN = 2.93;
  for (const w of MUSCHELN) for (const [d, r] of [[8, 0.17], [15, 3.35], [-15, 3.35], [-8, 0.17]]) ecken.push(new THREE.Vector3(Math.sin(deg(w + d) - rotY) * r, r < 1 ? 2.76 : OBEN, Math.cos(deg(w + d) - rotY) * r));
  for (const e of ecken) if (Math.hypot(e.x, e.z) > 1) { put(b.group, cyl(0.055, 0.055, 0.05, messing, 20), e.x, e.y, e.z); put(b.group, cyl(0.07, 0.07, 0.008, steel, 20), e.x, e.y - 0.029, e.z); rod(b.group, [e.x, e.y, e.z], [e.x, 3.2, e.z], 0.012, steel, 6); }
  const ST = 14, strecken = ecken.map((e, i) => ({ a: e, c: ecken[(i + 1) % ecken.length] })), lang = strecken.map((s) => s.a.distanceTo(s.c)), ganz = lang.reduce((x, y) => x + y, 0);
  const bg = new THREE.BufferGeometry(), bp = new Float32Array(strecken.length * (ST + 1) * 6), bi: number[] = [];
  strecken.forEach((_, s) => { for (let i = 0; i < ST; i++) { const k = (s * (ST + 1) + i) * 2; bi.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } });
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((bp.length / 3) * 2), 2)); bg.setIndex(bi);
  const bandTeil = put(b.group, part('band')), bandNetz = put(bandTeil, new THREE.Mesh(bg, b.m({ color: 'brown', roughness: 0.25, metalness: 0.3, grime: 0.2, doubleSided: true, patternInObjectSpace: true } as never))); bandNetz.userData.ownGeometry = true; bandNetz.frustumCulled = false;
  let durch = 0.02;
  /** Punkt auf Strecke s, u 0 bis 1. Durchhang wächst mit der Länge. */
  const punkt = (s: number, q: number, out: THREE.Vector3): THREE.Vector3 => { out.lerpVectors(strecken[s].a, strecken[s].c, q); out.y -= 4 * q * (1 - q) * durch * lang[s]; return out; };
  const v = new THREE.Vector3(), legen = (): void => { strecken.forEach((_, s) => { for (let i = 0; i <= ST; i++) { punkt(s, i / ST, v); const o = (s * (ST + 1) + i) * 6; bp.set([v.x, v.y + 0.016, v.z, v.x, v.y - 0.016, v.z], o); } }); bg.attributes.position.needsUpdate = true; bg.computeVertexNormals(); };
  legen();
  // Klebestellen wandern mit: Daran sieht man, dass es läuft
  const papier = b.m({ color: 'paper', roughness: 0.8, doubleSided: true } as never), stellen = Array.from({ length: 13 }, (_, i) => ({ m: put(put(bandTeil, part('klebestelle')), rbox(0.008, 0.036, 0.11, papier, 0)), s: (i / 13) * ganz }));
  let on = true, rede = 0, fall = 0;
  b.onUpdate((dt, t) => {
    rede = Math.max(0, rede - dt);
    const p = on ? Math.max(rede > 0 ? 0.65 + 0.35 * Math.sin(t * 13) * Math.sin(t * 7.7) : 0, 0.22 + 0.1 * Math.sin(t * 0.9)) : 0;
    nadel.rotation.z = deg(48 - 90 * p) + (on ? Math.sin(t * 23) * 0.02 : 0);
    const l = on ? (rede > 0 ? p : 0.12 + 0.05 * Math.sin(t * 1.3)) : 0; glut.color.setRGB(l * 1.3, l * 0.62, l * 0.16);
    hebel.rotation.x += ((on ? 0 : 1.5) - hebel.rotation.x) * Math.min(1, dt * 9);
    const soll = on ? 0.02 : 0.3; if (Math.abs(durch - soll) > 0.002) { fall += dt; durch += (soll - durch) * Math.min(1, dt * 3.5); legen(); }
    for (const e of stellen) {
      if (on) e.s = (e.s + dt * 0.95) % ganz;
      let s = 0, r = e.s; while (r > lang[s]) { r -= lang[s]; s = (s + 1) % lang.length; }
      punkt(s, r / lang[s], e.m.position); e.m.rotation.y = Math.atan2(strecken[s].c.x - strecken[s].a.x, strecken[s].c.z - strecken[s].a.z);
    }
  });
  b.api('run', ((x: boolean) => { on = x; birne.material = x ? an : aus; }) as never);
  b.api('spricht', ((sek: number) => { rede = sek; }) as never);
  b.anchor('speaker', put(b.group, new THREE.Object3D(), 0, KAMMER.y, 0));
  b.collide(1.24, 1.24, 2.2); b.collide(0.7, 0.5, 1.3, { cz: Z });
});

registerProp('mauerrest', (b) => {
  /** Die Tür war zugemauert: Ziegelstümpfe links und rechts der Öffnung, der Rest liegt davor. Ursprung in der Mitte der Tür am Boden, vorn ist +Z. params: w (Öffnung) */
  const w = b.p('w', 1.1), rnd = rng(b.id), stein = [b.m({ color: 'wood', grime: 1.4, roughness: 0.95 } as never), b.m({ color: 'clay', grime: 2, roughness: 0.95 } as never), b.m({ color: 'wood', grime: 2, roughness: 1 } as never)], moertel = b.m({ color: 'clay', grime: 1.2, roughness: 1 } as never);
  for (const s of [-1, 1]) for (let y = 0; y < 27; y++) {
    const lang = 0.1 + rnd() * 0.17, breit = lang + 0.12;
    put(b.group, rbox(breit, 0.075, 0.12, stein[rnd() < 0.8 ? 0 : 2], 0), s * (w / 2 + breit / 2 - (rnd() < 0.35 ? 0.05 : 0)), 0.045 + y * 0.085, 0.07, 0, (rnd() - 0.5) * 0.05, 0);
    put(b.group, rbox(breit - 0.02, 0.012, 0.1, moertel, 0), s * (w / 2 + breit / 2), 0.088 + y * 0.085, 0.06);
  }
  // Haufen an der Seite, der Durchgang bleibt frei
  const cx = b.p('haufen', 0.95);
  for (let i = 0; i < 34; i++) { const q = rnd(), a = rnd() * 6.3, r = 0.42 * Math.sqrt(rnd()); put(b.group, rbox(0.24, 0.07, 0.115, stein[i % 3], 0), cx + Math.cos(a) * r, 0.04 + (0.42 - r) * 0.75 * q, 0.55 + Math.sin(a) * r * 1.1, rnd() * 0.9 - 0.45, rnd() * 6, rnd() * 0.9 - 0.45); }
  put(b.group, rbox(0.03, 0.9, 0.03, b.m('wood'), 0), cx + 0.1, 0.62, 0.22, 0.38, 0, 0.12); put(b.group, rbox(0.2, 0.09, 0.09, b.m({ color: 'black', metalness: 0.4, roughness: 0.6 } as never), 0.004), cx + 0.045, 1.06, 0.4, 0.38, 0, 0.12);
  b.collide(0.75, 0.8, 0.6, { cx, cz: 0.5 });
});
