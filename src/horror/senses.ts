/**
 * Dauerhaft laufende "Sinne" des Hauses, unabhängig von der laufenden Situation.
 *
 * 1. Sensorausfall ist Teil der Fiktion, keine Moralpredigt (story.md, Abschnitt 6):
 *    - Kamera abgedeckt: "Es ist dunkel bei dir. Im Dunkeln kommt es näher."
 *      Laufende Situation wird härter (setLockdown); nach 5 s +1 % je Sekunde.
 *    - Kein Gesicht im Bild (aufgestanden): nach 5 s +1 % je Sekunde ("left").
 *    - Mikro stumm: "So still kann niemand sein." Nach 8 s +1 % je Sekunde, und es
 *      spricht mit deinen Sätzen an deiner Stelle.
 *    Sobald die Sensoren 1 s lang wieder da sind, ist der Lockdown vorbei.
 *    In Akt 1 passiert nichts außer dem Hinweis (Sensoren dort nicht Pflicht).
 * 2. Schreie (ab Akt 2, überall): +6 %. Der Schrei wird (vom Mikro-Modul) aufgenommen
 *    und kommt etwa zehn Minuten später aus einem Lautsprecher zurück (Clip-Moment 5).
 * 3. Zwei Gesichter im Bild: SYS_ZWEI_01 einmal je Akt, SYS_ZWEI_02 nach 20 s.
 * 4. Raumlicht: SYS_HELL_01 (sehr dunkel), SYS_HELL_02 (danach heller), je einmal.
 * Alle Zeilen sind Skript-IDs (docs/story-lines.json) mit leerem Text; die Story spricht sie.
 */
import type { Director } from './director';
import type { Mechanic } from './mechanics/mechanic';
import type { PlayerProfile } from './profile';
import type { Signals } from './signals';
import type { HorrorEvent } from './types';

export const SCREAM_ECHO_DELAY_S = 600;

const line = (id: string): HorrorEvent => ({ type: 'line', id, text: '' });

export class Senses {
  lockdown: 'camera' | 'mic' | 'both' | null = null;
  screams = 0;
  private restoredFor = 0;
  private nextImpersonation = 0;
  private impersonationI = 0;
  private screamEchoes: { at: number; clip: string }[] = [];
  private lastScreamT = -10;
  /** Einmal je Ausfall gesprochene Zeilen (zurückgesetzt, wenn der Sensor wieder da ist). */
  private said = new Set<string>();
  /** Einmal je Spiel / je Akt. */
  private saidEver = new Set<string>();
  private saidAct = new Set<string>();
  private act = 0;
  private wasLeft = false;
  private darkFor = 0;

  /** Die Story verlangt gerade die Hand vor der Kamera (act4.erase): kein Lockdown, keine Punkte dafür. */
  cameraFree = false;
  /** Schreien wird aufgenommen, kostet aber nichts und wird nicht kommentiert (story/extras/flucht.ts). */
  screamFree = false;
  /** Eine Szene verlangt gerade einen Schrei und nimmt ihn selbst auf (story/extras/vertonung.ts). */
  screamTaken = false;

  constructor(private emit: (e: HorrorEvent) => void, private director: Director, private profile: PlayerProfile) {}

  private say(id: string, scope: Set<string> = this.said) { if (scope.has(id)) return; scope.add(id); this.emit(line(id)); }

  /** Gibt true zurück, wenn die Vollständigkeit 100 % erreicht hat. */
  update(s: Signals, mech: Mechanic | null): boolean {
    const required = this.director.tuning.sensorsRequired;
    if (this.director.act !== this.act) { this.act = this.director.act; this.saidAct.clear(); }
    let full = false;

    // --- Akt 1: Juna fragt freundlich nach ---
    if (!required) {
      if (s.cameraOk && !s.seen && s.awayFor > 5) this.say('SYS_CAM_A1'); else if (s.seen) this.said.delete('SYS_CAM_A1');
      if (s.micLostFor > 5) this.say('SYS_MIC_A1'); else if (s.micOk) this.said.delete('SYS_MIC_A1');
    }

    // --- Lockdown ---
    const camLost = s.cameraLostFor > 0.5 && !this.cameraFree;
    const micLost = s.micLostFor > 0.5;
    const lost: Senses['lockdown'] = camLost && micLost ? 'both' : camLost ? 'camera' : micLost ? 'mic' : null;
    if (lost && required) {
      this.restoredFor = 0;
      if (this.lockdown !== lost) {
        this.lockdown = lost;
        this.emit({ type: 'lockdown', active: true, reason: lost });
        this.director.sensorPressure = 1;
        mech?.setLockdown?.(true);
      }
      if (camLost) {
        if (s.cameraLostFor > 3) { this.say('SYS_CAM_01'); if (!this.saidEver.has('SYS_CAM_03')) { this.saidEver.add('SYS_CAM_03'); this.emit(line('SYS_CAM_03')); } }
        if (s.cameraLostFor > 5) { this.say('SYS_CAM_02'); full = this.director.drain('covered', s.dt) || full; }
      }
      if (micLost) {
        if (s.micLostFor > 5) this.say('SYS_MIC_01');
        if (s.micLostFor > 8) {
          this.say('SYS_MIC_02');
          full = this.director.drain('muted', s.dt) || full;
          // Es spricht an deiner Stelle: SYS_MIC_03 (Clip S5), dann S1, S7 in Schleife.
          if (s.t >= this.nextImpersonation) {
            this.nextImpersonation = s.t + 6;
            if (!this.said.has('SYS_MIC_03')) this.say('SYS_MIC_03');
            else {
              const loop = ['S1', 'S7', 'S5'].filter(c => this.profile.voiceClips.includes(c));
              if (loop.length) this.emit({ type: 'voice_echo', clip: loop[this.impersonationI++ % loop.length]!, pan: 0, distance: 3, transform: 'none' });
            }
          }
        }
      }
    } else if (this.lockdown) {
      this.restoredFor += s.dt;
      if (this.restoredFor >= 1) {
        this.lockdown = null;
        for (const id of ['SYS_CAM_01', 'SYS_CAM_02', 'SYS_MIC_01', 'SYS_MIC_02', 'SYS_MIC_03']) this.said.delete(id);
        this.emit({ type: 'lockdown', active: false, reason: null });
        this.director.sensorPressure = 0;
        mech?.setLockdown?.(false);
      }
    }

    // --- Aufgestanden / Gesicht weg (Kamera läuft aber) ---
    const left = required && !this.cameraFree && s.cameraOk && !s.seen && s.awayFor > 5 && !s.present && !(mech && mech.id === 'dont_look');
    if (left) {
      this.wasLeft = true;
      this.say('SYS_WEG_01');
      if (s.awayFor > 10) this.say('SYS_WEG_02');
      full = this.director.drain('left', s.dt) || full;
    } else if (this.wasLeft && s.seen) {
      this.wasLeft = false;
      this.said.delete('SYS_WEG_01'); this.said.delete('SYS_WEG_02');
      if (this.director.completeness >= 75) this.emit(line('SYS_WEG_03'));
      else if (this.profile.voiceClips.includes('S1')) this.emit({ type: 'voice_echo', clip: 'S1', pan: 0, distance: 2, transform: 'none' });
    }

    // --- Raumlicht (einmal dunkel, einmal heller) ---
    if (required && s.cameraOk) {
      this.darkFor = s.brightness < 0.12 ? this.darkFor + s.dt : 0;
      if (this.darkFor > 3) this.say('SYS_HELL_01', this.saidEver);
      else if (this.saidEver.has('SYS_HELL_01') && s.brightness > 0.3) this.say('SYS_HELL_02', this.saidEver);
    }

    // --- Schrei ---
    // Hat eine Szene um den Schrei gebeten, gehört er ihr: Er kostet nichts und wird nicht archiviert.
    if (s.scream && !this.screamTaken && !mech?.wantsVoice && this.director.act >= 2 && s.t - this.lastScreamT > 2) {
      this.lastScreamT = s.t;
      this.screams++;
      const clip = 'SCHREI_' + this.screams;
      if (!this.profile.voiceClips.includes(clip)) this.profile.voiceClips.push(clip);
      this.screamEchoes.push({ at: s.t + SCREAM_ECHO_DELAY_S, clip });
      if (this.screamFree) return full;
      full = this.director.give('scream', undefined, false) || full;
      if (this.screams === 1) this.emit(line('SYS_SCHREI_02'));
      else if (this.screams >= 3) this.emit(line('SYS_SCHREI_03'));
    }
    const due = this.screamEchoes[0];
    if (due && s.t >= due.at && this.director.phase !== 'relax') {
      this.screamEchoes.shift();
      this.emit({ type: 'voice_echo', clip: due.clip, pan: (this.profile.lookAwaySide || 1) * 0.6, distance: 8, transform: 'none' });
    }

    // --- Mitgucker ---
    if (s.extraFaceFor > 2) {
      this.profile.facts['notAlone'] = true;
      if (this.director.act >= 2) {
        this.say('SYS_ZWEI_01', this.saidAct);
        if (s.extraFaceFor > 20) this.say('SYS_ZWEI_02', this.saidAct);
      }
    }
    return full;
  }

  attach(mech: Mechanic | null) { if (this.lockdown) mech?.setLockdown?.(true); }
}
