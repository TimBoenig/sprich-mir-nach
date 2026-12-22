import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { houseEvents } from '../src/audio/ambience';
import { musicMix } from '../src/audio/music';
import { DRIVING, HEAVY_DOORS, LISTENING, PROP_SOUNDS, ROOM_SOUNDS, occlusion, surfaceOf } from '../src/audio/rooms';
import { Deck } from '../src/audio/samples';
import { scareKinds } from '../src/audio/shocks';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';

const manifest = JSON.parse(readFileSync('public/sound/manifest.json', 'utf8'));
const weight = (list, id) => list.find(([x]) => x === id)?.[1] ?? 0;

describe('Räume klingen', () => {
  const rooms = studioMorgenrot.rooms;
  it('jeder Raum der Welt hat einen eigenen Eintrag, und keiner ist erfunden', () => {
    expect(rooms.map((r) => r.id).filter((id) => !ROOM_SOUNDS[id])).toEqual([]);
    expect(Object.keys(ROOM_SOUNDS).filter((id) => !rooms.some((r) => r.id === id))).toEqual([]);
  });
  it('jeder Bodenbelag hat Schritte', () => {
    expect(surfaceOf('teppich')).toBe('carpet');
    expect(surfaceOf('kies')).toBe('gravel');
    for (const r of rooms) expect(manifest.shots[`steps_${surfaceOf(r.surface ?? 'teppich')}`]?.length).toBeGreaterThan(4);
  });
  it('schwere Türen gibt es wirklich', () => {
    const doors = studioMorgenrot.connections.map((c) => c.id);
    expect([...HEAVY_DOORS].filter((d) => !doors.includes(d))).toEqual([]);
  });
});

describe('Aufnahmen', () => {
  it('Verzeichnis und Dateien passen zusammen', () => {
    const names = [...Object.keys(manifest.shots), ...Object.keys(manifest.loops), ...Object.keys(manifest.scores)].sort();
    expect(readdirSync('public/sound').filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort()).toEqual(names);
  });
  it('alle benutzten Schleifen und Klänge sind da', () => {
    const loops = [...Object.values(ROOM_SOUNDS).flatMap((r) => [r.bed, r.dark ?? r.bed]), ...Object.values(PROP_SOUNDS).map((p) => p.loop), 'lay_dread', 'mus_dread', 'lay_terror', 'mus_chase', 'mus_safe'];
    expect(loops.filter((l) => !manifest.loops[l])).toEqual([]);
    const used = [...readFileSync('src/audio/sfx.ts', 'utf8').matchAll(/\{ s: '([a-z_]+)'/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(30);
    expect(used.filter((s) => !manifest.shots[s])).toEqual([]);
    expect(existsSync('public/sound/mus_safe.mp3')).toBe(true);
  });
  it('keine Variante kommt zweimal hintereinander, alle kommen dran', () => {
    const d = new Deck(4);
    const seq = Array.from({ length: 400 }, () => d.next());
    expect(seq.some((v, i) => i > 0 && v === seq[i - 1])).toBe(false);
    expect(new Set(seq).size).toBe(4);
  });
});

describe('Wände', () => {
  const p = [{ a: 'regie', b: 'empfang', open: true }, { a: 'empfang', b: 'foyer', open: false }];
  it('im selben Raum frei, durch die offene Tür gedämpft, dahinter dumpf', () => {
    expect(occlusion('empfang', 'empfang', p)).toBe(0);
    const open = occlusion('regie', 'empfang', p), shut = occlusion('foyer', 'empfang', p), far = occlusion('archiv', 'empfang', p);
    expect(open).toBeGreaterThan(0);
    expect(shut).toBeGreaterThan(open);
    expect(far).toBeGreaterThan(shut);
  });
  it('ohne bekannten Raum des Spielers wird nichts verschluckt', () => expect(occlusion('regie', null, p)).toBe(0));
});

describe('Haus und Musik', () => {
  it('am Anfang Vögel, später keine; Unheimliches erst mit Spannung', () => {
    const calm = houseEvents(['drinnen', 'holz', 'oben'], 0, { birds: true, listening: false });
    expect(weight(calm, 'bird')).toBeGreaterThan(0);
    for (const id of ['breath', 'scratch', 'laugh', 'upstairs', 'whisper']) expect(weight(calm, id)).toBe(0);
    const late = houseEvents(['drinnen', 'holz', 'oben'], 0.9, { birds: true, listening: false });
    expect(weight(late, 'bird')).toBe(0);
    expect(weight(late, 'upstairs')).toBeGreaterThan(0);
  });
  it('beim Hinhören kommt nichts nah heran und die Musik tritt zurück', () => {
    const l = houseEvents(['keller', 'rohre', 'wasser'], 0.95, { birds: false, listening: true });
    for (const id of ['breath', 'scratch', 'whisper', 'laugh', 'knock']) expect(weight(l, id)).toBe(0);
    const a = musicMix(0.95, { safe: false, driving: true, listening: true }), b = musicMix(0.95, { safe: false, driving: false, listening: false });
    expect(a.chase).toBe(0);
    expect(a.tension + a.terror + a.dread).toBeLessThan((b.tension + b.terror + b.dread) * 0.3);
  });
  it('fröhlicher Anfang nur mit Spieluhr, sicherer Raum nur mit Schlaflied', () => {
    expect(musicMix(0, { safe: false, driving: false, listening: false })).toMatchObject({ dread: 0, tension: 0, terror: 0, chase: 0, safe: 0, box: 1 });
    expect(musicMix(0.7, { safe: true, driving: false, listening: false })).toMatchObject({ dread: 0, tension: 0, terror: 0, chase: 0, box: 0 });
  });
  it('Situationen heißen wie in src/horror/mechanics', () => {
    const ids = readdirSync('src/horror/mechanics').map((f) => readFileSync(`src/horror/mechanics/${f}`, 'utf8').match(/readonly id = '([a-z_]+)'/)?.[1]);
    ids.push('versteck', 'flucht'); // aus src/story/extras
    for (const id of [...LISTENING, ...DRIVING]) expect(ids).toContain(id);
  });
  it('jede Schreckstärke hat mindestens zwei Klänge zum Abwechseln', () => {
    for (const i of [0.4, 0.75, 1]) expect(scareKinds(i).length).toBeGreaterThan(1);
  });
});
