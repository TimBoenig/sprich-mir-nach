/** Gedämpfte Feder, die ihr Ziel in etwa `T` Sekunden ohne Überschwingen erreicht. */
export class Feder {
  v = 0;
  constructor(public x = 0) {}
  zu(ziel: number, T: number, dt: number): number {
    const w = 2 / Math.max(T, 1e-3), k = w * dt, ex = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k), d = this.x - ziel, tmp = (this.v + w * d) * dt;
    this.v = (this.v - w * tmp) * ex;
    return (this.x = ziel + (d + tmp) * ex);
  }
  setze(x: number): void { this.x = x; this.v = 0; }
}
