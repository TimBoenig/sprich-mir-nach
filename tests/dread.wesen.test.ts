import { describe, expect, it } from 'vitest';
import { Nachgaenger, NACHGAENGER, Spur, type NachgaengerSicht, type NachgaengerSignal } from '../src/dread/nachgaenger';
import { clearLine } from '../src/dread/sicht';

/** Spieler ist um die Ecke gegangen: erst 6 m nach Osten, dann 5 m nach Süden. */
function corner(): Spur {
  const s = new Spur();
  for (let x = 0; x <= 6; x += 0.1) s.add(x, 0);
  for (let z = 0; z <= 5; z += 0.1) s.add(6, z);
  return s;
}
const view = (o: Partial<NachgaengerSicht> = {}): NachgaengerSicht => ({ player: { x: 6, z: 5 }, seen: false, blinked: false, way: () => 'free', ...o });
function play(n: Nachgaenger, seconds: number, v: NachgaengerSicht | ((t: number) => NachgaengerSicht)) {
  const out: { t: number; s: NachgaengerSignal }[] = [];
  for (let t = 0; t < seconds && !n.done; t += 0.05) { const s = n.update(0.05, typeof v === 'function' ? v(t) : v); if (s) out.push({ t, s }); }
  return out;
}

describe('Spur', () => {
  it('liefert den Weg, nicht die Luftlinie, und beginnt nach einem Sprung neu', () => {
    const s = corner(), p = s.behind(8)!;
    expect(p[0].z).toBe(0);
    expect(p[0].x).toBeLessThan(3.5);
    expect(s.behind(30)).toBeNull();
    s.add(40, 40);
    expect(s.points.length).toBe(1);
  });
});

describe('Nachgänger', () => {
  it('geht nur ungesehen und bleibt dabei auf der Spur (nie quer durch die Wand)', () => {
    const n = new Nachgaenger(corner().behind(8)!, NACHGAENGER[3]);
    const start = { ...n.pos };
    play(n, 2, view({ seen: true }));
    expect(n.pos).toEqual(start);
    for (let t = 0; t < 6; t += 0.05) { n.update(0.05, view()); expect(n.pos.z < 0.36 || n.pos.x > 5.64).toBe(true); }
    expect(n.steps).toBeGreaterThan(5);
  });

  it('langes Ansehen vertreibt ihn', () => {
    const n = new Nachgaenger(corner().behind(8)!, NACHGAENGER[3]);
    const got = play(n, 20, view({ seen: true }));
    expect(got.map((g) => g.s)).toEqual(['gone']);
    expect(got[0].t).toBeCloseTo(NACHGAENGER[3].stare, 0);
  });

  it('ein Lidschlag ist ein Schritt', () => {
    const n = new Nachgaenger(corner().behind(8)!, NACHGAENGER[3]);
    expect(n.update(0.05, view({ seen: true, blinked: true }))).toBe('step');
    expect(n.update(0.05, view({ seen: true }))).toBeNull();
  });

  it('atmet, bevor er berührt; wer sich vorher umdreht, sieht nur sein Gesicht', () => {
    for (const act of [2, 3, 4]) {
      const r = NACHGAENGER[act], end = play(new Nachgaenger(corner().behind(7.5)!, r), 60, view()).filter((g) => g.s !== 'step');
      expect(end.map((g) => g.s)).toEqual(['breath', 'touch']);
      expect(end[1].t - end[0].t).toBeGreaterThanOrEqual(2);
      const n = new Nachgaenger(corner().behind(7.5)!, r);
      const t0 = end[0].t + 1;
      expect(play(n, 60, (t) => view({ seen: t > t0 })).at(-1)!.s).toBe('face');
    }
  });

  it('wer normal weitergeht, wird nicht eingeholt', () => {
    for (const act of [2, 3, 4]) {
      const n = new Nachgaenger(corner().behind(7.5)!, NACHGAENGER[act]);
      const got = play(n, 120, (t) => view({ player: { x: 6, z: 5 + t * 1.9 } }));
      expect(got.some((g) => g.s === 'breath')).toBe(false);
      expect(got.at(-1)!.s).toBe('gone');
    }
  });

  it('Türen halten ihn auf, verbotene Räume beenden die Verfolgung', () => {
    let open = false;
    const n = new Nachgaenger(corner().behind(8)!, NACHGAENGER[3]);
    const got: NachgaengerSignal[] = [];
    for (let t = 0; t < 20 && !n.done; t += 0.05) { const s = n.update(0.05, view({ way: (_a, b) => (!open && b.x > 4 ? 'door' : 'free') })); if (s && s !== 'step') got.push(s); if (s === 'open') open = true; }
    expect(got.slice(0, 3)).toEqual(['knock', 'open', 'breath']);
    const m = new Nachgaenger(corner().behind(8)!, NACHGAENGER[3]);
    expect(play(m, 20, view({ way: (_a, b) => (b.x > 4 ? 'stop' : 'free') })).at(-1)!.s).toBe('gone');
  });
});

describe('Sichtlinie', () => {
  const wall = { minX: 2, maxX: 2.2, minY: 0, maxY: 3, minZ: -5, maxZ: 5 };
  const a = { x: 0, y: 1.6, z: 0 }, b = { x: 5, y: 1.6, z: 0 };
  it('Wände und hohe Möbel verdecken, Tische, Glas und offene Türen nicht', () => {
    expect(clearLine(a, b, [])).toBe(true);
    expect(clearLine(a, b, [wall])).toBe(false);
    expect(clearLine(a, b, [{ ...wall, maxY: 0.9 }])).toBe(true);
    expect(clearLine(a, b, [{ ...wall, tag: 'glass' }])).toBe(true);
    expect(clearLine(a, b, [{ ...wall, enabled: false }])).toBe(true);
    expect(clearLine(a, { x: 1.5, y: 1.6, z: 0 }, [wall])).toBe(true);
  });
});
