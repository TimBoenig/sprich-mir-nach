/**
 * Anbindung an Steam (Steamworks). Das Spiel läuft im Browser, später als Desktop-Programm (Electron/Tauri).
 * Der Desktop-Rahmen setzt vor dem Start `window.steamBridge` (Preload-Skript, z. B. mit steamworks.js:
 * `client.achievement.activate(name)`). Ohne Bridge arbeitet das Spiel nur lokal; beim nächsten Start mit
 * Bridge werden alle lokal freigeschalteten Erfolge nachgemeldet (system.ts → syncBackend).
 */
export interface SteamBridge {
  /** Erfolg auf Steam freischalten. Darf mehrfach für denselben Erfolg gerufen werden. */
  activateAchievement(apiName: string): boolean | Promise<boolean>;
  /** Zählung (Steam-Stat) setzen, zum Beispiel für Fortschrittsbalken. */
  setStat?(apiName: string, value: number): void | Promise<void>;
  /** Zählungen und Erfolge an Steam senden (nach einer Reihe von Änderungen). */
  storeStats?(): void | Promise<void>;
}

declare global { interface Window { steamBridge?: SteamBridge } }

export interface AchievementBackend {
  readonly name: string;
  unlock(apiName: string): void;
  setStat(apiName: string, value: number): void;
}

export const localBackend: AchievementBackend = { name: 'local', unlock() {}, setStat() {} };

export function createSteamBackend(bridge: SteamBridge): AchievementBackend {
  const guard = (p: unknown): void => { if (p && typeof (p as Promise<unknown>).catch === 'function') (p as Promise<unknown>).catch((e) => console.warn('[achievements] steam', e)); };
  return {
    name: 'steam',
    unlock(apiName) { try { guard(bridge.activateAchievement(apiName)); guard(bridge.storeStats?.()); } catch (e) { console.warn('[achievements] steam', e); } },
    setStat(apiName, value) { try { guard(bridge.setStat?.(apiName, value)); } catch (e) { console.warn('[achievements] steam', e); } },
  };
}

/** Steam, wenn der Desktop-Rahmen eine Bridge liefert, sonst nur lokal. */
export function detectBackend(): AchievementBackend {
  const bridge = typeof window !== 'undefined' ? window.steamBridge : undefined;
  return bridge ? createSteamBackend(bridge) : localBackend;
}
