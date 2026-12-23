import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cullOutside, FULL_SCREEN, throughOpening } from '../src/world/core/portals';
import { bake, put, rbox } from '../src/world/build/shapes';
import { lazyTexture } from '../src/world/build/lazyTexture';
import { World } from '../src/world/World';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import '../src/world/props';

const camera = (yaw = 0): THREE.PerspectiveCamera => {
  const c = new THREE.PerspectiveCamera(72, 16 / 9, 0.05, 100);
  c.rotation.y = yaw; c.updateMatrixWorld();
  return c;
};
const pv = (c: THREE.Camera): THREE.Matrix4 => new THREE.Matrix4().multiplyMatrices((c as THREE.PerspectiveCamera).projectionMatrix, c.matrixWorldInverse);
const door = (x: number, z: number): THREE.Box3 => new THREE.Box3(new THREE.Vector3(x - 0.5, -1.5, z - 0.1), new THREE.Vector3(x + 0.5, 1.3, z + 0.1));

describe('Blick durch Türen', () => {
  it('schneidet auf die Öffnung zu und verwirft, was hinten oder daneben liegt', () => {
    const m = pv(camera());
    const r = throughOpening(door(0, -4), m, FULL_SCREEN)!;
    expect(r[0]).toBeGreaterThan(-0.2); expect(r[2]).toBeLessThan(0.2);
    expect(throughOpening(door(0, 4), m, FULL_SCREEN)).toBeNull();
    expect(throughOpening(door(12, -4), m, FULL_SCREEN)).toBeNull();
    // zweite Tür, die durch die erste nicht zu sehen ist
    expect(throughOpening(door(3, -8), m, r)).toBeNull();
    // mitten in der Öffnung: nichts wegschneiden
    expect(throughOpening(door(0, 0), m, r)).toEqual(r);
  });

  it('lässt weg, was neben der Öffnung hinter der Wand liegt, und behält, was durch eine von mehreren zu sehen ist', () => {
    const cam = camera(), m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const root = new THREE.Group(), at = (x: number): THREE.Mesh => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3)); o.position.set(x, 1.6, -8); root.add(o); return o; };
    const mitte = at(0), daneben = at(5), links = at(-5), kind = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1));
    kind.position.x = -5; daneben.add(kind); root.updateMatrixWorld(true);
    const tuer = throughOpening(new THREE.Box3(new THREE.Vector3(-0.5, 0, -4.1), new THREE.Vector3(0.5, 2.1, -3.9)), m, FULL_SCREEN)!;
    const weg: THREE.Object3D[] = [];
    cullOutside(root, m, [tuer], weg);
    expect(weg).toEqual([daneben, links]);
    for (const o of weg.splice(0)) o.layers.mask = 1;
    cullOutside(root, m, [tuer, [-1, -1, -0.2, 1]], weg);
    expect(weg).toEqual([daneben]);
    for (const o of weg.splice(0)) o.layers.mask = 1;
    cullOutside(root, m, [tuer, FULL_SCREEN], weg);
    expect(weg).toEqual([]);
    cullOutside(root, m, [], weg);
    expect(weg).toEqual([mitte, daneben, kind, links]);
  });

  it('lässt den eigenen Raum stehen, stellt alles wieder her und rührt die Sichtbarkeit der Räume nicht an', () => {
    const cam = camera();
    const world = new World({ scene: new THREE.Scene(), camera: cam, def: studioMorgenrot });
    for (const d of world.doors()) if (!d.locked) d.open();
    const own = world.room(world.currentRoom!)!;
    const eye = world.player.position;
    for (let k = 0; k < 8; k++) {
      cam.position.set(eye.x, 1.6, eye.z); cam.rotation.set(0, (k * Math.PI) / 4, 0); cam.updateMatrixWorld(true);
      const before = [...world.rooms.values()].map((r) => [r.visible, r.group.visible]);
      const undo = world.cullRooms();
      expect(own.group.visible).toBe(true);
      undo();
      expect([...world.rooms.values()].map((r) => [r.visible, r.group.visible])).toEqual(before);
    }
  });
});

describe('Requisiten zusammenfassen', () => {
  const mats = Array.from({ length: 5 }, () => new THREE.MeshStandardMaterial());
  const build = (): THREE.Group => { const g = new THREE.Group(); mats.forEach((m, i) => { put(g, rbox(0.2, 0.2, 0.2, m), i, 0, 0, 0, 0.3); put(g, rbox(0.1, 0.1, 0.1, m), i, 1, 0); }); return g; };
  const casters = (g: THREE.Object3D): THREE.Mesh[] => { const out: THREE.Mesh[] = []; g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.castShadow) out.push(o as THREE.Mesh); }); return out; };

  it('behält Form und Normalen, ein Mesh je Material und ein Schattenkörper', () => {
    const g = build(), before = new THREE.Box3().setFromObject(g, true);
    bake(g);
    expect(g.children).toHaveLength(6);
    expect(casters(g)).toHaveLength(1);
    const after = new THREE.Box3().setFromObject(g, true);
    expect(after.min.distanceTo(before.min)).toBeLessThan(1e-5);
    expect(after.max.distanceTo(before.max)).toBeLessThan(1e-5);
    const n = (g.children[0] as THREE.Mesh).geometry.attributes.normal;
    for (let i = 0; i < n.count; i++) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 4);
  });

  it('macht aus einer Sammlung wieder nur einen Schattenkörper', () => {
    const all = new THREE.Group();
    for (let i = 0; i < 3; i++) { const g = build(); g.position.z = i; bake(g); all.add(g); }
    bake(all);
    expect(casters(all)).toHaveLength(1);
  });
});

describe('Bilder nach Bedarf', () => {
  it('malt erst beim Lesen, gibt die Fläche nach dem Hochladen frei und malt danach neu', () => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = (() => ({})) as never;
    try {
      let painted = 0;
      const { texture, repaint } = lazyTexture(64, 32, () => { painted++; });
      expect(painted).toBe(0);
      expect((texture.image as HTMLCanvasElement).width).toBe(64);
      void texture.image;
      expect(painted).toBe(1);
      texture.onUpdate!(texture as never);
      const v = texture.version;
      repaint();
      expect(texture.version).toBeGreaterThan(v);
      expect((texture.image as HTMLCanvasElement).height).toBe(32);
      expect(painted).toBe(2);
    } finally { HTMLCanvasElement.prototype.getContext = get; }
  });
});
