/**
 * Requisiten der Easter Eggs. Gebaut wie alle Requisiten der Welt (src/world/props), aber hier
 * registriert, damit die Raumdaten unberührt bleiben. Bedienung macht src/eggs/index.ts über ctx.interaction.
 */
import * as THREE from 'three';
import { ball, cyl, part, put, rbox, torus } from '../world/build/shapes';
import { registerProp } from '../world/props/registry';
import { PALETTE_KEYS } from '../world/style/palette';
import { et } from './lines';

const deg = THREE.MathUtils.degToRad;

registerProp('egg_sonni', (b) => {
  // Sonni: Aufziehfigur aus „Guten Morgen mit Juna“. Gelbe Sonne mit Strahlen, Gesicht, Zugschnur am Rücken.
  const g = put(b.group, part('sonni'), 0, 0, 0);
  const body = put(g, ball(0.075, b.m({ color: 'sun' }), 14), 0, 0.1, 0);
  body.scale.set(1, 1, 0.75);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    put(g, cyl(0.004, 0.018, 0.045, b.m({ color: 'orange' }), 5), Math.cos(a) * 0.095, 0.1 + Math.sin(a) * 0.095, 0, 0, 0, a - Math.PI / 2);
  }
  for (const s of [-1, 1]) put(g, ball(0.011, b.m({ color: 'ink' }), 6), s * 0.026, 0.115, 0.055);
  put(g, torus(0.022, 0.005, b.m({ color: 'ink' })), 0, 0.085, 0.052, 0, 0, Math.PI).scale.y = 0.6;
  for (const s of [-1, 1]) put(g, ball(0.013, b.m({ color: 'orange' }), 6), s * 0.05, 0.09, 0.05).scale.z = 0.4;
  // Füßchen und Zugschnur
  for (const s of [-1, 1]) put(g, ball(0.022, b.m({ color: 'orange' }), 8), s * 0.03, 0.022, 0.01).scale.y = 0.6;
  put(g, cyl(0.002, 0.002, 0.05, b.m({ color: 'paper' }), 4), 0.0, 0.09, -0.07, deg(70));
  put(g, ball(0.008, b.m({ color: 'paper' }), 6), 0, 0.075, -0.115);
  const sit = b.p('sit', 0);
  let wob = Math.random() * 6;
  b.onUpdate((dt) => { wob += dt; g.rotation.z = Math.sin(wob * 1.3) * 0.04; g.position.y = sit; });
  b.api('wiggle', (() => { wob = 0; }) as never);
});

registerProp('egg_telespiel', (b) => {
  // Fernsehwagen mit kleinem Röhrenfernseher und Telespiel-Konsole (zwei Drehregler an Kabeln).
  const h = 0.55;
  put(b.group, rbox(0.62, h, 0.46, b.m('wood'), 0.02), 0, h / 2, 0);
  put(b.group, rbox(0.56, 0.02, 0.4, b.m({ color: 'ink' }), 0), 0, 0.2, 0.02);
  for (const x of [-0.26, 0.26]) for (const z of [-0.18, 0.18]) put(b.group, cyl(0.025, 0.025, 0.03, b.m('metal'), 8), x, 0.015, z);
  // Fernseher
  const ty = h + 0.2;
  put(b.group, rbox(0.5, 0.4, 0.38, b.m({ color: 'orange' }), 0.05), 0, ty, -0.02);
  put(b.group, rbox(0.3, 0.26, 0.16, b.m({ color: 'orange' }), 0.04), 0, ty, -0.24);
  put(b.group, rbox(0.38, 0.3, 0.02, b.m({ color: 'ink' }), 0.02), -0.04, ty + 0.01, 0.17);
  for (const y of [0.06, -0.05]) put(b.group, cyl(0.016, 0.016, 0.02, b.m({ color: 'cream' }), 8), 0.19, ty + y, 0.175, Math.PI / 2);
  const screen = b.screen(b.p('text', et('pong.title')), { width: 0.34, aspect: 1.3, bg: '#0b1210', fg: '#a8e6cf' });
  put(b.group, screen, -0.04, ty + 0.01, 0.182);
  b.anchor('screen', screen);
  b.api('setText', ((t: string) => screen.userData.setText?.(t)) as never);
  b.api('setColors', ((bg: string, fg: string) => screen.userData.setColors?.(bg, fg)) as never);
  // Konsole im Fach, Regler davor
  put(b.group, rbox(0.3, 0.06, 0.18, b.m({ color: 'cream' }), 0.015), 0, 0.24, 0.06);
  put(b.group, rbox(0.26, 0.012, 0.04, b.m('wood'), 0.004), 0, 0.272, 0.1);
  for (const s of [-1, 1]) {
    put(b.group, rbox(0.06, 0.04, 0.09, b.m({ color: 'cream' }), 0.012), s * 0.18, h + 0.02, 0.17);
    put(b.group, cyl(0.016, 0.016, 0.02, b.m({ color: 'ink' }), 8), s * 0.18, h + 0.05, 0.17);
  }
  b.collide(0.62, 0.46, h + 0.42);
});

registerProp('egg_fotoautomat', (b) => {
  // Fotoautomat mit Vorhang, Bildschlitz und Leuchtschild. Vorne = +Z.
  const w = 0.95, d = 0.95, h = 2.0;
  const body = b.m({ color: 'petrol' });
  put(b.group, rbox(w, h, 0.05, body, 0.01), 0, h / 2, -d / 2 + 0.025);
  for (const s of [-1, 1]) put(b.group, rbox(0.05, h, d, body, 0.01), s * (w / 2 - 0.025), h / 2, 0);
  put(b.group, rbox(w, 0.06, d, body, 0.01), 0, h - 0.03, 0);
  put(b.group, rbox(w + 0.04, 0.32, 0.06, body, 0.02), 0, h + 0.13, d / 2 - 0.03);
  const sign = b.sign(et('photo.title'), { width: 0.8, aspect: 4.2, glow: true, bg: '#ffd166', fg: '#5a4636' });
  put(b.group, sign, 0, h + 0.13, d / 2 + 0.005);
  // Vorhang halb offen
  const curtain = b.m({ color: 'orange' });
  for (let i = 0; i < 5; i++) put(b.group, rbox(0.1, 1.45, 0.03, curtain, 0.015), -w / 2 + 0.1 + i * 0.085, 1.2, d / 2 - 0.05 + (i % 2) * 0.025);
  put(b.group, cyl(0.008, 0.008, w, b.m('metal'), 6), 0, 1.94, d / 2 - 0.04, 0, 0, Math.PI / 2);
  // Hocker und Kamerafenster innen
  put(b.group, cyl(0.17, 0.17, 0.05, b.m({ color: 'sun' }), 14), 0.1, 0.5, -0.05);
  put(b.group, cyl(0.03, 0.03, 0.48, b.m('metal'), 6), 0.1, 0.25, -0.05);
  put(b.group, rbox(0.3, 0.22, 0.02, b.m({ color: 'ink' }), 0.02), 0.1, 1.3, -d / 2 + 0.06);
  // Außen: Münzschlitz und Bildausgabe
  const panel = b.m({ color: 'cream' });
  put(b.group, rbox(0.04, 0.5, 0.3, panel, 0.01), w / 2 + 0.02, 1.0, 0.2);
  put(b.group, rbox(0.01, 0.06, 0.02, b.m({ color: 'ink' }), 0), w / 2 + 0.045, 1.15, 0.2);
  put(b.group, rbox(0.01, 0.02, 0.16, b.m({ color: 'ink' }), 0), w / 2 + 0.045, 0.85, 0.2);
  const lamp = put(b.group, part('lampe'), w / 2 + 0.05, 1.35, 0.2);
  put(lamp, ball(0.025, b.glow('orange', 1.2), 8));
  // Kollision: Rückwand und Seiten, vorne offen (aber zu schmal, um hineinzulaufen)
  b.collide(w, d, h);
  let blink = 0;
  b.onUpdate((dt) => { blink += dt; lamp.visible = Math.floor(blink * 1.5) % 2 === 0; });
});

registerProp('egg_kaugummi', (b) => {
  // Kaugummiautomat auf Ständer: Glaskugel mit bunten Kugeln, Drehgriff, Ausgabeklappe.
  const s = b.m('metal');
  put(b.group, cyl(0.03, 0.03, 0.85, s, 8), 0, 0.425, 0);
  put(b.group, cyl(0.18, 0.2, 0.03, s, 14), 0, 0.015, 0);
  put(b.group, rbox(0.24, 0.2, 0.22, b.m({ color: 'coral' }), 0.03), 0, 0.95, 0);
  put(b.group, rbox(0.08, 0.05, 0.02, b.m({ color: 'ink' }), 0.01), 0, 0.9, 0.11);
  const knob = put(b.group, part('griff'), 0, 1.0, 0.115);
  put(knob, cyl(0.035, 0.035, 0.02, b.m({ color: 'paper' }), 10), 0, 0, 0, Math.PI / 2);
  put(knob, rbox(0.06, 0.012, 0.01, b.m({ color: 'ink' }), 0.003), 0, 0, 0.012);
  const globe = put(b.group, part('glas'), 0, 1.18, 0);
  const cols = ['coral', 'sun', 'mint', 'sky', 'lilac', 'paper', 'orange'] as const;
  // Ein Zeichenaufruf für alle Kugeln
  const balls = put(globe, new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshLambertMaterial(), 24)), platz = new THREE.Matrix4();
  balls.userData.keep = true;
  for (let i = 0; i < 24; i++) {
    const a = i * 2.39, r = 0.04 + (i % 3) * 0.035, y = -0.08 + Math.floor(i / 6) * 0.04;
    balls.setMatrixAt(i, platz.makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r)); balls.setColorAt(i, new THREE.Color(PALETTE_KEYS[cols[i % cols.length]][0]));
  }
  put(globe, ball(0.15, b.m('glass'), 16));
  put(b.group, cyl(0.05, 0.06, 0.04, b.m({ color: 'coral' }), 10), 0, 1.34, 0);
  b.collide(0.3, 0.3, 1.35);
  let turn = 0;
  b.onUpdate((dt) => { if (turn > 0) { turn = Math.max(0, turn - dt); knob.rotation.z = (1 - turn) * Math.PI * 2; } });
  b.api('turn', (() => { turn = 1; }) as never);
  // Füllstand: n von 24 Kugeln sichtbar
  b.api('setFill', ((n: number) => { balls.count = n; }) as never);
});
