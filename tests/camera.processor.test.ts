import { describe, expect, it } from 'vitest';
import { CameraSignalProcessor, DEFAULT_CALIBRATION, type FrameObservation } from '../src/sensor/camera/processor';
import type { FaceRaw } from '../src/sensor/camera/analysis/face';
import type { CameraEventMap, CameraEventName } from '../src/sensor/camera/types';

const cal = DEFAULT_CALIBRATION;

function face(p: Partial<FaceRaw> = {}): FaceRaw {
  return {
    blinkL: cal.eyeOpen, blinkR: cal.eyeOpen, gazeX: 0, gazeY: 0, yaw: 0, pitch: 0, roll: 0,
    smile: 0.05, mouthOpen: 0.02, browUp: 0.1, frown: 0.05, cheekPuff: 0.02, pucker: 0.05, browOuterUp: 0.05,
    x: 0.5, y: 0.45, size: 0.3, ...p,
  };
}

const CLOSED = { blinkL: 0.8, blinkR: 0.8 };

function setup(tuning = {}) {
  const events: { t: number; e: CameraEventName; p: unknown }[] = [];
  let now = 0;
  const proc = new CameraSignalProcessor('mock', (e, p) => events.push({ t: now, e, p }), tuning);
  proc.setStatus('running');
  events.length = 0;
  const FRAME = 33;
  const step = (ms: number, obs: Partial<FrameObservation> & { f?: Partial<FaceRaw> | null } = {}) => {
    const end = now + ms;
    while (now < end) {
      now += FRAME;
      const f = obs.f === null ? null : face(obs.f ?? {});
      proc.update({
        t: now,
        stats: obs.stats === undefined ? { brightness: 0.4, contrast: 0.18, diff: 0.006 } : obs.stats,
        faceCount: obs.faceCount ?? (f ? 1 : 0),
        face: f,
        hands: obs.hands ?? null,
        trackLost: obs.trackLost,
      });
    }
  };
  const names = () => events.map((x) => x.e);
  const first = <K extends CameraEventName>(e: K) => events.find((x) => x.e === e) as { t: number; p: CameraEventMap[K] } | undefined;
  return { proc, s: proc.signals, step, events, names, first, now: () => now };
}

describe('camera processor: face presence', () => {
  it('debounces face found and lost', () => {
    const { s, step, names } = setup();
    step(100);
    expect(s.face.present).toBe(false);
    step(200);
    expect(s.face.present).toBe(true);
    expect(names()).toContain('faceFound');
    step(300, { f: null });
    expect(s.face.present).toBe(true); // short dropout is ignored
    step(400, { f: null });
    expect(s.face.present).toBe(false);
    expect(names()).toContain('faceLost');
  });

  it('reports a second face after ~0.4 s', () => {
    const { s, step, names, first } = setup();
    step(500);
    step(300, { faceCount: 2 });
    expect(names()).not.toContain('extraFace');
    step(300, { faceCount: 2 });
    expect(first('extraFace')?.p.count).toBe(2);
    expect(s.face.count).toBe(2);
    step(1200);
    expect(names()).toContain('extraFaceGone');
    expect(s.face.count).toBe(1);
  });
});

describe('camera processor: eyes', () => {
  it('a short closure is a blink, not eyesClosed', () => {
    const { step, names, s } = setup();
    step(600);
    expect(s.eyes.state).toBe('open');
    step(150, { f: CLOSED });
    step(200);
    expect(names()).toContain('blink');
    expect(names()).not.toContain('eyesClosed');
    expect(s.eyes.blinkRate).toBeGreaterThan(0);
  });

  it('catches a one-frame blink', () => {
    const { step, names } = setup();
    step(600);
    step(33, { f: CLOSED });
    step(200);
    expect(names().filter((n) => n === 'blink')).toHaveLength(1);
  });

  it('held closure fires eyesClosed then eyesOpened with duration', () => {
    const { step, first, s } = setup();
    step(600);
    const t0 = 600;
    step(1000, { f: CLOSED });
    expect(s.eyes.state).toBe('closed');
    expect(s.eyes.closedForMs).toBeGreaterThan(800);
    const closed = first('eyesClosed');
    expect(closed).toBeDefined();
    expect(closed!.t - t0).toBeGreaterThanOrEqual(350);
    expect(closed!.t - t0).toBeLessThan(500);
    step(200);
    const opened = first('eyesOpened');
    expect(opened?.p.closedForMs).toBeGreaterThan(900);
    expect(s.eyes.state).toBe('open');
  });

  it('eyes are unknown without a face or with a covered camera', () => {
    const { step, s } = setup();
    step(600);
    step(800, { f: null });
    expect(s.eyes.state).toBe('unknown');
  });

  it('respects calibration (glasses: eyes only reach 0.45 when closed)', () => {
    const { proc, step, s } = setup();
    proc.calibration = { ...cal, eyeOpen: 0.05, eyeClosed: 0.45 };
    step(600);
    step(600, { f: { blinkL: 0.42, blinkR: 0.42 } });
    expect(s.eyes.state).toBe('closed');
  });
});

describe('camera processor: health / anti-cheat', () => {
  it('flags a covered lens', () => {
    const { step, s, first } = setup();
    step(600);
    step(600, { f: null, stats: { brightness: 0.02, contrast: 0.01, diff: 0.001 } });
    expect(s.health).toBe('covered');
    expect(first('health')?.p).toEqual({ health: 'covered', prev: 'ok' });
  });

  it('flags a flat picture (tape/finger) even when not black', () => {
    const { step, s } = setup();
    step(600, { f: null });
    step(1500, { f: null, faceCount: 0, stats: { brightness: 0.35, contrast: 0.01, diff: 0.002 } });
    expect(s.health).toBe('covered');
  });

  it('flags a frozen picture (static virtual camera)', () => {
    const { step, s } = setup();
    step(600);
    step(1500, { stats: { brightness: 0.4, contrast: 0.18, diff: 0 } });
    expect(s.health).toBe('ok');
    step(800, { stats: { brightness: 0.4, contrast: 0.18, diff: 0 } });
    expect(s.health).toBe('frozen');
  });

  it('flags a dark room after 1 s', () => {
    const { step, s } = setup();
    step(600);
    step(1200, { stats: { brightness: 0.06, contrast: 0.08, diff: 0.004 } });
    expect(s.health).toBe('dark');
  });

  it('lost track wins', () => {
    const { step, s } = setup();
    step(600);
    step(100, { stats: null, f: null, faceCount: -1, trackLost: true });
    expect(s.health).toBe('lost');
  });
});

describe('camera processor: head and gaze', () => {
  it('look away and back', () => {
    const { step, first, s } = setup();
    step(800);
    expect(s.gaze.onScreen).toBe(true);
    step(1000, { f: { yaw: 50 } });
    expect(s.gaze.onScreen).toBe(false);
    expect(first('lookAway')?.p.direction).toBe('right');
    step(600);
    expect(s.gaze.onScreen).toBe(true);
    expect(first('lookBack')?.p.awayForMs).toBeGreaterThan(500);
  });

  it('turning away so far that the face is lost counts as looking away', () => {
    const { step, names, s } = setup();
    step(800);
    step(300, { f: { yaw: -40 } });
    step(1000, { f: null });
    expect(s.gaze.onScreen).toBe(false);
    expect(names()).toContain('lookAway');
  });

  it('applies the calibrated neutral pose', () => {
    const { proc, step, s } = setup();
    proc.calibration = { ...cal, neutralYaw: 12, neutralPitch: -8 };
    step(800, { f: { yaw: 12, pitch: -8 } });
    expect(Math.abs(s.head.yaw)).toBeLessThan(0.5);
    expect(Math.abs(s.head.pitch)).toBeLessThan(0.5);
    expect(s.gaze.onScreen).toBe(true);
  });

  it('flinch on a sudden head jerk, stillness when calm', () => {
    const { step, names, s } = setup();
    step(1500);
    expect(s.head.stillness).toBeGreaterThan(0.9);
    step(66, { f: { yaw: 30 } });
    expect(names()).toContain('flinch');
  });
});

describe('camera processor: expressions', () => {
  it('smile start / end', () => {
    const { step, names, first, s } = setup();
    step(600);
    step(1000, { f: { smile: 0.8 } });
    expect(s.expression.smiling).toBe(true);
    expect(s.expression.smilingForMs).toBeGreaterThan(700);
    step(800); // smileOffMs is tolerant (short dips do not end a smile)
    expect(names()).toContain('smileStart');
    expect(first('smileEnd')?.p.smiledForMs).toBeGreaterThan(900);
  });

  it('smile threshold follows the resting face', () => {
    const { step, s } = setup();
    step(8000, { f: { smile: 0.02 } });
    expect(s.expression.smileThreshold).toBeLessThan(0.21);
    // a small, real smile counts
    step(600, { f: { smile: 0.27 } });
    expect(s.expression.smiling).toBe(true);
    // a short dip does not end it
    step(250, { f: { smile: 0.1 } });
    expect(s.expression.smiling).toBe(true);
  });

  it('a friendly resting face is not a smile', () => {
    const { step, s } = setup();
    step(20000, { f: { smile: 0.17 } });
    expect(s.expression.smiling).toBe(false);
    step(600, { f: { smile: 0.45 } });
    expect(s.expression.smiling).toBe(true);
  });

  it('wink grimace fires after being held 1 s', () => {
    const { step, names, first, s } = setup();
    step(600);
    step(800, { f: { blinkL: 0.8 } });
    expect(s.expression.wink).toBe('left');
    expect(s.expression.grimace).toBe('wink');
    expect(names()).not.toContain('grimace');
    step(500, { f: { blinkL: 0.8 } });
    expect(first('grimace')?.p.grimace).toBe('wink');
    // a wink is not "both eyes closed"
    expect(names()).not.toContain('eyesClosed');
  });

  it('detects kiss, cheek puff, brows up, mouth open', () => {
    const cases: [Partial<FaceRaw>, string][] = [
      [{ pucker: 0.8 }, 'kiss'],
      [{ cheekPuff: 0.6 }, 'cheekPuff'],
      [{ browUp: 0.8, browOuterUp: 0.8 }, 'browsUp'],
      [{ mouthOpen: 0.7 }, 'mouthOpen'],
    ];
    for (const [f, g] of cases) {
      const { step, s } = setup();
      step(600);
      step(500, { f });
      expect(s.expression.grimace).toBe(g);
    }
  });
});

describe('camera processor: scene', () => {
  it('light switched off / on', () => {
    const { step, first } = setup();
    step(4000);
    step(1200, { stats: { brightness: 0.14, contrast: 0.15, diff: 0.006 } });
    expect(first('lightChange')?.p.direction).toBe('off');
  });

  it('covering the lens is not a light change, and leaves no "dark" or lookAway behind', () => {
    const { step, names } = setup();
    step(4000);
    step(1500, { f: null, faceCount: 0, stats: { brightness: 0.02, contrast: 0.01, diff: 0.002 } });
    step(1000);
    expect(names()).not.toContain('lightChange');
    expect(names()).not.toContain('lookAway');
    const healths = names().filter((n) => n === 'health');
    expect(healths).toHaveLength(2); // ok -> covered -> ok
  });

  it('motion spike', () => {
    const { step, first, s } = setup();
    step(600);
    step(100, { stats: { brightness: 0.4, contrast: 0.18, diff: 0.12 } });
    expect(first('motionSpike')).toBeDefined();
    expect(s.scene.motion).toBeGreaterThan(0.3);
  });
});

describe('camera processor: hands', () => {
  it('ignores hands while tracking is off, then reports gesture and raise', () => {
    const { proc, step, names, s } = setup();
    const hand = { gesture: 'victory' as const, score: 0.9, fingers: 2, x: 0.7, y: 0.3, wristY: 0.35 };
    step(300, { hands: [hand] });
    expect(s.hand.present).toBe(false);
    proc.setHandTracking(true);
    step(400, { hands: [hand] });
    expect(s.hand.gesture).toBe('victory');
    expect(s.hand.fingers).toBe(2);
    expect(s.hand.raised).toBe(true);
    expect(names()).toContain('gesture');
    expect(names()).toContain('handRaised');
    step(600, { hands: [] });
    expect(s.hand.raised).toBe(false);
    expect(names()).toContain('handLowered');
  });
});
