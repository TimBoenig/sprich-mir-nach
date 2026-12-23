/**
 * Die Verfall-Kurve. Ein einziger Wert `decay` (0 heil, 1 verstörend) wird
 * hier in alle Stellgrößen des Looks übersetzt. Wer den Look abstimmen will,
 * ändert nur diese Tabelle.
 *
 * Bild dahinter: Bei 0 läuft ein gut erhaltener Schulungsfilm von 1979.
 * Bei 1 ist das Haus dunkel, und dieselbe Kamera filmt verrauscht im Restlicht.
 *
 * Stützstellen: 0 Heil, 0.25 Schief, 0.5 Kränklich, 0.75 Verfall, 1 Verstörend.
 */

type Keys = readonly [number, number, number, number, number];

const CURVES = {
  // Band und Kamera
  /** Verstärkung der Kamera. Im Dunkeln dreht sie auf, das Bild wird heller und rauscht. */
  gain: [1.0, 1.0, 1.05, 1.25, 1.5],
  /** Farbsättigung des Bandes. */
  saturation: [1.2, 1.16, 1.04, 0.92, 0.8],
  /** Filmkurve: tiefere Schatten, weichere Lichter. */
  contrast: [0.5, 0.52, 0.47, 0.36, 0.3],
  /** Schatten kippen ins Blaugrüne, Lichter ins Warme. */
  split: [0.55, 0.6, 0.7, 0.55, 0.4],
  /** Wie stark Aufnahme-Rot von der Entsättigung ausgenommen wird. */
  redKeep: [0.0, 0.2, 0.7, 1.0, 1.0],
  /** Warmes, vergilbtes Band. */
  warm: [0.5, 0.45, 0.25, 0.08, 0.0],
  /** Grünstich wie bei Restlicht-Aufnahmen. */
  night: [0.0, 0.0, 0.18, 0.42, 0.55],
  /** Bildrauschen. */
  noise: [0.035, 0.045, 0.07, 0.1, 0.135],
  /** Farbe verschmiert nach rechts (in Bildpunkten des Bandes). */
  bleed: [1.4, 1.6, 1.9, 2.2, 2.6],
  /** Überschwinger an harten Kanten. */
  ringing: [0.7, 0.8, 0.9, 1.0, 1.1],
  /** Zeilen zittern waagerecht. */
  lineJitter: [0.001, 0.0012, 0.0016, 0.0022, 0.0028],
  /** Laufstreifen und Kopfumschalt-Störung am unteren Rand. */
  tape: [0.1, 0.16, 0.36, 0.7, 1.0],
  /** Zufällige Bandrisse ohne Auslöser. */
  tears: [0.0, 0.0, 0.05, 0.25, 0.6],
  vignette: [0.3, 0.34, 0.5, 0.7, 0.82],
  /** Lichthöfe um helle Stellen. */
  bloom: [0.22, 0.24, 0.3, 0.4, 0.5],
  /** Roter Saum um helle Stellen, wie Licht, das im Filmmaterial streut. */
  halation: [0.22, 0.25, 0.35, 0.45, 0.55],
  /** Sekunden, die helle Stellen auf der Kameraröhre nachziehen. */
  lag: [0.05, 0.06, 0.12, 0.2, 0.28],
  /** Bild atmet, ohne dass jemand `setBreath` ruft. */
  breath: [0.0, 0.0, 0.05, 0.16, 0.3],
  /** Dunkelheit kriecht unregelmäßig vom Rand ins Bild. */
  creep: [0.0, 0.0, 0.15, 0.55, 1.0],

  // Flächen
  /** Wasserflecken, Schimmel, Dreck. */
  grime: [0.0, 0.04, 0.3, 0.6, 0.9],
  /** Muster (Tapete, Fliesen) verziehen sich leicht. */
  patternWarp: [0.0, 0.03, 0.07, 0.12, 0.18],
  /** Rußschatten in Menschenform an den Wänden. */
  ghosts: [0.0, 0.0, 0.0, 0.55, 1.0],
  /** Flächen vergrauen. */
  fade: [0.0, 0.05, 0.22, 0.34, 0.42],

  // Licht
  sun: [2.2, 2.0, 0.9, 0.1, 0.0],
  hemi: [0.92, 0.82, 0.38, 0.13, 0.035],
  /** Hauslicht stirbt. Lampen mit `immune` und das Taschenlicht bleiben. */
  lamp: [0.72, 0.76, 0.7, 0.3, 0.0],
  lampFlicker: [0.0, 0.02, 0.25, 0.7, 1.0],
  /** Dunst in der Luft: Lichtkegel und Schein um Lampen. */
  haze: [0.3, 0.35, 0.6, 0.85, 1.0],
  fogDensity: [0.0, 0.0, 0.005, 0.012, 0.018],

  // Kamera und Oberfläche
  fovScale: [1.0, 1.0, 0.985, 0.96, 0.93],
  uiRadius: [10, 9, 6, 2, 0],
} satisfies Record<string, Keys>;

export type DecayParams = { [K in keyof typeof CURVES]: number };

export const DECAY_STAGES = [
  { at: 0.0, id: 'heil', label: 'Heil' },
  { at: 0.25, id: 'schief', label: 'Schief' },
  { at: 0.5, id: 'kraenklich', label: 'Kränklich' },
  { at: 0.75, id: 'verfall', label: 'Verfall' },
  { at: 1.0, id: 'verstoerend', label: 'Verstörend' },
] as const;

export type DecayStageId = (typeof DECAY_STAGES)[number]['id'];

function sampleKeys(keys: Keys, d: number): number {
  const x = Math.min(1, Math.max(0, d)) * 4;
  const i = Math.min(3, Math.floor(x));
  const t = x - i;
  // weiche Übergänge zwischen den Stützstellen
  const s = t * t * (3 - 2 * t);
  return keys[i] + (keys[i + 1] - keys[i]) * s;
}

/** Übersetzt einen Verfallswert in alle Stellgrößen. */
export function decayParams(decay: number, target?: DecayParams): DecayParams {
  const out = (target ?? {}) as DecayParams;
  for (const k of Object.keys(CURVES) as (keyof typeof CURVES)[]) {
    out[k] = sampleKeys(CURVES[k], decay);
  }
  return out;
}

/** Die nächstliegende benannte Stufe, zum Beispiel für Tests und Debug-Anzeigen. */
export function decayStage(decay: number): (typeof DECAY_STAGES)[number] {
  let best: (typeof DECAY_STAGES)[number] = DECAY_STAGES[0];
  for (const s of DECAY_STAGES) {
    if (Math.abs(s.at - decay) < Math.abs(best.at - decay)) best = s;
  }
  return best;
}
