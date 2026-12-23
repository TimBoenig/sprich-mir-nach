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

/** Schritte, um die die Automatik die Auflösung innerhalb einer Stufe senkt. Das geht ohne neue Shader und fällt im Bandbild kaum auf. */
export const SCALES = [1, 0.85, 0.72] as const;

const WINDOW_S = 5;
/** Darunter wird erst die Auflösung gesenkt, dann die Stufe. */
const SLOW_FPS = 48;
/** Die nächste Stufe kostet Schatten oder Licht: nur, wenn es wirklich stockt. */
const SLOW_LEVEL_FPS = 38;
/** So lange zählt nach Start, Raum- oder Stufenwechsel nichts (Shader und Texturen laden). */
const SETTLE_S = 6;
/** Nach einem Wechsel nur der Auflösung geht es schneller weiter. */
const SETTLE_SCALE_S = 1.5;
/** Mindestgewinn, damit der Schritt bleibt. Sonst bremst nicht die Grafikkarte (z. B. 30-Hz-Stromsparmodus oder der Prozessor). */
const MIN_GAIN = 1.12;
const MIN_GAIN_SCALE = 1.06;

/** Startstufe der Automatik. Im Zweifel mittel: Der Name verrät nicht alles, den Rest misst AutoQuality. */
export function guessLevel(gpu: string): AutoLevel {
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(g)) return 'low';
  // Alte Chip-Grafik ohne eigenen Speicher: Mittel wäre dort eine Diaschau, und der Wechsel mittendrin kostet Zeit
  if (/\b(u?hd) graphics\b|\biris\b(?!.*\bxe\b)|gma |geforce (gt |mx ?)\d|radeon(\(tm\))? (hd|r[2-7]|vega \d\b)|mali-|adreno.*\b[1-6]\d\d\b/.test(g)) return 'low';
  if (/\brtx\b|gtx 1[06][678]0|\brx ?(5[67]00|6[6-9]\d0|7[6-9]\d0|9\d{3})|\barc\b.*\b[ab][57]\d0|apple m\d+ (pro|max|ultra)|apple m[3-9]/.test(g)) return 'high';
  return 'medium';
}

/**
 * Was die Startstufe nach einer kurzen Messung am Titelbild sein soll. `ms`: schnellstes Bild (Prozessor und Grafikkarte zusammen) auf
 * der geratenen Stufe. Volle Räume kosten rund das Doppelte. Namen täuschen: Firefox nennt nur eine ähnliche Karte, Laptops drosseln.
 */
export function measuredLevel(guess: AutoLevel, ms: number): AutoLevel {
  if (!(ms > 0)) return guess;
  if (guess === 'high') return ms > 24 ? 'low' : ms > 12 ? 'medium' : 'high';
  if (guess === 'medium') return ms > 18 ? 'low' : ms < 4 ? 'high' : 'medium';
  return ms < 4 ? 'medium' : 'low';
}

export interface AutoStep { level: AutoLevel; scale: number }

/**
 * Misst die Bildrate und sagt, was sich ändern soll: erst zwei Schritte Auflösung, dann die Stufe. Ein Schritt, der nichts bringt,
 * wird zurückgenommen. Reine Rechnung, ohne DOM.
 */
export class AutoQuality {
  private time = 0;
  private frames = 0;
  private slowWindows = 0;
  private settle = SETTLE_S;
  private fpsBefore = 0;
  private from: AutoStep | null = null;
  /** Auflösung senken hat hier nichts gebracht. */
  private scaleUseless = false;
  private done = false;

  constructor(public level: AutoLevel = 'medium', public scale: number = 1) {
    if (!(SCALES as readonly number[]).includes(scale)) this.scale = 1;
  }

  /** Nach einem Wechsel (Abschnitt, Laden) kurz nicht messen. */
  unsettle(): void { this.settle = Math.max(this.settle, SETTLE_S / 2); this.time = 0; this.frames = 0; }

  private set(level: AutoLevel, scale: number, settle: number): AutoStep {
    this.level = level;
    this.scale = scale;
    this.settle = settle;
    this.slowWindows = 0;
    return { level, scale };
  }

  /** Pro gezeichnetem Bild mit der echten Dauer in Sekunden. Gibt zurück, was ab jetzt gelten soll, oder null. */
  frame(rawDt: number): AutoStep | null {
    if (this.done || rawDt > 0.5) return null; // Tab war im Hintergrund oder es wurde geladen
    if (this.settle > 0) { this.settle -= rawDt; return null; }
    this.time += rawDt;
    this.frames++;
    if (this.time < WINDOW_S) return null;
    const fps = this.frames / this.time;
    this.time = 0;
    this.frames = 0;
    if (this.from) { // Hat der letzte Schritt geholfen?
      const back = this.from, onlyScale = back.level === this.level;
      this.from = null;
      if (fps < this.fpsBefore * (onlyScale ? MIN_GAIN_SCALE : MIN_GAIN)) {
        if (onlyScale) this.scaleUseless = true; else this.done = true;
        return this.set(back.level, back.scale, SETTLE_SCALE_S);
      }
    }
    const step = this.scaleUseless ? -1 : (SCALES as readonly number[]).indexOf(this.scale) + 1;
    const canScale = step > 0 && step < SCALES.length;
    if (!canScale && this.level === 'low') { this.done = true; return null; }
    this.slowWindows = fps < (canScale ? SLOW_FPS : SLOW_LEVEL_FPS) ? this.slowWindows + 1 : 0;
    if (this.slowWindows < 2) return null;
    this.fpsBefore = fps;
    this.from = { level: this.level, scale: this.scale };
    if (canScale) return this.set(this.level, SCALES[step], SETTLE_SCALE_S);
    // Neue Stufe: wieder mit voller Auflösung, die senkt sich bei Bedarf noch einmal
    this.scaleUseless = false;
    return this.set(this.level === 'high' ? 'medium' : 'low', 1, SETTLE_S);
  }
}
