/** Gemeinsame Grundlage aller Horror-Mechaniken. */
import type { Director } from '../director';
import type { PlayerProfile } from '../profile';
import type { Rng } from '../rng';
import type { Signals } from '../signals';
import type { HorrorEvent } from '../types';

export type MechanicStatus = 'running' | 'passed' | 'failed';

export interface MechanicContext {
  emit(e: HorrorEvent): void;
  director: Director;
  profile: PlayerProfile;
  rng: Rng;
}

export interface Mechanic {
  readonly id: string;
  /** Wie stark die Mechanik die Spannung hebt (0..0.5). */
  readonly load: number;
  /** Braucht Kamera und/oder Mikro: bestimmt, wann der Sensor-Lockdown greift. */
  /** Die Situation bittet gerade um die Stimme: Laut werden kostet dann nichts. */
  readonly wantsVoice?: boolean;
  readonly needs: { camera: boolean; mic: boolean };
  start(ctx: MechanicContext, t: number): void;
  update(s: Signals, ctx: MechanicContext): MechanicStatus;
  /** Sensor-Lockdown aktiv/inaktiv: Mechanik verschärft sich im Dunkeln. */
  setLockdown?(active: boolean): void;
  stop?(ctx: MechanicContext): void;
  /** Für Debug-Overlay. */
  debug?(): Record<string, unknown>;
}
