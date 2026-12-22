import * as THREE from 'three';
import { cyl, part, put, rbox } from '../build/shapes';
import { registerProp } from './registry';
import { rod, useEvent } from './rooms2';
import { tr } from '../../i18n/lang';

/** Requisiten der Fassung 5: Lichtbildvortrag im Sendesaal, Hallraum neben dem Archiv. */

const deg = THREE.MathUtils.degToRad;
const clamp = THREE.MathUtils.clamp;

registerProp('leinwand', (b) => {
  /**
   * Rollleinwand, hängt mit der Oberkante am Ursprung. Schaut nach +Z. params: w, h (Bildfläche).
   * api: setDown(an), setTexture(Textur oder null). Das Bild leuchtet selbst und wirft etwas Licht in den Saal.
   */
  const w = b.p('w', 4.2), h = b.p('h', 2.8), black = b.m({ color: 'black' });
  const roll = put(b.group, cyl(0.07, 0.07, w + 0.5, b.m('metal'), 10), 0, 0, 0, 0, 0, Math.PI / 2);
  roll.castShadow = false;
  const cloth = put(b.group, part('tuch'));
  const border = put(cloth, new THREE.Mesh(new THREE.PlaneGeometry(w + 0.24, h + 0.24), black), 0, -h / 2 - 0.12, 0);
  const picture = new THREE.MeshBasicMaterial({ color: 0x0d0b09, toneMapped: false });
  const face = put(cloth, new THREE.Mesh(new THREE.PlaneGeometry(w, h), picture), 0, -h / 2 - 0.12, 0.012);
  put(cloth, rbox(w + 0.3, 0.05, 0.05, b.m('metal'), 0), 0, -h - 0.26, 0);
  const lamp = b.ctx.addLamp({ position: b.group.localToWorld(new THREE.Vector3(0, -h / 2, 1.6)), color: 'cream', range: 9, intensity: 0.5, immune: true });
  lamp.setOn?.(false);
  let down = 0, want = 0, tex: THREE.Texture | null = null;
  cloth.visible = false;
  b.onUpdate((dt) => {
    if (down === want) return;
    down = want > down ? Math.min(1, down + dt * 0.5) : Math.max(0, down - dt * 0.8);
    cloth.visible = down > 0.01;
    cloth.scale.y = Math.max(0.01, down);
  });
  b.api('setDown', ((on: boolean) => { want = on ? 1 : 0; }) as never);
  b.api('setTexture', ((next: THREE.Texture | null) => {
    tex?.dispose();
    tex = next;
    picture.map = next;
    picture.color.set(next ? 0xffffff : 0x0d0b09);
    picture.needsUpdate = true;
    lamp.setOn?.(!!next);
  }) as never);
  b.anchor('screen', face);
  b.group.userData.dispose = () => { tex?.dispose(); picture.dispose(); face.geometry.dispose(); border.geometry.dispose(); lamp.remove?.(); };
});

registerProp('diaprojektor', (b) => {
  /** Diaprojektor mit Rundmagazin auf einem Rolltisch. Strahlt nach +Z. params: dist, w, h, rise (Strahl). api: setOn(an), click() */
  const metal = b.m('metal'), body = b.m({ color: 'cream', roughness: 0.4 } as never), dark = b.m({ color: 'black' });
  for (const x of [-0.22, 0.22]) for (const z of [-0.2, 0.2]) rod(b.group, [x, 0, z], [x, 1.12, z], 0.013, metal);
  for (const y of [0.35, 1.12]) put(b.group, rbox(0.52, 0.025, 0.48, b.m('wood'), 0), 0, y, 0);
  put(b.group, rbox(0.32, 0.15, 0.36, body, 0.015), 0, 1.21, 0);
  put(b.group, cyl(0.04, 0.045, 0.14, dark, 14), 0, 1.22, 0.24, Math.PI / 2);
  const tray = put(b.group, part('magazin'), 0, 1.33, -0.02);
  put(tray, cyl(0.17, 0.17, 0.07, dark, 28));
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; put(tray, rbox(0.012, 0.075, 0.05, body, 0), Math.sin(a) * 0.145, 0.01, Math.cos(a) * 0.145, 0, a); }
  const glow = put(b.group, part('licht'));
  put(glow, cyl(0.032, 0.032, 0.01, b.glow('cream', 4), 14), 0, 1.22, 0.315, Math.PI / 2);
  // Strahl als vierseitige Pyramide
  const d = b.p('dist', 7.4), w = b.p('w', 4.2) / 2, h = b.p('h', 2.8) / 2, y0 = 1.22, yc = y0 + b.p('rise', 1.1), z0 = 0.33;
  const c = [[-w, yc - h, d], [w, yc - h, d], [w, yc + h, d], [-w, yc + h, d]], v: number[] = [];
  for (let i = 0; i < 4; i++) v.push(0, y0, z0, ...c[i], ...c[(i + 1) % 4]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe9c0, transparent: true, opacity: 0.018, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = put(glow, new THREE.Mesh(geo, beamMat)); beam.castShadow = false;
  glow.visible = b.p('on', false);
  let turn = 0;
  b.onUpdate((dt, t) => {
    const left = turn - tray.rotation.y;
    if (left > 0.001) tray.rotation.y += Math.min(left, dt * 2.6);
    beamMat.opacity = 0.017 + Math.sin(t * 31) * 0.002;
  });
  b.api('setOn', ((on: boolean) => { glow.visible = on; }) as never);
  b.api('click', (() => { turn += Math.PI / 10; }) as never);
  b.collide(0.55, 0.5, 1.4);
  b.group.userData.dispose = () => { geo.dispose(); beamMat.dispose(); };
});

registerProp('platzkarte', (b) => {
  // Reservierungskarte auf einem Klappstuhl des Saals. Der Ursprung ist der Sitzplatz.
  put(b.group, b.sign(b.p('text', '0417'), { width: 0.2, aspect: 2, bg: '#efe6cf', fg: '#3a2a20' }), 0, 0.78, -0.14, deg(-8));
});

registerProp('reflektor', (b) => {
  /** Gewölbte Gipsplatte, wirft den Schall zurück. params: w, h, hang (hängt, sonst steht sie am Boden und ist fest) */
  const w = b.p('w', 1.6), h = b.p('h', 2.6), hang = b.p('hang', false), m = b.m({ color: 'white', roughness: 0.55, doubleSided: true, grime: 0.6 } as never);
  const g = new THREE.CylinderGeometry(w * 0.9, w * 0.9, h, 14, 1, true, -0.6, 1.2);
  const mesh = put(b.group, new THREE.Mesh(g, m), 0, hang ? 0 : h / 2 + 0.05, -w * 0.78);
  mesh.userData.ownGeometry = true; mesh.castShadow = true; mesh.receiveShadow = true;
  if (hang) for (const s of [-1, 1]) rod(b.group, [s * w * 0.35, h / 2, 0], [s * w * 0.35, h / 2 + 0.9, 0], 0.006, b.m('metal'), 4);
  else { put(b.group, rbox(w * 0.9, 0.06, 0.4, b.m('metal'), 0), 0, 0.03, 0); b.collide(w, 0.4, h); }
});

registerProp('filzvorhang', (b) => {
  /** Schwerer Filz auf einer Schiene, zuerst zur Seite gerafft. Ursprung ist der rote Griff, damit Ziel und Blick dort landen. params: w, h. api: close(zu) */
  const w = b.p('w', 3), h = b.p('h', 3), mid = w * 0.28, felt = b.m({ color: 'ink', roughness: 1, grime: 1.2, doubleSided: true } as never);
  put(b.group, cyl(0.025, 0.025, w + 0.2, b.m('metal'), 8), mid, h + 0.05, 0.12, 0, 0, Math.PI / 2);
  const g = put(b.group, part('filz'), mid - w / 2, 0, 0.12);
  const n = 40, geo = new THREE.PlaneGeometry(1, h, n, 1), p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5; p.setXYZ(i, u, p.getY(i) + h / 2 + 0.02, Math.sin(u * Math.PI * 14) * 0.07); }
  geo.computeVertexNormals();
  const cloth = put(g, new THREE.Mesh(geo, felt)); cloth.userData.ownGeometry = true; cloth.receiveShadow = true;
  let k = 0.2, want = 0.2;
  cloth.scale.x = w * k;
  b.onUpdate((dt) => { if (k === want) return; k = clamp(k + dt * 0.45, 0, want); cloth.scale.x = w * k; });
  b.api('close', ((on: boolean) => { want = on ? 1 : 0.2; if (!on) { k = want; cloth.scale.x = w * k; } }) as never);
  const grip = put(b.group, part('griff'), 0, 1.2, 0.24);
  put(grip, rbox(0.05, 0.3, 0.05, b.m({ color: 'coral' }), 0.01));
  // Unsichtbare Fläche zum Anfassen: das ganze geraffte Bündel samt Griff, nicht nur der schmale Griff
  const touch = put(b.group, part('anfassen'), -w * 0.02, h / 2, 0.24);
  touch.add(new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, h, 0.12), new THREE.MeshBasicMaterial({ visible: false })));
  useEvent(b, 'filzvorhang', b.p('prompt', null as string | null));
});

registerProp('hallanlage', (b) => {
  /** Lautsprecher auf einem Ständer mit Bandschleife und Schalter. api: run(an) */
  const wood = b.m('wood'), dark = b.m({ color: 'black', roughness: 1 } as never), metal = b.m('metal');
  put(b.group, rbox(0.7, 0.75, 0.5, metal, 0.015), 0, 0.375, 0);
  put(b.group, rbox(0.62, 0.85, 0.44, wood, 0.02), 0, 1.18, 0);
  put(b.group, cyl(0.22, 0.22, 0.02, dark, 22), 0, 1.08, 0.225, Math.PI / 2);
  put(b.group, cyl(0.08, 0.08, 0.02, dark, 16), 0, 1.44, 0.225, Math.PI / 2);
  const cone = put(b.group, part('membran'), 0, 1.08, 0.238);
  put(cone, cyl(0.09, 0.17, 0.015, b.m({ color: 'brown', roughness: 1 } as never), 20), 0, 0, 0, Math.PI / 2);
  const reel = put(b.group, part('schleife'), 0, 0.5, 0.262);
  put(reel, cyl(0.13, 0.13, 0.014, b.m({ color: 'paper' }), 20), 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; put(reel, cyl(0.03, 0.03, 0.02, dark, 10), Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0, Math.PI / 2); }
  const lampOn = b.glow('coral', 3), lampOff = b.m({ color: 'brown' });
  const light = put(b.group, part('lampe'), 0.27, 0.62, 0.258);
  const bulb = put(light, cyl(0.018, 0.018, 0.012, lampOn, 10), 0, 0, 0, Math.PI / 2);
  put(b.group, b.sign(tr('NICHT ABSCHALTEN'), { width: 0.4, aspect: 6, bg: '#efe6cf', fg: '#7a1f16' }), 0, 0.27, 0.256);
  let on = true;
  b.onUpdate((dt, t) => { if (!on) return; reel.rotation.z -= dt * 1.9; cone.position.z = 0.238 + Math.max(0, Math.sin(t * 0.9)) * Math.sin(t * 90) * 0.004; });
  b.api('run', ((v: boolean) => { on = v; bulb.material = v ? lampOn : lampOff; }) as never);
  b.collide(0.72, 0.52, 1.6);
});

registerProp('stimmlicht', (b) => {
  /** Licht, das die Stimme macht: ein Punktlicht ohne Gehäuse. api: set(x, z, stärke) in Weltkoordinaten */
  const lamp = b.ctx.addLamp({ position: b.group.localToWorld(new THREE.Vector3(0, 1.7, 0)), color: 'cream', range: b.p('range', 13), intensity: 0, immune: true });
  b.api('set', ((x: number, z: number, v: number) => { lamp.light?.position.setX(x).setZ(z); lamp.setIntensity?.(v); }) as never);
  b.group.userData.dispose = () => lamp.remove?.();
});
