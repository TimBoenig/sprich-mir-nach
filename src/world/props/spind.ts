/** Blechspind mit Lamellentür: Versteck im Heizungskeller (src/story/extras/versteck.ts). Innen hohl, durch die Schlitze sieht man hinaus. */
import { cyl, part, put, rbox } from '../build/shapes';
import { registerProp } from './registry';

const W = 0.8, D = 0.6, H = 2.05, T = 0.02;
/** Lamellen auf Augenhöhe: Unterkante, Oberkante, Abstand, Höhe einer Lamelle. */
const SLITS = { from: 1.36, to: 1.86, step: 0.084, h: 0.036 };

registerProp('spind', (b) => {
  const m = b.m({ color: b.p('color', 'petrol'), roughness: 0.5, grime: 1.4 } as never), dark = b.m({ color: 'black', roughness: 0.9 } as never), met = b.m('metal');
  put(b.group, rbox(W, H, T, dark, 0), 0, H / 2, -D / 2 + T / 2);
  for (const s of [-1, 1]) put(b.group, rbox(T, H, D, m, 0), s * (W / 2 - T / 2), H / 2, 0);
  for (const y of [0.04, H - T / 2]) put(b.group, rbox(W, T, D, m, 0), 0, y, 0);
  // Tür: Angel links, schwingt nach außen
  const door = put(b.group, part('tuer'), -W / 2 + T, 0, D / 2), dw = W - 2 * T;
  put(door, rbox(dw, SLITS.from - 0.06, T, m, 0), dw / 2, 0.06 + (SLITS.from - 0.06) / 2, 0);
  put(door, rbox(dw, H - SLITS.to - 0.03, T, m, 0), dw / 2, (H - 0.03 + SLITS.to) / 2, 0);
  for (const x of [0.04, dw - 0.04]) put(door, rbox(0.08, SLITS.to - SLITS.from, T, m, 0), x, (SLITS.from + SLITS.to) / 2, 0);
  for (let y = SLITS.from + SLITS.step / 2; y < SLITS.to; y += SLITS.step) put(door, rbox(dw - 0.14, SLITS.h, 0.012, m, 0), dw / 2, y, 0, 0.45);
  put(door, cyl(0.012, 0.012, 0.14, met, 8), dw - 0.07, 1.08, 0.035);
  put(door, b.sign(b.p('text', '0417'), { width: 0.2, aspect: 2.4 }), dw / 2, 1.96, T / 2 + 0.004);
  let target = b.p('open', true) ? 1.9 : 0, angle = target;
  const show = (): void => { door.rotation.y = -angle; };
  show();
  b.onUpdate((dt) => { if (Math.abs(angle - target) < 0.002) return; angle += (target - angle) * Math.min(1, dt * 9); show(); });
  b.api('setOpen', ((on: boolean, now = false) => { target = on ? 1.9 : 0; if (now) { angle = target; show(); } }) as never);
  b.collide(W, D, H);
});
