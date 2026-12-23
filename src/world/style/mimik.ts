import { Vector3 } from 'three';
import type { FigurKopf } from './figur';

/**
 * Was die Dateien aus `tools/figur/` nicht mitbringen und ein Gesicht trotzdem braucht, einmal beim Laden aus dem Netz gerechnet:
 * vorgeschobene Lippen, Brauen und die Mitte der Augäpfel. Nur nach Teilen und Lage, nie nach festen Punktnummern, die ändern sich mit jedem Bauen.
 */
export const ZUSATZ = ['rund', 'brauen', 'sorge'] as const;

const glocke = (x: number, s: number): number => Math.exp(-(x * x) / (s * s));
const teil = (k: FigurKopf, name: string): [number, number] => k.parts[name] ?? [0, 0];

/** Mitte des Augapfels: Kugel durch seine Punkte, bestimmt aus der Hülle (vorn und oben liegen sicher auf der Kugel). */
export function augenMitte(k: FigurKopf, pos: Float32Array, links: boolean): Vector3 {
  const [von, n] = teil(k, links ? 'augeL' : 'augeR');
  if (!n) return new Vector3(links ? -0.03 : 0.03, k.eye, k.face[2] - 0.02);
  const min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity), p = new Vector3();
  for (let i = von; i < von + n; i++) { p.fromArray(pos, i * 3); min.min(p); max.max(p); }
  const r = (max.y - min.y + max.x - min.x) / 4;
  return new Vector3((min.x + max.x) / 2, (min.y + max.y) / 2, max.z - r);
}

/** Höhe und Tiefe des Mundspalts: der höchste Punkt vorn in der Mitte, den der aufgerissene Kiefer mitnimmt. */
export function mundspalt(k: FigurKopf, pos: Float32Array, schrei: Float32Array): { y: number; z: number } {
  const [von, n] = teil(k, 'kopf');
  let y = -Infinity, z = 0;
  for (let i = von; i < von + n; i++) {
    if (Math.abs(pos[i * 3]) < 0.006 && schrei[i * 3 + 1] < -0.018 && pos[i * 3 + 1] > y && pos[i * 3 + 2] > k.face[2] - 0.03) { y = pos[i * 3 + 1]; z = pos[i * 3 + 2]; }
  }
  return y > -Infinity ? { y, z } : { y: k.eye - 0.076, z: k.face[2] + 0.006 };
}

/** Die zusätzlichen Gesichtsformen in der Reihenfolge von `ZUSATZ`. */
export function zusatzformen(k: FigurKopf, pos: Float32Array, schrei: Float32Array): Float32Array[] {
  const out = ZUSATZ.map(() => new Float32Array(pos.length)), [rund, brauen, sorge] = out, mund = mundspalt(k, pos, schrei);
  const fest = new Set<number>();
  // Augäpfel, Zähne und Brillen machen keine Miene
  for (const [name, [von, n]] of Object.entries(k.parts)) if (/^(auge|helper|rachen|x_(glas|steg|buegel))/.test(name)) for (let i = von; i < von + n; i++) fest.add(i);
  const stirn = k.eye + 0.021;
  for (let i = 0; i < pos.length / 3; i++) {
    if (fest.has(i)) continue;
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (z < k.face[2] - 0.05 || Math.abs(x) > 0.09) continue;
    const dy = y - mund.y, m = glocke(dy, 0.017) * glocke(x, 0.036) * Math.min(1, Math.max(0, (z - mund.z + 0.03) / 0.02));
    if (m > 0.01) { rund[i * 3] = -x * 0.62 * m; rund[i * 3 + 1] = dy * 0.25 * m; rund[i * 3 + 2] = 0.0075 * m; }
    const vorn = Math.min(1, Math.max(0, (z - k.face[2] + 0.04) / 0.025)), b = glocke(y - stirn, 0.012) * vorn, seite = Math.abs(x);
    if (b > 0.01) {
      brauen[i * 3 + 1] = 0.0062 * b * glocke(seite - 0.03, 0.034);
      const innen = glocke(seite - 0.012, 0.014), aussen = glocke(seite - 0.05, 0.016);
      sorge[i * 3 + 1] = b * (0.006 * innen - 0.0026 * aussen); sorge[i * 3] = -Math.sign(x) * 0.0014 * innen * b;
    }
  }
  return out;
}
