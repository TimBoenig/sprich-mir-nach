import { clamp, percentile } from './dsp';
import { DEFAULT_PROFILE, MicProfile, MicSignals } from './types';
import { tr } from '../../i18n/lang';

/**
 * Als harmloser "Mikrofon-Check" getarnte Kalibrierung in drei Schritten.
 * Der Text pro Schritt ist nur ein Vorschlag für die UI (harmlos, freundlich).
 */
export type CalPhase = 'room' | 'speech' | 'whisper' | 'done';
export const CAL_PROMPTS: Record<Exclude<CalPhase, 'done'>, string> = {
  room: tr('Mikrofon wird geprüft … bitte kurz still sein.'),
  speech: tr('Lies bitte den Begrüßungstext laut vor: „Hallo, mein Name ist … und ich freue mich auf meine erste Schicht.“'),
  whisper: tr('Fast fertig! Lies zum Abschluss die Seriennummer leise vor: „Vier – sieben – eins – neun.“'),
};

export interface CalOptions { roomS?: number; speechS?: number; whisperS?: number; timeoutS?: number; }

export class MicCalibration {
  phase: CalPhase = 'room';
  private o: Required<CalOptions>;
  private room: number[] = []; private speech: number[] = []; private whisper: number[] = [];
  private phaseT = 0; private got = 0;
  private result: MicProfile | null = null;
  private skipped = { speech: false, whisper: false };
  constructor(o: CalOptions = {}) { this.o = { roomS: 4, speechS: 2.5, whisperS: 2, timeoutS: 15, ...o }; }

  /** 0..1 für den Fortschrittsbalken der aktuellen Phase. */
  get progress() {
    const need = this.phase === 'room' ? this.o.roomS : this.phase === 'speech' ? this.o.speechS : this.o.whisperS;
    return this.phase === 'done' ? 1 : clamp(this.got / need, 0, 1);
  }
  get profile() { return this.result; }
  get prompt() { return this.phase === 'done' ? '' : CAL_PROMPTS[this.phase]; }

  feed(s: MicSignals): CalPhase {
    if (this.phase === 'done') return 'done';
    if (s.sensor !== 'ok') return this.phase; // Mute/Verlust pausiert – das Spiel soll darauf reagieren
    this.phaseT += s.dt;
    if (this.phase === 'room') {
      if (!s.spike) { this.room.push(s.rawDb); this.got += s.dt; }
      if (this.got >= this.o.roomS) this.next('speech');
    } else if (this.phase === 'speech') {
      const floor = this.floor();
      if (s.voicing >= 0.5 && s.rawDb - floor > 10) { this.speech.push(s.rawDb); this.got += s.dt; }
      if (this.got >= this.o.speechS) this.next('whisper');
      else if (this.phaseT > this.o.timeoutS) { this.skipped.speech = true; this.next('whisper'); }
    } else if (this.phase === 'whisper') {
      const floor = this.floor(), sp = this.speech.length ? percentile(this.speech, 0.5) : floor + 26;
      if (s.voicing < 0.5 && s.rawDb - floor > 6 && s.rawDb < sp - 4) { this.whisper.push(s.rawDb); this.got += s.dt; }
      if (this.got >= this.o.whisperS) this.finish();
      else if (this.phaseT > this.o.timeoutS) { this.skipped.whisper = true; this.finish(); }
    }
    return this.phase;
  }

  private floor() { return this.room.length ? percentile(this.room, 0.5) : DEFAULT_PROFILE.floorDb; }
  private next(p: CalPhase) { this.phase = p; this.phaseT = 0; this.got = 0; }

  private finish() {
    const floorDb = this.floor();
    const spread = this.room.length ? percentile(this.room, 0.9) - percentile(this.room, 0.1) : DEFAULT_PROFILE.floorSpreadDb;
    const hasRoom = this.room.length > 20, hasSpeech = !this.skipped.speech && this.speech.length > 10, hasWhisper = !this.skipped.whisper && this.whisper.length > 10;
    const speechDb = hasSpeech ? percentile(this.speech, 0.5) : floorDb + (DEFAULT_PROFILE.speechDb - DEFAULT_PROFILE.floorDb);
    const whisperDb = hasWhisper ? percentile(this.whisper, 0.5) : Math.min(speechDb - 12, floorDb + 14);
    this.result = {
      floorDb, floorSpreadDb: clamp(spread, 0.5, 6), whisperDb, speechDb, shoutDb: speechDb + 14,
      confidence: (Number(hasRoom) + Number(hasSpeech) + Number(hasWhisper)) / 3 || 0.01,
      measured: { room: hasRoom, speech: hasSpeech, whisper: hasWhisper },
    };
    this.phase = 'done';
  }
}
