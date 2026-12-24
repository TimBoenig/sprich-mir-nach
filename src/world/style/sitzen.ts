import type { Griff } from './haende';
import type { GestaltPose } from './gestalten';

/**
 * Wie jemand sitzt und was er dabei tut (docs/figuren.md, Sitzen).
 * Die Hände liegen immer irgendwo auf: im Schoß, auf den Schenkeln, auf den Knien. Alle paar Sekunden setzt man sich anders hin,
 * dazwischen kleine Handlungen: Brille, Haar, Bart, Uhr, Kragen, mit den Fingern tippen, mit dem Fuß wippen, sich die Schenkel reiben.
 * Leere sitzen genauso da, nur schlaffer, und sie rühren sich selten und langsam.
 */
type Auflage = 'schoss' | 'gefaltet' | 'schenkel' | 'knie' | 'gemischt';
const AUFLAGEN: Record<Auflage, [Griff, Griff]> = {
  schoss: ['schoss', 'schoss2'], gefaltet: ['gefaltet', 'gefaltet2'], schenkel: ['schenkel', 'schenkel'], knie: ['knie', 'knie'], gemischt: ['knie', 'schenkel2'],
};
const ROCK = new Set(['oma', 'sekretaerin', 'dame', 'mutter', 'margit']);
/** Was diese Person mit den Händen im Gesicht zu tun hat. */
const EIGENHEIT: Record<string, Griff[]> = {
  oma: ['brille', 'mund'], opa: ['brille', 'wange'], sekretaerin: ['brille', 'ohr'], lehrer: ['brille', 'mund'], maedel: ['ohr', 'wange'], dame: ['ohr', 'wange'], mutter: ['ohr', 'herz'], vertreter: ['mund', 'auge'], herr: ['mund', 'wange'], student: ['ohr', 'mund'], margit: ['brille', 'falten'],
};
/** Handlungen aus `GESTEN` (gestaltMotion.ts), die im Sitzen gehen. */
const GESTEN_IM_SITZEN = ['uhr', 'kragen'];

/** Ein Bein mit dem Fuß am Boden. `vor`: Winkel des Unterschenkels, nach vorn positiv. Je weiter er schräg steht, desto tiefer sinkt das Knie. */
export function sitzbein(vor: number): { huefte: number; knie: number } {
  const sinkt = Math.asin(1 - Math.cos(vor));
  return { huefte: -1.5 + sinkt, knie: 1.5 - sinkt - vor };
}

export interface Sitz {
  readonly pose: GestaltPose;
  readonly links: Griff;
  readonly rechts: Griff;
  /** So träge geht der Körper in die nächste Lage. */
  readonly traege: number;
  /** Fingertippen und Reiben auf dem Schenkel, 0 bis 1, für die Hand `hand`. */
  readonly hand: 'L' | 'R';
  tippen: number;
  reiben: number;
  /** Zugabe zum rechten Oberschenkel, wenn der Fuß wippt. */
  wippen: number;
  /** `ruhig`: Er redet oder jemand führt ihn, dann keine eigenen Einfälle. Zurück kommt eine Handlung, die jetzt beginnt. */
  update(dt: number, leer: boolean, ruhig: boolean): { griff: Griff; dauer: number } | { geste: string } | null;
}

export function createSitz(wer: string, leerAmAnfang: boolean, rnd: () => number): Sitz {
  const rock = ROCK.has(wer), kopie = wer === 'kopie', um = (w: number): number => (rnd() * 2 - 1) * w;
  const waehle = <T>(l: readonly T[], nicht?: T): T => { const w = l.filter((x) => x !== nicht); return (w.length ? w : l)[Math.floor(rnd() * (w.length || l.length))]; };
  let auflage: Auflage = 'schenkel', tauschen = false, pose: GestaltPose = {}, traege = 1;
  let wechselIn = 0, handlungIn = 2 + rnd() * 4, spiel = 0, spielArt = 0, spielT = 0, hand: 'L' | 'R' = 'R';
  const fuss: [number, number] = [0, 0];

  // Im Rock liegen die Hände übereinander: Flach auf den Schenkeln griffen die Finger durch den Stoff oder über den Saum
  /** Neue Lage: meist ändert sich nur etwas, selten alles. */
  const setzen = (leer: boolean, erste: boolean): void => {
    if (kopie) auflage = 'schenkel'; // das Spiegelbild sitzt da wie einer vor dem Bildschirm
    else if (erste || rnd() < 0.7) auflage = waehle<Auflage>(leer ? (rock ? ['schoss', 'gefaltet'] : ['schenkel', 'knie', 'gemischt']) : rock ? ['schoss', 'gefaltet'] : ['schenkel', 'gefaltet', 'knie', 'gemischt'], erste ? undefined : auflage);
    if (erste || rnd() < 0.4) tauschen = rnd() < 0.5 && !kopie;
    for (const i of [0, 1]) if (erste || rnd() < 0.5) fuss[i] = kopie ? 0.06 : -0.08 + rnd() * (rock ? 0.2 : 0.38);
    if (rock && Math.abs(fuss[0] - fuss[1]) > 0.14) fuss[1] = fuss[0] + um(0.1);
    const vor = kopie ? 0.05 : leer ? 0.12 + rnd() * 0.16 : auflage === 'gefaltet' ? 0.1 + rnd() * 0.16 : auflage === 'knie' ? 0.16 + rnd() * 0.1 : -0.03 + rnd() * 0.13;
    const seite = kopie ? 0.02 : um(leer ? 0.09 : 0.06), weit = rock ? -0.055 : kopie ? 0.07 : 0.05 + rnd() * 0.1, dreh = rock ? um(0.12) : 0;
    const [l, r] = [sitzbein(fuss[0]), sitzbein(fuss[1])];
    pose = {
      pelvis: [0, um(0.05), 0], spine: [vor, um(0.09), seite], neck: [leer ? 0.2 : 0.08 - vor * 0.4, 0, -seite * 0.8],
      // Die Arme führen die Hände. Diese Winkel gelten, solange eine Hand unterwegs ist
      shoulderL: [-0.32, 0.25, -0.06], shoulderR: [-0.32, -0.25, 0.06], elbowL: 0.95, elbowR: 0.95,
      hipL: [l.huefte, 0.04 + dreh, -weit], hipR: [r.huefte, -0.04 + dreh, weit], kneeL: l.knie, kneeR: r.knie,
    };
    traege = erste ? 0.3 : leer ? 1.8 : 0.75 + rnd() * 0.4;
    wechselIn = leer ? 11 + rnd() * 16 : 6 + rnd() * 9;
  };
  setzen(leerAmAnfang, true);

  return {
    get pose() { return pose; },
    get links() { const a = AUFLAGEN[auflage]; return tauschen ? a[1] : a[0]; },
    get rechts() { const a = AUFLAGEN[auflage]; return tauschen ? a[0] : a[1]; },
    get traege() { return traege; },
    get hand() { return hand; },
    tippen: 0, reiben: 0, wippen: 0,
    update(dt, leer, ruhig) {
      if (kopie) return null;
      // Fingerspiel und Wippen klingen von selbst aus
      spiel = Math.max(0, spiel - dt); spielT += dt;
      const k = Math.min(1, spiel * 1.5, spielT * 2);
      this.tippen = spielArt === 0 ? k : 0; this.reiben = spielArt === 1 ? k * Math.sin(spielT * (leer ? 1.1 : 3.4)) : 0;
      this.wippen = spielArt === 2 ? k * Math.pow(Math.abs(Math.sin(spielT * 8.2)), 1.5) : 0;
      if (ruhig) return null;
      if ((wechselIn -= dt) <= 0) { setzen(leer, false); handlungIn = Math.max(handlungIn, 1.8); }
      if ((handlungIn -= dt) > 0) return null;
      handlungIn = leer ? 7 + rnd() * 12 : 4 + rnd() * 6;
      const liegt = auflage === 'schenkel' || auflage === 'knie' || auflage === 'gemischt';
      const was = rnd();
      if (leer || was < 0.45) {
        // Wippen nur wer Hosen trägt, Reiben nur mit der Hand auf dem Schenkel
        spielArt = leer ? (liegt && was < 0.4 ? 1 : 0) : !rock && was < 0.17 ? 2 : liegt && was < 0.31 ? 1 : 0;
        spiel = spielArt === 1 ? 1.8 + rnd() : 1.6 + rnd() * 2.4; spielT = 0; hand = waehle(['L', 'R'] as const);
        return null;
      }
      if (was < 0.8) return { griff: waehle(EIGENHEIT[wer] ?? ['mund', 'wange']), dauer: 1.5 + rnd() * 1.6 };
      return { geste: waehle(GESTEN_IM_SITZEN) };
    },
  };
}
