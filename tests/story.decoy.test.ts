// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { BAND, Listener, NEARER, PATROL, PROBE, REACH, route, TRAP, WAYS, type Room } from '../src/story/extras/decoy';
import { personal, pick, ROUNDS, wrap } from '../src/story/extras/memory';
import { phaseIndex } from '../src/story/extras/order';
import { hasLine } from '../src/story/lines';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';

const all = (): boolean => true;
const run = (l: Listener, seconds: number): void => { for (let t = 0; t < seconds; t += 0.1) l.update(0.1); };

describe('Köder: der Lauscher', () => {
  it('Türen und Stellen dahinter liegen in den Räumen, zu denen sie gehören', () => {
    for (const w of WAYS) {
      const c = studioMorgenrot.connections.find((x) => x.id === w.door)!;
      expect([c.a, c.b].sort()).toEqual([...w.rooms].sort());
      for (const [id, p] of Object.entries(w.into)) {
        const r = studioMorgenrot.rooms.find((x) => x.id === id)!;
        expect(p.x > r.x && p.x < r.x + r.w && p.z > r.z && p.z < r.z + r.d, `${w.door} ${id}`).toBe(true);
      }
    }
  });
  it('findet den Weg nur durch offene Türen', () => {
    expect(route('sonnengang', TRAP, all)).toEqual(['tuer_kabine_1']);
    expect(route('sonnengang', TRAP, (d) => d !== 'tuer_kabine_1')).toEqual(['tuer_regie', 'tuer_kabine_regie']);
    expect(route('sonnengang', TRAP, () => false)).toBeNull();
  });
  it('geht dem Band nach und bleibt, solange es spricht', () => {
    const l = new Listener(all);
    expect(l.hear(TRAP, { x: 0.6, z: -6.9 }, BAND.whisper)).toBe(false); // zu weit weg
    expect(l.hear(TRAP, { x: 0.6, z: -6.9 }, BAND.speech)).toBe(true);
    run(l, 9);
    expect(l.room).toBe(TRAP);
    for (let i = 0; i < 5; i++) { l.hear(TRAP, { x: 0.6, z: -6.9 }, BAND.speech); run(l, 6.5); }
    expect(l.room).toBe(TRAP);
  });
  it('kommt auch nach vielen Berührungen noch zum Band, selbst zu einem geflüsterten', () => {
    const l = new Listener(all);
    l.deaf = 0.4;
    expect(l.hear(TRAP, { x: 0.6, z: -6.9 }, BAND.speech)).toBe(false);
    expect(l.hear(TRAP, { x: 0.6, z: -6.9 }, BAND.speech, true)).toBe(true);
    const far = Math.max(...PATROL.map((p) => Math.hypot(p.x - 0.6, p.z + 6.9)));
    expect((far - BAND.whisper) / NEARER).toBeLessThan(10); // zehnmal abspielen sind gut eine Minute
  });
  it('hört durch geschlossene Kabinentüren nichts und kommt nicht heraus', () => {
    let shut = false;
    const l = new Listener((d) => !(shut && d.startsWith('tuer_kabine')));
    l.hear(TRAP, { x: 0.6, z: -6.9 }, BAND.shout); run(l, 12); shut = true;
    expect(l.hear('sonnengang' as Room, { x: 3.4, z: -7 }, REACH.shout)).toBe(false);
    run(l, 60);
    expect(l.room).toBe(TRAP);
  });
  it('ohne Geräusch geht er im hinteren Gang auf und ab', () => {
    const l = new Listener(all);
    for (let i = 0; i < 300; i++) { run(l, 1); expect(l.room).toBe('sonnengang'); expect(l.at.z).toBeLessThanOrEqual(PATROL[0].z + 0.01); }
  });
  it('horcht dicht vor dem Spieler: Wer stillhält, an dem geht er vorbei', () => {
    const l = new Listener(all), feel = (loud: boolean, s: number, d = 1.2): string[] => { const r: string[] = []; for (let t = 0; t < s; t += 0.05) { const x = l.sense(0.05, d, loud); if (x) r.push(x); } return r; };
    expect(feel(false, PROBE.seconds + 0.2)).toEqual(['start', 'past']);
    expect(feel(false, PROBE.calm - 1)).toEqual([]);
  });
  it('wer dabei einen Laut macht, wird berührt, aber erst nach einer Schrecksekunde', () => {
    const l = new Listener(all);
    expect(l.sense(0.05, 1.2, true)).toBe('start');
    const at = { ...l.at };
    for (let t = 0.1; t < PROBE.grace; t += 0.05) expect(l.sense(0.05, 1.2, true)).toBeNull();
    run(l, 2);
    expect(l.at).toEqual(at);
    expect([l.sense(0.05, 1.2, true), l.sense(0.05, 1.2, true)]).toContain('touch');
  });
  it('wer wegschleicht oder den Raum verlässt, den verliert er', () => {
    const l = new Listener(all);
    l.sense(0.05, 1.2, false);
    expect(l.sense(0.05, Infinity, false)).toBeNull();
    expect(l.listening).toBe(false);
  });
});

describe('Zeugenprobe', () => {
  const flags = { burned: 'NAME', fixed: 'juna', dark_code: '1234' } as Record<string, unknown>;
  it('immer sechs verschiedene Sätze, drei wahr, drei falsch', () => {
    for (const f of [flags, {} as Record<string, unknown>]) for (let n = 0; n < 200; n++) {
      const list = pick((id) => f[id]);
      expect(list).toHaveLength(ROUNDS);
      expect(new Set(list.map((s) => s.id)).size).toBe(ROUNDS);
      expect(list.filter((s) => s.truth)).toHaveLength(ROUNDS / 2);
      for (const s of list) expect(hasLine(s.id), s.id).toBe(true);
    }
  });
  it('eigene Sätze stimmen mit dem Durchlauf überein', () => {
    for (let n = 0; n < 50; n++) {
      const p = Object.fromEntries(personal((id) => flags[id]).map((s) => [s.id, s]));
      expect(p.A4_ZEU_P1.truth).toBe(true);
      expect(p.A4_ZEU_P2.truth).toBe(false);
      expect(p.A4_ZEU_P4.truth).toBe(p.A4_ZEU_P4.vars!.n === 4);
    }
    expect(personal(() => undefined)).toEqual([]);
  });
  it('bricht Sätze für den Bildschirm um, ohne Wörter zu verlieren', () => {
    const t = 'Juna ist vierzig Jahre alt geworden.';
    expect(wrap(t).split('\n').every((l) => l.length <= 15)).toBe(true);
    expect(wrap(t).replace(/\n/g, ' ')).toBe(t);
    expect(wrap('0417\n?')).toBe('0417\n?');
  });
  it('beide Abschnitte stehen an ihrem Platz', () => {
    expect(phaseIndex('act3.decoy')).toBe(phaseIndex('act3.light') + 1);
    expect(phaseIndex('act4.memory')).toBe(phaseIndex('act4.stairs') + 1);
  });
});
