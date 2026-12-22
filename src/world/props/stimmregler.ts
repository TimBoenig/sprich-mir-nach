import * as THREE from 'three';
import { cyl, label, part, picture, put, rbox } from '../build/shapes';
import { registerProp } from './registry';
import { tr } from '../../i18n/lang';

const TRAVEL = 0.27, LOW = 0.115, SLOT_X = 0.118;

/**
 * Das Gerät, das der Stimme des Spielers Angst beimischt (Story, act3.regler). Rundes Oszilloskop, ein Schieber mit eigenem Motor, ein
 * kleiner Textschirm. api: setFader(0..100), setText(text), run(an), pulse(sekunden, verlauf): eine Wiedergabe über den Schirm laufen lassen.
 */
registerProp('stimmregler', (b) => {
  const black = b.m({ color: 'black', roughness: 0.45 } as never), metal = b.m('metal'), face = b.m({ color: 'petrol', roughness: 0.7, grime: 1.2 } as never), ink = b.m({ color: 'black' });
  const body = put(b.group, new THREE.Group(), 0, 0.02, 0, THREE.MathUtils.degToRad(-7));
  put(body, rbox(0.4, 0.47, 0.15, b.m('wood'), 0.01), 0, 0.235, -0.085);
  put(body, rbox(0.37, 0.44, 0.02, face, 0), 0, 0.235, -0.006);
  for (const x of [-0.172, 0.172]) for (const y of [0.028, 0.442]) put(body, cyl(0.006, 0.006, 0.005, metal, 10), x, y, 0.006, Math.PI / 2);

  // Bildröhre: Blendring, dahinter der gemalte Strahl
  let value = 8, on = false, left = 0, length = 1, seed = 1, shape: number[] = [];
  const draw = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    g.fillStyle = '#0b1512'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,220,190,0.13)'; g.lineWidth = 1;
    for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo((i * w) / 8, 0); g.lineTo((i * w) / 8, h); g.moveTo(0, (i * h) / 8); g.lineTo(w, (i * h) / 8); g.stroke(); }
    if (!on) return;
    const a = value / 100, done = left > 0 ? 1 - left / length : 1;
    let r = seed;
    const rnd = (): number => { r = (r * 16807) % 2147483647; return r / 2147483647 - 0.5; };
    g.strokeStyle = `rgb(${Math.round(140 + 105 * a)},${Math.round(235 - 130 * a)},${Math.round(190 - 100 * a)})`; g.lineWidth = 3.2; g.shadowColor = g.strokeStyle; g.shadowBlur = 12;
    g.beginPath();
    for (let i = 0; i <= 128; i++) {
      const t = i / 128, e = left > 0 && shape.length ? shape[Math.min(shape.length - 1, Math.floor(t * shape.length))] * (t <= done ? 1 : 0.08) : 0.03;
      // Ruhig ist die Stimme eine Welle, mit Angst wird sie zu Splittern.
      const y = h / 2 + e * h * 0.36 * ((1 - a * 0.6) * Math.sin(t * 46 + seed) + a * 1.9 * rnd());
      if (i) g.lineTo(t * w, y); else g.moveTo(0, y);
    }
    g.stroke(); g.shadowBlur = 0;
  };
  const tube = put(body, picture(0.19, 0.19, draw, 256), -0.075, 0.335, 0.0065);
  const mask = new THREE.Shape(); mask.moveTo(-0.1, -0.1); mask.lineTo(0.1, -0.1); mask.lineTo(0.1, 0.1); mask.lineTo(-0.1, 0.1); mask.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.082, 0, Math.PI * 2, true); mask.holes.push(hole);
  put(body, new THREE.Mesh(new THREE.ExtrudeGeometry(mask, { depth: 0.006, bevelEnabled: false, curveSegments: 40 }), black), -0.075, 0.335, 0.008);
  put(body, new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.006, 10, 44), metal), -0.075, 0.335, 0.015);
  if ((tube.material as THREE.Material).name !== 'label') { // Der Strahl leuchtet selbst, sonst ist er im Dunkeln weg
    const map = (tube.material as THREE.MeshStandardMaterial).map ?? null;
    if (map) { const old = tube.material as THREE.Material; tube.material = new THREE.MeshBasicMaterial({ map, toneMapped: false }); old.dispose(); }
  }

  const screen = put(body, label('0417', { width: 0.19, aspect: 1.75, bg: '#14201d', fg: '#ffb27a', glow: true }), -0.075, 0.145, 0.008);
  put(body, rbox(0.205, 0.122, 0.008, black, 0), -0.075, 0.145, 0.002);
  put(body, b.sign(tr('Nicht verstellen'), { width: 0.17, aspect: 7, bg: '#e6dcb4' }), -0.075, 0.054, 0.007, 0, 0, 0.03);

  // Schieber: Schlitz, Teilstriche ohne Zahlen, Kappe
  put(body, rbox(0.012, TRAVEL + 0.05, 0.006, ink, 0), SLOT_X, LOW + TRAVEL / 2, 0.006);
  for (let i = 0; i <= 10; i++) put(body, rbox(i % 5 ? 0.012 : 0.022, 0.002, 0.002, b.m({ color: 'paper' }), 0), SLOT_X + 0.034, LOW + (TRAVEL * i) / 10, 0.005);
  const cap = put(body, part('schieber'), SLOT_X, LOW, 0.022);
  put(cap, rbox(0.052, 0.034, 0.03, b.m({ color: 'coral', roughness: 0.6 } as never), -0.006)); put(cap, rbox(0.053, 0.003, 0.031, b.m({ color: 'paper' }), 0));
  put(cap, rbox(0.008, 0.016, 0.02, metal, 0), 0, 0, -0.02);
  put(body, cyl(0.013, 0.015, 0.016, black, 16), SLOT_X, 0.054, 0.01, Math.PI / 2);
  // Kabel nach hinten ins Pult
  const curve = new THREE.CatmullRomCurve3([[0.19, 0.12, -0.1], [0.27, 0.1, -0.08], [0.3, 0.02, 0.0], [0.33, 0.0, 0.06]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
  put(body, new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.006, 6), black));

  let shown = value, tick = 0;
  const place = (): void => { cap.position.y = LOW + (TRAVEL * shown) / 100; };
  place();
  b.anchor('screen', screen);
  b.api('setFader', ((v: number) => { value = Math.min(100, Math.max(0, v)); }) as never);
  b.api('setText', ((t: string) => screen.userData.setText(t)) as never);
  b.api('run', ((v: boolean) => { on = v; left = 0; if (!v) screen.userData.setText(''); tick = 1; }) as never);
  b.api('pulse', ((seconds: number, outline: number[]) => { on = true; left = length = Math.max(0.1, seconds); shape = outline; }) as never);
  b.onUpdate((dt) => {
    if (Math.abs(shown - value) > 0.05) { shown += (value - shown) * Math.min(1, dt * 14); place(); }
    left = Math.max(0, left - dt);
    if ((tick += dt) < (on ? 0.07 : 1e9)) return;
    tick = 0; seed = (seed * 48271) % 2147483647 || 1;
    tube.userData.redraw?.(draw);
  });
});
