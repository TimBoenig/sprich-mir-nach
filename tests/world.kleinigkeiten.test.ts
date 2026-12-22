// @vitest-environment node
import { describe, expect, it } from 'vitest';
import '../src/world/props';
import { hasProp } from '../src/world/props/registry';
import type { Item } from '../src/world/props/kleinkram';
import type { PropDef } from '../src/world/core/defs';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';

const items = (props: PropDef[] = []): Item[] => props.filter((p) => p.type === 'sammlung').flatMap((p) => p.params!.items as Item[]);

describe('Kleinigkeiten', () => {
  it('jeder Gegenstand hat eine Fabrik und liegt in seinem Raum', () => {
    const bad: string[] = [];
    for (const r of studioMorgenrot.rooms) for (const i of [...items(r.props), ...Object.values(r.variants ?? {}).flatMap((v) => items(v.addProps))]) {
      if (!hasProp(i.type)) bad.push(`${r.id}: ${i.type} unbekannt`);
      if (i.x < -0.01 || i.x > r.w + 0.01 || i.z < -0.01 || i.z > r.d + 0.01) bad.push(`${r.id}: ${i.type} bei ${i.x}/${i.z}`);
    }
    expect(bad).toEqual([]);
  });
  it('die Sonne scheint nicht in dunklen Räumen', () => {
    for (const r of studioMorgenrot.rooms) {
      if (!r.props?.some((p) => p.id === `klein_${r.id}_tag`)) continue;
      for (const [name, v] of Object.entries(r.variants ?? {})) if (v.lightsOn === false) expect(v.removeProps, `${r.id} ${name}`).toContain(`klein_${r.id}_tag`);
    }
  });
});
