/**
 * "Andenken 0417: N % vollständig" (story.md, Abschnitt 5 und 12).
 *
 * Die Vollständigkeit selbst gehört dem Kern (`ctx.completeness`, src/core/completeness.ts).
 * Die Horror-Schicht spricht nur über diesen schmalen Port mit ihr. `LocalCompleteness`
 * ist dieselbe Logik ohne Kern, für Tests und das Horror-Labor.
 */
import type { GiveKind } from './types';

export interface CompletenessPort {
  readonly value: number;
  /** Sofort `amount` Punkte (Kern skaliert nach Schwierigkeit). Gibt den angewandten Wert zurück. */
  give(kind: string, amount: number): number;
  /** Andauernd `perSecond` Punkte, jedes Bild mit dt aufrufen. */
  giveRate(kind: string, perSecond: number, dt: number): void;
  /** Band löschen. false, wenn nicht erlaubt (Schwierigkeit "Vollabgleich"). */
  erase(amount: number): boolean;
  protocol(): { tMs: number; kindKey: string; gave: number }[];
}

/** Werte aus story.md, Schwierigkeit "Spende". `once` = sofort, `perS` = je Sekunde, solange es andauert. */
export const GIVE_TABLE: Record<GiveKind, { once?: number; perS?: number }> = {
  eyesOpen: { once: 5, perS: 3 },
  noise: { once: 2, perS: 4 },   // +2 % je halbe Sekunde
  scream: { once: 6 },
  blink: {},                     // Blinzeln selbst kostet nichts, erst das Erreichen
  reached: { once: 12 },
  fakeJuna: { once: 15 },
  smile: { once: 5 },
  looked: { perS: 4 },
  covered: { perS: 1 },          // ab 5 s
  muted: { perS: 1 },            // ab 8 s
  voice: { once: 2 },            // gesprochen, als es lauschte (zählt wie Geräusch)
  copied: { once: 4 },
  left: { perS: 1 },             // kein Gesicht im Bild, ab 5 s ("Wer aufsteht, dessen Platz nimmt es ein")           // Ausgangstür: es hat deine Grimasse nachgemacht
  moved: { once: 3 },            // Inventur: vor der Kamera bewegt
  full: {},
};
export const ERASE_TAPE = 8;
/** Kern-Schlüssel (i18n `give.*`). `voice` läuft unter `give.noise`, damit die UI keinen neuen Schlüssel braucht. */
export const giveKey = (k: GiveKind) => (k === 'voice' ? 'give.noise' : 'give.' + k);

export const DIFFICULTY_SCALE = { visit: 0.5, donation: 1, full: 1.5 } as const;
export type Difficulty = keyof typeof DIFFICULTY_SCALE;

export class LocalCompleteness implements CompletenessPort {
  value = 0;
  private log: { tMs: number; kindKey: string; gave: number }[] = [];
  constructor(public difficulty: Difficulty = 'donation', private clockMs: () => number = () => 0) {}

  give(kind: string, amount: number): number {
    if (amount <= 0) return 0;
    const before = this.value;
    this.value = Math.min(100, this.value + amount * DIFFICULTY_SCALE[this.difficulty]);
    const gave = this.value - before;
    if (gave > 0) this.push(kind, gave);
    return gave;
  }
  giveRate(kind: string, perSecond: number, dt: number) { if (dt > 0) this.give(kind, perSecond * dt); }
  erase(amount: number): boolean {
    if (this.difficulty === 'full') return false;
    const before = this.value;
    this.value = Math.max(0, this.value - amount);
    this.push('give.erased', this.value - before);
    return true;
  }
  protocol() { return this.log.map(e => ({ ...e })); }

  private push(kind: string, gave: number) {
    const t = this.clockMs();
    const last = this.log[this.log.length - 1];
    if (last && last.kindKey === kind && t - last.tMs < 2000) { last.gave += gave; last.tMs = t; }
    else this.log.push({ tMs: t, kindKey: kind, gave });
  }
}
