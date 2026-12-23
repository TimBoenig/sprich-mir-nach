import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';
import { GANGLINIEN } from '../src/world/levels/architektur';
import { Leuchtspeicher } from '../src/world/props/flure';

const raum = (id: string) => L.rooms.find((r) => r.id === id)!;
function welt(id: string, x: number, z: number, decay = 0) {
  const cam = new THREE.PerspectiveCamera(), w = new World({ scene: new THREE.Scene(), camera: cam, def: L });
  (w.style as unknown as { decay: number }).decay = decay;
  w.teleportTo(id, x, z, 0);
  const ruf = (prop: string, fn: string, ...a: unknown[]): number => (w.prop(prop)!.api[fn] as (...q: unknown[]) => number)(...a);
  return { w, ruf, lauf: (s: number, je?: () => void) => { for (let i = 0; i < s * 20; i++) { w.update(0.05); je?.(); } } };
}

describe('Sonnengang', () => {
  it('jede Bodenlinie endet vor ihrer Tür', () => {
    const r = raum('sonnengang');
    for (const l of GANGLINIEN) {
      const c = L.connections.find((q) => q.id === l.tuer)!;
      expect(c, l.tuer).toBeTruthy();
      const lage = l.ziel[1] === 0 ? r.x + l.ziel[0] : r.z + l.ziel[1];
      expect(Math.abs(lage - c.at!), l.tuer).toBeLessThan(0.06);
    }
    expect(new Set(GANGLINIEN.map((l) => l.farbe)).size).toBe(GANGLINIEN.length);
  });

  it('nachts schluckt der Gang die Stimme, tags nicht', () => {
    const spitze = (nacht: boolean): number => {
      const { w, ruf, lauf } = welt('sonnengang', 1.5, 15, nacht ? 0.6 : 0);
      w.setRoomLights('sonnengang', !nacht);
      let max = 0;
      ruf('bau_gang_schlund', 'setLevel', 0.6); lauf(1, () => { max = Math.max(max, ruf('bau_gang_schlund', 'enge')); });
      expect(max).toBeLessThan(0.2);
      ruf('bau_gang_schlund', 'setLevel', 0); lauf(4, () => { max = Math.max(max, ruf('bau_gang_schlund', 'enge')); });
      w.dispose(); return max;
    };
    expect(spitze(true)).toBeGreaterThan(0.8);
    expect(spitze(false)).toBe(0);
  });

  it('das Tonband am Boden wächst mit dem Verfall, aber nie vor den Augen des Spielers', () => {
    const { w, ruf, lauf } = welt('sonnengang', 2, 1);
    const band = (): number => ruf('bau_gang_linien', 'bandlaenge');
    const setDecay = (v: number): void => { (w.style as unknown as { decay: number }).decay = v; };
    lauf(0.5); expect(band()).toBe(0);
    // Blick nach Süden, den Gang entlang
    w.teleportTo('sonnengang', 2, 1, 180); lauf(0.1); setDecay(0.9); lauf(0.5);
    expect(band()).toBe(0);
    w.teleportTo('sonnengang', 2, 1, 0); lauf(0.5);
    expect(band()).toBeGreaterThan(0.9);
    w.dispose();
  });
});

describe('Treppen und Hinterhaus', () => {
  it('die neuen Dinge lassen den Weg frei', () => {
    const { w } = welt('treppenhaus', 1.3, 6);
    for (const id of ['bau_gang_schlund', 'bau_gang_linien', 'bau_treppe_baender', 'bau_treppe_zahlen', 'bau_keller_rutsche', 'bau_keller_rohre', 'bau_hof_kreide_n', 'bau_hof_kreide_s', 'bau_hinter_kulisse_1', 'bau_hinter_kulisse_2', 'bau_hinter_marken'])
      expect(w.prop(id), id).toBeTruthy();
    // Bänder über der Treppe: überall mehr als zwei Meter über der Stufe darunter
    const g = w.prop('bau_treppe_baender')!.group, v = new THREE.Vector3(); let min = 99;
    g.updateWorldMatrix(true, true);
    g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.geometry.getAttribute('aBauch')) return; const p = m.geometry.getAttribute('position'); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld); min = Math.min(min, v.y - w.floorHeight(v.x, v.z)); } });
    expect(min).toBeGreaterThan(2);
    w.dispose();
  });

  it('die Südwand des Hinterhauses bleibt frei für den Schatten', () => {
    const r = raum('hinterhaus');
    for (const p of r.props!.filter((q) => q.id!.startsWith('bau_hinter_kulisse'))) expect(p.z).toBeLessThan(0.1);
  });

  it('in der Rinne rollen Spulen nach unten und verschwinden', () => {
    const { w, ruf, lauf } = welt('kellertreppe', 1, 1), n: number[] = [];
    lauf(40, () => n.push(ruf('bau_keller_rutsche', 'rollt')));
    expect(Math.max(...n)).toBeGreaterThan(0); expect(Math.min(...n.slice(100))).toBe(0);
    w.dispose();
  });
});

describe('Nachleuchten', () => {
  const auge = { x: 2, y: 1.6, z: 1.2 }, blick = { x: 0, y: 0, z: -1 };
  it('lädt sich nur im Lichtkegel und verblasst danach', () => {
    const s = new Leuchtspeicher(10, 5, 50, 25), bei = (x: number, y: number): number => s.werte[Math.floor((y / 5) * 25) * 50 + Math.floor((x / 10) * 50)];
    s.schritt(0.5, auge, blick, false); expect(Math.max(...s.werte)).toBe(0);
    for (let i = 0; i < 20; i++) s.schritt(0.05, auge, blick, true);
    expect(bei(2, 1.6)).toBeGreaterThan(0.9); expect(bei(8, 1.6)).toBe(0);
    for (let i = 0; i < 60; i++) s.schritt(0.05, auge, blick, false);
    expect(bei(2, 1.6)).toBeGreaterThan(0.4);
    for (let i = 0; i < 600; i++) s.schritt(0.05, auge, blick, false);
    expect(bei(2, 1.6)).toBeLessThan(0.02);
  });
});
