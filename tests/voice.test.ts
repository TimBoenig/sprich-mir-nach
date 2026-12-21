// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EventBus } from '../src/core/events';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { attachVoiceSources } from '../src/world/game/voiceSource';
import { syllables } from '../src/audio/babble';
import type { GameContext } from '../src/core/context';

function setup() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 100);
  const world = new World({ scene, camera, def: studioMorgenrot });
  const bus = new EventBus();
  const ctx = { bus } as unknown as GameContext;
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

  it('zerlegt Text in Silben und Pausen', () => {
    const s = syllables('Guten Morgen, Nummer vierhundertsiebzehn. Bist du da?');
    expect(s.filter((x) => !x.pause).length).toBeGreaterThan(8);
    expect(s.filter((x) => x.pause).length).toBe(3);
    expect(s.some((x) => x.question)).toBe(true);
  });
});
