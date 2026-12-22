import { describe, expect, it } from 'vitest';
import { KeyboardMicSource, MicSystem, applyEffect, DEFAULT_KEYS } from '../src/sensor/mic';

const SR = 48000, N = 1024, DT = N / SR;

function harness() {
  const src = new KeyboardMicSource(null, {}, SR, N, 11);
  const sys = new MicSystem(src, { clock: () => 0 });
  let t = 0;
  const play = (sec: number, keys: string[] = []) => {
    keys.forEach((k) => src.press(k));
    for (let i = 0; i < Math.round(sec / DT); i++) { sys.onFrame(src.step(), SR, t); t += DT; }
    keys.forEach((k) => src.release(k));
    return sys.signals!;
  };
  // Mute-Zustand der Quelle wie im Browser weiterreichen
  return { src, sys, play };
}

describe('Tastatur-Ersatz + System', () => {
  it('Tasten erzeugen die erwarteten Klassen über die echte Pipeline', () => {
    const h = harness();
    expect(h.play(2).cls).toBe('silent');
    expect(h.play(1.5, [DEFAULT_KEYS.whisper]).cls).toBe('whisper');
    h.play(1);
    expect(h.play(1.5, [DEFAULT_KEYS.speak]).cls).toBe('speech');
    h.play(1);
    expect(h.play(1, [DEFAULT_KEYS.shout]).cls).toBe('shout');
  });
  it('bang löst spike aus, mute-Taste führt zu sensor=muted', () => {
    const h = harness(); const seen: string[] = [];
    h.sys.on('spike', () => seen.push('spike'));
    h.sys.analyzer.setSourceState({}); h.play(2);
    h.src.press(DEFAULT_KEYS.bang); h.play(0.3);
    expect(seen).toContain('spike');
    h.src.press(DEFAULT_KEYS.mute); h.play(2);
    expect(h.sys.signals!.sensor).toBe('muted');
  });
});

describe('Kalibrierung (getarnt)', () => {
  it('misst Ruhepegel, Sprache, Flüstern und übernimmt das Profil', () => {
    const h = harness();
    const cal = h.sys.startCalibration({ roomS: 3, speechS: 2, whisperS: 1.5 });
    h.play(3.5);
    expect(cal.phase).toBe('speech');
    h.play(3, [DEFAULT_KEYS.speak]);
    expect(cal.phase).toBe('whisper');
    h.play(3, [DEFAULT_KEYS.whisper]);
    expect(cal.phase).toBe('done');
    const p = h.sys.profile;
    expect(p.measured).toEqual({ room: true, speech: true, whisper: true });
    expect(p.floorDb).toBeGreaterThan(-63); expect(p.floorDb).toBeLessThan(-57);
    expect(p.speechDb).toBeGreaterThan(-37); expect(p.speechDb).toBeLessThan(-31);
    expect(p.whisperDb).toBeGreaterThan(-50); expect(p.whisperDb).toBeLessThan(-44);
    expect(h.sys.signals!.calibrated).toBe(true);
  });
  it('fällt ohne Sprache auf Defaults zurück (Timeout) und pausiert bei Mute', () => {
    const h = harness();
    const cal = h.sys.startCalibration({ roomS: 2, speechS: 2, whisperS: 2, timeoutS: 3 });
    h.play(2.5); expect(cal.phase).toBe('speech');
    h.src.press(DEFAULT_KEYS.mute); h.play(5); // Mute friert ein
    expect(cal.phase).toBe('speech');
    h.src.press(DEFAULT_KEYS.mute); h.play(4); h.play(4);
    expect(cal.phase).toBe('done');
    expect(h.sys.profile.measured.speech).toBe(false);
    expect(h.sys.profile.confidence).toBeLessThan(0.5);
  });
});

describe('Stimmaufnahme', () => {
  it('nimmt nur mit Opt-in auf und liefert verfremdbare Clips', () => {
    const h = harness();
    h.play(1); h.play(1, [DEFAULT_KEYS.speak]); h.play(1);
    expect(h.sys.recorder.clips.length).toBe(0); // kein Consent
    h.sys.recorder.setConsent(true);
    h.play(1); h.play(1.2, [DEFAULT_KEYS.speak]); h.play(1);
    const c = h.sys.recorder.pick({ cls: 'speech' })!;
    expect(c).toBeTruthy();
    expect(c.durationS).toBeGreaterThan(1); expect(c.durationS).toBeLessThan(2.5);
    for (const fx of ['reverse', 'demon', 'child', 'ring', 'stutter', 'whisper', 'echo', 'crush'] as const) {
      const y = applyEffect(fx, c.data, c.sampleRate);
      expect(y.length).toBeGreaterThan(0);
      expect(y.every((v) => Number.isFinite(v))).toBe(true);
    }
    expect(applyEffect('demon', c.data, SR).length).toBeGreaterThan(c.data.length);
    h.sys.recorder.setConsent(false);
    expect(h.sys.recorder.clips.length).toBe(0);
  });
});
