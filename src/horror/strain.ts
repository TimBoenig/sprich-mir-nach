/**
 * Kaskade für Schocks (nicht für Tod; Tod regeln Vollständigkeit und "erreicht").
 * Jeder Patzer hinterlässt einen Riss. Risse heilen nach sauberer Zeit.
 * 1. Patzer = Quittung (Flackern, "ABGLEICH +n %"), 2. Patzer kurz danach = verdienter Schock.
 * So kommen Schocks nie zufällig, aber auch nie bei jedem kleinen Fehler.
 */
export interface StrainConfig { healAfterS: number; shockAt: number }
export const DEFAULT_STRAIN: StrainConfig = { healAfterS: 20, shockAt: 2 };

export class Strain {
  cracks = 0;
  private sinceLast = 0;
  constructor(public cfg: StrainConfig = DEFAULT_STRAIN) {}

  add(): 'warn' | 'shock' {
    this.cracks++;
    this.sinceLast = 0;
    if (this.cracks >= this.cfg.shockAt) { this.cracks = 0; return 'shock'; }
    return 'warn';
  }

  update(dt: number) {
    if (this.cracks <= 0) return;
    this.sinceLast += dt;
    if (this.sinceLast >= this.cfg.healAfterS) { this.cracks = Math.max(0, this.cracks - 1); this.sinceLast = 0; }
  }

  reset() { this.cracks = 0; this.sinceLast = 0; }
}
