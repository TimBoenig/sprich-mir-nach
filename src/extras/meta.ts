/**
 * Was das Spiel über alle Durchgänge hinweg behält (eigener localStorage-Schlüssel, überlebt
 * "Neues Spiel"). Nur Zahlen und Ending-Buchstaben, keine Bilder oder Töne.
 */
export type EndingId = 'a' | 'b' | 'c' | 'd';
export const ENDINGS: readonly EndingId[] = ['a', 'b', 'c', 'd'];

export interface MetaData {
  version: 1;
  /** Endings in the order they were first reached. */
  endings: EndingId[];
  lastEnding: EndingId | null;
  /** Started runs (new game). */
  runs: number;
  /** Last time the game was in play (ms epoch). */
  lastPlayed: number | null;
  /** Window closed mid-game: when and in which act. Cleared once the Nachhall has said something. */
  abandoned: { at: number; act: string } | null;
}

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void }

export const META_KEY = 'sprich.meta.v1';

export function emptyMeta(): MetaData {
  return { version: 1, endings: [], lastEnding: null, runs: 0, lastPlayed: null, abandoned: null };
}

export class MetaStore {
  data: MetaData;
  constructor(private kv: KV | null) {
    this.data = MetaStore.parse(kv?.getItem(META_KEY) ?? null);
  }

  static parse(raw: string | null): MetaData {
    const d = emptyMeta();
    if (!raw) return d;
    try {
      const r = JSON.parse(raw) as Partial<MetaData>;
      if (Array.isArray(r.endings)) d.endings = r.endings.filter((e): e is EndingId => ENDINGS.includes(e as EndingId)).filter((e, i, a) => a.indexOf(e) === i);
      if (r.lastEnding && ENDINGS.includes(r.lastEnding)) d.lastEnding = r.lastEnding;
      if (typeof r.runs === 'number' && r.runs >= 0) d.runs = Math.floor(r.runs);
      if (typeof r.lastPlayed === 'number') d.lastPlayed = r.lastPlayed;
      const a = r.abandoned;
      if (a && typeof a.at === 'number' && typeof a.act === 'string') d.abandoned = { at: a.at, act: a.act };
    } catch { /* kaputt: neu anfangen */ }
    return d;
  }

  save(): void {
    try { this.kv?.setItem(META_KEY, JSON.stringify(this.data)); } catch { /* voll oder gesperrt */ }
  }

  ending(id: EndingId): void {
    if (!this.data.endings.includes(id)) this.data.endings.push(id);
    this.data.lastEnding = id;
    this.data.abandoned = null;
    this.save();
  }

  newRun(): void { this.data.runs++; this.save(); }

  touch(now: number): void { this.data.lastPlayed = now; this.save(); }

  leave(now: number, act: string): void { this.data.abandoned = { at: now, act }; this.data.lastPlayed = now; this.save(); }

  /** Read and clear the abandoned mark. */
  takeAbandoned(): MetaData['abandoned'] {
    const a = this.data.abandoned;
    if (a) { this.data.abandoned = null; this.save(); }
    return a;
  }

  /** Which whisper the title screen should flash, or null. */
  titleWhisper(): 'whisper.left' | 'whisper.all' | `whisper.${EndingId}` | null {
    if (this.data.abandoned) return 'whisper.left';
    if (this.data.endings.length >= 4) return 'whisper.all';
    if (this.data.lastEnding) return `whisper.${this.data.lastEnding}`;
    return null;
  }

  /** Line for the start of a new run once an ending was seen. */
  returnLine(): 'ng.again' | `ng.${EndingId}` | null {
    if (!this.data.endings.length) return null;
    return this.data.lastEnding ? `ng.${this.data.lastEnding}` : 'ng.again';
  }
}
