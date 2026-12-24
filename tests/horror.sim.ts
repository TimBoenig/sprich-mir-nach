/** Test-Helfer für die Horror-Schicht: Sensor-Bilder mit 30 Hz, wie ein Tastatur-Ersatz. */
import { HorrorSystem, type HorrorEvent, type PlayerProfile, type SensorSnapshot } from '../src/horror';

export interface Pose {
  eyesClosed?: number; away?: boolean; face?: boolean; faces?: number; yaw?: number; pitch?: number;
  db?: number; rel?: number; voice?: boolean; whisper?: boolean; shout?: boolean; hum?: boolean; transient?: boolean;
  covered?: boolean; muted?: boolean; smile?: boolean; expr?: string | null; blinks?: number; motion?: number;
  /** Echte Kamera statt Tastatur. */
  live?: boolean;
}

export function snap(t: number, p: Pose = {}): SensorSnapshot {
  return {
    t, simulated: !p.live,
    camera: {
      available: true, covered: !!p.covered, faceVisible: p.face ?? true, faceCount: p.faces ?? 1,
      eyesClosed: p.eyesClosed ?? 0.1, blinkCount: p.blinks ?? 0, lookingAway: !!p.away, headYaw: p.yaw ?? 0, headPitch: p.pitch ?? 0,
      handRaised: false, smiling: !!p.smile, expression: p.expr ?? null, brightness: 0.5, confidence: 0.9, motion: p.motion ?? 0,
    },
    mic: {
      available: true, muted: !!p.muted, levelDb: p.db ?? -58, relDb: p.rel ?? null, voice: !!p.voice || !!p.whisper || !!p.shout,
      whisper: !!p.whisper, shout: !!p.shout, humming: !!p.hum, transient: !!p.transient,
    },
  };
}

export class Sim {
  t = 0;
  events: HorrorEvent[] = [];
  sys: HorrorSystem;
  constructor(seed = 7, profile: Partial<PlayerProfile> = {}) {
    this.sys = new HorrorSystem({ emit: e => this.events.push(e), seed, profile });
  }
  run(seconds: number, pose: Pose | ((t: number) => Pose) = {}, hz = 30) {
    const end = this.t + seconds;
    while (this.t < end - 1e-9) {
      this.t += 1 / hz;
      this.sys.update(snap(this.t, typeof pose === 'function' ? pose(this.t) : pose));
    }
  }
  of<T extends HorrorEvent['type']>(type: T) { return this.events.filter(e => e.type === type) as Extract<HorrorEvent, { type: T }>[]; }
  get pct() { return this.sys.completeness.value; }
  gave(key: string) { return this.sys.completeness.protocol().filter(p => p.kindKey === key).reduce((s, p) => s + p.gave, 0); }
}

/** Natürliches Blinzeln: alle `every` Sekunden ein 150-ms-Lidschlag. */
export const blinking = (every: number, base: Pose = {}) => (t: number): Pose => ({ ...base, eyesClosed: (t % every) < 0.15 ? 0.9 : 0.1 });
