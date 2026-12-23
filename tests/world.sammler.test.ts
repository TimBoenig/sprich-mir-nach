import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { greifStrahl } from '@core/layers';
import { installMatrixMemo } from '@core/matrices';
import { Sammler } from '../src/world/core/sammler';

beforeAll(() => installMatrixMemo());

const rot = new THREE.MeshBasicMaterial(), blau = new THREE.MeshBasicMaterial();
const wuerfel = new THREE.BoxGeometry(0.5, 0.5, 0.5);

function raum(): { scene: THREE.Scene; g: THREE.Group; props: THREE.Group[]; s: Sammler } {
  const scene = new THREE.Scene(), g = new THREE.Group(), props: THREE.Group[] = [];
  g.position.y = 1;
  scene.add(g);
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Group();
    p.position.set(i, 0, 2);
    for (const m of [rot, blau]) { const t = new THREE.Mesh(wuerfel, m); t.castShadow = true; t.position.y = m === rot ? 0 : 1; p.add(t); }
    g.add(p); props.push(p);
  }
  const s = new Sammler(g);
  for (const _ of s.bauen()); // in einem Zug
  scene.updateMatrixWorld();
  s.pruefen([]);
  return { scene, g, props, s };
}

/** Mittelpunkte aller Dreiecke, die eine Kamera (oder der Schatten) sieht, ohne die auf einen Punkt gelegten. */
function dreiecke(scene: THREE.Scene, schatten: boolean): string[] {
  const out: string[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  scene.updateMatrixWorld();
  scene.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !(m.layers.mask & 1) || (schatten ? !m.castShadow : (m.material as THREE.Material).name === 'nur-schatten')) return;
    const p = m.geometry.attributes.position, ix = m.geometry.index!;
    for (let i = 0; i < ix.count; i += 3) {
      if (ix.getX(i) === ix.getX(i + 1)) continue;
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, ix.getX(i + k)).applyMatrix4(m.matrixWorld));
      out.push(a.add(b).add(c).toArray().map((x) => (x / 3).toFixed(3)).join());
    }
  });
  return out.sort();
}
/** So sähe dasselbe ohne Sammler aus. */
function einzeln(scene: THREE.Scene): string[] {
  const k = new THREE.Scene();
  const nimm = (o: THREE.Object3D, an: THREE.Object3D): void => {
    for (const c of o.children) {
      if (c.name === 'sammel') continue;
      const n = (c as THREE.Mesh).isMesh ? new THREE.Mesh((c as THREE.Mesh).geometry, (c as THREE.Mesh).material) : new THREE.Group();
      n.position.copy(c.position); n.quaternion.copy(c.quaternion); n.scale.copy(c.scale); n.visible = c.visible;
      an.add(n); nimm(c, n);
    }
  };
  nimm(scene, k);
  return dreiecke(k, false);
}
const stimmt = (scene: THREE.Scene): void => {
  const soll = einzeln(scene);
  expect(dreiecke(scene, false)).toEqual(soll);
  expect(dreiecke(scene, true)).toEqual(soll);
};

describe('Sammler', () => {
  it('zeichnet dasselbe mit weniger Aufrufen', () => {
    const { scene, s } = raum();
    let n = 0;
    scene.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && o.layers.mask & 1) n++; });
    expect(n).toBe(3); // rot, blau, Schattenkörper statt acht Würfel
    expect(s.koerper).toHaveLength(1);
    stimmt(scene);
  });

  it.each<[string, (r: ReturnType<typeof raum>) => void]>([
    ['bewegt', ({ props }) => { props[1].position.x += 0.4; }],
    ['versteckt', ({ props }) => { props[1].visible = false; }],
    ['weggenommen', ({ props }) => { props[1].removeFromParent(); }],
    ['umgehängt', ({ props, scene }) => { scene.add(props[1]); }],
    ['ein Teil versteckt', ({ props }) => { props[1].children[0].visible = false; }],
    ['andere Form', ({ props }) => { (props[1].children[0] as THREE.Mesh).geometry = new THREE.BoxGeometry(1, 1, 1); }],
    ['alles bewegt', ({ props }) => { for (const p of props) p.position.z += 1; }],
  ])('lässt los, was sich ändert: %s', (_name, tun) => {
    const r = raum();
    tun(r);
    r.scene.updateMatrixWorld();
    r.s.pruefen([]);
    stimmt(r.scene);
  });

  it('lässt ein Teil mit neuem Material los und behält den Rest', () => {
    const { scene, s, props } = raum(), vorher = s.zahl, teil = props[2].children[0] as THREE.Mesh;
    teil.material = new THREE.MeshBasicMaterial();
    s.pruefen([]);
    expect(teil.layers.mask).toBe(1);
    expect(teil.castShadow).toBe(true);
    expect(s.zahl).toBe(vorher - 1);
    stimmt(scene);
  });

  it('übersteht ein Bild, in dem die Welt etwas nur kurz ausblendet, und neu gerechnete Lagen', () => {
    const { scene, s, props } = raum(), vorher = s.zahl;
    props[0].visible = false;
    s.pruefen([props[0]]);
    props[0].visible = true;
    scene.updateMatrixWorld(true);
    s.pruefen([]);
    expect(s.zahl).toBe(vorher);
  });

  it('Strahlen treffen das Original, nicht das Sammelmesh', () => {
    const { scene, props } = raum(), strahl = greifStrahl(new THREE.Vector3(2, 1, 10), new THREE.Vector3(0, 0, -1));
    expect(strahl.intersectObject(scene, true).map((h) => h.object)[0]).toBe(props[2].children[0]);
  });
});
