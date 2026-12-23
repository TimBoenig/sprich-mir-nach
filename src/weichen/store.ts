/**
 * Dauerspeicher der Entscheidungen, eigene Schlüssel in localStorage, damit „Neues Spiel“ sie nicht löscht:
 *  - Gedächtnis (über alle Durchgänge): welche Möglichkeit schon einmal und welche zuletzt gewählt wurde
 *  - Band (je Spielstand): der Spielstand zu Beginn jeder Entscheidung, zum Zurückspulen
 *  - Spur (spur.ts): Wege des laufenden und des zuletzt beendeten Durchgangs
 * Alles nur Zahlen und Schalter der Geschichte, keine Bilder, keine Töne.
 */
import type { SaveData } from '@core';
import { WEICHEN_TEXTE, type WeichenId } from './lines';
import { gueltigeSpur, type Spur } from './spur';

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export const GEDAECHTNIS = 'sprich.weichen.v1';
export const BAND = 'sprich.band.v1';
export const SPUR = 'sprich.spur.v1';

export interface Gedaechtnis { gesehen: Record<string, string[]>; zuletzt: Record<string, string> }
/** Entscheidungen eines Durchgangs (save.data.modules.weichen). `lauf` bindet Band und Spur an ihn. */
export interface Lauf { lauf: string; wege: Record<string, string>; gelesen: string[]; runde: number }

const gueltig = (id: string, weg: unknown): weg is string => typeof weg === 'string' && !!WEICHEN_TEXTE[id as WeichenId]?.wege.some((w) => w.id === weg);

export class WeichenStore {
  mem: Gedaechtnis;
  constructor(private kv: KV | null) { this.mem = this.lade(); }

  private json(key: string): unknown { try { return JSON.parse(this.kv?.getItem(key) ?? 'null'); } catch { return null; } }
  /** Voller oder gesperrter Speicher hält das Spiel nicht an, dann fehlt nur die Bequemlichkeit. */
  private schreib(key: string, v: unknown): boolean { try { this.kv?.setItem(key, JSON.stringify(v)); return true; } catch { return false; } }

  private lade(): Gedaechtnis {
    const r = this.json(GEDAECHTNIS) as Partial<Gedaechtnis> | null, out: Gedaechtnis = { gesehen: {}, zuletzt: {} };
    for (const id of Object.keys(WEICHEN_TEXTE)) {
      const g = r?.gesehen?.[id], z = r?.zuletzt?.[id];
      if (Array.isArray(g)) out.gesehen[id] = [...new Set(g.filter((w) => gueltig(id, w)))];
      if (gueltig(id, z)) out.zuletzt[id] = z;
    }
    return out;
  }

  merke(id: WeichenId, weg: string): void {
    const g = (this.mem.gesehen[id] ??= []);
    if (!g.includes(weg)) g.push(weg);
    this.mem.zuletzt[id] = weg;
    this.schreib(GEDAECHTNIS, this.mem);
  }
  anzahl(): number { return Object.values(this.mem.gesehen).reduce((n, g) => n + g.length, 0); }

  // ---------------------------------------------------------------- Band
  private band(slot: number): { lauf: string; stand: Record<string, SaveData> } | null {
    const b = this.json(`${BAND}.${slot}`) as { lauf?: unknown; stand?: unknown } | null;
    return b && typeof b.lauf === 'string' && b.stand && typeof b.stand === 'object' ? b as { lauf: string; stand: Record<string, SaveData> } : null;
  }
  /** Spielstand zu Beginn eines Abschnitts aufheben. Ein neuer Durchgang überspielt das Band des alten. */
  nimmAuf(slot: number, lauf: string, phase: string, data: SaveData): void {
    const alt = this.band(slot), stand = alt?.lauf === lauf ? alt.stand : {};
    stand[phase] = { ...(JSON.parse(JSON.stringify(data)) as SaveData), act: phase.slice(0, 4) as SaveData['act'], phase, checkpoint: phase, resume: phase };
    this.schreib(`${BAND}.${slot}`, { lauf, stand });
  }
  stellen(slot: number, lauf: string): Set<string> { const b = this.band(slot); return new Set(b?.lauf === lauf ? Object.keys(b.stand) : []); }
  /** Der Spielstand zum Weiterspielen an dieser Stelle. Kalibrierung, Grad und gesehene Enden bleiben von heute. */
  spule(slot: number, lauf: string, phase: string, heute: SaveData): SaveData | null {
    const b = this.band(slot), d = b?.lauf === lauf ? b.stand[phase] : null;
    if (!d) return null;
    const flags = { ...d.flags }, enden = heute.flags.endings_seen;
    if (enden !== undefined) flags.endings_seen = enden;
    return { ...d, flags, difficulty: heute.difficulty, calibration: heute.calibration, stats: { ...d.stats, playTime: Math.max(d.stats.playTime, heute.stats.playTime), deaths: Math.max(d.stats.deaths, heute.stats.deaths) } };
  }

  // ---------------------------------------------------------------- Spur
  /** `neu`: der laufende Durchgang, `erste`: der zuletzt zu Ende gespielte. */
  ladeSpur(art: 'neu' | 'erste', lauf?: string): Spur {
    const r = this.json(`${SPUR}.${art}`) as { lauf?: string; spur?: unknown } | null;
    return r && (lauf === undefined || r.lauf === lauf) ? gueltigeSpur(r.spur) : {};
  }
  schreibSpur(art: 'neu' | 'erste', lauf: string, spur: Spur): void { this.schreib(`${SPUR}.${art}`, { lauf, spur }); }
}
