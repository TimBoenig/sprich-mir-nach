import { describe, expect, it } from 'vitest';
import { clamp, dbToGain, mtof, smoothstep } from '../src/audio/synth';

describe('audio helpers', () => {
  it('mtof: A4 = 440 Hz, Oktave verdoppelt', () => {
    expect(mtof(69)).toBeCloseTo(440);
    expect(mtof(81)).toBeCloseTo(880);
  });
  it('Morgenlied: Sol Mi Sol La Sol = 0, -3, 0, +2, 0 Halbtöne (falsch: letzter -1)', () => {
    const sol = 67;
    const real = [67, 64, 67, 69, 67].map((m) => m - sol);
    const fake = [67, 64, 67, 69, 66].map((m) => m - sol);
    expect(real).toEqual([0, -3, 0, 2, 0]);
    expect(fake[4]).toBe(-1);
  });
  it('smoothstep und clamp', () => {
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);
    expect(smoothstep(0.3, 0.6, 0.1)).toBe(0);
    expect(clamp(2)).toBe(1);
    expect(dbToGain(-6)).toBeCloseTo(0.501, 2);
  });
});
