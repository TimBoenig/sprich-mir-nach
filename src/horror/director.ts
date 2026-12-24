/**
 * Die Regie. Sie entscheidet nicht, WAS passiert (das tun Story und Mechaniken),
 * sondern WANN und WIE STARK.
 *
 * Regeln, die nie gebrochen werden:
 * 1. Spannungsbogen statt Dauerbeschuss. Was ein Abschnitt in der Kurve ist, steht in bogen.ts, nicht im Zufall.
 * 2. Kein Schock ohne Bild. Es gibt nur Story-Schrecks und verdiente (zwei Fehler kurz hintereinander), nie einen Knall aus dem Nichts.
 * 3. Wie ein Story-Schreck klingt, steht in bogen.ts: Schlag, Stich oder Loch. Volle Schläge sind selten.
 * 4. Nach jedem Höhepunkt eine echte Pause.
 * 5. In Ruhe und Spitze keine zufälligen Geräusche.
 * 6. Jede Strafe hat eine sichtbare Ursache (Abgleichsprotokoll, Fail-Replay).
 * 7. Strafwährung ist die Vollständigkeit (story.md). Tod gibt es nur, wenn ein Rohling
 *    erreicht (zurück zum Speicherpunkt) oder bei 100 % (Ende B).
 */
import { GIVE_TABLE, ERASE_TAPE, giveKey, type CompletenessPort } from './completeness';
import { SPANNUNG, wucht, type Stufe, type Wucht } from './bogen';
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
  /** Höchstzahl verdienter Schocks, bevor nur noch der Mindestabstand entscheidet. */
  shockBudget: number;
  /** Mindestabstand zwischen großen Schocks in Sekunden. */
  shockGapS: number;
  /** Kleine Grusel-Momente pro Minute bei Spannung 1. */
  ambientPerMin: number;
  calmS: [number, number];
  buildS: [number, number];
  relaxS: [number, number];
  /** Sind Mikro/Kamera in diesem Akt Pflicht (sonst kein Lockdown)? */
  sensorsRequired: boolean;
}

export const ACTS: Record<Act, ActTuning> = {
  // Akt 1 Aufnahmetag: fröhlich. Kein Schock außer dem gescripteten Kipp-Moment.
  1: { base: 0.02, decay: [0, 0.2], durationS: 1080, shockBudget: 0, shockGapS: 999, ambientPerMin: 0.5, calmS: [60, 90], buildS: [40, 60], relaxS: [30, 40], sensorsRequired: false },
  // Akt 2 Nachhall: Regeln lernen. Wenige Schocks.
  2: { base: 0.25, decay: [0.55, 0.7], durationS: 1500, shockBudget: 2, shockGapS: 120, ambientPerMin: 2.2, calmS: [35, 55], buildS: [45, 70], relaxS: [30, 45], sensorsRequired: true },
  // Akt 3 Abgleich: es benutzt dich.
  3: { base: 0.4, decay: [0.7, 0.9], durationS: 1800, shockBudget: 3, shockGapS: 90, ambientPerMin: 3, calmS: [25, 40], buildS: [35, 55], relaxS: [25, 35], sensorsRequired: true },
  // Akt 4 Archiv und Ausgang: alles überlagert sich.
  4: { base: 0.55, decay: [0.9, 1], durationS: 1200, shockBudget: 4, shockGapS: 70, ambientPerMin: 3.6, calmS: [15, 25], buildS: [25, 40], relaxS: [20, 30], sensorsRequired: true },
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

const NOISE_MAX = 12, NOISE_WINDOW_S = 90;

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
  private decayBonus = 0;
  private lastDecayEmit = -1;
  private now = 0;
  private lastThanks = -10;
  /** Störimpuls-Regler der UI (dreadScale 0..1): skaliert nur die Wucht, nie die Regeln. */
  intensityScale = 1;
  /** In sicheren Kabinen erholt sich das Bild um eine Verfall-Stufe. */
  safeRoom = false;
  private lastTensionEmit = -1;
  /** Was der laufende Abschnitt in der Kurve ist (bogen.ts). Setzt module.ts bei jedem Abschnittswechsel. */
  stufe: Stufe = 'aufbau';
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
    this.noiseSpent = Math.max(0, this.noiseSpent - (NOISE_MAX / NOISE_WINDOW_S) * dt);
    this.phaseT += dt;
    const k = this.tuning;

    // Phasen weiterschalten (Höhepunkt endet nur durch mechanicEnded oder Zeitlimit).
    if (this.phase === 'calm' && this.phaseT >= this.phaseLen) this.enterPhase('build');
    else if (this.phase === 'build' && this.phaseT >= this.phaseLen) this.enterPhase('relax'); // verpufft: Da war nichts
    else if (this.phase === 'peak' && this.mechanicLoad === 0 && this.phaseT >= 12) this.enterPhase('relax');
    else if (this.phase === 'relax' && this.phaseT >= this.phaseLen) this.enterPhase('calm');

    // Spannung
    const phaseAdd = { calm: 0, build: 0.25 * Math.min(1, this.phaseT / this.phaseLen), peak: 0.35, relax: -0.1 }[this.phase];
    const target = clamp01(k.base + phaseAdd + SPANNUNG[this.stufe] + this.mechanicLoad + this.o.strain.cracks * 0.1 + (this.o.completeness.value / 100) * 0.15 + this.sensorPressure * 0.3);
    const rate = target > this.tension ? 0.25 : 0.08; // schnell rauf, langsam runter
    this.tension += (target - this.tension) * Math.min(1, rate * dt);
    if (s.t - this.lastTensionEmit >= 0.25) {
      this.lastTensionEmit = s.t;
      this.o.emit({ type: 'tension', value: this.tension, phase: this.phase });
    }

    if (s.t - this.lastDecayEmit >= 2) { this.lastDecayEmit = s.t; this.o.emit({ type: 'decay', target: this.decayTarget() }); }
    this.ambientTick(dt);
  }

  /** Was Geräusche in letzter Zeit gekostet haben (Punkte), läuft in NOISE_WINDOW_S wieder leer. */
  private noiseSpent = 0;
  /** Ein Mitbewohner oder Bauarbeiten vor dem Fenster dürfen niemanden bis zum Ende treiben: Mehr als das kostet Lärm am Stück nicht. */
  private noiseBudget(kind: GiveKind, want: number): number {
    if (kind !== 'noise' && kind !== 'voice') return want;
    const got = Math.min(want, Math.max(0, NOISE_MAX - this.noiseSpent));
    this.noiseSpent += got;
    return got;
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
    const gave = c.give(giveKey(kind), this.noiseBudget(kind, pct ?? GIVE_TABLE[kind].once ?? 0));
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
    const rate = perS ?? GIVE_TABLE[kind].perS ?? 0;
    this.o.completeness.giveRate(giveKey(kind), dt > 0 ? this.noiseBudget(kind, rate * dt) / dt : 0, dt);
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

  /** Wie oft der Spieler im selben Abschnitt schon erreicht wurde. */
  caught = 0;

  /** Ein Rohling hat erreicht: +12 %, zurück zum Speicherpunkt (der Kern macht den Respawn). Jedes weitere Mal an derselben Stelle kostet halb so viel. */
  reached(): void {
    const c = this.o.completeness;
    this.counts.reached = (this.counts.reached ?? 0) + 1;
    const gave = c.give(giveKey('reached'), GIVE_TABLE.reached.once! / 2 ** Math.min(2, this.caught++));
    this.o.emit({ type: 'completeness', value: c.value, delta: gave, kind: 'reached' });
    if (!this.checkFull()) this.die('reached');
  }

  die(cause: GiveKind) {
    const c = this.o.completeness;
    const card = this.o.replay.card(this.now, cause, c.protocol(), c.value, this.counts);
    this.o.emit({ type: 'shock', id: 'death_' + cause, intensity: 1 * this.intensityScale, cause, art: 'schlag' });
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
  shock(id: string, intensity: number, cause: GiveKind | 'scripted', force = false, decayBump = 0.02, art: Wucht = 'schlag'): boolean {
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
    if (art === 'stich') intensity = Math.min(0.6, intensity * 0.65);
    if (art !== 'schlag') {
      this.o.emit({ type: 'shock', id, intensity, cause, art });
      if (art === 'stich') this.o.emit({ type: 'glitch', strength: intensity * 0.6, duration: 0.25 });
      return true;
    }
    // Ein Schock ist eine Sequenz: 1 Bild Stille, dann der harte Schnitt, dann Nachhall.
    this.o.emit({ type: 'silence', duration: 0.12 });
    this.o.emit({ type: 'shock', id, intensity, cause, art });
    this.o.emit({ type: 'damage', kind: 'flicker', intensity });
    this.o.emit({ type: 'glitch', strength: intensity, duration: 0.6 + intensity * 0.8 });
    this.o.emit({ type: 'flash', color: 'coral', duration: 0.08 });
    this.o.emit({ type: 'decay', target: this.decayTarget() });
    return true;
  }

  /** Story-Schock (z. B. der Kipp-Moment). Ignoriert das Budget, nicht aber die Pause danach. Wie er klingt, steht in bogen.ts. */
  scriptedShock(id: string, intensity = 1, decayBump = 0) {
    this.shock(id, intensity, 'scripted', true, decayBump, wucht(id));
    this.enterPhase('relax');
  }

  /** Für Tests und Debug-Overlay. */
  debug() {
    return { act: this.act, phase: this.phase, tension: this.tension, stufe: this.stufe, shocks: this.shocksThisAct };
  }

  private enterPhase(p: TensionPhase) {
    this.phase = p;
    this.phaseT = 0;
    const k = this.tuning;
    const r = (x: [number, number]) => this.o.rng.range(x[0], x[1]);
    this.phaseLen = p === 'calm' ? r(k.calmS) : p === 'build' ? r(k.buildS) : p === 'relax' ? r(k.relaxS) : 60;
  }

  private ambientTick(dt: number) {
    const k = this.tuning;
    // Ruhe bleibt still, und in einer Spitze stiehlt nichts der Szene die Wirkung.
    if (this.act > 1 && (this.stufe === 'ruhe' || this.stufe === 'spitze')) return;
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
  }
}

function clamp01(v: number) { return Math.min(1, Math.max(0, v)); }
