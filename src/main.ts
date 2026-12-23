import './platform/demo-boot'; // zuerst: eigener Speicher für die Demo
import './i18n/boot'; // dann die Sprache, bevor Module Texte bauen
import { Game } from '@core/game';
import { showStartFailure } from '@core/crash';
import { collectModules } from './modules';

// Sandboxed frames (e.g. the claude.ai preview) may throw on localStorage access: fall back to memory.
try { void window.localStorage.length; } catch {
  const m = new Map<string, string>();
  const mem = {
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
  try { Object.defineProperty(window, 'localStorage', { value: mem, configurable: true }); } catch { /* keep going */ }
}

try {
  const game = new Game({
    container: document.getElementById('game')!,
    uiRoot: document.getElementById('ui-root')!,
    modules: collectModules(),
    params: new URLSearchParams(location.search),
  });
  game.start().catch(showStartFailure);
} catch (e) {
  showStartFailure(e);
}
