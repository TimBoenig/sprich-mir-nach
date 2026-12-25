/** Public core API. Import from '@core' (or '@core/<file>' for specifics). */
export * from './types';
export * from './events';
export { Director, type PhaseDef } from './director';
export { StateMachine, type StateDef } from './state-machine';
export { Scheduler, type TimerHandle } from './scheduler';
export { SaveManager, Flags, type SaveData, type SlotInfo } from './save';
export { SensorHub, MockSensors, MOCK_KEYS, CAMERA_KEYS, defaultCameraState, defaultMicState } from './sensors';
export { Input, codeLabel, rebind, buildBindings, REBINDABLE, PAD_REBINDABLE, type ActionName } from './input';
export { GamepadDriver } from './gamepad';
export { PlayerController } from './player';
export { InteractionSystem, type Interactable, type Near } from './interaction';
export { copyText } from './report';
export { Recorder, type RecorderSample } from './recorder';
export { RenderHost, type RenderPipeline } from './render';
export { FIRST_STORY_PHASE, runOptIn } from './boot';
export type { GameContext, GameTime } from './context';
export { Completeness, COMPLETENESS_THRESHOLDS, type GiveKind, type ProtocolEntry } from './completeness';
export { DIFFICULTIES, DIFFICULTY, RECOMMENDED, isDifficulty, rulesFor, type Difficulty, type DifficultyRules } from './difficulty';
