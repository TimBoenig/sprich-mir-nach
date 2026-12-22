/**
 * Die Regie. Sie entscheidet nicht, WAS passiert (das tun Story und Mechaniken),
 * sondern WANN und WIE STARK.
 *
 * Regeln, die nie gebrochen werden:
 * 1. Spannungsbogen statt Dauerbeschuss: ruhig -> Aufbau -> Höhepunkt -> Entspannung.
 * 2. Große Schocks sind selten und verdient: nur nach einem Fehler des Spielers,
 *    an einer Story-Stelle oder als angekündigte Auflösung eines langen Aufbaus.
 *    Jedes Akt-Budget ist begrenzt, mit Mindestabstand.
 * 3. Angekündigt: Vor einer Auflösung kommt immer ein Vorzeichen (2 bis 5 s).
 * 4. Nach jedem Höhepunkt eine echte Pause. Genau EIN Bruch dieser Pause pro Akt
 *    ab Akt 3 ("nichts ist sicher"), und nur, wenn der Spieler sich entspannt hat.
 * 5. Keine Wiederholung derselben Erschreckung kurz hintereinander.
 * 6. Jede Strafe hat eine sichtbare Ursache (Abgleichsprotokoll, Fail-Replay).
 * 7. Strafwährung ist die Vollständigkeit (story.md). Tod gibt es nur, wenn ein Rohling
 *    erreicht (zurück zum Speicherpunkt) oder bei 100 % (Ende B).
 */
import { GIVE_TABLE, ERASE_TAPE, giveKey, type CompletenessPort } from './completeness';
import type { PlayerProfile } from './profile';
import type { ReplayBuffer } from './replay';
import type { Rng } from './rng';
import type { Signals } from './signals';
import type { Strain } from './strain';
import type { GiveKind, HorrorEvent, TensionPhase } from './types';

export type Act = 1 | 2 | 3 | 4;

export interface ActTuning {
  /** Grundspannung des Akts. */
  base: number;
  /** Verfall (Grafikstil `decay`) am Anfang und Ende des Akts (story.md, Abschnitt 4). */
  decay: [number, number];
  /** Geplante Dauer in s, über die der Verfall wandert. */
  durationS: number;
  /** Maximal erlaubte große Schocks (ohne Story-Schocks). */
  shockBudget: number;
  /** Mindestabstand zwischen großen Schocks in Sekunden. */
  shockGapS: number;
  /** Kleine Grusel-Momente pro Minute bei Spannung 1. */
  ambientPerMin: number;
  calmS: [number, number];
  buildS: [number, number];
  relaxS: [number, number];
  /** Darf eine Entspannung einmal gebrochen werden? */
  falseRelax: boolean;
  /** Sind Mikro/Kamera in diesem Akt Pflicht (sonst kein Lockdown)? */
  sensorsRequired: boolean;
}

export const ACTS: Record<Act, ActTuning> = {
  // Akt 1 Aufnahmetag: fröhlich. Kein Schock außer dem gescripteten Kipp-Moment.
  1: { base: 0.02, decay: [0, 0.2], durationS: 1080, shockBudget: 0, shockGapS: 999, ambientPerMin: 0.5, calmS: [60, 90], buildS: [40, 60], relaxS: [30, 40], falseRelax: false, sensorsRequired: false },
  // Akt 2 Nachhall: Regeln lernen. Wenige Schocks.
  2: { base: 0.25, decay: [0.55, 0.7], durationS: 1500, shockBudget: 2, shockGapS: 120, ambientPerMin: 2.2, calmS: [35, 55], buildS: [45, 70], relaxS: [30, 45], falseRelax: false, sensorsRequired: true },
  // Akt 3 Abgleich: es benutzt dich. Eine gebrochene Pause.
  3: { base: 0.4, decay: [0.7, 0.9], durationS: 1800, shockBudget: 3, shockGapS: 90, ambientPerMin: 3, calmS: [25, 40], buildS: [35, 55], relaxS: [25, 35], falseRelax: true, sensorsRequired: true },
  // Akt 4 Archiv und Ausgang: alles überlagert sich.
  4: { base: 0.55, decay: [0.9, 1], durationS: 1200, shockBudget: 4, shockGapS: 70, ambientPerMin: 3.6, calmS: [15, 25], buildS: [25, 40], relaxS: [20, 30], falseRelax: true, sensorsRequired: true },
};

export interface AmbientCue {
  id: string;
  minAct: Act;
  maxAct?: Act;
  /** Erzeugt die Events für diese Kleinigkeit. */
  play(ctx: { rng: Rng; profile: PlayerProfile; act: Act }): HorrorEvent[];
  /** Nur wenn das Profil passt (z. B. Stimmaufnahme vorhanden). */
  when?(profile: PlayerProfile): boolean;
}

export interface DirectorOptions {
  emit(e: HorrorEvent): void;
  rng: Rng;
  profile: PlayerProfile;
  replay: ReplayBuffer;
  strain: Strain;
  completeness: CompletenessPort;
  ambient: AmbientCue[];
  acts?: Record<Act, ActTuning>;
}

export class Director {
  act: Act = 1;
  phase: TensionPhase = 'calm';
  tension = 0;
  /** Zusatzlast der gerade laufenden Mechanik (0..0.5). */
  mechanicLoad = 0;
  /** Sensor-Ausfall erhöht den Druck. */
  sensorPressure = 0;
  private phaseT = 0;
  private phaseLen = 45;
  private actT = 0;
  private shocksThisAct = 0;
  private lastShockT = -1e9;
  private recentShocks: string[] = [];
  private recentAmbient: string[] = [];
  private ambientAcc = 0;
  private falseRelaxUsed = false;
  private pendingPayoff: { at: number; id: string } | null = null;
  private decayBonus = 0;
  private lastDecayEmit = -1;
  private now = 0;
  private lastThanks = -10;
  /** Störimpuls-Regler der UI (dreadScale 0..1): skaliert nur die Wucht, nie die Regeln. */
  intensityScale = 1;
  /** In sicheren Kabinen erholt sich das Bild um eine Verfall-Stufe. */
  safeRoom = false;
  private lastTensionEmit = -1;
  /** Sekunden, seit der Spieler entspannt wirkt (Augen offen, leise, schaut hin). */
  private relaxedFor = 0;
  acts: Record<Act, ActTuning>;

  constructor(private o: DirectorOptions) {
    this.acts = o.acts ?? ACTS;
    this.enterPhase('calm');
  }

  get tuning() { return this.acts[this.act]; }
  /** Aktuelle Risse (für Mechaniken, die nur ohne Riss grausam sein dürfen). */
  get cracks() { return this.o.strain.cracks; }
  get completeness() { return this.o.completeness.value; }

  setAct(act: Act) {
    this.act = act;
    this.actT = 0;
    this.shocksThisAct = 0;
    this.falseRelaxUsed = false;
    this.pendingPayoff = null;
    this.enterPhase('calm');
    this.o.emit({ type: 'decay', target: this.decayTarget() });
  }

  decayTarget() {
    const [a, b] = this.tuning.decay;
    const p = Math.min(1, this.actT / this.tuning.durationS);
    const v = a + (b - a) * p + this.decayBonus - (this.safeRoom ? 0.25 : 0);
    return Math.min(1, Math.max(0, v));
  }

  /** Mechanik beginnt: Spannung rauf, Phase Höhepunkt. */
  mechanicStarted(load: number) {
    this.mechanicLoad = load;
    if (this.phase !== 'peak') this.enterPhase('peak');
    this.pendingPayoff = null;
  }

  /** Mechanik endet: Pflicht-Pause. */
  mechanicEnded() {
    this.mechanicLoad = 0;
    this.enterPhase('relax');
  }

  update(s: Signals) {
    const dt = s.dt;
    this.now = s.t;
    this.actT += dt;
    this.phaseT += dt;
    const k = this.tuning;

    const calmPlayer = !s.loud && !s.away && !s.eyesClosed;
    this.relaxedFor = calmPlayer ? this.relaxedFor + dt : 0;

    // Phasen weiterschalten (Höhepunkt endet nur durch mechanicEnded oder Zeitlimit).
    if (this.phase === 'calm' && this.phaseT >= this.phaseLen) this.enterPhase('build');
    else if (this.phase === 'build' && this.phaseT >= this.phaseLen) this.buildPayoff();
    else if (this.phase === 'peak' && this.mechanicLoad === 0 && this.phaseT >= 12) this.enterPhase('relax');
    else if (this.phase === 'relax' && this.phaseT >= this.phaseLen) this.enterPhase('calm');

    if (this.pendingPayoff && s.t >= this.pendingPayoff.at) {
      const id = this.pendingPayoff.id;
      this.pendingPayoff = null;
      this.shock(id, 0.75, 'scripted', true);
      this.enterPhase('relax');
    }

    // Spannung
    const phaseAdd = { calm: 0, build: 0.25 * Math.min(1, this.phaseT / this.phaseLen), peak: 0.35, relax: -0.1 }[this.phase];
    const target = clamp01(k.base + phaseAdd + this.mechanicLoad + this.o.strain.cracks * 0.1 + (this.o.completeness.value / 100) * 0.15 + this.sensorPressure * 0.3);
    const rate = target > this.tension ? 0.25 : 0.08; // schnell rauf, langsam runter
    this.tension += (target - this.tension) * Math.min(1, rate * dt);
    if (s.t - this.lastTensionEmit >= 0.25) {
      this.lastTensionEmit = s.t;
      this.o.emit({ type: 'tension', value: this.tension, phase: this.phase });
    }

    if (s.t - this.lastDecayEmit >= 2) { this.lastDecayEmit = s.t; this.o.emit({ type: 'decay', target: this.decayTarget() }); }
    this.ambientTick(dt, s);
    this.falseRelaxTick();
  }

  /** Wie oft der Spieler was gegeben hat (für "Du hast 4-mal geschrien"). */
  counts: Partial<Record<GiveKind, number>> = {};

  /**
   * Der Spieler hat dem Nachhall etwas gegeben (einmaliges Ereignis).
   * Erste Gabe = Quittung, zweite Gabe kurz danach = verdienter Schock.
   * Gibt true zurück, wenn die Vollständigkeit damit 100 % erreicht (Ende B, Story übernimmt).
   */
  give(kind: GiveKind, pct?: number, thanks = true): boolean {
    const c = this.o.completeness;
    this.counts[kind] = (this.counts[kind] ?? 0) + 1;
    const gave = c.give(giveKey(kind), pct ?? GIVE_TABLE[kind].once ?? 0);
    this.o.replay.mark(kind);
    this.o.emit({ type: 'completeness', value: c.value, delta: gave, kind });
    if (gave > 0) this.o.emit({ type: 'damage', kind: 'completenessUp', intensity: Math.min(1, gave / 10) });
    // "Dan-ke." nach jedem Zuwachs (A2_SON_07), höchstens alle 3 s.
    if (thanks && gave > 0 && this.act >= 2 && this.now - this.lastThanks > 3) { this.lastThanks = this.now; this.o.emit({ type: 'line', id: 'A2_SON_07', text: '' }); }
    this.incident(kind);
    return this.checkFull();
  }

  /** Andauernde Gabe (pro Bild): z. B. Augen offen in der Blind-Phase, +3 % je Sekunde. */
  drain(kind: GiveKind, dt: number, perS?: number): boolean {
    this.o.completeness.giveRate(giveKey(kind), perS ?? GIVE_TABLE[kind].perS ?? 0, dt);
    return this.checkFull();
  }

  /** Nur zählen (fürs Protokoll), ohne Prozent und ohne Kaskade. Z. B. jeder Lidschlag vor Rohlingen. */
  note(kind: GiveKind) {
    this.counts[kind] = (this.counts[kind] ?? 0) + 1;
    this.o.replay.mark(kind);
  }

  /** Band löschen: −8 %. */
  erase(): boolean {
    const before = this.o.completeness.value;
    const ok = this.o.completeness.erase(ERASE_TAPE);
    if (ok) {
      this.o.emit({ type: 'completeness', value: this.o.completeness.value, delta: this.o.completeness.value - before, kind: 'erase' });
      this.o.emit({ type: 'sound', cue: 'tape_erase' });
    }
    return ok;
  }

  /** Ein Patzer als Ereignis (ohne Prozent): Quittung oder verdienter Schock. */
  incident(kind: GiveKind): void {
    const r = this.o.strain.add();
    if (r === 'warn') {
      this.o.emit({ type: 'damage', kind: 'flicker', intensity: 0.4 });
      this.o.emit({ type: 'glitch', strength: 0.25, duration: 0.3 });
      this.o.emit({ type: 'sound', cue: 'warn_' + kind, gain: 0.7 });
    } else {
      // Verdient: darf das Budget überschreiten, aber nicht den halben Mindestabstand.
      const forced = this.now - this.lastShockT > this.tuning.shockGapS / 2;
      if (!this.shock('earned_' + kind, 0.85, kind, forced)) {
        this.o.emit({ type: 'glitch', strength: 0.6, duration: 0.5 });
        this.o.emit({ type: 'sound', cue: 'sting_small' });
      } else {
        this.o.emit({ type: 'damage', kind: this.o.rng.pick(['tapeTear', 'distort', 'taskCorrupt'] as const), intensity: 0.7 });
      }
    }
  }

  /** Ein Rohling hat erreicht: +12 %, zurück zum Speicherpunkt (der Kern macht den Respawn). */
  reached(): void {
    const c = this.o.completeness;
    this.counts.reached = (this.counts.reached ?? 0) + 1;
    const gave = c.give(giveKey('reached'), GIVE_TABLE.reached.once!);
    this.o.emit({ type: 'completeness', value: c.value, delta: gave, kind: 'reached' });
    if (!this.checkFull()) this.die('reached');
  }

  die(cause: GiveKind) {
    const c = this.o.completeness;
    const card = this.o.replay.card(this.now, cause, c.protocol(), c.value, this.counts);
    this.o.emit({ type: 'shock', id: 'death_' + cause, intensity: 1 * this.intensityScale, cause });
    this.o.emit({ type: 'death', cause, card });
    this.lastShockT = this.now;
    this.o.strain.reset();
    this.mechanicLoad = 0;
    this.enterPhase('relax');
  }

  private fullSent = false;
  private checkFull(): boolean {
    if (this.o.completeness.value < 100) { this.fullSent = false; return false; }
    if (!this.fullSent) { this.fullSent = true; this.o.emit({ type: 'full' }); }
    return true;
  }

  /**
   * Großer Schock. Gibt false zurück, wenn die Regeln ihn verbieten.
   * `force` nur für Story-Stellen und verdiente Schocks.
   */
  shock(id: string, intensity: number, cause: GiveKind | 'scripted', force = false, decayBump = 0.02): boolean {
    const k = this.tuning;
    if (!force) {
      if (this.shocksThisAct >= k.shockBudget) return false;
      if (this.now - this.lastShockT < k.shockGapS) return false;
      if (this.recentShocks.includes(id)) return false;
      if (this.phase === 'relax') return false;
    }
    this.lastShockT = this.now;
    this.shocksThisAct++;
    this.recentShocks.push(id);
    if (this.recentShocks.length > 3) this.recentShocks.shift();
    this.decayBonus += decayBump;
    intensity *= this.intensityScale;
    // Ein Schock ist eine Sequenz: 1 Bild Stille, dann der harte Schnitt, dann Nachhall.
    this.o.emit({ type: 'silence', duration: 0.12 });
    this.o.emit({ type: 'shock', id, intensity, cause });
    this.o.emit({ type: 'damage', kind: 'flicker', intensity });
    this.o.emit({ type: 'glitch', strength: intensity, duration: 0.6 + intensity * 0.8 });
    this.o.emit({ type: 'flash', color: 'coral', duration: 0.08 });
    this.o.emit({ type: 'decay', target: this.decayTarget() });
    return true;
  }

  /** Story-Schock (z. B. der Kipp-Moment). Ignoriert Budget, nicht aber die Pause danach. */
  scriptedShock(id: string, intensity = 1, decayBump = 0) {
    this.shock(id, intensity, 'scripted', true, decayBump);
    this.enterPhase('relax');
  }

  /** Für Tests und Debug-Overlay. */
  debug() {
    return { act: this.act, phase: this.phase, tension: this.tension, shocks: this.shocksThisAct, falseRelaxUsed: this.falseRelaxUsed, pendingPayoff: this.pendingPayoff };
  }

  private enterPhase(p: TensionPhase) {
    this.phase = p;
    this.phaseT = 0;
    const k = this.tuning;
    const r = (x: [number, number]) => this.o.rng.range(x[0], x[1]);
    this.phaseLen = p === 'calm' ? r(k.calmS) : p === 'build' ? r(k.buildS) : p === 'relax' ? r(k.relaxS) : 60;
  }

  /** Ein langer Aufbau ohne Mechanik löst sich angekündigt auf, oder verpufft (auch das ist Horror). */
  private buildPayoff() {
    const k = this.tuning;
    const allowed = this.act > 1 && this.shocksThisAct < k.shockBudget && this.now - this.lastShockT >= k.shockGapS;
    // Nicht jeder Aufbau endet im Knall: 40 % verpuffen bewusst ("da war nichts").
    if (allowed && this.o.rng.chance(0.6)) {
      const id = this.o.rng.pick(['payoff_door', 'payoff_behind', 'payoff_lights', 'payoff_voice', 'payoff_blank'].filter(x => !this.recentShocks.includes(x)));
      const lead = this.o.rng.range(2, 5);
      this.o.emit({ type: 'sound', cue: 'telegraph_' + id, gain: 0.8 });
      this.pendingPayoff = { at: this.now + lead, id };
      this.phase = 'peak';
      this.phaseT = 0;
    } else {
      this.o.emit({ type: 'sound', cue: 'release_nothing', gain: 0.4 });
      this.enterPhase('relax');
    }
  }

  private ambientTick(dt: number, s: Signals) {
    const k = this.tuning;
    if (this.phase === 'relax' || this.phase === 'peak' && this.mechanicLoad > 0) return;
    // Erwartungswert: ambientPerMin * Spannung pro Minute.
    this.ambientAcc += (dt / 60) * k.ambientPerMin * Math.max(0.15, this.tension);
    if (this.ambientAcc < 1) return;
    this.ambientAcc -= 1;
    if (this.o.rng.chance(0.35)) return; // Unregelmäßigkeit: kein Metronom
    const options = this.o.ambient.filter(c => c.minAct <= this.act && (c.maxAct ?? 4) >= this.act && !this.recentAmbient.includes(c.id) && (!c.when || c.when(this.o.profile)));
    if (!options.length) return;
    const cue = this.o.rng.pick(options);
    this.recentAmbient.push(cue.id);
    if (this.recentAmbient.length > 4) this.recentAmbient.shift();
    for (const e of cue.play({ rng: this.o.rng, profile: this.o.profile, act: this.act })) this.o.emit(e);
    void s;
  }

  /** Der eine erlaubte Bruch einer Pause: erst wenn der Spieler wirklich durchatmet. */
  private falseRelaxTick() {
    const k = this.tuning;
    if (!k.falseRelax || this.falseRelaxUsed || this.phase !== 'relax') return;
    if (this.phaseT < 8 || this.relaxedFor < 6) return;
    if (this.now - this.lastShockT < k.shockGapS * 0.75) return;
    this.falseRelaxUsed = true;
    this.shock('false_relax', 0.8, 'scripted', true);
  }
}

function clamp01(v: number) { return Math.min(1, Math.max(0, v)); }
