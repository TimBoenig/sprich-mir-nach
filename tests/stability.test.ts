import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutoQuality, guessLevel } from '../src/core/quality';
import { CrashGuard } from '../src/core/crash';
import { EventBus } from '../src/core/events';
import { SaveManager, type KeyValueStorage } from '../src/core/save';
import { Director } from '../src/core/director';
import { LiveMic } from '../src/sensor/mic/module';
import { Speech } from '../src/audio/speech';
import type { GameContext } from '../src/core/context';

const run = (q: AutoQuality, fps: number, seconds: number): (string | null)[] => {
  const out: (string | null)[] = [];
  for (let i = 0; i < fps * seconds; i++) { const r = q.frame(1 / fps); if (r) out.push(r); }
  return out;
};

describe('Grafik-Automatik', () => {
  it('bleibt bei flüssigem Bild auf mittel', () => expect(run(new AutoQuality(), 60, 60)).toEqual([]));
  it('geht bei dauerhaftem Ruckeln einmal herunter und bleibt dort, wenn es hilft', () => {
    const q = new AutoQuality();
    expect(run(q, 25, 20)).toEqual(['low']);
    expect(run(q, 50, 40)).toEqual([]);
    expect(q.level).toBe('low');
  });
  it('geht zurück auf mittel, wenn niedrig nichts bringt', () => {
    const q = new AutoQuality();
    expect(run(q, 30, 60)).toEqual(['low', 'medium']);
    expect(run(q, 30, 60)).toEqual([]);
  });
  it('geht von hoch über mittel bis niedrig, wenn jeder Schritt hilft', () => {
    const q = new AutoQuality('high');
    expect(run(q, 20, 25)).toEqual(['medium']);
    expect(run(q, 28, 18)).toEqual(['low']);
    expect(run(q, 50, 40)).toEqual([]);
  });
  it('rät die Startstufe aus der Grafikkarte, aber nie Ultra', () => {
    expect(guessLevel('ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11)')).toBe('high');
    expect(guessLevel('ANGLE (Intel, Intel(R) UHD Graphics 620)')).toBe('medium');
    expect(guessLevel('Google SwiftShader')).toBe('low');
    expect(guessLevel('')).toBe('medium');
  });
  it('zählt Ladepausen und Hintergrund-Tabs nicht', () => {
    const q = new AutoQuality();
    for (let i = 0; i < 200; i++) expect(q.frame(1)).toBeNull();
  });
});

function setup(storage: KeyValueStorage) {
  const bus = new EventBus();
  const save = new SaveManager(bus, storage);
  const director = new Director();
  director.attach({ bus, save, timers: { cancelTag() {} } } as unknown as GameContext);
  return { bus, save, director };
}
const mem = (): KeyValueStorage => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };

describe('Speichern', () => {
  it('sichert jeden Story-Abschnitt, lässt den Rücksetzpunkt aber stehen', () => {
    const st = mem();
    const { save, director } = setup(st);
    director.registerMany([
      { id: 'a', act: 'act1', spawn: 'x', checkpoint: true }, { id: 'b', act: 'act1', spawn: 'x' }, { id: 'ende', act: 'ending' },
    ]);
    director.goto('a'); director.goto('b');
    expect([save.data.checkpoint, save.data.resume]).toEqual(['a', 'b']);
    director.goto('ende');
    const again = new SaveManager(new EventBus(), st);
    again.load();
    expect(again.data.resume).toBe('b');
  });
  it('läuft weiter, wenn der Speicher voll ist', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { director } = setup({ ...mem(), setItem() { throw new Error('QuotaExceeded'); } });
    const enter = vi.fn();
    director.register({ id: 'a', act: 'act1', checkpoint: true, enter });
    director.goto('a');
    expect(enter).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
  it('meldet einen abgebrochenen Abschnitt', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { bus, director } = setup(mem());
    const stuck = vi.fn();
    bus.on('game:stuck', stuck);
    director.register({ id: 'a', act: 'act1', enter: async () => { throw new Error('x'); } });
    director.goto('a');
    await Promise.resolve(); await Promise.resolve();
    expect(stuck).toHaveBeenCalledWith(expect.objectContaining({ phase: 'a' }));
    err.mockRestore();
  });
});

describe('Abbruch-Tafel', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  afterEach(() => { document.body.replaceChildren(); });
  it('erkennt eine abgerissene Sitzung, aber nicht normales Schließen', () => {
    new CrashGuard().setPhase('act2.blanks');
    expect(new CrashGuard().takeInterrupted()).toEqual({ reason: 'session', phase: 'act2.blanks' });
    expect(new CrashGuard().takeInterrupted()).toBeNull();
    const c = new CrashGuard();
    c.setPhase('act2.blanks');
    window.dispatchEvent(new Event('pagehide'));
    expect(new CrashGuard().takeInterrupted()).toBeNull();
  });
  it('zeigt Weiterspielen und hält den Fehler im Bericht fest', () => {
    const c = new CrashGuard();
    c.setPhase('act3.light');
    const go = vi.fn();
    c.fatal('story', new Error('kaputt'), go);
    c.fatal('loop', new Error('zweiter'));
    expect(document.querySelectorAll('[data-crash]')).toHaveLength(1);
    expect(c.report()).toMatch(/act3\.light[\s\S]*kaputt/);
    document.querySelector<HTMLButtonElement>('[data-crash] button')!.click();
    expect(go).toHaveBeenCalledOnce();
    expect(c.open).toBe(false);
  });
});

it('Mikro: ein zweiter Start öffnet keinen zweiten Strom', async () => {
  const mic = new LiveMic();
  const start = vi.spyOn(mic.sys, 'start').mockResolvedValue();
  vi.spyOn(mic.sys, 'stop').mockImplementation(() => {});
  const alive = vi.spyOn((mic as unknown as { web: { alive: boolean } }).web, 'alive', 'get').mockReturnValue(true);
  await mic.start(); await mic.start();
  expect(start).toHaveBeenCalledTimes(1);
  alive.mockReturnValue(false);
  await mic.start();
  expect(start).toHaveBeenCalledTimes(2);
});

it('Sprachaufnahmen: nur die letzten acht bleiben entpackt im Speicher', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({}), arrayBuffer: async () => new ArrayBuffer(8) })));
  const s = new Speech(() => ({ ctx: { decodeAudioData: async () => ({}) } }) as never) as unknown as { clip(l: string, id: string): Promise<unknown>; buffers: Map<string, unknown> };
  for (let i = 0; i < 20; i++) await s.clip('de', `L${i}`);
  await s.clip('de', 'L12'); await s.clip('de', 'NEU');
  expect(s.buffers.size).toBe(8);
  expect(s.buffers.has('de/L12')).toBe(true);
  vi.unstubAllGlobals();
});
