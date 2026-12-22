import * as THREE from 'three';
import { cyl, part, put, rbox } from '../build/shapes';
import { registerProp } from './registry';

/** Requisiten der Fassung 5: Lichtbildvortrag im Sendesaal, Stimmlicht im Hallraum (der Raum selbst: schallkammer.ts). */

const deg = THREE.MathUtils.degToRad;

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

registerProp('stimmlicht', (b) => {
  /** Licht, das die Stimme macht: ein Punktlicht ohne Gehäuse. api: set(x, z, stärke) in Weltkoordinaten */
  const lamp = b.ctx.addLamp({ position: b.group.localToWorld(new THREE.Vector3(0, 1.7, 0)), color: 'cream', range: b.p('range', 13), intensity: 0, immune: true });
  b.api('set', ((x: number, z: number, v: number) => { lamp.light?.position.setX(x).setZ(z); lamp.setIntensity?.(v); }) as never);
  b.group.userData.dispose = () => lamp.remove?.();
});
