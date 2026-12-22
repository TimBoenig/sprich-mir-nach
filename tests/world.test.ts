// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeBox, moveCircle, rayBox, resolveCircle } from '../src/world/core/collision';
import { applyPatch, sharedEdge, validateWorldDef, type RoomDef, type WorldDef } from '../src/world/core/defs';
import { wallPieces } from '../src/world/build/roomShell';
import { World } from '../src/world/World';
import { emptyInput } from '../src/world/player/input';
import '../src/world/props';
import { hasProp } from '../src/world/props';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import type { SeatStation, SlotStation, SwitchStation, HoldStation } from '../src/world/stations/kinds';

function mini(): WorldDef {
  return {
    id: 'test',
    rooms: [
      { id: 'a', x: 0, z: 0, w: 4, d: 4, props: [{ id: 'kiste', type: 'kiste', x: 3, z: 3 }, { id: 'tasse', type: 'gegenstand', x: 1, z: 1 }, { id: 'slot', type: 'st_ablage', x: 2, z: 0.5, params: { accepts: ['tasse'] } }],
        variants: { anders: { addProps: [{ id: 'figur', type: 'rohling', x: 1, z: 3 }], removeProps: ['kiste'] } },
        triggers: [{ id: 'ecke', x: 0, z: 0, w: 1, d: 1 }] },
      { id: 'b', x: 4.2, z: 0, w: 4, d: 4, props: [{ id: 'sw', type: 'st_schalter', x: 2, z: 0.02, y: 1.4, params: { n: 2, initial: [false, false], target: [true, true] } }] },
    ],
    connections: [{ id: 't', a: 'a', b: 'b', type: 'door', at: 2 }],
    spawn: { room: 'a', x: 2, z: 2, yaw: 0 },
  };
}

function makeWorld(def = mini()) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 100);
  return new World({ scene, camera, def });
}
const step = (w: World, n = 1, input = emptyInput()) => { for (let i = 0; i < n; i++) w.update(1 / 60, input); };

describe('Kollision', () => {
  it('schiebt den Kreis aus einer Wand', () => {
    const p = { x: 0.1, z: 0 };
    resolveCircle(p, 0.3, [makeBox(-1, -1, 0, 1)]);
    expect(p.x).toBeCloseTo(0.3);
  });
  it('lässt auch bei großem Schritt nicht durch dünne Wände', () => {
    const p = { x: -1, z: 0 };
    moveCircle(p, 3, 0, 0.3, [makeBox(0, -5, 0.1, 5)]);
    expect(p.x).toBeLessThan(0);
  });
  it('trifft Quader mit dem Strahl', () => {
    expect(rayBox(0, 1, 0, 1, 0, 0, makeBox(2, -1, 3, 1, 0, 2))).toBeCloseTo(2);
    expect(rayBox(0, 5, 0, 1, 0, 0, makeBox(2, -1, 3, 1, 0, 2))).toBeNull();
  });
});

describe('Raumdaten', () => {
  it('findet die gemeinsame Wand', () => {
    const a: RoomDef = { id: 'a', x: 0, z: 0, w: 4, d: 4 }, b: RoomDef = { id: 'b', x: 4.2, z: 1, w: 3, d: 2 };
    const e = sharedEdge(a, b)!;
    expect(e.sideA).toBe('e'); expect(e.from).toBe(1); expect(e.to).toBe(3); expect(e.plane).toBeCloseTo(4.1);
  });
  it('zerlegt Wände um Öffnungen', () => {
    const p = wallPieces(0, 4, 2.8, [{ side: 'n', u0: 1, u1: 2, y0: 0, y1: 2.1, kind: 'door' }]);
    expect(p).toHaveLength(3);
  });
  it('wendet Varianten an', () => {
    const r = applyPatch(mini().rooms[0], mini().rooms[0].variants!.anders);
    expect(r.props!.map((p) => p.id)).toEqual(['tasse', 'slot', 'figur']);
  });
  it('meldet Baufehler', () => {
    const d = mini(); d.rooms[1].x = 3;
    expect(validateWorldDef(d).length).toBeGreaterThan(0);
  });
});

describe('Studio Morgenrot', () => {
  it('hat keine Baufehler', () => { expect(validateWorldDef(studioMorgenrot)).toEqual([]); });
  it('kennt alle Requisiten und hat eindeutige Namen', () => {
    const base = new Set<string>();
    for (const r of studioMorgenrot.rooms) for (const p of r.props ?? []) {
      expect(hasProp(p.type), p.type).toBe(true);
      if (p.id) { expect(base.has(p.id), p.id).toBe(false); base.add(p.id); }
    }
    for (const r of studioMorgenrot.rooms) for (const v of Object.values(r.variants ?? {})) {
      const own = new Set<string>();
      for (const p of v.addProps ?? []) {
        expect(hasProp(p.type), p.type).toBe(true);
        if (p.id) { expect(base.has(p.id) || own.has(p.id), p.id).toBe(false); own.add(p.id); }
      }
    }
  });
  it('lässt sich bauen, alle Räume sind erreichbar', () => {
    const w = makeWorld(studioMorgenrot);
    const reach = new Set(['vorplatz']);
    for (let i = 0; i < 20; i++) for (const c of studioMorgenrot.connections) if (c.type !== 'window') { if (reach.has(c.a)) reach.add(c.b); if (reach.has(c.b)) reach.add(c.a); }
    // Nur zum Hineinsehen gebaut, nie zu betreten
    const nurAnsicht = new Set(['abgleich_spiegel', 'innenhof', 'tiefenarchiv']);
    for (const r of studioMorgenrot.rooms) if (!nurAnsicht.has(r.id)) expect(reach.has(r.id), r.id).toBe(true);
    expect(w.currentRoom).toBe('vorplatz');
    expect(w.colliders().length).toBeGreaterThan(100);
    for (const r of studioMorgenrot.rooms) for (const v of Object.keys(r.variants ?? {})) w.setRoomVariant(r.id, v, 'now');
    step(w, 3);
    expect(w.room('empfang')!.variant).toBe('finale');
    w.dispose();
  });
  it('stellt keine Startpunkte und Plätze in Hindernisse', () => {
    const w = makeWorld(studioMorgenrot);
    for (const [name, s] of Object.entries(studioMorgenrot.spawns!)) {
      w.teleportTo(s.room, s.x, s.z);
      const p = { x: w.player.position.x, z: w.player.position.z };
      expect(resolveCircle(p, 0.3, w.colliders()), `Startpunkt ${name}`).toBe(false);
      expect(w.currentRoom).toBe(s.room);
    }
  });
});

describe('Welt', () => {
  it('hält den Spieler im Raum und öffnet Türen', () => {
    const w = makeWorld();
    const walkEast = { ...emptyInput(), moveX: 1 };
    step(w, 240, walkEast);
    expect(w.player.position.x).toBeLessThan(4);
    expect(w.currentRoom).toBe('a');
    const events: string[] = [];
    w.events.onAny((n) => events.push(n));
    w.door('t')!.open('script');
    step(w, 240, walkEast);
    expect(w.currentRoom).toBe('b');
    expect(events).toContain('door:open'); expect(events).toContain('room:enter');
  });
  it('zeigt Nachbarräume nur bei offener Tür', () => {
    const w = makeWorld();
    step(w);
    expect(w.isRoomVisible('b')).toBe(false);
    w.door('t')!.open(); step(w, 30);
    expect(w.isRoomVisible('b')).toBe(true);
  });
  it('verschlossene Tür rüttelt nur', () => {
    const w = makeWorld();
    const d = w.door('t')!; d.lock();
    let locked = 0; w.events.on('door:locked', () => locked++);
    d.use({ world: w, held: null });
    expect(d.isOpen).toBe(false); expect(locked).toBe(1); expect(d.prompt()).toBe('Verschlossen');
  });
  it('tauscht Räume erst, wenn niemand hinsieht', () => {
    const w = makeWorld();
    w.door('t')!.open(); step(w, 200, { ...emptyInput(), moveX: 1 });
    expect(w.currentRoom).toBe('b');
    w.setRoomVariant('a', 'anders');
    step(w, 5);
    expect(w.room('a')!.variant).toBeNull(); // Tür offen, Raum a sichtbar
    w.door('t')!.close({ force: true }); step(w, 120);
    expect(w.room('a')!.variant).toBe('anders');
    expect(w.prop('figur')).toBeDefined(); expect(w.prop('kiste')).toBeUndefined();
  });
  it('tauscht sofort bei geschlossenen Augen', () => {
    const w = makeWorld();
    w.setRoomVariant('a', 'anders', 'eyesClosed'); step(w, 5);
    expect(w.room('a')!.variant).toBeNull();
    w.setEyesClosed(true);
    expect(w.room('a')!.variant).toBe('anders');
  });
  it('verändert Requisiten hinter dem Rücken', () => {
    const w = makeWorld();
    step(w); // Blick nach Norden, Kiste steht im Süden hinter dem Spieler
    w.changeProp('kiste', { x: 0.6, z: 3.4 });
    step(w, 2);
    expect(w.prop('kiste')!.group.position.x).toBeCloseTo(0.6);
  });
  it('trägt Gegenstände, legt sie ab und behält sie beim Raumtausch', () => {
    const w = makeWorld();
    const tasse = w.prop('tasse')!;
    tasse.interactables[0].use({ world: w, held: null });
    expect(w.held()?.id).toBe('tasse');
    const slot = w.station<SlotStation>('slot')!;
    let done = 0; w.events.on('station:complete', () => done++);
    slot.use(w.held());
    expect(w.held()).toBeNull(); expect(slot.item?.id).toBe('tasse'); expect(done).toBe(1);
    w.setRoomVariant('a', 'anders', 'now');
    expect(w.station<SlotStation>('slot')!.item?.id).toBe('tasse');
    expect(w.station('slot')!.status).toBe('done');
  });
  it('meldet Stationen', () => {
    const w = makeWorld();
    const sw = w.station<SwitchStation>('sw')!;
    let done = 0; w.events.on('station:complete', (e) => { if (e.station === 'sw') done++; });
    sw.flip(0); expect(done).toBe(0); sw.flip(1); expect(done).toBe(1);
  });
  it('bindet den Spieler an Platz-Stationen', () => {
    const w = makeWorld(studioMorgenrot);
    const mic = w.station<SeatStation>('kabine1_mikro')!;
    w.teleportTo('stimmkabine_1', 3, 1.8);
    mic.engage();
    expect(w.pinnedBy).toBe('kabine1_mikro');
    step(w, 120, { ...emptyInput(), moveZ: 1 });
    const p = w.prop('kabine1_mikro')!.group.position;
    expect(Math.hypot(w.player.position.x - p.x, w.player.position.z - p.z)).toBeCloseTo(0.8, 1);
    mic.complete();
    expect(w.pinnedBy).toBeNull(); expect(mic.status).toBe('done');
  });
  it('führt über die Treppe ins Untergeschoss', () => {
    const w = makeWorld(studioMorgenrot);
    w.teleportTo('treppenhaus', 1.3, 7.4, 0);
    expect(w.player.position.y).toBeCloseTo(0);
    step(w, 600, { ...emptyInput(), moveZ: 1 });
    expect(w.player.position.y).toBeCloseTo(-3, 1);
    w.door('tuer_archiv')!.open(); step(w, 240, { ...emptyInput(), moveZ: 1 });
    expect(w.currentRoom).toBe('archiv');
    expect(w.floorHeight(-8, -30)).toBe(-3);
  });
  it('Halte-Station braucht Zeit', () => {
    const w = makeWorld(studioMorgenrot);
    const k = w.station<HoldStation>('tee_kessel')!;
    for (let i = 0; i < 100; i++) k.holdFor(0.05, null);
    expect(k.status).toBe('done');
  });
  it('speichert und lädt den Zustand', () => {
    const w = makeWorld();
    w.setRoomVariant('a', 'anders', 'now'); w.door('t')!.lock();
    const s = JSON.parse(JSON.stringify(w.getState()));
    const w2 = makeWorld(); w2.setState(s);
    expect(w2.room('a')!.variant).toBe('anders'); expect(w2.door('t')!.locked).toBe(true);
  });
  it('meldet Auslöser', () => {
    const w = makeWorld();
    const got: string[] = []; w.events.on('trigger:enter', (e) => got.push(e.trigger));
    w.teleportTo('a', 0.5, 0.5); step(w);
    expect(got).toEqual(['ecke']);
  });
});
