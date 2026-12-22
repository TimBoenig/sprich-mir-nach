// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PlayerController } from '../src/core/player';
import { closeScreenView, configureScreenView, framePose, openScreenView, screenViewOpen } from '../src/world/props/screenView';
import type { Input } from '../src/core/input';
import type { Settings } from '../src/core/types';

const settings = { fov: 72, mouseSensitivity: 1, invertY: false, padSensitivity: 1 } as Settings;
function setup() {
  const pressed = new Set<string>();
  const input = { locked: true, enabled: true, mouseDX: 0, mouseDY: 0, padLook: { x: 0, y: 0 }, padMove: { x: 0, y: 0 }, isDown: () => false, wasPressed: (a: string) => pressed.has(a) } as unknown as Input;
  const player = new PlayerController(new THREE.PerspectiveCamera(72, 16 / 9, 0.05, 100));
  player.teleport(new THREE.Vector3(1.5, 0, 2), 0.4);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38 / 1.3));
  screen.position.set(0, 1, 0);
  configureScreenView({ player, input });
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) player.update(1 / 60, input, settings, []); };
  run(0.1);
  return { player, input, screen, pressed, run };
}

describe('Nah am Bildschirm', () => {
  afterEach(() => closeScreenView(true));

  it('steht gerade davor und füllt gut die Hälfte des Bildes, nicht alles', () => {
    const { player, screen, run } = setup();
    openScreenView(screen);
    run(1);
    const cam = player.camera;
    cam.updateMatrixWorld();
    const top = new THREE.Vector3(0, 0.38 / 2.6, 0).applyMatrix4(screen.matrixWorld).project(cam);
    expect(top.y).toBeCloseTo(0.62, 2);
    expect(top.x).toBeCloseTo(0, 5);
    expect(cam.getWorldDirection(new THREE.Vector3()).dot(new THREE.Vector3(0, 0, -1))).toBeCloseTo(1, 5);
    expect(cam.position.distanceTo(framePose(screen, cam.aspect).position)).toBeLessThan(1e-6);
  });

  it('E bringt zurück, der Spieler steht noch am selben Ort', () => {
    const { player, screen, pressed, run } = setup();
    const at = player.position.clone();
    openScreenView(screen);
    run(1);
    pressed.add('interact'); run(0.02); pressed.clear();
    run(1);
    expect(screenViewOpen()).toBe(false);
    expect(player.view).toBeNull();
    expect(player.position.distanceTo(at)).toBeLessThan(1e-6);
    expect(player.camera.fov).toBe(72);
  });

  it('gibt die Kamera her, sobald die Story den Spieler braucht oder das Gerät ausgeht', () => {
    for (const cause of ['lock', 'look', 'off'] as const) {
      const { player, screen, run } = setup();
      openScreenView(screen);
      run(1);
      if (cause === 'lock') player.movementLocked = true;
      else if (cause === 'look') void player.lookAt(new THREE.Vector3(5, 1, 5));
      else screen.visible = false;
      run(1);
      expect(player.view, cause).toBeNull();
    }
  });
});
