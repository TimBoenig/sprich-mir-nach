import * as THREE from 'three';
import { buildCrowns, type TreeSpec } from './baeume';
import { buildAuto } from '../draussen/autos';
import { buildHouse, type Glow } from '../draussen/haeuser';
import { himmel, laternenlicht, SKY, type SkyKey } from '../draussen/himmel';
import { kulissenMaterial, scheibenMaterial } from '../draussen/material';
import { ART, Mesher, UNIT, type Range } from '../draussen/mesher';
import { AUTOS, FENCE_Z, GATE, HOUSES, isFarTree, LAMPS, mulberry, STREET, TREES, WATCHER_STAGES, watcherStage } from '../draussen/plan';
import { buildTaxi } from '../draussen/taxi';
import { schattenMalerei } from '../draussen/schatten';
import { buildFerne, buildGaerten, buildLaternen, buildMoebel, buildStrasse } from '../draussen/strasse';
import { buildStudio } from '../draussen/studio';
import { Tafeln } from '../draussen/tafeln';


/**
 * Die Umgebung von Studio Morgenrot: eine Vorstadtstraße von 1979.
 * Gartenzaun, Gehweg, Straße, Nachbarhäuser, Bäume, Laternen, Bushaltestelle, Himmel und Ferne.
 *
 * Alles ist Kulisse: Der Spieler kommt nicht über den Vorplatz hinaus, deshalb gibt es hier keine Kollision.
 * Fast alles steckt in einem einzigen Mesh mit Farbe und Oberfläche pro Eckpunkt (ein Zeichenaufruf). Lageplan, Bauteile und
 * Material liegen in `../draussen/`, hier wird zusammengebaut und zwischen Tag, Nacht, Morgenrot und Verfall umgeschaltet.
 * Mit Nacht und Verfall wird es unheimlicher: Fenster gehen aus, Laternen sterben, Gestalten stehen
 * unter der Laterne und kommen näher, sobald man nicht hinsieht.
 */

export type OutsideMode = 'day' | 'night' | 'dawn';

export interface SurroundingsOptions {
  /** Material des Stils für nahe Flächen (Zaun, Gehweg, Wiese). Ohne Stil gibt es einfache Ersatzmaterialien. */
  make?: (spec: Record<string, unknown>) => THREE.Material;
}

export interface Surroundings {
  readonly group: THREE.Group;
  setVisible(on: boolean): void;
  setMode(mode: OutsideMode): void;
  /** Pro Bild. decay 0 bis 1. eyesClosed: Der Spieler hat die Augen zu (Gestalten dürfen umziehen). */
  update(dt: number, decay: number, camera: THREE.Camera, eyesClosed?: boolean): void;
  /** Wetter pro Bild (weather.ts), alles 0 bis 1. angle: Himmelsrichtung des Blitzes, far: 0 nah, 1 fern. */
  setWeather(w: { rain: number; cloud: number; wet: number; flash: number; angle: number; far: number }): void;
  /** Das Taxi vor dem Tor (Akt 4, Ende A): Stelle auf der Straße, null: nicht da. */
  setTaxi(x: number | null): void;
  /** Farbe des Himmelslichts: So hell leuchten Regentropfen. */
  readonly light: THREE.Color;
  /** Für Tests und die Bildraten-Prüfung. */
  stats(): { meshes: number; triangles: number; watchers: number; litWindows: number; lampsOn: number };
  dispose(): void;
}

export { HOUSE_KEEPOUT, HOUSES, LAMPS, STREET, TREES, WATCHER_STAGES, watcherStage, type HouseSpec, type LampSpec } from '../draussen/plan';
export { CROWN, type TreeKind, type TreeSpec } from './baeume';

/** Jägerzaun: gekreuzte Latten zwischen Pfosten, entlang X von x0 bis x1. */
function buildFence(m: Mesher, x0: number, x1: number, z: number, color: string): void {
  const h = 0.85;
  for (let x = x0; x <= x1 + 1e-3; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 2.2))) m.box(color, x, 0, z, 0.1, h + 0.12, 0.1);
  const step = 0.3, len = h * 1.32;
  for (let x = x0 + step / 2; x < x1; x += step) {
    for (const s of [-1, 1]) m.add(UNIT.box, color, { x, y: h / 2 + 0.06, z: z + s * 0.025, sx: 0.045, sy: len, sz: 0.022, rz: s * Math.PI / 4 });
  }
  m.box(color, (x0 + x1) / 2, 0.14, z, x1 - x0, 0.05, 0.035);
  m.box(color, (x0 + x1) / 2, h - 0.08, z, x1 - x0, 0.05, 0.035);
}

/** Nur die Stämme, die Kronen stehen in baeume.ts. */
function buildTrunk(m: Mesher, t: TreeSpec, rnd: () => number): void {
  const s = t.s;
  m.at(t.x, t.z, rnd() * 360, () => {
    if (t.kind === 'laub') {
      m.add(UNIT.taper, '#4A3626', { y: 1.6 * s, sx: 0.5 * s, sy: 3.2 * s, sz: 0.5 * s });
      for (const [a, l] of [[0.5, 1.9], [2.6, 1.7], [4.5, 1.8]]) m.add(UNIT.taper, '#4A3626', { x: Math.sin(a) * 0.45 * s, y: 3.3 * s, z: Math.cos(a) * 0.45 * s, sx: 0.24 * s, sy: l * s, sz: 0.24 * s, ry: a, rx: 0.55 });
    } else if (t.kind === 'tanne') m.add(UNIT.taper, '#3E2D20', { y: 1.6 * s, sx: 0.36 * s, sy: 3.2 * s, sz: 0.36 * s });
    else if (t.kind === 'birke') {
      m.add(UNIT.taper, '#CFCBBD', { y: 2.5 * s, sx: 0.24 * s, sy: 5 * s, sz: 0.24 * s });
      for (const [y, h] of [[0.5, 0.2], [1.4, 0.1], [2.0, 0.06], [2.7, 0.12]]) m.add(UNIT.cyl6, '#3a3632', { y: y * s, sx: (0.25 - y * 0.018) * s, sy: h * s, sz: (0.25 - y * 0.018) * s });
    } else m.add(UNIT.taper, '#4A3626', { y: 1.4 * s, sx: 0.5 * s, sy: 2.8 * s, sz: 0.5 * s });
  });
}

// ---------------------------------------------------------------- Zusammenbau

export function createSurroundings(scene: THREE.Scene, opts: SurroundingsOptions = {}): Surroundings {
  const group = new THREE.Group();
  group.name = 'surroundings';
  const rnd = mulberry(417);
  const owned: { geo: THREE.BufferGeometry; mat: THREE.Material; ownMat: boolean }[] = [];
  const mesh = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, ownMat = true): THREE.Mesh => {
    const o = new THREE.Mesh(geo, mat);
    o.name = `surroundings:${name}`;
    o.matrixAutoUpdate = false;
    owned.push({ geo, mat, ownMat });
    group.add(o);
    return o;
  };
  // Wiese, Zaun und Gehweg kommen aus dem Stil und bekommen Raumlicht. `ton` holt sie im Morgenrot in dieselbe Dämmerung wie die Kulisse
  const ton = { value: new THREE.Color('#ffffff') };
  const styled = (spec: Record<string, unknown>, fallback: number): THREE.Material => {
    if (!opts.make) return new THREE.MeshLambertMaterial({ color: fallback });
    const mat = opts.make(spec), bau = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    mat.onBeforeCompile = (sh, r) => {
      bau.call(mat, sh, r);
      sh.uniforms.uTon = ton;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTon;').replace('#include <opaque_fragment>', 'outgoingLight *= uTon;\n#include <opaque_fragment>');
    };
    mat.customProgramCacheKey = () => `${key.call(mat)}|ton`;
    return mat;
  };

  // ---- Wiese
  const grassGeo = new THREE.PlaneGeometry(420, 420);
  grassGeo.rotateX(-Math.PI / 2);
  const grass = mesh('grass', grassGeo, styled({ color: 'gras', pattern: 'rasen', patternScale: 2.6, grime: 0.5 }, 0x7c8f45));
  grass.position.set(5, -0.035, 0); grass.updateMatrix();
  grass.receiveShadow = true;

  // ---- Kulisse (ein Mesh), Scheiben und Leuchtendes, Bedrucktes
  const m = new Mesher();
  const glass = new Mesher().follow(m);
  const glows: Glow[] = [];
  const tafeln = new Tafeln();
  const S = STREET, sx = (S.x0 + S.x1) / 2, sw = S.x1 - S.x0;
  buildStrasse(m);
  for (const h of HOUSES) buildHouse(m, glass, glows, h, rnd);
  for (const t of TREES) buildTrunk(m, t, rnd);
  buildGaerten(m);
  AUTOS.forEach((a, i) => {
    buildAuto(m, a);
    // Kennzeichen vorn und hinten, der Bus trägt auf beiden Seiten den Namen des Studios
    const r = THREE.MathUtils.degToRad(a.rot), hinten = { limousine: 2.355, kombi: 2.415, kugel: 2.075, bus: 2.325 }[a.art], vorn = { limousine: 2.375, kombi: 2.395, kugel: 2.015, bus: 2.355 }[a.art];
    const y = a.art === 'bus' ? 0.45 : 0.5;
    tafeln.add(`k${i}`, a.x + Math.sin(r) * vorn, y - 0.06, a.z + Math.cos(r) * vorn, 0.44, 0.095, r); tafeln.add(`k${i}`, a.x - Math.sin(r) * hinten, y + (a.art === 'kugel' ? 0.02 : -0.06), a.z - Math.cos(r) * hinten, 0.44, 0.095, r + Math.PI);
    if (a.art === 'bus') for (const s of [-1, 1]) tafeln.add('bus', a.x + s * 0.892, 0.86, a.z - 0.1, 1.5, 0.357, (s * Math.PI) / 2);
  });
  buildLaternen(m, glass, glows);
  buildMoebel(m, glass, glows, tafeln);
  buildStudio(m, glass, glows, tafeln);
  buildFerne(m, glass, glows, rnd);

  const { mat: farMat, uniforms: wetness } = kulissenMaterial();
  const far = mesh('far', m.build(), farMat);
  far.frustumCulled = false;
  // Eigenes Material: Teilten sich Kronen und Häuser eines, suchte three.js bei jedem Wechsel zwischen beiden den Shader neu heraus
  const krone = kulissenMaterial(wetness).mat;
  for (const c of buildCrowns(TREES, isFarTree, mulberry(1987))) {
    const o = new THREE.InstancedMesh(c.geo, krone, c.count);
    o.name = `surroundings:krone:${c.name}`;
    c.place(o);
    owned.push({ geo: c.geo, mat: krone, ownMat: true });
    group.add(o);
  }
  // Das bestellte Taxi teilt das Material der Kulisse, Schild und Scheinwerfer leuchten selbst
  const taxi = buildTaxi();
  const taxiTeile = [mesh('taxi', taxi.geo, farMat), mesh('taxi:licht', taxi.lichtGeo, taxi.lichtMat)];
  for (const o of taxiTeile) o.visible = false;
  const druck = tafeln.build();
  const druckMat = new THREE.MeshLambertMaterial({ map: druck.map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  mesh('druck', druck.geo, druckMat);

  // ---- Gemalte Schatten auf dem Boden
  const schatten = schattenMalerei();
  mesh('schatten', schatten.geo, schatten.mat).renderOrder = 1;

  // ---- Zaun und Gehweg nah am Spieler: Material des Stils (altert und verschmutzt mit)
  const near = new Mesher();
  buildFence(near, -1.2, GATE.x0, FENCE_Z, '#ffffff');
  buildFence(near, GATE.x1, 20.4, FENCE_Z, '#ffffff');
  for (const x of [GATE.x0, GATE.x1]) { near.box('#ffffff', x, 0, FENCE_Z, 0.16, 1.25, 0.16); near.box('#ffffff', x, 1.25, FENCE_Z, 0.22, 0.05, 0.22); }
  // Gartentor, steht offen
  for (const s of [-1, 1]) {
    const hx = s < 0 ? GATE.x0 : GATE.x1;
    near.at(hx, FENCE_Z, s * 100, () => {
      for (let i = 0; i < 5; i++) near.box('#ffffff', -s * (0.1 + i * 0.16), 0.1, 0, 0.06, 0.85 + (i === 2 ? 0.06 : 0), 0.025);
      near.box('#ffffff', -s * 0.42, 0.25, 0.02, 0.78, 0.05, 0.03);
      near.box('#ffffff', -s * 0.42, 0.75, 0.02, 0.78, 0.05, 0.03);
    });
  }
  const fence = mesh('fence', near.build(), styled({ color: 'wood', pattern: 'panel', patternColor: 'black', grime: 1 }, 0x7a4a26));
  fence.castShadow = true;
  const pave = new Mesher();
  for (const [z0, z1] of [[S.paveNear, S.road0 - 0.16], [S.road1 + 0.16, S.paveFar]]) pave.add(UNIT.quad, '#ffffff', { x: sx, y: 0.012, z: (z0 + z1) / 2, sx: sw, sy: z1 - z0, rx: -Math.PI / 2 });
  // Plattenweg vom Tor zum Gehweg
  pave.add(UNIT.quad, '#ffffff', { x: 4, y: 0.012, z: (11.2 + S.paveNear) / 2, sx: 1.6, sy: S.paveNear - 11.2, rx: -Math.PI / 2 });
  const paving = mesh('paving', pave.build(), styled({ color: 'clay', pattern: 'tiles', patternColor: 'brown', patternScale: 0.5, grime: 1.3 }, 0xd9d0c4));
  paving.receiveShadow = true;

  // ---- Leuchtendes: Fensterscheiben, Laternenköpfe, Mastlicht (unbeleuchtetes Material, Farben pro Eckpunkt)
  const glassGeo = glass.build();
  const glassCol = glassGeo.getAttribute('color') as THREE.BufferAttribute;
  const { mat: glassMat, uTag } = scheibenMaterial(wetness);
  const glowMesh = mesh('glow', glassGeo, glassMat);
  glowMesh.frustumCulled = false;

  // ---- Lichtkegel und Lichtflecken der Laternen (additiv)
  const kegel = laternenlicht(wetness.uHeads);
  const cones = mesh('lampLight', kegel.geo, kegel.mat);
  cones.frustumCulled = false;
  cones.renderOrder = 3;

  // ---- Himmel
  const { geo: skyGeo, mat: skyMat, uniforms: clouds, faerben } = himmel();
  const sky = mesh('sky', skyGeo, skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  sky.matrixAutoUpdate = true;

  // ---- Gestalten: schwarze Umrisse, die kein Licht annehmen
  const wm = new Mesher();
  for (const s of [-1, 1]) {
    wm.add(UNIT.taper, '#000', { x: s * 0.11, y: 0.5, sx: 0.21, sy: 1.0, sz: 0.21, rx: Math.PI });
    wm.add(UNIT.cyl6, '#000', { x: s * 0.32, y: 1.0, sx: 0.12, sy: 1.08, sz: 0.12, rz: s * 0.06 });
  }
  wm.add(UNIT.taper, '#000', { y: 1.27, sx: 0.54, sy: 0.66, sz: 0.3, rx: Math.PI });
  wm.add(UNIT.cyl6, '#000', { y: 1.62, sx: 0.1, sy: 0.14, sz: 0.1 });
  wm.add(UNIT.blob, '#000', { x: 0.035, y: 1.82, sx: 0.21, sy: 0.28, sz: 0.23, rz: -0.3 });
  const watcherGeo = wm.build();
  const watcherMat = new THREE.MeshBasicMaterial({ color: 0x020202 });
  owned.push({ geo: watcherGeo, mat: watcherMat, ownMat: true });
  const maxWatchers = Math.max(...WATCHER_STAGES.map((s) => s.length));
  const watchers = Array.from({ length: maxWatchers }, (_, i) => {
    const o = new THREE.Mesh(watcherGeo, watcherMat);
    o.name = `surroundings:watcher${i}`;
    o.visible = false;
    o.scale.setScalar(1.06 + (i % 3) * 0.03);
    group.add(o);
    return o;
  });
  // Umriss im Giebelfenster gegenüber
  const windowFigure = new THREE.Mesh(watcherGeo, watcherMat);
  windowFigure.name = 'surroundings:windowFigure';
  windowFigure.position.set(4, 5.2 + 3.4 * 0.33 - 1.95, 27.5);
  windowFigure.rotation.y = Math.PI;
  windowFigure.visible = false;
  group.add(windowFigure);

  scene.add(group);

  // ---------------------------------------------------------------- Zustand
  let mode: OutsideMode = 'day';
  let decay = 0, time = 0, glowTimer = 0, skyKey = '';
  let cloud = 0;
  const light = new THREE.Color();
  let stage = 0;
  const lampLevel = LAMPS.map(() => 0);
  const ca = new THREE.Color(), cc = new THREE.Color();
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), sphere = new THREE.Sphere(new THREE.Vector3(), 1.3);
  const camPos = new THREE.Vector3();
  let litWindows = 0, druckStand = 0;

  const skyColor = (key: SkyKey, target: THREE.Color): THREE.Color => {
    if (mode === 'night') return target.set(SKY.night[key]).lerp(cc.set(SKY.stormNight[key]), cloud);
    if (mode === 'dawn') return target.set(SKY.dawn[key]);
    return target.set(SKY.day[key]).lerp(cc.set(SKY.sick[key]), Math.min(1, decay * 1.6)).lerp(cc.set(SKY.storm[key]), cloud * 0.95);
  };
  const paintSky = (): void => {
    const key = `${mode}|${mode === 'day' ? Math.round(decay * 40) : 0}|${Math.round(cloud * 50)}`;
    if (key === skyKey) return;
    skyKey = key;
    const hor = skyColor('horizon', new THREE.Color()), mid = skyColor('mid', new THREE.Color()), zen = skyColor('zenith', new THREE.Color());
    skyColor('cloudTop', clouds.uTop.value); skyColor('cloudLow', clouds.uLow.value);
    // Mit dem Verfall zieht der Himmel zu
    clouds.uCover.value = THREE.MathUtils.lerp(mode === 'day' ? 0.4 + 0.24 * Math.min(1, decay * 1.6) : 0.52, 0.86, cloud);
    light.copy(hor).multiplyScalar(mode === 'night' ? 2.4 : 0.9);
    wetness.uHazeColor.value.copy(hor).multiplyScalar(mode === 'night' ? 0.8 : 0.92);
    wetness.uSky.value.copy(hor);
    wetness.uZenit.value.copy(zen);
    clouds.uTagSonne.value = mode === 'day' ? Math.max(0, 1 - decay * 1.3) * (1 - cloud * 0.95) : 0;
    clouds.uMond.value = mode === 'night' ? 1 - 0.75 * cloud : 0;
    clouds.uRot.value = mode === 'dawn' ? 1 : 0;
    wetness.uSpiegel.value = mode === 'day' ? 1 : mode === 'dawn' ? 0.7 : 1.1;
    schatten.setzen(mode === 'day' ? 0.88 * (1 - cloud * 0.92) : 0, mode === 'dawn' ? 0.6 : 0.85);
    faerben(hor, mid, zen, mode === 'dawn');
  };

  const WARM = new THREE.Color('#F2B866'), COLD = new THREE.Color('#9FB4C8'), SODIUM = new THREE.Color('#F0A860'), RED = new THREE.Color('#E2543A'), GLASS = new THREE.Color('#34434B');
  const fill = (r: Range, c: THREE.Color, k = 1): void => { for (let i = r.start; i < r.start + r.count; i++) glassCol.setXYZ(i, c.r * k, c.g * k, c.b * k); };
  const paintGlow = (): void => {
    const dayLight = mode === 'day' ? (1 - decay * 0.5) * (1 - cloud * 0.4) : mode === 'dawn' ? 0.12 : 0;
    litWindows = 0;
    uTag.value = dayLight;
    for (const g of glows) {
      if (g.kind === 'lamp') {
        const l = LAMPS[g.lamp!];
        let lv = mode === 'night' && decay < l.dies ? 1 : mode === 'dawn' ? 0 : 0;
        if (lv && l.flicker && decay > 0.75) {
          // die letzte Laterne stottert
          const n = Math.sin(time * 31 + g.seed * 9) * Math.sin(time * 7.3) * Math.sin(time * 1.9 + 2);
          lv = n > 0.35 - (decay - 0.75) * 1.2 ? 0.12 : 1;
        } else if (lv && decay > l.dies - 0.06) lv = Math.sin(time * 40 + g.seed * 20) > 0 ? 1 : 0.3; // kurz vor dem Ausfall
        lampLevel[g.lamp!] = lv;
        wetness.uHeads.value[g.lamp!].w = lv;
        if (lv > 0) fill(g.range, SODIUM, 1.6 * lv); else fill(g.range, ca.set('#C9C4B4'), dayLight * 0.9);
      } else if (g.kind === 'beacon') {
        const on = mode !== 'day' && (decay > 0.9 ? true : time % 2.4 < 1.2);
        fill(g.range, on ? RED : ca.set('#6a2a20'), on ? 1.8 : dayLight);
      } else {
        let lit = mode === 'night' && decay < g.until;
        if (g.kind === 'tuer' && decay > g.until - 0.08 && Math.sin(time * 37 + g.seed * 50) * Math.sin(time * 5.3) > 0.4) lit = false; // die Röhre in der Telefonzelle flackert, bevor sie stirbt
        if (g.kind === 'special') lit = mode === 'night';
        if (lit && g.kind !== 'tuer') litWindows++;
        if (g.kind === 'tv' && mode === 'night') {
          const f = 0.5 + 0.5 * Math.abs(Math.sin(time * 5.1 + Math.sin(time * 1.7) * 3)) * (Math.sin(time * 0.31) > -0.6 ? 1 : 0.25);
          fill(g.range, COLD, f * 0.9);
        } else if (lit) fill(g.range, g.kind === 'tower' ? (g.seed > 0.5 ? WARM : COLD) : WARM, g.kind === 'special' ? 1.25 : 0.75 + g.seed * 0.4);
        else fill(g.range, GLASS, dayLight * (0.8 + g.seed * 0.4));
      }
    }
    glassCol.needsUpdate = true;
    cones.visible = mode === 'night';
  };

  const inView = (x: number, z: number): boolean => { sphere.center.set(x, 1.1, z); return frustum.intersectsSphere(sphere); };
  /** Gestalten ziehen nur um, wenn weder der alte noch der neue Platz im Bild ist. */
  const placeWatchers = (camera: THREE.Camera, eyesClosed: boolean, force = false): void => {
    const want = watcherStage(mode, decay);
    if (want === stage && !force) return;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(pm.multiplyMatrices((camera as THREE.PerspectiveCamera).projectionMatrix, camera.matrixWorldInverse));
    const spots = WATCHER_STAGES[want];
    let allDone = true;
    watchers.forEach((w, i) => {
      const s = spots[i];
      const free = force || eyesClosed || !group.visible || ((!w.visible || !inView(w.position.x, w.position.z)) && (!s || !inView(s.x, s.z)));
      const same = s ? w.visible && Math.abs(w.position.x - s.x) < 0.01 && Math.abs(w.position.z - s.z) < 0.01 : !w.visible;
      if (same) return;
      if (!free) { allDone = false; return; }
      if (!s) { w.visible = false; return; }
      w.visible = true;
      w.position.set(s.x, 0, s.z);
      // schaut zur Haustür, bei den Seitenfenstern zum Fenster
      const tx = s.x > 14 ? 13.2 : s.x < -2 ? 0 : 4.4, tz = s.x > 14 ? 3.4 : s.x < -2 ? 4.7 : 6.2;
      w.rotation.y = Math.atan2(tx - s.x, tz - s.z);
    });
    if (allDone) stage = want;
  };

  const api: Surroundings = {
    group,
    light,
    setWeather(w) {
      cloud = w.cloud;
      wetness.uWet.value = w.wet;
      wetness.uHaze.value = Math.max(w.rain * 0.85, mode === 'day' ? 0.32 : 0.3); // auch bei klarem Wetter wird die Ferne etwas blasser
      clouds.uFlash.value = w.flash;
      clouds.uBolt.value = w.far < 0.6 ? w.flash : 0;
      clouds.uFlashAngle.value = w.angle;
    },
    setTaxi(x) {
      for (const o of taxiTeile) { o.visible = x !== null; if (x !== null) { o.position.set(x, 0, STREET.road0 + 1.05); o.updateMatrix(); } }
    },
    setVisible(on) { group.visible = on; },
    setMode(next) {
      if (next === mode) return;
      mode = next;
      // Im Morgenrot steht die Straße als dunkler Umriss vor dem roten Himmel, nachts kühl
      druckMat.color.set(mode === 'dawn' ? '#5a3d3c' : mode === 'night' ? '#aebcd0' : '#ffffff');
      farMat.color.set(mode === 'dawn' ? '#5a3d3c' : mode === 'night' ? '#aebcd0' : '#ffffff');
      krone.color.copy(farMat.color);
      ton.value.set(mode === 'dawn' ? '#7a4a44' : '#ffffff');
      // Wechsel zwischen Tag und Nacht passiert, wenn der Spieler ohnehin nichts sieht: Gestalten sofort setzen
      stage = -1;
      paintSky(); paintGlow();
    },
    update(dt, d, camera, eyesClosed = false) {
      time += dt;
      decay = THREE.MathUtils.clamp(d, 0, 1);
      if (stage === -1) placeWatchers(camera, eyesClosed, true); else placeWatchers(camera, eyesClosed);
      if (!group.visible) return;
      camera.getWorldPosition(camPos);
      sky.position.set(camPos.x, 0, camPos.z);
      clouds.uDrift.value = time * 0.004;
      paintSky();
      glowTimer -= dt;
      if (glowTimer <= 0) { glowTimer = mode === 'night' ? 0.05 : 0.5; paintGlow(); }
      // Plakate kippen mit dem Verfall, Bogen für Bogen, nie vor den Augen des Spielers
      const bogen = decay < 0.5 ? 0 : Math.ceil(Math.min(1, (decay - 0.5) / 0.4) * tafeln.zahl);
      if (bogen !== druckStand) {
        frustum.setFromProjectionMatrix(pm.multiplyMatrices((camera as THREE.PerspectiveCamera).projectionMatrix, camera.matrixWorldInverse));
        if (eyesClosed || !(inView(11.4, 12.8) || inView(-4.2, 22))) druck.verfallen(druckStand = bogen);
      }
      windowFigure.visible = mode === 'night' && decay >= 0.7;
    },
    stats() {
      let triangles = 0, meshes = 0;
      group.traverse((o) => { const me = o as THREE.InstancedMesh; if (me.isMesh && me.visible) { meshes++; triangles += (me.isInstancedMesh ? me.count : 1) * (me.geometry.index ? me.geometry.index.count : me.geometry.getAttribute('position').count) / 3; } });
      return { meshes, triangles, watchers: watchers.filter((w) => w.visible).length, litWindows, lampsOn: lampLevel.filter((l) => l > 0).length };
    },
    dispose() {
      scene.remove(group);
      for (const o of owned) { o.geo.dispose(); if (o.ownMat && !opts.make) o.mat.dispose(); else if (o.mat === taxi.lichtMat) { taxi.lichtMat.map?.dispose(); o.mat.dispose(); } else if (o.mat instanceof THREE.MeshBasicMaterial || o.mat === farMat || o.mat === krone) o.mat.dispose(); }
    },
  };
  paintSky(); paintGlow();
  return api;
}
