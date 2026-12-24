import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/events';
import { SaveManager } from '../src/core/save';
import { createClipStore } from '../src/story/clips';
import { fromPcm, toPcm, type ClipDisk, type StoredClip } from '../src/story/clipDisk';
import { trimTake } from '../src/sensor/mic/module';
import { Synth } from '../src/sensor/mic';

class FakeBuffer {
  private d: Float32Array; sampleRate: number; duration: number;
  constructor(o: { length: number; sampleRate: number }) { this.d = new Float32Array(o.length); this.sampleRate = o.sampleRate; this.duration = o.length / o.sampleRate; }
  getChannelData(): Float32Array { return this.d; }
  copyToChannel(x: Float32Array): void { this.d.set(x); }
}
beforeEach(() => vi.stubGlobal('AudioBuffer', FakeBuffer));
afterEach(() => vi.unstubAllGlobals());

function fakeDisk(): ClipDisk & { rows: Map<string, StoredClip & { slot: number }> } {
  const rows = new Map<string, StoredClip & { slot: number }>();
  return {
    rows,
    save: async (slot, name, data, sampleRate) => { rows.set(`${slot}/${name}`, { slot, name, sampleRate, pcm: toPcm(data) }); },
    load: async (slot) => [...rows.values()].filter((r) => r.slot === slot),
    remove: async (slot, name) => { rows.delete(`${slot}/${name}`); },
    clear: async (slot) => { for (const [k, r] of rows) if (slot === undefined || r.slot === slot) rows.delete(k); },
  };
}
const kv = new Map<string, string>();
const storage = { getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, v: string) => void kv.set(k, v), removeItem: (k: string) => void kv.delete(k) };
/** Ein Programmstart: neuer Arbeitsspeicher, gleiche Platte. */
function boot(disk: ClipDisk) {
  const bus = new EventBus(), save = new SaveManager(bus, storage);
  save.load();
  const horror = new Map<string, unknown>(), consent = vi.fn();
  const services: Record<string, unknown> = {
    horror: { registerClip: (n: string, b: unknown) => (b ? horror.set(n, b) : horror.delete(n)) },
    mic: { live: { sys: { recorder: { setConsent: consent } }, startTake: () => ({ stop: async () => new FakeBuffer({ length: 4800, sampleRate: 48000 }) }) } },
  };
  const ctx = { bus, save, sensors: { mode: 'live' }, get settings() { return save.settings; }, services: { tryGet: (n: string) => services[n] ?? null } };
  return { save, horror, consent, clips: createClipStore(ctx as never, disk) };
}
const say = async (g: ReturnType<typeof boot>, name: string) => g.clips.take(name).stop();

describe('Sprachaufnahmen bleiben beim Spielstand', () => {
  beforeEach(() => kv.clear());

  it('sind nach dem Schließen und Weiterspielen noch da, auch für den Horror-Teil', async () => {
    const disk = fakeDisk(), a = boot(disk);
    a.save.checkpoint('act1.start');
    await say(a, 'NAME'); await say(a, 'SCHREI_2'); await say(a, 'ICH_ROH');
    const b = boot(disk);
    expect(b.clips.hasAudio('NAME')).toBe(false);
    await b.clips.restore();
    expect(b.clips.hasAudio('NAME')).toBe(true);
    expect(b.horror.has('NAME')).toBe(true);
    expect(b.clips.screams()).toBe(2);
    expect(b.clips.hasAudio('ICH_ROH')).toBe(false);
  });
  it('Verbranntes bleibt verbrannt', async () => {
    const disk = fakeDisk(), a = boot(disk);
    a.save.checkpoint('act1.start');
    await say(a, 'NAME'); await say(a, 'S3');
    a.clips.forget('NAME');
    const b = boot(disk); await b.clips.restore();
    expect(b.clips.hasAudio('NAME')).toBe(false);
    expect(b.clips.spare()).toBe('S3');
  });
  it('jede Kassette hat ihre eigenen, gelöschte Kassetten und neue Spiele nehmen sie mit', async () => {
    const disk = fakeDisk(), a = boot(disk);
    a.save.checkpoint('act1.start'); await say(a, 'NAME');
    a.save.selectSlot(2); await a.clips.restore();
    expect(a.clips.hasAudio('NAME')).toBe(false);
    a.clips.wipe(); a.save.reset(); a.save.checkpoint('act1.start'); await say(a, 'S1');
    a.save.selectSlot(1); await a.clips.restore();
    expect(a.clips.hasAudio('NAME')).toBe(true);
    expect(a.clips.hasAudio('S1')).toBe(false);
    a.save.deleteSlot(1);
    expect(a.clips.hasAudio('NAME')).toBe(false);
    expect([...disk.rows.keys()]).toEqual(['2/S1']);
    a.save.selectSlot(2); a.clips.wipe();
    expect(disk.rows.size).toBe(0);
  });
  it('widerrufene Einwilligung löscht alles und nimmt nichts mehr auf, bis wieder zugestimmt wird', async () => {
    const disk = fakeDisk(), a = boot(disk);
    a.save.updateSettings({ sensorConsent: true });
    a.save.checkpoint('act1.start'); await say(a, 'NAME');
    a.save.updateSettings({ sensorConsent: false });
    expect(a.clips.hasAudio('NAME')).toBe(false);
    expect(disk.rows.size).toBe(0);
    expect(a.consent).toHaveBeenLastCalledWith(false);
    expect(await say(a, 'S1')).toBe(false);
    a.save.updateSettings({ sensorConsent: true });
    expect(await say(a, 'S1')).toBe(true);
  });
  it('Aufnahmen ohne Spielstand werden beim Start weggeräumt', async () => {
    const disk = fakeDisk(), a = boot(disk);
    await say(a, 'NAME');
    boot(disk);
    expect(disk.rows.size).toBe(0);
  });
  it('16 Bit genügen', () => {
    const x = Float32Array.from([0, 0.5, -1, 1, 2]);
    expect([...fromPcm(toPcm(x))].map((v) => +v.toFixed(3))).toEqual([0, 0.5, -1, 1, 1]);
  });
});

describe('Aufnahme mit leiser Stimme', () => {
  const SR = 48000, N = 1024;
  const ac = { sampleRate: SR, createBuffer: (_c: number, length: number, sampleRate: number) => new FakeBuffer({ length, sampleRate }) } as unknown as BaseAudioContext;
  it('kommt nicht leer zurück, wenn das Mikro eine Stimme erkannt hat', () => {
    const s = new Synth(SR, 3), chunks: Float32Array[] = [];
    const add = (sec: number, f: () => Float32Array) => { for (let i = 0; i < Math.round(sec * SR / N); i++) chunks.push(f()); };
    add(2, () => s.room(N, -50)); add(1.2, () => s.voiced(N, -44, 150)); add(2, () => s.room(N, -50));
    expect(trimTake(ac, chunks, -50)).toBeNull();
    const d = trimTake(ac, chunks, -50, true)!.duration;
    expect(d).toBeGreaterThan(1); expect(d).toBeLessThan(2.2);
  });
});
