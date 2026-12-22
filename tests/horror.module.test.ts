import { describe, expect, it, beforeEach } from 'vitest';
import { EventBus } from '../src/core/events';
import { SaveManager, Flags } from '../src/core/save';
import { Completeness } from '../src/core/completeness';
import type { HorrorApi } from '../src/core/types';
import horrorModule from '../src/horror';
import type { HorrorEvent } from '../src/horror';

function fakeCtx() {
  const bus = new EventBus();
  const save = new SaveManager(bus);
  const flags = new Flags(save, bus);
  const time = { now: 0, dt: 1 / 30 };
  const completeness = new Completeness(flags, bus, () => save.settings, () => time.now * 1000);
  let api: HorrorApi | null = null;
  const kills: string[] = [];
  const cam = { status: 'mock', faceVisible: true, eyesClosed: false, eyeOpenness: 1, head: { yaw: 0, pitch: 0, roll: 0 }, gaze: { x: 0, y: 0 },
    handRaised: false, gesture: null, brightness: 0.5, covered: false, motion: 0, confidence: 1, smile: 0, smiling: false, blinkCount: 0,
    mouthOpen: 0, faceCount: 1, grimace: null as string | null, lookingAway: false };
  const mic = { status: 'mock', level: 0, db: -90, peak: 0, silent: true, speaking: false, muted: false, pitchHz: null, voiceClass: 'silent',
    humming: false, semitone: null, quietFor: 10, screaming: false };
  const ctx: any = {
    bus, save, flags, completeness, time, debug: false,
    get settings() { return save.settings; },
    services: { provide: (_n: string, impl: HorrorApi) => { api = impl; }, tryGet: () => null },
    director: { act: 'act2' },
    sensors: { mode: 'mock', camera: cam, mic, isLost: () => false },
    killPlayer: (cause: string) => kills.push(cause),
  };
  horrorModule.init(ctx);
  const events: HorrorEvent[] = [];
  bus.on('horror:event', e => events.push(e));
  const step = (s: number) => { for (let i = 0; i < s * 30; i++) { time.now += 1 / 30; horrorModule.update!(1 / 30, ctx); } };
  return { ctx, api: api as unknown as HorrorApi, cam, mic, step, kills, events, completeness };
}

beforeEach(() => localStorage.clear());

describe('Horror-Modul am Kern', () => {
  it('stellt die sechs Situationen als Service bereit', () => {
    const { api } = fakeCtx();
    for (const k of ['blindPhase', 'listen', 'blinkRoom', 'voiceLock', 'dontLook', 'smileGate', 'exitDoor', 'abortAll'] as const) expect(typeof api[k]).toBe('function');
  });

  it('Verfall: Die Regie dunkelt den falschen Morgen nicht ab, sonst schon', () => {
    const { ctx, step, events } = fakeCtx();
    const decays = (): number => events.filter((e) => e.type === 'decay').length;
    ctx.director.act = 'act4'; ctx.director.current = 'act4.morning'; step(6);
    expect(decays()).toBe(0);
    ctx.director.current = 'act4.margit'; step(6);
    expect(decays()).toBeGreaterThan(0);
  });

  it('Blind-Phase über den Kern: Augen offen schreibt in ctx.completeness', async () => {
    const { api, cam, step, completeness } = fakeCtx();
    const p = api.blindPhase({ id: 'A2_1', duration: 10 });
    cam.eyesClosed = true; cam.eyeOpenness = 0; step(4);
    cam.eyesClosed = false; cam.eyeOpenness = 1; step(2.5 + 1.3); // Warnung, dann kostet es
    expect(completeness.value).toBeGreaterThan(5);
    expect(completeness.protocol().some(e => e.kindKey === 'give.eyesOpen')).toBe(true);
    cam.eyesClosed = true; cam.eyeOpenness = 0; step(12);
    cam.eyesClosed = false; cam.eyeOpenness = 1; step(1);
    const r = await p;
    expect(r.ok).toBe(true);
    expect(r.gave).toBeGreaterThan(5);
  });

  it('Blinzel-Raum: erreicht = killPlayer mit cause.reached', async () => {
    const { api, cam, step, kills } = fakeCtx();
    let atExit = false;
    const p = api.blinkRoom({ id: 'A2_3', blanks: ['b1', 'b2'], goal: () => atExit });
    cam.lookingAway = true; step(12);
    const r = await p;
    expect(r.ok).toBe(false);
    expect(kills).toEqual(['cause.reached']);
    void atExit;
  });

  it('Blinzel-Raum endet, wenn goal() wahr wird', async () => {
    const { api, step } = fakeCtx();
    let atExit = false;
    const p = api.blinkRoom({ id: 'A2_3', blanks: ['b1'], goal: () => atExit });
    step(2); atExit = true; step(0.1);
    await expect(p).resolves.toEqual({ ok: true, gave: 0 });
  });

  it('Lauschen mit until() und Story-Zeile als Provokation', async () => {
    const { api, step, events } = fakeCtx();
    let done = false;
    const p = api.listen({ id: 'A2_4', duration: 60, until: () => done, provocations: ['A2_NACHHALL_01'] });
    step(15); done = true; step(0.1);
    await expect(p).resolves.toEqual({ ok: true, gave: 0 });
    expect(events.some(e => e.type === 'line' && e.id === 'A2_NACHHALL_01')).toBe(true);
    expect(events.some(e => e.type === 'lamp' && e.on)).toBe(true);
  });

  it('abortAll beendet laufende Situationen', async () => {
    const { api, step } = fakeCtx();
    const p = api.smileGate({ id: 'A3_6', duration: 30 });
    step(1); api.abortAll();
    await expect(p).resolves.toEqual({ ok: false, gave: 0 });
  });
});
