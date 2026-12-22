// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EventBus } from '../src/core/events';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { attachVoiceSources, FROM } from '../src/world/game/voiceSource';
import { lines } from '../docs/story-lines.json';
import { syllables } from '../src/audio/babble';
import type { GameContext } from '../src/core/context';

function setup() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 100);
  const world = new World({ scene, camera, def: studioMorgenrot });
  const bus = new EventBus();
  const ctx = { bus, services: { tryGet: () => null } } as unknown as GameContext;
  const voices = attachVoiceSources(ctx, world, studioMorgenrot.connections, camera);
  const got: unknown[] = [];
  bus.on('voice:source', (v) => got.push(v));
  return { world, bus, voices, got, camera };
}

describe('Wer spricht', () => {
  it('jeder Raum hat einen Lautsprecher oder ein Radio', () => {
    const { world } = setup();
    for (const rt of world.rooms.values()) {
      const n = [...rt.props.values()].filter((p) => p.def.type === 'lautsprecher' || p.def.type === 'radio').length;
      expect(n, rt.id).toBeGreaterThan(0);
    }
    world.dispose();
  });

  it('Juna spricht aus einem Lautsprecher, der leuchtet', () => {
    const { world, bus, got, voices } = setup();
    world.teleportTo('empfang', 4, 4.6, 0);
    world.update(1 / 60, { forward: 0, right: 0, run: false, crouch: false, lookX: 0, lookY: 0, interact: false } as never);
    bus.emit('story:line' as never, { id: 'A1_EMP_01', speaker: 'JUNA', text: 'Guten Morgen im Studio Morgenrot! Ich bin Juna.', seconds: 3 } as never);
    const v = got[0] as { kind: string; at: unknown; dir: string };
    expect(v.kind).toBe('speaker');
    expect(v.at).not.toBeNull();
    const sp = world.prop('empfang_lautsprecher')!;
    expect(sp.api.isTalking?.()).toBe(true);
    voices.update(5);
    expect(sp.api.isTalking?.()).toBe(false);
    world.dispose();
  });

  it('Durchsagen kommen aus allen Lautsprechern im Raum', () => {
    const { world, bus, got } = setup();
    world.teleportTo('sonnengang', 1.4, 8, 0);
    world.update(1 / 60, { forward: 0, right: 0, run: false, crouch: false, lookX: 0, lookY: 0, interact: false } as never);
    bus.emit('story:line' as never, { id: 'A1_TEE_11', speaker: 'HAUS', text: 'Achtung.', seconds: 2 } as never);
    expect((got[0] as { kind: string }).kind).toBe('all');
    expect(world.prop('gang_lautsprecher_1')!.api.isTalking?.()).toBe(true);
    expect(world.prop('gang_lautsprecher_2')!.api.isTalking?.()).toBe(true);
    world.dispose();
  });

  it('der Moderator spricht im Sendesaal aus der Saalanlage, nicht aus dem Fernseher im Wartezimmer', () => {
    const { world, bus, got } = setup();
    world.teleportTo('sendesaal', 2, 4.6, 90);
    world.update(1 / 60, { forward: 0, right: 0, run: false, crouch: false, lookX: 0, lookY: 0, interact: false } as never);
    bus.emit('story:line' as never, { id: 'A3_SHW_03', speaker: 'FILM', text: 'Unser Gast ist die Nummer vierhundertsiebzehn.', seconds: 4 } as never);
    const v = got[0] as { kind: string; at: THREE.Vector3 };
    expect(v.kind).toBe('all');
    const saal = world.rooms.get('sendesaal')!.def;
    expect(v.at.x).toBeGreaterThan(saal.x); expect(v.at.x).toBeLessThan(saal.x + saal.w);
    expect(world.prop('saal_lautsprecher')!.api.isTalking?.()).toBe(true);
    world.dispose();
  });

  it.each([
    ['A3_ANR_H1A', 'VORGAENGER', 'empfang', 'empfang_telefon', 'phone'],
    ['A3_ANR_H2A', 'RADIO', 'empfang', 'empfang_telefon', 'phone'],
    ['A3_ANR_T3', 'FILM', 'empfang', 'empfang_telefon', 'phone'],
    ['A3_HEI_C1', 'DU_CLIP', 'teekueche', 'tee_telefon', 'phone'],
    ['A3_MAS_M2', 'NACHHALL', 'maske', 'maske_0402', 'figure'],
    ['A4_HAL_07', 'JUNA', 'hallraum', 'hall_anlage', 'tape'],
  ])('%s kommt von dort, wo die Szene es zeigt', (id, speaker, room, prop, kind) => {
    const { world, bus, got } = setup();
    world.teleportTo(room, 2, 2, 0);
    world.update(1 / 60, { forward: 0, right: 0, run: false, crouch: false, lookX: 0, lookY: 0, interact: false } as never);
    bus.emit('story:line' as never, { id, speaker, text: 'Hallo.', seconds: 1 } as never);
    const v = got[0] as { kind: string; at: THREE.Vector3 };
    expect(v.kind).toBe(kind);
    const p = world.prop(prop)!.group.getWorldPosition(new THREE.Vector3());
    expect(Math.hypot(v.at.x - p.x, v.at.z - p.z)).toBeLessThan(1);
    world.dispose();
  });

  it('jede Zeile mit festem Ort gibt es im Skript', () => {
    const ids = (lines as { id: string }[]).map((l) => l.id);
    for (const f of FROM) expect(ids.some((id) => f.line.test(id)), String(f.line)).toBe(true);
  });

  it('beim Summen leuchtet Junas Lautsprecher', () => {
    const { world, bus, voices } = setup();
    world.teleportTo('empfang', 4, 4.6, 0);
    world.update(1 / 60, { forward: 0, right: 0, run: false, crouch: false, lookX: 0, lookY: 0, interact: false } as never);
    bus.emit('story:hum' as never, { kind: 'two', fake: false } as never);
    const sp = world.prop('empfang_lautsprecher')!;
    expect(sp.api.isTalking?.()).toBe(true);
    voices.update(1.2);
    expect(sp.api.isTalking?.()).toBe(false);
    world.dispose();
  });

  it('das Mikrofon im Sendesaal zeigt mit der Einsprechseite zur Bühne', () => {
    const { world } = setup();
    const mic = world.prop('saal_mikro')!;
    mic.group.updateWorldMatrix(true, true);
    const base = mic.group.getWorldPosition(new THREE.Vector3()), head = mic.anchors.head.getWorldPosition(new THREE.Vector3());
    expect(head.x).toBeLessThan(base.x - 0.3); // Bühne liegt im Westen, Publikum im Osten
    world.dispose();
  });

  it('zerlegt Text in Silben und Pausen', () => {
    const s = syllables('Guten Morgen, Nummer vierhundertsiebzehn. Bist du da?');
    expect(s.filter((x) => !x.pause).length).toBeGreaterThan(8);
    expect(s.filter((x) => x.pause).length).toBe(3);
    expect(s.some((x) => x.question)).toBe(true);
  });
});
