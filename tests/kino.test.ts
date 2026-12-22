import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import kino, { type KinoApi, type Shot } from '../src/kino';
import { ease, locate, track } from '../src/kino/path';
import { EventBus } from '../src/core/events';
import { ServiceRegistry } from '../src/core/services';

function setup() {
  document.body.innerHTML = '<div id="ui-root"></div>';
  const camera = new THREE.PerspectiveCamera(72, 1.6, 0.05, 200);
  const eyes: unknown[] = [];
  const services = new ServiceRegistry();
  services.provide('worldStage' as never, { world: { setEye: (at: unknown) => eyes.push(at && { ...(at as object) }) } } as never);
  const ctx = {
    bus: new EventBus(), services, render: { camera, stage: null }, player: { view: null as null | { apply(c: THREE.Camera, dt: number): void } },
    input: { enabled: true, device: 'keyboard' }, time: { paused: false }, settings: {},
  };
  kino.init(ctx as never);
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += 0.05) ctx.player.view?.apply(camera, 0.05); };
  return { ctx, camera, eyes, run, api: services.get('kino' as never) as KinoApi };
}
const shot = (o: Partial<Shot> = {}): Shot => ({ seconds: 1, path: [[0, 1, 0], [0, 1, 4]], look: [0, 1, -10], ease: 'linear', ...o });
afterEach(() => kino.dispose?.());

describe('Kamerafahrten', () => {
  it('rechnet Tempo, Wege und Schnitte', () => {
    for (const k of ['linear', 'in', 'out', 'inOut'] as const) { expect(ease(k, 0)).toBe(0); expect(ease(k, 1)).toBe(1); }
    const p = track([[0, 0, 0], [1, 0, 0], [5, 0, 0]]);
    expect(p(1, new THREE.Vector3()).x).toBeCloseTo(5);
    expect(track([[2, 0, 0], [2, 0, 0], [2, 0, 0]])(0.5, new THREE.Vector3()).x).toBe(2);
    expect(locate([1, 2], 1.5)).toEqual({ index: 1, at: 0.5 });
    expect(locate([1, 2], 3).index).toBe(2);
  });

  it('spielt alle Einstellungen und gibt danach alles zurück', async () => {
    const { ctx, camera, run, api, eyes } = setup();
    const log: string[] = [];
    const done = api.play([shot({ onStart: () => log.push('a'), onEnd: () => log.push('/a') }), shot({ fov: 30, onStart: () => log.push('b'), onEnd: () => log.push('/b') })]);
    run(0.5);
    expect(api.playing).toBe(true);
    expect(ctx.input.enabled).toBe(false);
    expect(camera.position.z).toBeCloseTo(2, 0);
    run(0.8);
    expect(camera.fov).toBe(30);
    run(1);
    expect(await done).toBe('end');
    expect(log).toEqual(['a', '/a', 'b', '/b']);
    expect(ctx.input.enabled).toBe(true);
    expect(ctx.player.view).toBeNull();
    expect(document.body.classList.contains('film-on')).toBe(false);
    expect(eyes.at(-1)).toBeNull();
  });

  it('räumt beim Überspringen auch Einstellungen auf, die nie liefen', async () => {
    const { run, api } = setup();
    const ends = [vi.fn(), vi.fn(), vi.fn()];
    const done = api.play(ends.map((onEnd) => shot({ onEnd })));
    run(0.3);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    expect(await done).toBe('skip');
    for (const e of ends) expect(e).toHaveBeenCalledTimes(1);
  });

  it('hält das letzte Bild, bis es losgelassen wird', async () => {
    const { ctx, run, api } = setup();
    const done = api.play([shot()], { hold: 'black' });
    run(1.2);
    await done;
    expect(ctx.player.view).not.toBeNull();
    expect((document.querySelector('.kino .fade') as HTMLElement).style.opacity).toBe('1');
    api.release(0);
    expect(ctx.player.view).toBeNull();
  });

  it('hält die Story nie auf: Fehler, leere Folge, Abschnittswechsel', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ctx, run, api } = setup();
    expect(await api.play([shot({ path: [] })])).toBe('stop');
    const broken = api.play([shot({ onFrame: () => { throw new Error('x'); } })]);
    run(1.2);
    expect(await broken).toBe('end');
    const empty = api.play([]);
    run(0.1);
    expect(await empty).toBe('end');
    const left = api.play([shot()]);
    ctx.bus.emit('phase:change', { from: 'a', to: 'b' } as never);
    expect(await left).toBe('stop');
    quiet.mockRestore();
  });

  it('springt der Musik nach, wenn der Rechner nicht mitkommt', () => {
    const { run, api } = setup();
    void api.play([shot({ seconds: 5 })], { follow: () => 3 });
    run(0.1);
    expect(api.clock).toBeGreaterThanOrEqual(3);
  });
});
