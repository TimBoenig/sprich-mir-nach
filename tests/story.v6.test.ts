// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { PACE, Verfolger, type Step } from '../src/story/extras/flucht';
import { DEPARTURE, MAX_LOST, TIMES, clockText } from '../src/story/extras/uhr';
import { Hiding, NOTICE } from '../src/story/extras/versteck';
import { PHASE_ORDER } from '../src/story/extras/order';

const DT = 0.05;
/** Der Spieler läuft geradeaus von z = 0. Rückgabe: Zeit bis zur ersten Berührung oder null. */
function chase(speed: number, o: { looking?: boolean; seconds?: number; head?: number } = {}): number | null {
  const v = new Verfolger({ x: 0, z: -5 }, { x: 0, z: 0 }, o.head ?? 3);
  const player = { x: 0, z: 0 };
  for (let t = 0; t < (o.seconds ?? 20); t += DT) {
    player.z += speed * DT;
    if (v.update(DT, { player, looking: !!o.looking, closed: () => false }) === 'touch') return t;
  }
  return null;
}

describe('Flucht', () => {
  it('wer rennt, entkommt; wer geht oder steht, wird eingeholt', () => {
    expect(chase(3.4)).toBeNull();
    expect(chase(1.9)).not.toBeNull();
    expect(chase(0)).toBeLessThan(chase(1.9)!);
  });
  it('kurzes Stehenbleiben verzeiht es, der Vorsprung bleibt aber knapp', () => {
    const v = new Verfolger({ x: 0, z: -5 }, { x: 0, z: 0 }, 3), player = { x: 0, z: 0 };
    let far = 0, touched = false;
    for (let t = 0; t < 30; t += DT) {
      if (t % 5 > 0.8) player.z += 3.4 * DT;
      touched ||= v.update(DT, { player, looking: false, closed: () => false }) === 'touch';
      if (t > 15) far = Math.max(far, v.gap(player));
    }
    expect(touched).toBe(false);
    expect(far).toBeLessThan(14);
  });
  it('Umsehen macht es schneller', () => { expect(chase(1.9, { looking: true })!).toBeLessThan(chase(1.9)!); expect(PACE.look).toBeGreaterThan(0); });
  it('eine geschlossene Tür hält es einmal auf, dann geht sie auf', () => {
    const v = new Verfolger({ x: 0, z: 0 }, { x: 0, z: 10 }, 0, 2), seen: Step[] = [];
    let shut = true, waited = 0;
    for (let t = 0; t < 8; t += DT) {
      const r = v.update(DT, { player: { x: 0, z: 10 }, looking: false, closed: (a, b) => shut && a.z < 4 && b.z >= 4 });
      if (r !== seen.at(-1)) seen.push(r);
      if (r === 'wait') waited += DT;
      if (r === 'open') shut = false;
    }
    expect(seen.filter((x) => x === 'door')).toHaveLength(1);
    expect(seen).toEqual(expect.arrayContaining(['open', 'touch']));
    expect(waited).toBeGreaterThan(1.5);
  });
  it('nach einer Berührung bekommt der Spieler wieder Vorsprung', () => {
    const v = new Verfolger({ x: 0, z: -5 }, { x: 0, z: 0 }, 0), player = { x: 0, z: 0 };
    while (v.update(DT, { player, looking: false, closed: () => false }) !== 'touch') player.z += DT;
    expect(v.gap(player)).toBeGreaterThan(3.5);
    expect(v.update(DT, { player, looking: false, closed: () => false })).toBe('wait');
  });
});

describe('Uhr', () => {
  it('läuft nur vorwärts und lässt auch mit allen Verlusten Zeit bis zur Abfahrt', () => {
    const times = PHASE_ORDER.filter((p) => TIMES[p] !== undefined).map((p) => TIMES[p]!);
    times.forEach((t, i) => { if (i) expect(t).toBeGreaterThan(times[i - 1]); });
    expect(times.at(-1)! + MAX_LOST).toBeLessThan(DEPARTURE);
  });
  it('schreibt die Zeit aus', () => { expect(clockText(65)).toBe('01:05'); expect(clockText(DEPARTURE)).toBe('06:00'); });
});

describe('Versteck', () => {
  const run = (o: { close: boolean; open: boolean; loud: boolean }, seconds: number): boolean => { const h = new Hiding(); for (let t = 0; t < seconds; t += DT) if (h.update(DT, o)) return true; return false; };
  it('Hinsehen ist erlaubt, solange es weit weg ist', () => { expect(run({ close: false, open: true, loud: false }, 30)).toBe(false); });
  it('vor der Tür verraten offene Augen, Blinzeln nicht', () => {
    expect(run({ close: true, open: true, loud: false }, NOTICE.eyes + 0.2)).toBe(true);
    expect(run({ close: true, open: true, loud: false }, 0.4)).toBe(false);
    expect(run({ close: true, open: false, loud: false }, 30)).toBe(false);
  });
  it('Reden verrät immer', () => { expect(run({ close: false, open: false, loud: true }, NOTICE.voice + 0.2)).toBe(true); });
});
