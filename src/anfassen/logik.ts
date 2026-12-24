/** Rechnen ohne Welt und Ton, damit es sich prüfen lässt (tests/anfassen.test.ts). */

const TAU = Math.PI * 2;
/** Kürzester Weg zwischen zwei Winkeln, -PI..PI. */
export const winkel = (von: number, zu: number): number => { const d = (zu - von) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };

/**
 * Drehstuhl: ein Schubs, dann läuft er aus. Mit `ziel` (nachts) bleibt er nicht irgendwo stehen, sondern genau dort.
 * Der Schwung ist größer als jede Lenkung, deshalb merkt man es erst am Schluss.
 */
export class Drehstuhl {
  w = 0;
  constructor(public a: number) {}
  get still(): boolean { return this.w === 0; }
  schubs(v: number): void { this.w = v; }
  step(dt: number, ziel: number | null): void {
    if (this.w === 0) return;
    const langsam = Math.abs(this.w) < 1.6;
    if (ziel !== null && langsam) {
      // Auf den letzten Metern zieht es ihn herum
      const d = winkel(this.a, ziel);
      this.w += (d * 3.2 - this.w * 3.4) * dt;
      if (Math.abs(d) < 0.012 && Math.abs(this.w) < 0.05) { this.a = ziel; this.w = 0; return; }
      if (Math.abs(this.w) < 1e-3) this.w = 1e-3 * (Math.sign(d) || 1);
    } else {
      this.w *= Math.exp(-dt * 0.95);
      if (ziel === null && Math.abs(this.w) < 0.06) this.w = 0;
    }
    this.a += this.w * dt;
  }
}

/** Das Haus spricht nach: merkt sich, wie jemand geklingelt oder geklopft hat, und gibt es im selben Takt zurück. */
export class Echo {
  private takt: number[] = [];
  private zeit = 0;
  private spielt: number[] | null = null;
  private runden = 0;
  /** `pause`: Stille bis zur Antwort. `runden`: wie oft es antwortet. Beim letzten Mal kommt einer zu viel. */
  constructor(private readonly pause: number, private readonly max: number) {}
  schlag(): void {
    if (this.spielt) return; // Es ist gerade dran.
    if (this.takt.length && this.zeit - this.takt[this.takt.length - 1] > this.pause) this.takt = [];
    if (this.takt.length < 9) this.takt.push(this.zeit);
  }
  /** Ruft `los` für jeden Schlag der Antwort. */
  step(dt: number, los: (letzter: boolean) => void): void {
    this.zeit += dt;
    if (this.spielt) {
      while (this.spielt.length && this.spielt[0] <= this.zeit) { this.spielt.shift(); los(this.spielt.length === 0); }
      if (!this.spielt.length) this.spielt = null;
      return;
    }
    if (!this.takt.length || this.zeit - this.takt[this.takt.length - 1] < this.pause) return;
    if (this.runden < this.max) {
      this.runden++;
      const start = this.takt[0], antwort = this.takt.map((t) => this.zeit + t - start);
      if (this.runden === this.max) antwort.push(antwort[antwort.length - 1] + 1.4);
      this.spielt = antwort;
    }
    this.takt = [];
  }
  neu(): void { this.takt = []; this.spielt = null; this.runden = 0; }
}

/** Aufnahmen des Spielers, die ein Gerät von selbst abspielen darf. Den Namen nur, wenn er nicht verborgen ist. */
export function eigeneAufnahme(hat: (name: string) => boolean, n: number, nameErlaubt: boolean): string | null {
  const da = ['S1', 'S4', 'FLUESTERN', 'S2', 'LACHEN', 'S5', 'S3', 'S6', 'S7', ...(nameErlaubt ? ['NAME'] : [])].filter(hat);
  return da.length ? da[n % da.length] : null;
}

/**
 * Licht, das sich der Spieler nachts selbst anmacht, ist nur geliehen: Es brennt eine Weile, dann macht das Haus es wieder aus.
 * Jedes Mal kürzer, beim vierten Mal klickt nur noch der Schalter.
 */
export class Leihlicht {
  private mal = new Map<string, number>();
  private rest = new Map<string, number>();
  /** Brennt laut Geschichte und wurde nur vom Spieler gelöscht: Das darf er auch wieder anmachen. */
  private eigenes = new Set<string>();
  static readonly DAUER = [7, 3, 0.7];
  /** Der Spieler drückt den Schalter. Zurück kommt, ob das Licht angehen darf. `dunkel`: Hier muss es gerade finster bleiben. */
  spieler(raum: string, an: boolean, dunkel: boolean): boolean {
    if (!an) { if (!this.rest.delete(raum)) this.eigenes.add(raum); return true; }
    if (this.eigenes.delete(raum)) return true;
    if (dunkel) return false;
    const n = this.mal.get(raum) ?? 0;
    this.mal.set(raum, n + 1);
    if (n >= Leihlicht.DAUER.length) return false;
    this.rest.set(raum, Leihlicht.DAUER[n]);
    return true;
  }
  /** Die Geschichte schaltet das Licht: Ab hier gilt, was sie will. */
  geschichte(raum: string): void { this.rest.delete(raum); this.eigenes.delete(raum); }
  /** Räume, in denen die Zeit gerade um ist. */
  step(dt: number): string[] {
    const aus: string[] = [];
    for (const [raum, t] of this.rest) { if (t > dt) this.rest.set(raum, t - dt); else { this.rest.delete(raum); aus.push(raum); } }
    return aus;
  }
  /** Neuer Abschnitt: gibt zurück, wo noch geliehenes Licht brennt. */
  abschnitt(): string[] { const an = [...this.rest.keys()]; this.rest.clear(); this.eigenes.clear(); return an; }
  /** Es ist Tag: Die Schalter tun wieder, was sie sollen. */
  neu(): void { this.mal.clear(); this.rest.clear(); this.eigenes.clear(); }
}
