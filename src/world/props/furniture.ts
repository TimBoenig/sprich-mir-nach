import * as THREE from 'three';
import { ball, capsule, cyl, disc, label, part, put, rbox } from '../build/shapes';
import { registerProp, type PropBuild } from './registry';
import { tr } from '../../i18n/lang';

/** Möbel und Dekoration für Studio Morgenrot (Einrichtung um 1979). Lokale Achsen: +Z vorne, Ursprung am Boden. */

const deg = THREE.MathUtils.degToRad;

/** Einfaches benutzbares Objekt, das nur ein Ereignis auslöst (der Rest ist Sache von Story und Horror). */
function simpleUse(b: PropBuild, kind: string, prompt: string | null, onUse?: () => void): void {
  if (!prompt) return;
  let text: string | null = prompt;
  b.interact({ id: b.id, kind, object: b.group, enabled: true, prompt: () => text, use: () => onUse?.() });
  b.api('setPrompt', ((t: string | null) => { text = t; }) as never);
}

registerProp('theke', (b) => {
  const w = b.p('w', 2.6);
  put(b.group, rbox(w, 1.0, 0.55, b.m({ color: b.p('color', 'mint') }), 0.04), 0, 0.5, 0);
  put(b.group, rbox(w + 0.12, 0.06, 0.72, b.m('wood'), 0.025), 0, 1.03, 0.02);
  put(b.group, rbox(w - 0.3, 0.5, 0.02, b.m({ color: 'sun' }), 0.01), 0, 0.55, 0.285);
  const top = new THREE.Object3D(); put(b.group, top, 0, 1.06, 0);
  b.anchor('top', top);
  b.collide(w + 0.1, 0.7, 1.1);
});

registerProp('sofa', (b) => {
  const w = b.p('w', 1.8), col = b.m({ color: b.p('color', 'sun') });
  put(b.group, rbox(w, 0.28, 0.8, col, 0.08), 0, 0.3, 0);
  put(b.group, rbox(w, 0.55, 0.22, col, 0.09), 0, 0.62, -0.3);
  for (const s of [-1, 1]) put(b.group, rbox(0.2, 0.42, 0.8, col, 0.09), s * (w / 2 - 0.1), 0.5, 0);
  const n = Math.max(1, Math.round((w - 0.4) / 0.7)), cw = (w - 0.44) / n;
  for (let i = 0; i < n; i++) put(b.group, rbox(cw - 0.03, 0.14, 0.56, b.m({ color: b.p('cushion', 'cream') }), 0.06), -w / 2 + 0.22 + cw * (i + 0.5), 0.5, 0.08);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [-0.3, 0.3]) put(b.group, cyl(0.03, 0.02, 0.16, b.m('wood'), 8), x, 0.08, z);
  b.collide(w, 0.8, 0.85);
});

registerProp('sessel', (b) => {
  const col = b.m({ color: b.p('color', 'mint') });
  put(b.group, rbox(0.8, 0.28, 0.78, col, 0.08), 0, 0.3, 0);
  put(b.group, rbox(0.8, 0.6, 0.2, col, 0.09), 0, 0.64, -0.29);
  for (const s of [-1, 1]) put(b.group, rbox(0.17, 0.4, 0.78, col, 0.08), s * 0.32, 0.5, 0);
  put(b.group, rbox(0.44, 0.13, 0.52, b.m({ color: 'cream' }), 0.06), 0, 0.5, 0.08);
  b.collide(0.8, 0.78, 0.85);
});

registerProp('couchtisch', (b) => {
  const r = b.p('r', 0.45);
  put(b.group, cyl(r, r, 0.05, b.m('wood'), 20), 0, 0.42, 0);
  put(b.group, cyl(0.05, 0.05, 0.38, b.m('metal'), 8), 0, 0.2, 0);
  put(b.group, cyl(r * 0.6, r * 0.65, 0.03, b.m('metal'), 16), 0, 0.015, 0);
  const top = new THREE.Object3D(); put(b.group, top, 0, 0.445, 0);
  b.anchor('top', top);
  b.collide(r * 1.7, r * 1.7, 0.45);
});

registerProp('tisch', (b) => {
  const w = b.p('w', 1.4), d = b.p('d', 0.8), h = b.p('h', 0.74);
  put(b.group, rbox(w, 0.05, d, b.m(b.p('top', 'wood')), 0.02), 0, h - 0.025, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(b.group, rbox(0.06, h - 0.05, 0.06, b.m('wood'), 0.015), sx * (w / 2 - 0.07), (h - 0.05) / 2, sz * (d / 2 - 0.07));
  const top = new THREE.Object3D(); put(b.group, top, 0, h, 0);
  b.anchor('top', top);
  b.collide(w, d, h);
});

registerProp('stuhl', (b) => {
  const col = b.m({ color: b.p('color', 'sun') });
  put(b.group, rbox(0.44, 0.06, 0.44, col, 0.025), 0, 0.46, 0);
  put(b.group, rbox(0.44, 0.4, 0.05, col, 0.025), 0, 0.78, -0.2, deg(-6));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(b.group, cyl(0.02, 0.02, 0.44, b.m('metal'), 6), sx * 0.18, 0.22, sz * 0.18);
  b.collide(0.46, 0.46, 0.95);
});

registerProp('hocker', (b) => {
  const h = b.p('h', 0.55);
  put(b.group, cyl(0.19, 0.19, 0.07, b.m({ color: b.p('color', 'orange') }), 16), 0, h, 0);
  put(b.group, cyl(0.025, 0.025, h, b.m('metal'), 8), 0, h / 2, 0);
  put(b.group, cyl(0.2, 0.22, 0.03, b.m('metal'), 16), 0, 0.015, 0);
  b.collide(0.4, 0.4, h + 0.05);
});

registerProp('pflanze', (b) => {
  const s = b.p('size', 1), kind = b.p<string>('kind', 'busch');
  put(b.group, cyl(0.2 * s, 0.15 * s, 0.32 * s, b.m({ color: b.p('pot', 'orange') }), 12), 0, 0.16 * s, 0);
  const leaf = b.m('plant');
  if (kind === 'palme') {
    put(b.group, cyl(0.03 * s, 0.04 * s, 0.9 * s, b.m('wood'), 6), 0, 0.75 * s, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const l = put(b.group, ball(0.3 * s, leaf, 8), Math.cos(a) * 0.26 * s, 1.2 * s, Math.sin(a) * 0.26 * s, 0, -a, deg(-25));
      l.scale.set(1, 0.14, 0.4);
    }
  } else {
    put(b.group, cyl(0.025 * s, 0.03 * s, 0.4 * s, b.m('wood'), 6), 0, 0.5 * s, 0);
    const blobs: [number, number, number, number][] = [[0, 0.85, 0, 0.3], [0.17, 0.68, 0.08, 0.2], [-0.16, 0.72, -0.06, 0.21], [0.02, 1.08, -0.05, 0.2], [-0.05, 0.66, 0.17, 0.17]];
    for (const [x, y, z, r] of blobs) put(b.group, ball(r * s, leaf, 9), x * s, y * s, z * s);
  }
  b.collide(0.42 * s, 0.42 * s, 1.2 * s);
});

registerProp('regal', (b) => {
  const w = b.p('w', 1.0), h = b.p('h', 1.9), d = b.p('d', 0.34), fill = b.p<string>('fill', 'baender');
  const wood = b.m('wood');
  for (const s of [-1, 1]) put(b.group, rbox(0.04, h, d, wood, 0.012), s * (w / 2 - 0.02), h / 2, 0);
  put(b.group, rbox(w, h, 0.02, b.m({ color: 'cream' }), 0.005), 0, h / 2, -d / 2 + 0.01);
  const levels = Math.max(2, Math.round(h / 0.42));
  const cols = ['sun', 'mint', 'sky', 'lilac', 'cream', 'orange'];
  let seed = Math.round(w * 97 + h * 31 + b.id.length * 7);
  const rnd = () => { seed = (seed * 16807 + 11) % 2147483647; return (seed % 1000) / 1000; };
  for (let i = 0; i <= levels; i++) {
    const y = 0.03 + (i / levels) * (h - 0.06);
    put(b.group, rbox(w - 0.06, 0.035, d, wood, 0), 0, y, 0);
    if (i === levels || fill === 'leer') continue;
    let x = -w / 2 + 0.07;
    while (x < w / 2 - 0.12) {
      const bw = fill === 'akten' ? 0.07 : 0.05 + rnd() * 0.05, bh = fill === 'akten' ? 0.3 : 0.2 + rnd() * 0.1;
      if (rnd() > 0.18) put(b.group, rbox(bw, bh, d * 0.7, b.m({ color: cols[Math.floor(rnd() * (fill === 'akten' ? 3 : 5))] }), 0), x + bw / 2, y + 0.02 + bh / 2, 0.02);
      x += bw + 0.012;
    }
  }
  b.collide(w, d, h);
});

registerProp('stehlampe', (b) => {
  put(b.group, cyl(0.16, 0.18, 0.04, b.m('metal'), 14), 0, 0.02, 0);
  put(b.group, cyl(0.018, 0.018, 1.45, b.m('metal'), 6), 0, 0.75, 0);
  put(b.group, cyl(0.15, 0.24, 0.3, b.m({ color: b.p('color', 'sun') }), 14), 0, 1.55, 0);
  const bulb = put(b.group, part('bulb'), 0, 1.5, 0);
  put(bulb, ball(0.06, b.glow('sun'), 8));
  b.anchor('bulb', bulb);
  b.collide(0.3, 0.3, 1.7);
});

registerProp('teppich', (b) => {
  const w = b.p('w', 2.4), d = b.p('d', 1.6), col = b.m({ color: b.p('color', 'orange') });
  if (b.p('round', false)) put(b.group, cyl(w / 2, w / 2, 0.015, col, 28), 0, 0.008, 0);
  else {
    put(b.group, rbox(w, 0.015, d, col, 0.006), 0, 0.008, 0);
    put(b.group, rbox(w - 0.3, 0.017, d - 0.3, b.m({ color: b.p('inner', 'cream') }), 0.006), 0, 0.009, 0);
  }
});

registerProp('bild', (b) => {
  const w = b.p('w', 0.7), h = b.p('h', 0.5), motif = b.p<string>('motif', 'sonne');
  put(b.group, rbox(w, h, 0.035, b.m('wood'), 0.012), 0, 0, 0.018);
  put(b.group, rbox(w - 0.08, h - 0.08, 0.012, b.m({ color: motif === 'portrait' ? 'lilac' : 'sky' }), 0.004), 0, 0, 0.036);
  if (motif === 'sonne') {
    put(b.group, disc(h * 0.24, b.m({ color: 'sun' }), 16, Math.PI), 0, -h * 0.16, 0.045);
    put(b.group, rbox(w - 0.08, h * 0.2, 0.004, b.m({ color: 'mint' }), 0.001), 0, -h / 2 + 0.04 + h * 0.1, 0.044);
  } else if (motif === 'portrait') {
    // Porträt ohne Gesicht: am Anfang harmlos, später nicht mehr.
    put(b.group, ball(h * 0.17, b.m({ color: 'cream' }), 10), 0, h * 0.08, 0.04).scale.z = 0.25;
    put(b.group, ball(h * 0.3, b.m({ color: 'sun' }), 10), 0, -h * 0.36, 0.04).scale.set(1, 0.7, 0.2);
  } else {
    put(b.group, disc(h * 0.18, b.m({ color: 'orange' })), -w * 0.15, 0.02, 0.045);
    put(b.group, rbox(w * 0.3, h * 0.3, 0.004, b.m({ color: 'sun' }), 0.001), w * 0.14, -0.03, 0.044, 0, 0, deg(20));
  }
});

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

registerProp('schild', (b) => {
  const w = b.p('w', 0.6), aspect = b.p('aspect', 4);
  put(b.group, rbox(w + 0.04, w / aspect + 0.04, 0.02, b.m('wood'), 0.008), 0, 0, 0.01);
  const text = put(b.group, (b.p('glow', false) ? label : b.sign)(b.p('text', ''), { width: w, aspect }), 0, 0, 0.022);
  b.anchor('text', text);
  b.api('setText', ((t: string) => text.userData.setText(t)) as never);
  b.api('setColors', ((bg: string, fg: string) => text.userData.setColors(bg, fg)) as never);
});

registerProp('garderobe', (b) => {
  put(b.group, cyl(0.2, 0.22, 0.04, b.m('wood'), 14), 0, 0.02, 0);
  put(b.group, cyl(0.025, 0.025, 1.7, b.m('wood'), 8), 0, 0.87, 0);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; put(b.group, cyl(0.012, 0.012, 0.2, b.m('wood'), 6), Math.cos(a) * 0.08, 1.62, Math.sin(a) * 0.08, deg(55) * Math.sin(a), 0, -deg(55) * Math.cos(a)); }
  if (b.p('coat', true)) put(b.group, capsule(0.14, 0.6, b.m({ color: b.p('color', 'sky') })), 0.16, 1.15, 0).scale.z = 0.5;
  b.collide(0.4, 0.4, 1.75);
});

registerProp('telefon', (b) => {
  // Wählscheibentelefon. api.ring(true) lässt es wackeln; den Klingelton macht der Ton-Thread.
  const body = put(b.group, part('body'), 0, 0, 0);
  const col = b.m({ color: b.p('color', 'orange') });
  put(body, rbox(0.22, 0.09, 0.2, col, 0.03), 0, 0.045, 0);
  put(body, cyl(0.06, 0.06, 0.012, b.m({ color: 'paper' }), 14), 0, 0.095, 0.02);
  const hs = put(body, part('hoerer'), 0, 0.13, -0.04);
  put(hs, capsule(0.028, 0.2, col), 0, 0, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) put(hs, cyl(0.04, 0.035, 0.04, col, 10), s * 0.11, -0.025, 0);
  let ringing = false;
  b.onUpdate((_dt, t) => { body.rotation.z = ringing && t % 3 < 1.4 ? Math.sin(t * 60) * 0.035 : 0; });
  b.api('ring', ((on: boolean) => { ringing = on; }) as never);
  b.api('setHandset', ((on: boolean) => { hs.visible = on; }) as never);
  b.anchor('speaker', hs);
  simpleUse(b, 'telefon', b.p('prompt', tr('Abheben')));
});

registerProp('kiste', (b) => {
  const w = b.p('w', 0.5), h = b.p('h', 0.4), d = b.p('d', 0.4);
  put(b.group, rbox(w, h, d, b.m({ color: b.p('color', 'wood') }), 0.015), 0, h / 2, 0);
  put(b.group, rbox(w * 0.3, 0.004, d + 0.004, b.m({ color: 'cream' }), 0), 0, h - 0.001, 0);
  b.collide(w, d, h);
});

registerProp('lichtschalter', (b) => {
  put(b.group, rbox(0.09, 0.09, 0.015, b.m({ color: 'paper' }), 0.008), 0, 0, 0.008);
  const rocker = put(b.group, part('wippe'), 0, 0, 0.018);
  put(rocker, rbox(0.045, 0.06, 0.014, b.m({ color: 'cream' }), 0.005));
  const room = b.p('room', b.roomId);
  const show = () => { rocker.rotation.x = b.ctx.roomLightsOn(room) ? deg(-10) : deg(10); };
  show();
  b.onUpdate(show);
  b.interact({ id: b.id, kind: 'lichtschalter', object: b.group, enabled: true, range: 1.8, prompt: () => (b.ctx.roomLightsOn(room) ? tr('Licht aus') : tr('Licht an')), use: () => b.ctx.setRoomLights(room, !b.ctx.roomLightsOn(room), 'player') });
});

registerProp('kuechenzeile', (b) => {
  const w = b.p('w', 2.4);
  put(b.group, rbox(w, 0.86, 0.58, b.m({ color: b.p('color', 'sky') }), 0.02), 0, 0.43, 0);
  put(b.group, rbox(w + 0.04, 0.04, 0.62, b.m({ color: 'cream' }), 0.015), 0, 0.88, 0);
  const n = Math.round(w / 0.6);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    put(b.group, rbox(w / n - 0.04, 0.7, 0.02, b.m({ color: 'cream' }), 0.01), x, 0.45, 0.295);
    put(b.group, ball(0.022, b.m({ color: 'sun' }), 8), x + w / n / 2 - 0.09, 0.7, 0.31);
  }
  // Spüle mit Hahn
  put(b.group, rbox(0.5, 0.02, 0.38, b.m('metal'), 0.008), -w / 2 + 0.45, 0.905, 0);
  put(b.group, cyl(0.015, 0.015, 0.22, b.m('metal'), 6), -w / 2 + 0.45, 1.01, -0.2);
  put(b.group, cyl(0.013, 0.013, 0.14, b.m('metal'), 6), -w / 2 + 0.45, 1.12, -0.14, Math.PI / 2);
  // Hängeschrank
  put(b.group, rbox(w, 0.55, 0.32, b.m({ color: b.p('color', 'sky') }), 0.02), 0, 1.75, -0.13);
  const top = new THREE.Object3D(); put(b.group, top, 0, 0.9, 0.05);
  b.anchor('top', top);
  b.collide(w, 0.6, 2.05);
});

registerProp('vorhang', (b) => {
  const w = b.p('w', 1.6), h = b.p('h', 2.3), col = b.m({ color: b.p('color', 'orange') });
  put(b.group, cyl(0.015, 0.015, w + 0.2, b.m('wood'), 6), 0, h, 0.05, 0, 0, Math.PI / 2);
  const n = Math.round(w / 0.16);
  for (let i = 0; i < n; i++) put(b.group, cyl(0.07, 0.08, h - 0.05, col, 7), -w / 2 + (i + 0.5) * (w / n), h / 2, 0.05 + (i % 2) * 0.03);
  if (b.p('solid', false)) b.collide(w, 0.2, h);
});
