import type { Miene } from './figur';
import type { Griff } from './haende';
import type { GestaltMotion } from './gestaltMotion';

/**
 * Schauspiel zu den Aufnahmen: was Margit und Dr. Morgenroth in jedem Satz tun (docs/figuren.md, Schauspiel).
 * Ein Einsatz hängt am Satz, nicht an einer Sekunde. Wo die Aufnahme gerade ist, sagt der Ton (`voiceLips`), deshalb sitzt das Spiel auf Deutsch und Englisch,
 * und in jeder Pause der Sprecher bleibt die Figur in dem stehen, was sie zuletzt gefühlt hat.
 */
export interface Regung {
  links?: Griff | null;
  rechts?: Griff | null;
  /** `hand`: auf die eigene rechte Hand. Paar: Gier und Nicken in Grad vor dem Körper. `null`: sieht hin, wohin sie will. */
  blick?: 'spieler' | 'hand' | readonly [gier: number, nicken: number] | null;
  /** Zusätzlich zur eigenen Kopfhaltung, Grad: Nicken (nach unten), Gier, Neigen. */
  kopf?: readonly [number, number, number];
  /** Rumpf in Grad: vor, drehen, neigen. */
  rumpf?: readonly [number, number, number];
  /** Schultern hochgezogen, 0 bis 1. */
  schultern?: number;
  /** Gesichtsformen, die jetzt führen. Ersetzt die vorigen. */
  miene?: Partial<Record<Miene, number>>;
  /** Zittern von Händen und Lidern, 0 bis 1. */
  zittern?: number;
  /** So lange braucht es, bis das alles da ist (Sekunden). */
  sek?: number;
}
export interface Einsatz extends Regung {
  /** Der wievielte Satz, ab 0. 1.5 ist die Mitte des zweiten. */
  satz?: number;
  /** Sekunden seit Beginn, für Momente ohne Worte. */
  t?: number;
  traene?: boolean;
  /** Danach wieder sie selbst: Hände sinken, Gesicht frei. */
  los?: boolean;
}
export type Rolle = 'margit' | 'morgenroth';

const FREI: Required<Omit<Regung, 'sek'>> = { links: null, rechts: null, blick: null, kopf: [0, 0, 0], rumpf: [0, 0, 0], schultern: 0, miene: {}, zittern: 0 };

/** Was zu einer Zeile (ID aus docs/story-skript.md) oder einem Moment ohne Worte (Kleinbuchstaben) gespielt wird. Auch wer nur zuhört, spielt. */
export const SPIEL: Record<Rolle, Record<string, readonly Einsatz[]>> = {
  margit: {
    /** Teeküche: Sie sucht mit beiden Händen ihr Gesicht. Danach sucht sie es beim Spieler. */
    tastet: [{ t: 0, links: 'gesicht', rechts: 'gesicht', kopf: [6, 0, 5], sek: 0.05 }],
    sucht: [{ t: 0, links: 'gesicht', rechts: 'halb', kopf: [-4, 0, 12], rumpf: [5, 0, 0], sek: 0.3 }],
    greift: [{ t: 0, links: 'halb', rechts: 'spieler', kopf: [-6, 0, 16], rumpf: [10, 0, 0], sek: 0.3 }],
    /** Es ist ihr entkommen. Sie steht in der Tür, die Hand sinkt, und sie sucht wieder bei sich. */
    bleibt: [
      { t: 0, links: null, rechts: 'halb', kopf: [-4, 0, 14], rumpf: [6, 0, 0], sek: 0.3 },
      { t: 5, rechts: null, kopf: [10, 0, 6], rumpf: [3, 0, 0], sek: 3 },
      { t: 9, links: 'gesicht', rechts: 'gesicht', kopf: [8, 0, 0], sek: 2.5 },
    ],
    /** Jemand legt ihr ein Gesicht an: Sie hält still und hebt es ihm entgegen. */
    haelt_still: [{ t: 0, kopf: [-7, 0, 0], schultern: 0.5, links: 'falten', rechts: 'falten', sek: 1.2 }],
    /** Der Gips ist gesprungen. Erst die Hände, dann die Augen. */
    erwacht: [
      { t: 0, miene: { zu: 1, sorge: 0.5 }, links: 'wange', rechts: 'wange', kopf: [14, 0, 0], rumpf: [6, 0, 0], schultern: 0.8, zittern: 0.7, sek: 0.7 },
      { t: 1.7, miene: { zu: 0.35, sorge: 0.8 }, zittern: 0.5, sek: 0.5 },
    ],
    A4_MAR_04: [
      { satz: 0, blick: 'hand', links: 'ansehen', rechts: 'ansehen', miene: { sorge: 0.8, brauen: 0.3 }, kopf: [6, 0, 0], zittern: 0.6, sek: 1 },
      { satz: 1, links: 'falten', rechts: 'wange', blick: [16, 14], miene: { sorge: 0.7 }, kopf: [4, 0, 6], zittern: 0.3, sek: 0.9 },
      { satz: 2, blick: 'spieler', miene: { sorge: 0.7, laecheln: 0.25 }, kopf: [0, 0, 4], schultern: 0.2, traene: true, sek: 0.5 },
      { satz: 3, blick: [-20, 20], rechts: 'herz', miene: { sorge: 0.9, zu: 0.3 }, zittern: 0, sek: 0.9 },
      { satz: 4, blick: 'spieler', links: 'herz2', miene: { sorge: 0.4, laecheln: 0.6 }, kopf: [-4, 0, 0], rumpf: [-2, 0, 0], schultern: 0, sek: 0.8 },
    ],
    A4_MAR_F: [
      { satz: 0, blick: 'spieler', rechts: 'herz', links: 'herz2', miene: { sorge: 0.8, laecheln: 0.35 }, kopf: [2, 0, 7], sek: 0.8 },
      { satz: 1, links: 'falten', rechts: 'brille', miene: { laecheln: 0.85, brauen: 0.4 }, kopf: [-3, 0, -3], sek: 0.8 },
    ],
    A4_MAR_05: [
      { satz: 0, blick: 'spieler', links: 'falten', rechts: 'brille', miene: { brauen: 0.6, laecheln: 0.3 }, kopf: [0, 0, 0], rumpf: [2, 0, 0], sek: 0.8 },
      { satz: 1, rechts: 'falten', miene: { laecheln: 0.75 }, sek: 0.7 },
      { satz: 2, blick: [-24, 16], miene: { sorge: 0.85 }, kopf: [4, 0, 0], sek: 0.8 },
      { satz: 2.6, blick: 'spieler', miene: { sorge: 0.7, laecheln: 0.15 }, kopf: [0, 0, 4], sek: 0.6 },
    ],
    // „Dich kenne ich doch.“ Hier kippt es: von der Freude in die Schuld
    A4_MAR_08: [
      { satz: 0, blick: 'spieler', links: 'falten', rechts: 'brille', rumpf: [9, 0, 0], kopf: [-4, 0, 10], miene: { zu: 0.22, brauen: 0.3 }, sek: 0.6 },
      { satz: 1, miene: { brauen: 0.9, laecheln: 0.35 }, kopf: [-3, 0, 6], sek: 0.35 },
      { satz: 2, blick: [30, -7], rechts: 'halb', miene: { laecheln: 0.75, brauen: 0.2 }, rumpf: [2, 6, 0], kopf: [0, 0, 4], sek: 0.8 },
      { satz: 3, blick: 'spieler', rechts: 'mund', rumpf: [0, 0, 0], miene: { sorge: 1, brauen: 0.4 }, kopf: [0, 0, 0], schultern: 0.6, zittern: 0.5, sek: 0.6 },
      { satz: 3.5, blick: [-14, 26], miene: { sorge: 1, zu: 0.3 }, kopf: [6, 0, 0], traene: true, sek: 0.7 },
      { satz: 4, blick: 'spieler', rechts: 'herz', links: 'herz2', miene: { sorge: 1 }, kopf: [9, 0, 5], rumpf: [6, 0, 0], schultern: 0.3, zittern: 0.3, sek: 0.8 },
    ],
    // Sie wischt die Träne weg und ist wieder Lehrerin
    A4_MAR_06: [
      { satz: 0, blick: 'spieler', links: 'falten', rechts: 'auge', kopf: [0, 0, 0], rumpf: [-2, 0, 0], schultern: 0, miene: { sorge: 0.35, laecheln: 0.35 }, sek: 0.7 },
      { satz: 0.55, rechts: 'brille', miene: { laecheln: 0.5 }, rumpf: [-4, 0, 0], sek: 0.5 },
      { satz: 1, links: null, rechts: null, blick: null, miene: { brauen: 0.35, laecheln: 0.2 }, rumpf: [-5, 0, 0], sek: 0.5 },
      { satz: 2, miene: { sorge: -0.5 }, sek: 0.25 },
      { satz: 3, miene: { laecheln: 0.7 }, rumpf: [0, 0, 0], sek: 0.8 },
      // Über die Schulter
      { satz: 4, blick: 'spieler', rumpf: [0, -34, 0], miene: { laecheln: 0.35 }, sek: 0.9 },
      { satz: 5, miene: { brauen: 0.5, sorge: -0.2, laecheln: 0.2 }, kopf: [5, 0, 0], sek: 0.5 },
    ],
    // Juna sagt ihr, was sie getan hat
    A4_MAR_07: [
      { satz: 0, blick: [0, -16], rumpf: [0, 0, 0], miene: { brauen: 0.5, laecheln: 0.3 }, kopf: [-4, 0, 6], sek: 0.9 },
      { satz: 1, rechts: 'herz', miene: { laecheln: 0.6, sorge: 0.4 }, sek: 1 },
    ],
    EA_08: [
      { satz: 0, blick: 'spieler', rechts: 'bitte', miene: { laecheln: 0.75, brauen: 0.4 }, kopf: [3, 0, 4], sek: 0.6 },
      { satz: 1, blick: [38, -10], rechts: 'stirn', links: 'herz', miene: { laecheln: 0.8, sorge: 0.4, zu: 0.4 }, kopf: [-3, 0, 0], traene: true, sek: 0.7 },
    ],
  },
  morgenroth: {
    // Er kennt jeden Satz seiner Tochter auswendig und spricht ihn mit, als wäre er an ihn gerichtet
    A2_BLI_05: [
      { satz: 0, miene: { zu: 1, brauen: 0.6, laecheln: 0.25 }, kopf: [-3, 0, 3], sek: 0.7 },
      { satz: 1, miene: { zu: 1, sorge: 0.7, laecheln: 0.3 }, kopf: [2, 0, -3], sek: 0.9 },
      { satz: 1.95, miene: { zu: 1, sorge: 0.35 }, kopf: [0, 0, 0], sek: 0.8 },
    ],
    A3_BLG_10: [{ satz: 0, miene: { zu: 1, brauen: 0.4, laecheln: 0.3 }, kopf: [-3, 0, 3], sek: 0.6 }],
    // Jemand hat sie um einen anderen Satz gebeten. Er wartet mit, die Antwort hat er nie gehört
    A4_KOP_G1: [
      { satz: 0, miene: { zu: 1, brauen: 1 }, schultern: 0.5, sek: 0.4 },
      { satz: 2, miene: { zu: 1, brauen: 0.6, sorge: 1 }, zittern: 0.5, sek: 0.8 },
    ],
    A4_KOP_02: [
      { satz: 0, miene: { zu: 1, sorge: 0.6 }, kopf: [4, 0, 0], schultern: 0, zittern: 0, sek: 1.2 },
      { satz: 3, miene: { zu: 1, sorge: 0.9 }, schultern: 0.5, sek: 0.8 },
    ],
    A4_KOP_03: [
      { satz: 0, miene: { zu: 1, sorge: 0.8 }, schultern: 0.2, kopf: [0, 6, 4], sek: 1.4 },
      { satz: 2, miene: { zu: 1, sorge: 1 }, kopf: [9, 0, 0], schultern: 0, sek: 1.6 },
    ],
    // Das Summen: Er fasst sich ans Ohr. Da sitzt kein Kopfhörer, und trotzdem hört er sie
    lauscht: [{ t: 0.9, rechts: 'ohr', miene: { zu: 1, brauen: 0.9 }, kopf: [0, 0, -4], zittern: 0.6, sek: 1.5 }, { t: 3.4, miene: { zu: 1, brauen: 0.5, sorge: 0.9, laecheln: 0.3 }, sek: 1.2 }],
    A4_KOP_04: [
      { satz: 0, rechts: 'ohr', miene: { zu: 1, sorge: 0.9, laecheln: 0.35 }, zittern: 0.4, sek: 1 },
      { satz: 1, rechts: 'halb', miene: { zu: 1, sorge: 0.8, laecheln: 0.45 }, kopf: [-4, 0, 0], sek: 1.4 },
      { satz: 2, rechts: 'bittend', miene: { zu: 1, sorge: 1, laecheln: 0.3 }, zittern: 0.6, sek: 1.2 },
    ],
    /** Fast: Die Lider zittern und geben einen Spalt frei. */
    fast: [
      { t: 0, rechts: 'bittend', miene: { zu: 1, sorge: 1, brauen: 0.4 }, zittern: 0.7, schultern: 0.6, sek: 0.8 },
      { t: 1.2, miene: { zu: 0.86, sorge: 1, brauen: 0.6 }, zittern: 1, sek: 0.6 },
      { t: 2.0, miene: { zu: 0.5, sorge: 1, brauen: 0.8 }, blick: 'spieler', kopf: [-5, 0, 0], sek: 0.6 },
    ],
    /** Und wieder zu. Die Hand hat es noch nicht gemerkt, sie bleibt einen Augenblick in der Luft. */
    sinkt: [
      { t: 0, miene: { zu: 1 }, blick: null, kopf: [0, 0, 0], schultern: 0, zittern: 0.3, sek: 0.3 },
      { t: 1.1, rechts: 'halb', sek: 1.6 },
      { t: 2.0, los: true, sek: 1.8 },
    ],
    /** Der Kopfhörer sitzt wieder: Er drückt die Muschel ans Ohr, damit nichts verloren geht. */
    aufgesetzt: [
      { t: 0, rechts: 'ohr', miene: { zu: 1, sorge: 0.5, laecheln: 0.25 }, kopf: [4, 0, -6], zittern: 0, sek: 1.1 },
      { t: 4.2, los: true, sek: 2.2 },
    ],
    /** Der Zettel ist genommen. Die Finger halten ihn noch einen Augenblick. */
    gegeben: [{ t: 0, rechts: 'halb', miene: { zu: 1, sorge: 0.5, laecheln: 0.3 }, sek: 0.4 }, { t: 1.8, los: true, sek: 2 }],
    A4_VAT_01: [{ satz: 0, miene: { zu: 1, laecheln: 0.35, sorge: 0.5 }, sek: 1.2 }],
    // Ende C. Zum ersten Mal sieht er jemanden an
    EC_01: [{ satz: 0, blick: 'spieler', rechts: 'herz', miene: { sorge: 0.7, laecheln: 0.55 }, kopf: [5, 0, 0], sek: 0.7 }],
    EC_02: [
      { satz: 0, blick: [26, -4], miene: { laecheln: 0.6, sorge: 0.4, brauen: 0.3 }, kopf: [0, 0, 6], sek: 0.9 },
      { satz: 0.7, blick: [10, 18], miene: { laecheln: 0.35, sorge: 0.8 }, sek: 0.9 },
      { satz: 1, blick: 'spieler', rechts: 'halb', miene: { sorge: 1, laecheln: 0.2 }, kopf: [0, 0, 0], traene: true, zittern: 0.4, sek: 0.9 },
      { satz: 1.7, rechts: 'herz', miene: { sorge: 0.9, laecheln: 0.55 }, kopf: [6, 0, 0], sek: 0.9 },
    ],
  },
};

/** Wo im Text jeder Satz beginnt, als Anteil der Buchstaben (0 bis 1), dazu das Ende. So zählt auch die Aufnahme (lippen.ts). */
export function satzanfaenge(text: string): number[] {
  const saetze = text.replace(/\[[^\]]*\]/g, ' ').split(/(?<=[.!?…])\s+/).map((s) => (s.match(/\p{L}|\d/gu) ?? []).length).filter((n) => n > 0);
  const summe = saetze.reduce((a, n) => a + n, 0) || 1, out = [0];
  for (const n of saetze) out.push(out[out.length - 1] + n / summe);
  return out;
}

export interface Schauspiel {
  /** Zeile beginnt (Skript-ID und Text) oder ist zu Ende (`null`). Wer die Zeile nicht im Buch hat, bleibt bei sich. */
  zeile(id: string | null, text?: string): void;
  /** Wo die Aufnahme gerade ist, 0 bis 1. */
  stelle(u: number): void;
  /** Moment ohne Worte, `null` lässt alles los. */
  moment(name: string | null): void;
  update(dt: number): void;
}

/** Nach dem letzten Wort bleibt die Regung noch so lange stehen. */
const NACHKLANG = 2.2;

export function createSchauspiel(rolle: Rolle, motion: Pick<GestaltMotion, 'setSpiel'>, weinen: () => void): Schauspiel {
  let liste: readonly Einsatz[] = [], naechster = 0, saetze: number[] = [0, 1], t = 0, u = 0, spricht = false, frei = -1;
  let jetzt: Regung = {};
  const los = (sek: number): void => { jetzt = { ...FREI }; frei = -1; motion.setSpiel(null, sek); };
  const spiele = (e: Einsatz): void => {
    if (e.traene) weinen();
    if (e.los) { los(e.sek ?? 1); return; }
    jetzt = { ...jetzt, ...e };
    motion.setSpiel(jetzt, e.sek ?? 0.8);
  };
  const beginnt = (e: Einsatz): number => { const n = e.satz ?? 0, i = Math.min(saetze.length - 2, Math.floor(n)); return saetze[i] + (saetze[i + 1] - saetze[i]) * (n - Math.floor(n)); };
  const faellig = (e: Einsatz): boolean => (e.t !== undefined ? t >= e.t : u >= beginnt(e) - 0.004);
  const weiter = (): void => { while (naechster < liste.length && faellig(liste[naechster])) spiele(liste[naechster++]); };
  return {
    zeile(id, text = '') {
      if (id === null) {
        if (!spricht) return;
        // Auch wer überspringt, landet in der letzten Regung
        u = 1; weiter(); spricht = false; frei = NACHKLANG;
        return;
      }
      const neu = SPIEL[rolle][id];
      if (!neu) return;
      liste = neu; naechster = 0; saetze = satzanfaenge(text); t = u = 0; spricht = true; frei = -1;
      weiter();
    },
    stelle(x) { if (spricht) { u = Math.max(u, x); weiter(); } },
    moment(name) {
      spricht = false; frei = -1; naechster = 0; t = 0;
      liste = (name && SPIEL[rolle][name]) || [];
      if (!name) los(1); else weiter();
    },
    update(dt) {
      t += dt;
      if (!spricht) weiter();
      if (frei >= 0 && (frei -= dt) < 0) los(1.4);
    },
  };
}
