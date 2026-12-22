import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, LocalCompleteness, ProfileRecorder, SignalInterpreter, Strain } from '../src/horror';
import { Sim, blinking, snap, type Pose } from './horror.sim';

function feed(si: SignalInterpreter, from: number, secs: number, p: Pose, hz = 30) {
  const out = [];
  for (let t = from; t < from + secs; t += 1 / hz) out.push(si.update(snap(t, p)));
  return out;
}

describe('Horror: Signale', () => {
  it('kurzer Lidschlag = blink, langes Schließen nicht', () => {
    const si = new SignalInterpreter({ ...DEFAULT_PROFILE });
    feed(si, 0, 1, {});
    const b = [...feed(si, 1, 0.15, { eyesClosed: 0.9 }), ...feed(si, 1.15, 0.5, {})];
    expect(b.filter(s => s.blink).length).toBe(1);
    const c = [...feed(si, 2, 1.5, { eyesClosed: 0.9 }), ...feed(si, 3.5, 0.5, {})];
    expect(c.filter(s => s.blink).length).toBe(0);
  });

  it('Lidschlag-Zähler der Kamera zählt auch, ohne Doppelzählung', () => {
    const si = new SignalInterpreter({ ...DEFAULT_PROFILE });
    feed(si, 0, 1, { blinks: 0 });
    expect(feed(si, 1, 0.5, { blinks: 1 }).filter(s => s.blink).length).toBe(1);
  });

  it('ein verrauschtes Bild ohne Gesicht ist noch kein Wegsehen', () => {
    const si = new SignalInterpreter({ ...DEFAULT_PROFILE });
    feed(si, 0, 1, {});
    expect(feed(si, 1, 0.3, { face: false }).some(s => s.away)).toBe(false);
    expect(feed(si, 1.3, 1, { face: false }).at(-1)!.away).toBe(true);
  });

  it('abgedeckte Kamera = Augen zu und weggesehen (kein Vorteil)', () => {
    const si = new SignalInterpreter({ ...DEFAULT_PROFILE });
    const r = feed(si, 0, 2, { covered: true }).at(-1)!;
    expect([r.cameraOk, r.away, r.eyesClosed]).toEqual([false, true, true]);
  });

  it('Lautstärke relativ: relDb vom Mikro-Modul hat Vorrang, sonst Profil-Ruhepegel', () => {
    const noisy = new SignalInterpreter({ ...DEFAULT_PROFILE, noiseFloorDb: -40 });
    const quiet = new SignalInterpreter({ ...DEFAULT_PROFILE, noiseFloorDb: -60 });
    expect(feed(noisy, 0, 1, { db: -35 }).at(-1)!.loud).toBe(false);
    expect(feed(quiet, 0, 1, { db: -35 }).at(-1)!.loud).toBe(true);
    expect(feed(quiet, 2, 1, { db: -35, rel: 2 }).at(-1)!.loud).toBe(false);
  });

  it('Lächeln: kurze Aussetzer werden überbrückt', () => {
    const si = new SignalInterpreter({ ...DEFAULT_PROFILE });
    feed(si, 0, 1, { smile: true });
    expect(feed(si, 1, 0.2, { smile: false }).every(s => s.smiling)).toBe(true);
    expect(feed(si, 1.2, 0.5, { smile: false }).at(-1)!.smiling).toBe(false);
  });

  it('Schrei ist eine Flanke, kein Dauersignal', () => {
    const si = new SignalInterpreter({ ...DEFAULT_PROFILE });
    expect(feed(si, 0, 1, { shout: true }).filter(s => s.scream).length).toBe(1);
  });

  it('Nicken und Kopfschütteln', () => {
    const si = new SignalInterpreter({ ...DEFAULT_PROFILE });
    const sh = []; for (let t = 0; t < 1; t += 1 / 30) sh.push(si.update(snap(t, { yaw: 15 * Math.sin(t * 2 * Math.PI * 2.5) })));
    expect(sh.some(s => s.shake)).toBe(true);
    const nd = []; for (let t = 2; t < 3; t += 1 / 30) nd.push(si.update(snap(t, { pitch: 12 * Math.sin(t * 2 * Math.PI * 2.5) })));
    expect(nd.some(s => s.nod) && !nd.some(s => s.shake)).toBe(true);
  });
});

describe('Horror: Profil und Kalibrierung', () => {
  it('Recorder hält die Augen-Skala sinnvoll auseinander', () => {
    const r = new ProfileRecorder();
    for (let i = 0; i < 20; i++) { r.sampleQuiet(-50); r.sampleVoice(-25); r.sampleEyesOpen(0.3); r.sampleEyesClosed(0.4); r.lookedAway(30); }
    r.countBlinks(6, 30);
    const p = r.build();
    expect(p.eyesClosedBaseline - p.eyesOpenBaseline).toBeGreaterThanOrEqual(0.25);
    expect(p.blinkRatePerMin).toBeCloseTo(12);
    expect(p.lookAwaySide).toBe(1);
  });

  it('getarnte Minispiele füllen das Profil', () => {
    const sim = new Sim();
    sim.sys.calibrate('quiet'); sim.run(5, { db: -47 });
    sim.sys.calibrate('eyes_open'); sim.run(3, { eyesClosed: 0.25 });
    sim.sys.calibrate('voice', 'NAME'); sim.run(3, { db: -22, voice: true });
    sim.sys.calibrate('watch'); sim.run(30, blinking(3, { eyesClosed: 0.25 }));
    sim.sys.calibrate(null);
    const p = sim.sys.finishCalibration();
    expect(p.noiseFloorDb).toBeCloseTo(-47);
    expect(p.voiceClips).toContain('NAME');
    expect(p.blinkRatePerMin).toBeGreaterThan(14);
    expect(p.blinkRatePerMin).toBeLessThan(26);
  });
});

describe('Horror: Kaskade und Vollständigkeit', () => {
  it('erster Patzer Quittung, zweiter Schock; heilt nach sauberer Zeit', () => {
    const s = new Strain();
    expect(s.add()).toBe('warn');
    s.update(25);
    expect(s.cracks).toBe(0);
    expect(s.add()).toBe('warn');
    expect(s.add()).toBe('shock');
  });

  it('lokale Vollständigkeit: Schwierigkeit skaliert, Löschen in Vollabgleich nur halb', () => {
    const a = new LocalCompleteness('visit'); a.give('give.scream', 6); expect(a.value).toBe(3);
    const b = new LocalCompleteness('full'); b.give('give.scream', 6); expect(b.value).toBe(9); expect(b.erase(8)).toBe(true); expect(b.value).toBe(5);
  });
});
