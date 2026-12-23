import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { createSpiegelreihe } from '../src/world/game/spiegelreihe';
import { REIHE_FIGUREN } from '../src/world/levels/abgleich';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';

function raum() {
  const w = new World({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), def: L });
  w.teleportTo('abgleich', 3.5, 4.2, 0);
  const reihe = createSpiegelreihe(w);
  let t = 0;
  const lauf = (s: number): void => { for (let i = 0; i < s * 20; i++) { t += 0.05; w.update(0.05); reihe.update(0.05, t); } };
  const vorn = (k: number): boolean => { w.prop(`spiegelbild_${k}`)!.group.updateWorldMatrix(true, false); return w.prop(`spiegelbild_${k}`)!.group.getWorldDirection(new THREE.Vector3()).z > 0; };
  lauf(0.5);
  return { w, reihe, lauf, vorn };
}
const alle = Array.from({ length: REIHE_FIGUREN }, (_, k) => k + 1);

describe('Abgleichraum', () => {
  it('jede zweite Figur zeigt den Rücken, bis sich alle umdrehen, die hinterste zuerst', () => {
    const { w, reihe, lauf, vorn } = raum();
    expect(alle.map(vorn)).toEqual(alle.map((k) => k % 2 === 0));
    reihe.umdrehen(); lauf(0.7);
    expect(vorn(REIHE_FIGUREN)).toBe(true); expect(vorn(1)).toBe(false);
    lauf(3);
    expect(alle.every(vorn)).toBe(true);
    reihe.zuruecksetzen(); lauf(0.2);
    expect(vorn(1)).toBe(false);
    w.dispose();
  });
  it('die Kopfhaltung läuft als Welle nach hinten', () => {
    const { w, reihe, lauf } = raum(), wann = new Map<number, number>();
    let jetzt = 0;
    for (const k of alle) (w.prop(`spiegelbild_${k}`)!.api as Record<string, unknown>).setHead = (yaw: number) => { if (Math.abs(yaw) > 20 && !wann.has(k)) wann.set(k, jetzt); };
    reihe.kopf(40, 0, 0);
    for (; jetzt < 60; jetzt++) lauf(0.05);
    const zeiten = alle.map((k) => wann.get(k)!);
    for (let i = 1; i < zeiten.length; i++) expect(zeiten[i]).toBeGreaterThan(zeiten[i - 1]);
    w.dispose();
  });
  it('nach dem Kippen bleibt genau einer sitzen, nach dem Nachabgleich keiner', () => {
    const { w } = raum(), da = (): number => ['spiegelbild', ...alle.map((k) => `spiegelbild_${k}`)].filter((id) => w.prop(id)).length;
    expect(da()).toBe(REIHE_FIGUREN + 1);
    w.setRoomVariant('abgleich_spiegel', 'leer', 'now'); expect(da()).toBe(1);
    w.setRoomVariant('abgleich_spiegel', 'verlassen', 'now'); expect(da()).toBe(0);
    w.dispose();
  });
});
