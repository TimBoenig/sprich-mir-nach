/**
 * Fail-Replay: die letzten Sekunden als Zahlen (keine Bilder, kein Ton), plus Klartext.
 * Format passt zu src/ui/types.ts (ReplaySample, FailReport).
 */
import type { Signals } from './signals';
import type { FailReplayCard, GiveKind, ProtocolEntry, ReplaySample } from './types';

const KEEP_S = 15;

export class ReplayBuffer {
  private samples: { t: number; s: Omit<ReplaySample, 't'> }[] = [];
  private lastT = -1;
  private pendingKey: string | undefined;

  record(s: Signals) {
    if (s.t - this.lastT < 0.1) return;
    this.lastT = s.t;
    this.samples.push({ t: s.t, s: { micLevel: Math.min(1, Math.max(0, s.relDb / 30)), eyesClosed: s.eyesClosed, gazeOnTarget: !s.away, eventKey: this.pendingKey } });
    this.pendingKey = undefined;
    const cut = s.t - KEEP_S;
    while (this.samples[0] && this.samples[0].t < cut) this.samples.shift();
  }

  /** Markiert das nächste Sample (z. B. 'fakeAllClear', 'blink'). */
  mark(key: string) { this.pendingKey = key; }

  card(now: number, cause: GiveKind, protocol: ProtocolEntry[], completeness: number, counts: Partial<Record<GiveKind, number>>): FailReplayCard {
    const causeKey = cause === 'reached' ? 'cause.reached' : 'cause.' + cause;
    const r = REASONS[cause];
    return {
      cause,
      causeKey,
      reason: r.reason(counts),
      hint: r.hint,
      protocol: protocol.slice(-30),
      completeness,
      samples: this.samples.map(x => ({ t: Math.round((x.t - now) * 1000), ...x.s })),
    };
  }

  clear() { this.samples = []; this.lastT = -1; }
}

type C = Partial<Record<GiveKind, number>>;
const times = (n: number | undefined, word: string) => (n && n > 1 ? ` Du hast ${n}-mal ${word}.` : '');

export const REASONS: Record<GiveKind, { reason: (c: C) => string; hint: string }> = {
  eyesOpen: { reason: c => 'Du hast die Augen zu früh geöffnet.' + times(c.eyesOpen, 'zu früh hingesehen'), hint: 'Echt ist nur, was erst summt. Dann erst „Jetzt“.' },
  noise: { reason: () => 'Es hat dich gehört, als AUFNAHME leuchtete.', hint: 'Sieh auf die Zeiger an der Wand. Flüstern bleibt unter der Schwelle.' },
  scream: { reason: c => 'Dein Schrei wurde aufgenommen.' + times(c.scream, 'geschrien'), hint: 'Jeder Schrei gehört ihm. Er spielt ihn dir später vor.' },
  blink: { reason: c => 'Sie kamen in deinen Blinzlern.' + times(c.blink, 'geblinzelt'), hint: 'Summen lässt sie schlafen, solange dein Atem reicht.' },
  reached: { reason: () => 'Ein Rohling hat dich erreicht.', hint: 'Sie bewegen sich nur, wenn du nicht hinsiehst. Blinzle, wenn sie weit weg sind.' },
  covered: { reason: () => 'Es war dunkel bei dir. Im Dunkeln kommt es näher.', hint: 'Kamera frei lassen. Ohne deine Augen bist du allein mit ihm.' },
  muted: { reason: () => 'So still kann niemand sein. Es hat an deiner Stelle gesprochen.', hint: 'Mikro an lassen. Stille ist nur echt, wenn sie gehört wird.' },
  smile: { reason: c => 'Du hast aufgehört zu lächeln.' + times(c.smile, 'aufgehört'), hint: 'Die Anzeige lügt. Lächle weiter, egal was sie sagt.' },
  fakeJuna: { reason: () => 'Du hast der falschen Juna geglaubt.', hint: 'Juna summt immer, bevor sie spricht. Und sie sagt nie deinen Namen.' },
  looked: { reason: () => 'Du hast hingesehen.', hint: 'Solange das Auge offen ist: Kopf wirklich wegdrehen und nach Gehör gehen.' },
  voice: { reason: () => 'Du hast gesprochen, als es lauschte.', hint: 'Zwischen zwei Aufnahmen ist ein Fenster. Oder flüstern.' },
  copied: { reason: () => 'Es hat deinen Ausdruck schon gekannt.', hint: 'Zeig ihm etwas, das du ihm nie gegeben hast.' },
  left: { reason: () => 'Du warst nicht mehr da. Es hat deinen Platz eingenommen.', hint: 'Bleib vor der Kamera sitzen.' },
  full: { reason: () => 'Der Abgleich ist abgeschlossen. Es geht statt dir.', hint: 'Band löschen in den Kabinen: 15 Sekunden Augen zu und völlige Stille.' },
};
