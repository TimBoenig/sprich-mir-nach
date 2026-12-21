import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { StateMachine } from '../src/core/state-machine';
import { Scheduler } from '../src/core/scheduler';
import { Director } from '../src/core/director';
import { Flags, SaveManager, type KeyValueStorage } from '../src/core/save';
import { Input } from '../src/core/input';
import { SensorHub, MOCK_KEYS } from '../src/core/sensors';
import type { GameContext } from '../src/core/context';
import type { CameraSource, MicSource } from '../src/core/types';
import { defaultCameraState, defaultMicState } from '../src/core/sensors';

function mem(): KeyValueStorage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

class FakeKeys extends EventTarget {
  key(type: 'keydown' | 'keyup', code: string) {
    const e = new Event(type) as Event & { code: string; repeat: boolean };
    e.code = code; e.repeat = false;
    this.dispatchEvent(e);
  }
}

describe('EventBus', () => {
  it('emits, unsubscribes, once, next', async () => {
    const bus = new EventBus();
    const got: string[] = [];
    const off = bus.on('ui:notice', (p) => got.push(p.text));
    bus.once('ui:notice', (p) => got.push('once:' + p.text));
    bus.emit('ui:notice', { text: 'a' });
    off();
    bus.emit('ui:notice', { text: 'b' });
    expect(got).toEqual(['a', 'once:a']);
    const n = bus.next('flag:set', (p) => p.key === 'x');
    bus.emit('flag:set', { key: 'y', value: 1 });
    bus.emit('flag:set', { key: 'x', value: 2 });
    expect((await n).value).toBe(2);
  });
  it('isolates throwing handlers', () => {
    const bus = new EventBus();
    let ok = false;
    bus.on('game:ready', () => { throw new Error('boom'); });
    bus.on('game:ready', () => { ok = true; });
    const orig = console.error; console.error = () => {};
    bus.emit('game:ready', {});
    console.error = orig;
    expect(ok).toBe(true);
  });
});

describe('StateMachine', () => {
  it('runs enter/exit, tracks time, respects allowed transitions, queues nested go', () => {
    const log: string[] = [];
    const sm: StateMachine<'a' | 'b' | 'c'> = new StateMachine<'a' | 'b' | 'c'>('a', {
      a: { exit: () => log.push('exit a'), to: ['b'] },
      b: { enter: () => { log.push('enter b'); sm.go('c'); } },
      c: { enter: (from) => log.push('enter c from ' + from) },
    });
    const warn = console.warn; console.warn = () => {};
    expect(sm.go('c')).toBe(false);
    console.warn = warn;
    sm.update(0.5);
    expect(sm.time).toBe(0.5);
    sm.go('b');
    expect(log).toEqual(['exit a', 'enter b', 'enter c from b']);
    expect(sm.state).toBe('c');
    expect(sm.time).toBe(0);
  });
});

describe('Scheduler', () => {
  it('after / every / waitFor / cancelTag', async () => {
    const s = new Scheduler();
    let a = 0, e = 0;
    s.after(1, () => a++);
    s.every(0.5, () => e++, 'tick');
    let flag = false;
    const w = s.waitFor(() => flag, 5);
    const w2 = s.waitFor(() => false, 1);
    s.update(0.6); expect(a).toBe(0); expect(e).toBe(1);
    s.update(0.6); expect(a).toBe(1); expect(e).toBe(2);
    flag = true;
    s.update(0.1);
    expect(await w).toBe(true);
    expect(await w2).toBe(false);
    s.cancelTag('tick');
    s.update(2);
    expect(e).toBe(2);
  });
});

function fakeCtx() {
  const bus = new EventBus();
  const save = new SaveManager(bus, mem());
  const timers = new Scheduler();
  const director = new Director();
  const ctx = { bus, save, timers, director, flags: new Flags(save, bus) } as unknown as GameContext;
  director.attach(ctx);
  return ctx;
}

describe('Director', () => {
  it('switches phases, emits act/phase changes, checkpoints, cancels phase timers', () => {
    const ctx = fakeCtx();
    const events: string[] = [];
    ctx.bus.on('act:change', (p) => events.push(`act ${p.from}->${p.to}`));
    ctx.bus.on('phase:change', (p) => events.push(`phase ${p.from}->${p.to}`));
    let fired = false;
    ctx.director.registerMany([
      { id: 'act1.a', act: 'act1', next: 'act1.b', enter: (c) => { c.timers.after(1, () => (fired = true), 'act1.a'); } },
      { id: 'act1.b', act: 'act1', next: 'act2.a', checkpoint: true },
      { id: 'act2.a', act: 'act2', enter: (c) => c.director.goto('act2.b') },
      { id: 'act2.b', act: 'act2' },
    ]);
    ctx.director.goto('act1.a');
    ctx.director.advance();
    ctx.timers.update(2);
    expect(fired).toBe(false);
    expect(ctx.save.data.checkpoint).toBe('act1.b');
    ctx.director.advance();
    expect(ctx.director.current).toBe('act2.b');
    expect(events).toEqual([
      'act null->act1', 'phase null->act1.a', 'phase act1.a->act1.b',
      'act act1->act2', 'phase act1.b->act2.a', 'phase act2.a->act2.b',
    ]);
  });
  it('real phases replace fallbacks but not vice versa', () => {
    const ctx = fakeCtx();
    ctx.director.register({ id: 'x', act: 'act1', fallback: true, next: 'stub' });
    ctx.director.register({ id: 'x', act: 'act1', next: 'real' });
    ctx.director.register({ id: 'x', act: 'act1', fallback: true, next: 'stub2' });
    expect(ctx.director.get('x')!.next).toBe('real');
  });
});

describe('SaveManager', () => {
  it('round-trips data, settings and flags; reset keeps calibration', () => {
    const storage = mem();
    const bus = new EventBus();
    const s = new SaveManager(bus, storage);
    const flags = new Flags(s, bus);
    flags.set('met_supervisor');
    flags.inc('fuses', 2);
    s.setCalibration({ micNoiseFloorDb: -52 });
    s.updateSettings({ fov: 80 });
    s.checkpoint('act1.b');
    const s2 = new SaveManager(bus, storage);
    expect(s2.load()).toBe(true);
    expect(s2.data.flags).toEqual({ met_supervisor: true, fuses: 2 });
    expect(s2.data.checkpoint).toBe('act1.b');
    expect(s2.settings.fov).toBe(80);
    s2.reset();
    expect(s2.data.flags).toEqual({});
    expect(s2.data.calibration.micNoiseFloorDb).toBe(-52);
    expect(s2.hasSave()).toBe(false);
  });
});

describe('SensorHub', () => {
  it('mock mode maps keys to sensor state and debounces sensor loss', () => {
    const keys = new FakeKeys();
    const input = new Input();
    input.attach(keys);
    const bus = new EventBus();
    const hub = new SensorHub(bus, input);
    const lost: string[] = [];
    bus.on('sensor:lost', (p) => lost.push(`${p.kind}:${p.reason}`));
    bus.on('sensor:restored', (p) => lost.push(`${p.kind}:ok`));
    hub.setMode('mock');
    keys.key('keydown', MOCK_KEYS.eyesClosed);
    keys.key('keydown', MOCK_KEYS.voice);
    for (let i = 0; i < 10; i++) { hub.update(0.05); input.endFrame(); }
    expect(hub.camera.eyesClosed).toBe(true);
    expect(hub.mic.level).toBeGreaterThan(0.5);
    expect(hub.mic.speaking).toBe(true);
    keys.key('keydown', MOCK_KEYS.muteMic);
    hub.update(0.05); input.endFrame();
    for (let i = 0; i < 30; i++) { hub.update(0.05); input.endFrame(); }
    expect(lost).toEqual(['mic:muted']);
    keys.key('keyup', MOCK_KEYS.muteMic);
    keys.key('keydown', MOCK_KEYS.muteMic);
    hub.update(0.05); input.endFrame();
    expect(lost).toEqual(['mic:muted', 'mic:ok']);
  });

  it('live mode copies source state and reports covered camera', async () => {
    const input = new Input();
    const bus = new EventBus();
    const hub = new SensorHub(bus, input);
    const cam: CameraSource = {
      kind: 'camera', state: { ...defaultCameraState(), status: 'off' },
      async start() { (this.state as any).status = 'live'; return true; }, stop() {}, update() {},
    };
    const mic: MicSource = {
      kind: 'mic', state: { ...defaultMicState(), status: 'off' },
      async start() { (this.state as any).status = 'denied'; return false; }, stop() {}, update() {},
    };
    hub.setCameraSource(cam);
    hub.setMicSource(mic);
    expect(await hub.startLive()).toEqual({ camera: true, mic: false });
    (cam.state as any).covered = true;
    const lost: string[] = [];
    bus.on('sensor:lost', (p) => lost.push(`${p.kind}:${p.reason}`));
    for (let i = 0; i < 30; i++) hub.update(0.05);
    expect(hub.camera.covered).toBe(true);
    expect(lost.sort()).toEqual(['camera:covered', 'mic:denied']);
  });
});

describe('SensorHub story signals', () => {
  it('mock: smile, blink event, grimace event, hum, scream event', () => {
    const keys = new FakeKeys();
    const input = new Input();
    input.attach(keys);
    const bus = new EventBus();
    const hub = new SensorHub(bus, input);
    hub.setMode('mock');
    const ev: string[] = [];
    bus.on('sensor:blink', (p) => ev.push('blink' + p.count));
    bus.on('sensor:scream', () => ev.push('scream'));
    bus.on('sensor:grimace', (p) => ev.push('grimace:' + p.id));
    const step = () => { hub.update(0.05); input.endFrame(); };
    step();
    keys.key('keydown', MOCK_KEYS.smile);
    for (let i = 0; i < 10; i++) step();
    expect(hub.camera.smiling).toBe(true);
    keys.key('keydown', MOCK_KEYS.blink); step(); keys.key('keyup', MOCK_KEYS.blink); step();
    keys.key('keydown', MOCK_KEYS.grimace2); step();
    keys.key('keydown', MOCK_KEYS.hum); step();
    expect(hub.mic.humming).toBe(true);
    keys.key('keydown', MOCK_KEYS.scream); step(); step();
    expect(ev).toEqual(['blink1', 'grimace:puff', 'scream']);
  });
});
