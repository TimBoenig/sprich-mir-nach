/**
 * Taktgeber für „Das Haus“: entscheidet, WANN zwischen den Situationen etwas Unheimliches passiert
 * und WELCHE Art. Reine Logik ohne Browser, komplett testbar (tests/dread.test.ts).
 *
 * Drei Stufen:
 *  - small:      Kleinigkeiten, die sich verändern, wenn niemand hinsieht (Stuhl dreht sich, Tür steht einen Spalt offen)
 *  - sign:       Zeichen, dass jemand da ist (Klopfen, Schritte hinter dir, Kratzen in der Wand)
 *  - apparition: Erscheinungen (Gestalt am Ende des Raums, Lampe fällt aus). Selten, mit Budget je Akt.
 *
 * Regeln: nie während einer Situation, nie in sicheren Kabinen, nie zweimal dasselbe hintereinander,
 * nach jeder Erscheinung und nach jedem Schock der Regie eine Ruhepause. Akt 1 bleibt fröhlich:
 * dort gibt es höchstens drei kaum merkliche Kleinigkeiten und sonst nichts.
 */

export type Tier = 'small' | 'sign' | 'apparition';

export type HauntId =
  | 'turn_to_you' | 'heads_follow' | 'moved_closer' | 'door_ajar' | 'light_flick'
  | 'knock' | 'steps_behind' | 'far_slam' | 'scratch' | 'own_words' | 'breath_sync'
  | 'watcher' | 'torch_fail' | 'doorway' | 'circle' | 'pale'
  // Figuren mit eigenem Verhalten (wesen.ts)
  | 'follower' | 'peek' | 'mimic' | 'corner' | 'skitter' | 'ceiling'
  // Besuch, der auf den Spieler antwortet (besuch.ts)
  | 'gast' | 'gast_leer' | 'nachsprecher' | 'versammlung' | 'lockvogel';

export interface HauntDef {
  id: HauntId;
  tier: Tier;
  minAct: number;
  maxAct?: number;
  weight: number;
  /** Nur im Dunkeln (Hauslicht aus) bzw. nur bei Licht. */
  dark?: boolean;
  /** Soll wiederkommen: gilt auch beim zweiten Mal noch als neu. */
  again?: boolean;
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
  { id: 'own_words', tier: 'sign', minAct: 3, weight: 3 },
  { id: 'breath_sync', tier: 'sign', minAct: 3, weight: 2 },
  { id: 'watcher', tier: 'apparition', minAct: 2, weight: 3 },
  { id: 'torch_fail', tier: 'apparition', minAct: 2, weight: 3, dark: true },
  { id: 'doorway', tier: 'apparition', minAct: 2, weight: 3 },
  { id: 'circle', tier: 'apparition', minAct: 3, weight: 3, dark: true },
  // Das blasse Andenken: einzige Erscheinung, die etwas kostet. Erst, nachdem Juna die Regel erklärt hat (Prüfung in index.ts).
  { id: 'pale', tier: 'apparition', minAct: 3, weight: 5 },
  { id: 'follower', tier: 'apparition', minAct: 2, weight: 5 },
  { id: 'peek', tier: 'apparition', minAct: 2, weight: 4 },
  { id: 'corner', tier: 'apparition', minAct: 2, weight: 3 },
  { id: 'mimic', tier: 'apparition', minAct: 3, weight: 3 },
  { id: 'skitter', tier: 'apparition', minAct: 3, weight: 4, dark: true },
  { id: 'ceiling', tier: 'apparition', minAct: 3, weight: 3 },
  // Der Gast winkt in Akt 1 freundlich, damit man ihn später wiedererkennt.
  { id: 'gast', tier: 'small', minAct: 1, maxAct: 1, weight: 40 },
  { id: 'gast_leer', tier: 'apparition', minAct: 2, weight: 5, again: true },
  { id: 'lockvogel', tier: 'apparition', minAct: 2, weight: 4 },
  { id: 'nachsprecher', tier: 'apparition', minAct: 3, weight: 4 },
  { id: 'versammlung', tier: 'apparition', minAct: 3, weight: 5, dark: true },
];

interface ActPlan {
  /** Erste Auslösung nach Aktbeginn [min, max] und Abstand danach [min, max], Sekunden. Fehlt die Stufe, passiert in dem Akt nichts davon. */
  small?: { first: [number, number]; gap: [number, number]; max?: number };
  sign?: { first: [number, number]; gap: [number, number] };
  apparition?: { first: [number, number]; gap: [number, number]; max: number };
}

export const PLAN: Record<number, ActPlan> = {
  1: { small: { first: [180, 260], gap: [100, 160], max: 3 } },
  2: { small: { first: [20, 40], gap: [45, 85] }, sign: { first: [35, 60], gap: [60, 110] }, apparition: { first: [70, 110], gap: [130, 195], max: 8 } },
  3: { small: { first: [15, 30], gap: [35, 65] }, sign: { first: [25, 45], gap: [45, 85] }, apparition: { first: [50, 90], gap: [95, 150], max: 14 } },
  4: { small: { first: [10, 25], gap: [25, 50] }, sign: { first: [20, 35], gap: [35, 65] }, apparition: { first: [40, 70], gap: [75, 125], max: 13 } },
};

/** Ruhe nach einer Erscheinung bzw. nach einem Schock der Regie, Sekunden. */
export const QUIET_AFTER_APPARITION = 30;
export const QUIET_AFTER_SHOCK = 25;
const RETRY = 4;
/**
 * Der größte Teil des Spiels besteht aus Situationen und Gesprächen. Stünden die Uhren dort ganz, käme fast nie eine Erscheinung.
 * Sie laufen dann langsamer weiter, aber nur bis kurz vor die Auslösung: Danach bleiben immer ein paar ruhige Sekunden.
 */
const BUSY_RATE = 0.85;
const BUSY_FLOOR = 5;
const TIERS: readonly Tier[] = ['apparition', 'sign', 'small'];

export interface PlannerView {
  /** 1 bis 4; 0 = Start/Ende, dort passiert nichts. */
  act: number;
  /** Situation läuft, Story hält den Spieler fest, Menü offen. */
  busy: boolean;
  /** Sichere Kabine. */
  safe: boolean;
  /** Hauslicht im aktuellen Raum ist aus. */
  dark: boolean;
}

export type Rng = () => number;

export class DreadPlanner {
  private act = 0;
  private timers: Record<Tier, number> = { small: Infinity, sign: Infinity, apparition: Infinity };
  private counts: Record<Tier, number> = { small: 0, sign: 0, apparition: 0 };
  private last: Partial<Record<Tier, HauntId>> = {};
  private quiet = 0;
  /** Wie oft etwas schon vorkam: Neues wird bevorzugt, damit man im ganzen Spiel möglichst alles einmal trifft. */
  private used: Partial<Record<HauntId, number>> = {};
  private patience = 0;

  /** Faktor auf alle Pausen (Schwierigkeit). Gilt ab der nächsten Pause. */
  pace = 1;

  constructor(private rng: Rng = Math.random) {}

  private between([a, b]: [number, number]): number { return (a + (b - a) * this.rng()) * this.pace; }

  /** Akt gewechselt: Uhren und Budgets neu. */
  setAct(act: number): void {
    if (act === this.act) return;
    this.act = act;
    const plan = PLAN[act];
    for (const t of TIERS) {
      this.counts[t] = 0;
      this.timers[t] = plan?.[t] ? this.between(plan[t]!.first) : Infinity;
    }
    this.quiet = 0;
  }

  /** Die Regie (src/horror) hat gerade einen Schock gesetzt oder eine Situation ist zu Ende: kurz nichts obendrauf. */
  noteShock(seconds = QUIET_AFTER_SHOCK): void { this.quiet = Math.max(this.quiet, seconds); }

  /** Eine Erscheinung kam außer der Reihe (z. B. als Reaktion auf die Webcam): zählt aufs Budget. */
  noteApparition(id?: HauntId): void {
    if (id) this.used[id] = (this.used[id] ?? 0) + 1;
    this.counts.apparition++;
    this.quiet = Math.max(this.quiet, QUIET_AFTER_APPARITION);
    const gap = PLAN[this.act]?.apparition?.gap;
    if (gap) this.timers.apparition = Math.max(this.timers.apparition, this.between(gap));
  }

  /** Ist noch eine Erscheinung im Budget und gerade keine Ruhepause? */
  apparitionAllowed(): boolean {
    const p = PLAN[this.act]?.apparition;
    return !!p && this.counts.apparition < p.max && this.quiet <= 0;
  }

  /** Wie oft kam das schon? */
  timesUsed(id: HauntId): number { return this.used[id] ?? 0; }

  get isQuiet(): boolean { return this.quiet > 0; }

  /**
   * Einmal pro Bild. `can` sagt, ob ein Spuk hier gerade überhaupt geht (passende Möbel, Tür in der Nähe …).
   * Gibt höchstens einen Spuk zurück; der Aufrufer führt ihn aus.
   */
  update(dt: number, view: PlannerView, can: (id: HauntId) => boolean = () => true): HauntId | null {
    this.setAct(view.act);
    const plan = PLAN[this.act];
    if (!plan) return null;
    // In Situationen und sicheren Kabinen passiert nichts, die Uhren laufen nur langsamer vor. Die Ruhepause läuft weiter.
    this.quiet = Math.max(0, this.quiet - dt);
    if (view.busy || view.safe) {
      for (const t of TIERS) if (this.timers[t] > BUSY_FLOOR) this.timers[t] = Math.max(BUSY_FLOOR, this.timers[t] - dt * BUSY_RATE);
      return null;
    }
    for (const t of TIERS) this.timers[t] -= dt;
    if (this.quiet > 0) return null;

    for (const t of TIERS) {
      const p: { gap: [number, number]; max?: number } | undefined = plan[t];
      if (!p || this.timers[t] > 0) continue;
      if (p.max !== undefined && this.counts[t] >= p.max) { this.timers[t] = Infinity; continue; }
      const pool = HAUNTS.filter((h) => h.tier === t && h.minAct <= this.act && (h.maxAct ?? 9) >= this.act
        && (h.dark === undefined || h.dark === view.dark) && h.id !== this.last[t] && can(h.id));
      // Nichts Passendes (oder nur die Wiederholung): gleich noch einmal versuchen, dann darf auch dasselbe wieder.
      if (!pool.length) { this.timers[t] = RETRY; this.last[t] = undefined; continue; }
      // Hier ginge nur etwas, das er schon kennt: ein paar Mal abwarten, ob gleich etwas Neues möglich ist.
      if (t === 'apparition' && pool.every((h) => this.used[h.id] && !h.again) && this.patience < 3) { this.patience++; this.timers[t] = RETRY; continue; }
      if (t === 'apparition') this.patience = 0;
      const weight = (h: HauntDef): number => h.weight / (1 + (t === 'apparition' && !h.again ? 2 * (this.used[h.id] ?? 0) : 0));
      let r = this.rng() * pool.reduce((s, h) => s + weight(h), 0);
      const pick = pool.find((h) => (r -= weight(h)) < 0) ?? pool[pool.length - 1];
      this.used[pick.id] = (this.used[pick.id] ?? 0) + 1;
      this.last[t] = pick.id;
      this.counts[t]++;
      this.timers[t] = this.between(p.gap);
      if (t === 'apparition') this.quiet = QUIET_AFTER_APPARITION;
      // Nach einem Zeichen nicht sofort noch eine Kleinigkeit hinterher: jedes Ding braucht seinen Moment.
      else for (const o of TIERS) if (o !== t) this.timers[o] = Math.max(this.timers[o], 6);
      return pick.id;
    }
    return null;
  }
}
