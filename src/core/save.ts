/**
 * Save data (localStorage). One autosave slot + settings stored separately.
 * Sensor data is NEVER saved except the numeric calibration baselines.
 */
import type { EventBus } from './events';
import { DEFAULT_SETTINGS, type ActId, type CalibrationData, type FlagValue, type Settings } from './types';

export const SAVE_VERSION = 1;

export interface SaveData {
  version: number;
  act: ActId;
  phase: string | null;
  /** Last checkpoint phase id (respawn target). */
  checkpoint: string | null;
  /** Zuletzt begonnener Story-Abschnitt: hier geht es nach Beenden oder Abbruch weiter. */
  resume: string | null;
  flags: Record<string, FlagValue>;
  calibration: CalibrationData;
  stats: { deaths: number; playTime: number; runs: number; resetCellsUsed: number };
  /** Free-form per-module storage: save.data.modules['horror.blind'] = {...}. Must be JSON. */
  modules: Record<string, unknown>;
  updatedAt: number;
}

export interface KeyValueStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function emptyCalibration(): CalibrationData {
  return { micNoiseFloorDb: null, micVoiceDb: null, camBrightness: null, camEyeOpenBaseline: null, camHeadNeutral: null, takenAt: null };
}

export function newSave(): SaveData {
  return {
    version: SAVE_VERSION,
    act: 'boot',
    phase: null,
    checkpoint: null,
    resume: null,
    flags: {},
    calibration: emptyCalibration(),
    stats: { deaths: 0, playTime: 0, runs: 0, resetCellsUsed: 0 },
    modules: {},
    updatedAt: 0,
  };
}

function memoryStorage(): KeyValueStorage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

export class SaveManager {
  static readonly KEY = 'horrorgame.save.v1';
  static readonly SETTINGS_KEY = 'horrorgame.settings.v1';

  data: SaveData = newSave();
  settings: Settings = { ...DEFAULT_SETTINGS };
  private storage: KeyValueStorage;

  constructor(private bus: EventBus, storage?: KeyValueStorage) {
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : memoryStorage());
  }

  hasSave(): boolean { return this.storage.getItem(SaveManager.KEY) !== null; }

  load(): boolean {
    const s = this.storage.getItem(SaveManager.SETTINGS_KEY);
    if (s) { try { this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(s) }; } catch { /* keep defaults */ } }
    const raw = this.storage.getItem(SaveManager.KEY);
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (parsed.version !== SAVE_VERSION) { console.warn('[save] version mismatch, starting fresh'); return false; }
      const base = newSave();
      this.data = { ...base, ...parsed, calibration: { ...base.calibration, ...parsed.calibration }, stats: { ...base.stats, ...parsed.stats } };
      return true;
    } catch (e) {
      console.warn('[save] corrupt save ignored', e);
      return false;
    }
  }

  write(): void {
    this.data.updatedAt = Date.now();
    if (this.store(SaveManager.KEY, this.data)) this.bus.emit('save:written', { slot: 'auto' });
  }

  /** Voller oder gesperrter Speicher darf das Spiel nicht anhalten. */
  private store(key: string, value: unknown): boolean {
    try {
      this.storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn('[save] Speichern fehlgeschlagen', e);
      return false;
    }
  }

  checkpoint(phaseId: string): void {
    this.data.checkpoint = phaseId;
    this.data.resume = phaseId;
    this.write();
  }

  /** Stand zu Beginn eines Abschnitts sichern, ohne den Rücksetzpunkt nach einem Scheitern zu verschieben. */
  autosave(phaseId: string): void {
    this.data.resume = phaseId;
    this.write();
  }

  /** Wipe progress, keep settings and calibration unless full=true. */
  reset(full = false): void {
    const calib = this.data.calibration;
    const runs = this.data.stats.runs;
    this.data = newSave();
    if (!full) this.data.calibration = calib;
    this.data.stats.runs = runs + 1;
    this.storage.removeItem(SaveManager.KEY);
  }

  updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    this.store(SaveManager.SETTINGS_KEY, this.settings);
    this.bus.emit('settings:change', { settings: this.settings });
  }

  setCalibration(patch: Partial<CalibrationData>): void {
    this.data.calibration = { ...this.data.calibration, ...patch, takenAt: Date.now() };
  }
}

/** Story flags, persisted in the save. */
export class Flags {
  constructor(private save: SaveManager, private bus: EventBus) {}
  get<T extends FlagValue = FlagValue>(key: string, fallback?: T): T | undefined {
    const v = this.save.data.flags[key];
    return (v === undefined ? fallback : v) as T | undefined;
  }
  has(key: string): boolean { return key in this.save.data.flags; }
  set(key: string, value: FlagValue = true): void {
    this.save.data.flags[key] = value;
    this.bus.emit('flag:set', { key, value });
  }
  inc(key: string, by = 1): number {
    const v = (Number(this.save.data.flags[key]) || 0) + by;
    this.set(key, v);
    return v;
  }
}
