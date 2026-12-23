import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';
import { bauartVon } from '../src/world/build/tuerblatt';
import { bilderrahmen, PROFIL, rundrahmen, steg } from '../src/world/build/profile';

const bau = () => { const camera = new THREE.PerspectiveCamera(); return { camera, w: new World({ scene: new THREE.Scene(), camera, def: L }) }; };
const tueren = L.connections.filter((c) => c.type === 'door');

/** Zeigt jedes Dreieck dahin, wohin seine Normale zeigt? Sonst ist die Leiste von vorn unsichtbar. */
function verkehrt(g: THREE.BufferGeometry): number {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.index!, v = [0, 1, 2].map(() => new THREE.Vector3()), q = new THREE.Vector3();
  let schlecht = 0;
  for (let i = 0; i < ix.count; i += 3) {
    v.forEach((a, k) => a.fromBufferAttribute(p, ix.getX(i + k)));
    const f = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
    if (f.length() > 1e-9 && f.dot(q.fromBufferAttribute(n, ix.getX(i))) <= 0) schlecht++;
  }
  return schlecht;
}

describe('Hülle der Räume', () => {
  it('Leisten und Rahmen zeigen nach außen, auf allen vier Wänden', () => {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial();
    bilderrahmen(g, 1, 0.6, PROFIL.bekleidung, m); rundrahmen(g, 1, 0.6, 0.1, steg(0.03, 0.01), m);
    for (const o of g.children) expect(verkehrt((o as THREE.Mesh).geometry)).toBe(0);
    const { w } = bau();
    for (const id of ['sonnengang', 'regie', 'teekueche']) {
      const trim = w.room(id)!.group.children.find((o) => o.name === 'trim') as THREE.Mesh;
      expect(verkehrt(trim.geometry), id).toBe(0);
    }
    w.dispose();
  });

  it('Jede Bauart kommt vor, Schilder sind auf beiden Seiten und verschwinden im Ganzen', () => {
    const { w } = bau();
    expect(new Set(tueren.map((c) => bauartVon([c.a, c.b], c.door ?? {}))).size).toBe(5);
    for (const c of tueren) {
      const texte: THREE.Object3D[] = [];
      w.door(c.id)!.object.traverse((o) => { if (o.userData.setText) texte.push(o); });
      expect(texte.length, c.id).toBe(c.door?.label ? 2 : 0);
      for (const t of texte) { expect(t.userData.text).toBe(c.door!.label); expect(t.children.length).toBeGreaterThan(0); }
    }
    w.dispose();
  });

  it('Beschläge ragen nicht weiter als 9 cm vor, unten bleibt ein Spalt', () => {
    const { w } = bau();
    for (const c of tueren) {
      const d = w.door(c.id)!;
      if (d.isOpen) continue;
      d.object.updateWorldMatrix(true, true);
      const box = new THREE.Box3().setFromObject(d.object), quer = d.place.axis === 'x' ? [box.min.z, box.max.z] : [box.min.x, box.max.x], y = d.place.y ?? 0;
      expect(quer[1] - d.place.plane, c.id).toBeLessThan(0.14); expect(d.place.plane - quer[0], c.id).toBeLessThan(0.14);
      expect(box.min.y - y, c.id).toBeGreaterThan(0.015); expect(box.max.y - y, c.id).toBeLessThanOrEqual(d.place.height);
    }
    w.dispose();
  });

  it('Gezeichnet wird die Seite, vor der man steht, und die Klinke geht beim Öffnen herunter', () => {
    const { w, camera } = bau(), d = w.door('tuer_tee')!, klinken: THREE.Object3D[] = [], seiten: THREE.Object3D[] = [];
    d.object.traverse((o) => { if (o.name === 'griff') klinken.push(o); if (o.name === 'vorn' || o.name === 'hinten') seiten.push(o); });
    const sicht = (dx: number): string => {
      camera.position.set(d.center.x + dx, 1.6, d.center.z); camera.updateMatrixWorld(true); d.update(0.016);
      const n = new THREE.Vector3(), zu = new THREE.Vector3();
      for (const s of seiten) { s.updateWorldMatrix(true, false); s.getWorldDirection(n); s.getWorldPosition(zu); zu.subVectors(camera.position, zu); if (n.dot(zu) > 0) expect(s.visible).toBe(true); }
      return seiten.map((s) => s.visible).join();
    };
    const a = sicht(-2), b = sicht(2);
    expect(a).not.toBe(b);
    d.unlock(); d.open('script');
    for (let i = 0; i < 4; i++) d.update(0.016);
    for (const k of klinken) {
      expect(Math.abs(k.rotation.z)).toBeGreaterThan(0.1);
      // Die Spitze zeigt nach unten
      const g = new THREE.Box3().setFromObject((k.children[0] as THREE.Mesh)); expect(g.min.y).toBeLessThan(d.center.y);
      const hub = k.userData.hub as number, zur = Math.sign(new THREE.Box3().setFromBufferAttribute((k.children[0] as THREE.Mesh).geometry.getAttribute('position') as THREE.BufferAttribute).getCenter(new THREE.Vector3()).x);
      expect(zur * Math.sin(hub)).toBeLessThan(0);
    }
    for (let i = 0; i < 120; i++) d.update(0.016);
    for (const k of klinken) expect(k.rotation.z).toBeCloseTo(0);
    w.dispose();
  });
});
