import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';

type Fn = (...x: unknown[]) => unknown;
function empfang(licht: boolean, verfall: number): { w: World; ruf: (id: string, fn: string, ...a: unknown[]) => unknown; lauf: (s: number) => void; blick: (hin: boolean) => void } {
  const cam = new THREE.PerspectiveCamera(), w = new World({ scene: new THREE.Scene(), camera: cam, def: L });
  (w.style as unknown as { decay: number }).decay = verfall;
  w.teleportTo('empfang', 4, 2.45, 90);
  w.setRoomLights('empfang', licht);
  const blick = (hin: boolean): void => { w.teleportTo('empfang', 4, 2.45, hin ? 90 : -90); w.update(0.001); cam.updateMatrixWorld(true); w.prop('empfang_sonne')!.group.updateWorldMatrix(true, true); };
  blick(true);
  return { w, blick, ruf: (id, fn, ...a) => (w.prop(id)!.api[fn] as Fn)(...a), lauf: (s) => { for (let i = 0; i < s * 20; i++) w.update(0.05); } };
}
const S = 'empfang_sonne';

describe('Empfang', () => {
  it('die Sonne steigt, wenn man spricht, und sinkt danach wieder', () => {
    const { w, ruf, lauf } = empfang(true, 0);
    lauf(3); const ruhe = ruf(S, 'getAuf') as number;
    ruf(S, 'setLevel', 0.6); lauf(2); expect(ruf(S, 'getAuf') as number).toBeGreaterThan(ruhe + 0.25);
    ruf(S, 'setLevel', 0); lauf(8); expect(ruf(S, 'getAuf') as number).toBeLessThan(ruhe + 0.1);
    w.dispose();
  });

  it('bei Licht dreht sie sich nie um, im Dunkeln erst, wenn man wegsieht', () => {
    const tag = empfang(true, 0); tag.blick(false); tag.lauf(20); expect(tag.ruf(S, 'isMund')).toBe(false); tag.w.dispose();
    const nacht = empfang(false, 0.8);
    nacht.lauf(20); expect(nacht.ruf(S, 'isMund')).toBe(false);
    nacht.blick(false); nacht.lauf(0.5); expect(nacht.ruf(S, 'isMund')).toBe(true);
    nacht.w.dispose();
  });

  it('nachts spricht der Mund erst mit Verzögerung nach', () => {
    const { w, ruf, lauf, blick } = empfang(false, 0.8);
    lauf(2); blick(false); lauf(1); const zu = ruf(S, 'getAuf') as number;
    ruf(S, 'setLevel', 0.8); lauf(0.5); expect(ruf(S, 'getAuf') as number).toBeLessThan(zu + 0.1);
    lauf(1.5); expect(ruf(S, 'getAuf') as number).toBeGreaterThan(zu + 0.4);
    w.dispose();
  });

  it('was auf dem Tresen liegt, liegt auf der Platte', () => {
    const r = L.rooms.find((q) => q.id === 'empfang')!, t = r.props!.find((p) => p.id === 'empfang_theke')!;
    for (const p of r.props!.filter((q) => Math.abs((q.y ?? 0) - 1.1) < 0.1 && q.x < 2.5 && q.id !== t.id && Math.hypot(q.x - t.x, q.z - t.z) < 2.2)) {
      const weit = Math.hypot(p.x - t.x, p.z - t.z), winkel = Math.abs(THREE.MathUtils.radToDeg(Math.atan2(p.z - t.z, p.x - t.x)));
      expect(weit, p.id).toBeGreaterThan(1.05); expect(weit, p.id).toBeLessThan(1.75); expect(winkel, p.id).toBeLessThan(49);
    }
  });

  it('nichts Hohes steht im Blick durch den Bogen ins Wartezimmer', () => {
    const { w } = empfang(true, 0);
    expect(w.colliders().filter((c) => c.tag === 'prop' && c.maxX > 5 && c.minX < 8 && c.maxZ > 1.95 && c.minZ < 4.05 && c.maxY > 1).length).toBe(0);
    w.dispose();
  });
});
