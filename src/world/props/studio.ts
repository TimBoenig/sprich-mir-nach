import * as THREE from 'three';
import { ball, capsule, cyl, disc, label, part, put, rbox, torus } from '../build/shapes';
import { registerProp, type PropBuild } from './registry';
import { talkIndicator } from './talk';
import { createGestalt, type GestaltRig, type GestaltVariant, type Wer } from '../style/gestalten';
import type { Zubehoer } from '../style/zubehoer';
import { gastFuer, type Figur } from '../style/figur';
import { createGestaltMotion, type GestaltFace } from '../style/gestaltMotion';
import { createMitbringsel } from '../style/mitbringsel';
import type { Mitbringsel } from '../style/stehen';
import type { Gangart } from '../style/gang';
import { createSchauspiel } from '../style/spiel';
import { createTraenen } from '../style/traenen';
import { tr } from '../../i18n/lang';
import { openScreenView } from './screenView';

/** Studiotechnik und die Rohlinge. */

const deg = THREE.MathUtils.degToRad;

function useEvent(b: PropBuild, kind: string, prompt: string | null): void {
  if (!prompt) return;
  let text: string | null = prompt;
  b.interact({ id: b.id, kind, object: b.group, enabled: true, prompt: () => text, use: () => {} });
  b.api('setPrompt', ((t: string | null) => { text = t; }) as never);
}

registerProp('akustik', (b) => {
  // Keilschaum an der Wand: Platten mit drei Rippen, abwechselnd stehend und liegend, je Farbe ein Netz. params: w, h, tile, color, color2
  const w = b.p('w', 2), h = b.p('h', 1.5), t = b.p('tile', 0.3), RIPPEN = 3, SOCKEL = 0.02, TIEFE = 0.07;
  const nx = Math.max(1, Math.round(w / t)), ny = Math.max(1, Math.round(h / t)), fw = w / nx, fh = h / ny;
  const punkte: [number[], number[]] = [[], []];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const alt = (i + j) % 2, ziel = punkte[alt], cx = -w / 2 + (i + 0.5) * fw, cy = -h / 2 + (j + 0.5) * fh;
    const lang = (alt ? fw : fh) / 2 - 0.004, quer = (alt ? fh : fw) - 0.008;
    // u läuft quer zu den Rippen, v entlang; liegende Platten sind um 90 Grad gedreht
    const p = (u: number, v: number, z: number): number[] => (alt ? [cx - v, cy + u, z] : [cx + u, cy + v, z]);
    const viereck = (a: number[], c: number[], d: number[], e: number[]): void => { ziel.push(...a, ...c, ...d, ...a, ...d, ...e); };
    for (let k = 0; k < RIPPEN; k++) {
      const u0 = -quer / 2 + (k * quer) / RIPPEN, u1 = u0 + quer / RIPPEN, um = (u0 + u1) / 2;
      viereck(p(u0, -lang, SOCKEL), p(um, -lang, TIEFE), p(um, lang, TIEFE), p(u0, lang, SOCKEL));
      viereck(p(um, -lang, TIEFE), p(u1, -lang, SOCKEL), p(u1, lang, SOCKEL), p(um, lang, TIEFE));
      ziel.push(...p(u0, -lang, SOCKEL), ...p(u1, -lang, SOCKEL), ...p(um, -lang, TIEFE), ...p(u1, lang, SOCKEL), ...p(u0, lang, SOCKEL), ...p(um, lang, TIEFE));
    }
  }
  punkte.forEach((pos, k) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    geo.computeVertexNormals();
    const m = put(b.group, new THREE.Mesh(geo, b.m({ color: k ? b.p('color2', 'tinte') : b.p('color', 'petrol'), roughness: 1, grime: 1.2 })));
    m.userData.ownGeometry = true; m.receiveShadow = true;
  });
  put(b.group, rbox(w + 0.03, h + 0.03, SOCKEL, b.m({ color: 'black' }), 0), 0, 0, SOCKEL / 2 - 0.004);
});

/** Fotokamera auf Dreibein. */
export function buildCamera(b: PropBuild, parent: THREE.Object3D): THREE.Object3D {
  // Dreibein: Füße außen am Boden, Spitzen unter dem Gehäuse zusammen (vorher standen die Beine umgekehrt).
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const foot = new THREE.Vector3(Math.sin(a) * 0.26, 0, Math.cos(a) * 0.26);
    const top = new THREE.Vector3(Math.sin(a) * 0.03, 1.25, Math.cos(a) * 0.03);
    const dir = new THREE.Vector3().subVectors(top, foot);
    const leg = put(parent, cyl(0.016, 0.02, dir.length(), b.m('wood'), 6), (foot.x + top.x) / 2, (foot.y + top.y) / 2, (foot.z + top.z) / 2);
    leg.quaternion.setFromUnitVectors(up, dir.normalize());
  }
  put(parent, rbox(0.3, 0.22, 0.24, b.m({ color: 'ink' }), 0.03), 0, 1.36, 0);
  put(parent, cyl(0.075, 0.085, 0.14, b.m('metal'), 14), 0, 1.36, 0.18, Math.PI / 2);
  put(parent, disc(0.06, b.m({ color: 'sky' }), 14), 0, 1.36, 0.252);
  put(parent, rbox(0.1, 0.05, 0.08, b.m({ color: 'sun' }), 0.015), 0.07, 1.49, 0);
  const lens = new THREE.Object3D(); put(parent, lens, 0, 1.36, 0.26);
  return lens;
}

registerProp('kamera', (b) => { b.anchor('lens', buildCamera(b, b.group)); b.collide(0.5, 0.5, 1.5); });

registerProp('softbox', (b) => {
  put(b.group, cyl(0.2, 0.22, 0.03, b.m('metal'), 12), 0, 0.015, 0);
  put(b.group, cyl(0.016, 0.016, 1.7, b.m('metal'), 6), 0, 0.86, 0);
  const head = put(b.group, new THREE.Group(), 0, 1.75, 0, deg(b.p('tilt', 12)));
  put(head, rbox(0.7, 0.7, 0.25, b.m({ color: 'ink' }), 0.04));
  const face = put(head, part('face'), 0, 0, 0.13);
  const glow = { on: b.glow('paper'), off: b.m({ color: 'cream' }) };
  const pane = put(face, rbox(0.62, 0.62, 0.02, b.p('on', true) ? glow.on : glow.off, 0.01));
  b.api('setOn', ((on: boolean) => { pane.material = on ? glow.on : glow.off; }) as never);
  b.anchor('light', face);
  b.collide(0.45, 0.45, 2.1);
});

registerProp('hintergrund', (b) => {
  // Fotohintergrund: aufgehängte Papierbahn, die auf den Boden ausläuft.
  const w = b.p('w', 3), h = b.p('h', 2.4), col = b.m({ color: b.p('color', 'sky') });
  put(b.group, rbox(w, h, 0.03, col, 0.01), 0, h / 2, 0);
  put(b.group, rbox(w, 0.02, 1.6, col, 0.008), 0, 0.01, 0.8);
  put(b.group, cyl(0.04, 0.04, w + 0.3, b.m('metal'), 8), 0, h + 0.02, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) put(b.group, cyl(0.02, 0.02, h + 0.05, b.m('metal'), 6), s * (w / 2 + 0.12), (h + 0.05) / 2, 0);
  b.collide(w + 0.3, 0.1, h);
});

registerProp('rohling', (b) => {
  /**
   * Die Rohlinge: Gäste von 1979. Bei wenig Verfall gewöhnliche Leute in Sonntagskleidung, danach leer, grau und verdreckt.
   * Gebaut in src/world/style/gestalten.ts und figur.ts, bewegt von gestaltMotion.ts.
   * Parameter: scale, pose ('stehen' | 'sitzen' | Name aus POSES), variant ('gast' | 'verhuellt'), wer (einer der Gäste aus `GAESTE` | 'margit' | 'kopie' | 'lauscher' | 'morgenroth' | eines der `WESEN`; ohne Angabe ein Gast nach der ID, siehe `gastFuer`), color (die Kopie des Spielers),
   * zustand ('heil' | 'leer': unabhängig vom Verfall des Hauses), wie (ID einer Figur, der sie gleicht), hat ('becher' | 'heft': in der linken Hand, nur Gäste im Stehen), eigen (steht auf ihre eigene Art; Gäste immer, siehe `eigenart`), solid.
   * anchors.head: Kopf, anchors.face: Punkt vor dem Gesicht, anchors.body: Körper.
   * api: setHead(yaw, pitch, roll in Grad), setArms(links, rechts in Grad), lookAt(x, z, limit, pitch), setPose(name | null, Dauer), releaseHead(),
   * setFace('zu' | 'offen' | 'schrei' | 'laecheln' | null), setHang(Deckenhöhe | null), setGang('gehen' | 'schleppen' | 'rennen' | 'kriechen' | null), setGeste('uhr' | 'kragen' | 'winken' | 'gruss' | 'kinn' | 'mahnen' | 'klatschen', Dauer).
   * lippen(Text | null, Stelle, Pegel): je Bild, solange die Figur spricht (macht voiceSource.ts bei Zeilen aus dem Skript von selbst).
   * moment(Name | null): eine Regung aus `SPIEL` ohne Worte (nur Margit), zeile/stelle: ihre Sätze, ruft voiceSource.ts.
   * setZustand('heil' | 'leer' | null). Margit: maske(an) setzt ihr die Gipsmaske auf. Lauscher: horche(x, z) dreht die Trichter zu einem Weltpunkt.
   * Wird die Requisite um weniger als 1,7 m versetzt, läuft der Körper sichtbar nach.
   */
  const pose = b.p<string>('pose', 'stehen');
  const sit = pose === 'sitzen', zustand = b.p<string | null>('zustand', null);
  const scale = b.p('scale', 1);
  let hash = 7;
  const name = b.p('wie', b.id); // `wie`: dieselbe Person wie eine andere Requisite
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 100003;
  // `color` heißt seit der ersten Fassung: Das ist die Kopie des Spielers
  const wer = b.p<Wer | undefined>('wer', b.p('bare', false) || b.p<string | null>('color', null) ? 'kopie' : gastFuer(name));
  const fig = createGestalt(b.ctx.style.materials, {
    variant: b.p<GestaltVariant>('variant', 'gast'), wer, sit, height: 1.8 * scale, seed: (hash % 1000) / 1000, number: wer === 'kopie' ? 417 : wer === 'margit' ? 416 : 100 + (hash % 880),
  });
  fig.userData.keep = true; // nicht zu einem Stück verschmelzen, die Gelenke bewegen sich
  b.group.add(fig);
  const hat = b.p<Mitbringsel | undefined>('hat', undefined);
  if (hat) (fig.userData.rig as GestaltRig).handL.add(createMitbringsel(hat, (color) => b.m({ color, roughness: 0.6 } as never)));
  const motion = createGestaltMotion(fig, { seed: ((hash * 7) % 1000) / 1000, sit, id: b.id, eigen: b.p<boolean | undefined>('eigen', undefined), hat });
  if (!sit && pose !== 'stehen') motion.setPose(pose);
  const zub = fig.userData.zubehoer as Zubehoer | undefined;
  // Margit spielt ihre Sätze (style/spiel.ts)
  const traenen = wer === 'margit' ? createTraenen(fig.userData.head as THREE.Object3D, fig.userData.figur as Figur, b.m({ color: 'white', roughness: 0.05, grime: 0, opacity: 0.75 } as never)) : null;
  const spiel = traenen ? createSchauspiel('margit', motion, () => traenen.start()) : null;
  if (spiel) {
    b.api('zeile', ((id: string | null, text?: string) => spiel.zeile(id, text)) as never);
    b.api('stelle', ((_text: string, u: number) => spiel.stelle(u)) as never);
    b.api('moment', ((name: string | null) => spiel.moment(name)) as never);
  }
  const dir = new THREE.Vector3(), pos = new THREE.Vector3();
  const sense = { camPos: pos, camDir: dir, eyesClosed: false, liveliness: 0, stimme: 0 };
  b.onUpdate((dt, time) => {
    if (!b.group.visible) return;
    const cam = b.ctx.camera;
    cam.getWorldPosition(pos); cam.getWorldDirection(dir);
    sense.eyesClosed = b.ctx.eyesClosed; sense.stimme = b.ctx.stimme ?? 0;
    const decay = (b.ctx.style as { decay?: number }).decay ?? 0;
    sense.liveliness = zustand ? (zustand === 'leer' ? 1 : 0) : THREE.MathUtils.clamp((decay - 0.1) / 0.5, 0, 1);
    spiel?.update(dt);
    motion.update(dt, time, sense);
    traenen?.update(dt);
    zub?.update?.(dt, time, motion.leer, pos);
  });
  for (const [name, fn] of Object.entries(zub?.api ?? {})) b.api(name, fn as never);
  b.api('setZustand', ((z: 'heil' | 'leer' | null) => motion.setZustand(z)) as never);
  b.anchor('head', fig.userData.head); b.anchor('face', fig.userData.face); b.anchor('body', fig.userData.body);
  b.api('setHead', ((yawDeg: number, pitchDeg = 0, rollDeg = 0) => { motion.setHead(deg(yawDeg), deg(pitchDeg), deg(rollDeg)); }) as never);
  /** Womit ein Gast beschäftigt ist (Gier, Nicken in Grad): Dorthin sieht er, blickt aber auf, wenn man kommt. Gibt den Kopf frei. */
  b.api('setInteresse', ((yawDeg: number, pitchDeg = 0) => { motion.releaseHead(); motion.setInteresse([deg(yawDeg), deg(pitchDeg)]); }) as never);
  b.api('releaseHead', (() => motion.releaseHead()) as never);
  b.api('setArms', ((leftDeg: number, rightDeg: number) => { motion.setArms(deg(leftDeg), deg(rightDeg)); }) as never);
  b.api('setFace', ((f: GestaltFace | null) => motion.setFace(f)) as never);
  b.api('setHang', ((h: number | null) => motion.setHang(h)) as never);
  b.api('setPose', ((name: string | null, seconds?: number) => motion.setPose(name, seconds)) as never);
  b.api('setGang', ((art: Gangart | null) => motion.setGang(art)) as never);
  b.api('setGeste', ((name: string, seconds?: number) => motion.setGeste(name, seconds)) as never);
  b.api('lippen', ((text: string | null, u: number, pegel: number) => motion.lippen(text, u, pegel)) as never);
  /** Kopf dreht sich zu einem Weltpunkt (nur um die Hochachse, höchstens limit Grad). */
  b.api('lookAt', ((x: number, z: number, limit = 80, pitch = 0, roll = 0) => {
    const p = new THREE.Vector3(); b.group.getWorldPosition(p);
    const world = Math.atan2(x - p.x, z - p.z) - b.group.rotation.y;
    motion.setHead(THREE.MathUtils.clamp(Math.atan2(Math.sin(world), Math.cos(world)), -deg(limit), deg(limit)), deg(pitch), deg(roll));
  }) as never);
  if (b.p('solid', true)) b.collide(0.46 * scale, 0.4 * scale, (sit ? 1.5 : 1.9) * scale);
});

registerProp('spiegelmarke', (b) => {
  // Bodenmarkierung „Hier stehen“
  put(b.group, cyl(0.32, 0.32, 0.008, b.m({ color: 'sun' }), 22), 0, 0.004, 0);
  for (const s of [-1, 1]) put(b.group, rbox(0.09, 0.01, 0.22, b.m({ color: 'ink' }), 0.004), s * 0.09, 0.008, 0, 0, s * deg(-8));
});

registerProp('text', (b) => {
  // Reine Schrift an Wand oder Boden, ohne Rahmen.
  const t = put(b.group, b.sign(b.p('text', ''), { width: b.p('w', 1), aspect: b.p('aspect', 5), bg: b.p('bg', '#FFF4DC'), fg: b.p('fg', '#5A4636') }), 0, 0, 0.006);
  b.anchor('text', t);
  b.api('setText', ((s: string) => t.userData.setText(s)) as never);
});
