import type { MicSignals } from './types';

/** Ab dann zählt auch eine leise, aber eindeutige Stimme. */
const SOFT_AFTER_S = 3;
/** Ab dann zählt auch, was nur nach Flüstern klingt: Das Spiel hat gerade um die Stimme gebeten, und lauter geht es offenbar nicht. */
const HINT_AFTER_S = 5;
/** So deutlich über dem Raum liegt ein absichtlich gesagtes Wort; so lange klang es schon, bis es auffällt. */
const WORD_DB = 12, WORD_S = 0.15;

/**
 * So viel leiser als sonst darf der Spieler hier sprechen (dB), geflüstert darf es leiser sein. Alles darunter ist Hintergrund: Musik,
 * Fernseher, Geschirr, Stühle. Nach NEAR_S wird es jede Sekunde lockerer, damit niemand hängen bleibt, der heute leiser spricht.
 */
const NEAR_VOICE = 10, NEAR_SOFT = 14, NEAR_WHISPER = 19, NEAR_S = 5, NEAR_PER_S = 1.5;
/** Redet oder spielt schon vor der Bitte etwas im Hintergrund, muss der Spieler darüber liegen. */
const OVER_MURMUR = 2, NEAR_MIN = 3, NEAR_MURMUR_S = 9;
/** In einem ruhigen Raum braucht niemand die Hilfe für untergehende Stimmen sofort. */
const BURIED_AFTER_S = 3;

/**
 * Zählt gesprochene Zeit, solange das Spiel um die Stimme bittet. Mit der Zeit wird es nachsichtiger, aber nie blind:
 * Tippen, Atmen und Lüfter zählen auch nach einer Minute nicht (tools/sensortest/ton.mjs).
 */
export class SpeechMeter {
  heard = 0;
  /** `whisper`: Das Spiel hat um Flüstern gebeten. */
  constructor(private whisper = false) {}
  private t = 0;
  private was = false;
  /** Stimmenähnlicher Hintergrund, bevor das Spiel gefragt hat. */
  private murmur: number | null | undefined;

  /** `voice`: Die Einordnung des Mikrofons hält es schon für Stimme. */
  push(s: MicSignals | null, dt: number, voice = s?.vocal ?? false): boolean {
    this.t += dt;
    if (s && this.murmur === undefined) this.murmur = s.murmur;
    const on = (voice || (!!s && s.sensor === 'ok' && !s.spike && this.lenient(s))) && (!s || this.near(s));
    // Bis die Stimme sicher erkannt ist, sind schon ein paar Zehntel gesprochen. Die zählen mit, sonst fehlt ein kurzer Name.
    if (on) this.heard += this.was ? dt : Math.max(dt, Math.min(0.3, s?.vocalFor || (voice ? 0 : WORD_S)));
    this.was = on;
    return on;
  }

  private near(s: MicSignals): boolean {
    const clear = s.voiceSeen || s.toneish;
    let max = this.whisper ? NEAR_WHISPER : clear ? NEAR_VOICE : NEAR_SOFT;
    if (this.murmur != null) max = Math.min(max, Math.max(NEAR_MIN, this.murmur - OVER_MURMUR));
    return s.below <= max + Math.max(0, this.t - (this.murmur != null ? NEAR_MURMUR_S : NEAR_S)) * NEAR_PER_S;
  }

  private lenient(s: MicSignals): boolean {
    // Ein einzelnes kurzes Wort („Ja“, ein Name) ist zu kurz für einen sicheren Beleg.
    if (s.toneish && s.relDb > WORD_DB) return true;
    if (s.buried && (s.noisyRoom || this.t > BURIED_AFTER_S)) return true;
    if (this.t > SOFT_AFTER_S && s.voiceSeen && s.relDb > 5 && s.voicing >= 0.6) return true;
    return this.t > HINT_AFTER_S && ((s.whisperish && s.relDb > 6) || s.buriedHint);
  }
}
