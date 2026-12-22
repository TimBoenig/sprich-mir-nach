import * as THREE from 'three';
import { ball, capsule, cyl, disc, label, part, put, rbox, torus } from '../build/shapes';
import { registerProp, type PropBuild } from './registry';
import { talkIndicator } from './talk';
import { createGestalt, type GestaltVariant, type Wer } from '../style/gestalten';
import type { Zubehoer } from '../style/zubehoer';
import { createGestaltMotion, type GestaltFace } from '../style/gestaltMotion';
import type { Gangart } from '../style/gang';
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

registerProp('tonband', (b) => {
  // Tonbandmaschine auf Unterschrank. Spulen drehen sich mit api.run(true).
  const h = b.p('h', 0.8);
  put(b.group, rbox(0.7, h, 0.5, b.m('wood'), 0.02), 0, h / 2, 0);
  const deck = put(b.group, new THREE.Group(), 0, h + 0.2, -0.05, deg(-65));
  put(deck, rbox(0.62, 0.5, 0.12, b.m({ color: 'cream' }), 0.02));
  const reels: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const reel = put(deck, part('spule'), s * 0.16, 0.08, 0.07);
    put(reel, cyl(0.125, 0.125, 0.012, b.m({ color: 'paper' }), 18), 0, 0, 0, Math.PI / 2);
    put(reel, cyl(0.09, 0.09, 0.016, b.m({ color: 'wood' }), 16), 0, 0, 0, Math.PI / 2);
    put(reel, cyl(0.03, 0.03, 0.03, b.m('metal'), 8), 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; put(reel, cyl(0.022, 0.022, 0.02, b.m({ color: 'ink' }), 8), Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0, Math.PI / 2); }
    reels.push(reel);
  }
  for (let i = 0; i < 5; i++) put(deck, rbox(0.06, 0.035, 0.03, b.m({ color: i === 2 ? 'orange' : 'sun' }), 0.01), -0.2 + i * 0.1, -0.17, 0.07);
  const lampMat = { off: b.m({ color: 'ink' }), on: b.glow('coral') };
  const lampHolder = put(deck, part('lampe'), 0.25, -0.05, 0.065);
  const lamp = put(lampHolder, ball(0.02, lampMat.off, 8));
  let speed = 0, target = b.p('running', false) ? 1 : 0;
  b.onUpdate((dt) => {
    speed += (target - speed) * Math.min(1, dt * 3);
    if (Math.abs(speed) < 0.001) return;
    reels[0].rotation.z -= dt * 3.2 * speed; reels[1].rotation.z -= dt * 2.3 * speed;
  });
  b.api('run', ((on: boolean, factor = 1) => { target = on ? factor : 0; lamp.material = on ? lampMat.on : lampMat.off; }) as never);
  const speaker = new THREE.Object3D(); put(b.group, speaker, 0, h + 0.2, 0.1);
  b.anchor('speaker', speaker);
  b.collide(0.7, 0.5, h + 0.45);
  useEvent(b, 'tonband', b.p('prompt', null as string | null));
});

registerProp('monitor', (b) => {
  // Röhrenmonitor. anchors.screen ist die Bildfläche: api.setText für Schrift, api.setTexture z. B. für das Webcam-Bild.
  const s = b.p('size', 1), stand = b.p('stand', 0);
  if (stand > 0) {
    put(b.group, cyl(0.03, 0.03, stand, b.m('metal'), 8), 0, stand / 2, 0);
    put(b.group, cyl(0.22, 0.25, 0.03, b.m('metal'), 14), 0, 0.015, 0);
    put(b.group, rbox(0.4, 0.03, 0.36, b.m('metal'), 0.01), 0, stand, 0);
    b.collide(0.5, 0.5, stand + 0.45 * s);
  }
  const y = stand + 0.21 * s + (stand > 0 ? 0.015 : 0);
  put(b.group, rbox(0.52 * s, 0.42 * s, 0.4 * s, b.m({ color: b.p('color', 'cream') }), 0.045), 0, y, 0);
  put(b.group, rbox(0.3 * s, 0.26 * s, 0.2 * s, b.m({ color: b.p('color', 'cream') }), 0.04), 0, y, -0.26 * s);
  put(b.group, rbox(0.42 * s, 0.33 * s, 0.02, b.m({ color: 'ink' }), 0.02), 0, y + 0.015 * s, 0.195 * s);
  // Rahmenleiste, Drehknöpfe, Lüftungsschlitze
  for (let i = 0; i < 3; i++) put(b.group, cyl(0.011 * s, 0.011 * s, 0.014, b.m({ color: 'black' }), 8), (0.1 + i * 0.05) * s, y - 0.185 * s, 0.203 * s, Math.PI / 2);
  put(b.group, rbox(0.13 * s, 0.012 * s, 0.004, b.m('metal'), 0), -0.13 * s, y - 0.185 * s, 0.201 * s);
  for (let i = 0; i < 5; i++) put(b.group, rbox(0.3 * s, 0.006, 0.012, b.m({ color: 'black' }), 0), 0, y + 0.212 * s, (-0.1 + i * 0.04) * s);
  const screen = b.screen(b.p('text', ''), { width: 0.38 * s, aspect: 1.3, bg: b.p('bg', '#1b2b2a'), fg: b.p('fg', '#a8e6cf') });
  put(b.group, screen, 0, y + 0.015 * s, 0.2 * s + 0.012);
  screen.visible = b.p('on', true);
  b.anchor('screen', screen);
  b.api('setText', ((t: string) => screen.userData.setText(t)) as never);
  b.api('setColors', ((bg: string, fg: string) => screen.userData.setColors(bg, fg)) as never);
  b.api('setOn', ((on: boolean) => { screen.visible = on; }) as never);
  b.api('setTexture', ((tex: THREE.Texture | null) => {
    const mat = screen.material as THREE.MeshBasicMaterial;
    // Das Röhrenbild des Stils (makeScreen) liest die Textur aus seiner Uniform, nicht aus `map`
    const slot = (mat as unknown as THREE.ShaderMaterial).uniforms?.tMap as { value: THREE.Texture | null } | undefined;
    screen.userData.ownMap ??= slot ? slot.value : mat.map;
    const next: THREE.Texture | null = tex ?? screen.userData.ownMap ?? null;
    if (slot) { slot.value = next; return; }
    mat.map = next;
    mat.needsUpdate = true;
  }) as never);
  // E am Bildschirm: nah heran (screenView.ts). Hat die Story einen eigenen Prompt gesetzt, hat der Vorrang.
  let storyText: string | null | undefined = b.p('prompt', undefined as string | null | undefined);
  b.interact({
    id: b.id, kind: 'monitor', object: b.group, enabled: true,
    prompt: () => (!screen.visible ? null : storyText !== undefined ? storyText : tr('Genauer ansehen')),
    use: () => { if (storyText === undefined) openScreenView(screen); },
  });
  b.api('setPrompt', ((t: string | null) => { storyText = t; }) as never);
});

registerProp('lautsprecher', (b) => {
  const s = b.p('size', 1);
  put(b.group, rbox(0.3 * s, 0.46 * s, 0.24 * s, b.m('wood'), 0.02), 0, 0.23 * s, 0);
  put(b.group, rbox(0.25 * s, 0.4 * s, 0.01, b.m({ color: 'ink' }), 0.004), 0, 0.23 * s, 0.122 * s);
  const woofer = put(b.group, disc(0.09 * s, b.m({ color: 'lilac' }), 14), 0, 0.17 * s, 0.13 * s);
  const tweeter = put(b.group, disc(0.04 * s, b.m({ color: 'lilac' }), 10), 0, 0.35 * s, 0.13 * s);
  const sp = new THREE.Object3D(); put(b.group, sp, 0, 0.23 * s, 0.14 * s);
  b.anchor('speaker', sp);
  talkIndicator(b, { x: 0, y: 0.17 * s, z: 0.13 * s, radius: 0.105 * s, cones: [woofer, tweeter], led: [0.09 * s, 0.25 * s, 0] });
});

registerProp('mischpult', (b) => {
  // Regiepult: geneigte Platte mit Reglerzügen, darüber eine Brücke mit Zeigerinstrumenten und Lämpchen
  const w = b.p('w', 1.6), wood = b.m('wood'), face = b.m({ color: 'cream', roughness: 0.35, grime: 1 } as never), ink = b.m({ color: 'black', roughness: 0.4 } as never), metal = b.m('metal');
  for (const s of [-1, 1]) { put(b.group, rbox(0.05, 0.9, 0.78, wood, 0.01), s * (w / 2 + 0.025), 0.45, 0); }
  put(b.group, rbox(w, 0.62, 0.5, wood, 0), 0, 0.36, -0.08);
  const top = put(b.group, new THREE.Group(), 0, 0.78, 0.0, deg(-14));
  put(top, rbox(w, 0.08, 0.72, face, 0.01));
  put(top, rbox(w, 0.03, 0.06, wood, 0), 0, 0.03, 0.36);
  const n = Math.floor((w - 0.16) / 0.075), caps = ['orange', 'sun', 'petrol', 'cream'];
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.1 + i * ((w - 0.2) / Math.max(1, n - 1));
    put(top, rbox(0.01, 0.004, 0.22, ink, 0), x, 0.042, 0.19);
    put(top, rbox(0.032, 0.026, 0.045, b.m({ color: caps[i % 8 === 0 ? 0 : 3 - (i >> 2) % 2 * 2], roughness: 0.4 } as never), 0), x, 0.054, 0.11 + ((i * 37) % 16) / 100);
    for (let k = 0; k < 3; k++) { put(top, cyl(0.013, 0.016, 0.022, k === 1 ? b.m({ color: 'orange' }) : ink, 8), x, 0.052, 0.02 - k * 0.075); put(top, rbox(0.003, 0.004, 0.012, b.m({ color: 'paper' }), 0), x + Math.sin(i * 1.7 + k) * 0.006, 0.064, 0.02 - k * 0.075 + Math.cos(i * 1.7 + k) * 0.006); }
    if (i % 4 === 3) put(top, rbox(0.002, 0.004, 0.62, metal, 0), x + 0.036, 0.041, 0.0);
  }
  // Brücke mit VU-Metern
  const bridge = put(b.group, new THREE.Group(), 0, 1.0, -0.33, deg(-18));
  put(bridge, rbox(w, 0.26, 0.1, wood, 0.01)); put(bridge, rbox(w - 0.06, 0.2, 0.012, ink, 0), 0, 0, 0.052);
  const m = Math.max(3, Math.floor(w / 0.24));
  for (let i = 0; i < m; i++) {
    const x = -w / 2 + 0.14 + i * ((w - 0.28) / (m - 1));
    put(bridge, rbox(0.15, 0.1, 0.008, b.m({ color: 'sun', emissive: 'sun', emissiveIntensity: 0.25 } as never), 0), x, 0.02, 0.06);
    put(bridge, rbox(0.003, 0.07, 0.003, ink, 0), x + 0.015, 0.02, 0.066, 0, 0, -0.5 + ((i * 53) % 10) / 12);
    put(bridge, ball(0.008, b.m({ color: i === 1 ? 'coral' : 'mint', emissive: i === 1 ? 'coral' : 'mint', emissiveIntensity: 0.8 }), 6), x, -0.06, 0.06);
  }
  put(b.group, rbox(0.21, 0.004, 0.29, b.m({ color: 'paper' }), 0), w * 0.28, 0.875, 0.12, deg(-14), 0.2, 0); // Ablaufplan
  b.collide(w, 0.75, 0.95);
});

registerProp('akustik', (b) => {
  // Schallschluck-Platten an der Wand
  const w = b.p('w', 2), h = b.p('h', 1.5), t = b.p('tile', 0.3);
  const nx = Math.max(1, Math.round(w / t)), ny = Math.max(1, Math.round(h / t));
  const a = b.m({ color: b.p('color', 'lilac') }), c = b.m({ color: b.p('color2', 'sky') });
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const alt = (i + j) % 2 === 0;
    put(b.group, rbox(w / nx - 0.015, h / ny - 0.015, alt ? 0.07 : 0.04, alt ? a : c, 0.02), -w / 2 + (i + 0.5) * (w / nx), -h / 2 + (j + 0.5) * (h / ny), alt ? 0.035 : 0.02);
  }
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
   * Parameter: scale, pose ('stehen' | 'sitzen' | Name aus POSES), variant ('gast' | 'verhuellt'), wer ('herr' | 'dame' | 'margit' | 'kopie' | 'lauscher' | 'morgenroth'), color (die Kopie des Spielers),
   * zustand ('heil' | 'leer': unabhängig vom Verfall des Hauses), solid.
   * anchors.head: Kopf, anchors.face: Punkt vor dem Gesicht, anchors.body: Körper.
   * api: setHead(yaw, pitch, roll in Grad), setArms(links, rechts in Grad), lookAt(x, z, limit, pitch), setPose(name | null, Dauer), releaseHead(),
   * setFace('zu' | 'offen' | 'schrei' | null), setHang(Deckenhöhe | null), setGang('gehen' | 'schleppen' | 'rennen' | 'kriechen' | null), setGeste('uhr' | 'kragen' | 'winken' | 'gruss' | 'kinn' | 'mahnen').
   * setZustand('heil' | 'leer' | null). Margit: maske(an) setzt ihr die Gipsmaske auf. Lauscher: horche(x, z) dreht die Trichter zu einem Weltpunkt.
   * Wird die Requisite um weniger als 1,7 m versetzt, läuft der Körper sichtbar nach.
   */
  const pose = b.p<string>('pose', 'stehen');
  const sit = pose === 'sitzen', zustand = b.p<string | null>('zustand', null);
  const scale = b.p('scale', 1);
  let hash = 7;
  for (let i = 0; i < b.id.length; i++) hash = (hash * 31 + b.id.charCodeAt(i)) % 100003;
  // `color` heißt seit der ersten Fassung: Das ist die Kopie des Spielers
  const wer = b.p<Wer | undefined>('wer', b.p('bare', false) || b.p<string | null>('color', null) ? 'kopie' : undefined);
  const fig = createGestalt(b.ctx.style.materials, {
    variant: b.p<GestaltVariant>('variant', 'gast'), wer, sit, height: 1.8 * scale, seed: (hash % 1000) / 1000, number: wer === 'kopie' ? 417 : wer === 'margit' ? 416 : 100 + (hash % 880),
  });
  fig.userData.keep = true; // nicht zu einem Stück verschmelzen, die Gelenke bewegen sich
  b.group.add(fig);
  const motion = createGestaltMotion(fig, { seed: ((hash * 7) % 1000) / 1000, sit, id: b.id });
  if (!sit && pose !== 'stehen') motion.setPose(pose);
  const zub = fig.userData.zubehoer as Zubehoer | undefined;
  const dir = new THREE.Vector3(), pos = new THREE.Vector3();
  const sense = { camPos: pos, camDir: dir, eyesClosed: false, liveliness: 0 };
  b.onUpdate((dt, time) => {
    if (!b.group.visible) return;
    const cam = b.ctx.camera;
    cam.getWorldPosition(pos); cam.getWorldDirection(dir);
    sense.eyesClosed = b.ctx.eyesClosed;
    const decay = (b.ctx.style as { decay?: number }).decay ?? 0;
    sense.liveliness = zustand ? (zustand === 'leer' ? 1 : 0) : THREE.MathUtils.clamp((decay - 0.1) / 0.5, 0, 1);
    motion.update(dt, time, sense);
    zub?.update?.(dt, time, motion.leer);
  });
  for (const [name, fn] of Object.entries(zub?.api ?? {})) b.api(name, fn as never);
  b.api('setZustand', ((z: 'heil' | 'leer' | null) => motion.setZustand(z)) as never);
  b.anchor('head', fig.userData.head); b.anchor('face', fig.userData.face); b.anchor('body', fig.userData.body);
  b.api('setHead', ((yawDeg: number, pitchDeg = 0, rollDeg = 0) => { motion.setHead(deg(yawDeg), deg(pitchDeg), deg(rollDeg)); }) as never);
  b.api('releaseHead', (() => motion.releaseHead()) as never);
  b.api('setArms', ((leftDeg: number, rightDeg: number) => { motion.setArms(deg(leftDeg), deg(rightDeg)); }) as never);
  b.api('setFace', ((f: GestaltFace | null) => motion.setFace(f)) as never);
  b.api('setHang', ((h: number | null) => motion.setHang(h)) as never);
  b.api('setPose', ((name: string | null, seconds?: number) => motion.setPose(name, seconds)) as never);
  b.api('setGang', ((art: Gangart | null) => motion.setGang(art)) as never);
  b.api('setGeste', ((name: string) => motion.setGeste(name)) as never);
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
