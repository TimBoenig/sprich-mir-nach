import { Color } from 'three';

/**
 * Palette "Band 1979". Jede Farbe hat drei Stützwerte:
 * heil (decay 0), abgenutzt (0.5), tot (1).
 * Flächen werden am Ende nicht dunkel gefärbt: dunkel wird es durch fehlendes Licht.
 * `paper` und `ink` sind für Menüs gedacht und tauschen am Ende die Rollen (heller Text auf Schwarz).
 */
export const PALETTE_KEYS = {
  cream: ['#EAD9B0', '#D5C9A6', '#B9B4A2'],
  orange: ['#C96F2A', '#AF6C38', '#8E6E52'],
  brown: ['#8A4A22', '#7A4C2E', '#6A5244'],
  petrol: ['#2F6F74', '#3A6466', '#4A5C5C'],
  /** Teppich im Empfang: Unter den Lampen wirken Böden viel heller als Wände. Nachts holt er das Petrol zurück. */
  tinte: ['#163F47', '#27525A', '#40565A'],
  mint: ['#8FBF9A', '#8DA892', '#8A968C'],
  /** Rasen und Laub im Freien. Im Haus bleibt `mint` die Tupferfarbe. */
  gras: ['#7C8F45', '#7A7F4E', '#6E6C54'],
  laub: ['#5C7A38', '#666B40', '#5E5A48'],
  /** Wandfarben einzelner Orte: Regie, Foyer, Maske. */
  oliv: ['#83803F', '#777443', '#68654A'],
  samt: ['#85354A', '#783C48', '#684449'],
  altrosa: ['#A85F63', '#946062', '#7E6260'],
  sky: ['#9CC7D8', '#96AEB8', '#8E9A9E'],
  sun: ['#E2B04A', '#C9A656', '#A89A70'],
  coral: ['#E2543A', '#D84A32', '#D03020'],
  lilac: ['#A58FB0', '#978A9C', '#8C8690'],
  wood: ['#7A4A26', '#6E4A30', '#5E4A3C'],
  clay: ['#D9D0C4', '#D2CBC0', '#C8C4BC'],
  cloth: ['#2A2826', '#262524', '#202020'],
  ink: ['#2A1A10', '#1E1612', '#D8D2C2'],
  paper: ['#F3E6C4', '#D9CFB4', '#0C0B0A'],
  fog: ['#000000', '#000000', '#000000'],
  white: ['#EFE9DC', '#E2DDD0', '#CFCCC4'],
  black: ['#1A1614', '#141210', '#0A0A0A'],
} as const;

export type ColorName = keyof typeof PALETTE_KEYS;

export const COLOR_NAMES = Object.keys(PALETTE_KEYS) as ColorName[];

export class Palette {
  private readonly keys = new Map<ColorName, [Color, Color, Color]>();
  private readonly live = new Map<ColorName, Color>();
  private _decay = -1;

  constructor() {
    for (const name of COLOR_NAMES) {
      const [a, b, c] = PALETTE_KEYS[name];
      this.keys.set(name, [new Color(a), new Color(b), new Color(c)]);
      this.live.set(name, new Color(a));
    }
    this.setDecay(0);
  }

  get decay(): number {
    return this._decay;
  }

  /** Rechnet alle Farben für den Verfallswert neu aus. */
  setDecay(decay: number): void {
    const d = Math.min(1, Math.max(0, decay));
    if (d === this._decay) return;
    this._decay = d;
    for (const name of COLOR_NAMES) {
      Palette.sample(this.keys.get(name)!, d, this.live.get(name)!);
    }
  }

  /**
   * Die aktuelle Farbe. Das Objekt bleibt dasselbe und wird bei jedem
   * Verfallswechsel aktualisiert. Nicht verändern, bei Bedarf `.clone()`.
   */
  get(name: ColorName): Color {
    const c = this.live.get(name);
    if (!c) throw new Error(`Unbekannte Palettenfarbe: ${String(name)}`);
    return c;
  }

  /** Farbe bei einem beliebigen Verfallswert, ohne den Zustand zu ändern. */
  at(name: ColorName, decay: number, target = new Color()): Color {
    return Palette.sample(this.keys.get(name)!, Math.min(1, Math.max(0, decay)), target);
  }

  /** Aktuelle Farbe als CSS-Hex, zum Beispiel für Menüs. */
  css(name: ColorName): string {
    return `#${this.get(name).getHexString()}`;
  }

  /** Farbe im heilen Zustand als CSS-Hex. Damit werden die Texturen gemalt. */
  cssAt0(name: ColorName): string {
    return PALETTE_KEYS[name][0];
  }

  private static sample(keys: [Color, Color, Color], d: number, target: Color): Color {
    if (d <= 0.5) return target.copy(keys[0]).lerp(keys[1], d * 2);
    return target.copy(keys[1]).lerp(keys[2], (d - 0.5) * 2);
  }
}
