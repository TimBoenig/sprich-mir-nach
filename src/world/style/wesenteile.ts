/**
 * Was die fünf Erscheinungen im Haus unverwechselbar macht (docs/figuren.md, „Die Erscheinungen“). Die Körper kommen aus `tools/figur/`, hier entsteht der Rest:
 * Mütze, Auge und Schlüssel des Pförtners, Kamera und Stativbeine des Kameramanns, lose Bahnen des Tapetenmanns, die fremden Hände der Blinden Kuh, das Haar der Kauernden.
 * Alles hört auf die Gesichtsformen des Körpers: `offen` und `schrei` öffnen Tür, Blende und Hände, ohne dass die Regie davon wissen muss.
 */
import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, Float32BufferAttribute, Group, LatheGeometry, MathUtils, Matrix4, Mesh, MeshBasicMaterial, Path, Quaternion, Shape, ExtrudeGeometry, SphereGeometry, SRGBColorSpace,
  TorusGeometry, TubeGeometry, Vector2, Vector3, type Material, type Object3D,
} from 'three';
import { ball, capsule, cyl, put, rbox, torus } from '../build/shapes';
import { Streifen } from '../build/streifen';
import { figurForm, figurMaterial, GELENKE, GESICHTER, type Figur, type FigurForm, type FigurName } from './figur';
import type { GestaltMaterials, GestaltRig, Wer } from './gestalten';
import type { Zubehoer } from './zubehoer';

type Mat = (spec: Record<string, unknown>) => Material;
const zu = (x: number, ziel: number, tempo: number, dt: number): number => x + (ziel - x) * (1 - Math.exp(-dt * tempo));
/** Wie weit eine Gesichtsform gerade ausgespielt ist. */
const form = (figur: Figur, name: (typeof GESICHTER)[number]): number => figur.mesh.morphTargetInfluences?.[GESICHTER.indexOf(name)] ?? 0;
const zufall = (s: number) => (a: number, b: number): number => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); };
const schatten = <T extends Object3D>(o: T): T => { o.traverse((m) => { if ((m as Mesh).isMesh) m.castShadow = true; }); return o; };

export function wesenteile(wer: Wer, rig: GestaltRig, figur: Figur, materials: GestaltMaterials): Zubehoer | undefined {
  const mat: Mat = (spec) => materials.make(spec as never);
  if (wer === 'pfoertner') return pfoertner(rig, figur, mat);
  if (wer === 'kameramann') return kameramann(rig, figur, mat);
  if (wer === 'tapetenmann') return tapetenmann(rig, mat);
  if (wer === 'blindekuh') return blindekuh(rig, figur, materials);
  if (wer === 'kauernde') return kauernde(rig, figur, mat);
  return undefined;
}

// ---------------------------------------------------------------- Der Pförtner

let augenbild: CanvasTexture | null = null;
/** Ein nasses Auge, die Iris liegt in der Bildmitte (bei der Kugel vorn, nach -X in Three.js gedreht). */
function auge(): CanvasTexture | null {
  if (augenbild || typeof document === 'undefined') return augenbild;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), rnd = zufall(41);
  if (!g) return new CanvasTexture(c);
  g.fillStyle = '#b9ab92'; g.fillRect(0, 0, 512, 256);
  g.translate(256, 128);
  g.lineWidth = 1.6;
  for (let i = 0; i < 70; i++) {
    const a = rnd(0, 6.28); let r = 100, w = a;
    g.strokeStyle = `rgba(128,26,20,${rnd(0.25, 0.8)})`; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    while (r > rnd(44, 66)) { r -= 7; w += rnd(-0.09, 0.09); g.lineTo(Math.cos(w) * r, Math.sin(w) * r); }
    g.stroke();
  }
  const iris = g.createRadialGradient(0, 0, 10, 0, 0, 42);
  iris.addColorStop(0, '#d8a53c'); iris.addColorStop(0.55, '#8a5a1c'); iris.addColorStop(1, '#22120a');
  g.fillStyle = iris; g.beginPath(); g.arc(0, 0, 42, 0, 7); g.fill();
  g.strokeStyle = 'rgba(30,14,4,0.5)';
  for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); g.lineTo(Math.cos(a + 0.05) * 39, Math.sin(a + 0.05) * 39); g.stroke(); }
  g.fillStyle = '#050302'; g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fill();
  g.fillStyle = '#fff6df'; g.beginPath(); g.arc(-13, -13, 6, 0, 7); g.fill();
  augenbild = new CanvasTexture(c); augenbild.colorSpace = SRGBColorSpace;
  return augenbild;
}

function pfoertner(rig: GestaltRig, figur: Figur, mat: Mat): Zubehoer {
  const tuch = mat({ color: 'coral', roughness: 0.95, grime: 1.6 }), messing = mat({ color: 'sun', roughness: 0.32, metalness: 0.7, grime: 0.8 }), schwarz = mat({ color: 'black', roughness: 0.5, grime: 0.4 });
  // Pagenmütze, etwas zu klein, mit Litze und Kinnriemen
  const muetze = put(rig.head, new Group());
  const p = [[0, 0.066], [0.066, 0.064], [0.074, 0.058], [0.071, 0.004], [0.073, 0]].map(([r, y]) => new Vector2(r, y)).reverse();
  put(muetze, new Mesh(new LatheGeometry(p, 28), tuch));
  for (const y of [0.007, 0.058]) { const t = put(muetze, new Mesh(new TorusGeometry(0.0735, 0.0032, 6, 32), messing), 0, y, 0, Math.PI / 2); t.scale.z = 1.4; }
  put(muetze, ball(0.0085, messing, 10), 0, 0.069, 0);
  // Schloss, Klinke und Auge folgen dem Türblatt
  const blatt = put(rig.head, new Group()), s = new Shape();
  s.absellipse(0, 0, 0.0165, 0.029, 0, Math.PI * 2);
  const loch = new Path(); loch.moveTo(-0.0032, 0.004); loch.absarc(0, 0.010, 0.0068, -Math.PI * 0.35 - Math.PI * 0.3, -Math.PI * 0.35, true); loch.lineTo(0.0064, -0.018); loch.lineTo(-0.0064, -0.018); loch.closePath();
  s.holes.push(loch);
  put(blatt, new Mesh(new ExtrudeGeometry(s, { depth: 0.0022, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1, curveSegments: 14 }), messing));
  for (const y of [-0.0245, 0.0245]) put(blatt, ball(0.0024, schwarz, 6), 0, y, 0.003);
  const knauf = put(rig.head, new Group());
  put(knauf, cyl(0.0035, 0.0045, 0.016, messing, 8), 0, 0, 0.008, Math.PI / 2); put(knauf, ball(0.0095, messing, 12), 0, 0, 0.019);
  const karte = auge(), kugel = put(rig.head, new Group());
  const weiss = karte ? new MeshBasicMaterial({ map: karte, color: 0x9a8f80 }) : schwarz;
  put(kugel, new Mesh(new SphereGeometry(0.031, 24, 18), weiss), 0, 0, 0, 0, -Math.PI / 2, 0);
  // Schlüsselbund am Gürtel, jeder Schlüssel ein Zimmer
  const bund = put(rig.pelvis, new Group(), 0.165, 0.03, 0.045), schluessel: Group[] = [];
  put(bund, torus(0.032, 0.0024, messing), 0, -0.03, 0, 0, Math.PI / 2, 0);
  for (let i = 0; i < 7; i++) {
    const k = put(bund, new Group(), 0, -0.055, 0, (i - 3) * 0.24, 0, 0); schluessel.push(k);
    put(k, torus(0.010, 0.0024, i % 3 ? messing : schwarz), 0, -0.010, 0, 0, Math.PI / 2, 0); put(k, cyl(0.0024, 0.0024, 0.055 + (i % 3) * 0.012, i % 3 ? messing : schwarz, 6), 0, -0.048, 0); put(k, rbox(0.003, 0.012, 0.014, i % 3 ? messing : schwarz, 0.001), 0, -0.070, 0.007);
  }
  schatten(muetze); schatten(bund);
  interface Tuer { angel: number[]; loch: number[]; weit: number[]; auge: number[] }
  let sitzt: FigurForm | undefined, t: Tuer | undefined, schwung = 0, gierAlt = 0;
  const nk = new Vector3(), v = new Vector3(), l = new Vector3(), a = new Vector3(), aus = new Vector3();
  /** Ein Punkt auf dem Blatt, so wie ihn die Gesichtsformen verschieben. Rückgabe: Drehung des Blatts. */
  const mitTuer = (o: Object3D, x: number, y: number, z: number): void => {
    const dx = x - a.x, dz = z - a.z; let px = x, pz = z, q = 0;
    GESICHTER.forEach((g, i) => { const w = t!.weit[i], k = form(figur, g); if (!w || !k) return; const c = Math.cos(w), sn = Math.sin(w); px += k * (dx * c - dz * sn - dx); pz += k * (dx * sn + dz * c - dz); q += k * w; });
    o.position.set(px, y, pz).sub(nk); o.rotation.y = -q;
  };
  return {
    update(dt, time, _leer, cam) {
      const f = figur.form;
      if (f && f !== sitzt) {
        sitzt = f; t = (f.kopf as unknown as { tuer?: Tuer }).tuer;
        nk.fromArray(f.kopf.joints[3]);
        muetze.position.set(0.010, f.kopf.top - nk.y - 0.026, -0.004); muetze.rotation.set(-0.06, 0, -0.16);
        if (t) { l.fromArray(t.loch); a.fromArray(t.angel); aus.fromArray(t.auge); }
      }
      if (!t) return;
      mitTuer(blatt, l.x, l.y, l.z); mitTuer(knauf, 0.040, l.y - 0.002, l.z - 0.012);
      // Das Auge kommt nach vorn, sobald aufgeht, und lässt den Spieler nicht los
      const weit = Math.min(1, form(figur, 'schrei') + 0.35 * form(figur, 'offen') + 0.15 * form(figur, 'laecheln'));
      kugel.position.copy(aus).sub(nk); kugel.position.z += 0.030 * weit;
      kugel.scale.setScalar(1 + 0.28 * weit);
      if (cam) { rig.head.updateWorldMatrix(true, false); rig.head.worldToLocal(v.copy(cam)).sub(kugel.position); kugel.rotation.set(MathUtils.clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.6, 0.6) + 0.02 * Math.sin(time * 23), MathUtils.clamp(Math.atan2(v.x, v.z), -0.9, 0.9) + 0.02 * Math.sin(time * 17 + 1), 0, 'YXZ'); }
      const gier = rig.hipR.quaternion.x; schwung = zu(schwung, (gier - gierAlt) * 9, 7, dt); gierAlt = gier;
      schluessel.forEach((k, i) => { k.rotation.x = (i - 3) * 0.24 + schwung * (0.7 + 0.1 * i) + 0.02 * Math.sin(time * 1.3 + i); });
    },
  };
}

// ---------------------------------------------------------------- Der Kameramann

const OBEN = new Vector3(0, 1, 0);
function kameramann(rig: GestaltRig, figur: Figur, mat: Mat): Zubehoer {
  const lack = mat({ color: 'mint', roughness: 0.55, grime: 1.7 }), dunkel = mat({ color: 'black', roughness: 0.45, grime: 0.5 }), chrom = mat({ color: 'white', roughness: 0.3, metalness: 0.75, grime: 1 }), holz = mat({ color: 'wood', roughness: 0.6, grime: 1 }), gummi = mat({ color: 'black', roughness: 0.95, grime: 0.8 }), messing = mat({ color: 'sun', roughness: 0.35, metalness: 0.7, grime: 0.8 });
  const glut = new MeshBasicMaterial({ color: 0xff2a14 }), glas = new MeshBasicMaterial({ color: 0x0c1418 }), blink = new MeshBasicMaterial({ color: 0xbfd6d8 });
  // Studiokamera statt Kopf: Gehäuse, Revolver mit drei Objektiven, Sucher, Rotlicht
  const kam = put(rig.head, new Group());
  put(kam, rbox(0.215, 0.265, 0.36, lack, 0.022), 0, 0, 0.0);
  put(kam, rbox(0.222, 0.022, 0.365, dunkel, 0.006), 0, 0.055, 0); put(kam, rbox(0.17, 0.20, 0.03, dunkel, 0.01), 0, 0, -0.185);
  for (const s of [-1, 1]) { put(kam, rbox(0.006, 0.15, 0.20, dunkel, 0.002), s * 0.109, -0.045, -0.02); for (let i = 0; i < 5; i++) put(kam, rbox(0.006, 0.006, 0.16, lack, 0.002), s * 0.112, -0.095 + i * 0.024, -0.02); for (const [y, z] of [[0.095, 0.15], [0.095, -0.15], [-0.11, 0.15], [-0.11, -0.15]]) put(kam, ball(0.0055, chrom, 6), s * 0.109, y, z); }
  put(kam, rbox(0.12, 0.075, 0.20, dunkel, 0.014), 0, 0.165, -0.06); put(kam, rbox(0.09, 0.05, 0.05, gummi, 0.012), 0, 0.165, -0.18);
  const licht = put(kam, new Mesh(new SphereGeometry(0.017, 14, 10), glut), 0, 0.150, 0.155); put(kam, cyl(0.021, 0.021, 0.014, dunkel, 14), 0, 0.137, 0.155);
  const revolver = put(kam, new Group(), 0, -0.012, 0.185);
  put(revolver, cyl(0.098, 0.098, 0.016, chrom, 30), 0, 0, 0, Math.PI / 2);
  for (const [i, r, len] of [[1, 0.022, 0.05], [2, 0.028, 0.08]] as const) { const w = (i * Math.PI * 2) / 3, o = put(revolver, new Group(), Math.sin(w) * 0.058, Math.cos(w) * 0.058, 0); put(o, cyl(r, r * 0.85, len, dunkel, 16), 0, 0, len / 2, Math.PI / 2); put(o, cyl(r * 0.82, r * 0.82, 0.002, glas as unknown as Material, 16), 0, 0, len + 0.001, Math.PI / 2); }
  // Das große Objektiv fährt aus und reißt die Blende auf
  const rohr = put(revolver, new Group(), 0, 0.034, 0.006), vorn = put(rohr, new Group(), 0, 0, 0.05), blende = put(vorn, new Group(), 0, 0, 0.060), lamellen: Mesh[] = [];
  put(rohr, cyl(0.050, 0.046, 0.075, dunkel, 24), 0, 0, 0.036, Math.PI / 2); for (const z of [0.02, 0.05]) put(rohr, torus(0.050, 0.003, chrom), 0, 0, z);
  put(vorn, new Mesh(new LatheGeometry([[0.030, 0.052], [0.036, 0.075], [0.0425, 0.078], [0.043, 0]].map(([r, y]) => new Vector2(r, y)), 26).rotateX(Math.PI / 2), dunkel)); put(vorn, torus(0.043, 0.0026, messing), 0, 0, 0.066);
  put(blende, new Mesh(new SphereGeometry(0.036, 20, 10, 0, Math.PI * 2, 0, 0.9).rotateX(Math.PI / 2).scale(1, 1, 0.35), glas), 0, 0, -0.014);
  const pupille = put(blende, new Mesh(new SphereGeometry(0.010, 12, 8).scale(1, 1, 0.3), glut), 0, 0, -0.001);
  const lamelle = new BufferGeometry(); lamelle.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 0.036, -0.004, 0, 0.034, 0.022, 0, 0.012, 0.024, 0], 3)); lamelle.setAttribute('uv', new Float32BufferAttribute(new Float32Array(8), 2)); lamelle.setIndex([0, 1, 2, 0, 2, 3]); lamelle.computeVertexNormals();
  const blech = mat({ color: 'black', roughness: 0.35, metalness: 0.6, grime: 0.2, doubleSided: true });
  for (let i = 0; i < 7; i++) { const h = put(blende, new Group(), 0, 0, 0.002 + i * 0.0002, 0, 0, (i * Math.PI * 2) / 7); lamellen.push(put(h, new Mesh(lamelle, blech))); }
  put(blende, new Mesh(new SphereGeometry(0.0045, 8, 6), blink), -0.013, 0.015, 0.004);
  // Kabel vom Gehäuse in den Rücken
  const kabel = new Mesh(new TubeGeometry(new CatmullRomCurve3([[0, 0.40, -0.16], [0.05, 0.34, -0.27], [0.03, 0.18, -0.26], [0, 0.06, -0.12]].map(([x, y, z]) => new Vector3(x, y, z))), 20, 0.011, 7), gummi); put(rig.spine, kabel);
  schatten(kam);

  // Drei Stativbeine aus dem Rücken. Jeder Fuß steht fest auf dem Boden (oder an der Decke) und setzt nach, sobald der Körper weiterzieht
  const LAENGE = 0.80, UNTEN = 1.12, BEINE = [1.25, -1.25, Math.PI - 0.2].map((w, i) => {
    const o = new Group(), u = new Group(), fuss = new Vector3(NaN), von = new Vector3(), nach = new Vector3();
    for (const s of [-1, 1]) put(o, cyl(0.011, 0.009, LAENGE, holz, 7), s * 0.020, LAENGE / 2, 0);
    put(o, rbox(0.062, 0.05, 0.034, chrom, 0.006), 0, LAENGE, 0); put(o, cyl(0.02, 0.02, 0.07, chrom, 10), 0, 0, 0, 0, 0, Math.PI / 2); put(o, torus(0.020, 0.005, messing), 0.045, LAENGE, 0, 0, Math.PI / 2, 0);
    put(u, cyl(0.0095, 0.0065, UNTEN, chrom, 8), 0, UNTEN / 2, 0); put(u, ball(0.021, gummi, 10), 0, UNTEN, 0);
    return { w, i, o: schatten(o), u: schatten(u), fuss, von, nach, t: 1 };
  });
  const koerper = rig.pelvis.parent!; for (const b of BEINE) koerper.add(b.o, b.u);
  let sitzt: FigurForm | undefined, dreh = 0, offen = 0;
  const huefte = new Vector3(), ziel = new Vector3(), f = new Vector3(), d = new Vector3(), knie = new Vector3(), hoch = new Vector3(), alt = new Vector3(NaN), ort = new Vector3(), tempo = new Vector3(), q = new Quaternion();
  const stelle = (g: Group, a: Vector3, b: Vector3, lang: number): void => { g.position.copy(a); g.quaternion.copy(q.setFromUnitVectors(OBEN, d.copy(b).sub(a).normalize())); g.scale.set(1, a.distanceTo(b) / lang, 1); };
  return {
    update(dt, time) {
      const form_ = figur.form;
      if (form_ && form_ !== sitzt) { sitzt = form_; const k = form_.kopf; kam.position.set(0, k.eye - k.joints[3][1] + 0.01, 0.035); }
      const auf = Math.min(1, form(figur, 'schrei') + 0.55 * form(figur, 'offen'));
      offen = zu(offen, auf, 16, dt);
      dreh = zu(dreh, form(figur, 'offen') > 0.5 ? Math.PI * 2 : 0, 5, dt); revolver.rotation.z = dreh;
      vorn.position.z = 0.03 + 0.075 * offen + 0.004 * Math.sin(time * 2.1);
      const eng = 0.62 * (1 - offen) + 0.04 * Math.sin(time * 5.3); for (const l of lamellen) { l.rotation.z = eng; l.position.x = 0.022 * offen + 0.004; }
      pupille.scale.setScalar(0.6 + 1.5 * offen); licht.visible = Math.sin(time * 5) > -0.75 || offen > 0.3;

      koerper.updateWorldMatrix(true, false); rig.spine.updateWorldMatrix(true, false);
      const root = koerper.parent!, hang = root.userData.hang as number | null | undefined, grund = hang == null ? 0 : koerper.position.y - hang / (root.scale.y || 1);
      root.getWorldPosition(ort);
      if (Number.isFinite(alt.x) && dt > 0) tempo.lerp(f.copy(ort).sub(alt).divideScalar(dt), Math.min(1, dt * 6)); else tempo.set(0, 0, 0);
      const sprung = !Number.isFinite(alt.x) || ort.distanceTo(alt) > 1.7; alt.copy(ort);
      koerper.worldToLocal(rig.spine.localToWorld(huefte.set(0, 0.06, -0.10)));
      hoch.set(0, 1, 0);
      for (const b of BEINE) {
        ziel.set(huefte.x + Math.sin(b.w) * 0.88, grund, huefte.z + Math.cos(b.w) * 0.80);
        koerper.localToWorld(ziel); ziel.addScaledVector(tempo, sprung ? 0 : 0.10);
        if (sprung || !Number.isFinite(b.fuss.x)) { b.fuss.copy(ziel); b.t = 1; }
        else if (b.t >= 1 && b.fuss.distanceTo(ziel) > 0.30 + 0.05 * b.i) { b.von.copy(b.fuss); b.t = 0; }
        let hub = 0;
        if (b.t < 1) { b.t = Math.min(1, b.t + dt / 0.11); b.fuss.lerpVectors(b.von, ziel, b.t); hub = Math.sin(b.t * Math.PI) * 0.16; }
        koerper.worldToLocal(f.copy(b.fuss)); f.y += hub;
        // Knie über der Mitte, so hoch, wie die beiden Rohre reichen
        const l = MathUtils.clamp(f.distanceTo(huefte), UNTEN - LAENGE + 0.02, LAENGE + UNTEN - 0.02), x = (LAENGE * LAENGE - UNTEN * UNTEN + l * l) / (2 * l);
        d.copy(f).sub(huefte).normalize(); knie.copy(huefte).addScaledVector(d, x); ziel.copy(hoch).addScaledVector(d, -d.y).normalize(); knie.addScaledVector(ziel, Math.sqrt(Math.max(0.0004, LAENGE * LAENGE - x * x)));
        stelle(b.o, huefte, knie, LAENGE); stelle(b.u, knie, f, UNTEN);
      }
    },
  };
}

// ---------------------------------------------------------------- Der Mann aus der Tapete

function tapetenmann(rig: GestaltRig, mat: Mat): Zubehoer {
  // Bahnen, die sich von ihm lösen. Das Muster liegt wie an der Wand
  const papier = mat({ color: 'cream', pattern: 'wallpaper', patternColor: 'orange', roughness: 0.9, grime: 1.2, doubleSided: true }), rnd = zufall(23), lose: { g: Group; p: number; r: number }[] = [];
  const bahn = (an: Object3D, x: number, y: number, z: number, nachAussen: number, lang: number, breit: number): void => {
    const g = put(an, new Group(), x, y, z, 0, Math.atan2(x, z), 0), st = new Streifen(), pts: Vector3[] = [];
    // erst vom Körper weg, dann eingerollt
    for (let k = 0; k <= 9; k++) { const t = k / 9, roll = t * t * 4.2; pts.push(new Vector3(rnd(-0.004, 0.004), -lang * t + 0.05 * t * Math.sin(roll), 0.006 + nachAussen * Math.sin(t * 2.1) - 0.05 * t * (1 - Math.cos(roll)))); }
    st.band(new CatmullRomCurve3(pts), 22, breit, 0, rnd(-0.25, 0.25)); const m = st.netz(papier); m.castShadow = true; g.add(m); lose.push({ g, p: rnd(0, 6), r: g.rotation.x });
  };
  bahn(rig.spine, 0.10, 0.33, 0.115, 0.13, 0.42, 0.085); bahn(rig.spine, -0.14, 0.20, 0.10, 0.10, 0.30, 0.060); bahn(rig.spine, 0.02, 0.36, -0.14, 0.12, 0.55, 0.110);
  bahn(rig.shoulderL, -0.06, -0.02, 0.0, 0.12, 0.34, 0.070); bahn(rig.elbowL, -0.05, 0.0, 0.0, 0.10, 0.30, 0.060); bahn(rig.elbowR, 0.05, -0.04, 0.01, 0.14, 0.42, 0.070); bahn(rig.handR, 0.02, 0.0, 0.0, 0.05, 0.36, 0.045);
  bahn(rig.pelvis, 0.13, -0.02, 0.10, 0.12, 0.46, 0.090); bahn(rig.pelvis, -0.10, -0.06, 0.13, 0.09, 0.34, 0.060); bahn(rig.kneeL, -0.05, 0.05, 0.05, 0.10, 0.30, 0.060);
  bahn(rig.head, 0.058, 0.115, 0.075, 0.09, 0.17, 0.045); bahn(rig.head, -0.075, 0.05, 0.02, 0.08, 0.20, 0.040);
  return { update(_dt, time) { for (const b of lose) b.g.rotation.x = b.r + 0.05 * Math.sin(time * 1.4 + b.p) + 0.03 * Math.sin(time * 3.7 + b.p * 2); } };
}

// ---------------------------------------------------------------- Blinde Kuh

/** Unterarm und Hand aus einer anderen Figur, die Finger fertig gekrümmt. Ursprung im Ellbogen, der Arm hängt nach -Y. */
const krumme = new Map<string, BufferGeometry>();
function krummeHand(name: FigurName, seite: 'L' | 'R', krumm: number): BufferGeometry | null {
  const key = `${name}${seite}${krumm}`, da = krumme.get(key), quelle = figurForm(name);
  if (da || !quelle) return da ?? null;
  const j = (g: string): Vector3 => new Vector3().fromArray(quelle.kopf.joints[GELENKE.indexOf(g as never)]), m = seite === 'L' ? 1 : -1, el = j(`elbow${seite}`), fi = j(`finger${seite}`), ti = j(`tip${seite}`);
  const um = (p: Vector3, w: number): Matrix4 => new Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new Matrix4().makeRotationZ(w)).multiply(new Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  const F = um(fi, m * krumm * 0.75), S = F.clone().multiply(um(ti, m * krumm)), I = new Matrix4(), je = new Map<number, Matrix4>([[GELENKE.indexOf(`elbow${seite}`), I], [GELENKE.indexOf(`hand${seite}`), I], [GELENKE.indexOf(`finger${seite}`), F], [GELENKE.indexOf(`tip${seite}`), S]]);
  const g = quelle.nah, si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv'), ix = g.getIndex()!, neu = new Map<number, number>(), idx: number[] = [];
  for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (t.every((k) => je.has(si.getX(k)))) for (const k of t) { let n = neu.get(k); if (n === undefined) neu.set(k, (n = neu.size)); idx.push(n); } }
  const P: number[] = [], N: number[] = [], U: number[] = [], p = new Vector3(), n = new Vector3(), a = new Vector3(), b = new Vector3(), v = new Vector3();
  for (const k of neu.keys()) {
    a.set(0, 0, 0); b.set(0, 0, 0); let ges = 0; p.fromBufferAttribute(pos, k); n.fromBufferAttribute(nor, k);
    for (let c = 0; c < 4; c++) { const M = je.get(si.getComponent(k, c)), w = sw.getComponent(k, c); if (!M || !w) continue; a.addScaledVector(v.copy(p).applyMatrix4(M), w); b.addScaledVector(v.copy(n).transformDirection(M), w); ges += w; }
    a.multiplyScalar(1 / ges).sub(el); b.normalize(); P.push(a.x, a.y, a.z); N.push(b.x, b.y, b.z); U.push(uv.getX(k), uv.getY(k));
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(P, 3)); out.setAttribute('normal', new Float32BufferAttribute(N, 3)); out.setAttribute('uv', new Float32BufferAttribute(U, 2)); out.setIndex(idx);
  krumme.set(key, out);
  return out;
}

/** Wessen Hand, welche Seite, Lage des Ellbogens zum Auge, Drehung (Nicken, Gier, Rollen), Krümmung. */
const FREMDE: [FigurName, 'L' | 'R', [number, number, number], [number, number, number], number][] = [
  ['herr_leer', 'L', [-0.098, -0.075, -0.25], [-1.80, 0, -0.06], 0.86], ['herr_leer', 'R', [0.098, -0.055, -0.25], [-1.76, 0, 0.06], 0.86],
  ['oma_leer', 'R', [0.092, -0.17, -0.21], [-1.70, 0, 0.06], 0.80], ['student_leer', 'L', [-0.094, -0.18, -0.22], [-1.72, 0, -0.10], 0.80],
  ['student_leer', 'R', [0.082, -0.030, -0.235], [-1.94, 0, -0.10], 0.90], ['oma_leer', 'L', [-0.082, -0.045, -0.23], [-1.98, 0, 0.10], 0.90],
];
function blindekuh(rig: GestaltRig, figur: Figur, materials: GestaltMaterials): Zubehoer {
  const geschirr = put(rig.head, new Group()), haende = FREMDE.map(([name, seite, [x, y, z], [nick, , roll], krumm], i) => {
    const arm = put(geschirr, new Group(), x, y, z), innen = put(arm, new Group(), 0, 0, 0, nick, 0, roll);
    return { arm, innen, name, seite, krumm, i, s: seite === 'L' ? -1 : 1, auf: 0, mesh: null as Mesh | null };
  });
  // Die Arme kommen aus ihrem Rücken
  const aermel = materials.make({ color: 'black', roughness: 0.95, grime: 1.2 } as never), unten = new Vector3(), d = new Vector3();
  for (const h of haende) { unten.set(h.s * 0.05, -0.36, -0.16 + 0.02 * h.i); d.copy(h.arm.position).sub(unten); const l = d.length(), m = put(geschirr, cyl(0.050, 0.060, l, aermel, 10)); m.position.copy(unten).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(OBEN, d.normalize()); put(geschirr, ball(0.052, aermel, 10), h.arm.position.x, h.arm.position.y, h.arm.position.z); }
  // So nah glänzt der Rachen im Taschenlicht grau wie eine Zunge. Dahinter soll nichts sein, also schluckt er jedes Licht
  const schlund = put(geschirr, new Mesh(new SphereGeometry(1, 14, 10), new MeshBasicMaterial({ color: 0x020101 })), 0, -0.098, 0.058); schlund.visible = false;
  let sitzt: FigurForm | undefined;
  return {
    update(dt, time) {
      if (figur.form && figur.form !== sitzt) { sitzt = figur.form; const k = sitzt.kopf; geschirr.position.set(0, k.eye - k.joints[3][1], k.face[2] - k.joints[3][2] - 0.085); }
      const auf = Math.max(form(figur, 'schrei'), form(figur, 'offen'));
      const mund = form(figur, 'schrei'); schlund.visible = mund > 0.25; schlund.scale.set(0.017, 0.030 * mund, 0.012);
      for (const h of haende) {
        if (!h.mesh) { const g = krummeHand(h.name, h.seite, h.krumm); if (g) { h.mesh = put(h.innen, new Mesh(g, figurMaterial(materials, h.name))); h.mesh.castShadow = true; h.mesh.userData.ownGeometry = false; } }
        // Eine nach der anderen lassen sie los, wie Blütenblätter
        h.auf = zu(h.auf, auf > 0.12 + h.i * 0.10 ? 1 : 0, 15 - h.i, dt);
        h.arm.rotation.set(-0.25 * h.auf * (h.i > 3 ? 1.6 : -0.6) + 0.012 * Math.sin(time * 1.3 + h.i * 2), h.s * (0.80 + 0.07 * h.i) * h.auf + h.s * 0.02 * Math.sin(time * 0.9 + h.i), 0.10 * h.s * h.auf * Math.sin(time * 14 + h.i));
      }
    },
  };
}

// ---------------------------------------------------------------- Die Kauernde

function kauernde(rig: GestaltRig, figur: Figur, mat: Mat): Zubehoer {
  // Haar als hängende Ketten von Punkten: fällt über Schultern und Knie und läuft auf dem Boden aus
  const N = 74, K = 11, F = 3, GLIED = 0.115, rnd = zufall(57), haar = mat({ color: 'black', roughness: 0.42, grime: 0.6, doubleSided: true });
  const ansatz = Array.from({ length: N }, (_, i) => { const a = 0.36 + (i / N) * (Math.PI * 2 - 0.72) + rnd(-0.04, 0.04), vorn = Math.cos(a) > 0.80, h = vorn ? 0.098 : rnd(0.02, 0.105), r = Math.sqrt(Math.max(0, 1 - ((h - 0.02) / 0.112) ** 2)); return { p: new Vector3(Math.sin(a) * 0.086 * r, h, Math.cos(a) * 0.108 * r), breit: rnd(0.014, 0.026), l: rnd(0.72, 1.08) * (vorn ? 0.8 : 1), a }; });
  const P = new Float32Array(N * K * 3), V = new Float32Array(N * K * 3), pos = new Float32Array(N * K * F * 6), idx: number[] = [];
  for (let i = 0; i < N * F; i++) for (let k = 0; k < K - 1; k++) { const b = (i * K + k) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(N * K * F * 4), 2)); g.setIndex(idx);
  const attr = g.getAttribute('position') as Float32BufferAttribute, feld = attr.array as Float32Array;
  const netz = new Mesh(g, haar); netz.frustumCulled = false; netz.castShadow = true; netz.raycast = () => {}; netz.userData.ownGeometry = true;
  const root = rig.pelvis.parent!.parent!; root.add(netz);
  const KUGELN: [Object3D, number, number, number, number][] = [[rig.head, 0, 0.055, 0.0, 0.108], [rig.spine, 0, 0.24, -0.01, 0.165], [rig.spine, 0, 0.06, 0, 0.165], [rig.pelvis, 0, 0, 0, 0.18], [rig.kneeL, 0, 0, 0, 0.085], [rig.kneeR, 0, 0, 0, 0.085], [rig.shoulderL, 0, 0, 0, 0.085], [rig.shoulderR, 0, 0, 0, 0.085]];
  const mitte = KUGELN.map(() => new Vector3()), v = new Vector3(), ort = new Vector3(), alt = new Vector3(NaN), um = new Matrix4();
  let rest = 0, scheitel = 0;
  const quer_ = new Vector3();
  const schritt = (h: number, ruhig: number): void => {
    for (let i = 0; i < N; i++) {
      const s = ansatz[i], o = i * K * 3, l = GLIED * s.l;
      v.copy(s.p); rig.head.localToWorld(v); P[o] = v.x; P[o + 1] = v.y; P[o + 2] = v.z;
      for (let k = 1; k < K; k++) { const q = o + k * 3; for (let c = 0; c < 3; c++) { const x = P[q + c]; P[q + c] += (x - V[q + c]) * ruhig - (c === 1 ? 9.8 * h * h : 0); V[q + c] = x; } }
      for (let run = 0; run < 3; run++) for (let k = 1; k < K; k++) {
        const q = o + k * 3, a = q - 3; let dx = P[q] - P[a], dy = P[q + 1] - P[a + 1], dz = P[q + 2] - P[a + 2]; const d = Math.hypot(dx, dy, dz) || 1e-4, f = (d - l) / d, halb = k === 1 ? 0 : 0.5;
        dx *= f; dy *= f; dz *= f; P[a] += dx * halb; P[a + 1] += dy * halb; P[a + 2] += dz * halb; P[q] -= dx * (1 - halb); P[q + 1] -= dy * (1 - halb); P[q + 2] -= dz * (1 - halb);
        for (let b = k < 2 ? 1 : 0; b < KUGELN.length; b++) { const m = mitte[b], r = KUGELN[b][4] + 0.006, ex = P[q] - m.x, ey = P[q + 1] - m.y, ez = P[q + 2] - m.z, e2 = ex * ex + ey * ey + ez * ez; if (e2 < r * r) { const e = r / Math.sqrt(e2 || 1e-6); P[q] = m.x + ex * e; P[q + 1] = m.y + ey * e; P[q + 2] = m.z + ez * e; } }
        const boden = ort.y + 0.008 + 0.0004 * i;
        if (P[q + 1] < boden) { P[q + 1] = boden; V[q] = P[q] - (P[q] - V[q]) * 0.2; V[q + 2] = P[q + 2] - (P[q + 2] - V[q + 2]) * 0.2; }
      }
    }
  };
  return {
    update(dt, _t, _leer, cam) {
      root.updateWorldMatrix(true, false); root.getWorldPosition(ort);
      if (cam && cam.distanceTo(ort) > 14 && Number.isFinite(alt.x)) return;
      rig.pelvis.updateWorldMatrix(true, true);
      KUGELN.forEach(([b, x, y, z], i) => b.localToWorld(mitte[i].set(x, y, z)));
      if (!Number.isFinite(alt.x) || alt.distanceTo(ort) > 0.6) {
        // Neu aufgestellt: vom Scheitel nach außen gelegt und einmal zur Ruhe gerechnet
        for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const s = ansatz[i]; v.copy(s.p); rig.head.localToWorld(v); const w = s.a + root.rotation.y + (root.parent?.rotation.y ?? 0), q = (i * K + k) * 3, r = 0.05 + 0.03 * k + rnd(0, 0.04); P[q] = V[q] = v.x + Math.sin(w) * r * Math.min(1, k); P[q + 1] = V[q + 1] = v.y - k * GLIED * 0.6; P[q + 2] = V[q + 2] = v.z + Math.cos(w) * r * Math.min(1, k); }
        for (let n = 0; n < 45; n++) schritt(1 / 40, 0.86);
        rest = 0;
      }
      alt.copy(ort);
      rest = Math.min(rest + dt, 0.075);
      for (; rest >= 0.025; rest -= 0.025) schritt(0.025, 0.93);
      um.copy(root.matrixWorld).invert();
      // Jede Kette trägt drei schmale Strähnen, die sich nach unten voneinander lösen und ausdünnen
      const dreh = root.parent?.rotation.y ?? 0;
      // Öffnet sie den Mund, teilt sich das Haar vor dem Gesicht wie ein Vorhang
      scheitel = zu(scheitel, Math.min(1, form(figur, 'schrei') + 0.55 * form(figur, 'offen')), 7, dt);
      quer_.setFromMatrixColumn(rig.head.matrixWorld, 0).normalize();
      for (let i = 0; i < N; i++) for (let f = 0; f < F; f++) for (let k = 0; k < K; k++) {
        const s = ansatz[i], q = (i * K + k) * 3, t = k / (K - 1), w = s.breit * (k === 0 ? 0.5 : 0.62 * (1 - t ** 3) + 0.03), a = s.a + dreh + 0.4 * Math.sin(i * 3 + k * 0.7), n = i * 7 + f * 2.4;
        const quer = (f - 1) * (s.breit * 0.75 + 0.045 * t * t) + 0.05 * t * Math.sin(k * 0.9 + n), laengs = 0.05 * t * Math.cos(k * 0.75 + n * 1.3);
        const teil = scheitel * Math.cos(s.a) > 0.3 * scheitel ? Math.sign(s.p.x || 1) * scheitel * (0.15 - Math.min(0.1, Math.abs(s.p.x))) * Math.sin(Math.min(1, k / 2.5) * Math.PI * 0.5) * (1 - 0.35 * t) : 0;
        const mx = P[q] + Math.cos(a) * quer + Math.sin(a) * laengs + quer_.x * teil, mz = P[q + 2] - Math.sin(a) * quer + Math.cos(a) * laengs + quer_.z * teil, cx = Math.cos(a) * w, cz = -Math.sin(a) * w, y = P[q + 1] + 0.0015 * f, z = ((i * F + f) * K + k) * 6;
        v.set(mx - cx, y, mz - cz).applyMatrix4(um); feld[z] = v.x; feld[z + 1] = v.y; feld[z + 2] = v.z;
        v.set(mx + cx, y, mz + cz).applyMatrix4(um); feld[z + 3] = v.x; feld[z + 4] = v.y; feld[z + 5] = v.z;
      }
      attr.needsUpdate = true; g.computeVertexNormals();
    },
  };
}
