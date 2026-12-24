// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { MaterialRef, RoomDef } from '../src/world/core/defs';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { PALETTE_KEYS } from '../src/world/style/palette';
import { TAPETEN_SCALE } from '../src/world/style/tapeten';
import { MATERIAL_PRESETS } from '../src/world/style/materials';
import { PATTERN_SCALE } from '../src/world/style/textures';

type Spec = { color: string; pattern?: string; patternColor?: string };
const spec = (m: MaterialRef): Spec => (typeof m === 'string' ? (MATERIAL_PRESETS as Record<string, Spec>)[m] : m);
const belag = (r: RoomDef): Spec[] => [r.wall ?? 'wall', r.wainscotMaterial, ...Object.values(r.walls ?? {}).map((w) => w.material)].filter((m): m is MaterialRef => !!m).map(spec);

describe('Wände', () => {
  it('hängt jede Tapete nur an einem Ort', () => {
    const orte = new Map<string, Set<string>>();
    for (const r of studioMorgenrot.rooms) for (const { pattern } of belag(r)) {
      if (pattern && (pattern === 'wallpaper' || pattern in TAPETEN_SCALE)) orte.set(pattern, (orte.get(pattern) ?? new Set()).add(r.id));
    }
    expect([...orte.get('wallpaper')!]).toEqual(['sonnengang']);
    for (const [muster, wo] of orte) expect([muster, wo.size]).toEqual([muster, 1]);
    // Jede gemalte Tapete hängt auch irgendwo
    expect(Object.keys(TAPETEN_SCALE).filter((m) => !orte.has(m))).toEqual([]);
  });
  it('kennt nur Farben und Muster, die es gibt', () => {
    for (const r of studioMorgenrot.rooms) for (const m of belag(r)) {
      if (m.color !== 'fog') expect(Object.keys(PALETTE_KEYS)).toContain(m.color);
      if (m.pattern) expect(Object.keys(PATTERN_SCALE)).toContain(m.pattern);
    }
  });
});
