import { beforeAll, describe, expect, it } from 'vitest';
import { Bone, Group, Matrix4, Mesh, Object3D, PerspectiveCamera, Scene } from 'three';
import { installMatrixMemo, setAsleep } from '@core/matrices';

/** Weltmatrix ohne jedes Merken, nur aus Position, Drehung und Größe der ganzen Kette. */
function fresh(o: Object3D): Matrix4 {
  const own = new Matrix4().compose(o.position, o.quaternion, o.scale);
  return o.parent ? fresh(o.parent).multiply(own) : own;
}
const same = (o: Object3D): void => fresh(o).elements.forEach((v, i) => expect(o.matrixWorld.elements[i]).toBeCloseTo(v, 9));

beforeAll(() => installMatrixMemo());

describe('Lagematrizen', () => {
  it('stimmen nach beliebigen Bewegungen, Umhängen und Zwischenabfragen', () => {
    let s = 7;
    const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const scene = new Scene(), all: Object3D[] = [];
    for (let i = 0; i < 60; i++) { const o = [new Group(), new Mesh(), new Bone()][i % 3]; (i < 6 ? scene : all[(rnd() * i) | 0]).add(o); all.push(o); }
    for (let round = 0; round < 80; round++) {
      for (let k = 0; k < 4; k++) {
        const o = all[(rnd() * all.length) | 0], art = rnd();
        if (art < 0.4) o.position.set(rnd(), rnd(), rnd());
        else if (art < 0.6) o.rotation.y = rnd() * 6;
        else if (art < 0.7) o.scale.setScalar(0.5 + rnd());
        else if (art < 0.8) o.updateWorldMatrix(true, false); // liest nur, darf den Kindern nichts wegnehmen
        else if (art < 0.9) o.updateMatrix();
        else { const to = all[(rnd() * all.length) | 0]; let inside = false; to.traverseAncestors((a) => { inside ||= a === o; }); if (to !== o && !inside) to.add(o); }
      }
      scene.updateMatrixWorld();
      all.forEach(same);
    }
  });

  it('rechnet Stehendes nicht noch einmal', () => {
    const scene = new Scene(), o = new Group();
    scene.add(o);
    scene.updateMatrixWorld();
    let n = 0;
    const own = o.updateMatrix;
    o.updateMatrix = function () { n++; own.call(this); };
    scene.updateMatrixWorld();
    expect(n).toBe(0);
    o.position.x = 2;
    scene.updateMatrixWorld();
    expect(n).toBe(1);
  });

  it('holt schlafende Teile nach, sobald sie aufwachen oder jemand fragt', () => {
    const scene = new Scene(), room = new Group(), thing = new Group();
    scene.add(room.add(thing));
    scene.updateMatrixWorld();
    setAsleep(room, true);
    room.position.x = 3; thing.position.y = 1;
    scene.updateMatrixWorld();
    expect(thing.matrixWorld.elements[12]).toBe(0);
    thing.updateWorldMatrix(true, false);
    same(thing);
    thing.position.y = 2;
    setAsleep(room, false);
    scene.updateMatrixWorld();
    same(thing);
  });

  it('hält die Kamera samt Umkehrmatrix aktuell', () => {
    const scene = new Scene(), cam = new PerspectiveCamera();
    scene.add(cam);
    cam.position.set(1, 2, 3);
    scene.updateMatrixWorld();
    same(cam);
    expect(cam.matrixWorldInverse.elements[12]).toBeCloseTo(-1);
  });
});
