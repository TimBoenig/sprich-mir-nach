/**
 * Grafikstufen. `auto` rät die Startstufe aus dem Namen der Grafikkarte und geht herunter, wenn das Bild dauerhaft ruckelt.
 * Ultra wählt nur der Spieler selbst.
 * Was eine Stufe bedeutet, steht bei den Abnehmern: Auflösung in render.ts, Schatten/Lampen/Lichthöfe/Spiegelungen in
 * src/world/style/quality.ts, Bildrate der Gesichtserkennung in src/sensor/camera.
 */
export const QUALITY_LEVELS = ['low', 'medium', 'high', 'ultra'] as const;
export type QualityLevel = (typeof QUALITY_LEVELS)[number];
export type QualitySetting = 'auto' | QualityLevel;
export type AutoLevel = 'low' | 'medium' | 'high';

/** Höchste Ausgabehöhe in echten Pixeln. */
export const MAX_OUTPUT_HEIGHT: Record<QualityLevel, number> = { low: 720, medium: 1080, high: 1440, ultra: 2160 };

const WINDOW_S = 5;
const SLOW_FPS = 38;
/** So lange zählt nach Start, Raum- oder Stufenwechsel nichts (Shader und Texturen laden). */
const SETTLE_S = 6;
/** Mindestgewinn, damit die niedrigere Stufe bleibt. Sonst bremst nicht die Grafikkarte (z. B. 30-Hz-Stromsparmodus). */
const MIN_GAIN = 1.12;

/** Startstufe der Automatik. Im Zweifel mittel: Der Name verrät nicht alles, den Rest misst AutoQuality. */
export function guessLevel(gpu: string): AutoLevel {
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(g)) return 'low';
  if (/\brtx\b|gtx 1[06][678]0|\brx ?(5[67]00|6[6-9]\d0|7[6-9]\d0|9\d{3})|\barc\b.*\b[ab][57]\d0|apple m\d+ (pro|max|ultra)|apple m[3-9]/.test(g)) return 'high';
  return 'medium';
}

/** Misst die Bildrate und sagt, wann die Stufe wechseln soll. Reine Rechnung, ohne DOM. */
export class AutoQuality {
  private time = 0;
  private frames = 0;
  private slowWindows = 0;
  private settle = SETTLE_S;
  private fpsBefore = 0;
  private from: AutoLevel | null = null;
  private done = false;

  constructor(public level: AutoLevel = 'medium') {
    this.done = level === 'low';
  }

  /** Nach einem Wechsel (Abschnitt, Laden) kurz nicht messen. */
  unsettle(): void { this.settle = Math.max(this.settle, SETTLE_S / 2); this.time = 0; this.frames = 0; }

  /** Pro gezeichnetem Bild mit der echten Dauer in Sekunden. Gibt die neue Stufe zurück oder null. */
  frame(rawDt: number): AutoLevel | null {
    if (this.done || rawDt > 0.5) return null; // Tab war im Hintergrund oder es wurde geladen
    if (this.settle > 0) { this.settle -= rawDt; return null; }
    this.time += rawDt;
    this.frames++;
    if (this.time < WINDOW_S) return null;
    const fps = this.frames / this.time;
    this.time = 0;
    this.frames = 0;
    if (this.from) {
      const back = this.from;
      this.from = null;
      if (fps < this.fpsBefore * MIN_GAIN) { this.done = true; return (this.level = back); }
      this.slowWindows = 0;
      this.done = this.level === 'low';
      return null;
    }
    this.slowWindows = fps < SLOW_FPS ? this.slowWindows + 1 : 0;
    if (this.slowWindows < 2) return null;
    this.fpsBefore = fps;
    this.from = this.level;
    this.settle = SETTLE_S;
    this.level = this.level === 'high' ? 'medium' : 'low';
    return this.level;
  }
}
