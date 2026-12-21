// Einstieg des Audio-Bereichs. Default-Export = GameModule (wird von src/modules.ts gefunden).
import audioModule from './module';
export default audioModule;
export { audioService } from './module';
export { AudioService } from './service';
export { AudioEngine, Emitter } from './engine';
export type { BusName, RoomPreset } from './engine';
export type { SfxName, SfxOpts, Surface } from './sfx';
export type { Scene } from './ambience';
export type { ShockKind, ShockOpts } from './shocks';
export type { VoiceMode, VoicePlayOpts } from './voice';
export type { StalkerOpts } from './stalker';
export type { Vec3 } from './synth';
