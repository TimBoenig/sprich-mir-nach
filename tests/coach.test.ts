import { beforeEach, describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { Input } from '../src/core/input';
import { defaultCameraState, SensorHub } from '../src/core/sensors';
import type { CameraSource } from '../src/core/types';
import coach from '../src/sensor/coach';

/** Eine Gesichts-Aufgabe klappt mit dieser Webcam nicht: Nach einer Weile gelten zusätzlich die Tasten. */
describe('Coach: fairer Ausweg bei Kamera-Aufgaben', () => {
  beforeEach(() => { document.body.innerHTML = ''; });
  const start = async () => {
    const bus = new EventBus(), input = new Input(), keys = new EventTarget();
    input.attach(keys);
    const sensors = new SensorHub(bus, input), cam = { ...defaultCameraState(), faceVisible: true };
    sensors.setCameraSource({ kind: 'camera', state: cam, async start() { cam.status = 'live'; return true; }, stop() {}, update() {} } as CameraSource);
    await sensors.startCamera();
    let neutral = 0;
    const time = { realNow: 0 };
    const ctx: any = { bus, input, sensors, time, settings: { streamerMode: false }, director: { current: 'act2.x', act: 'act2' }, services: { tryGet: (id: string) => (id === 'camera' ? { signals: { expression: { smileThreshold: 0.3 } }, getVideo: () => null, learnNeutral: () => neutral++ } : null) } };
    coach.init(ctx);
    const run = (s: number, ok: (t: number) => void = () => {}) => { for (let i = 0; i < s * 20; i++) { time.realNow += 0.05; ok(i / 20); sensors.update(0.05); (coach.lateUpdate as (dt: number) => void)(0.05); } };
    const goal = (id: number, sense: string) => bus.emit('story:goal', { id, kind: 'do', sense, text: 'x' } as never);
    return { bus, sensors, cam, run, goal, neutral: () => neutral, press: (code: string) => keys.dispatchEvent(Object.assign(new Event('keydown'), { code, repeat: false })) };
  };
  it('Augen zu wird nur flackernd erkannt: Die Taste kommt dazu, die Kamera bleibt', async () => {
    const w = await start();
    w.goal(1, 'eyes');
    w.run(10); expect(w.sensors.cameraAssist).toBe(false);
    w.run(12, (t) => { w.cam.eyesClosed = t % 2 < 0.2; });
    expect(w.sensors.cameraAssist).toBe(true);
    expect(document.querySelector('.coach')!.textContent).toContain('gilt auch die Taste');
    w.cam.eyesClosed = false; w.press('KeyC'); w.run(0.1);
    expect(w.sensors.camera.eyesClosed).toBe(true);
    expect(w.sensors.cameraLive).toBe(true);
  });
  it('wer es schafft, bekommt keine Tasten', async () => {
    const w = await start();
    w.goal(1, 'smile');
    w.run(30, (t) => { w.cam.smiling = t % 4 > 1.5; });
    expect(w.sensors.cameraAssist).toBe(false);
  });
  it('„Neutral schauen“ klappt nicht: Das Gesicht jetzt gilt als neutral', async () => {
    const w = await start(); w.cam.smiling = true;
    w.goal(1, 'stopSmile'); w.run(16);
    expect(w.neutral()).toBe(1);
    expect(w.sensors.cameraAssist).toBe(false);
  });
});
