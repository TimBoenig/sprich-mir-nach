import type { Completeness } from './completeness';
import type { Director } from './director';
import type { EventBus } from './events';
import type { GamepadDriver } from './gamepad';
import type { Input } from './input';
import type { InteractionSystem } from './interaction';
import type { PlayerController } from './player';
import type { Recorder } from './recorder';
import type { RenderHost } from './render';
import type { Flags, SaveManager } from './save';
import type { Scheduler } from './scheduler';
import type { SensorHub } from './sensors';
import type { ServiceRegistry } from './services';
import type { Settings } from './types';

export interface GameTime {
  /** Game time in seconds (stops while paused, scaled). */
  now: number;
  /** Last game dt (0 while paused). */
  dt: number;
  /** Real seconds since start. */
  realNow: number;
  realDt: number;
  /** Time scale (slow motion). */
  scale: number;
  paused: boolean;
  frame: number;
}

/** Everything a module gets in init(ctx). */
export interface GameContext {
  bus: EventBus;
  director: Director;
  timers: Scheduler;
  input: Input;
  gamepad: GamepadDriver;
  player: PlayerController;
  sensors: SensorHub;
  interaction: InteractionSystem;
  save: SaveManager;
  flags: Flags;
  /** Vollständigkeit 0..100 (the game's only resource, see completeness.ts). */
  completeness: Completeness;
  readonly settings: Settings;
  services: ServiceRegistry;
  render: RenderHost;
  recorder: Recorder;
  time: GameTime;
  /** Pause/resume game time (menus). Sensors keep running. */
  pause(reason: string): void;
  resume(): void;
  /** Ask for pointer lock (must be inside a user gesture). */
  lockPointer(): void;
  unlockPointer(): void;
  /** Kill the player with a readable reason (fail-replay card shows it). Respawns at checkpoint on continue. */
  killPlayer(cause: string, explanation: string): void;
  /** Respawn at last checkpoint phase. */
  respawn(): void;
  /** Start new game (wipes progress) or continue. */
  startGame(newGame: boolean): void;
  debug: boolean;
}
