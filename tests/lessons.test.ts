import { describe, expect, it } from 'vitest';
import { Lessons, type LessonId, type LessonView } from '../src/guide/lessons';

function setup(known: LessonId[] = []) {
  const flags = new Set<LessonId>(known);
  const l = new Lessons((id) => flags.has(id), (id) => { flags.add(id); });
  const v: LessonView = { dt: 0.1, free: true, yaw: 0, pitch: 0, x: 0, z: 0, dist: 5, act: 1, wayHidden: false, torch: false, pressed: () => false };
  const run = (s: number, patch: (v: LessonView) => void = () => {}): LessonId | null => {
    let r: LessonId | null = null;
    for (let i = 0; i < s * 10; i++) { patch(v); r = l.update(v); }
    return r;
  };
  return { flags, l, v, run };
}

describe('Einweisung', () => {
  it('zeigt erst Umsehen, dann Gehen, und verschwindet nach dem Benutzen', () => {
    const { flags, run } = setup();
    expect(run(1)).toBeNull();
    expect(run(1)).toBe('look');
    expect(run(60)).toBe('look');
    run(1, (v) => { v.yaw += 0.1; });
    expect(flags.has('look')).toBe(true);
    expect(run(2)).toBe('move');
    run(2, (v) => { v.x += 0.1; });
    expect(flags.has('move')).toBe(true);
    expect(run(2)).toBeNull();
  });
  it('bleibt unsichtbar, wenn der Spieler von selbst loslegt', () => {
    const { flags, run } = setup();
    expect(run(1.2, (v) => { v.yaw += 0.1; v.x += 0.12; })).toBeNull();
    expect([...flags]).toEqual(['look', 'move']);
  });
  it('zählt Szenenwechsel nicht als Gehen oder Umsehen', () => {
    const { flags, l, v } = setup();
    l.update(v);
    l.update({ ...v, x: 40, yaw: 3 });
    expect(flags.size).toBe(0);
  });
  it('schweigt, solange eine Aufgabe oder ein Menü läuft', () => {
    const { run } = setup();
    expect(run(2)).toBe('look');
    expect(run(1, (v) => { v.free = false; })).toBeNull();
  });
  it('erklärt Taschenlampe und Weg erst im dunklen Haus und nur kurz', () => {
    const { flags, run, v } = setup(['look', 'move', 'run']);
    expect(run(20, (x) => { x.wayHidden = true; x.torch = true; })).toBeNull();
    v.act = 2;
    expect(run(3)).toBe('torch');
    expect(run(18)).toBe('hint');
    run(1, (x) => { x.pressed = (a) => a === 'hint'; });
    expect([...flags].sort()).toEqual(['hint', 'look', 'move', 'run', 'torch']);
  });
});
