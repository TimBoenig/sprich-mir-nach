/**
 * Nicken und Kopfschütteln aus der Kopfhaltung (Bogenmaß). Gezählt werden Ausschläge: eine Bewegung von mindestens `amp`
 * in eine Richtung nach einer in die andere. Nicken = runter und wieder hoch, Schütteln = hin, her, hin.
 */
import type { Script } from '../script';

interface Axis { dir: number; ext: number; swings: number[] }

export class HeadGesture {
  private t = 0;
  private p: Axis | null = null;
  private y: Axis | null = null;
  /** `shakeSwings`: im Trockenlauf reicht hin und zurück (Taste K dreht den Kopf nur zu einer Seite). */
  constructor(private shakeSwings = 3, private nodAmp = 0.1, private shakeAmp = 0.14, private window = 1.6) {}

  private step(a: Axis | null, v: number, amp: number): Axis {
    if (!a) return { dir: 0, ext: v, swings: [] };
    a.swings = a.swings.filter((x) => this.t - x < this.window);
    if (a.dir === 0) {
      // Ruhe: Der Nullpunkt wandert langsam mit, damit eine schiefe Haltung nicht zählt.
      if (Math.abs(v - a.ext) >= amp) { a.dir = Math.sign(v - a.ext); a.ext = v; a.swings.push(this.t); } else a.ext += (v - a.ext) * 0.05;
    } else if ((v - a.ext) * a.dir > 0) a.ext = v;
    else if (Math.abs(v - a.ext) >= amp) { a.dir = -a.dir; a.ext = v; a.swings.push(this.t); }
    if (!a.swings.length && a.dir !== 0) { a.dir = 0; a.ext = v; }
    return a;
  }

  update(yaw: number, pitch: number, dt: number): 'nod' | 'shake' | null {
    this.t += dt;
    this.p = this.step(this.p, pitch, this.nodAmp);
    this.y = this.step(this.y, yaw, this.shakeAmp);
    if (this.y.swings.length >= this.shakeSwings) { this.reset(); return 'shake'; }
    if (this.p.swings.length >= 2 && this.y.swings.length < 2) { this.reset(); return 'nod'; }
    return null;
  }

  reset(): void { this.p = this.y = null; }
}

/** Auf Nicken oder Kopfschütteln warten; null, wenn in `seconds` nichts kam. */
export async function nodOrShake(s: Script, seconds: number): Promise<'nod' | 'shake' | null> {
  const { camera: cam, mode } = s.ctx.sensors;
  const head = new HeadGesture(mode === 'live' ? 3 : 2);
  let got: 'nod' | 'shake' | null = null;
  const stop = s.every((dt) => { if (cam.faceVisible || mode !== 'live') got ??= head.update(cam.head.yaw, cam.head.pitch, dt); });
  try { await s.until(() => got !== null, seconds); return got; } finally { stop(); }
}
