/** Fremde PCs: Tastaturklicken, Dauergeklapper, laute Mitbewohner, falsches Standardmikrofon, Gerätewechsel. */
import { describe, expect, it, vi } from 'vitest';
import { LiveMic, MicAnalyzer, Synth } from '../src/sensor/mic';
import { candidates, MicFinder } from '../src/sensor/mic/finder';
import { Director } from '../src/horror/director';
import { LocalCompleteness } from '../src/horror/completeness';

const SR = 48000, N = 1024, DT = N / SR;
const add = (a: Float32Array, b: Float32Array) => a.map((v, i) => v + b[i]);

/** Alle 0,5 s ein Klicken; `tapAfter`: So viele Tonstücke später meldet sich die Taste (null = fremde Tastatur). */
function clicks(seconds: number, tapAfter: number | null) {
  const a = new MicAnalyzer(), s = new Synth(SR, 5); let spikes = 0, loud = 0, t = 0;
  for (let i = 0; i < 3 / DT; i++) a.push(s.room(N, -60), SR, (t += DT));
  for (let i = 0; i < seconds / DT; i++) {
    const k = i % 24;
    if (tapAfter !== null && k === tapAfter) a.tap();
    const sig = a.push(k === 0 ? add(s.room(N, -60), s.click(N, -25)) : s.room(N, -60), SR, (t += DT));
    spikes += Number(sig.spike); loud += sig.overRoom >= 8 ? DT : 0;
  }
  return { spikes, loud };
}

describe('Klicken', () => {
  it('eigene Tasten sind kein Knall, egal ob Ton oder Taste zuerst ankommt', () => {
    expect(clicks(10, 0)).toEqual({ spikes: 0, loud: 0 });
    const late = clicks(10, 2);
    expect(late.spikes).toBe(0); expect(late.loud).toBeLessThan(1.5);
  });
  it('fremdes Dauergeklapper wird zum Raum, der erste Knall zählt', () => {
    const r = clicks(20, null);
    expect(r.spikes).toBeGreaterThan(0); expect(r.spikes).toBeLessThanOrEqual(5);
  });
  it('Sprechen kommt auch beim Laufen durch', () => {
    const a = new MicAnalyzer(), s = new Synth(SR, 6); let t = 0, said = 0;
    for (let i = 0; i < 3 / DT; i++) a.push(s.room(N, -60), SR, (t += DT));
    for (let i = 0; i < 2 / DT; i++) { if (i % 10 === 0) a.tap(); said += a.push(s.voiced(N, -30, 130 + 25 * Math.sin(i / 6)), SR, (t += DT)).vocal ? DT : 0; }
    expect(said).toBeGreaterThan(1.2);
  });
});

describe('Lärm am Stück', () => {
  const director = () => {
    const c = new LocalCompleteness('donation');
    const d = new Director({ emit: () => {}, rng: { pick: (x: unknown[]) => x[0], range: (a: number) => a, chance: () => false } as never, profile: {} as never, replay: { mark: () => {}, card: () => ({}) } as never, strain: { add: () => 'warn', cracks: 0, reset: () => {} } as never, completeness: c, ambient: [] });
    return { c, d };
  };
  it('treibt niemanden zum Ende, andere Fehler zählen weiter voll', () => {
    const { c, d } = director();
    for (let i = 0; i < 60 * 60; i++) d.drain('noise', 1 / 60);
    expect(c.value).toBeGreaterThan(5); expect(c.value).toBeLessThan(20);
    const before = c.value; d.give('eyesOpen');
    expect(c.value).toBeGreaterThan(before + 3);
  });
});

describe('Falsches Standardmikrofon', () => {
  it('lässt den Ton des Rechners und das laufende Gerät aus', () => {
    const d = (deviceId: string, label: string) => ({ deviceId, label });
    expect(candidates([d('default', 'x'), d('a', 'Webcam'), d('b', 'Stereo Mix (Realtek)'), d('c', 'Headset'), d('m', 'Monitor of Built-in')], 'a')).toEqual(['c']);
  });
  it('findet das Mikrofon, in das gesprochen wird, und nimmt das deutlichere', async () => {
    const feeds = new Map<string, (x: Float32Array, sr: number) => void>(), stopped: string[] = [];
    const found = vi.fn();
    const f = new MicFinder(found, (id) => ({ kind: 'web', start: async (on) => { if (id === 'kaputt') throw new Error('busy'); feeds.set(id, on); }, stop: () => { stopped.push(id); } }));
    await f.start(['leer', 'webcam', 'headset', 'kaputt']);
    const s = new Synth(SR, 9);
    for (let i = 0; i < 5 / DT && !found.mock.calls.length; i++) {
      const talk = i * DT > 2, f0 = 130 + 25 * Math.sin(i / 6);
      feeds.get('leer')!(s.room(N, -70), SR);
      feeds.get('webcam')!(talk ? add(s.room(N, -50), s.voiced(N, -34, f0)) : s.room(N, -50), SR);
      feeds.get('headset')!(talk ? add(s.room(N, -66), s.voiced(N, -30, f0)) : s.room(N, -66), SR);
    }
    expect(found).toHaveBeenCalledExactlyOnceWith('headset');
    expect(stopped).toEqual(expect.arrayContaining(['leer', 'webcam', 'headset']));
  });
});

describe('Gerätewechsel im Spiel', () => {
  const dev = (deviceId: string, groupId = deviceId, label = deviceId) => ({ deviceId, groupId, label });
  const running = (wished: string, runningId: string) => {
    const live = new LiveMic(undefined, wished), any = live as any; let opened = 0;
    any.started = true; any.sys.stop = () => {}; any.open = async () => { opened++; any.started = true; return true; };
    Object.defineProperty(any.web, 'runningId', { get: () => runningId });
    return { live, opened: () => opened };
  };
  it('folgt dem neuen Standardgerät und bleibt sonst, wo es ist', async () => {
    const { live, opened } = running('', 'default');
    await live.devicesChanged([dev('default', 'laptop'), dev('a', 'laptop')]);
    await live.devicesChanged([dev('default', 'laptop'), dev('a', 'laptop'), dev('b', 'tv')]);
    expect(opened()).toBe(0);
    await live.devicesChanged([dev('default', 'headset'), dev('a', 'laptop'), dev('h', 'headset')]);
    expect(opened()).toBe(1);
  });
  it('holt das gewählte Mikrofon zurück, sobald es wieder steckt', async () => {
    const { live, opened } = running('h', 'default');
    await live.devicesChanged([dev('default', 'laptop')]);
    expect(opened()).toBe(0);
    await live.devicesChanged([dev('default', 'laptop'), dev('h', 'headset')]);
    expect(opened()).toBe(1);
  });
});
