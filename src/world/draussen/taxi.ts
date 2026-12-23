import * as THREE from 'three';
import { buildAuto } from './autos';
import { Mesher } from './mesher';

/** Taxi Krüger: cremefarbene Limousine, Front nach Westen, Ursprung in der Mitte auf der Straße. Dachschild, Scheinwerfer und Rückleuchten leuchten selbst. */
export function buildTaxi(): { geo: THREE.BufferGeometry; lichtGeo: THREE.BufferGeometry; lichtMat: THREE.MeshBasicMaterial } {
  const m = new Mesher();
  buildAuto(m, { x: 0, z: 0, rot: -90, art: 'limousine', farbe: '#D9C08A' });
  m.box('#1c1a18', 0.15, 1.39, 0, 0.16, 0.05, 0.5);

  // Bild: oben das Schild, darunter links Weiß, rechts Rot (auslaufende Punkte)
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#ffd35a'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#1a1208'; g.font = '800 44px "Helvetica Neue", Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI', 64, 35);
    for (const [x, farbe] of [[32, '255,240,205'], [96, '255,60,30']] as const) {
      const v = g.createRadialGradient(x, 96, 0, x, 96, 31);
      v.addColorStop(0, `rgba(${farbe},1)`); v.addColorStop(0.22, `rgba(${farbe},.8)`); v.addColorStop(0.36, `rgba(${farbe},.16)`); v.addColorStop(1, `rgba(${farbe},0)`);
      g.fillStyle = v; g.fillRect(x - 32, 64, 64, 64);
    }
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const pos: number[] = [], uv: number[] = [];
  /** Tafel in der Ebene x = const (`quer`) oder z = const, `s`: Richtung, in die sie schaut. */
  const tafel = (x: number, y: number, z: number, b: number, h: number, quer: boolean, s: 1 | -1, u0: number, u1: number, v0: number, v1: number): void => {
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      const w = (i * b) / 2;
      pos.push(quer ? x : x + w * s, y + (j * h) / 2, quer ? z - w * s : z);
      uv.push(i < 0 ? u0 : u1, j < 0 ? v0 : v1);
    }
  };
  for (const s of [1, -1] as const) {
    tafel(0.15 + s * 0.07, 1.49, 0, 0.46, 0.18, true, s, 0, 1, 0.5, 1);
    tafel(0.15, 1.49, s * 0.23, 0.14, 0.18, false, s, 0.02, 0.06, 0.9, 0.98);
    // Scheinwerfer vorn (Westen), Rückleuchten hinten
    tafel(-2.32, 0.63, s * 0.63, 0.5, 0.5, true, -1, 0, 0.5, 0, 0.5);
    tafel(2.3, 0.62, s * 0.66, 0.42, 0.32, true, 1, 0.5, 1, 0, 0.5);
  }
  const lichtGeo = new THREE.BufferGeometry();
  lichtGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  lichtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return { geo: m.build(), lichtGeo, lichtMat: new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }) };
}
