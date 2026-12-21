/**
 * Camera sensor: public entry point. Import only from here.
 *
 * In the game: the default export docks onto the core. Gameplay reads
 *   ctx.sensors.camera.*                 (flat core state), or
 *   ctx.services.get('camera').signals   (all signals, see types.ts), and
 *   ctx.bus.on('camera:blink', ...)      (events, see module.ts).
 *
 * Standalone (demo page, tests):
 *   const cam = await startCamera({ mode: 'auto' });   // webcam, or keyboard fallback
 *   cam.on('eyesClosed', () => ...);
 *   if (cam.signals.eyes.state === 'closed') ...
 *
 * See docs/camera.md for which signals are reliable enough for mechanics.
 */
export * from './types';
export type { FaceDetail, Rect } from './analysis/face';
export { WebcamSensor, type WebcamSensorOptions } from './webcamSensor';
export { MockCameraSensor, DEFAULT_MOCK_KEYS, MOCK_GESTURES, MOCK_GRIMACES, type MockKeys, type MockState, type MockSensorOptions } from './mockSensor';
export { DEFAULT_TUNING, DEFAULT_CALIBRATION, CameraSignalProcessor, type CameraTuning, type FrameObservation } from './processor';
export { DEFAULT_CALIBRATION_STEPS, loadCalibration, saveCalibration } from './calibration';

export { cameraModule, toCoreState, CAMERA_BUS_EVENTS, DIFFICULTY_TUNING, GAME_MOCK_KEYS, type CameraApi, type CameraDifficulty } from './module';
import { cameraModule } from './module';
/** Picked up by src/modules.ts. */
export default cameraModule;

import type { CameraSensor } from './types';
import { WebcamSensor, type WebcamSensorOptions } from './webcamSensor';
import { MockCameraSensor, type MockSensorOptions } from './mockSensor';

export interface StartCameraOptions {
  /**
   * 'webcam': real camera only (status tells you if it failed).
   * 'mock':   keyboard stand-in only.
   * 'auto':   try the webcam; on denial / no camera / init failure, fall back to the keyboard mock.
   * Default 'auto'.
   */
  mode?: 'auto' | 'webcam' | 'mock';
  webcam?: WebcamSensorOptions;
  mock?: MockSensorOptions;
}

/** Creates and starts a camera sensor. Never throws. */
export async function startCamera(opts: StartCameraOptions = {}): Promise<CameraSensor> {
  const mode = opts.mode ?? 'auto';
  if (mode !== 'mock') {
    const cam = new WebcamSensor(opts.webcam);
    const status = await cam.start();
    if (status === 'running' || mode === 'webcam') return cam;
    cam.stop();
  }
  const mock = new MockCameraSensor(opts.mock);
  await mock.start();
  return mock;
}
