/**
 * Der Nachhall im Hallraum (Story act4.echo): kein Gast mehr, sondern was von allen übrig ist. Ein Stamm aus Tonband, in dem Gesichter und
 * Hände stecken. Wird es laut, geht ein Mund nach dem anderen auf, jeder etwas später als der vorige, wie ein Echo.
 */
import * as THREE from 'three';
import { put } from '../build/shapes';
import { Streifen } from '../build/streifen';
import { AUGE_AB, figurForm, figurMaterial, GELENKE, GESICHTER, MIENEN, type Gelenk, type FigurName } from '../style/figur';
import { registerProp } from './registry';

const zu = (x: number, ziel: number, tempo: number, dt: number): number => x + (ziel - x) * (1 - Math.exp(-dt * tempo));

/** Ein Stück aus dem Netz einer Figur: alles, was an diesen Gelenken hängt, Ursprung im ersten Gelenk. */
const stuecke = new Map<string, THREE.BufferGeometry>();
function stueck(name: FigurName, gelenke: readonly Gelenk[]): THREE.BufferGeometry | null {
  const key = `${name}:${gelenke[0]}`, da = stuecke.get(key);
  if (da) return da;
  const form = figurForm(name);
  if (!form) return null;
  const g = form.nah, si = g.getAttribute('skinIndex'), kopf = gelenke[0] === 'head', ix = g.getIndex()!, an = new Set([...gelenke.map((x) => GELENKE.indexOf(x)), ...(gelenke[0] === 'head' ? [AUGE_AB, AUGE_AB + 1] : [])]), neu = new Map<number, number>(), idx: number[] = [];
  // Ohne Haare: Die Gesichter drücken sich blank aus dem Band
  const haut = new Set<number>();
  for (const [teil, [von, n]] of Object.entries(form.kopf.parts)) if (/^(kopf|glatt|rachen|auge|helper)/.test(teil)) for (let i = 0; i < n; i++) haut.add(von + i);
  for (let i = 0; i < ix.count; i += 3) {
    const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    if (kopf && !haut.has(t[0])) continue;
    if (t.every((k) => an.has(si.getX(k)))) for (const k of t) { let n = neu.get(k); if (n === undefined) neu.set(k, (n = neu.size)); idx.push(n); }
  }
  const alt = [...neu.keys()], j = form.kopf.joints[GELENKE.indexOf(gelenke[0])], out = new THREE.BufferGeometry();
  const nimm = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, ab = [0, 0, 0]): THREE.BufferAttribute => {
    const n = a.itemSize, f = new Float32Array(alt.length * n);
    alt.forEach((k, i) => { for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(k, c) - (ab[c] ?? 0); });
    return new THREE.BufferAttribute(f, n);
  };
  out.setAttribute('position', nimm(g.getAttribute('position'), j)); out.setAttribute('normal', nimm(g.getAttribute('normal'))); out.setAttribute('uv', nimm(g.getAttribute('uv')));
  out.setIndex(idx);
  if (kopf) { out.morphTargetsRelative = true; out.morphAttributes.position = g.morphAttributes.position!.map((m) => nimm(m)); }
  out.computeBoundingSphere();
  stuecke.set(key, out);
  return out;
}

/** Wer steckt wo: Höhe, Richtung (Grad, 0 vorn), Neigung vor und zur Seite (Grad), Größe. */
const KOEPFE: [FigurName, number, number, number, number, number][] = [
  ['lauscher', 2.2, 0, 16, 7, 1.5], ['herr_leer', 1.9, -40, 6, -26, 1.28], ['lauscher', 1.86, 42, 10, 24, 1.26], ['herr_leer', 1.62, -8, -4, -14, 1.42], ['lauscher', 1.38, 48, 0, 66, 1.2],
  ['lauscher', 1.32, -44, 4, -78, 1.24], ['herr_leer', 1.18, 6, -8, 176, 1.36], ['herr_leer', 0.82, -30, -18, 22, 1.22], ['lauscher', 0.72, 34, -26, -18, 1.16], ['herr_leer', 1.8, 125, 6, 18, 1.2], ['lauscher', 1.4, -132, 4, -20, 1.2],
];
const HAENDE: [FigurName, 'L' | 'R', number, number, number, number][] = [
  ['herr_leer', 'L', 1.5, -78, 74, 0.2], ['dame_leer', 'R', 1.44, 80, 66, -0.4], ['herr_leer', 'R', 0.98, 22, 82, 0.9], ['dame_leer', 'L', 0.9, -38, 58, -1.1], ['lauscher', 'R', 1.98, -58, 112, 0.5], ['lauscher', 'L', 1.96, 62, 128, 2.6],
];
const deg = THREE.MathUtils.degToRad;
/** Halbmesser des Stamms in Höhe y. */
const dick = (y: number): number => 0.19 + 0.05 * Math.sin(y * 4.1) + 0.24 * Math.exp(-y * 2.6) + 0.035 * Math.sin(y * 9 + 1) + 0.05 * Math.exp(-(((y - 1.65) / 0.4) ** 2)) - 0.16 * THREE.MathUtils.smoothstep(y, 2.1, 2.42);

registerProp('nachhall', (b) => {
  /** api: rufe(stärke 0 bis 1): die Münder gehen nacheinander auf und wieder zu. params: solid. */
  const leib = b.group.add(new THREE.Group()).children.at(-1) as THREE.Group;
  leib.userData.keep = true;
  let s = 91;
  const rnd = (a = 0, c = 1): number => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (c - a); };
  const dunkel = new Streifen(), hell = new Streifen();
  const P = (a: number, y: number, r: number): THREE.Vector3 => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r * 0.92);
  // Wicklungen, kreuz und quer, dazu lange Bänder, die auf dem Boden auslaufen
  for (let i = 0; i < 150; i++) {
    const y = 0.05 + 2.2 * (i / 150), steig = rnd(-0.32, 0.32), a0 = rnd(0, 7), um = rnd(4, 9), ab = rnd(0.004, 0.03), pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 14; k++) { const a = a0 + (um * k) / 14, h = THREE.MathUtils.clamp(y + steig * Math.sin(a * 0.9), 0.02, 2.24); pts.push(P(a, h, dick(h) + ab)); }
    (rnd() < 0.35 ? hell : dunkel).band(new THREE.CatmullRomCurve3(pts), 46, rnd(0.012, 0.022), Math.PI / 2 + rnd(-0.35, 0.35), rnd(-0.4, 0.4));
  }
  for (let i = 0; i < 46; i++) {
    const a = rnd(0, 7), y = rnd(0.3, 1.9), weit = rnd(0.35, 0.85), pts = [P(a, y, dick(y)), P(a + 0.1, y * 0.5, dick(y * 0.5) + rnd(0.03, 0.1)), P(a + 0.2, 0.06, dick(0) + 0.05)];
    for (let k = 1; k <= 4; k++) pts.push(P(a + 0.2 + rnd(-0.12, 0.12) * k, rnd(0.006, 0.03), dick(0) + (weit * k) / 4));
    (rnd() < 0.4 ? hell : dunkel).band(new THREE.CatmullRomCurve3(pts), 50, 0.01, rnd(0, 3), rnd(-7, 7));
  }
  const kern = new THREE.LatheGeometry(Array.from({ length: 26 }, (_, i) => new THREE.Vector2(i === 25 ? 0 : dick((i / 25) * 2.26) - 0.012, (i / 25) * 2.26)), 22);
  kern.scale(1, 1, 0.92);
  put(leib, new THREE.Mesh(kern, b.m({ color: 'black', grime: 0.2 })));
  for (const [st, color] of [[dunkel, 'black'], [hell, 'brown']] as const) { const m = put(leib, st.netz(b.m({ color, roughness: 0.22, metalness: 0.3, grime: 0.5, doubleSided: true } as never))); m.castShadow = true; }

  const mats = b.ctx.style.materials as never;
  const koepfe = KOEPFE.map(([name, y, a, nick, roll, k], i) => {
    const g = put(leib, new THREE.Group(), 0, y, 0, 0, deg(a), 0), kopf = put(g, new THREE.Group(), 0, 0, dick(y) * 0.92 + 0.03);
    kopf.scale.setScalar(k);
    return { g, kopf, name, nick: deg(nick), roll: deg(roll), mund: 0, wach: 0, p: i * 1.7, mesh: null as THREE.Mesh | null };
  });
  const haende = HAENDE.map(([name, seite, y, a, heb, dreh], i) => {
    const g = put(leib, new THREE.Group(), 0, y, 0, 0, deg(a), 0), arm = put(g, new THREE.Group(), 0, 0, dick(y) * 0.55);
    arm.rotation.set(-deg(heb), 0, dreh, 'XZY');
    return { arm, name, seite, heb: deg(heb), p: i * 2.3, mesh: null as THREE.Mesh | null };
  });
  const anbauen = (): void => {
    for (const k of koepfe) if (!k.mesh) {
      const geo = stueck(k.name, ['head', 'neck']);
      if (!geo) continue;
      k.mesh = put(k.kopf, new THREE.Mesh(geo, figurMaterial(mats, k.name, '', 1.9)), 0, -0.07, 0); k.mesh.castShadow = true;
      k.mesh.userData.ownGeometry = false; k.mesh.morphTargetInfluences = MIENEN.map(() => 0);
    }
    for (const h of haende) if (!h.mesh) {
      const geo = stueck(h.name, [`elbow${h.seite}`, `hand${h.seite}`, `finger${h.seite}`, `tip${h.seite}`]);
      if (geo) { h.mesh = put(h.arm, new THREE.Mesh(geo, figurMaterial(mats, h.name, '', 1.9))); h.mesh.castShadow = true; }
    }
  };

  let ruf = 99, kraft = 0;
  /** Pegel der Stimme, die gerade aus ihm spricht. Die Gesichter sprechen sie nacheinander mit, wie ein Echo. */
  const stimme = new Float32Array(90);
  let kopfzeit = 0, spricht = 0;
  const ort = new THREE.Vector3(), alt = new THREE.Vector3(NaN), rest = new THREE.Vector3(), cam = new THREE.Vector3(), q = new THREE.Quaternion();
  b.onUpdate((dt, time) => {
    if (!b.group.visible) { alt.x = NaN; return; }
    anbauen();
    // Es geht nicht, es gleitet: Der Stamm kommt dem Ort nach, die Bänder schleifen
    b.group.getWorldPosition(ort); b.group.getWorldQuaternion(q).invert();
    if (Number.isFinite(alt.x) && ort.distanceTo(alt) < 3.4) rest.add(cam.copy(alt).sub(ort)); else if (Number.isFinite(alt.x)) rest.set(0, 0, 0);
    alt.copy(ort); rest.multiplyScalar(Math.exp(-dt * 3.2));
    leib.position.copy(rest).applyQuaternion(q);
    const fahrt = Math.min(1, rest.length());
    leib.rotation.set(0.03 * Math.sin(time * 0.6) + 0.12 * fahrt, 0.05 * Math.sin(time * 0.37), 0.035 * Math.sin(time * 0.47 + 1));
    b.ctx.camera.getWorldPosition(cam);
    const nah = THREE.MathUtils.clamp((3.4 - cam.distanceTo(ort)) / 2, 0, 1);
    ruf += dt;
    // Ringspeicher mit 60 Werten je Sekunde
    for (kopfzeit += dt * 60; kopfzeit >= 1; kopfzeit--) { stimme.copyWithin(1, 0); stimme[0] = spricht; }
    spricht *= Math.exp(-dt * 12);
    koepfe.forEach((k, i) => {
      const t = ruf - i * 0.13, laut = t > 0 && t < 2.4 ? kraft * Math.min(1, t / 0.09) * (1 - THREE.MathUtils.smoothstep(t, 1.1, 2.4)) : 0;
      // Nie ganz still: Lippen, die lautlos nachsprechen
      const murmeln = Math.max(0, Math.sin(time * 7.3 + k.p) * Math.sin(time * 2.1 + k.p * 2)) * 0.14;
      const wort = stimme[Math.min(89, i * 7)] * 0.55;
      k.mund = zu(k.mund, Math.max(laut, wort, nah * 0.8 * (0.8 + 0.2 * Math.sin(time * 3 + k.p)), murmeln), 18, dt); k.wach = zu(k.wach, laut > 0.1 || wort > 0.15 || nah > 0.2 ? 1 : 0, laut > 0.1 ? 16 : wort > 0.15 ? 4 : 0.8, dt);
      const m = k.mesh?.morphTargetInfluences;
      if (m) { m[GESICHTER.indexOf('zu')] = 1 - k.wach; m[GESICHTER.indexOf('offen')] = k.wach * 0.7; m[GESICHTER.indexOf('schrei')] = k.mund; }
      k.kopf.rotation.set(k.nick - 0.22 * k.mund + 0.07 * Math.sin(time * 0.8 + k.p), 0.1 * Math.sin(time * 0.5 + k.p * 3) + (k.wach > 0.5 ? 0.025 * Math.sin(time * 33 + k.p) : 0), k.roll + 0.06 * Math.sin(time * 0.6 + k.p));
    });
    for (const h of haende) h.arm.rotation.x = -h.heb - 0.14 * Math.sin(time * 0.7 + h.p) - 0.22 * nah;
  });
  b.anchor('head', koepfe[0].kopf); b.anchor('face', koepfe[0].kopf); b.anchor('body', leib);
  b.api('rufe', ((staerke = 1) => { ruf = 0; kraft = staerke; }) as never);
  b.api('lippen', ((_text: string, _u: number, pegel: number) => { spricht = Math.max(spricht, pegel); }) as never);
  if (b.p('solid', true)) b.collide(0.6, 0.6, 2.4);
});
