import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { InteractionSystem } from '../src/core/interaction';

/** Blick aus dem Ursprung nach -z auf eine Fläche, die nur von vorn zu treffen ist. */
function look(at: [number, number, number], size = 0.2, turned = false): string | null {
  const system = new InteractionSystem(), camera = new THREE.PerspectiveCamera(60, 1, 0.05, 50), scene = new THREE.Scene();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size / 2), new THREE.MeshBasicMaterial());
  mesh.position.set(...at); if (turned) mesh.rotation.y = Math.PI;
  scene.add(mesh); scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  system.add({ id: 'karte', object: mesh, prompt: 'Nehmen', onInteract: () => { /* egal */ } });
  const ctx = { player: { view: null }, input: { locked: true, wasPressed: () => false }, render: { camera }, bus: { emit: () => { /* egal */ } }, services: { get: () => ({ showPrompt: () => { /* egal */ } }) } };
  system.update(ctx as never);
  return system.focusedId;
}

describe('Anvisieren', () => {
  it('trifft Kleines auch von hinten und knapp daneben', () => {
    expect(look([0, 0, -1.5])).toBe('karte');
    expect(look([0, 0, -1.5], 0.2, true)).toBe('karte');
    expect(look([0.25, 0, -1.5])).toBe('karte');
  });
  it('trifft nicht: weit daneben, zu weit weg, hinter dem Rücken, Großes von hinten', () => {
    expect(look([0.6, 0, -1.5])).toBeNull();
    expect(look([0, 0, -2.6])).toBeNull();
    expect(look([0, 0, 0.5])).toBeNull();
    expect(look([0, 0, -1.5], 2, true)).toBeNull();
  });
});
