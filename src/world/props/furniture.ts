import * as THREE from 'three';
import { cyl, disc, label, part, put, rbox } from '../build/shapes';
import { bildnis, landschaft } from '../build/gemalt';
import { bildFlaeche } from '../build/bilder';
import { registerProp, wechselBild, type PropBuild } from './registry';
import { tr } from '../../i18n/lang';

export { leaf } from './gruenzeug';

/** Möbel und Dekoration für Studio Morgenrot (Einrichtung um 1979). Lokale Achsen: +Z vorne, Ursprung am Boden. */

const deg = THREE.MathUtils.degToRad;

/** Einfaches benutzbares Objekt, das nur ein Ereignis auslöst (der Rest ist Sache von Story und Horror). */
function simpleUse(b: PropBuild, kind: string, prompt: string | null, onUse?: () => void): void {
  if (!prompt) return;
  let text: string | null = prompt;
  b.interact({ id: b.id, kind, object: b.group, enabled: true, prompt: () => text, use: () => onUse?.() });
  b.api('setPrompt', ((t: string | null) => { text = t; }) as never);
}

registerProp('bild', (b) => {
  const w = b.p('w', 0.7), h = b.p('h', 0.5), motif = b.p<string>('motif', 'sonne');
  put(b.group, rbox(w, h, 0.035, b.m('wood'), 0.012), 0, 0, 0.018);
  put(b.group, rbox(w - 0.05, h - 0.05, 0.006, b.m({ color: 'paper' }), 0), 0, 0, 0.034);
  let nr = 0; for (const c of b.id) nr += c.charCodeAt(0);
  const paint = (vorgabe: string, ersatz: (g: CanvasRenderingContext2D, W: number, H: number) => void): void => {
    const ref = b.p('bild', vorgabe);
    wechselBild(b, put(b.group, bildFlaeche(w - 0.09, h - 0.09, ref, ersatz), 0, 0, 0.0385), ref);
  };
  if (motif === 'sonne') paint('landschaft', (g, W, H) => landschaft(g, W, H, nr));
  // Porträt ohne Gesicht: am Anfang harmlos, später nicht mehr.
  else if (motif === 'portrait') paint(`gaeste_leer:${nr % 8}`, (g, W, H) => bildnis(g, 0, 0, W, H, nr, 'leer'));
  else {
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

