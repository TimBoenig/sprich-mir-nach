/**
 * Taktgeber für „Das Haus“: entscheidet, WANN zwischen den Situationen etwas Unheimliches passiert
 * und WELCHE Art. Reine Logik ohne Browser, komplett testbar (tests/dread.test.ts).
 *
 * Drei Stufen:
 *  - small:      Kleinigkeiten, die sich verändern, wenn niemand hinsieht (Stuhl dreht sich, Tür steht einen Spalt offen)
 *  - sign:       Zeichen, dass jemand da ist (Klopfen, Schritte hinter dir, Kratzen in der Wand)
 *  - apparition: Auftritte. Kein Zufall, sondern eine feste Liste (AUFTRITTE): jeder einmal, an seiner Stelle im Spiel.
 *
 * Regeln: Kleinigkeiten und Zeichen kommen nach Uhr, aber nur, wo der Spannungsbogen es zulässt (src/horror/bogen.ts):
 * Zeichen und Auftritte nur im Aufbau, in Ruhe und Spitze gar nichts. Nie während einer Situation, nie in sicheren Kabinen,
 * nie zweimal dasselbe hintereinander, nach jedem Auftritt und jedem Schreck der Story eine Ruhepause.
 * Akt 1 bleibt fröhlich: dort gibt es höchstens zwei Kleinigkeiten und den Gast.
 */
import { stufe, type PhaseId } from '../horror/bogen';
import { PHASE_ORDER } from '../story/extras/order';

export type Tier = 'small' | 'sign' | 'apparition';

export type HauntId =
  | 'turn_to_you' | 'heads_follow' | 'moved_closer' | 'door_ajar' | 'light_flick'
  | 'knock' | 'steps_behind' | 'far_slam' | 'scratch' | 'own_words' | 'breath_sync'
  | 'pale'
  // Figuren mit eigenem Verhalten (wesen.ts)
  | 'follower' | 'peek' | 'corner' | 'skitter' | 'ceiling'
  // Die Kopie des Spielers (kopie.ts)
  | 'kopie_augen' | 'kopie_gang' | 'kopie_worte' | 'kopie_tuer'
  // Besuch, der auf den Spieler antwortet (besuch.ts)
  | 'gast' | 'gast_leer' | 'versammlung' | 'lockvogel';

export interface HauntDef {
  id: HauntId;
  tier: Tier;
  minAct: number;
  maxAct?: number;
  weight: number;
  /** Nur im Dunkeln (Hauslicht aus) bzw. nur bei Licht. */
  dark?: boolean;
  /** Höchstens einmal im ganzen Spiel. */
  once?: boolean;
}

export const HAUNTS: readonly HauntDef[] = [
  { id: 'turn_to_you', tier: 'small', minAct: 1, weight: 3 },
  { id: 'heads_follow', tier: 'small', minAct: 1, maxAct: 1, weight: 2 },
  { id: 'moved_closer', tier: 'small', minAct: 2, weight: 2 },
  { id: 'door_ajar', tier: 'small', minAct: 2, weight: 2 },
  { id: 'light_flick', tier: 'small', minAct: 2, weight: 2, dark: false },
  { id: 'knock', tier: 'sign', minAct: 2, weight: 3 },
  { id: 'steps_behind', tier: 'sign', minAct: 2, weight: 3 },
  { id: 'far_slam', tier: 'sign', minAct: 2, weight: 1 },
  { id: 'scratch', tier: 'sign', minAct: 3, weight: 2 },
  { id: 'own_words', tier: 'sign', minAct: 3, weight: 3, once: true },
  { id: 'breath_sync', tier: 'sign', minAct: 3, weight: 2, once: true },
];

export interface Auftritt {
  /** Merker im Spielstand: `auftritt_<key>`. */
  key: string;
  /** Wer kommt. Mehrere: einer davon, der hier geht und noch nicht da war. So ist nicht jeder Durchgang gleich. */
  ids: readonly HauntId[];
  /** Von welchem bis zu welchem Abschnitt. Kommt es darin zu keiner ruhigen Gelegenheit, entfällt er. */
  von: PhaseId;
  bis: PhaseId;
  /** Nur im Dunkeln. */
  dark?: boolean;
  /** Gehört zum roten Faden (die Kopie): kommt vor allen anderen dran und wartet nach ihnen nur FADEN_GAP ab. */
  faden?: boolean;
}

/**
 * Die Auftritte in ihrer Reihenfolge. Lieber zwölf, an die man sich erinnert, als dreißig nach demselben Muster:
 * Es gibt nur noch einen, bei dem das Licht ausgeht und danach jemand dasteht (Versammlung).
 * Der rote Faden ist die Kopie des Spielers (`kopie_…` und `pale`): Sie sieht, geht, holt sich den Blick, spricht und hält einem am Ende die Tür auf.
 * Jeder Schritt setzt den vorigen voraus, deshalb kommt sie nie zweimal gleich und nie in anderer Reihenfolge.
 * Der Gast ist der zweite, kürzere Faden: winkt in Akt 1, steht in Akt 2 leer da und in Akt 4 direkt vor einem.
 */
export const AUFTRITTE: readonly Auftritt[] = [
  { key: 'gast', ids: ['gast'], von: 'act1.waiting', bis: 'act1.tea' },
  { key: 'kopie_augen', ids: ['kopie_augen'], faden: true, von: 'act2.blanks', bis: 'act2.foley', dark: true },
  { key: 'gast_leer', ids: ['gast_leer'], von: 'act2.control', bis: 'act2.darkroom' },
  { key: 'folger', ids: ['follower'], von: 'act2.foley', bis: 'act2.darkroom' },
  { key: 'rahmen', ids: ['corner', 'peek', 'lockvogel'], von: 'act3.calls', bis: 'act3.lures' },
  { key: 'kopie_gang', ids: ['kopie_gang'], faden: true, von: 'act3.lures', bis: 'act3.fakejuna' },
  // Kostet als einziger etwas. Erst, nachdem Juna in Stimmkabine 2 die Regel erklärt hat (Prüfung in index.ts).
  { key: 'blass', ids: ['pale'], faden: true, von: 'act3.decoy', bis: 'act3.boiler' },
  { key: 'kreis', ids: ['versammlung', 'skitter'], von: 'act3.decoy', bis: 'act3.boiler', dark: true },
  { key: 'decke', ids: ['ceiling', 'skitter'], von: 'act3.boiler', bis: 'act3.dontlook' },
  { key: 'kopie_worte', ids: ['kopie_worte'], faden: true, von: 'act4.memory', bis: 'act4.archive' },
  // Bis hierhin hielt Ansehen ihn an. Einmal nicht mehr (wesen.ts, breaksRule).
  { key: 'folger_rennt', ids: ['follower'], von: 'act4.memory', bis: 'act4.return' },
  // Ihr letzter Auftritt vor dem Lichtstudio: nicht als Jäger, sondern als die, der das Haus jetzt gehört.
  { key: 'kopie_tuer', ids: ['kopie_tuer'], faden: true, von: 'act4.archive', bis: 'act4.return', dark: true },
  { key: 'gast_nah', ids: ['gast_leer'], von: 'act4.archive', bis: 'act4.return' },
];

const REIHE: readonly Auftritt[] = [...AUFTRITTE.filter((a) => a.faden), ...AUFTRITTE.filter((a) => !a.faden)];

type Zeit = [number, number];
interface ActPlan {
  /** Erste Auslösung nach Aktbeginn und Abstand danach, Sekunden [min, max]. Fehlt die Stufe, passiert in dem Akt nichts davon. */
  small?: { first: Zeit; gap: Zeit; max?: number };
  sign?: { first: Zeit; gap: Zeit; max?: number };
}

export const PLAN: Record<number, ActPlan> = {
  1: { small: { first: [180, 260], gap: [140, 200], max: 2 } },
  2: { small: { first: [30, 50], gap: [70, 110] }, sign: { first: [40, 70], gap: [90, 140] } },
  3: { small: { first: [25, 40], gap: [60, 95] }, sign: { first: [35, 60], gap: [80, 125] } },
  4: { small: { first: [20, 35], gap: [50, 85] }, sign: { first: [30, 50], gap: [70, 110] } },
};

/** Ruhe nach einem Auftritt bzw. nach einem Schreck der Story, Sekunden. */
export const QUIET_AFTER_APPARITION = 45;
export const QUIET_AFTER_SHOCK = 40;
/** Mindestabstand zweier Auftritte und wie lange der Spieler in Ruhe umhergehen muss, bevor einer kommt. */
export const AUFTRITT_GAP = 90;
/** Die Kopie muss nicht so lange auf andere warten, sonst verpasst man gerade sie. Die Ruhe nach einem Schreck gilt auch für sie. */
export const FADEN_GAP = 50;
export const AUFTRITT_RUHIG: Zeit = [5, 11];
const RETRY = 4;
/**
 * Der größte Teil des Spiels besteht aus Situationen und Gesprächen. Stünden die Uhren dort ganz, käme fast nie ein Zeichen.
 * Sie laufen dann langsamer weiter, aber nur bis kurz vor die Auslösung: Danach bleiben immer ein paar ruhige Sekunden.
 */
const BUSY_RATE = 0.85;
const BUSY_FLOOR = 5;
type Takt = 'sign' | 'small';
const TAKTE: readonly Takt[] = ['sign', 'small'];
const platz = (p: string): number => (PHASE_ORDER as readonly string[]).indexOf(p);
const tierOf = new Map<HauntId, Tier>(HAUNTS.map((h) => [h.id, h.tier]));

/** Stufe eines Spuks. Was nicht in HAUNTS steht, ist ein Auftritt. */
export const hauntTier = (id: HauntId): Tier => tierOf.get(id) ?? 'apparition';

export interface PlannerView {
  /** 1 bis 4; 0 = Start/Ende, dort passiert nichts. */
  act: number;
  /** Laufender Abschnitt, z. B. `act3.calls`. */
  phase: string;
  /** Situation läuft, Story hält den Spieler fest, Menü offen. */
  busy: boolean;
  /** Sichere Kabine. */
  safe: boolean;
  /** Hauslicht im aktuellen Raum ist aus. */
  dark: boolean;
}

export type Rng = () => number;

/** Merkt sich, welche Auftritte schon waren. Im Spiel der Spielstand, sonst nur der Arbeitsspeicher. */
export interface Gedaechtnis { has(key: string): boolean; add(key: string): void; delete(key: string): unknown }

export class DreadPlanner {
  private act = 0;
  private timers: Record<Takt, number> = { small: Infinity, sign: Infinity };
  private counts: Record<Takt, number> = { small: 0, sign: 0 };
  private last: Partial<Record<Takt, HauntId>> = {};
  private quiet = 0;
  /** Zeit seit dem letzten Auftritt, und wie lange noch ungestört gegangen werden muss. */
  private since = AUFTRITT_GAP;
  private ruhig = 8;
  private letzter: string[] = [];

  /** Faktor auf alle Pausen (Schwierigkeit). Gilt ab der nächsten Pause. */
  pace = 1;

  constructor(private rng: Rng = Math.random, private memory: Gedaechtnis = new Set<string>()) {}

  private between([a, b]: Zeit): number { return (a + (b - a) * this.rng()) * this.pace; }

  /** Akt gewechselt: Uhren neu. */
  setAct(act: number): void {
    if (act === this.act) return;
    this.act = act;
    const plan = PLAN[act];
    for (const t of TAKTE) {
      this.counts[t] = 0;
      this.timers[t] = plan?.[t] ? this.between(plan[t]!.first) : Infinity;
    }
    this.quiet = 0;
  }

  /** Die Story hat gerade erschreckt oder eine Situation ist zu Ende: kurz nichts obendrauf. */
  noteShock(seconds = QUIET_AFTER_SHOCK): void { this.quiet = Math.max(this.quiet, seconds); }

  /** Ein Auftritt kam außer der Reihe (als Reaktion auf die Webcam): Danach ist genauso Ruhe. */
  noteApparition(): void { this.since = 0; this.quiet = Math.max(this.quiet, QUIET_AFTER_APPARITION); }

  /**
   * Die Story bittet um einen Auftritt, an dem sie hängt: Er kommt bei der ersten Gelegenheit in diesem Abschnitt, ohne auf Abstand und
   * Ruhepausen zu warten. Situationen, sichere Kabinen und „nur einmal“ gelten weiter. War er schon da, geschieht nichts.
   */
  wuensche(id: HauntId | null): void { this.wunsch = id; }
  private wunsch: HauntId | null = null;

  /** Darf gerade etwas außer der Reihe auftreten? */
  apparitionAllowed(phase: string): boolean {
    return this.act >= 2 && stufe(phase) === 'aufbau' && this.quiet <= 0 && this.since >= AUFTRITT_GAP;
  }

  get isQuiet(): boolean { return this.quiet > 0; }

  /** Der eben gewählte Auftritt fand doch keinen Platz: Er bleibt offen und kommt bei nächster Gelegenheit. */
  misslungen(): void {
    for (const k of this.letzter) this.memory.delete(k);
    if (this.letzter.length) { this.since = AUFTRITT_GAP * this.pace; this.quiet = 0; this.ruhig = 4; }
    this.letzter = [];
  }

  /** Der erste Auftritt, der hier an der Reihe ist und gerade geht. */
  private auftritt(view: PlannerView, can: (id: HauntId) => boolean): HauntId | null {
    const at = platz(view.phase);
    for (const a of REIHE) {
      if (this.since < (a.faden ? FADEN_GAP : AUFTRITT_GAP) * this.pace) continue;
      if (at < platz(a.von) || at > platz(a.bis) || this.memory.has(a.key) || (a.dark && !view.dark)) continue;
      const pool = a.ids.filter((id) => (a.ids.length === 1 || !this.memory.has('war_' + id)) && can(id));
      if (!pool.length) continue;
      const id = pool[Math.min(pool.length - 1, Math.floor(this.rng() * pool.length))];
      this.letzter = [a.key, 'war_' + id];
      for (const k of this.letzter) this.memory.add(k);
      return id;
    }
    return null;
  }

  /**
   * Einmal pro Bild. `can` sagt, ob ein Spuk hier gerade überhaupt geht (passende Möbel, Tür in der Nähe …).
   * Gibt höchstens einen Spuk zurück; der Aufrufer führt ihn aus.
   */
  update(dt: number, view: PlannerView, can: (id: HauntId) => boolean = () => true): HauntId | null {
    this.setAct(view.act);
    this.letzter = [];
    const plan = PLAN[this.act];
    if (!plan) return null;
    this.quiet = Math.max(0, this.quiet - dt);
    this.since += dt;
    // In Situationen und sicheren Kabinen passiert nichts, die Uhren laufen nur langsamer vor. Die Ruhepause läuft weiter.
    if (view.busy || view.safe) {
      for (const t of TAKTE) if (this.timers[t] > BUSY_FLOOR) this.timers[t] = Math.max(BUSY_FLOOR, this.timers[t] - dt * BUSY_RATE);
      return null;
    }
    const w = this.wunsch, zeile = w ? AUFTRITTE.find((a) => a.ids.includes(w)) : undefined;
    if (w && zeile && this.memory.has(zeile.key)) this.wunsch = null;
    else if (w && zeile && can(w)) {
      this.letzter = [zeile.key, 'war_' + w];
      for (const k of this.letzter) this.memory.add(k);
      this.since = 0; this.quiet = QUIET_AFTER_APPARITION;
      return w;
    }
    const st = stufe(view.phase), heiter = this.act === 1;
    if (!heiter && (st === 'ruhe' || st === 'spitze')) return null; // hier steht die Zeit
    for (const t of TAKTE) this.timers[t] -= dt;
    if (this.quiet > 0) return null;

    if ((st === 'aufbau' || heiter) && this.since >= FADEN_GAP * this.pace && (this.ruhig -= dt) <= 0) {
      const id = this.auftritt(view, can);
      this.ruhig = id ? this.between(AUFTRITT_RUHIG) : 1;
      if (id) { this.since = 0; if (!heiter) this.quiet = QUIET_AFTER_APPARITION; return id; }
    }

    for (const t of TAKTE) {
      const p = plan[t];
      if (!p || this.timers[t] > 0 || (t === 'sign' && st !== 'aufbau')) continue;
      if (p.max !== undefined && this.counts[t] >= p.max) { this.timers[t] = Infinity; continue; }
      const pool = HAUNTS.filter((h) => h.tier === t && h.minAct <= this.act && (h.maxAct ?? 9) >= this.act
        && (h.dark === undefined || h.dark === view.dark) && h.id !== this.last[t] && !(h.once && this.memory.has('war_' + h.id)) && can(h.id));
      // Nichts Passendes (oder nur die Wiederholung): gleich noch einmal versuchen, dann darf auch dasselbe wieder.
      if (!pool.length) { this.timers[t] = RETRY; this.last[t] = undefined; continue; }
      let r = this.rng() * pool.reduce((s, h) => s + h.weight, 0);
      const pick = pool.find((h) => (r -= h.weight) < 0) ?? pool[pool.length - 1];
      if (pick.once) this.memory.add('war_' + pick.id);
      this.last[t] = pick.id;
      this.counts[t]++;
      this.timers[t] = this.between(p.gap);
      // Nach einem Zeichen nicht sofort noch eine Kleinigkeit hinterher: jedes Ding braucht seinen Moment.
      for (const o of TAKTE) if (o !== t) this.timers[o] = Math.max(this.timers[o], 12);
      return pick.id;
    }
    return null;
  }
}
