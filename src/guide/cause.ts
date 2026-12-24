/**
 * Warum sich die Prozentzahl geändert hat. Der Kern meldet nur Betrag und Art (`completeness:change`); hier wird daraus
 * ein Satz in der Sprache des Spielers. Dieselbe Art heißt je Abschnitt etwas anderes (`give.looked` ist an der Maske eine
 * falsche Wahl, im Gang ein Blick), deshalb gibt es Texte je Abschnitt. Reine Logik, tests/guide.klarheit.test.ts.
 */
import { tr } from '../i18n/lang';

type Texts = Record<string, () => string>;

const ANY: Texts = {
  'give.eyesOpen': () => tr('Deine Augen waren offen'),
  'give.noise': () => tr('Es hat dich gehört'),
  'give.scream': () => tr('Du hast geschrien'),
  'give.blink': () => tr('Du hast geblinzelt'),
  'give.covered': () => tr('Deine Kamera ist verdeckt'),
  'give.muted': () => tr('Dein Mikrofon ist stumm'),
  'give.left': () => tr('Du bist nicht im Bild'),
  'give.smile': () => tr('Dein Lächeln ist abgebrochen'),
  'give.fakeJuna': () => tr('Das war nicht Juna'),
  'give.reached': () => tr('Es hat dich berührt'),
  'give.looked': () => tr('Du hast hingesehen'),
  'give.notes': () => tr('Du hast eine eigene Notiz gestrichen'),
  'give.moved': () => tr('Du hast dich bewegt'),
  'give.copied': () => tr('Das Gesicht kannte es schon'),
  'give.farewell': () => tr('Du hast dich verabschiedet'),
  'give.erased': () => tr('Ein Stück Band ist gelöscht'),
};

const BY_PHASE: Record<string, Texts> = {
  'act2.foley': { 'give.noise': () => tr('Ein Geräusch zu viel'), 'give.erased': () => tr('Es hat dir geglaubt') },
  'act2.darkroom': { 'give.noise': () => tr('Falsche Zahl, und es hat das Schloss gehört'), 'give.erased': () => tr('Dein Bild gehört wieder dir') },
  'act2.phone': { 'give.smile': () => tr('Du hast der Tür dein Lächeln gegeben'), 'give.noise': () => tr('Am Empfang war etwas zu hören') },
  'act3.tv': { 'give.erased': () => tr('Deinen siebten Satz hat es nicht') },
  'act3.calls': { 'give.fakeJuna': () => tr('Das war ein Band'), 'give.noise': () => tr('Es spielt deine Stimme ab, solange du nicht auflegst') },
  'act3.mask': { 'give.looked': () => tr('Falsche Maske'), 'give.smile': () => tr('Du hast gelächelt'), 'give.erased': () => tr('Keine Miene für den Abdruck') },
  'act3.slides': { 'give.erased': () => tr('Keiner ist aus den Bildern entkommen') },
  'act3.show': { 'give.fakeJuna': () => tr('Falsch reagiert'), 'give.noise': () => tr('Du hast ohne Summen gesprochen'), 'give.erased': () => tr('Kein einziger Fehler') },
  'act3.blindwalk': { 'give.reached': () => tr('Bei fünf standest du noch im Gang'), 'give.noise': () => tr('Es hat dich hinter der Tür gehört'), 'give.erased': () => tr('Deine Stimme durfte nicht zählen') },
  'act3.light': { 'give.looked': () => tr('Dein Gesicht ist scharf geworden'), 'give.erased': () => tr('Auf dem Bild bist du nur ein Strich') },
  'act3.decoy': { 'give.reached': () => tr('Der Lauscher hat dich erwischt'), 'give.erased': () => tr('Der Lauscher hat dich nie gefunden') },
  'act3.boiler': { 'give.noise': () => tr('Das Ventil hat in der Stille gequietscht'), 'give.erased': () => tr('Eine deiner Aufnahmen ist verbrannt') },
  'act3.dorm': { 'give.noise': () => tr('Du hast nicht geflüstert'), 'give.looked': () => tr('Du hast geantwortet'), 'give.erased': () => tr('Du hast auf nichts geantwortet') },
  'act3.reverse': { 'give.looked': () => tr('Falsche Bewegung') },
  'act4.memory': { 'give.noise': () => tr('Falsche Antwort'), 'give.erased': () => tr('Du hast alles noch gewusst') },
  'act4.archive': { 'give.reached': () => tr('Die Regale haben dich eingeklemmt') },
  'act4.place': { 'give.looked': () => tr('Du hast dich umgedreht') },
  'act4.echo': { 'give.noise': () => tr('Du warst zu laut'), 'give.reached': () => tr('Du warst zu lange im Dunkeln'), 'give.erased': () => tr('Der Nachhall ist schwächer') },
  'act4.return': { 'give.moved': () => tr('Du bist aus der Reihe gefallen') },
  'act4.erase': { 'give.reached': () => tr('Deine Kopie hat dich berührt') },
  'act4.corridor': { 'give.reached': () => tr('Deine Kopie hat dich eingeholt') },
  'act4.morning': { 'give.looked': () => tr('Falsch entschieden') },
  'act4.margit': { 'give.erased': () => tr('Du hast etwas zurückgegeben') },
};

export function causeText(kind: string | null, phase: string | null | undefined): string | undefined {
  // Ohne Art hebt nur die Untergrenze an (src/story/extras/floor.ts).
  if (kind === null) return tr('Je länger du hier bist, desto mehr weiß es');
  return (BY_PHASE[phase ?? '']?.[kind] ?? ANY[kind])?.();
}

export interface Change { /** Summe seit Beginn dieser Meldung, mit Vorzeichen. 0: nur Text. */ n: number; text: string }

/** So lange bleibt eine Meldung stehen, und so lange zählt derselbe Grund in dieselbe Meldung (s). */
export const SHOW_S = 4.5;
/** Kleineres wird gesammelt, bis es zu sehen ist: Ein Blick kostet je Bild nur Bruchteile eines Punkts. */
const MIN = 0.5;

/** Fasst Änderungen zusammen: gleicher Grund zählt hoch, ein neuer Grund löst die Meldung ab. */
export class ChangeLog {
  private text = '';
  private sum = 0;
  private last = -Infinity;
  private plain = false;

  add(delta: number, text: string | undefined, now: number): void {
    if (!text || !delta) return;
    if (this.plain || text !== this.text || now - this.last > SHOW_S || Math.sign(delta) !== Math.sign(this.sum)) { this.text = text; this.sum = 0; this.plain = false; }
    this.sum += delta;
    this.last = now;
  }
  /** Bilanz ohne Zahl. */
  note(text: string, now: number): void { this.text = text; this.sum = 0; this.plain = true; this.last = now; }
  view(now: number): Change | null {
    if (now - this.last > SHOW_S) return null;
    if (this.plain) return { n: 0, text: this.text };
    if (Math.abs(this.sum) < MIN) return null;
    return { n: Math.sign(this.sum) * Math.max(1, Math.round(Math.abs(this.sum))), text: this.text };
  }
  /** Schreck: Die Meldung ist so lange nicht zu sehen und bleibt dafür danach länger. */
  hold(seconds: number, now: number): void { if (now - this.last <= SHOW_S) this.last += seconds; }
  reset(): void { this.text = ''; this.sum = 0; this.plain = false; this.last = -Infinity; }
}

/** Mechaniken, nach denen eine kurze Bilanz sinnvoll ist. */
export const JUDGED = new Set(['blind_phase', 'blink_room', 'listen', 'voice_lock', 'dont_look', 'smile_lock', 'inventory', 'flucht']);
export const verdict = (gave: number): string => gave < MIN ? tr('Überstanden. Es hat nichts von dir bekommen.') : tr('Überstanden. Es hat {n} % von dir bekommen.', { n: Math.max(1, Math.round(gave)) });
