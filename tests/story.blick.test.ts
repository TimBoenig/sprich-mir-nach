import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { Completeness } from '../src/core/completeness';
import { Director } from '../src/core/director';
import { EventBus } from '../src/core/events';
import { Flags, SaveManager } from '../src/core/save';
import { Scheduler } from '../src/core/scheduler';
import { Script, bumpGeneration } from '../src/story/script';
import { gazeWalk, type GazeOpts, type GazeResult } from '../src/story/extras/blick';

/** Zehn Meter Gang, der Spieler geht 1,5 m/s, solange er darf. `eyes(licht aus seit, Gongs)` sagt, ob die Augen zu sind. */
async function walk(eyes: (dark: number, heard: string[]) => boolean, looks: GazeOpts['looks'], max = 90): Promise<{ r: GazeResult | null; value: number; sounds: string[]; lines: string[]; movedInDark: number; black: number }> {
  const bus = new EventBus(), save = new SaveManager(bus), flags = new Flags(save, bus), timers = new Scheduler(), director = new Director();
  const sounds: string[] = [], lines: string[] = [], view = { black: 0 };
  const cam = { eyesClosed: false, faceVisible: true };
  const target = new THREE.Object3D(); target.position.set(0, 0, 10);
  const player = { movementLocked: false, noclip: false, position: new THREE.Vector3(), forward: () => new THREE.Vector3(0, 0, 1) };
  const services: Record<string, unknown> = {
    ui: { fade: async (to: number) => { view.black = to; }, notice() {}, subtitle() {} }, world: { getObject: () => target },
    audio: { play: (id: string) => { sounds.push(id); return null; }, voiceBusy: () => false }, clips: {},
  };
  const ctx: any = {
    bus, save, flags, timers, director, player, settings: save.settings, time: { get now() { return timers.now; } },
    completeness: new Completeness(flags, bus, () => save.settings, () => timers.now * 1000),
    services: { get: (n: string) => services[n], tryGet: (n: string) => services[n] ?? null, isStub: () => false }, sensors: { camera: cam },
  };
  let lit = true, darkAt = 0, r: GazeResult | null = null, movedInDark = 0;
  bus.on('story:cue', (e) => { if (e.id === 'room.lights:gang') { lit = (e.data as { on: boolean }).on; if (!lit) darkAt = timers.now; } });
  bus.on('story:line', (e) => { lines.push(e.id); });
  director.attach(ctx);
  director.register({ id: 'test.gang', act: 'act3', enter: async (c: any) => {
    bumpGeneration();
    r = await gazeWalk(new Script(c, 'test.gang'), { target: 'ziel', room: 'gang', done: () => player.position.z > 9, zone: () => true, goal: 'g', hint: 'h', looks, seen: 'A3_BLG_08', fooled: 'A4_REG_06', notMe: 'A3_BLG_06' });
  } });
  director.goto('test.gang');
  for (let t = 0; t < max && !r; t += 0.05) {
    cam.eyesClosed = !lit && eyes(timers.now - darkAt, lines);
    if (!player.movementLocked) { player.position.z += 0.075; if (!lit) movedInDark += 0.075; }
    timers.update(0.05);
    for (let i = 0; i < 12; i++) await Promise.resolve();
  }
  return { r, value: ctx.completeness.value, sounds, lines, movedInDark, black: view.black };
}

const LOOKS = [{ at: 0.2, hold: 3 }, { at: 0.6, hold: 8, lie: 'A3_BLG_05' }];

describe('Der Blick (Licht aus, Augen zu, Gong)', () => {
  beforeEach(() => { localStorage.clear(); vi.spyOn(console, 'warn').mockImplementation(() => {}); });

  it('wer nach zwei Sekunden schließt und zu lässt, kommt ohne Kosten durch', async () => {
    const start = (await walk(() => true, [])).value;
    const w = await walk((dark) => dark > 2, LOOKS);
    expect(w.r).toEqual({ seen: 0 });
    expect(w.value).toBe(start);
    expect(w.sounds.filter((x) => x === 'gong')).toHaveLength(2);
    expect(w.movedInDark).toBe(0);
    expect(w.black).toBe(0);
    expect(w.lines).toContain('A3_BLG_06');
  });

  it('wer die Augen offen lässt, wird erst gewarnt, dann kostet es, und der Gong kommt trotzdem', async () => {
    const start = (await walk(() => true, [])).value;
    const w = await walk(() => false, LOOKS);
    expect(w.r!.seen).toBe(2);
    expect(w.value).toBeGreaterThan(start + 5);
    expect(w.lines.indexOf('A2_BLI_01')).toBeLessThan(w.lines.indexOf('A3_BLG_08'));
  });

  it('wer der Lüge glaubt und aufmacht, gibt', async () => {
    const w = await walk((_, heard) => heard.at(-1) !== 'A3_BLG_05', LOOKS);
    expect(w.r!.seen).toBe(1);
    expect(w.lines).toContain('A4_REG_06');
  });
});
