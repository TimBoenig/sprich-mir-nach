/**
 * Tipp-Codes: Wer im Spiel bestimmte Wörter auf der Tastatur tippt, bekommt eine Antwort.
 * Rein (ohne DOM), damit tests/eggs.test.ts es prüfen kann.
 */
export type CodeId = '0417' | 'juna' | 'sonni' | 'help' | 'morgenrot' | 'schuppe' | 'hallo';

/** Wort (nur A–Z und 0–9, großgeschrieben) → Code. Deutsch und Englisch. */
export const CODES: Record<string, CodeId> = {
  '0417': '0417',
  JUNA: 'juna',
  SONNI: 'sonni',
  HILFE: 'help',
  HELP: 'help',
  MORGENROT: 'morgenrot',
  SCHUPPE: 'schuppe',
  SCALES: 'schuppe',
  HALLO: 'hallo',
  HELLO: 'hallo',
};

const MAX = Math.max(...Object.keys(CODES).map((k) => k.length));

/** Merkt sich die letzten Tasten und meldet, wenn gerade ein Code fertig getippt wurde. */
export class CodeBuffer {
  private buf = '';
  private last = 0;

  /** `key` ist KeyboardEvent.key, `now` in Sekunden. Mehr als 2 s Pause löscht den Puffer. */
  push(key: string, now: number): CodeId | null {
    if (now - this.last > 2) this.buf = '';
    this.last = now;
    const k = key.length === 1 ? key.toUpperCase() : '';
    if (!/^[A-Z0-9ÄÖÜ]$/.test(k)) { this.buf = ''; return null; }
    this.buf = (this.buf + k).slice(-MAX);
    for (const [word, id] of Object.entries(CODES)) {
      if (this.buf.endsWith(word)) { this.buf = ''; return id; }
    }
    return null;
  }
}
