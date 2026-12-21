import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EventBus } from '../src/core/events';
import { InteractionSystem } from '../src/core/interaction';
import { PlayerController } from '../src/core/player';
import type { GameContext } from '../src/core';
import { createGameWorld } from '../src/world/game/GameWorld';

function setup() {
  const camera = new THREE.PerspectiveCamera();
  const bus = new EventBus();
  const ctx = {
    bus, player: new PlayerController(camera), interaction: new InteractionSystem(),
    render: { scene: new THREE.Scene(), camera },
    flags: { get: () => undefined, set: () => {} },
    settings: {}, time: { now: 0, paused: false }, input: { enabled: true },
    sensors: { mode: 'mock', camera: { head: { yaw: 0, pitch: 0, roll: 0 } }, mic: {} },
    services: { tryGet: () => undefined, get: () => ({}) }, completeness: { value: 0 },
  } as unknown as GameContext;
  return { ctx, bus, game: createGameWorld(ctx, undefined) };
}

describe('Rückkehr zum Speicherpunkt', () => {
  // Früher stand man nach jedem Rückfall wieder auf dem Vorplatz, hinter der verschlossenen Glastür.
  it.each([['act2.blanks', 'blanks'], ['act3.blackout', 'hall'], ['act4.return', 'archive']])('%s: der Spieler bleibt am Startpunkt des Abschnitts', (phase, spawn) => {
    const { ctx, bus, game } = setup();
    const go = () => bus.emit('phase:change', { from: null, to: phase, act: 'act2' });
    go();
    const sp = game.api.getSpawn(spawn);
    ctx.player.teleport(sp.position, sp.yaw);
    bus.emit('player:respawn', { checkpoint: phase });
    go();
    expect(ctx.player.position.x).toBeCloseTo(sp.position.x);
    expect(ctx.player.position.z).toBeCloseTo(sp.position.z);
    expect(ctx.player.yaw).toBeCloseTo(sp.yaw);
  });
});
