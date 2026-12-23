import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutoQuality, guessLevel, measuredLevel } from '../src/core/quality';
import { CrashGuard } from '../src/core/crash';
import { EventBus } from '../src/core/events';
import { SaveManager, type KeyValueStorage } from '../src/core/save';
import { Director } from '../src/core/director';
import { LiveMic } from '../src/sensor/mic/module';
import { Speech } from '../src/audio/speech';
import type { GameContext } from '../src/core/context';

/** Spielt eine Weile mit einer Bildrate, die von Stufe und Auflösung abhängen darf. Gibt die Wechsel zurück. */
const run = (q: AutoQuality, fps: number | ((q: AutoQuality) => number), seconds: number): string[] => {
  const out: string[] = [];
  for (let t = 0; t < seconds;) {
    const dt = 1 / (typeof fps === 'number' ? fps : fps(q)), r = q.frame(dt);
    t += dt;
    if (r) out.push(`${r.level} ${r.scale}`);
  }
  return out;
};

describe('Grafik-Automatik', () => {
  it('bleibt bei flüssigem Bild auf mittel', () => expect(run(new AutoQuality(), 60, 60)).toEqual([]));
  it('senkt erst nur die Auflösung und bleibt dort, wenn es hilft', () => {
    expect(run(new AutoQuality(), (q) => 44 / q.scale, 120)).toEqual(['medium 0.85']);
    expect(run(new AutoQuality(), (q) => 38 / q.scale, 120)).toEqual(['medium 0.85', 'medium 0.72']);
  });
  it('geht zurück auf den Ausgangsstand, wenn nichts davon hilft', () => {
    const q = new AutoQuality();
    expect(run(q, 30, 200)).toEqual(['medium 0.85', 'medium 1', 'low 1', 'medium 1']);
    expect(run(q, 30, 60)).toEqual([]);
  });
  it('bremst der Prozessor, bleibt die Auflösung voll und nur die Stufe sinkt', () => {
    const q = new AutoQuality();
    expect(run(q, (x) => (x.level === 'low' ? 45 : 30), 200)).toEqual(['medium 0.85', 'medium 1', 'low 1', 'low 0.85', 'low 1']);
  });
  it('geht von hoch bis niedrig, wenn jeder Schritt hilft', () => {
    const k = { high: 12, medium: 20, low: 34 }, q = new AutoQuality('high');
    const steps = run(q, (x) => k[x.level] / x.scale, 300);
    expect(steps.at(-1)).toBe('low 0.72');
    expect(steps).toContain('medium 1');
  });
  it('merkt sich eine gefundene Auflösung und nimmt keine unsinnige', () => {
    expect(new AutoQuality('medium', 0.85).scale).toBe(0.85);
    expect(new AutoQuality('medium', 0.1).scale).toBe(1);
  });
  it('korrigiert die geratene Stufe nach der Messung am Titelbild', () => {
    expect(measuredLevel('high', 6)).toBe('high');
    expect(measuredLevel('high', 15)).toBe('medium');
    expect(measuredLevel('high', 40)).toBe('low');
    expect(measuredLevel('medium', 3)).toBe('high');
    expect(measuredLevel('medium', 10)).toBe('medium');
    expect(measuredLevel('medium', 25)).toBe('low');
    expect(measuredLevel('low', 3)).toBe('medium'); // nie zwei Stufen auf einmal nach oben
    expect(measuredLevel('low', 12)).toBe('low');
    expect(measuredLevel('medium', NaN)).toBe('medium');
  });

  it('rät die Startstufe aus der Grafikkarte, aber nie Ultra', () => {
    expect(guessLevel('ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11)')).toBe('high');
    expect(guessLevel('ANGLE (Intel, Intel(R) UHD Graphics 620)')).toBe('low');
    expect(guessLevel('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)')).toBe('medium');
    expect(guessLevel('ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Ti Direct3D11)')).toBe('medium');
    expect(guessLevel('ANGLE (NVIDIA, NVIDIA GeForce MX150 Direct3D11)')).toBe('low');
    expect(guessLevel('ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11)')).toBe('high');
    expect(guessLevel('ANGLE (AMD, AMD Radeon 780M Graphics Direct3D11)')).toBe('medium');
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
