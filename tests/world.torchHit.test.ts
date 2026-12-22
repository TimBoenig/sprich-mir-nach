import { describe, expect, it } from 'vitest';
import { torchHit } from '../src/world/game/torchHit';
import { makeBox } from '../src/world/core/collision';
import type { RoomDef } from '../src/world/core/defs';

const room = { id: 'r', name: 'r', x: 0, z: 0, w: 4, d: 4, y: -3, h: 2.8, floor: 'carpet', wall: { color: 'mint' } } as RoomDef;
const eye = { x: 2, y: -1.4, z: 2 };
const wall = makeBox(0, -0.1, 4, 0, -3, 0, 'wall');

describe('Streulicht der Taschenlampe', () => {
  it('trifft die Wand und bleibt davor', () => {
    const h = torchHit(eye, { x: 0, y: 0, z: -1 }, [wall], room)!;
    expect(h.z).toBeCloseTo(0.35);
    expect(h.surface).toBe('mint');
  });
  it('trifft Boden und Decke auch in tiefer liegenden Räumen', () => {
    expect(torchHit(eye, { x: 0, y: -1, z: 0 }, [wall], room)).toMatchObject({ surface: 'orange' });
    expect(torchHit(eye, { x: 0, y: 1, z: 0 }, [wall], room)).toMatchObject({ surface: 'white' });
  });
  it('übergeht Quader um die Kamera und meldet Leere', () => {
    const around = makeBox(1, 1, 3, 3, -3, 0);
    expect(torchHit(eye, { x: 0, y: 0, z: 1 }, [around], room)).toBeNull();
  });
});
