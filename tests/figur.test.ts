// @ts-expect-error Die Typen von Node sind im Projekt nicht eingebunden, nur dieser Test liest Dateien.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AUGE_AB, FIGUREN, GAESTE, GELENKE, MIENEN, WESEN, gastFuer, leseFigur, type Figur } from '../src/world/style/figur';
import { applyPose, createGestalt, festerZustand, formName, ohneSchild, POSES } from '../src/world/style/gestalten';
import { KOERPER } from '../src/dread/wesen';
import { kopieStand, kopieStufe, type Zubehoer } from '../src/world/style/zubehoer';
import { createGestaltMotion } from '../src/world/style/gestaltMotion';
import { gesichtshaut } from '../src/world/game/mirrorFace';

const lade = (name: string): ReturnType<typeof leseFigur> => { const b = readFileSync(`public/figur/${name}.bin`); return leseFigur(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };
const materials = { make: () => new THREE.MeshStandardMaterial() };

describe('Figuren aus tools/figur', () => {
  for (const name of FIGUREN) it(`${name}: Form, Gewichte und Gesicht sind heil`, () => {
    const f = lade(name), n = f.kopf.vertices;
    expect(f.kopf.joints).toHaveLength(GELENKE.length);
    expect(f.kopf.top).toBeGreaterThan(1.58);
    expect(f.kopf.top).toBeLessThan(1.87);
    for (const g of [f.nah, f.fern]) for (const i of g.getIndex()!.array) if (i >= n) throw new Error('Punkt fehlt');
    // Aus der Ferne höchstens ein Drittel der Dreiecke
    expect(f.kopf.far).toBeLessThan(f.kopf.triangles / 3);
    const w = f.nah.getAttribute('skinWeight'), nor = f.nah.getAttribute('normal');
    for (let i = 0; i < n; i++) {
      if (Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) > 0.02) throw new Error(`Gewicht ${i}`);
      // Normalen der Länge null würden schwarz oder gleißend gezeichnet
      if (Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i)) < 0.8) throw new Error(`Normale ${i}`);
    }
    const morphs = f.nah.morphAttributes.position!;
    expect(morphs.length).toBe(MIENEN.length);
    for (const m of morphs) expect(Math.max(...Array.from(m.array.slice(0, n * 3)).map(Math.abs))).toBeGreaterThan(0.002);
    // Links liegt bei -X, sonst stehen alle Haltungen spiegelverkehrt
    expect(f.kopf.joints[GELENKE.indexOf('shoulderL')][0]).toBeLessThan(0);
  });

  it('die Fühler finden den tiefsten Punkt in jeder Haltung', () => {
    const f = lade('herr'), bones = GELENKE.map(() => new THREE.Bone()), augen = f.augen.map(() => new THREE.Bone()), kopf = f.kopf.joints[GELENKE.indexOf('head')];
    const eltern = [-1, 0, 1, 2, 1, 1, 4, 5, 0, 0, 8, 9, 6, 7, 12, 13, 14, 15, 10, 11], root = new THREE.Group();
    eltern.forEach((e, i) => { const a = f.kopf.joints[i], b = e < 0 ? [0, 0, 0] : f.kopf.joints[e]; bones[i].position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); (e < 0 ? root : bones[e]).add(bones[i]); });
    augen.forEach((b, i) => { b.position.set(f.augen[i].x - kopf[0], f.augen[i].y - kopf[1], f.augen[i].z - kopf[2]); bones[GELENKE.indexOf('head')].add(b); });
    const mesh = new THREE.SkinnedMesh(f.nah, new THREE.MeshBasicMaterial());
    root.add(mesh); mesh.bind(new THREE.Skeleton([...bones, ...augen], f.inverses), new THREE.Matrix4());
    const rig = Object.fromEntries(GELENKE.map((g, i) => [g, bones[i]])) as unknown as Parameters<typeof applyPose>[0], v = new THREE.Vector3();
    for (const p of ['locker', 'schritt', 'sitzen', 'kauern', 'kriechen']) {
      applyPose(rig, POSES[p]); root.updateMatrixWorld(true);
      let echt = Infinity;
      for (let i = 0; i < f.kopf.vertices; i += 2) echt = Math.min(echt, mesh.getVertexPosition(i, v).y);
      let schnell = Infinity;
      for (const s of f.fuehler) schnell = Math.min(schnell, v.copy(s.p).applyMatrix4(bones[s.gelenk].matrixWorld).y);
      expect(Math.abs(schnell - echt), p).toBeLessThan(p === 'kauern' || p === 'kriechen' ? 0.06 : 0.025);
    }
  });
});

describe('Augen und Kleidung', () => {
  it('jeder Augapfel hängt an seinem eigenen Gelenk und sitzt in seiner Augenhöhle', () => {
    for (const name of FIGUREN) {
      const f = lade(name), si = f.nah.getAttribute('skinIndex');
      expect(f.inverses.length, name).toBe(GELENKE.length + 2);
      ['augeL', 'augeR'].forEach((teil, a) => { const p = f.kopf.parts[teil]; if (p) expect(si.getX(p[0]), name).toBe(AUGE_AB + a); });
      if (!f.kopf.parts.augeL) continue;
      expect(f.augen[0].x, name).toBeLessThan(-0.015); expect(f.augen[1].x, name).toBeGreaterThan(0.015);
      expect(Math.abs(f.augen[0].y - f.kopf.eye), name).toBeLessThan(0.02);
    }
  });

  it('lange Schöße gehen vorn mit dem Bein, damit kein Schenkel durch den Stoff stößt', () => {
    const f = lade('pfoertner'), [von, zahl] = f.kopf.parts.saum, pos = f.nah.getAttribute('position'), si = f.nah.getAttribute('skinIndex'), sw = f.nah.getAttribute('skinWeight');
    const hueft = f.kopf.joints[GELENKE.indexOf('hipL')][1];
    let vorn = 0;
    for (let i = von; i < von + zahl; i++) {
      if (pos.getZ(i) < 0.06 || pos.getY(i) > hueft - 0.1) continue;
      let becken = 0;
      for (let c = 0; c < 4; c++) if (si.getComponent(i, c) === GELENKE.indexOf('pelvis')) becken += sw.getComponent(i, c);
      vorn++; expect(becken).toBeLessThan(0.05);
    }
    expect(vorn).toBeGreaterThan(20);
  });
});

describe('Lippen und Blicke', () => {
  const bau = (leer: boolean, seed = 0.4) => { const fig = createGestalt(materials, { seed, leer }), m = createGestaltMotion(fig, { seed }), figur = fig.userData.figur as Figur; return { m, wert: (n: (typeof MIENEN)[number]) => figur.mesh.morphTargetInfluences![MIENEN.indexOf(n)] }; };
  const sense = (stimme = 0) => ({ camPos: new THREE.Vector3(0, 1.6, 1.4), camDir: new THREE.Vector3(0, 0, -1), eyesClosed: false, liveliness: 0.05, stimme });

  it('der Mund geht beim Reden auf und in der Pause und danach wieder zu', () => {
    const { m, wert } = bau(false); let t = 0, weit = 0;
    for (let i = 0; i < 60; i++) { m.lippen('Aaaah ja, das war da', i / 60, 1); m.update(1 / 60, t += 1 / 60, sense()); weit = Math.max(weit, wert('schrei')); }
    expect(weit).toBeGreaterThan(0.2);
    m.lippen(null, 0, 0);
    for (let i = 0; i < 40; i++) m.update(1 / 60, t += 1 / 60, sense());
    expect(wert('schrei')).toBeLessThan(0.02);
  });

  it('ein Gast bewegt den Mund nicht, wenn nur der Spieler redet', () => {
    const { m, wert } = bau(false); let t = 0, weit = 0;
    for (let i = 0; i < 90; i++) { m.update(1 / 60, t += 1 / 60, sense(1)); weit = Math.max(weit, wert('schrei')); }
    expect(weit).toBeLessThan(0.02);
  });
});

describe('Zehn Gäste', () => {
  const leute = (ids: string[]): number => new Set(ids.map(gastFuer)).size;
  it('dieselbe ID ist immer derselbe Gast, und jeden Gast gibt es', () => {
    expect(gastFuer('gang_r_3')).toBe(gastFuer('gang_r_3'));
    expect(leute(Array.from({ length: 10 }, (_, i) => `ende_k${i}`))).toBe(GAESTE.length);
  });

  it('wer nebeneinander steht, sieht verschieden aus', () => {
    // Regalreihen im Lager: links, rechts, davor und dahinter
    const lager = (r: number, i: number): string => gastFuer(`lager_r_${r}${i}`);
    for (let r = 1; r <= 3; r++) for (let i = 1; i <= 6; i++) for (const [dr, di] of [[0, 1], [0, 2], [1, 0], [1, 1], [1, -1]]) if (r + dr <= 3 && i + di >= 1 && i + di <= 6) expect(lager(r, i), `${r}${i}`).not.toBe(lager(r + dr, i + di));
    for (const vor of ['gang_r_', 'ende_f', 'ende_g', 'ende_h', 'ende_p', 'abspann_']) expect(leute([1, 2, 3, 4].map((i) => vor + i)), vor).toBe(4);
  });

  it('jeder Gast hat heil und leer eine eigene Lage für das Nummernschild auf der Brust', () => {
    for (const g of GAESTE) for (const name of [g, `${g}_leer`]) {
      const s = lade(name).kopf.schild!;
      expect(s, name).toHaveLength(5);
      expect(s[1], name).toBeGreaterThan(0.05);
      expect(s[2], name).toBeGreaterThan(0.08);
    }
  });
});

describe('Einmalige Figuren', () => {
  it('die Kopie wird mit jedem Prozent fertiger, und jede Stufe hat ihr Bild', () => {
    expect([0, 29, 30, 49, 50, 100].map(kopieStufe)).toEqual(['_blass', '_blass', '_halb', '_halb', '_voll', '_voll']);
    for (const stufe of ['', '_voll', '_halb', '_blass']) expect(readFileSync(`public/figur/kopie${stufe}.webp`).length).toBeGreaterThan(1000);
  });

  it('Kopie und Lauscher sind nie heil, Margit wechselt', () => {
    expect([festerZustand('kopie'), festerZustand('lauscher'), festerZustand('margit'), festerZustand('morgenroth')]).toEqual(['leer', 'leer', undefined, 'heil']);
    expect([formName('margit', true), formName('margit', false), formName('kopie', true)]).toEqual(['margit_leer', 'margit', 'kopie']);
    expect([ohneSchild('kopie'), ohneSchild('lauscher'), ohneSchild('herr')]).toEqual([false, true, false]);
  });

  it('jede Erscheinung hat ihren eigenen Körper, ist nie heil und bekommt ihr Zubehör', () => {
    const { follower, peek, mimic, corner, skitter } = KOERPER;
    expect(new Set([follower, peek, corner, skitter, 'blindekuh'])).toEqual(new Set(WESEN));
    expect(mimic).toBeUndefined(); // der Nachahmer soll wie ein gewöhnlicher Mensch dastehen
    for (const wer of WESEN) {
      expect([festerZustand(wer), ohneSchild(wer)], wer).toEqual(['leer', true]);
      const fig = createGestalt(materials, { seed: 0.4, wer }), netze = (): number => { let n = 0; fig.traverse((o: THREE.Object3D) => { if ((o as THREE.Mesh).isMesh) n++; if ((o as THREE.Light).isLight) throw new Error(`${wer} bringt ein Licht mit`); }); return n; };
      expect(netze(), wer).toBeGreaterThan(wer === 'blindekuh' ? 5 : 1);
    }
  });

  it('die weiße Kopie öffnet die Augen erst, wenn man sie ansieht, und nie mit verdeckter Kamera', () => {
    kopieStand.prozent = 0;
    const lauf = (blind: boolean, seen: boolean): number => {
      const fig = createGestalt(materials, { seed: 0.4, wer: 'kopie' }), m = createGestaltMotion(fig, { seed: 0.4 }), zub = fig.userData.zubehoer as Zubehoer;
      const sense = { camPos: new THREE.Vector3(0, 1.6, 2), camDir: new THREE.Vector3(0, 0, seen ? -1 : 1), eyesClosed: false, liveliness: 1 };
      (zub.api!.setBlind as (an: boolean) => void)(blind);
      let zu = 1;
      for (let t = 0; t < 5; t += 0.05) { zub.update!(0.05, t, true); m.update(0.05, t, sense); if (t > 4) zu = Math.min(zu, (fig.userData.figur as Figur).mesh.morphTargetInfluences![MIENEN.indexOf('zu')]); }
      return zu;
    };
    expect(lauf(false, false)).toBeGreaterThan(0.9);
    expect(lauf(false, true)).toBeLessThan(0.1);
    expect(lauf(true, true)).toBeGreaterThan(0.9);
  });

  it('das Webcam-Gesicht liegt gewölbt vor der Haut der Kopie', () => {
    const form = lade('kopie'), g = gesichtshaut(form), p = g.getAttribute('position'), z = (x: number, y: number): number => { let b = 9, r = 0; for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i) - x, p.getY(i) - y); if (d < b) { b = d; r = p.getZ(i); } } return r; };
    expect(z(0, -0.035) - z(0.06, -0.035)).toBeGreaterThan(0.03); // Nase vor den Wangen
    expect(z(0, -0.035)).toBeLessThan(0.04);
    expect(Array.from(p.array as Float32Array).every(Number.isFinite)).toBe(true);
  });

  it('setZustand hält Margit fest, auch wenn es heller wird', () => {
    const fig = createGestalt(materials, { seed: 0.4, wer: 'margit' }), m = createGestaltMotion(fig, { seed: 0.4 });
    const sense = { camPos: new THREE.Vector3(0, 1.6, 4), camDir: new THREE.Vector3(0, 0, 1), eyesClosed: false, liveliness: 0 };
    m.setZustand('leer');
    for (let t = 0; t < 2; t += 0.05) m.update(0.05, t, sense);
    expect(m.leer).toBe(true);
    m.setZustand('heil');
    m.update(0.05, 2.1, { ...sense, liveliness: 1 });
    expect(m.leer).toBe(false);
  });
});

describe('Vorher normal, nachher unheimlich', () => {
  const sense = (liveliness: number, seen: boolean) => ({ camPos: new THREE.Vector3(0, 1.6, 4), camDir: new THREE.Vector3(0, 0, seen ? -1 : 1), eyesClosed: false, liveliness });
  const lauf = (m: ReturnType<typeof createGestaltMotion>, s: number, L: number, seen: boolean, t0: number): number => { let t = t0; for (; t < t0 + s; t += 0.05) m.update(0.05, t, sense(L, seen)); return t; };

  it('in Akt 1 heil, nach dem Kippen leer, aber nur im Rücken des Spielers', () => {
    const fig = createGestalt(materials, { seed: 0.4 }), m = createGestaltMotion(fig, { seed: 0.4 });
    // Akt 1 endet bei Verfall 0.2, das ist Lebendigkeit 0.2
    let t = lauf(m, 30, 0.2, true, 0);
    expect(m.leer).toBe(false);
    t = lauf(m, 3, 1, true, t);
    expect(m.leer).toBe(false);
    t = lauf(m, 0.1, 1, false, t);
    expect(m.leer).toBe(true);
    // Das heile Ende holt sie zurück
    lauf(m, 0.1, 0, false, t);
    expect(m.leer).toBe(false);
  });

  it('wer den Raum erst danach betritt, sieht sie sofort leer', () => {
    const m = createGestaltMotion(createGestalt(materials, { seed: 0.1 }), { seed: 0.1 });
    m.update(0.05, 1, sense(0, true));
    m.update(0.05, 60, sense(1, true));
    expect(m.leer).toBe(true);
  });

  it('versetzt man eine Figur ein Stück, läuft der Körper nach, und alles bleibt endlich', () => {
    const fig = createGestalt(materials, { seed: 0.4 }), m = createGestaltMotion(fig, { seed: 0.4 }), body = fig.userData.body as THREE.Group;
    let t = lauf(m, 1, 1, false, 0);
    t = lauf(m, 0.2, 1, true, t);
    fig.position.z += 0.6;
    m.update(0.02, t += 0.02, sense(1, true));
    expect(body.position.z).toBeLessThan(-0.3);
    t = lauf(m, 2, 1, true, t);
    expect(Math.abs(body.position.z)).toBeLessThan(0.02);
    // Ein weiter Sprung gilt sofort
    fig.position.z -= 5;
    m.update(0.02, t += 0.02, sense(1, true));
    expect(body.position.z).toBeCloseTo(0);
    for (const p of [...Object.keys(POSES), null]) { m.setPose(p); m.setHang(p === 'kriechen' ? 2.7 : null); t = lauf(m, 0.5, 1, true, t); }
    fig.updateWorldMatrix(true, true);
    fig.traverse((o) => { for (const e of o.matrixWorld.elements) if (!Number.isFinite(e)) throw new Error(o.name); });
  });

  it('ein Verfolger, der in den nächsten Raum neu gebaut wird, läuft ohne Bruch weiter', () => {
    const bau = () => { const fig = createGestalt(materials, { seed: 0.4, leer: true }), m = createGestaltMotion(fig, { seed: 0.4, id: 'jagd' }); return { fig, m, body: fig.userData.body as THREE.Group }; };
    let a = bau(), t = 0, z = 0;
    for (let i = 0; i < 40; i++) { if (i % 5 === 0) a.fig.position.z = z += 0.33; a.m.update(0.022, t += 0.022, sense(1, false)); }
    const vorher = z + a.body.position.z * a.fig.scale.y;
    a = bau(); a.fig.position.z = z += 0.33;
    a.m.update(0.022, t += 0.022, sense(1, false));
    expect(Math.abs(z + a.body.position.z * a.fig.scale.y - vorher)).toBeLessThan(0.2);
  });
});
