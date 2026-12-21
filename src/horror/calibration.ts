/**
 * Getarnte Kalibrierung im fröhlichen Akt 1.
 *
 * Jedes fröhliche Minispiel misst nebenbei etwas, das später gegen den Spieler
 * verwendet wird (siehe docs/horror.md, "Spiegelpaare"). Die Story ruft
 * `horror.calibrate(mode)` auf, solange das Minispiel läuft, und `calibrate(null)` danach.
 *
 *   'quiet'       "Psst, der Bär schläft!"            -> Raumruhe
 *   'voice'       "Sag laut Hallo zu Pip!"            -> Sprechpegel + Stimmaufnahme
 *   'eyes_open'   "Schau Pip in die Augen!"           -> Augen-offen-Wert, Kopf-Ruhehaltung
 *   'eyes_closed' "Augen zu, ich verstecke mich!"     -> Augen-zu-Wert
 *   'watch'       "Wer blinzelt zuerst?"              -> Blinzelrate
 *   'free'        normales Herumlaufen                -> wohin der Spieler wegsieht
 */
import type { ProfileRecorder } from './profile';
import type { Signals } from './signals';
import type { HorrorEvent, SensorSnapshot, VoiceClipId } from './types';

export type CalibrationMode = 'quiet' | 'voice' | 'eyes_open' | 'eyes_closed' | 'watch' | 'free';

export class CalibrationTracker {
  mode: CalibrationMode | null = null;
  private modeT = 0;
  private watchBlinks = 0;
  private watchSecs = 0;
  private reactStart = -1;
  private wasAway = false;

  constructor(private rec: ProfileRecorder, private emit: (e: HorrorEvent) => void) {}

  /** Startet ein Minispiel. Bei 'voice' wird die Stimme als `clip` mitgeschnitten. */
  set(mode: CalibrationMode | null, t: number, clip?: VoiceClipId, seconds = 3) {
    if (this.mode === 'watch' && this.watchSecs > 0) this.rec.countBlinks(this.watchBlinks, this.watchSecs);
    this.mode = mode; this.modeT = t; this.watchBlinks = 0; this.watchSecs = 0;
    if (mode === 'voice' && clip) { this.emit({ type: 'record_voice', clip, seconds }); this.rec.clip(clip); }
    this.reactStart = mode ? t : -1;
  }

  update(raw: SensorSnapshot, s: Signals) {
    if (!this.mode) return;
    const settle = raw.t - this.modeT > 0.8; // erste Reaktionszeit nicht messen
    const cam = raw.camera, mic = raw.mic;
    const face = cam.available && !cam.covered && cam.faceVisible && cam.confidence >= 0.5;
    if (this.reactStart >= 0 && (s.voice || s.eyesClosed || s.nod || s.shake || s.handRaised)) {
      this.rec.reaction(raw.t - this.reactStart);
      this.reactStart = -1;
    }
    if (!settle) return;
    switch (this.mode) {
      case 'quiet': if (mic.available && !mic.muted) this.rec.sampleQuiet(mic.levelDb); break;
      case 'voice': if (mic.available && mic.voice) this.rec.sampleVoice(mic.levelDb); break;
      case 'eyes_open': if (face) { this.rec.sampleEyesOpen(cam.eyesClosed); this.rec.sampleHead(cam.headYaw, cam.headPitch); } break;
      case 'eyes_closed': if (face) this.rec.sampleEyesClosed(cam.eyesClosed); break;
      case 'watch': this.watchSecs += s.dt; if (s.blink) this.watchBlinks++; break;
      case 'free':
        if (face && cam.lookingAway && !this.wasAway) this.rec.lookedAway(cam.headYaw);
        this.wasAway = face && cam.lookingAway;
        break;
    }
  }
}
