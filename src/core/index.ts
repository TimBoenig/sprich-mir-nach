/** Public core API. Import from '@core' (or '@core/<file>' for specifics). */
export * from './types';
export * from './events';
export { Director, type PhaseDef } from './director';
export { StateMachine, type StateDef } from './state-machine';
export { Scheduler, type TimerHandle } from './scheduler';
export { SaveManager, Flags, type SaveData } from './save';
export { SensorHub, MockSensors, MOCK_KEYS, defaultCameraState, defaultMicState } from './sensors';
export { Input, type ActionName } from './input';
export { PlayerController } from './player';
export { InteractionSystem, type Interactable } from './interaction';
export { Recorder, type RecorderSample } from './recorder';
export { RenderHost, type RenderPipeline } from './render';
export { FIRST_STORY_PHASE, runOptIn } from './boot';
export type { GameContext, GameTime } from './context';
export { Completeness, COMPLETENESS_THRESHOLDS, DIFFICULTY_FACTOR, type GiveKind, type ProtocolEntry } from './completeness';
