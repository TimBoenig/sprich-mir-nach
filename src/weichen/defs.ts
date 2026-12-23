/** Wo im Spiel eine Entscheidung fällt und woran man sie erkennt. Reine Daten, ohne Browser testbar. */
import { phaseIndex } from '../story/extras/order';
import { WEICHEN_TEXTE, type WeichenId, type ZettelId } from './lines';

export type FlagLesen = (key: string) => unknown;
export interface Weiche {
  id: WeichenId;
  /** Hier fällt sie, und hierhin wird zurückgespult. */
  phase: string;
  /** Welche Möglichkeit es wurde. null: Der Spieler ist gar nicht vor der Wahl gestanden. */
  lies(flag: FlagLesen): string | null;
  /** Die Szene meldet das Ergebnis schon selbst, dann keine zweite Einblendung. */
  gemeldet?: boolean;
}

const wahl = (key: string) => (flag: FlagLesen): string | null => { const v = flag(key); return v === undefined ? null : String(v); };
const janein = (key: string, ja: string, nein: string) => (flag: FlagLesen): string | null => { const v = flag(key); return v === undefined ? null : v ? ja : nein; };
/** Das Haus merkt sich nur das Ja: Ohne Flag war es ein Nein. */
const jaSonst = (key: string, ja: string, nein: string) => (flag: FlagLesen): string => (flag(key) ? ja : nein);

export const WEICHEN: Weiche[] = [
  { id: 'siebter', phase: 'act1.booth', lies: janein('no_seventh', 'geschwiegen', 'gesagt') },
  { id: 'bild', phase: 'act2.darkroom', lies: wahl('fixed') },
  { id: 'telefon', phase: 'act2.phone', lies: jaSonst('phone_answered', 'ab', 'klingeln') },
  { id: 'leitung', phase: 'act3.calls', lies: (f) => (f('helga') ? (f('taxi') ? 'beide' : 'helga') : f('taxi') ? 'taxi' : 'keiner') },
  { id: 'wort', phase: 'act3.cutting', lies: (f) => (f('wort') === undefined ? null : f('wort') === 'said' ? 'gesagt' : 'geschwiegen') },
  { id: 'gruppe', phase: 'act3.light', lies: wahl('gruppenbild') },
  { id: 'plan', phase: 'act3.plan', lies: wahl('juna_glaube'), gemeldet: true },
  { id: 'regler', phase: 'act3.regler', lies: (f) => (typeof f('angst_du') === 'number' ? ((f('angst_du') as number) <= 12 ? 'erkannt' : 'fremd') : null), gemeldet: true },
  { id: 'feuer', phase: 'act3.boiler', lies: wahl('burned') },
  { id: 'bett', phase: 'act3.dorm', lies: wahl('dorm_q5') },
  { id: 'zuhause', phase: 'act3.home', lies: janein('zuhause_gewarnt', 'gewarnt', 'still') },
  { id: 'abschied', phase: 'act4.room', lies: jaSonst('farewell_given', 'gesagt', 'offen') },
  { id: 'hall', phase: 'act4.echo', lies: janein('echo_off', 'aus', 'an') },
  { id: 'brief', phase: 'act4.door', lies: jaSonst('letter_taken', 'genommen', 'liegen'), gemeldet: true },
];

export const MOEGLICH = WEICHEN.reduce((n, w) => n + WEICHEN_TEXTE[w.id].wege.length, 0);

/**
 * Was beim Wechsel von `from` nach `to` entschieden wurde. Nur wer weitergeht, hat entschieden: Scheitern, Zurückspulen
 * und das Hauptmenü zählen nicht, und 100 % mitten in einer Szene (Ende B) auch nicht.
 */
export function entschieden(from: string | null, to: string, flag: FlagLesen): { weiche: Weiche; weg: string }[] {
  if (!from) return [];
  const weiter = phaseIndex(from) >= 0 && phaseIndex(to) > phaseIndex(from);
  const out: { weiche: Weiche; weg: string }[] = [];
  for (const w of WEICHEN) {
    if (w.phase !== from) continue;
    if (w.id === 'brief' ? to !== 'ending.a' : !weiter) continue;
    const weg = w.lies(flag);
    if (weg && WEICHEN_TEXTE[w.id].wege.some((x) => x.id === weg)) out.push({ weiche: w, weg });
  }
  return out;
}

/** Auftritte der ersten Aufnahme: in welchen Abschnitten sie kommen darf und vor welcher Entscheidung sie warnt. */
export interface Auftritt { id: ZettelId; phasen: string[]; vor: WeichenId }
export const AUFTRITTE: Auftritt[] = [
  { id: 'n1', phasen: ['act1.waiting'], vor: 'siebter' },
  { id: 'n2', phasen: ['act2.control', 'act2.kitchen', 'act2.foley'], vor: 'bild' },
  { id: 'n3', phasen: ['act3.tv', 'act3.lures'], vor: 'wort' },
  { id: 'n4', phasen: ['act3.mask', 'act3.fakejuna', 'act3.booth2', 'act3.show', 'act3.blindwalk'], vor: 'gruppe' },
  { id: 'n5', phasen: ['act3.light', 'act3.decoy'], vor: 'plan' },
  { id: 'n6', phasen: ['act3.boiler', 'act3.dorm'], vor: 'zuhause' },
  { id: 'n7', phasen: ['act4.stairs', 'act4.memory', 'act4.archive'], vor: 'abschied' },
  { id: 'n8', phasen: ['act4.place', 'act4.return', 'act4.erase'], vor: 'brief' },
];
/** So viele Zettel muss man gelesen haben, damit sie an der Tür dabei ist. */
export const ZU_ZWEIT = 5;
