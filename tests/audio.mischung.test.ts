import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { levelTo, loudness } from '../src/audio/loudness';
import { LISTENING, MIC_SENSES, PROP_SOUNDS } from '../src/audio/rooms';
import { STILL_AFTER, cueFor } from '../src/audio/score';
import { PROFILES } from '../src/audio/speech';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';

const SR = 44100;
const sine = (amp: number, seconds = 2, hz = 1000): Float32Array => Float32Array.from({ length: SR * seconds }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR));

describe('Lautheit', () => {
  it('misst wie die Norm: 1 kHz mit voller Aussteuerung auf einem Kanal ist -3 LUFS', () => {
    expect(loudness(sine(1), SR)).toBeCloseTo(-3, 0);
    expect(loudness(sine(0.1), SR)).toBeCloseTo(-23, 0);
  });
  it('lässt Pausen nicht mitzählen und verträgt Stille', () => {
    const x = new Float32Array(SR * 6);
    x.set(sine(0.1), SR);
    expect(Math.abs(loudness(x, SR) - loudness(sine(0.1), SR))).toBeLessThan(1);
    expect(loudness(new Float32Array(SR), SR)).toBe(-70);
    expect(loudness(new Float32Array(10), SR)).toBe(-70);
    expect(levelTo(-20, -70)).toBe(1);
  });
  it('gleicht leise und laute Aufnahmen an, ohne Geflüstertes ganz einzuebnen', () => {
    const end = (from: number): number => from + 20 * Math.log10(levelTo(-20, from));
    expect(end(-29)).toBeGreaterThan(-22);
    expect(end(-29)).toBeLessThan(end(-19));
    expect(end(-19) - end(-29)).toBeLessThan(2);
  });
  it('alle Figuren liegen dicht beieinander', () => {
    const l = Object.values(PROFILES).map((p) => p.loud);
    expect(Math.max(...l) - Math.min(...l)).toBeLessThanOrEqual(3);
  });
});

describe('Klingende Dinge', () => {
  it('stehen wirklich in der Welt', () => {
    const types = new Set(studioMorgenrot.rooms.flatMap((r) => r.props.map((p) => p.type)));
    expect(Object.keys(PROP_SOUNDS).filter((t) => !types.has(t))).toEqual([]);
  });
});

describe('Stille und Hinhören', () => {
  it('gesetzte Stille gehört zu echten Zeilen und bleibt kurz', () => {
    const ids = new Set((readFileSync('docs/story-lines.json', 'utf8').match(/"id": "[^"]+"/g) ?? []).map((m) => m.slice(7, -1)));
    expect(Object.keys(STILL_AFTER).filter((id) => !ids.has(id))).toEqual([]);
    for (const s of Object.values(STILL_AFTER)) expect(s).toBeLessThanOrEqual(13);
  });
  it('wo das Mikro zählt, wird hingehört', () => {
    for (const s of ['speak', 'whisper', 'silent', 'hum', 'shout']) expect(MIC_SENSES.has(s)).toBe(true);
    expect(LISTENING.has('voice_lock')).toBe(true);
  });
  it('Junas Lied ist da, und in seinem Abschnitt läuft kein anderes Thema', () => {
    const m = JSON.parse(readFileSync('public/sound/manifest.json', 'utf8'));
    expect(m.scores.mus_lied).toBeGreaterThan(60);
    expect(cueFor('act4.song').theme).toBeNull();
  });
});
