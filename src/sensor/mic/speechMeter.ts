import type { MicSignals } from './types';

/** Ab dann zählt auch eine leise, aber eindeutige Stimme. */
const SOFT_AFTER_S = 3;
/** Ab dann zählt auch, was nur nach Flüstern klingt: Das Spiel hat gerade um die Stimme gebeten, und lauter geht es offenbar nicht. */
const HINT_AFTER_S = 5;
/** So deutlich über dem Raum liegt ein absichtlich gesagtes Wort; so lange klang es schon, bis es auffällt. */
const WORD_DB = 12, WORD_S = 0.15;

/**
 * Zählt gesprochene Zeit, solange das Spiel um die Stimme bittet. Mit der Zeit wird es nachsichtiger, aber nie blind:
 * Tippen, Atmen und Lüfter zählen auch nach einer Minute nicht (tools/sensortest/ton.mjs).
 */
export class SpeechMeter {
  heard = 0;
  private t = 0;
  private was = false;

  /** `voice`: Die Einordnung des Mikrofons hält es schon für Stimme. */
  push(s: MicSignals | null, dt: number, voice = s?.vocal ?? false): boolean {
    this.t += dt;
    const on = voice || (!!s && s.sensor === 'ok' && !s.spike && this.lenient(s));
    // Bis die Stimme sicher erkannt ist, sind schon ein paar Zehntel gesprochen. Die zählen mit, sonst fehlt ein kurzer Name.
    if (on) this.heard += this.was ? dt : Math.max(dt, Math.min(0.3, s?.vocalFor || (voice ? 0 : WORD_S)));
    this.was = on;
    return on;
  }

  private lenient(s: MicSignals): boolean {
    // Ein einzelnes kurzes Wort („Ja“, ein Name) ist zu kurz für einen sicheren Beleg.
    if (s.toneish && s.relDb > WORD_DB) return true;
    if (s.buried) return true;
    if (this.t > SOFT_AFTER_S && s.voiceSeen && s.relDb > 5 && s.voicing >= 0.6) return true;
    return this.t > HINT_AFTER_S && ((s.whisperish && s.relDb > 6) || s.buriedHint);
  }
}
