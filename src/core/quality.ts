/**
 * Grafikstufen. `auto` startet auf mittel und geht eine Stufe herunter, wenn das Bild dauerhaft ruckelt.
 * Was eine Stufe bedeutet, steht bei den Abnehmern: Auflösung in render.ts, Schatten/Lampen/Lichthöfe in
 * src/world/style, Bildrate der Gesichtserkennung in src/sensor/camera.
 */
export type QualityLevel = 'low' | 'medium' | 'high';
export type QualitySetting = 'auto' | QualityLevel;

/** Höchste Ausgabehöhe in echten Pixeln. Das Band-Bild hat 480 Zeilen, mehr als das kostet nur Leistung. */
export const MAX_OUTPUT_HEIGHT: Record<QualityLevel, number> = { low: 720, medium: 1080, high: 2160 };

const WINDOW_S = 5;
const SLOW_FPS = 38;
/** So lange zählt nach Start, Raum- oder Stufenwechsel nichts (Shader und Texturen laden). */
const SETTLE_S = 6;
/** Mindestgewinn, damit die niedrige Stufe bleibt. Sonst bremst nicht die Grafikkarte (z. B. 30-Hz-Stromsparmodus). */
const MIN_GAIN = 1.12;

/** Misst die Bildrate und sagt, wann die Stufe wechseln soll. Reine Rechnung, ohne DOM. */
export class AutoQuality {
  private time = 0;
  private frames = 0;
  private slowWindows = 0;
  private settle = SETTLE_S;
  private fpsBefore = 0;
  private judging = false;
  private done = false;

  constructor(public level: 'low' | 'medium' = 'medium') {
    this.done = level === 'low';
  }

  /** Nach einem Wechsel (Abschnitt, Laden) kurz nicht messen. */
  unsettle(): void { this.settle = Math.max(this.settle, SETTLE_S / 2); this.time = 0; this.frames = 0; }

  /** Pro gezeichnetem Bild mit der echten Dauer in Sekunden. Gibt die neue Stufe zurück oder null. */
  frame(rawDt: number): 'low' | 'medium' | null {
    if (this.done || rawDt > 0.5) return null; // Tab war im Hintergrund oder es wurde geladen
    if (this.settle > 0) { this.settle -= rawDt; return null; }
    this.time += rawDt;
    this.frames++;
    if (this.time < WINDOW_S) return null;
    const fps = this.frames / this.time;
    this.time = 0;
    this.frames = 0;
    if (this.judging) {
      this.done = true;
      if (fps >= this.fpsBefore * MIN_GAIN) return null;
      this.level = 'medium';
      return this.level;
    }
    this.slowWindows = fps < SLOW_FPS ? this.slowWindows + 1 : 0;
    if (this.slowWindows < 2) return null;
    this.fpsBefore = fps;
    this.judging = true;
    this.settle = SETTLE_S;
    this.level = 'low';
    return this.level;
  }
}
