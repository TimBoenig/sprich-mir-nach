import * as THREE from 'three';
import { ball, cyl, disc, part, picture, put, rbox, torus } from '../build/shapes';
import { bildnis } from '../build/gemalt';
import { registerProp, type PropBuild } from './registry';
import { rod, useEvent } from './rooms2';
import { tr } from '../../i18n/lang';

/** Requisiten der Dunkelkammer und die Sofortbildkamera (docs/story.md, Abschnitt 22). */

const deg = THREE.MathUtils.degToRad;
const black = (b: PropBuild): THREE.Material => b.m({ color: 'cloth', roughness: 0.45 } as never);

registerProp('sofortbildkamera', (b) => {
  const body = b.m({ color: 'cream', roughness: 0.5 } as never), dark = black(b);
  put(b.group, rbox(0.17, 0.075, 0.13, body, 0.012), 0, 0.038, 0);
  put(b.group, rbox(0.17, 0.05, 0.07, body, 0.012), 0, 0.098, -0.028);
  put(b.group, rbox(0.13, 0.008, 0.004, dark, 0), 0, 0.022, 0.066);
  put(b.group, cyl(0.032, 0.036, 0.03, dark, 18), 0, 0.075, 0.03, Math.PI / 2);
  put(b.group, disc(0.02, b.m('glass')), 0, 0.075, 0.046);
  put(b.group, rbox(0.045, 0.022, 0.01, b.m({ color: 'white', roughness: 0.2 } as never), 0.003), -0.052, 0.105, 0.01);
  put(b.group, cyl(0.009, 0.009, 0.012, b.m({ color: 'coral' }), 10), 0.062, 0.128, -0.02);
  ['coral', 'orange', 'sun', 'mint', 'petrol'].forEach((c, i) => put(b.group, rbox(0.006, 0.05, 0.001, b.m({ color: c }), 0), 0.048 + i * 0.006, 0.098, 0.0075));
  useEvent(b, 'kamera', b.p('prompt', null as string | null));
});

registerProp('notizzettel', (b) => {
  const w = b.p('w', 0.17);
  put(b.group, rbox(w, w * 1.25, 0.002, b.m({ color: 'paper', grime: 0.5 }), 0), 0, 0, 0.002, 0, 0, deg(-3));
  put(b.group, b.sign(b.p('text', ''), { width: w * 0.94, aspect: 0.85 }), 0, 0, 0.0045, 0, 0, deg(-3));
  put(b.group, ball(0.008, b.m({ color: 'coral', roughness: 0.3 } as never), 8), 0, w * 0.55, 0.006);
});

registerProp('zahlenschloss', (b) => {
  // Kasten mit vier Walzen. api.setOpen(true): Lämpchen grün.
  put(b.group, rbox(0.2, 0.13, 0.05, b.m('metal'), 0.01), 0, 0, 0.025);
  for (let i = 0; i < 4; i++) {
    put(b.group, cyl(0.032, 0.032, 0.03, black(b), 16), -0.06 + i * 0.04, 0.01, 0.045, 0, 0, Math.PI / 2);
    put(b.group, b.sign(String((i * 3 + 4) % 10), { width: 0.022, aspect: 0.8 }), -0.06 + i * 0.04, 0.01, 0.0785);
  }
  const red = b.glow('coral', 1.4), green = b.glow('mint', 1.6), lamp = put(b.group, part('lampe'), 0, -0.045, 0.05), bulb = put(lamp, ball(0.008, red, 8));
  b.api('setOpen', ((on: boolean) => { bulb.material = on ? green : red; }) as never);
});

registerProp('entwicklerbank', (b) => {
  // Nasse Arbeitsplatte mit drei Schalen. api.rock(-1..1) kippt die rechte (Fixierbad), api.setPhoto(true) legt ein Bild hinein.
  const w = b.p('w', 2.6), wood = b.m({ color: 'wood', grime: 1.4 });
  put(b.group, rbox(w, 0.05, 0.62, wood, 0), 0, 0.85, 0);
  for (const s of [-1, 1]) for (const z of [-0.26, 0.26]) put(b.group, rbox(0.06, 0.83, 0.06, wood, 0), s * (w / 2 - 0.06), 0.415, z);
  put(b.group, rbox(w - 0.1, 0.04, 0.5, wood, 0), 0, 0.25, 0);
  ['sky', 'cream', 'coral'].forEach((c, i) => {
    const tray = put(b.group, part(`schale${i}`), -0.8 + i * 0.8, 0.9, 0.04), m = b.m({ color: c, roughness: 0.35, grime: 0.8 } as never);
    put(tray, rbox(0.56, 0.012, 0.42, m, 0), 0, 0, 0);
    for (const s of [-1, 1]) { put(tray, rbox(0.56, 0.06, 0.012, m, 0), 0, 0.03, s * 0.205); put(tray, rbox(0.012, 0.06, 0.42, m, 0), s * 0.275, 0.03, 0); }
    const bath = put(tray, new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.4), b.m({ color: 'black', roughness: 0.08, metalness: 0.1 } as never)), 0, 0.034, 0, -Math.PI / 2);
    bath.userData.ownGeometry = true;
    if (i === 2) {
      const sheet = put(tray, part('blatt'), 0, 0.036, 0);
      put(sheet, rbox(0.24, 0.002, 0.3, b.m({ color: 'paper' }), 0));
      sheet.visible = false;
      let target = 0;
      b.onUpdate((dt) => { tray.rotation.z += (target * 0.09 - tray.rotation.z) * Math.min(1, dt * 6); });
      b.api('rock', ((v: number) => { target = THREE.MathUtils.clamp(v, -1, 1); }) as never);
      b.api('setPhoto', ((on: boolean) => { sheet.visible = on; }) as never);
    }
  });
  for (let i = 0; i < 4; i++) {
    const g = put(b.group, new THREE.Group(), -w / 2 + 0.2 + i * 0.17, 0.27, 0.05 * (i % 2));
    put(g, cyl(0.055, 0.06, 0.24, b.m({ color: 'brown', roughness: 0.2 } as never), 12), 0, 0.12, 0); put(g, cyl(0.022, 0.03, 0.06, black(b), 10), 0, 0.27, 0);
  }
  b.collide(w, 0.62, 0.95);
});

registerProp('fotoleine', (b) => {
  const w = b.p('w', 2.4);
  rod(b.group, [-w / 2, 0, 0], [w / 2, 0, 0], 0.004, b.m({ color: 'cream' }), 5);
  for (const s of [-1, 1]) rod(b.group, [(s * w) / 2, 0, 0], [(s * w) / 2, 0.03, -0.42], 0.004, b.m({ color: 'cream' }), 5);
});

registerProp('haengefoto', (b) => {
  /** Nasser Abzug an einer Klammer. params: art ('juna' | 'margit' | 'du'), nr. api.blacken(): das Bild wird schwarz. api.setPicture(canvas) */
  const w = 0.24, h = 0.3, art = b.p<string>('art', 'du'), nr = b.p('nr', 7), hang = put(b.group, part('blatt'), 0, 0.29, 0);
  put(hang, rbox(w, h, 0.002, b.m({ color: 'paper' }), 0), 0, -h / 2, 0);
  put(hang, rbox(0.018, 0.05, 0.02, b.m('wood'), 0), 0, 0.005, 0);
  const image = picture(w - 0.03, h - 0.05, (g, W, H) => bildnis(g, 0, 0, W, H, nr, art === 'du' ? 'leer' : 'heil'));
  put(hang, image, 0, -h / 2 + 0.008, 0.002);
  const dark = put(hang, part('schwarz'), 0, -h / 2 + 0.008, 0.0035);
  put(dark, rbox(w - 0.03, h - 0.05, 0.001, b.m({ color: 'black', grime: 0 }), 0));
  dark.visible = false;
  let k = 0, going = false;
  b.onUpdate((dt, t) => {
    hang.rotation.x = Math.sin(t * 0.7 + nr) * 0.03;
    if (going && k < 1) { k = Math.min(1, k + dt / 2.5); dark.scale.set(1, Math.max(0.01, k), 1); dark.position.y = -h / 2 + 0.008 + ((1 - k) * (h - 0.05)) / 2; }
  });
  b.api('blacken', (() => { going = true; dark.visible = true; dark.scale.y = 0.01; }) as never);
  b.api('setPicture', ((c: HTMLCanvasElement) => {
    const m = image.material as THREE.MeshStandardMaterial | undefined;
    const g = (m?.map?.image as HTMLCanvasElement | undefined)?.getContext?.('2d');
    if (!g || !m?.map) return;
    const W = g.canvas.width, H = g.canvas.height, s = Math.max(W / c.width, H / c.height);
    g.drawImage(c, (W - c.width * s) / 2, (H - c.height * s) / 2, c.width * s, c.height * s);
    m.map.needsUpdate = true;
  }) as never);
});

registerProp('rotlicht', (b) => {
  put(b.group, rbox(0.16, 0.16, 0.06, b.m('metal'), 0.01), 0, 0, 0.03);
  put(b.group, ball(0.055, b.glow('coral', 2.2), 14), 0, 0, 0.085);
  for (const r of [0.03, 0.058]) put(b.group, torus(r, 0.003, b.m('metal')), 0, 0, 0.1 + (0.06 - r) * 0.6);
});

registerProp('vergroesserer', (b) => {
  const wood = b.m({ color: 'wood', grime: 1 }), metal = b.m('metal'), dark = black(b);
  put(b.group, rbox(0.8, 0.05, 0.6, wood, 0), 0, 0.78, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(b.group, rbox(0.05, 0.76, 0.05, wood, 0), x * 0.36, 0.38, z * 0.26);
  put(b.group, rbox(0.42, 0.03, 0.38, b.m({ color: 'white' }), 0), 0, 0.82, 0.04);
  rod(b.group, [0, 0.82, -0.18], [0, 1.6, -0.18], 0.018, metal);
  put(b.group, rbox(0.12, 0.08, 0.22, dark), 0, 1.36, -0.08);
  put(b.group, cyl(0.055, 0.08, 0.24, dark, 16), 0, 1.45, 0.05); put(b.group, cyl(0.035, 0.03, 0.09, metal, 14), 0, 1.27, 0.05);
  put(b.group, b.sign(tr('NICHT\nEINSCHALTEN'), { width: 0.16, aspect: 1.8 }), 0.22, 0.815, 0.27, deg(-80));
  b.collide(0.8, 0.6, 1.2);
});
