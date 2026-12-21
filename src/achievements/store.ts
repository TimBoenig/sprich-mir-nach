/**
 * Dauerhafter Speicher der Erfolge. Bewusst getrennt vom Spielstand (save.ts):
 * "Neu beginnen" löscht den Spielstand, aber keine Erfolge und keine Zählungen.
 */
export interface KeyValueStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export interface AchievementData {
  version: 1;
  /** Erfolgs-Id → Zeitpunkt (ms seit 1970). */
  unlocked: Record<string, number>;
  /** Zählungen über alle Spiele hinweg (blinks, fails, ...). */
  stats: Record<string, number>;
}

export class AchievementStore {
  static readonly KEY = 'horrorgame.achievements.v1';
  data: AchievementData = { version: 1, unlocked: {}, stats: {} };
  private storage: KeyValueStorage | null;

  constructor(storage?: KeyValueStorage | null) {
    this.storage = storage !== undefined ? storage : typeof localStorage !== 'undefined' ? localStorage : null;
    this.load();
  }

  private load(): void {
    try {
      const raw = this.storage?.getItem(AchievementStore.KEY);
      if (!raw) return;
      const p = JSON.parse(raw) as Partial<AchievementData>;
      if (p.version === 1) this.data = { version: 1, unlocked: { ...p.unlocked }, stats: { ...p.stats } };
    } catch { /* beschädigt: neu anfangen */ }
  }

  save(): void {
    try { this.storage?.setItem(AchievementStore.KEY, JSON.stringify(this.data)); } catch { /* voll oder gesperrt */ }
  }

  has(id: string): boolean { return id in this.data.unlocked; }
  stat(name: string): number { return this.data.stats[name] ?? 0; }

  clear(): void { this.data = { version: 1, unlocked: {}, stats: {} }; this.save(); }
}
