/** setTimeout, das im Pausenmenü mit anhält: So passen Aufräumen und Wartezeiten nach der Pause noch zum eingefrorenen Ton. */
interface Entry { fn: () => void; left: number; since: number; id: ReturnType<typeof setTimeout> | null }

export class Clock {
  private entries = new Set<Entry>();
  private held = false;

  /** Ruft fn nach `ms` auf. Rückgabe: abbrechen. */
  after(ms: number, fn: () => void): () => void {
    const e: Entry = { fn, left: Math.max(0, ms), since: 0, id: null };
    this.entries.add(e);
    if (!this.held) this.arm(e);
    return () => { if (e.id !== null) clearTimeout(e.id); this.entries.delete(e); };
  }

  hold(): void {
    if (this.held) return;
    this.held = true;
    for (const e of this.entries) {
      if (e.id !== null) clearTimeout(e.id);
      e.id = null;
      e.left = Math.max(0, e.left - (performance.now() - e.since));
    }
  }

  release(): void {
    if (!this.held) return;
    this.held = false;
    for (const e of this.entries) this.arm(e);
  }

  private arm(e: Entry): void {
    e.since = performance.now();
    e.id = setTimeout(() => { this.entries.delete(e); e.fn(); }, e.left);
  }
}
