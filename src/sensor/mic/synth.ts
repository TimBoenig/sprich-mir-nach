import { fromDb } from './dsp';

/** Deterministische Test-/Simulationssignale. Auch für den Tastatur-Ersatz genutzt, damit dieselbe Pipeline läuft. */
export class Synth {
  private s: number; private phase = 0; private bt = 0; private lp = 0; private hp = 0; private tAbs = 0;
  constructor(public sr = 48000, seed = 1) { this.s = seed >>> 0 || 1; }
  rand() { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  private gauss() { return (this.rand() + this.rand() + this.rand() + this.rand() - 2) * 1.7; }
  private scale(x: Float32Array, db: number) { let e = 0; for (const v of x) e += v * v; const r = Math.sqrt(e / x.length) || 1; const g = fromDb(db) / r; for (let i = 0; i < x.length; i++) x[i] *= g; return x; }

  /** Raumrauschen (tiefpassgefiltert, "Lüfter"). */
  room(n: number, db = -60) { const x = new Float32Array(n); for (let i = 0; i < n; i++) { this.lp += 0.15 * (this.gauss() - this.lp); x[i] = this.lp; } this.tAbs += n / this.sr; return this.scale(x, db); }
  /** Stimmhaft (Sprechen/Schreien): Obertonreihe auf f0 mit leichtem Vibrato. */
  voiced(n: number, db = -34, f0 = 140) {
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const f = f0 * (1 + 0.01 * Math.sin(2 * Math.PI * 5 * (this.tAbs + i / this.sr)));
      this.phase += (2 * Math.PI * f) / this.sr;
      let v = 0; for (let h = 1; h <= 12; h++) v += Math.sin(h * this.phase) / h;
      x[i] = v + 0.05 * this.gauss();
    }
    this.tAbs += n / this.sr; return this.scale(x, db);
  }
  /** Summen/Ton halten: wenige Obertöne, kein Vibrato, phasenstetig. */
  hum(n: number, db = -36, f0 = 196) {
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) { this.phase += (2 * Math.PI * f0) / this.sr; x[i] = Math.sin(this.phase) + 0.4 * Math.sin(2 * this.phase) + 0.15 * Math.sin(3 * this.phase); }
    this.tAbs += n / this.sr; return this.scale(x, db);
  }
  /** Flüstern: hochpassgefiltertes Rauschen. */
  whisper(n: number, db = -48) { const x = new Float32Array(n); for (let i = 0; i < n; i++) { const g = this.gauss(); x[i] = g - this.hp; this.hp = g; } this.tAbs += n / this.sr; return this.scale(x, db); }
  /** Atem: tiefpassgefiltertes Rauschen mit sin²-Hüllkurve (Periode s); Spitzenpegel ≈ peakDb (RMS am Maximum). */
  breath(n: number, peakDb = -50, periodS = 4) {
    const x = new Float32Array(n), g = fromDb(peakDb) / 0.41;
    for (let i = 0; i < n; i++) { this.lp += 0.3 * (this.gauss() - this.lp); const e = Math.sin(Math.PI * (((this.bt + i / this.sr) / periodS) % 1)); x[i] = this.lp * e * e * g; }
    this.bt += n / this.sr; return x;
  }
  /** Knall: kurzer Impuls mit Abklingen. */
  click(n: number, db = -30) { const x = new Float32Array(n); for (let i = 0; i < Math.min(n, 400); i++) x[i] = this.gauss() * Math.exp(-i / 70); this.tAbs += n / this.sr; return this.scale(x, db); }
  silence(n: number) { this.tAbs += n / this.sr; return new Float32Array(n); }
}
