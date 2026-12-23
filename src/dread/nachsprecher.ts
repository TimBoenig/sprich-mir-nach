/**
 * Der Nachsprecher: wiederholt mit der Stimme des Spielers, was dieser gerade gesagt hat, und kommt mit jedem Satz näher.
 * Seit 23.12. ist es die Kopie (`kopie_worte`): Sie hat jetzt auch die Stimme.
 * Reine Logik ohne Browser (tests/dread.besuch.test.ts). Darstellung und Ton: kopie.ts.
 *
 * Regeln, die der Spieler ohne Erklärung herausfinden kann:
 *  - Wer schweigt, wird ihn los. Er fängt einmal von selbst an, um eine Antwort herauszulocken.
 *  - Jeder Satz bringt ihn einen Schritt näher. Ist er da, erschrickt man. Es kostet nichts.
 */
export const NACHSPRECHER = {
  /** So lange sieht er nur zu, dann spricht er zuerst. */
  first: 2.4,
  /** Stille nach einem Satz, bis er ihn wiederholt. */
  answer: 0.45,
  /** So viel Schweigen, nachdem er gesprochen hat, und er geht. */
  silence: 6.5,
  /** Nachhall der eigenen Wiedergabe: Ohne Kopfhörer hört das Mikro ihn sprechen, das darf nicht als Antwort zählen. */
  echo: 0.7,
  step: 1.1,
  reach: 1.6,
};

export type NachsprecherSignal = 'prompt' | 'repeat' | 'reach' | 'gone';

export class Nachsprecher {
  private t = 0;
  private quiet = 0;
  private spoke = 0;
  private deaf = 0;
  private prompted = false;
  done = false;

  /** `distance` ist sein Abstand zum Spieler, `speaking` das Mikro. */
  update(dt: number, v: { speaking: boolean; distance: number }): NachsprecherSignal | null {
    if (this.done) return null;
    this.t += dt;
    if (this.deaf > 0) { this.deaf -= dt; return null; }
    if (v.speaking) { this.spoke += dt; this.quiet = 0; return null; }
    this.quiet += dt;
    if (this.spoke > 0 && this.quiet >= NACHSPRECHER.answer) {
      const heard = this.spoke;
      this.spoke = 0;
      if (heard < 0.2) return null; // ein Husten ist kein Satz
      this.prompted = true;
      if (v.distance - NACHSPRECHER.step <= NACHSPRECHER.reach) { this.done = true; return 'reach'; }
      return 'repeat';
    }
    if (!this.prompted && this.t >= NACHSPRECHER.first) { this.prompted = true; return 'prompt'; }
    if (this.prompted && this.quiet >= NACHSPRECHER.silence) { this.done = true; return 'gone'; }
    return null;
  }

  /** Er spricht jetzt so lange. Solange hört er nicht zu, danach beginnt die Stille neu. */
  talks(seconds: number): void { this.deaf = seconds + NACHSPRECHER.echo; this.quiet = 0; this.spoke = 0; }
  get talking(): boolean { return this.deaf > NACHSPRECHER.echo; }
}

/** Plätze für die Versammlung: ein Bogen vor dem Spieler, `yaw` seine Blickrichtung, abwechselnd von der Mitte nach außen. */
export function bogen(at: { x: number; z: number }, yaw: number, radius: number, count: number, spread = 22): { x: number; z: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const side = i === 0 ? 0 : Math.ceil(i / 2) * (i % 2 ? 1 : -1);
    const a = yaw + (side * spread * Math.PI) / 180, r = radius * (1 + 0.06 * (i % 3));
    return { x: at.x - Math.sin(a) * r, z: at.z - Math.cos(a) * r };
  });
}
