/**
 * Save data (localStorage). Three slots (each autosaves at checkpoints) + settings stored separately.
 * No sensor data in here except the numeric calibration baselines. Voice clips are kept next to it (src/story/clipDisk.ts).
 */
import type { EventBus } from './events';
import { isDifficulty, type Difficulty } from './difficulty';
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
  /** Gehört zum Spielstand, nicht zum Gerät: Jede Kassette hat ihren Grad. `settings.difficulty` folgt der gewählten Kassette. */
  difficulty: Difficulty;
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
    difficulty: DEFAULT_SETTINGS.difficulty,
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

export interface SlotInfo {
  slot: number;
  /** false = nothing to continue here. */
  used: boolean;
  act: ActId;
  completeness: number;
  playTime: number;
  updatedAt: number;
  difficulty: Difficulty;
}

export class SaveManager {
  /** Slot 1 keeps the old key, so saves from before the slots stay valid. */
  static readonly KEY = 'horrorgame.save.v1';
  static readonly SLOT_KEY = 'horrorgame.slot.v1';
  static readonly SLOTS = 3;
  static readonly SETTINGS_KEY = 'horrorgame.settings.v1';

  data: SaveData = newSave();
  settings: Settings = { ...DEFAULT_SETTINGS };
  private storage: KeyValueStorage;
  private _slot = 1;

  constructor(private bus: EventBus, storage?: KeyValueStorage) {
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : memoryStorage());
    const s = Number(this.storage.getItem(SaveManager.SLOT_KEY));
    if (Number.isInteger(s) && s >= 1 && s <= SaveManager.SLOTS) this._slot = s;
  }

  get slot(): number { return this._slot; }
  private keyOf(slot: number): string { return slot === 1 ? SaveManager.KEY : `${SaveManager.KEY}.slot${slot}`; }

  slots(): SlotInfo[] {
    return Array.from({ length: SaveManager.SLOTS }, (_, i) => {
      const slot = i + 1;
      const d = this.read(slot);
      return {
        slot, used: !!d?.checkpoint, act: d?.act ?? 'boot',
        completeness: Number(d?.flags.completeness) || 0, playTime: d?.stats.playTime ?? 0, updatedAt: d?.updatedAt ?? 0,
        difficulty: d?.difficulty ?? DEFAULT_SETTINGS.difficulty,
      };
    });
  }

  /** Switch slots. A used slot is loaded; an empty one waits for the new game (reset() keeps the calibration). */
  selectSlot(slot: number): void {
    if (!Number.isInteger(slot) || slot < 1 || slot > SaveManager.SLOTS) return;
    this._slot = slot;
    this.store(SaveManager.SLOT_KEY, slot);
    const d = this.read(slot);
    if (d) { this.data = d; this.adoptDifficulty(d.difficulty); }
  }

  deleteSlot(slot: number): void {
    this.storage.removeItem(this.keyOf(slot));
    // a later write() (e.g. after calibrating) must not bring the deleted run back
    if (slot === this._slot) { const calibration = this.data.calibration; this.data = { ...newSave(), calibration }; }
    this.bus.emit('save:deleted', { slot });
  }

  hasSave(): boolean { return this.storage.getItem(this.keyOf(this._slot)) !== null; }

  private read(slot: number): SaveData | null {
    const raw = this.storage.getItem(this.keyOf(slot));
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (parsed.version !== SAVE_VERSION) { console.warn('[save] version mismatch, starting fresh'); return null; }
      const base = newSave();
      return { ...base, ...parsed, difficulty: isDifficulty(parsed.difficulty) ? parsed.difficulty : base.difficulty, calibration: { ...base.calibration, ...parsed.calibration }, stats: { ...base.stats, ...parsed.stats } };
    } catch (e) {
      console.warn('[save] corrupt save ignored', e);
      return null;
    }
  }

  load(): boolean {
    const s = this.storage.getItem(SaveManager.SETTINGS_KEY);
    if (s) { try { this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(s) }; } catch { /* keep defaults */ } }
    const d = this.read(this._slot);
    if (d) { this.data = d; this.settings.difficulty = d.difficulty; }
    return !!d;
  }

  write(): void {
    this.data.updatedAt = Date.now();
    if (this.store(this.keyOf(this._slot), this.data)) this.bus.emit('save:written', { slot: String(this._slot) });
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
    this.storage.removeItem(this.keyOf(this._slot));
    this.data.difficulty = this.nextDifficulty ?? this.settings.difficulty;
    this.nextDifficulty = null;
    this.adoptDifficulty(this.data.difficulty);
  }

  /**
   * Grad für das nächste neue Spiel. Gilt erst mit reset(): Wer vor dem Start (Kamera, Mikro) wieder umkehrt, hat an seinem
   * alten Spielstand nichts verändert.
   */
  nextDifficulty: Difficulty | null = null;

  private adoptDifficulty(difficulty: Difficulty): void {
    if (difficulty === this.settings.difficulty) return;
    this.settings = { ...this.settings, difficulty };
    this.store(SaveManager.SETTINGS_KEY, this.settings);
    this.bus.emit('settings:change', { settings: this.settings });
  }

  updateSettings(patch: Partial<Settings>): void {
    if (patch.difficulty && patch.difficulty !== this.settings.difficulty) this.changeDifficulty(patch.difficulty);
    this.settings = { ...this.settings, ...patch };
    this.store(SaveManager.SETTINGS_KEY, this.settings);
    this.bus.emit('settings:change', { settings: this.settings });
  }

  /** Mitten im Spiel umgestellt. Auf der Platte ändert sich nur der Grad, der übrige Stand bleibt der vom letzten Speichern. */
  private changeDifficulty(difficulty: Difficulty): void {
    this.data.difficulty = difficulty;
    const stored = this.read(this._slot);
    if (stored) this.store(this.keyOf(this._slot), { ...stored, difficulty });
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
