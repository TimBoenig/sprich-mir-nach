import * as THREE from 'three';
import { bake, ball, cyl, part, picture, put, rbox, torus } from '../build/shapes';
import { bildnis } from '../build/gemalt';
import { Schattenriss } from '../build/schattenriss';
import { gastFuer } from '../style/figur';
import { band, blende, gedreht, lack, ring, rundeSkala, schlauch, skala, stahl } from './geraet';
import { messing } from './moebelbau';
import { registerProp, watched, type PropBuild } from './registry';
import { rng, rod } from './rooms2';
import { tr } from '../../i18n/lang';

/**
 * Die Dunkelkammer (docs/world.md, „Dunkelkammer“; Szene docs/story.md, Abschnitt 22). An der Stirnwand hängt ein lebensgroßer Abzug in sein Bad,
 * und das Bild entsteht von allein, während man anderes tut. Am Ende ist niemand mehr darauf. Dazu die Sofortbildkamera im Foyer.
 */

const deg = THREE.MathUtils.degToRad;
const black = (b: PropBuild): THREE.Material => b.m({ color: 'cloth', roughness: 0.45 } as never);

/** Welt-Position der roten Lampe, für Spiegelungen in den Bädern (levels/dunkelkammer.ts). */
const ROT = (b: PropBuild): THREE.Vector3 => new THREE.Vector3(...b.p<[number, number, number]>('lampe', [-3.0, 2.05, 5.6]));
const lampeAn = (b: PropBuild): boolean => { for (const f of (b.ctx.style as { lights?: { flashlights?: Set<{ light: THREE.SpotLight }> } }).lights?.flashlights ?? []) if (f.light.intensity > 1) return true; return false; };

/** Flüssigkeit: dunkel, mit dem Widerschein der roten Lampe auf der Oberfläche. `unruhe` 0 bis 1. */
function bad(b: PropBuild, parent: THREE.Object3D, w: number, d: number, y: number, ton: [number, number, number], z = 0): { unruhe(v: number): void; netz: THREE.Mesh } {
  const u = { uTime: { value: 0 }, uUnruhe: { value: 0 }, uLampe: { value: ROT(b) }, uTon: { value: new THREE.Vector3(...ton) }, uTasche: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uUnruhe, uTasche; uniform vec3 uLampe, uTon; varying vec3 vW;
      vec2 kraeusel(vec2 p) { vec2 g = vec2(0.0); float a = 1.0; for (int i = 0; i < 4; i++) { float f = 9.0 * pow(1.75, float(i)), w = float(i) * 2.1 + 0.4; vec2 r = vec2(cos(w), sin(w)); g += r * cos(dot(p, r) * f + uTime * (0.7 + float(i) * 0.45)) * a; a *= 0.72; } return g; }
      void main() {
        vec3 n = normalize(vec3(kraeusel(vW.xz) * (0.03 + uUnruhe * 0.09), 1.0).xzy), v = normalize(cameraPosition - vW), r = reflect(-v, n), l = normalize(uLampe - vW);
        float f = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0), glanz = pow(max(dot(r, l), 0.0), 260.0) * 2.2 + pow(max(dot(r, l), 0.0), 18.0) * 0.3 + pow(max(dot(r, normalize(vec3(uLampe.x, 1.3, uLampe.z + 1.2) - vW)), 0.0), 7.0) * 0.9 + 0.03, t = pow(max(dot(n, v), 0.0), 700.0) * uTasche;
        gl_FragColor = vec4(uTon * (0.55 + 0.45 * max(l.y, 0.0)) + vec3(1.0, 0.13, 0.05) * (glanz + f * 0.35) + vec3(1.0, 0.9, 0.75) * t * 0.5, 1.0);
      }`,
  });
  const netz = put(parent, new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat), 0, y, z, -Math.PI / 2);
  netz.userData.ownGeometry = netz.userData.keep = true; netz.userData.dispose = () => mat.dispose();
  let soll = 0;
  b.onUpdate((dt, t) => { u.uTime.value = t % 1000; u.uUnruhe.value += (soll - u.uUnruhe.value) * Math.min(1, dt * 2.5); u.uTasche.value = lampeAn(b) ? 1 : 0; });
  return { unruhe: (v) => { soll = v; }, netz };
}

registerProp('entwicklerbank', (b) => {
  // Gemauerter Spültisch mit drei Schalen. api.rock(-1..1) kippt die rechte (Fixierbad), api.setPhoto(true) legt ein Bild hinein.
  const w = b.p('w', 2.6), emaille = b.m({ color: 'black', pattern: 'tiles', patternColor: 'brown', roughness: 0.35, grime: 1.6 } as never), st = stahl(b), dunkel = blende(b), gummi = b.m({ color: 'cloth', roughness: 0.75 } as never), gold = messing(b);
  for (const s of [-1, 1]) put(b.group, rbox(0.12, 0.8, 0.6, emaille, 0), s * (w / 2 - 0.06), 0.4, 0);
  put(b.group, rbox(0.1, 0.8, 0.56, emaille, 0), 0.2, 0.4, 0); put(b.group, rbox(w - 0.1, 0.03, 0.52, dunkel, 0), 0, 0.22, 0);
  // Flache Wanne aus Zinkblech, in der die Schalen stehen
  put(b.group, rbox(w, 0.03, 0.64, st, 0), 0, 0.815, 0);
  for (const s of [-1, 1]) { put(b.group, rbox(w, 0.075, 0.018, st, 0), 0, 0.85, s * 0.312); put(b.group, rbox(0.018, 0.075, 0.64, st, 0), s * (w / 2 - 0.009), 0.85, 0); }
  bad(b, b.group, w - 0.04, 0.6, 0.838, [0.012, 0.004, 0.003]);
  const toene: [number, number, number][] = [[0.05, 0.022, 0.012], [0.03, 0.014, 0.01], [0.07, 0.014, 0.008]];
  [tr('ENTWICKLER'), tr('STOPPBAD'), tr('FIXIERBAD')].forEach((name, i) => {
    const tray = put(b.group, part(`schale${i}`), -0.8 + i * 0.8, 0.865, 0.02), m = b.m({ color: ['petrol', 'cream', 'coral'][i], roughness: 0.4, grime: 1.2 } as never);
    put(tray, rbox(0.56, 0.012, 0.42, m, 0));
    for (const s of [-1, 1]) {
      put(tray, rbox(0.6, 0.085, 0.014, m, 0), 0, 0.042, s * 0.214, s * 0.16); put(tray, rbox(0.014, 0.085, 0.44, m, 0), s * 0.289, 0.042, 0, 0, 0, -s * 0.16);
      put(tray, rbox(0.62, 0.012, 0.022, m, 0), 0, 0.085, s * 0.225); put(tray, rbox(0.022, 0.012, 0.47, m, 0), s * 0.3, 0.085, 0);
    }
    put(tray, b.sign(name, { width: 0.26, aspect: 6, bg: '#d8cba4', fg: '#1b1512' }), 0, 0.045, 0.2265, 0.16);
    const nass = bad(b, tray, 0.56, 0.42, 0.055, toene[i]);
    // Zange
    if (i < 2) { for (const s of [-1, 1]) rod(tray, [0.2 + s * 0.012, 0.075, -0.02], [0.24 + s * 0.004, 0.13, 0.26], 0.005, i ? gummi : gold, 5); }
    if (i === 2) {
      const sheet = put(tray, part('blatt'), 0, 0.058, 0);
      put(sheet, rbox(0.24, 0.002, 0.3, b.m({ color: 'paper' }), 0));
      sheet.visible = false;
      let target = 0;
      b.onUpdate((dt) => { const weg = target * 0.09 - tray.rotation.z; tray.rotation.z += weg * Math.min(1, dt * 6); nass.unruhe(Math.min(1, Math.abs(weg) * 12)); });
      b.api('rock', ((v: number) => { target = THREE.MathUtils.clamp(v, -1, 1); }) as never);
      b.api('setPhoto', ((on: boolean) => { sheet.visible = on; }) as never);
    }
  });
  // Vorrat: braune Glasflaschen mit Etikett
  const glas = b.m({ color: 'brown', roughness: 0.22, grime: 0.6 } as never), rnd = rng(b.id);
  for (let i = 0; i < 9; i++) {
    const x = -w / 2 + 0.26 + i * 0.255 + (i > 4 ? 0.02 : 0), h = 0.2 + rnd() * 0.1, r = 0.05 + rnd() * 0.02; if (Math.abs(x - 0.2) < 0.11) continue;
    put(b.group, new THREE.Mesh(new THREE.LatheGeometry(([[0, 0], [r, 0], [r, h * 0.72], [r * 0.45, h * 0.9], [r * 0.4, h * 1.05], [r * 0.52, h * 1.06], [r * 0.52, h * 1.16], [0, h * 1.17]] as [number, number][]).map(([a, c]) => new THREE.Vector2(a, c)), 14), glas), x, 0.235, 0.12 * (i % 2) - 0.02);
    put(b.group, rbox(r * 1.2, h * 0.34, 0.002, b.m({ color: 'paper', grime: 1.8 } as never), 0), x, 0.235 + h * 0.4, 0.12 * (i % 2) - 0.02 + r);
  }
  // Wasserhahn über der Bank, darunter tropft es
  rod(b.group, [-0.4, 1.3, -0.33], [-0.4, 1.3, -0.12], 0.013, gold, 10); schlauch(b.group, [[-0.4, 1.3, -0.12], [-0.4, 1.31, -0.07], [-0.4, 1.27, -0.045], [-0.4, 1.2, -0.045]], 0.012, gold, 10); put(b.group, rbox(0.09, 0.012, 0.014, gold, 0), -0.4, 1.335, -0.2); put(b.group, cyl(0.035, 0.035, 0.02, gold, 16), -0.4, 1.3, -0.325, Math.PI / 2);
  // Laboruhr mit Leuchtzeiger: Er läuft rückwärts
  const uhr = put(b.group, new THREE.Group(), 1.06, 1.36, -0.27); put(uhr, rbox(0.3, 0.3, 0.09, b.m({ color: 'petrol', roughness: 0.6, grime: 1.2 } as never), 0.012));
  put(uhr, rundeSkala(0.125, (g, W) => { g.fillStyle = '#0b0a09'; g.fillRect(0, 0, W, W); g.fillStyle = '#7dffb0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${W * 0.1}px Helvetica, Arial, sans-serif`;
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; g.save(); g.translate(W / 2, W / 2); g.rotate(a); g.fillRect(-W * 0.004, -W * 0.46, W * 0.008, W * (i % 5 ? 0.03 : 0.06)); g.restore(); if (i % 10 === 0) g.fillText(String(i), W / 2 + Math.sin(a) * W * 0.32, W / 2 - Math.cos(a) * W * 0.32); } }, 0.42), 0, 0, 0.0465);
  ring(uhr, 0.128, 0.006, gold, 0, 0, 0.047);
  const zeiger = put(uhr, part('zeiger'), 0, 0, 0.05); put(zeiger, rbox(0.007, 0.1, 0.002, b.glow('mint', 0.9), 0), 0, 0.042, 0); b.onUpdate((_, t) => { zeiger.rotation.z = Math.floor(t) * (Math.PI / 30); });
  b.collide(w, 0.64, 0.95);
});

// ---------------------------------------------------------------- Der große Abzug

/** So lange braucht das Bild von allein (s). Sieht jemand hin, kommt es langsamer, mit der Taschenlampe darauf schneller. */
export const ENTWICKLUNG = 75;

registerProp('wandabzug', (b) => {
  /**
   * Lebensgroßer Abzug, der von der Rolle in ein Becken am Boden hängt. Ursprung am Boden an der Wand. Zuerst ist das Papier weiß, dann
   * steigt aus dem Bad jemand herauf: dieselbe Gestalt wie auf den Sofortbildern (src/photo). params: w, leer
   * api: fertig() (Bild ist gleich da), leer(an) (niemand mehr auf dem Bild, nasse Spuren bis zur Tür; wartet, bis keiner hinsieht), stand() 0..1, istLeer()
   */
  const w = b.p('w', 1.45), H = 2.42, y0 = 0.24, z0 = 0.33, st = stahl(b), dunkel = blende(b), kachel = b.m({ color: 'black', pattern: 'tiles', patternColor: 'brown', roughness: 0.3, grime: 1.5 } as never);
  // Becken
  const bw = w + 0.3, bd = 0.66, bh = 0.36;
  put(b.group, rbox(bw, bh, 0.07, kachel, 0), 0, bh / 2, bd - 0.035); put(b.group, rbox(bw, bh, 0.05, kachel, 0), 0, bh / 2, 0.025); for (const s of [-1, 1]) put(b.group, rbox(0.07, bh, bd, kachel, 0), s * (bw / 2 - 0.035), bh / 2, bd / 2);
  put(b.group, rbox(bw + 0.03, 0.03, 0.1, st, 0), 0, bh + 0.01, bd - 0.035); for (const s of [-1, 1]) put(b.group, rbox(0.1, 0.03, bd, st, 0), s * (bw / 2 - 0.035), bh + 0.01, bd / 2);
  const nass = bad(b, b.group, bw - 0.1, bd - 0.08, y0 + 0.02, [0.02, 0.004, 0.003], bd / 2);
  // Papierrolle an Ketten
  put(b.group, cyl(0.085, 0.085, w, b.m({ color: 'paper', grime: 0.8 } as never), 20), 0, H + 0.05, z0 - 0.085, 0, 0, Math.PI / 2); put(b.group, cyl(0.02, 0.02, w + 0.2, st, 10), 0, H + 0.05, z0 - 0.085, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) { put(b.group, cyl(0.1, 0.1, 0.016, dunkel, 18), s * (w / 2 + 0.02), H + 0.05, z0 - 0.085, 0, 0, Math.PI / 2); put(b.group, rbox(0.03, 0.05, z0, dunkel, 0), s * (w / 2 + 0.09), H + 0.05, z0 / 2); put(b.group, rbox(0.05, 0.22, 0.02, dunkel, 0), s * (w / 2 + 0.09), H + 0.02, 0.01); }

  const riss = new Schattenriss(b, { w: w * 1.15, unten: 1.35 - (1.35 - y0) * 1.15, oben: 1.35 + (H - 1.35) * 1.15 }, 'koerper');
  const u: Record<string, THREE.IUniform> = { uAbBild: { value: riss.target.texture }, uAbM: { value: riss.matrix }, uAbE: { value: 0 }, uAbLeer: { value: 0 } };
  const mat = b.ctx.style.materials.make({ color: 'paper', roughness: 0.42, grime: 0.25, bump: 0.2 } as never) as THREE.MeshStandardMaterial, vorher = mat.onBeforeCompile?.bind(mat), key = mat.customProgramCacheKey?.bind(mat);
  if (vorher && mat.isMeshStandardMaterial) {
    mat.onBeforeCompile = (s, re) => {
      vorher(s, re); Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uAbBild; uniform mat4 uAbM; uniform float uAbE, uAbLeer;
        float abH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float abN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(abH(i), abH(i + vec2(1, 0)), f.x), mix(abH(i + vec2(0, 1)), abH(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <normal_fragment_maps>', `
        { vec4 q = uAbM * vec4(vSbWorldPos, 1.0); vec2 p = q.xy / q.w * 0.5 + 0.5; vec4 t = texture2D(uAbBild, p); vec3 nn = normalize(t.rgb * 2.0 - 1.0);
          float wolke = abN(p * vec2(5.0, 8.0)) * 0.6 + abN(p * vec2(17.0, 23.0)) * 0.3, korn = abH(floor(p * vec2(420.0, 640.0)));
          // Licht von links oben, wie im Atelier; der Körper kommt hell aus dem Dunkel
          float koerper = smoothstep(0.3, 0.8, t.a), licht = clamp(dot(nn, normalize(vec3(-0.55, 0.5, 0.62))), 0.0, 1.0);
          float ton = mix(0.035 + 0.1 * smoothstep(0.75, 0.0, length(p - vec2(0.5, 0.72))), mix(0.03 + 0.95 * pow(licht, 1.9), 0.97, uAbLeer), koerper) + (korn - 0.5) * 0.06;
          float da = smoothstep(0.0, 0.5, uAbE * 1.95 - p.y * 0.85 - wolke * 0.6), laeufer = smoothstep(0.62, 0.9, abN(vec2(p.x * 46.0, p.y * 1.3))) * 0.16;
          diffuseColor.rgb *= mix(1.0, max(0.02, ton), da * step(0.032, p.x) * step(p.x, 0.968)) * (1.0 - laeufer * (1.0 - p.y)); }
        #include <normal_fragment_maps>`);
    };
    mat.customProgramCacheKey = () => `${key?.() ?? ''}:wandabzug`;
  }
  const geo = new THREE.PlaneGeometry(w, H - y0 + 0.06, 8, 16), pp = geo.attributes.position;
  for (let i = 0; i < pp.count; i++) { const v = (pp.getY(i) + (H - y0) / 2) / (H - y0); pp.setZ(i, Math.sin(v * 3.1) * 0.02 + Math.cos(pp.getX(i) * 3) * 0.012 * (1 - v)); }
  geo.computeVertexNormals();
  const blatt = put(b.group, new THREE.Mesh(geo, mat), 0, (H + y0) / 2, z0); blatt.userData.ownGeometry = blatt.userData.keep = true; blatt.castShadow = blatt.receiveShadow = true; blatt.userData.dispose = () => { riss.dispose(); mat.dispose(); };

  // Nasse Fußabdrücke vom Becken zur Tür, erst wenn das Bild leer ist
  const spur = put(b.group, part('spur')), nassMat = new THREE.MeshBasicMaterial({ color: 0x4a0d06 }), schritte = b.p<[number, number, number][]>('spur', []);
  schritte.forEach(([x, z, grad], i) => {
    const f = put(spur, new THREE.Group(), x, 0.004, z, 0, deg(grad)), s = i % 2 ? 1 : -1, g = put(f, new THREE.Group(), s * 0.075, 0, 0);
    put(g, cyl(0.036, 0.036, 0.002, nassMat, 14), 0, 0, -0.085).scale.z = 1.15; put(g, cyl(0.05, 0.05, 0.002, nassMat, 14), 0, 0, 0.055).scale.z = 1.2; put(g, rbox(0.045, 0.002, 0.12, nassMat, 0), s * 0.014, 0, -0.02);
    for (let k = 0; k < 5; k++) put(g, cyl(0.013 - k * 0.0015, 0.013 - k * 0.0015, 0.002, nassMat, 8), -s * (0.036 - k * 0.019), 0, 0.128 - k * k * 0.0035);
  });
  bake(spur); spur.visible = false;

  const von = new THREE.Vector3(0, 1.35, 3.2), welt = new THREE.Vector3(), wer = gastFuer('foto_gestalt_0');
  let e = b.p('leer', false) ? 1 : 0, leer = b.p('leer', false), sollLeer = leer, offen = true, weg = 0, schwall = 0;
  spur.visible = leer; u.uAbLeer.value = leer ? 1 : 0;
  blatt.onBeforeRender = (renderer) => {
    if (!offen) return;
    b.group.updateWorldMatrix(true, false); b.group.localToWorld(welt.set(0.03, 0, 0));
    const leute = [{ x: welt.x, y: b.group.position.y + y0 - 0.06, z: welt.z, rot: b.group.rotation.y, pose: 'schief', wer }];
    if (!riss.bereit(leute)) return;
    offen = false; riss.belichte(renderer, von, [], leute);
  };
  const cam = new THREE.Vector3(), dir = new THREE.Vector3();
  b.onUpdate((dt) => {
    b.ctx.camera.getWorldPosition(cam); b.group.worldToLocal(cam);
    const hier = Math.abs(cam.x) < 2.2 && cam.z > 0 && cam.z < 5, sicht = watched(b);
    if (hier && e < 1) {
      // Weißes Licht auf dem Papier treibt das Bild heraus
      b.ctx.camera.getWorldDirection(dir).transformDirection(b.group.matrixWorld.clone().invert());
      const t = dir.z < -0.05 ? (z0 - cam.z) / dir.z : -1, angestrahlt = t > 0 && Math.abs(cam.x + dir.x * t) < w / 2 + 0.2 && lampeAn(b);
      e = Math.min(1, e + (dt / ENTWICKLUNG) * (angestrahlt ? 3 : sicht ? 0.6 : 1.4));
    }
    u.uAbE.value = e;
    weg = sicht && !b.ctx.eyesClosed ? 0 : weg + dt;
    if (sollLeer !== leer && (weg > 0.3 || !hier)) { leer = sollLeer; spur.visible = leer; u.uAbLeer.value = leer ? 1 : 0; schwall = leer ? 1 : 0; }
    schwall = Math.max(0, schwall - dt / 9); nass.unruhe(Math.max(schwall, e > 0.55 && e < 1 ? 0.25 : 0.06));
  });
  b.api('fertig', (() => { e = Math.max(e, 0.8); }) as never);
  b.api('leer', ((an = true) => { sollLeer = an; if (an) e = 1; }) as never);
  b.api('stand', (() => e) as never);
  b.api('istLeer', (() => leer) as never);
  b.collide(bw, bd, 0.42, { cz: bd / 2 });
  b.collide(w, 0.1, H, { cz: z0 });
});

// ---------------------------------------------------------------- Abzüge unter der Decke

const FELDER = { x: 4, y: 3 };
registerProp('abzugdach', (b) => {
  /**
   * Leinen voller nasser Abzüge über den Köpfen. Unfixiertes Papier: Wo der Kegel der Taschenlampe hinkommt, wird es schwarz, und nur die Augen
   * bleiben weiß. Ursprung: Raumecke auf Bodenhöhe. params: leinen ([x0, x1, z, y, Anzahl][]). api: schwarz() wie viele schon belichtet sind
   */
  const leinen = b.p<[number, number, number, number, number][]>('leinen', []), rnd = rng(b.id), schnur = b.m({ color: 'cream', grime: 1 } as never), holz = b.m('wood'), W = 0.2, H = 0.26;
  const platz: THREE.Vector3[] = [], dreh: number[] = [];
  for (const [x0, x1, z, y, n] of leinen) {
    let vor: [number, number, number] | null = null;
    const tief = (t: number): number => y - 0.07 * 4 * t * (1 - t);
    for (let i = 0; i <= 8; i++) { const t = i / 8, p: [number, number, number] = [x0 + (x1 - x0) * t, tief(t), z]; if (vor) rod(b.group, vor, p, 0.003, schnur, 4); vor = p; }
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5 + (rnd() - 0.5) * 0.35) / n, p = new THREE.Vector3(x0 + (x1 - x0) * t, tief(t), z);
      platz.push(p); dreh.push((rnd() - 0.5) * 0.35); put(b.group, rbox(0.014, 0.055, 0.02, holz, 0), p.x, p.y - 0.005, z);
    }
  }
  const n = platz.length;
  const g = new THREE.PlaneGeometry(W, H, 1, 4), gp = g.attributes.position; g.translate(0, -H / 2 - 0.01, 0);
  for (let i = 0; i < gp.count; i++) { const v = -gp.getY(i) / H; gp.setZ(i, v * v * 0.035); } g.computeVertexNormals();
  const feld = new Float32Array(n * 2), dunkel = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  for (let i = 0; i < n; i++) { const k = Math.floor(rnd() * FELDER.x * FELDER.y); feld[i * 2] = k % FELDER.x; feld[i * 2 + 1] = Math.floor(k / FELDER.x); }
  g.setAttribute('aFeld', new THREE.InstancedBufferAttribute(feld, 2)); g.setAttribute('aSchwarz', dunkel);
  const muster = picture(1, 1, (c, PW, PH) => { const fw = PW / FELDER.x, fh = PH / FELDER.y; c.fillStyle = '#e9dcbc'; c.fillRect(0, 0, PW, PH); for (let i = 0; i < FELDER.x * FELDER.y; i++) bildnis(c, (i % FELDER.x) * fw + fw * 0.07, Math.floor(i / FELDER.x) * fh + fh * 0.06, fw * 0.86, fh * 0.88, 40 + i, 'heil'); }, 1024);
  const mat = muster.material as THREE.MeshStandardMaterial, vorher = mat.onBeforeCompile?.bind(mat), key = mat.customProgramCacheKey?.bind(mat); mat.side = THREE.DoubleSide;
  if (mat.isMeshStandardMaterial) {
    mat.onBeforeCompile = (s, r) => {
      vorher?.(s, r);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFeld; attribute float aSchwarz; varying float vSchwarz; varying vec2 vBlatt;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvSchwarz = aSchwarz; vBlatt = uv;\n#ifdef USE_MAP\nvMapUv = (vec2(aFeld.x, ${FELDER.y - 1}.0 - aFeld.y) + uv) / vec2(${FELDER.x}.0, ${FELDER.y}.0);\n#endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSchwarz; varying vec2 vBlatt;')
        .replace('#include <normal_fragment_maps>', `{ vec2 e = vec2(abs(vBlatt.x - 0.5) - 0.068, vBlatt.y - 0.585); float auge = 1.0 - smoothstep(0.7, 1.0, length(e / vec2(0.036, 0.017)));
          float kante = max(abs(vBlatt.x - 0.5) * 2.0, abs(vBlatt.y - 0.5) * 2.0), rein = smoothstep(0.0, 0.35, vSchwarz * 1.35 - kante * 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.55, mix(vec3(0.012), vec3(0.9), auge), rein); }\n#include <normal_fragment_maps>`);
    };
    mat.customProgramCacheKey = () => `${key?.() ?? ''}:abzugdach`;
  }
  const im = put(b.group, new THREE.InstancedMesh(g, mat, Math.max(1, n))); im.userData.ownGeometry = im.userData.keep = true; im.castShadow = true; im.frustumCulled = false; im.count = n;
  im.userData.dispose = () => { im.dispose(); muster.userData.dispose(); };
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), eins = new THREE.Vector3(1, 1, 1), auge = new THREE.Vector3(), dir = new THREE.Vector3(), hin = new THREE.Vector3();
  let takt = 0;
  b.onUpdate((dt, t) => {
    for (let i = 0; i < n; i++) { q.setFromEuler(eu.set(Math.sin(t * 0.8 + i * 1.7) * 0.05, dreh[i] + Math.sin(t * 0.37 + i * 2.3) * 0.09, 0)); im.setMatrixAt(i, mm.compose(platz[i], q, eins)); }
    im.instanceMatrix.needsUpdate = true;
    if ((takt += dt) < 0.1) return;
    const vergangen = takt; takt = 0;
    if (!lampeAn(b)) return;
    b.group.worldToLocal(b.ctx.camera.getWorldPosition(auge)); b.ctx.camera.getWorldDirection(dir).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -b.group.rotation.y);
    for (let i = 0; i < n; i++) {
      hin.copy(platz[i]).sub(auge); hin.y -= 0.13; const l = hin.length(), nah = (hin.dot(dir) / l - 0.955) / 0.045;
      if (nah > 0 && l < 5) dunkel.setX(i, Math.min(1, dunkel.getX(i) + vergangen * nah * 1.1));
    }
    dunkel.needsUpdate = true;
  });
  b.api('schwarz', (() => (dunkel.array as Float32Array).reduce((a, v) => a + (v > 0.7 ? 1 : 0), 0)) as never);
});

// ---------------------------------------------------------------- Negative

registerProp('filmtrockner', (b) => {
  /** Leuchtkasten mit Filmstreifen, die zum Trocknen davor hängen: lauter Negative. Ursprung am Boden an der Wand. params: w, h */
  const w = b.p('w', 1.4), h = b.p('h', 1.95), y0 = 0.5, lh = h - y0 - 0.1, st = stahl(b), blech = b.m({ color: 'petrol', roughness: 0.65, grime: 1.5 } as never), rnd = rng(b.id);
  put(b.group, rbox(w, h, 0.05, blech, 0), 0, h / 2, 0.025); for (const s of [-1, 1]) put(b.group, rbox(0.05, h, 0.3, blech, 0), s * (w / 2 - 0.025), h / 2, 0.15);
  put(b.group, rbox(w, 0.06, 0.3, blech, 0), 0, h - 0.03, 0.15); put(b.group, rbox(w, y0 - 0.06, 0.3, blech, 0), 0, (y0 - 0.06) / 2, 0.15);
  for (const x of [-0.32, 0.32]) { put(b.group, rbox(0.58, 0.3, 0.012, blech, 0), x, 0.24, 0.303); put(b.group, rbox(0.16, 0.014, 0.02, st, 0), x, 0.33, 0.315); }
  put(b.group, rbox(w - 0.1, 0.012, 0.24, st, 0), 0, y0 - 0.05, 0.16); band(b, b.group, tr('NEGATIVE 0400 BIS 0417'), 0.5, 0, h - 0.03, 0.302, '#d8cba4', '#1b1512', 11);
  put(b.group, skala(w - 0.12, lh, (g, W, H) => { const v = g.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.5, W * 0.62); v.addColorStop(0, '#ff6a2a'); v.addColorStop(0.55, '#c22a10'); v.addColorStop(1, '#3a0804'); g.fillStyle = v; g.fillRect(0, 0, W, H); }, 0.55, 128), 0, y0 + lh / 2, 0.054);
  // Streifen: je acht Bilder untereinander, umgekehrte Gesichter
  const n = 15, bilder = 7, sw = 0.062, sl = lh - 0.12, tex = picture(1, 1, (g, W, H) => {
    g.clearRect(0, 0, W, H); const spalten = 5, cw = W / spalten;
    for (let s = 0; s < spalten; s++) {
      g.fillStyle = '#4a1408'; g.fillRect(s * cw + 1, 0, cw - 2, H); g.fillStyle = '#ff7a3a';
      for (let i = 0; i < 48; i++) for (const q of [0.035, 0.875]) g.fillRect(s * cw + cw * q + 1, ((i + 0.3) * H) / 48, cw * 0.075, H / 105);
      for (let i = 0; i < bilder; i++) {
        const x = s * cw + cw * 0.15, y = (i * H) / bilder + 6, bw = cw * 0.7, bh = H / bilder - 12; g.fillStyle = '#d8501e'; g.fillRect(x, y, bw, bh);
        const cx = x + bw / 2, neig = Math.sin(s * 5 + i * 3) * bw * 0.05; g.fillStyle = '#2a0703'; g.beginPath(); g.ellipse(cx + neig, y + bh * 0.42, bw * 0.19, bh * 0.22, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(cx - bw * 0.42, y + bh); g.quadraticCurveTo(cx - bw * 0.3, y + bh * 0.68, cx, y + bh * 0.66); g.quadraticCurveTo(cx + bw * 0.3, y + bh * 0.68, cx + bw * 0.42, y + bh); g.fill();
        g.fillStyle = '#ffb27a'; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(cx + neig + q * bw * 0.075, y + bh * 0.39, bw * 0.038, bh * 0.028, 0, 0, 7); g.fill(); } g.beginPath(); g.ellipse(cx + neig, y + bh * 0.52, bw * 0.08, bh * (0.012 + 0.03 * ((s + i) % 3)), 0, 0, 7); g.fill();
      }
    }
  }, 1024), alt = tex.material as THREE.MeshStandardMaterial, mat = new THREE.MeshBasicMaterial({ map: alt.map ?? null, color: new THREE.Color(0.55, 0.55, 0.55), side: THREE.DoubleSide }); alt.dispose();
  const halter = put(b.group, part('streifen')); halter.userData.dispose = () => { mat.map?.dispose(); mat.dispose(); };
  rod(b.group, [-w / 2 + 0.05, h - 0.1, 0.19], [w / 2 - 0.05, h - 0.1, 0.19], 0.006, st, 6);
  const streifen = Array.from({ length: n }, (_, i) => {
    const l = sl * (0.62 + rnd() * 0.36), geo = new THREE.PlaneGeometry(sw, l, 1, 8), p = geo.attributes.position, uvs = geo.attributes.uv, s = Math.floor(rnd() * 5);
    for (let k = 0; k < p.count; k++) { const v = 0.5 - p.getY(k) / l; p.setZ(k, Math.sin(v * 5 + i) * 0.012 * v); uvs.setXY(k, (s + uvs.getX(k)) / 5, 1 - v * (l / sl)); }
    geo.translate(0, -l / 2, 0);
    const g = put(halter, new THREE.Group(), -w / 2 + 0.12 + (i * (w - 0.24)) / (n - 1), h - 0.11, 0.17 + (i % 3) * 0.02), m = put(g, new THREE.Mesh(geo, mat)); m.userData.ownGeometry = true;
    put(g, rbox(sw * 0.8, 0.025, 0.012, st, 0), 0, -0.004, 0); put(g, rbox(sw * 0.8, 0.03, 0.016, st, 0), 0, -l, 0);
    return g;
  });
  b.onUpdate((_, t) => { streifen.forEach((g, i) => { g.rotation.z = Math.sin(t * 0.9 + i * 0.7) * 0.012; g.rotation.y = Math.sin(t * 0.5 + i * 1.9) * 0.25; }); });
  b.collide(w, 0.32, h, { cz: 0.16 });
});

registerProp('fotoleine', (b) => {
  const w = b.p('w', 2.4);
  rod(b.group, [-w / 2, 0, 0], [w / 2, 0, 0], 0.004, b.m({ color: 'cream' }), 5);
  for (const s of [-1, 1]) rod(b.group, [(s * w) / 2, 0, 0], [(s * w) / 2, 0.03, -0.42], 0.004, b.m({ color: 'cream' }), 5);
});

registerProp('haengefoto', (b) => {
  /** Nasser Abzug an einer Klammer. params: art ('juna' | 'margit' | 'du'), nr. api.blacken(): das Bild wird schwarz. api.setPicture(canvas) */
  const w = 0.24, h = 0.3, art = b.p<string>('art', 'du'), nr = b.p('nr', 7), hang = put(b.group, part('blatt'), 0, 0.29, 0);
  put(hang, rbox(w, h, 0.002, b.m({ color: 'paper' }), 0), 0, -h / 2, 0);
  put(hang, rbox(0.018, 0.05, 0.02, b.m('wood'), 0), 0, 0.005, 0);
  const image = picture(w - 0.03, h - 0.05, (g, W, H) => bildnis(g, 0, 0, W, H, nr, art === 'du' ? 'leer' : 'heil'));
  put(hang, image, 0, -h / 2 + 0.008, 0.002);
  const dark = put(hang, part('schwarz'), 0, -h / 2 + 0.008, 0.0035);
  put(dark, rbox(w - 0.03, h - 0.05, 0.001, b.m({ color: 'black', grime: 0 }), 0));
  dark.visible = false;
  let k = 0, going = false;
  b.onUpdate((dt, t) => {
    hang.rotation.x = Math.sin(t * 0.7 + nr) * 0.03;
    if (going && k < 1) { k = Math.min(1, k + dt / 2.5); dark.scale.set(1, Math.max(0.01, k), 1); dark.position.y = -h / 2 + 0.008 + ((1 - k) * (h - 0.05)) / 2; }
  });
  b.api('blacken', (() => { going = true; dark.visible = true; dark.scale.y = 0.01; }) as never);
  b.api('setPicture', ((c: HTMLCanvasElement) => {
    const m = image.material as THREE.MeshStandardMaterial | undefined;
    const g = (m?.map?.image as HTMLCanvasElement | undefined)?.getContext?.('2d');
    if (!g || !m?.map) return;
    const W = g.canvas.width, H = g.canvas.height, s = Math.max(W / c.width, H / c.height);
    g.drawImage(c, (W - c.width * s) / 2, (H - c.height * s) / 2, c.width * s, c.height * s);
    m.map.needsUpdate = true;
  }) as never);
});

registerProp('rotlicht', (b) => {
  /** Dunkelkammerlampe am Pendel über der Bank: Emailleschirm, rotes Glas im Drahtkorb. Ursprung an der Decke. params: len */
  const len = b.p('len', 0.45), blech = b.m({ color: 'black', roughness: 0.5, grime: 1.2, doubleSided: true } as never), st = stahl(b), g = b.group;
  rod(g, [0, 0, 0], [0, -len + 0.1, 0], 0.007, blech, 6); put(g, cyl(0.05, 0.05, 0.03, blech, 16), 0, -0.015, 0);
  const schirm = put(g, new THREE.Mesh(new THREE.LatheGeometry([[0.035, 0.1], [0.05, 0.08], [0.06, 0.04], [0.13, 0.0], [0.24, -0.05], [0.245, -0.07]].map(([r, y]) => new THREE.Vector2(r, y)), 28), blech), 0, -len, 0); schirm.castShadow = false; schirm.userData.keep = schirm.userData.ownGeometry = true;
  put(g, ball(0.062, b.glow('coral', 2.4), 16), 0, -len - 0.06, 0).scale.y = 1.35;
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; put(g, torus(0.082, 0.003, st), 0, -len - 0.065, 0, 0, a).scale.y = 1.3; } put(g, torus(0.082, 0.003, st), 0, -len - 0.065, 0, Math.PI / 2);
});

registerProp('vergroesserer', (b) => {
  /** Vergrößerer, größer als ein Mensch: Schräger Balken aus der Wand, Lampenhaus mit Balgen. Er wirft ein Negativ auf das Grundbrett. */
  const holz = b.m('wood'), st = stahl(b), dunkel = blende(b), blau = lack(b, 'petrol'), gold = messing(b), g = b.group;
  put(g, rbox(0.86, 0.7, 0.58, holz, 0.01), 0, 0.37, 0); put(g, rbox(0.92, 0.04, 0.66, holz, 0), 0, 0.74, 0.02);
  for (const x of [-0.21, 0.21]) for (let i = 0; i < 3; i++) { put(g, rbox(0.4, 0.2, 0.014, holz, 0), x, 0.15 + i * 0.215, 0.292); put(g, rbox(0.1, 0.012, 0.018, gold, 0), x, 0.19 + i * 0.215, 0.304); }
  // Doppelsäule, schräg nach vorn
  for (const s of [-1, 1]) rod(g, [s * 0.09, 0.76, -0.24], [s * 0.09, 2.3, 0.02], 0.02, st, 10);
  for (const [y, z] of [[1.0, -0.2], [2.28, 0.016]] as const) put(g, rbox(0.28, 0.06, 0.08, dunkel, 0), 0, y, z);
  put(g, rbox(0.3, 0.12, 0.16, blau, 0.01), 0, 1.72, -0.03); rod(g, [0.15, 1.72, -0.03], [0.24, 1.72, -0.03], 0.012, st, 8); put(g, cyl(0.055, 0.055, 0.025, dunkel, 18), 0.25, 1.72, -0.03, 0, 0, Math.PI / 2);
  put(g, rbox(0.1, 0.07, 0.24, blau, 0), 0, 1.72, 0.12);
  // Lampenhaus wie ein gesenkter Kopf
  const kopf = put(g, new THREE.Group(), 0, 1.72, 0.2), haus = (p: [number, number][], m: THREE.Material): void => { put(kopf, new THREE.Mesh(new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 28), m)); };
  haus([[0.17, 0], [0.175, 0.02], [0.17, 0.2], [0.14, 0.32], [0.08, 0.38], [0.075, 0.44], [0.1, 0.45], [0.1, 0.47], [0, 0.48]], blau);
  for (let i = 0; i < 3; i++) put(kopf, torus(0.165 - i * 0.012, 0.006, st), 0, 0.22 + i * 0.045, 0, Math.PI / 2);
  put(kopf, rbox(0.4, 0.022, 0.32, dunkel, 0), 0, -0.012, 0); put(kopf, rbox(0.12, 0.014, 0.1, gold, 0), 0.22, -0.012, 0);
  const balg: THREE.Vector2[] = []; for (let i = 0; i <= 12; i++) balg.push(new THREE.Vector2((0.15 - i * 0.0065) * (i % 2 ? 0.86 : 1), -0.27 + (12 - i) * 0.0205)); const bg = new THREE.LatheGeometry(balg.reverse(), 4, Math.PI / 4).toNonIndexed(); bg.computeVertexNormals();
  put(kopf, new THREE.Mesh(bg, b.m({ color: 'coral', pattern: 'leder', patternInObjectSpace: true, roughness: 0.6, grime: 1.6, doubleSided: true } as never)));
  put(kopf, cyl(0.055, 0.05, 0.06, gold, 20), 0, -0.3, 0); put(kopf, cyl(0.036, 0.036, 0.004, b.glow('coral', 1.8), 16), 0, -0.332, 0);
  // Grundbrett mit Kassette, darauf das umgekehrte Gesicht
  put(g, rbox(0.56, 0.03, 0.46, b.m({ color: 'white', grime: 1.2 } as never), 0), 0, 0.775, 0.1); for (const s of [-1, 1]) put(g, rbox(0.56, 0.012, 0.014, st, 0), 0, 0.796, 0.1 + s * 0.2);
  const neg = put(g, skala(0.4, 0.34, (c, W, H) => {
    c.fillStyle = '#c42a12'; c.fillRect(0, 0, W, H); bildnis(c, 0, 0, W, H, 417, 'heil');
    const d = c.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4) { const l = 255 - (d.data[i] * 0.35 + d.data[i + 1] * 0.5 + d.data[i + 2] * 0.15); const k = Math.pow(l / 255, 1.4); d.data[i] = 255 * k; d.data[i + 1] = 46 * k; d.data[i + 2] = 20 * k; } c.putImageData(d, 0, 0);
  }, 0.75, 256), 0, 0.7925, 0.1, -Math.PI / 2); neg.renderOrder = 1;
  // Lichtkegel in der feuchten Luft
  const u = { uTime: { value: 0 } }, strahl = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime; varying vec3 vP; void main() { float t = clamp(-vP.y / 0.59, 0.0, 1.0); float s = 0.7 + 0.3 * sin(vP.x * 60.0 + vP.y * 22.0 - uTime * 0.6) * sin(vP.z * 50.0 - vP.y * 9.0 + uTime * 0.4); gl_FragColor = vec4(vec3(1.0, 0.12, 0.05) * s * mix(0.2, 0.0, t), 1.0); }' });
  const kegel = put(g, part('kegel'), 0, 1.385, 0.2), kg = new THREE.CylinderGeometry(0.036, 0.25, 0.59, 4, 1, true, Math.PI / 4); kg.translate(0, -0.295, 0); const km = put(kegel, new THREE.Mesh(kg, strahl)); km.userData.ownGeometry = true; km.renderOrder = 4; km.userData.dispose = () => strahl.dispose(); kegel.rotation.x = 0.1;
  b.onUpdate((_, t) => { u.uTime.value = t % 1000; });
  put(g, b.sign(tr('NICHT\nEINSCHALTEN'), { width: 0.16, aspect: 1.8 }), 0.32, 0.765, 0.3, deg(-80));
  b.collide(0.92, 0.62, 1.2);
});
