import { describe, expect, it } from 'vitest';
import { trimTake } from '../src/sensor/mic/module';
import { Synth } from '../src/sensor/mic';

const SR = 48000, N = 1024;
const fakeAc = { sampleRate: SR, createBuffer: (_c: number, len: number, sr: number) => { const d = new Float32Array(len); return { length: len, sampleRate: sr, duration: len / sr, getChannelData: () => d }; } } as unknown as BaseAudioContext;

describe('Aufnahme (Take) wird auf die Stimme zugeschnitten', () => {
  it('später Einsatz wird nicht abgeschnitten, Stille davor/danach fällt weg', () => {
    const s = new Synth(SR, 3); const chunks: Float32Array[] = [];
    const add = (sec: number, f: () => Float32Array) => { for (let i = 0; i < Math.round(sec * SR / N); i++) chunks.push(f()); };
    add(2.5, () => s.room(N, -62));
    add(1.6, () => s.voiced(N, -36, 150));
    add(3, () => s.room(N, -62));
    const buf = trimTake(fakeAc, chunks, -62)!;
    expect(buf.duration).toBeGreaterThan(1.6);
    expect(buf.duration).toBeLessThan(2.4);
  });
  it('nur Stille = keine Aufnahme', () => {
    const s = new Synth(SR, 4); const chunks = Array.from({ length: 100 }, () => s.room(N, -62));
    expect(trimTake(fakeAc, chunks, -62)).toBeNull();
  });
});
