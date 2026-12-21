/**
 * Module discovery. Every area exposes ONE entry file whose default export is a GameModule
 * (or an array of them):
 *   src/sensor/camera/index.ts, src/sensor/mic/index.ts, src/world/index.ts, src/audio/index.ts,
 *   src/horror/index.ts, src/ui/index.ts, src/story/index.ts, ...
 * They are picked up automatically; nothing to register here.
 */
import type { GameModule } from '@core/types';

const found = import.meta.glob<{ default?: GameModule | GameModule[] }>(
  ['./*/index.ts', './sensor/*/index.ts', '!./core/index.ts'],
  { eager: true },
);

export function collectModules(): GameModule[] {
  const out: GameModule[] = [];
  for (const [path, mod] of Object.entries(found)) {
    const d = mod.default;
    if (!d) { console.warn(`[modules] ${path} has no default export`); continue; }
    for (const m of Array.isArray(d) ? d : [d]) {
      if (m && typeof m.init === 'function' && m.id) out.push(m);
      else console.warn(`[modules] ${path} default export is not a GameModule`);
    }
  }
  const ids = new Set<string>();
  for (const m of out) {
    if (ids.has(m.id)) console.warn(`[modules] duplicate module id "${m.id}"`);
    ids.add(m.id);
  }
  return out;
}
