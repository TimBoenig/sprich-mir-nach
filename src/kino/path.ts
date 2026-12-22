/** Rechnen für Kamerafahrten, ohne Browser testbar: Tempo, Kurven, Handwackeln, wo die Folge gerade steht. */
import * as THREE from 'three';

export type P3 = readonly [number, number, number];
export type Range = number | readonly [number, number];
export type Ease = 'linear' | 'in' | 'out' | 'inOut' | ((u: number) => number);

export const ease = (kind: Ease | undefined, u: number): number => {
  const x = Math.min(1, Math.max(0, u));
  if (typeof kind === 'function') return kind(x);
  switch (kind) {
    case 'linear': return x;
    case 'in': return x * x;
    case 'out': return 1 - (1 - x) * (1 - x);
    default: return x * x * (3 - 2 * x);
  }
};
export const between = (r: Range, k: number): number => (typeof r === 'number' ? r : r[0] + (r[1] - r[0]) * k);

const isPoint = (p: P3 | readonly P3[]): p is P3 => typeof p[0] === 'number';

/** Ein Punkt steht still, zwei geben eine Gerade, mehr eine weiche Kurve mit gleichmäßigem Tempo. */
export function track(p: P3 | readonly P3[]): (k: number, out: THREE.Vector3) => THREE.Vector3 {
  const pts = (isPoint(p) ? [p] : p).map((q) => new THREE.Vector3(...q));
  if (!pts.length) throw new Error('[kino] Fahrt ohne Punkte');
  if (pts.length === 1) return (_, out) => out.copy(pts[0]);
  if (pts.length === 2) return (k, out) => out.lerpVectors(pts[0], pts[1], k);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  // Doppelte Punkte (Blick bleibt stehen) haben keine Länge, dann lieber nach Parameter als nach Strecke.
  const even = curve.getLength() > 1e-4;
  return (k, out) => (even ? curve.getPointAt(Math.min(1, Math.max(0, k)), out) : out.copy(pts[0]));
}

/** Handkamera: Drehung in Radiant. Wenige langsame Schwingungen ohne gemeinsamen Takt. */
export function sway(t: number, amount: number): { yaw: number; pitch: number; roll: number } {
  const a = amount * 0.012;
  return {
    yaw: a * (Math.sin(t * 1.13) + 0.6 * Math.sin(t * 2.71 + 1.3) + 0.25 * Math.sin(t * 6.1 + 0.4)),
    pitch: a * (Math.sin(t * 0.97 + 2.1) + 0.5 * Math.sin(t * 3.19 + 0.7) + 0.25 * Math.sin(t * 5.3)),
    roll: a * 0.6 * Math.sin(t * 0.71 + 0.5),
  };
}

/** Welche Einstellung läuft bei Sekunde t? Nach dem Ende: index = Anzahl. */
export function locate(lengths: readonly number[], t: number): { index: number; at: number } {
  let rest = t;
  for (let i = 0; i < lengths.length; i++) { if (rest < lengths[i]) return { index: i, at: rest }; rest -= lengths[i]; }
  return { index: lengths.length, at: rest };
}
