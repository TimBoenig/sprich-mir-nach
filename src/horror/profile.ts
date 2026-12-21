/**
 * Spielerprofil aus der (getarnten) Kalibrierung im fröhlichen Anfang.
 * Alles bleibt im Speicher der laufenden Sitzung. Nichts wird gespeichert oder hochgeladen.
 *
 * Das Profil hat zwei Aufgaben:
 * 1. Fairness: Schwellen richten sich nach dem Raum und dem Gesicht des Spielers
 *    (lauter Raum, Brille, kleine Augen), nicht nach festen Zahlen.
 * 2. Horror: Das Spiel benutzt Gewohnheiten und Stimme gegen den Spieler.
 */
import type { VoiceClipId } from './types';

export interface PlayerProfile {
  /** Ruhepegel des Raums in dBFS. */
  noiseFloorDb: number;
  /** Typischer Sprechpegel in dBFS. */
  voiceDb: number;
  /** Persönlicher eyesClosed-Wert bei offenen Augen (Brille, Lidform). */
  eyesOpenBaseline: number;
  /** Persönlicher eyesClosed-Wert bei bewusst geschlossenen Augen. */
  eyesClosedBaseline: number;
  /** Lidschläge pro Minute im Ruhezustand. */
  blinkRatePerMin: number;
  /** Ruhe-Kopfhaltung (Laptop-Kamera sitzt oft schief). */
  neutralYaw: number;
  neutralPitch: number;
  /** Mittlere Reaktionszeit in Sekunden auf eine Aufforderung. */
  reactionTime: number;
  /** In welche Richtung der Spieler eher wegsieht (-1 links, +1 rechts). */
  lookAwaySide: -1 | 0 | 1;
  /** Hat der Spieler im fröhlichen Teil gelacht / mitgesungen? */
  laughed: boolean;
  sang: boolean;
  /** Welche Stimmaufnahmen es gibt (der Audio-Thread hält die Puffer). */
  voiceClips: VoiceClipId[];
  /** Freie Merker aus dem Anfang, z. B. welche Antwort auf "Bist du allein?" kam. */
  facts: Record<string, string | number | boolean>;
}

export const DEFAULT_PROFILE: PlayerProfile = {
  noiseFloorDb: -55,
  voiceDb: -28,
  eyesOpenBaseline: 0.1,
  eyesClosedBaseline: 0.85,
  blinkRatePerMin: 15,
  neutralYaw: 0,
  neutralPitch: 0,
  reactionTime: 0.8,
  lookAwaySide: 0,
  laughed: false,
  sang: false,
  voiceClips: [],
  facts: {},
};

/** Sammelt während der fröhlichen Kalibrier-Minispiele Messwerte und baut daraus das Profil. */
export class ProfileRecorder {
  private quietLevels: number[] = [];
  private voiceLevels: number[] = [];
  private openEyes: number[] = [];
  private closedEyes: number[] = [];
  private yaws: number[] = [];
  private pitches: number[] = [];
  private reactions: number[] = [];
  private blinks = 0;
  private blinkWindow = 0;
  private awayYaws: number[] = [];
  private clips = new Set<VoiceClipId>();
  private facts: Record<string, string | number | boolean> = {};
  private laughed = false;
  private sang = false;

  /** Ruhe-Moment (z. B. "Psst, der Bär schläft!"). */
  sampleQuiet(levelDb: number) { this.quietLevels.push(levelDb); }
  /** Sprech-Moment (z. B. "Sag Hallo zu Pip!"). */
  sampleVoice(levelDb: number) { this.voiceLevels.push(levelDb); }
  /** Augen-Werte, während der Spieler bewusst schaut bzw. die Augen schließt ("Augen zu, ich verstecke mich!"). */
  sampleEyesOpen(v: number) { this.openEyes.push(v); }
  sampleEyesClosed(v: number) { this.closedEyes.push(v); }
  sampleHead(yaw: number, pitch: number) { this.yaws.push(yaw); this.pitches.push(pitch); }
  /** Lidschläge während eines ruhigen Zeitfensters zählen. */
  countBlinks(blinks: number, seconds: number) { this.blinks += blinks; this.blinkWindow += seconds; }
  reaction(seconds: number) { if (seconds > 0.1 && seconds < 5) this.reactions.push(seconds); }
  lookedAway(yaw: number) { this.awayYaws.push(yaw); }
  clip(id: VoiceClipId) { this.clips.add(id); }
  fact(key: string, value: string | number | boolean) { this.facts[key] = value; }
  markLaugh() { this.laughed = true; }
  markSang() { this.sang = true; }

  build(): PlayerProfile {
    const d = DEFAULT_PROFILE;
    const floor = percentile(this.quietLevels, 0.8) ?? d.noiseFloorDb;
    const voice = median(this.voiceLevels) ?? d.voiceDb;
    const open = percentile(this.openEyes, 0.9) ?? d.eyesOpenBaseline;
    const closed = median(this.closedEyes) ?? d.eyesClosedBaseline;
    const awayMean = mean(this.awayYaws);
    return {
      noiseFloorDb: floor,
      // Stimme muss klar über dem Raum liegen, sonst ist die Messung Unsinn.
      voiceDb: Math.max(voice, floor + 10),
      eyesOpenBaseline: clamp(open, 0, 0.6),
      eyesClosedBaseline: clamp(Math.max(closed, open + 0.25), 0.3, 1),
      blinkRatePerMin: this.blinkWindow >= 10 ? (this.blinks / this.blinkWindow) * 60 : d.blinkRatePerMin,
      neutralYaw: median(this.yaws) ?? 0,
      neutralPitch: median(this.pitches) ?? 0,
      reactionTime: median(this.reactions) ?? d.reactionTime,
      lookAwaySide: awayMean === undefined || Math.abs(awayMean) < 5 ? 0 : awayMean < 0 ? -1 : 1,
      laughed: this.laughed,
      sang: this.sang,
      voiceClips: [...this.clips],
      facts: { ...this.facts },
    };
  }
}

function clamp(v: number, a: number, b: number) { return Math.min(b, Math.max(a, v)); }
function mean(a: number[]) { return a.length ? a.reduce((s, x) => s + x, 0) / a.length : undefined; }
function median(a: number[]) { return percentile(a, 0.5); }
function percentile(a: number[], p: number): number | undefined {
  if (!a.length) return undefined;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}
