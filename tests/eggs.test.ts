// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EGG_LINES, type EggKey } from '../src/eggs/lines';
import { CodeBuffer } from '../src/eggs/codes';
import { PONG, PongGame } from '../src/eggs/pong';
import { World } from '../src/world/World';
import '../src/world/props';
import '../src/eggs/props';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { HOPSE } from '../src/eggs/secretProps';
import { Hopse, SECRET_SPOTS, SMALL_HOME, SMALL_SPOTS, sees } from '../src/eggs/secrets';
import { EGG_PROPS, SONNI_SPOTS, gumLine } from '../src/eggs/index';

const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('Easter Eggs: Texte', () => {
  it('jede Zeile hat Deutsch und Englisch mit denselben Platzhaltern', () => {
    const de = EGG_LINES.de, en = EGG_LINES.en;
    for (const k of Object.keys(de) as EggKey[]) {
      expect(en[k], k).toBeTruthy();
      expect(ph(en[k]), k).toBe(ph(de[k]));
    }
    expect(Object.keys(en).sort()).toEqual(Object.keys(de).sort());
  });

  it('Kaugummi: Sonderfälle an festen Stellen, dann leer', () => {
    expect(gumLine(1)).toBe('gum.1');
    expect(gumLine(4)).toBe('gum.4');
    expect(gumLine(17)).toBe('gum.eye');
    expect(gumLine(18)).toBe('gum.empty');
  });
});

describe('Easter Eggs: Tipp-Codes', () => {
  const type = (b: CodeBuffer, s: string, t0 = 0) => [...s].map((c, i) => b.push(c, t0 + i * 0.2)).filter(Boolean);
  it('erkennt Wörter in beiden Sprachen, auch mitten im Getippe', () => {
    const b = new CodeBuffer();
    expect(type(b, 'xxjuna')).toEqual(['juna']);
    expect(type(b, '0417', 10)).toEqual(['0417']);
    expect(type(b, 'help', 20)).toEqual(['help']);
    expect(type(b, 'Hilfe', 30)).toEqual(['help']);
  });
  it('lange Pause oder andere Tasten löschen den Anfang', () => {
    const b = new CodeBuffer();
    b.push('j', 0); b.push('u', 0.2);
    expect(b.push('n', 5)).toBeNull();
    expect(b.push('a', 5.2)).toBeNull();
    b.push('0', 10); b.push('4', 10.1); b.push('Shift', 10.2); b.push('1', 10.3);
    expect(b.push('7', 10.4)).toBeNull();
  });
});

describe('Easter Eggs: Telespiel', () => {
  const play = (foe: 'juna' | 'echo', aim: (g: PongGame) => number) => {
    let s = 7;
    const g = new PongGame(foe, () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296));
    for (let i = 0; i < 60 * 60 * 6 && !g.over; i++) { if (g.waiting) g.serve(); g.step(1 / 60, aim(g)); }
    return g;
  };
  it('ein Spiel gegen Juna endet, und wer gut spielt, kann gewinnen', () => {
    const g = play('juna', (x) => x.ball.y);
    expect(g.over).toBe('you');
    expect(g.rallies + g.score.foe).toBeGreaterThanOrEqual(0);
  });
  it('wer nichts tut, verliert gegen Juna', () => {
    expect(play('juna', () => 0).over).toBe('foe');
  });
  it('0417 macht den Schläger des Spielers nach', () => {
    const g = new PongGame('echo');
    for (let i = 0; i < 60; i++) g.step(1 / 60, 0.1);
    expect(Math.abs(g.foe - g.you)).toBeLessThan(0.02);
    expect(g.you).toBeCloseTo(0.1, 2);
    expect(PONG.paddle / 2).toBeLessThan(0.1);
  });
});

describe('Easter Eggs: Plätze in der Welt', () => {
  const world = new World({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), def: studioMorgenrot });
  const base = world.colliders().map((b) => ({ ...b }));
  for (const p of EGG_PROPS) expect(world.spawnProp(p.room, p.def), p.def.id).toBeTruthy();
  for (const s of SONNI_SPOTS) expect(world.spawnProp(s.room, { id: s.id, type: 'egg_sonni', x: s.x, z: s.z, rot: s.rot, params: { sit: s.y } }), s.id).toBeTruthy();

  it('jede Sonni steht frei (nicht in einer Wand oder einem Möbel)', () => {
    for (const s of SONNI_SPOTS) {
      const r = world.room(s.room)!.def;
      const x = r.x + s.x, z = r.z + s.z, y = (r.y ?? 0) + s.y + 0.08;
      const inside = base.filter((b) => b.enabled !== false && x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && y > b.minY && y < b.maxY);
      expect(inside.length, `${s.id} steckt in einem Hindernis`).toBe(0);
      expect(world.roomAt(x, z), s.id).toBe(s.room);
    }
  });

  it('Automaten und Telespiel stehen nicht in anderen Möbeln oder Durchgängen', () => {
    for (const p of EGG_PROPS) {
      const inst = world.prop(p.def.id)!;
      for (const c of inst.colliders) {
        const hit = base.filter((b) => b.enabled !== false && b.maxY > 0.2 && c.minX < b.maxX - 0.02 && c.maxX > b.minX + 0.02 && c.minZ < b.maxZ - 0.02 && c.maxZ > b.minZ + 0.02);
        expect(hit.length, `${p.def.id} überschneidet ${hit.length} Hindernis(se)`).toBe(0);
      }
      const r = world.room(p.room)!.def;
      for (const pass of world.passages().filter((q) => q.a === p.room || q.b === p.room)) {
        const d = Math.hypot(pass.x - (r.x + p.def.x), pass.z - (r.z + p.def.z));
        expect(d, `${p.def.id} zu nah an ${pass.id}`).toBeGreaterThan(0.9);
      }
    }
  });
});

describe('Easter Eggs: stille Verstecke', () => {
  const walk = (h: Hopse, order: string, stay: number): boolean => {
    let hit = false;
    for (const n of order) {
      const f = HOPSE.find((q) => q.n === n)!;
      for (let t = 0; t < stay; t += 0.1) hit = h.step(0.1, f.x, f.z) || hit;
    }
    return hit;
  };
  it('Hüpfkästchen: 0, 4, 1, 7 im Stehen, nicht im Vorbeilaufen', () => {
    expect(walk(new Hopse(), '0417', 1)).toBe(true);
    expect(walk(new Hopse(), '0417', 0.4)).toBe(false);
    expect(walk(new Hopse(), '0147', 1)).toBe(false);
    expect(walk(new Hopse(), '2350417', 1)).toBe(true);
  });

  it('sees: Winkel und Entfernung', () => {
    const o = { x: 0, y: 0, z: 0 }, n = { x: 0, y: 0, z: -1 };
    expect(sees(o, n, { x: 0, y: 0, z: -2 }, 3, 10)).toBe(true);
    expect(sees(o, n, { x: 1, y: 0, z: -2 }, 3, 10)).toBe(false);
    expect(sees(o, n, { x: 0, y: 0, z: -4 }, 3, 10)).toBe(false);
  });

  // Höhen sind auf die Möbel gemessen: Wer ein Möbel verschiebt, sieht hier, dass der Kleine in der Luft steht
  const scene = new THREE.Scene();
  const w = new World({ scene, camera: new THREE.PerspectiveCamera(), def: studioMorgenrot });
  scene.updateMatrixWorld(true);
  const meshes: THREE.Object3D[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o); });
  for (const s of [...SMALL_SPOTS, SMALL_HOME]) {
    it(`${s.id} steht auf etwas (${s.room})`, () => {
      const inst = w.spawnProp(s.room, { id: s.id, type: 'egg_kleiner', x: s.x, z: s.z, y: s.y, rot: s.rot })!;
      const from = inst.group.position.clone(); from.y += 0.06;
      const hit = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0), 0, 0.5).intersectObjects(meshes, false)[0];
      expect(hit?.distance, 'nichts darunter').toBeDefined();
      expect(Math.abs(hit.distance - 0.06)).toBeLessThan(0.015);
      expect(w.roomAt(from.x, from.z)).toBe(s.room);
    });
  }

  it('nichts davon ist im Weg oder bedienbar', () => {
    for (const s of SECRET_SPOTS) {
      const inst = w.spawnProp(s.room, { id: s.id, type: s.type, x: s.x, z: s.z, y: s.y ?? 0, rot: s.rot ?? 0 })!;
      expect(inst, s.id).toBeTruthy();
      expect(inst.colliders.length, s.id).toBe(0);
      expect(inst.interactables.length, s.id).toBe(0);
      expect(w.roomAt(inst.group.position.x, inst.group.position.z), s.id).toBe(s.room);
    }
  });
});
