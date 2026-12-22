/**
 * Was die Grafikstufen im Stil bedeuten. Einzige Stelle, an der man eine Stufe abstimmt.
 * Ausgabehöhe und Automatik stehen in src/core/quality.ts.
 */
export type Quality = 'low' | 'medium' | 'high' | 'ultra';

export interface QualitySpec {
  /** So viele Zeilen rechnet die Szene höchstens. */
  lines: number;
  /** Kantenglättung (Proben je Bildpunkt). */
  msaa: number;
  /** Kantenlänge der Schattenbilder, 0 ohne Schatten. */
  shadow: number;
  /** Schatten vom Hauslicht nur in jedem n-ten Bild neu. */
  shadowEvery: number;
  /** Lampen, die gleichzeitig leuchten dürfen. */
  spot: number;
  point: number;
  bloom: boolean;
  /** Proben der Kontaktschatten, 0 aus. */
  ao: number;
  /** Schritte durch den Dunst im Taschenlicht, 0 aus. */
  haze: number;
  /** Schritte für Spiegelungen auf glatten und nassen Böden, 0 aus. */
  reflect: number;
  /** Staubkörner in der Luft. */
  dust: number;
  /** Kantenlänge der gemalten Texturen. */
  texture: number;
  anisotropy: number;
}

export const QUALITY: Record<Quality, QualitySpec> = {
  low: { lines: 420, msaa: 0, shadow: 0, shadowEvery: 4, spot: 5, point: 3, bloom: false, ao: 0, haze: 0, reflect: 0, dust: 0, texture: 256, anisotropy: 2 },
  medium: { lines: 540, msaa: 4, shadow: 1024, shadowEvery: 4, spot: 10, point: 6, bloom: true, ao: 10, haze: 8, reflect: 0, dust: 420, texture: 512, anisotropy: 4 },
  high: { lines: 800, msaa: 4, shadow: 1024, shadowEvery: 3, spot: 10, point: 6, bloom: true, ao: 12, haze: 14, reflect: 18, dust: 700, texture: 1024, anisotropy: 8 },
  ultra: { lines: 1200, msaa: 4, shadow: 2048, shadowEvery: 1, spot: 14, point: 9, bloom: true, ao: 20, haze: 26, reflect: 40, dust: 1200, texture: 1024, anisotropy: 16 },
};
