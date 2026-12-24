import type { Griff } from './haende';

/**
 * Wie jemand steht, der wartet, und was er dabei tut (docs/figuren.md, Stehen). Nur heile Gäste.
 * Niemand lässt lange beide Arme hängen: Hand in der Hüfte, in der Tasche, Hände im Rücken oder vor dem Bauch. Alle paar Sekunden steht man anders da.
 * Wer etwas in der Hand hat, tut etwas damit: trinkt, liest, blättert um.
 */
type Lage = 'haengen' | 'huefte' | 'tasche' | 'taschen' | 'ruecken' | 'bauch' | 'arm';
const LAGEN: Record<Lage, [Griff | null, Griff | null]> = {
  haengen: [null, null], huefte: [null, 'huefte'], tasche: [null, 'tasche'], taschen: ['tasche', 'tasche'], ruecken: ['ruecken', 'ruecken2'], bauch: ['bauch', 'bauch2'], arm: [null, 'arm'],
};
/** Die Haltungen, die zu dieser Person passen. Die erste nimmt sie am liebsten. */
const ART: Record<string, Lage[]> = {
  opa: ['ruecken', 'haengen', 'bauch'], lehrer: ['ruecken', 'taschen', 'haengen'], herr: ['tasche', 'haengen', 'ruecken'], vertreter: ['tasche', 'huefte', 'haengen'], student: ['taschen', 'tasche', 'haengen'],
  oma: ['bauch', 'arm', 'haengen'], dame: ['arm', 'huefte', 'bauch'], sekretaerin: ['huefte', 'bauch', 'arm'], mutter: ['bauch', 'arm', 'huefte'], maedel: ['arm', 'huefte', 'haengen'],
};
/** Was diese Person mit den Händen im Gesicht zu tun hat, im Stehen wie im Sitzen. */
export const EIGENHEIT: Record<string, Griff[]> = {
  oma: ['brille', 'mund'], opa: ['brille', 'wange'], sekretaerin: ['brille', 'ohr'], lehrer: ['brille', 'mund'], maedel: ['ohr', 'wange'], dame: ['ohr', 'wange'], mutter: ['ohr', 'herz'], vertreter: ['mund', 'auge'], herr: ['mund', 'wange'], student: ['ohr', 'mund'], margit: ['brille', 'falten'],
};
/** Was jemand in der linken Hand hält (mitbringsel.ts). */
export type Mitbringsel = 'becher' | 'heft';

export interface Stand {
  /** Zählt hoch, wenn man sich anders hinstellt. */
  readonly lage: number;
  readonly links: Griff | null;
  readonly rechts: Griff | null;
  readonly traege: number;
  /** Liest gerade: Die Augen gehören ins Heft. */
  readonly liest: boolean;
  /** `ruhig`: Er redet oder jemand führt ihn. `gestoert`: Er sieht gerade den Spieler an. Zurück kommt eine Handlung, die jetzt beginnt. */
  update(dt: number, ruhig: boolean, gestoert: boolean): { griff: Griff; dauer: number; links?: boolean } | { geste: string } | null;
}

export function createStand(wer: string, rnd: () => number, hat?: Mitbringsel): Stand {
  const arten = ART[wer] ?? ['haengen', 'bauch'];
  let art: Lage = rnd() < 0.6 ? arten[0] : arten[Math.floor(rnd() * arten.length)], tauschen = rnd() < 0.5, lage = 0, traege = 0.3;
  let wechselIn = 5 + rnd() * 8, handlungIn = 1.5 + rnd() * 4, sinkt = 0;
  const waehle = <T>(l: readonly T[]): T => l[Math.floor(rnd() * l.length)];
  return {
    get lage() { return lage; },
    get links() { return hat === 'becher' ? 'becher' : hat === 'heft' ? (sinkt > 0 ? 'heftTief' : 'heft') : LAGEN[art][tauschen ? 1 : 0]; },
    get rechts() {
      if (hat === 'heft') return sinkt > 0 ? null : 'heft';
      if (hat === 'becher') return art === 'tasche' || art === 'taschen' ? 'tasche' : art === 'huefte' ? 'huefte' : null;
      return LAGEN[art][tauschen ? 0 : 1];
    },
    get traege() { return traege; },
    get liest() { return hat === 'heft' && sinkt <= 0; },
    update(dt, ruhig, gestoert) {
      // Wer beim Lesen gestört wird, lässt das Heft sinken und nimmt es danach wieder hoch
      sinkt = gestoert ? 1.2 : Math.max(0, sinkt - dt);
      if (ruhig) return null;
      if ((wechselIn -= dt) <= 0) {
        wechselIn = 7 + rnd() * 10; lage++; traege = 0.6 + rnd() * 0.35;
        if (rnd() < 0.6) { art = waehle(arten.filter((a) => a !== art)); tauschen = rnd() < 0.5; }
        handlungIn = Math.max(handlungIn, 1.5);
      }
      if ((handlungIn -= dt) > 0) return null;
      handlungIn = 4 + rnd() * 7;
      const was = rnd();
      if (hat === 'becher' && was < 0.6) return { griff: 'trinken', dauer: 1.6 + rnd() * 1.2, links: true };
      if (hat === 'heft' && sinkt <= 0 && was < 0.5) return { griff: 'blaettern', dauer: 0.5 };
      if (was < 0.78 || hat) return { griff: waehle(EIGENHEIT[wer] ?? ['mund', 'wange']), dauer: 1.2 + rnd() * 1.5, links: false };
      return { geste: waehle(['uhr', 'kragen']) };
    },
  };
}

/** Haltung im Stehen, wenn jemand zu dicht kommt: Man weicht mit dem Oberkörper zurück. `k` 0 bis 1. */
export const ausweichen = (dist: number): number => { const t = Math.min(1, Math.max(0, (1.25 - dist) / 0.5)); return t * t * (3 - 2 * t); };
