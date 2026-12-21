import { describe, expect, it } from 'vitest';
import { MockCameraSensor } from '../src/sensor/camera/mockSensor';
import { DEFAULT_CALIBRATION } from '../src/sensor/camera/processor';
import { loadCalibration, saveCalibration } from '../src/sensor/camera/calibration';
import { toCoreState, DIFFICULTY_TUNING } from '../src/sensor/camera/module';
import { defaultCameraState } from '../src/core';
import type { CameraEventName } from '../src/sensor/camera/types';

function makeMock(opts: ConstructorParameters<typeof MockCameraSensor>[0] = {}) {
  let t = 0;
  const target = new EventTarget();
  const cam = new MockCameraSensor({ manual: true, now: () => t, target, devKeys: true, persistCalibration: false, calibration: { ...DEFAULT_CALIBRATION }, ...opts });
  const events: CameraEventName[] = [];
  const all: CameraEventName[] = ['eyesClosed', 'eyesOpened', 'blink', 'faceLost', 'faceFound', 'lookAway', 'lookBack', 'health', 'grimace', 'smileStart', 'extraFace', 'flinch', 'motionSpike', 'lightChange'];
  for (const e of all) cam.on(e, () => events.push(e));
  const run = (ms: number) => {
    const end = t + ms;
    while (t < end) {
      t += 33;
      cam.tick(t);
    }
  };
  const key = (type: 'keydown' | 'keyup', code: string, altKey = false) =>
    target.dispatchEvent(Object.assign(new Event(type), { code, altKey, repeat: false, preventDefault() {} }));
  return { cam, run, key, events };
}

describe('mock camera (keyboard stand-in)', () => {
  it('runs through the same processor: hold Z closes eyes', async () => {
    const { cam, run, key, events } = makeMock();
    await cam.start();
    run(600);
    expect(cam.signals.face.present).toBe(true);
    expect(cam.signals.eyes.state).toBe('open');
    key('keydown', 'KeyZ');
    run(600);
    expect(cam.signals.eyes.state).toBe('closed');
    expect(events).toContain('eyesClosed');
    key('keyup', 'KeyZ');
    run(200);
    expect(events).toContain('eyesOpened');
  });

  it('look away, face toggle, grimace cycle and dev health keys', async () => {
    const { cam, run, key, events } = makeMock();
    await cam.start();
    run(600);
    key('keydown', 'KeyX');
    run(1200);
    expect(cam.signals.gaze.onScreen).toBe(false);
    key('keyup', 'KeyX');
    run(1200);
    expect(cam.signals.gaze.onScreen).toBe(true);
    expect(events).toContain('lookAway');
    expect(events).toContain('lookBack');

    key('keydown', 'KeyT'); // wink -> kiss
    key('keyup', 'KeyT');
    key('keydown', 'KeyN');
    run(1300);
    expect(cam.signals.expression.grimace).toBe('kiss');
    expect(events).toContain('grimace');
    key('keyup', 'KeyN');

    key('keydown', 'Digit2', true); // Alt+2 = covered
    run(600);
    expect(cam.signals.health).toBe('covered');
    key('keydown', 'Digit1', true);
    run(600);
    expect(cam.signals.health).toBe('ok');

    key('keydown', 'KeyC');
    run(900);
    expect(cam.signals.face.present).toBe(false);
    expect(events).toContain('faceLost');
  });

  it('dev keys are off unless enabled', async () => {
    const { cam, run, key } = makeMock({ devKeys: false });
    await cam.start();
    run(300);
    key('keydown', 'Digit2', true);
    run(600);
    expect(cam.signals.health).toBe('ok');
  });

  it('scripted control: extra face, flinch, motion, light', async () => {
    const { cam, run, events } = makeMock();
    await cam.start();
    run(4000);
    cam.set({ extraFace: true });
    run(600);
    cam.flinch();
    cam.motionSpike();
    run(100);
    cam.set({ brightness: 0.13 });
    run(1200);
    expect(events).toEqual(expect.arrayContaining(['extraFace', 'flinch', 'motionSpike', 'lightChange']));
  });

  it('frozen camera and lost track', async () => {
    const { cam, run } = makeMock();
    await cam.start();
    run(500);
    cam.set({ health: 'frozen' });
    run(2500);
    expect(cam.signals.health).toBe('frozen');
    cam.set({ health: 'lost' });
    run(100);
    expect(cam.signals.health).toBe('lost');
  });
});

describe('calibration', () => {
  it('measures neutral pose, closed eyes and smile', async () => {
    const { cam, run } = makeMock({ calibration: { ...DEFAULT_CALIBRATION } });
    await cam.start();
    run(300);
    const session = cam.calibrate(['neutral', 'eyesClosed', 'smile']);
    const seen: (string | null)[] = [];
    session.onProgress((s) => seen.push(s ? `${s.id}:${s.problem ?? 'ok'}` : null));
    run(2300);
    expect(session.current?.id).toBe('eyesClosed');
    run(500); // eyes still open -> problem reported, no progress
    expect(session.current?.problem).toBe('eyes_open');
    cam.set({ eyesClosed: true });
    run(1400);
    cam.set({ eyesClosed: false, smile: true });
    run(1000);
    expect(session.current).toBeNull();
    const p = await session.done;
    expect(p.eyeOpen).toBeCloseTo(DEFAULT_CALIBRATION.eyeOpen, 3);
    expect(p.eyeClosed).toBeGreaterThan(0.6);
    expect(p.smile).toBeGreaterThan(0.7);
    expect(p.roomBrightness).toBeGreaterThan(0.3);
    expect(cam.getCalibration().smile).toBe(p.smile);
    expect(seen).toContain('eyesClosed:eyes_open');
    expect(seen[seen.length - 1]).toBeNull();
  });

  it('reports no_face and can be skipped or cancelled', async () => {
    const { cam, run } = makeMock();
    await cam.start();
    cam.set({ faceVisible: false });
    run(800);
    const s = cam.calibrate(['neutral', 'smile']);
    run(100);
    expect(s.current?.problem).toBe('no_face');
    s.skip();
    expect(s.current?.id).toBe('smile');
    s.cancel();
    await expect(s.done).rejects.toThrow('cancelled');
  });

  it('stores only numbers', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    saveCalibration({ ...DEFAULT_CALIBRATION, eyeClosed: 0.5 }, storage);
    const raw = [...store.values()][0];
    expect(Object.values(JSON.parse(raw)).every((v) => typeof v === 'number')).toBe(true);
    expect(loadCalibration(storage).eyeClosed).toBe(0.5);
    expect(loadCalibration({ getItem: () => '{broken' })).toEqual(DEFAULT_CALIBRATION);
  });
});

describe('core adapter', () => {
  it('maps rich signals onto the flat core CameraState (radians, covered)', async () => {
    const { cam, run } = makeMock();
    await cam.start();
    run(600);
    cam.set({ eyesClosed: true, look: 'right' });
    run(1200);
    const st = toCoreState(cam.signals, defaultCameraState());
    expect(st.status).toBe('live');
    expect(st.faceVisible).toBe(true);
    expect(st.eyesClosed).toBe(true);
    expect(st.eyeOpenness).toBeLessThan(0.2);
    expect(st.head.yaw).toBeGreaterThan(0.6); // 45° ≈ 0.79 rad
    expect(st.covered).toBe(false);
    cam.set({ health: 'frozen' });
    run(2500);
    expect(toCoreState(cam.signals, defaultCameraState()).covered).toBe(true);
  });

  it('difficulty presets only touch known tuning keys', async () => {
    const { cam } = makeMock();
    for (const preset of Object.values(DIFFICULTY_TUNING)) {
      for (const k of Object.keys(preset)) expect(k in cam.tuning).toBe(true);
    }
  });
});

describe('game module (mock mode mirrors the core keyboard stand-in)', () => {
  it('provides the camera service and forwards events to the bus', async () => {
    const { cameraModule } = await import('../src/sensor/camera/module');
    const coreCam = { ...defaultCameraState(), status: 'mock' as const, faceVisible: true, faceCount: 1 };
    const emitted: string[] = [];
    let source: { update(dt: number): void; state: { status: string } } | null = null;
    let service: import('../src/sensor/camera/module').CameraApi | null = null;
    const ctx = {
      save: { data: { modules: {} as Record<string, unknown> }, settings: { debug: false }, write() {} },
      sensors: { mode: 'mock', mock: { camera: coreCam, covered: false }, setCameraSource: (s: typeof source) => (source = s) },
      services: { provide: (_n: string, v: typeof service) => (service = v) },
      bus: { emit: (e: string) => emitted.push(e), on: () => () => {} },
    };
    cameraModule.init(ctx as never);
    expect(source).not.toBeNull();
    expect(service).not.toBeNull();
    expect(source!.state.status).toBe('off'); // webcam not started before opt-in
    const realNow = performance.now;
    let t = 1000;
    performance.now = () => t;
    try {
      const run = (ms: number) => {
        for (let e = t + ms; t < e; ) {
          t += 33;
          source!.update(0.033);
        }
      };
      run(600);
      expect(service!.isLive).toBe(false);
      expect(service!.signals.face.present).toBe(true);
      coreCam.eyesClosed = true;
      run(600);
      expect(service!.signals.eyes.state).toBe('closed');
      coreCam.eyesClosed = false;
      coreCam.blinkCount = 1;
      run(300);
      coreCam.blinkCount = 2;
      run(300);
      coreCam.smiling = true;
      coreCam.grimace = 'puff';
      run(1400);
      expect(service!.signals.expression.smiling).toBe(true);
      expect(service!.signals.expression.grimace).toBe('cheekPuff');
      coreCam.faceCount = 2;
      run(600);
    } finally {
      performance.now = realNow;
    }
    expect(emitted).toEqual(expect.arrayContaining(['camera:eyes-closed', 'camera:eyes-opened', 'camera:blink', 'camera:smile-start', 'camera:grimace', 'camera:extra-face']));
  });
});
