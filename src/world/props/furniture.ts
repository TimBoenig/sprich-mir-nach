import * as THREE from 'three';
import { cyl, disc, label, part, put, rbox } from '../build/shapes';
import { registerProp } from './registry';
import { tr } from '../../i18n/lang';

/** Möbel und Dekoration für Studio Morgenrot (Einrichtung um 1979). Lokale Achsen: +Z vorne, Ursprung am Boden. */

const deg = THREE.MathUtils.degToRad;

registerProp('uhr', (b) => {
  const r = b.p('r', 0.18);
  put(b.group, cyl(r, r, 0.04, b.m({ color: 'sun' }), 20), 0, 0, 0.02, Math.PI / 2);
  put(b.group, cyl(r * 0.86, r * 0.86, 0.042, b.m({ color: 'paper' }), 20), 0, 0, 0.022, Math.PI / 2);
  const ink = b.m({ color: 'ink' });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(b.group, rbox(0.012, i % 3 ? 0.02 : 0.04, 0.004, ink, 0), Math.sin(a) * r * 0.72, Math.cos(a) * r * 0.72, 0.045, 0, 0, -a); }
  const hour = put(b.group, part('hour'), 0, 0, 0.048), minute = put(b.group, part('minute'), 0, 0, 0.052);
  put(hour, rbox(0.018, r * 0.45, 0.005, ink, 0), 0, r * 0.2, 0);
  put(minute, rbox(0.012, r * 0.7, 0.005, ink, 0), 0, r * 0.32, 0);
  // Standard: 9:41 morgens, läuft in Echtzeit weiter. stop() hält sie an, setTime stellt sie.
  let minutes = b.p('time', 9 * 60 + 41), running = b.p('running', true), speed = 1;
  const show = () => { minute.rotation.z = -((minutes % 60) / 60) * Math.PI * 2; hour.rotation.z = -((minutes % 720) / 720) * Math.PI * 2; };
  show();
  b.onUpdate((dt) => { if (running) { minutes += (dt / 60) * speed; show(); } });
  b.api('setTime', ((h: number, m: number) => { minutes = h * 60 + m; show(); }) as never);
  b.api('setRunning', ((on: boolean, factor = 1) => { running = on; speed = factor; }) as never);
});

registerProp('logo', (b) => {
  // Sonnenaufgang von Studio Morgenrot
  const s = b.p('size', 1);
  put(b.group, disc(0.42 * s, b.m({ color: 'sun' }), 24, Math.PI), 0, 0, 0.012);
  put(b.group, disc(0.26 * s, b.m({ color: 'orange' }), 20, Math.PI), 0, 0, 0.016);
  for (let i = 0; i < 7; i++) { const a = deg(15 + i * 25); put(b.group, rbox(0.16 * s, 0.045 * s, 0.01, b.m({ color: 'sun' }), 0.004), Math.cos(a) * 0.58 * s, Math.sin(a) * 0.58 * s, 0.012, 0, 0, a); }
  put(b.group, rbox(1.5 * s, 0.05 * s, 0.02, b.m({ color: 'ink' }), 0.008), 0, -0.03 * s, 0.014);
  const text = put(b.group, b.sign(b.p('text', 'STUDIO MORGENROT'), { width: 1.5 * s, aspect: 7 }), 0, -0.2 * s, 0.012);
  b.anchor('text', text);
  b.api('setText', ((t: string) => text.userData.setText(t)) as never);
});

