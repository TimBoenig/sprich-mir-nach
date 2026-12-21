import { describe, expect, it } from 'vitest';
import mod, { LiveMic, Synth } from '../src/sensor/mic';

describe('Mikro-Modul-Anbindung', () => {
  it('ist ein GameModule mit id und init', () => { expect(mod.id).toBe('sensor.mic'); expect(typeof mod.init).toBe('function'); });
  it('übersetzt Signale in MicState (Stimme, Mute)', () => {
    const live = new LiveMic(); (live as any).started = true;
    const s = new Synth(48000, 3); let t = 0;
    const feed = (sec: number, gen: () => Float32Array) => { for (let i = 0; i < sec * 46; i++) { live.sys.onFrame(gen(), 48000, t); t += 1024 / 48000; } live.update(0.016); };
    feed(2, () => s.room(1024, -60));
    expect(live.state.status).toBe('live'); expect(live.state.silent).toBe(true); expect(live.state.speaking).toBe(false);
    feed(1, () => s.voiced(1024, -30, 140));
    expect(live.state.speaking).toBe(true); expect(live.state.level).toBeGreaterThan(0.4); expect(live.state.pitchHz).toBeGreaterThan(120);
    feed(2, () => new Float32Array(1024));
    expect(live.state.muted).toBe(true); expect(live.state.speaking).toBe(false);
  });
  it('baut Profil aus gespeicherter Kalibrierung', () => {
    expect(LiveMic.profileFrom({ micNoiseFloorDb: null })).toBeUndefined();
    const p = LiveMic.profileFrom({ micNoiseFloorDb: -55, micVoiceDb: -30 })!;
    expect(p.floorDb).toBe(-55); expect(p.speechDb).toBe(-30);
  });
});
