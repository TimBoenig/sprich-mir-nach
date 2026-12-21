/**
 * Erfolgs-Logik ohne Oberfläche: hört auf Ereignisse, zählt, schaltet frei, meldet an Steam.
 * Getrennt von DOM und Kern, damit alles ohne Browser testbar ist.
 */
import type { EventBus } from '@core/events';
import { ACHIEVEMENTS, BY_ID, BY_STORY, steamName, type AchievementDef } from './defs';
import type { AchievementBackend } from './backend';
import type { AchievementStore } from './store';

declare module '@core/events' {
  interface GameEvents {
    /** Ein Erfolg wurde zum ersten Mal freigeschaltet (für Statistik, Andenken, Ton). */
    'achievement:unlocked': { id: string; title: { de: string; en: string }; text: { de: string; en: string } };
  }
}

export interface AchievementApi {
  unlock(id: string): boolean;
  isUnlocked(id: string): boolean;
  stat(name: string): number;
  addStat(name: string, by?: number): number;
  list(): { def: AchievementDef; unlocked: boolean; at: number | null; current: number }[];
  counts(): { unlocked: number; total: number };
  /** Erfolge und Zählungen löschen (Debug, Einstellungen). */
  reset(): void;
  openOverview(): void;
  buildOverview(onBack: () => void): HTMLElement;
}

export class AchievementSystem {
  private inGame = false;
  private lastBlinks = 0;
  private offs: (() => void)[] = [];

  constructor(
    private bus: EventBus,
    readonly store: AchievementStore,
    private backend: AchievementBackend,
    private clock: () => Date = () => new Date(),
  ) {}

  start(): void {
    const { bus } = this;
    const on = <K extends Parameters<EventBus['on']>[0]>(k: K, fn: Parameters<typeof bus.on<K>>[1]) => this.offs.push(bus.on(k, fn));

    on('story:achievement', ({ id }) => { const d = BY_STORY.get(id); if (d) this.unlock(d.id); });
    on('game:start', () => {
      this.inGame = true; this.lastBlinks = 0;
      const n = this.addStat('starts');
      if (n >= 2) this.unlock('second_round');
      const h = this.clock().getHours();
      if (h >= 0 && h < 4) this.unlock('late_shift');
    });
    on('phase:change', ({ to }) => { if (to.startsWith('boot.')) this.inGame = false; });
    on('sensor:blink', ({ count }) => {
      if (!this.inGame) return;
      const d = count > this.lastBlinks ? count - this.lastBlinks : 1;
      this.lastBlinks = count;
      this.addStat('blinks', d);
    });
    on('sensor:lost', ({ kind }) => { if (this.inGame) this.unlock(kind === 'camera' ? 'hands_over_eyes' : 'we_hear_anyway'); });
    on('completeness:threshold', ({ threshold }) => {
      if (threshold === 50) this.unlock('half_there');
      else if (threshold === 75) this.unlock('almost_whole');
      else if (threshold === 90) this.unlock('nearly_nobody');
    });
    on('player:death', () => { this.addStat('fails'); this.unlock('first_fail'); });
    on('game:pause', () => { if (this.inGame) this.addStat('pauses'); });
    on('story:ending', ({ id }) => {
      const key = `ending_${id}`;
      if (!this.store.stat(key)) { this.store.data.stats[key] = 1; this.addStat('endings'); }
      this.checkAll();
    });
    this.syncBackend();
  }

  stop(): void { for (const o of this.offs) o(); this.offs = []; }

  isUnlocked(id: string): boolean { return this.store.has(id); }
  stat(name: string): number { return this.store.stat(name); }

  addStat(name: string, by = 1): number {
    const v = (this.store.data.stats[name] = this.store.stat(name) + by);
    this.store.save();
    this.backend.setStat(`STAT_${name.toUpperCase()}`, v);
    this.checkAll();
    return v;
  }

  unlock(id: string): boolean {
    const def = BY_ID.get(id);
    if (!def) { console.warn(`[achievements] unknown id ${id}`); return false; }
    if (this.store.has(id)) return false;
    this.store.data.unlocked[id] = Date.now();
    this.store.save();
    this.backend.unlock(steamName(id));
    this.bus.emit('achievement:unlocked', { id, title: def.title, text: def.text });
    this.checkAll();
    return true;
  }

  /** Zähl-Erfolge und die Sammlung prüfen. */
  private checkAll(): void {
    for (const d of ACHIEVEMENTS) {
      if (d.progress && !this.store.has(d.id) && this.store.stat(d.progress.stat) >= d.progress.goal) this.unlock(d.id);
    }
    const others = ACHIEVEMENTS.filter((d) => d.id !== 'everything');
    if (!this.store.has('everything') && others.every((d) => this.store.has(d.id))) this.unlock('everything');
  }

  /** Alles, was lokal schon freigeschaltet ist, an Steam nachmelden (idempotent). */
  syncBackend(): void {
    for (const id of Object.keys(this.store.data.unlocked)) if (BY_ID.has(id)) this.backend.unlock(steamName(id));
    for (const [k, v] of Object.entries(this.store.data.stats)) this.backend.setStat(`STAT_${k.toUpperCase()}`, v);
  }

  list(): ReturnType<AchievementApi['list']> {
    return ACHIEVEMENTS.map((def) => ({
      def,
      unlocked: this.store.has(def.id),
      at: this.store.data.unlocked[def.id] ?? null,
      current: def.progress ? Math.min(def.progress.goal, this.store.stat(def.progress.stat)) : 0,
    }));
  }

  counts(): { unlocked: number; total: number } {
    return { unlocked: ACHIEVEMENTS.filter((d) => this.store.has(d.id)).length, total: ACHIEVEMENTS.length };
  }

  reset(): void { this.store.clear(); }
}

/** Zeilen für Steamworks: Name, Titel, Beschreibung (DE, EN), versteckt. Für die Eintragung im Partnerportal. */
export function steamworksExport(): { apiName: string; hidden: boolean; de: { title: string; text: string }; en: { title: string; text: string } }[] {
  return ACHIEVEMENTS.map((d) => ({
    apiName: steamName(d.id), hidden: !!d.hidden,
    de: { title: d.title.de, text: d.text.de }, en: { title: d.title.en, text: d.text.en },
  }));
}
