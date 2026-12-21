import type { AudioEngine } from './engine';
import type { Surface } from './sfx';
import { chance, rand } from './synth';

export interface StalkerOpts {
  /** Startabstand hinter dem Spieler (Meter) */
  distance?: number;
  /** Mindestabstand */
  minDistance?: number;
  /** Annäherung in Metern pro Sekunde, solange der Spieler läuft */
  approach?: number;
  surface?: Surface;
  /** Atmen hörbar, wenn näher als dieser Abstand */
  breathBelow?: number;
}

/**
 * Etwas folgt dem Spieler. Die Schritte laufen im Takt des Spielers, versetzt.
 * Bleibt der Spieler stehen, macht es noch ein, zwei Schritte und ist dann still.
 * Das Spiel ruft `setPlayerMoving` und `freeze` auf.
 */
export class Stalker {
  active = false;
  distance = 6;
  private minDistance = 1.2;
  private approach = 0.25;
  private surface: Surface = 'wood';
  private breathBelow = 2.5;
  private moving = false;
  private frozen = false;
  private timer = 0;
  private cadence = 0.52;
  private extra = 0;
  private breathTimer = 4;
  private side = 0.3;
  private onClose?: () => void;
  private closeFired = false;

  constructor(private engine: AudioEngine) {}

  start(o: StalkerOpts = {}, onClose?: () => void): void {
    this.active = true;
    this.distance = o.distance ?? 6;
    this.minDistance = o.minDistance ?? 1.2;
    this.approach = o.approach ?? 0.25;
    this.surface = o.surface ?? 'wood';
    this.breathBelow = o.breathBelow ?? 2.5;
    this.onClose = onClose;
    this.closeFired = false;
    this.timer = this.cadence / 2;
  }

  stop(): void {
    this.active = false;
  }

  setPlayerMoving(moving: boolean): void {
    if (this.moving && !moving) this.extra = chance(0.5) ? 1 : 2;
    this.moving = moving;
  }

  /** Spieler dreht sich um / schaut hin: Schritte brechen sofort ab. */
  freeze(f: boolean): void {
    this.frozen = f;
  }

  setDistance(d: number): void {
    this.distance = Math.max(this.minDistance, d);
  }

  update(dt: number): void {
    if (!this.active || this.frozen) return;
    const walking = this.moving || this.extra > 0;
    if (this.moving) {
      this.distance = Math.max(this.minDistance, this.distance - this.approach * dt);
      if (this.distance <= this.minDistance && !this.closeFired) {
        this.closeFired = true;
        this.onClose?.();
      }
    }
    if (walking) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = this.cadence * rand(0.94, 1.06);
        if (!this.moving) this.extra--;
        this.side += rand(-0.1, 0.1);
        this.side = Math.max(-0.7, Math.min(0.7, this.side));
        const at = this.engine.behind(this.distance, this.side);
        this.engine.sfx.play('footstep', { at, surface: this.surface, gain: 1.2 });
      }
    }
    if (this.distance < this.breathBelow) {
      this.breathTimer -= dt;
      if (this.breathTimer <= 0) {
        this.breathTimer = rand(2.5, 5);
        this.engine.sfx.play('breath', { at: this.engine.behind(this.distance, this.side, 0.3), gain: 0.8 });
      }
    }
  }
}
