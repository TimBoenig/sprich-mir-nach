/**
 * Dr. Morgenroth im Archiv und das Tonband, das aus ihm gewachsen ist (Story act4.archive, Ende C).
 * Körper aus tools/figur (`morgenroth`), Haltung `versunken`. Er kippt nie und schaut nie zum Spieler: Er hat die Augen seit 1987 zu.
 */
import * as THREE from 'three';
import { ball, capsule, put } from '../build/shapes';
import { createGestalt } from '../style/gestalten';
import type { Figur } from '../style/figur';
import { mundBei, mundfolge, type Laut, type Mundbild } from '../style/lippen';
import { createGestaltMotion } from '../style/gestaltMotion';
import { Streifen } from '../build/streifen';
import { SCHACHT } from './bandwerk';
import { blatt, seite } from './druck';
import { registerProp } from './registry';
import { buildHeadphones } from './tontechnik';

const deg = THREE.MathUtils.degToRad;
/** Weiches Nachführen, unabhängig von der Bildrate. */
const zu = (x: number, ziel: number, tempo: number, dt: number): number => x + (ziel - x) * (1 - Math.exp(-dt * tempo));

registerProp('morgenroth', (b) => {
  /**
   * api: kopf(nicken, gier, roll in Grad, tempo) führt den Kopf langsam, 0 Nicken heißt gesenkt wie in der Haltung.
   * kopfhoerer(an), mitsprechen(an): der Kiefer spricht stumm mit, hand('ruhe' | 'tasten' | 'heben'), finger(an): klopft das Morgenlied, zettel(an): Papier in der rechten Hand,
   * traene(): eine Träne läuft in den Bart, wach(an): Augen auf (Ende C).
   */
  const fig = createGestalt(b.ctx.style.materials, { wer: 'morgenroth', sit: true, height: 1.8, seed: 0.31 });
  fig.userData.keep = true;
  b.group.add(fig);
  const figur = fig.userData.figur as Figur, g = figur.gelenke;
  const motion = createGestaltMotion(fig, { seed: 0.31, sit: true, id: b.id });
  motion.setPose('versunken', 0); motion.setFace('zu'); motion.setHead(0, 0, 0);

  // Der Kopfhörer sitzt seit Jahrzehnten: Das Haar ist darüber und darunter gewachsen
  const hoerer = put(g.head, new THREE.Group(), 0, 0.062, 0.012, deg(-8));
  buildHeadphones(b, hoerer);
  hoerer.scale.set(1.26, 1.12, 1.2);

  // Der Zettel für den Spieler, zwischen den Fingern der rechten Hand
  const zettel = put(g.handR, new THREE.Group(), 0, -0.13, 0.03, deg(75), 0, deg(8));
  blatt(zettel, 0.11, 0.15, seite(b, 3), 0, 0.004, 7);
  zettel.visible = false;

  // Tränen: Spur auf jeder Wange und ein Tropfen, der sie zieht
  const nass = b.m({ color: 'white', roughness: 0.05, grime: 0, opacity: 0.75 } as never);
  const traenen = [-1, 1].map((s) => {
    const tropfen = put(g.head, ball(0.0034, nass, 8)), spur = put(g.head, capsule(0.0013, 0.01, nass));
    tropfen.visible = spur.visible = false;
    return { s, tropfen, spur, t: -1, verz: 0, weg: null as THREE.Vector3[] | null };
  });
  /** Weg der Träne: vom Lid über die Wange bis in den Bart, auf der wirklichen Gesichtsfläche. */
  const wegFinden = (s: number): THREE.Vector3[] | null => {
    const form = figur.form;
    if (!form) return null;
    const p = form.nah.getAttribute('position'), k = form.kopf.joints[3], eye = form.kopf.eye, out: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const x = s * (0.030 + 0.0012 * i), y = eye - 0.013 - i * 0.0075;
      let best = -Infinity;
      for (let n = 0; n < p.count; n++) if (Math.abs(p.getX(n) - x) < 0.006 && Math.abs(p.getY(n) - y) < 0.006 && p.getZ(n) > best) best = p.getZ(n);
      if (best > -Infinity) out.push(new THREE.Vector3(x - k[0], y - k[1], best - k[2] + 0.0005));
    }
    return out.length > 2 ? out : null;
  };

  /** Lippen zur Aufnahme (voiceSource.ts). Ohne Ton bewegt er den Kiefer nach Gefühl. */
  const mund: Mundbild = { auf: 0, rund: 0, breit: 0 };
  let zeile = '', folge: Laut[] = [], stille = 9, rund = 0;
  let wach = false, mit = false, hand: 'ruhe' | 'tasten' | 'heben' = 'ruhe', klopf = -1;
  const kopf = { n: 0, y: 0, r: 0, tempo: 1.2 }, ist = { n: 0, y: 0, r: 0, kiefer: 0, tast: 0, heb: 0 };
  const dir = new THREE.Vector3(), pos = new THREE.Vector3(), hoch = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  const sense = { camPos: pos, camDir: dir, eyesClosed: false, liveliness: 0 };
  b.onUpdate((dt, time) => {
    if (!b.group.visible) return;
    b.ctx.camera.getWorldPosition(pos); b.ctx.camera.getWorldDirection(dir);
    ist.n = zu(ist.n, kopf.n, kopf.tempo, dt); ist.y = zu(ist.y, kopf.y, kopf.tempo, dt); ist.r = zu(ist.r, kopf.r, kopf.tempo, dt);
    motion.setHead(deg(ist.y), deg(ist.n) + 0.012 * Math.sin(time * 0.5), deg(ist.r + 1.2 * Math.sin(time * 0.23)));
    motion.update(dt, time, sense);
    // Kiefer: Silben, dazwischen kurze Pausen. Man sieht es nur am Bart
    stille += dt;
    const silbe = mit && stille < 0.15 ? mund.auf : mit ? Math.max(0, Math.sin(time * 15.5) * 0.6 + Math.sin(time * 9.1 + 1) * 0.5) * (Math.sin(time * 2.3) > -0.75 ? 1 : 0) : 0;
    ist.kiefer = zu(ist.kiefer, silbe * 0.34, 22, dt);
    figur.gesichtsform('schrei', ist.kiefer);
    rund = zu(rund, mit && stille < 0.15 ? mund.rund * 0.8 : 0, 22, dt); figur.gesichtsform('rund', rund);
    figur.gesichtsform('laecheln', 0);
    // Handflächen liegen auf den Lehnen
    g.handL.rotation.x -= 0.42; g.handR.rotation.x -= 0.42;
    // Rechte Hand: sucht zitternd in der Luft nach dem, was fehlt, oder hebt sich, als säße jemand vor ihm
    ist.tast = zu(ist.tast, hand === 'tasten' ? 1 : 0, 2.6, dt); ist.heb = zu(ist.heb, hand === 'heben' ? 1 : 0, 0.9, dt);
    const h = Math.max(ist.tast, ist.heb), z = ist.tast * (0.05 * Math.sin(time * 17) + 0.09 * Math.sin(time * 1.9)) + ist.heb * 0.02 * Math.sin(time * 11);
    if (h > 0.001) {
      g.shoulderR.rotation.x -= 0.62 * ist.tast + 0.78 * ist.heb + z; g.shoulderR.rotation.z -= 0.22 * h; g.elbowR.rotation.x -= 0.12 * ist.tast - 0.35 * ist.heb;
      g.handR.rotation.x += 0.35 * h + z; g.fingerR.rotation.z += 0.16 * h; g.tipR.rotation.z += 0.2 * h;
    }
    // Drei Töne, drei Schläge auf die Lehne
    if (klopf >= 0) {
      klopf += dt;
      const schlag = [0, 0.7, 1.4].reduce((a, t) => a + Math.exp(-(((klopf - t - 0.12) / 0.1) ** 2)), 0);
      g.fingerL.rotation.x -= 0.42 * schlag; g.handL.rotation.x -= 0.1 * schlag;
      if (klopf > 2.8) klopf = -1;
    }
    for (const t of traenen) {
      if (t.t < 0) continue;
      t.weg ??= wegFinden(t.s);
      if (!t.weg) continue;
      t.t += dt;
      // Erst sammelt sie sich, dann läuft sie, stockt und läuft weiter
      const u = Math.max(0, t.t - 0.9 - t.verz) / 3.4, k = Math.min(1, u < 0.4 ? u * 0.75 : u < 0.6 ? 0.3 + (u - 0.4) * 0.15 : 0.33 + (u - 0.6) * 1.675), n = (t.weg.length - 1) * k, i = Math.min(t.weg.length - 2, Math.floor(n));
      t.tropfen.visible = k < 1; t.spur.visible = k > 0.03;
      t.tropfen.position.lerpVectors(t.weg[i], t.weg[i + 1], n - i);
      t.tropfen.scale.setScalar(Math.min(1, Math.max(0.01, t.t - t.verz) / 0.8)).multiply(v.set(0.8, 1.25, 0.6));
      const a = t.weg[0], len = a.distanceTo(t.tropfen.position);
      t.spur.position.copy(a).lerp(t.tropfen.position, 0.5);
      t.spur.quaternion.setFromUnitVectors(hoch, v.copy(t.tropfen.position).sub(a).normalize());
      t.spur.scale.set(0.8, Math.max(0.1, len / 0.0126), 0.5);
    }
  });

  b.anchor('head', g.head); b.anchor('face', figur.gesicht); b.anchor('body', fig.userData.body);
  b.api('kopf', ((nicken: number, gier = 0, roll = 0, tempo = 1.2) => { Object.assign(kopf, { n: nicken, y: gier, r: roll, tempo }); }) as never);
  b.api('kopfhoerer', ((an: boolean) => { hoerer.visible = an; }) as never);
  b.api('mitsprechen', ((an: boolean) => { mit = an; }) as never);
  b.api('lippen', ((text: string, u: number, pegel: number) => {
    if (text !== zeile) { zeile = text; folge = mundfolge(text); }
    mundBei(folge, u, mund); mund.auf *= 0.35 + 0.65 * pegel; stille = 0;
  }) as never);
  b.api('hand', ((was: typeof hand) => { hand = was; }) as never);
  b.api('zettel', ((an: boolean) => { zettel.visible = an; }) as never);
  b.api('finger', (() => { klopf = 0; }) as never);
  b.api('traene', (() => { for (const t of traenen) { t.t = 0; t.verz = t.s > 0 ? 1.4 : 0; } }) as never);
  b.api('wach', ((an: boolean) => {
    wach = an;
    motion.setFace(wach ? null : 'zu'); hoerer.visible = !wach; mit = false; hand = 'ruhe';
    Object.assign(kopf, wach ? { n: -46, y: 0, r: 0, tempo: 0.7 } : { n: 0, y: 0, r: 0, tempo: 1.2 });
  }) as never);
});

registerProp('gespinst', (b) => {
  /**
   * Tonband, das sich in Jahrzehnten um Mann und Sessel gelegt hat, als Stamm in den Schacht steigt und von dort zu jedem Regal läuft.
   * params: h (Deckenhöhe), ziele (Raumkoordinaten [x, z], an denen es in den Regalen endet)
   */
  const h = b.p('h', 3.1), ziele = b.p<[number, number][]>('ziele', []), rot = deg(b.inst.def.rot ?? 0);
  let s = 41;
  const rnd = (a = 0, c = 1): number => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (c - a); };
  const P = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const dunkel = new Streifen(), hell = new Streifen(), wahl = (): Streifen => (rnd() < 0.3 ? hell : dunkel);

  // Schlingen um Brust und Lehne, jede etwas anders geneigt
  for (let i = 0; i < 17; i++) {
    const y = rnd(0.72, 1.0), nx = rnd(-0.1, 0.1), nz = rnd(-0.1, 0.12), rx = rnd(0.37, 0.4), hinten = rnd(-0.43, -0.39), vorn = rnd(0.1, 0.15), pts: THREE.Vector3[] = [];
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
      const x = Math.sign(c) * Math.abs(c) ** 0.6 * rx * (d > 0 ? 1 - 0.32 * d : 1), z = d > 0 ? vorn * d ** 0.8 : hinten * Math.abs(d) ** 0.5;
      pts.push(P(x, y + nx * x * 2 + nz * z + 0.008 * Math.sin(a * 5 + i), z));
    }
    wahl().band(new THREE.CatmullRomCurve3(pts, true), 72, 0.0085, Math.PI / 2 + rnd(-0.3, 0.3), 0);
  }
  // Unterarme sind an die Lehnen gewickelt
  for (const seite of [-1, 1]) for (let i = 0; i < 9; i++) {
    const z = 0.02 + i * 0.026 + rnd(-0.01, 0.01), pts: THREE.Vector3[] = [], schief = rnd(-0.03, 0.03);
    for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; pts.push(P(seite * 0.32 + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.6 * 0.105, 0.56 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7 * 0.19, z + schief * Math.sin(a))); }
    wahl().band(new THREE.CatmullRomCurve3(pts, true), 40, 0.0085, Math.PI / 2, 0);
  }
  // Stamm: aus Lehne und Schultern in sich verdreht hinauf in den Schacht, wo die große Spule ihn aufwickelt (bandwerk.ts)
  const co = Math.cos(rot), si = Math.sin(rot), ox = b.inst.def.x, oz = b.inst.def.z, { x: SX, z: SZ, r: SR, spuleY } = SCHACHT;
  /** Raumkoordinate in die gedrehte Requisite. */
  const L = (x: number, y: number, z: number): THREE.Vector3 => P((x - ox) * co - (z - oz) * si, y, (x - ox) * si + (z - oz) * co);
  const nabe = L(SX, 0, SZ);
  for (let i = 0; i < 50; i++) {
    const a = rnd(0, Math.PI * 2), r0 = rnd(0.12, 0.3), dreh = rnd(1.6, 3.2);
    const at = (y: number, r: number, w: number, zurNabe: number): THREE.Vector3 => P(Math.cos(a + w) * r + nabe.x * zurNabe, y, -0.33 * (1 - zurNabe) + nabe.z * zurNabe + Math.sin(a + w) * r * (0.55 + 0.45 * zurNabe));
    wahl().band(new THREE.CatmullRomCurve3([
      at(rnd(0.55, 0.9), r0 + 0.05, 0, 0), at(1.12, r0 * 0.8, dreh * 0.2, 0), at(1.6, 0.075 + r0 * 0.18, dreh * 0.4, 0.1), at(2.3, 0.05 + r0 * 0.2, dreh * 0.6, 0.45),
      at(3.2, 0.06 + r0 * 0.25, dreh * 0.8, 0.85), at(spuleY - 0.3, 0.12 + r0 * 0.4, dreh * 0.95, 1), at(spuleY - 0.07, 0.3 + r0 * 0.25, dreh, 1), at(spuleY - 0.045, 0.36, dreh + 0.7, 1),
    ], false, 'centripetal'), 38, 0.0085, rnd(0, 3), rnd(-9, 9));
  }
  // Aus jedem Regal kommt ein Band unter der Decke entlang, um die Rolle am Schachtrand und hinauf auf dieselbe Spule
  if (ziele.length) for (let i = 0; i < 46; i++) {
    const [zx, zz] = ziele[i % ziele.length], x = zx + rnd(-0.15, 0.15), z = zz + rnd(-0.6, 0.6), a = Math.atan2(z - SZ, x - SX) + rnd(-0.12, 0.12), rand = SR - 0.1, weit = Math.hypot(x - SX, z - SZ) - rand;
    const rx = SX + Math.cos(a) * rand, rz = SZ + Math.sin(a) * rand, haengt = Math.min(0.62, rnd(0.05, 0.14) * weit), pts: THREE.Vector3[] = [L(x, rnd(1.6, 2.1), z), L(x, 2.42, z)];
    // Nie tiefer als über Kopfhöhe, sonst liefe man hindurch
    for (const u of [0.15, 0.5, 0.85]) pts.push(L(x + (rx - x) * u, Math.max(2.16, 2.55 + 0.42 * u - haengt * Math.sin(u * Math.PI)), z + (rz - z) * u));
    pts.push(L(rx, h + 0.12, rz), L(SX + Math.cos(a + 0.25) * (rand - 0.12), h + 0.7, SZ + Math.sin(a + 0.25) * (rand - 0.12)), L(SX + Math.cos(a + 0.8) * 0.75, spuleY - 0.12, SZ + Math.sin(a + 0.8) * 0.75), L(SX + Math.cos(a + 1.5) * 0.37, spuleY - 0.03, SZ + Math.sin(a + 1.5) * 0.37));
    wahl().band(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 38, 0.0085, rnd(0, 3), rnd(-7, 7));
  }
  // Was übrig ist, liegt um den Sessel
  for (let i = 0; i < 26; i++) {
    const a = rnd(0, Math.PI * 2), r = rnd(0.42, 0.95), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9, pts: THREE.Vector3[] = [P(Math.cos(a) * 0.36, rnd(0.1, 0.4), Math.sin(a) * 0.36)];
    for (let k = 0; k < 9; k++) pts.push(P(x + rnd(-0.17, 0.17), rnd(0.006, 0.05), z + rnd(-0.17, 0.17)));
    wahl().band(new THREE.CatmullRomCurve3(pts), 60, 0.0085, rnd(0, 3), rnd(-7, 7));
  }
  put(b.group, dunkel.netz(b.m({ color: 'black', roughness: 0.22, metalness: 0.3, grime: 0.6, doubleSided: true } as never)));
  put(b.group, hell.netz(b.m({ color: 'brown', roughness: 0.25, metalness: 0.3, grime: 0.6, doubleSided: true } as never)));
});
