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

registerProp('stimmlicht', (b) => {
  /** Licht, das die Stimme macht: ein Punktlicht ohne Gehäuse. api: set(x, z, stärke) in Weltkoordinaten */
  const lamp = b.ctx.addLamp({ position: b.group.localToWorld(new THREE.Vector3(0, 1.7, 0)), color: 'cream', range: b.p('range', 13), intensity: 0, immune: true });
  b.api('set', ((x: number, z: number, v: number) => { lamp.light?.position.setX(x).setZ(z); lamp.setIntensity?.(v); }) as never);
  b.group.userData.dispose = () => lamp.remove?.();
});
