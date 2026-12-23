/**
 * Die erste Aufnahme: Das Spiel schreibt mit, wo der Spieler geht (nur Zahlen, nur auf dem Gerät), und lässt im nächsten
 * Durchgang jemanden denselben Weg gehen. Reine Logik, ohne Browser testbar.
 */
/** Je Abschnitt eine flache Liste: Zehntelsekunden, x in cm, z in cm, dann der nächste Punkt. */
export type Spur = Record<string, number[]>;
export interface P { x: number; z: number }

const SCHRITT = 0.35, RUHE = 2, HOECHSTENS = 240;

export class Schreiber {
  spur: Spur = {};
  private phase: string | null = null;
  private t = 0;
  private last: (P & { t: number }) | null = null;

  beginne(phase: string | null): void { this.phase = phase; this.t = 0; this.last = null; if (phase) this.spur[phase] = []; }
  schreib(dt: number, x: number, z: number): void {
    if (!this.phase) return;
    this.t += dt;
    const a = this.spur[this.phase], weg = this.last ? Math.hypot(x - this.last.x, z - this.last.z) : Infinity;
    if (a.length >= HOECHSTENS * 3 || (weg < SCHRITT && (weg < 0.05 || this.t - this.last!.t < RUHE))) return;
    a.push(Math.round(this.t * 10), Math.round(x * 100), Math.round(z * 100));
    this.last = { x, z, t: this.t };
  }
}

export function gueltigeSpur(r: unknown): Spur {
  const out: Spur = {};
  if (r && typeof r === 'object') for (const [k, v] of Object.entries(r)) if (Array.isArray(v) && v.length % 3 === 0 && v.every((n) => Number.isFinite(n))) out[k] = v as number[];
  return out;
}

export interface Lage {
  /** Darf dort jemand stehen? Schließt den Raum mit ein. */
  frei(x: number, z: number): boolean;
  /** Sieht der Spieler den Punkt (Bild und Sichtlinie)? */
  sichtbar(x: number, z: number): boolean;
  /** Nah genug an der Bildmitte, um dort stehen zu bleiben. */
  vorn(x: number, z: number): boolean;
  spieler: P;
}
export const laenge = (w: readonly P[]): number => w.reduce((s, p, i) => (i ? s + Math.hypot(p.x - w[i - 1].x, p.z - w[i - 1].z) : 0), 0);

const MIN = 1.4, MAX = 6, NAH = 1.5;
/** Kein Punkt des Wegs steht in einem Möbel oder zu nah am Spieler. */
const begehbar = (a: P, b: P, l: Lage): boolean => {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / 0.25));
  for (let i = 0; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n; if (!l.frei(x, z) || Math.hypot(x - l.spieler.x, z - l.spieler.z) < NAH) return false; }
  return true;
};
/** Was man sehen muss: den Anfang nicht unbedingt, das Ende schon, dort bleibt sie stehen. */
const gesehen = (w: readonly P[], l: Lage): number => (l.vorn(w[w.length - 1].x, w[w.length - 1].z) && l.sichtbar(w[w.length - 1].x, w[w.length - 1].z) ? w.filter((p) => l.sichtbar(p.x, p.z)).length / w.length : 0);

/** Das beste Stück des alten Wegs in diesem Raum, oder null. */
export function altesStueck(spur: readonly number[] | undefined, l: Lage): P[] | null {
  if (!spur) return null;
  let best: P[] | null = null, punkte = 0;
  for (let i = 0; i + 2 < spur.length; i += 3) {
    const w: P[] = [{ x: spur[i + 1] / 100, z: spur[i + 2] / 100 }];
    if (!begehbar(w[0], w[0], l)) continue;
    for (let k = i + 3; k + 2 < spur.length && laenge(w) < MAX; k += 3) {
      const p = { x: spur[k + 1] / 100, z: spur[k + 2] / 100 }, q = w[w.length - 1], d = Math.hypot(p.x - q.x, p.z - q.z);
      if (d < 0.05) continue;
      if (d > 1.5 || !begehbar(q, p, l)) break; // versetzt worden oder ein Möbel steht anders als damals
      w.push(p);
    }
    const len = laenge(w), s = len >= MIN ? gesehen(w, l) * Math.min(len, 4) : 0;
    if (s > punkte) { punkte = s; best = w; }
  }
  return best;
}

/** Ohne passende Aufzeichnung: ein gerader, freier Weg quer durchs Bild. */
export function neuesStueck(raum: { x: number; z: number; w: number; d: number }, l: Lage): P[] | null {
  const alle: P[] = [];
  for (let x = raum.x + 0.6; x < raum.x + raum.w - 0.5; x += 0.8) for (let z = raum.z + 0.6; z < raum.z + raum.d - 0.5; z += 0.8) if (l.frei(x, z) && l.sichtbar(x, z)) alle.push({ x, z });
  // Höchstens rund 40 Orte, damit die Suche auch im großen Saal kein Bild kostet
  const jeder = Math.ceil(alle.length / 40), orte = alle.filter((_, i) => i % jeder === 0);
  let best: P[] | null = null, punkte = 0;
  const zu = (p: P): number => Math.hypot(p.x - l.spieler.x, p.z - l.spieler.z);
  for (const a of orte) for (const b of orte) {
    const len = Math.hypot(a.x - b.x, a.z - b.z);
    if (len < MIN || len > 4.5 || !l.vorn(b.x, b.z)) continue;
    const s = len - Math.abs(zu(b) - 3) * 0.6;
    if (s > punkte && begehbar(a, b, l)) { punkte = s; best = [a, b]; }
  }
  return best;
}

/** Punkt nach `s` Metern auf dem Weg, mit Blickrichtung in Grad (0 = +Z). */
export function aufWeg(w: readonly P[], s: number): P & { rot: number; fertig: boolean } {
  let rest = s;
  for (let i = 1; i < w.length; i++) {
    const a = w[i - 1], b = w[i], d = Math.hypot(b.x - a.x, b.z - a.z), rot = (Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI;
    if (rest < d) { const k = rest / d; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, rot, fertig: false }; }
    rest -= d;
    if (i === w.length - 1) return { ...b, rot, fertig: true };
  }
  return { ...w[0], rot: 0, fertig: true };
}
