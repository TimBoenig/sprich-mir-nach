// @vitest-environment node
// Pflanzen und Bäume: Kein Zweig steckt in Wand, Decke oder Nachbarhaus.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { anschlag } from '../src/world/build/gruen';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { CROWN, HOUSES, TREES, type HouseSpec } from '../src/world/game/surroundings';
import type { PropInstance } from '../src/world/props/registry';
import type { RoomDef } from '../src/world/core/defs';

const LUFT = 0.03;
const isGreen = (p: PropInstance): boolean => p.group.userData.gruen !== undefined;
const box = (p: PropInstance): THREE.Box3 => { p.group.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(p.group, true); };
/** Wo ragt die Pflanze hinaus? Leer, wenn alles passt. */
function outside(p: PropInstance, d: RoomDef): string[] {
  const b = box(p), y = d.y ?? 0, out: string[] = [];
  const need = (name: string, gap: number): void => { if (gap < LUFT) out.push(`${p.id} ${name} ${gap.toFixed(2)} m`); };
  if (!d.walls?.w?.hidden) need('Westwand', b.min.x - d.x);
  if (!d.walls?.e?.hidden) need('Ostwand', d.x + d.w - b.max.x);
  if (!d.walls?.n?.hidden) need('Nordwand', b.min.z - d.z);
  if (!d.walls?.s?.hidden) need('Südwand', d.z + d.d - b.max.z);
  if (!d.open) need('Decke', y + (d.h ?? 2.8) - b.max.y);
  return out;
}

describe('Pflanzen in den Räumen', () => {
  const w = new World({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), def: studioMorgenrot });
  const green = (id: string): PropInstance[] => [...w.room(id)!.props.values()].filter(isGreen);

  it('kein Blatt geht durch Wand oder Decke, in keinem Zustand', () => {
    const bad: string[] = [];
    let seen = 0;
    for (const r of studioMorgenrot.rooms) {
      if (!green(r.id).length) continue;
      for (const v of [null, ...Object.keys(r.variants ?? {})]) {
        w.setRoomVariant(r.id, v, 'now');
        for (const p of green(r.id)) { seen++; bad.push(...outside(p, w.room(r.id)!.def)); }
      }
      w.setRoomVariant(r.id, null, 'now');
    }
    expect(seen).toBeGreaterThan(20);
    expect(bad).toEqual([]);
  });

  it('die Pflanzen bleiben dabei buschig und werden nicht platt gedrückt', () => {
    for (const r of studioMorgenrot.rooms) for (const p of green(r.id)) {
      const s = box(p).getSize(new THREE.Vector3());
      expect(Math.min(s.x, s.z) / Math.max(s.x, s.z), p.id).toBeGreaterThan(0.6);
    }
  });

  it('auch eine verschobene Pflanze bleibt im Raum', () => {
    const d = w.room('empfang')!.def;
    w.changeProp('empfang_palme', { x: d.w - 0.5, z: 0.5 }, 'now');
    const p = w.room('empfang')!.props.get('empfang_palme')!;
    expect(p.group.position.x).toBeCloseTo(d.x + d.w - 0.5);
    expect(outside(p, d)).toEqual([]);
  });

  it('die Palme im Foyer wächst nicht in den Getränkeautomaten', () => {
    const props = w.room('foyer')!.props;
    expect(box(props.get('foyer_palme')!).intersectsBox(box(props.get('foyer_automat')!))).toBe(false);
  });

  it('der Anschlag lässt die Mitte in Ruhe und erreicht die Grenze nie', () => {
    expect(anschlag(0.2, 0.3, 0.6)).toBe(0.2);
    let last = 0;
    for (let d = 0; d < 2; d += 0.05) { const v = anschlag(d, 0.3, 0.6); expect(v).toBeLessThan(0.6); expect(v).toBeGreaterThanOrEqual(last); last = v; }
    expect(anschlag(5, Infinity, Infinity)).toBe(5);
  });
});

describe('Bäume draußen', () => {
  type Rect = { x0: number; x1: number; z0: number; z1: number };
  const dist = (t: { x: number; z: number }, r: Rect): number => Math.hypot(Math.max(r.x0 - t.x, 0, t.x - r.x1), Math.max(r.z0 - t.z, 0, t.z - r.z1));
  const rects = (h: HouseSpec): Rect[] => {
    const main = { x0: h.x - h.w / 2, x1: h.x + h.w / 2, z0: h.z - h.d / 2, z1: h.z + h.d / 2 };
    if (!h.garage) return [main];
    const s = (h.face === 180 ? -1 : 1) * h.garage;
    return [main, s > 0 ? { ...main, x0: main.x1, x1: main.x1 + 3.6 } : { ...main, x0: main.x0 - 3.6, x1: main.x0 }];
  };
  it('keine Krone steckt im Studio oder in einem Nachbarhaus', () => {
    const rooms = studioMorgenrot.rooms.filter((r) => (r.y ?? 0) + (r.h ?? 2.8) > 0.3).map((r) => ({ x0: r.x, x1: r.x + r.w, z0: r.z, z1: r.z + r.d }));
    const all = [...rooms, ...HOUSES.flatMap(rects)];
    const bad = TREES.filter((t) => all.some((r) => dist(t, r) < CROWN[t.kind] * t.s + 0.1)).map((t) => `${t.kind} ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
    expect(bad).toEqual([]);
  });
});
