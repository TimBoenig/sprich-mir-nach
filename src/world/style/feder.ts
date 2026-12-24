/** Gedämpfte Feder, die ihr Ziel in etwa `T` Sekunden ohne Überschwingen erreicht. */
export class Feder {
  v = 0;
  /** Zweite Feder davor, nur bei `sanft`. */
  private vor: Feder | null = null;
  constructor(public x = 0) {}
  zu(ziel: number, T: number, dt: number): number { this.vor = null; return this.zieh(ziel, T, dt); }
  /**
   * Wie `zu`, aber mit weichem Anfang: Eine einzelne Feder ist im ersten Bild schon am schnellsten beim Beschleunigen, das sieht abgehackt aus.
   * Menschen holen aus und laufen aus. Dauert dafür etwas länger.
   */
  sanft(ziel: number, T: number, dt: number): number {
    if (!this.vor) { this.vor = new Feder(this.x); this.vor.v = this.v; }
    return this.zieh(this.vor.zieh(ziel, T * 0.65, dt), T * 0.65, dt);
  }
  setze(x: number): void { this.x = x; this.v = 0; this.vor = null; }
  /** Der Nullpunkt hat sich bewegt: Stelle verschieben, Schwung behalten. */
  schiebe(d: number): void { this.x += d; if (this.vor) this.vor.x += d; }
  private zieh(ziel: number, T: number, dt: number): number {
    const w = 2 / Math.max(T, 1e-3), k = w * dt, ex = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k), d = this.x - ziel, tmp = (this.v + w * d) * dt;
    this.v = (this.v - w * tmp) * ex;
    return (this.x = ziel + (d + tmp) * ex);
  }
}
