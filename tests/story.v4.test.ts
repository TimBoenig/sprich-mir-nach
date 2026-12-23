// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { line } from '../src/story/lines';
import { FLOOR, floorFor, lowAtDoor } from '../src/story/extras/floor';
import { PHASE_ORDER, phaseIndex } from '../src/story/extras/order';
import { FORGED, REAL } from '../src/story/extras/folder';
import { FUNDE } from '../src/story/extras/mappe';
import { STEAL_FIRST, STEAL_SECOND } from '../src/horror/mechanics/exitDoor';
import { tuningFor } from '../src/horror/tuning';
import { DreadPlanner, AUFTRITTE } from '../src/dread/planner';
import { OBJECTS, PHASES, ZONES } from '../src/world/game/names';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { Completeness } from '../src/core/completeness';
import { EventBus } from '../src/core/events';

const text = (id: string): string => line(id).text;

describe('Untergrenze der Vollständigkeit', () => {
  it('steigt in Spielreihenfolge und ist in Akt 1 null', () => {
    expect(floorFor('act1.booth', 'donation')).toBe(0);
    const values = PHASE_ORDER.map((p) => floorFor(p, 'donation')!);
    for (let i = 1; i < values.length; i++) expect(values[i]).toBeGreaterThanOrEqual(values[i - 1]);
    for (const [p, v] of FLOOR) expect(floorFor(p, 'donation')).toBe(v);
    expect(floorFor('ending.a', 'donation')).toBeNull();
  });
  it('„Besuch“ ist milder, „Vollabgleich“ strenger', () => {
    expect(floorFor('act4.door', 'visit')!).toBeLessThan(floorFor('act4.door', 'donation')!);
    expect(floorFor('act4.door', 'full')!).toBeGreaterThan(floorFor('act4.door', 'donation')!);
  });
  it('wer fast nichts gibt, behält an der Tür beide Grimassen', () => {
    for (const d of ['visit', 'donation', 'full'] as const) expect(lowAtDoor(d)).toBeLessThan(STEAL_FIRST);
    expect(STEAL_SECOND).toBeGreaterThan(STEAL_FIRST);
  });
  it('Löschen geht nie darunter', () => {
    const store = new Map<string, unknown>();
    const flags = { get: (k: string, d?: unknown) => store.get(k) ?? d, set: (k: string, v: unknown) => { store.set(k, v); } };
    const c = new Completeness(flags as never, new EventBus() as never, () => ({ difficulty: 'donation' }) as never, () => 0);
    c.set(4); c.setFloor(18);
    expect(c.value).toBe(18);
    c.give('give.looked', 5); c.erase(50);
    expect(c.value).toBe(18);
  });
});

describe('Die Mappe lügt', () => {
  it('jede echte und jede falsche Notiz hat einen Text, nichts kommt doppelt vor', () => {
    const ids = [...FORGED, ...REAL, 'F4'];
    for (const id of ids) expect(text(`NOTIZ_${id}`), id).not.toBe('');
    expect(new Set(ids.map((id) => text(`NOTIZ_${id}`))).size).toBe(ids.length);
  });
  it('Karteikarte 0418 ist ein Fundstück', () => expect(FUNDE).toContain('18'));
});

describe('Junas Regel zum Summen', () => {
  it('beide Melodien fallen: Erkennungszeichen ist der schiefe, zu tiefe letzte Ton', () => {
    for (const id of ['A4_REG_02', 'A4_JUN_05']) expect(text(id)).not.toMatch(/bleibt oben/);
  });
});

describe('Dein Platz', () => {
  it('Abschnitt, Raum, Tür und Zonen passen zusammen', () => {
    expect(phaseIndex('act4.place')).toBeGreaterThan(phaseIndex('act4.song'));
    expect(phaseIndex('act4.place')).toBeLessThan(phaseIndex('act4.return'));
    expect(PHASES.find((p) => p.phase === 'act4.place')?.unlock).toContain('tuer_platz');
    const room = studioMorgenrot.rooms.find((r) => r.id === 'kulisse_0417')!;
    const ids = (room.props ?? []).map((p) => p.id);
    for (const o of ['place.desk', 'place.screen', 'place.monitor']) expect(ids).toContain(OBJECTS[o].slice(5));
    for (const z of ['zone.place', 'zone.place.desk']) expect(ZONES[z].room).toBe('kulisse_0417');
    expect(studioMorgenrot.connections.find((c) => c.id === 'tuer_platz')?.door?.locked).toBe(true);
  });
  it('überschneidet sich mit keinem Raum auf derselben Etage', () => {
    const a = studioMorgenrot.rooms.find((r) => r.id === 'kulisse_0417')!;
    const hit = studioMorgenrot.rooms.filter((b) => b !== a && (b.y ?? 0) < (a.y ?? 0) + (a.h ?? 3) && (b.y ?? 0) + (b.h ?? 3) > (a.y ?? 0)
      && a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d).map((r) => r.id);
    expect(hit).toEqual([]);
  });
});

describe('Strenge der Mechaniken', () => {
  it('wird von Akt zu Akt strenger', () => {
    const [a, b, c] = (['act2', 'act3', 'act4'] as const).map((x) => tuningFor(x, 'donation'));
    for (const k of ['marginDb', 'lookGraceS', 'smileGraceS', 'blinkAllowance'] as const) { expect(b[k]).toBeLessThan(a[k]); expect(c[k]).toBeLessThan(b[k]); }
    expect(c.exitS).toBeLessThan(a.exitS);
  });
  it('„Besuch“ ist nie strenger als „Spende“, „Vollabgleich“ nie milder', () => {
    for (const act of ['act2', 'act3', 'act4'] as const) for (const k of ['marginDb', 'lookGraceS', 'smileGraceS', 'blinkAllowance', 'exitS'] as const) {
      expect(tuningFor(act, 'visit')[k]).toBeGreaterThanOrEqual(tuningFor(act, 'donation')[k]);
      expect(tuningFor(act, 'full')[k]).toBeLessThanOrEqual(tuningFor(act, 'donation')[k]);
    }
  });
});

describe('Das blasse Andenken', () => {
  it('kommt erst ab Akt 3 und nur, wenn die Regel bekannt ist', () => {
    const nach = (p: string) => (PHASE_ORDER as readonly string[]).indexOf(p);
    for (const a of AUFTRITTE.filter((x) => x.ids.includes('pale'))) expect(nach(a.von)).toBeGreaterThan(nach('act3.booth2'));
    const p = new DreadPlanner(() => 0.99), seen = new Set<string>();
    for (let t = 0; t < 3000; t++) { const id = p.update(1, { act: 3, phase: 'act3.regler', busy: false, safe: false, dark: true }, (h) => h !== 'pale'); if (id) seen.add(id); }
    expect(seen.has('pale')).toBe(false);
  });
});
