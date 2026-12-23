// Umgebung vor dem Haus (src/world/game/surroundings.ts): Lageplan, Verhalten bei Nacht und Verfall, Aufwand.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createSurroundings, HOUSE_KEEPOUT, HOUSES, LAMPS, STREET, TREES, WATCHER_STAGES, watcherStage } from '../src/world/game/surroundings';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';

const camera = (): THREE.PerspectiveCamera => {
  const c = new THREE.PerspectiveCamera(72, 16 / 9, 0.05, 200);
  c.position.set(4, 1.6, 7.7); // Vorplatz, Blick nach Süden zur Straße
  c.lookAt(4, 1.6, 30);
  c.updateMatrixWorld();
  return c;
};

describe('Umgebung: Lageplan', () => {
  it('nichts steht im Haus oder auf dem Vorplatz', () => {
    // Ganz unterirdische Räume (Archiv, Heizungskeller, Schlafsaal) stören draußen niemanden
    const rooms = studioMorgenrot.rooms.filter((r) => (r.y ?? 0) + (r.h ?? 2.8) > 0.3).map((r) => {
      // Von Treppen ragt nur das obere Ende aus der Erde
      const halb = r.stairs?.high === 'w' ? r.w / 2 : r.w;
      return { x0: r.x, x1: r.x + halb, z0: r.z, z1: r.z + r.d };
    });
    const hit = (x: number, z: number, pad: number) => rooms.some((r) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad);
    for (const t of TREES) expect(hit(t.x, t.z, 1.5), `Baum ${t.x},${t.z}`).toBe(false);
    for (const h of HOUSES) expect(hit(h.x, h.z, Math.max(h.w, h.d) / 2), `Haus ${h.x},${h.z}`).toBe(false);
    for (const l of LAMPS) expect(hit(l.x, l.z, 0.5)).toBe(false);
    for (const r of rooms) { expect(r.x0).toBeGreaterThan(HOUSE_KEEPOUT.x0); expect(r.x1).toBeLessThan(HOUSE_KEEPOUT.x1); expect(r.z1).toBeLessThan(HOUSE_KEEPOUT.z1); }
  });
  it('die Straße liegt südlich vom Vorplatz, Bäume stehen nicht darauf', () => {
    const v = studioMorgenrot.rooms.find((r) => r.id === 'vorplatz')!;
    expect(STREET.paveNear).toBeGreaterThan(v.z + v.d);
    for (const t of TREES) expect(t.z > STREET.paveNear - 0.5 && t.z < STREET.paveFar + 0.5).toBe(false);
  });
  it('Gestalten stehen draußen, nie im Haus', () => {
    const inside = studioMorgenrot.rooms.filter((r) => r.id !== 'vorplatz').map((r) => ({ x0: r.x, x1: r.x + r.w, z0: r.z, z1: r.z + r.d }));
    for (const s of WATCHER_STAGES.flat()) expect(inside.some((r) => s.x > r.x0 - 0.3 && s.x < r.x1 + 0.3 && s.z > r.z0 - 0.3 && s.z < r.z1 + 0.3)).toBe(false);
  });
});

describe('Umgebung: Nacht und Verfall', () => {
  it('am Tag steht niemand draußen, nachts kommen sie mit dem Verfall näher', () => {
    expect(watcherStage('day', 1)).toBe(0);
    expect(watcherStage('dawn', 1)).toBe(0);
    expect([0.6, 0.7, 0.85, 0.95].map((d) => watcherStage('night', d))).toEqual([0, 1, 2, 3]);
    const near = (st: number) => Math.min(...WATCHER_STAGES[st].map((s) => Math.hypot(s.x - 4, s.z - 6.2)));
    expect(near(2)).toBeLessThan(near(1));
    expect(near(3)).toBeLessThan(near(2));
  });
  it('Fenster und Laternen gehen mit dem Verfall aus, eine Laterne bleibt', () => {
    const scene = new THREE.Scene();
    const s = createSurroundings(scene);
    const cam = camera();
    s.update(0.1, 0, cam);
    expect(s.stats().lampsOn).toBe(0);
    expect(s.stats().litWindows).toBe(0);
    s.setMode('night');
    s.update(1, 0.6, cam);
    const early = s.stats();
    expect(early.lampsOn).toBe(LAMPS.length);
    expect(early.litWindows).toBeGreaterThan(8);
    s.update(1, 0.99, cam);
    const late = s.stats();
    expect(late.lampsOn).toBe(1);
    expect(late.litWindows).toBeLessThanOrEqual(2); // nur noch das Giebelfenster gegenüber
    s.setMode('dawn');
    s.update(1, 1, cam);
    expect(s.stats().lampsOn).toBe(0);
    expect(s.stats().watchers).toBe(0);
    s.dispose();
    expect(scene.children.length).toBe(0);
  });
  it('Gestalten ziehen nur um, wenn man nicht hinsieht', () => {
    const scene = new THREE.Scene();
    const s = createSurroundings(scene);
    const cam = camera();
    s.setMode('night');
    s.update(0.1, 0.7, cam); // Wechsel in die Nacht: sofort gesetzt
    expect(s.stats().watchers).toBe(1);
    s.update(0.1, 0.85, cam); // Spieler schaut auf das Tor: niemand taucht dort auf
    expect(s.stats().watchers).toBe(1);
    cam.lookAt(4, 1.6, -30); cam.updateMatrixWorld(); // wegsehen
    s.update(0.1, 0.85, cam);
    expect(s.stats().watchers).toBe(2);
    cam.lookAt(4, 1.6, 30); cam.updateMatrixWorld();
    s.update(0.1, 0.95, cam);
    expect(s.stats().watchers).toBe(4); // nur die beiden an den Seitenfenstern kommen dazu, die sieht man von hier nicht
    s.update(0.1, 0.95, cam, true); // Augen zu
    expect(s.stats().watchers).toBe(WATCHER_STAGES[3].length);
    s.dispose();
  });
});

describe('Umgebung: Aufwand', () => {
  it('bleibt bei wenigen Zeichenaufrufen und Dreiecken', () => {
    const s = createSurroundings(new THREE.Scene());
    const st = s.stats();
    console.log('Umgebung:', st);
    expect(st.meshes).toBeLessThanOrEqual(15); // davon sieben Baumarten, vervielfältigt
    expect(st.triangles).toBeLessThan(165000);
    s.dispose();
  });
});
