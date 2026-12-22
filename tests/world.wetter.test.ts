import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PHASES } from '../src/world/game/names';
import { CLEAR, DAWN, QUIET, RainView, WEATHER, WeatherClock, flashAt, outerPanes, roofMask, roofed, weatherAt } from '../src/world/game/weather';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { DEFAULT_ROOM_H } from '../src/world/core/defs';
import { LISTENING, ROOM_SOUNDS, rainIn, thunderIn } from '../src/audio/rooms';

const order = PHASES.map((p) => p.phase);

describe('Wetter: Ablauf', () => {
  it('kennt nur echte Abschnitte, in der Reihenfolge der Geschichte', () => {
    const at = WEATHER.map((w) => order.indexOf(w.phase));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    for (const p of order) expect(weatherAt(p, order), p).not.toBeNull();
  });
  it('beginnt freundlich, gewittert nachts, und der falsche Morgen ist trocken', () => {
    expect(weatherAt('act1.start', order)?.after).toBeGreaterThan(20);
    expect(weatherAt('act2.phone', order)?.storm).toBe(1);
    expect(weatherAt('act3.dorm', order)?.rain).toBe(1);
    for (const p of PHASES.filter((x) => x.day && order.indexOf(x.phase) > order.indexOf('act2.blind1'))) expect(weatherAt(p.phase, order)?.rain, p.phase).toBe(0);
    expect(DAWN.rain).toBe(0);
  });
  it('ändert sich langsam, außer beim harten Schnitt', () => {
    const c = new WeatherClock(() => 0.5);
    c.set(CLEAR, { instant: true });
    c.set({ rain: 1, cloud: 1, storm: 0 }, { after: 5 });
    for (let t = 0; t < 4.9; t += 0.1) c.update(0.1);
    expect(c.now.rain).toBe(0);
    c.update(1); c.update(1);
    expect(c.now.rain).toBeGreaterThan(0); expect(c.now.rain).toBeLessThan(0.1);
    for (let t = 0; t < 40; t += 0.1) c.update(0.1);
    expect(c.now.rain).toBe(1); expect(c.wet).toBe(1);
    c.set(DAWN, { instant: true, wet: 1 });
    expect(c.now.rain).toBe(0); expect(c.wet).toBe(1);
    c.set(CLEAR, { instant: true });
    expect(c.wet).toBe(0);
  });
});

describe('Wetter: Blitze', () => {
  const pulses = (soft: boolean): { n: number; top: number } => {
    let n = 0, top = 0, last = 0, low = 0;
    for (let t = 0; t < 2; t += 1 / 120) {
      const v = flashAt(t, soft);
      if (v > last) { if (v - low > 0.1 && last - low <= 0.1) n++; } else low = v;
      top = Math.max(top, v); last = v;
    }
    return { n, top };
  };
  it('höchstens drei Schläge, mit „weniger Lichtblitze“ nur ein sanftes Aufhellen', () => {
    expect(pulses(false).n).toBeLessThanOrEqual(3);
    expect(pulses(true)).toMatchObject({ n: 1 });
    expect(pulses(true).top).toBeLessThanOrEqual(0.3);
    expect(flashAt(3, false)).toBe(0);
  });
  it('mit Abstand zueinander, nie bei Stille und nie ohne Gewitter', () => {
    let seed = 7;
    const c = new WeatherClock(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    c.set({ rain: 1, cloud: 1, storm: 1 }, { instant: true });
    const at: number[] = [];
    for (let t = 0; t < 600; t += 0.05) { const s = c.update(0.05); if (s) { at.push(t); expect(s.delay).toBeGreaterThan(0.2); } }
    expect(at.length).toBeGreaterThan(12);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(9);
    for (let t = 0; t < 200; t += 0.05) expect(c.update(0.05, true)).toBeNull();
    c.set(CLEAR, { instant: true });
    for (let t = 0; t < 200; t += 0.05) expect(c.update(0.05)).toBeNull();
  });
  it('schweigt in denselben Situationen, in denen der Ton zurücktritt', () => { expect([...QUIET].sort()).toEqual([...LISTENING].sort()); });
});

describe('Wetter: im Haus bleibt es trocken', () => {
  it('Regen fällt auf Vorplatz und Innenhof, in keinem Raum mit Dach', () => {
    const mask = roofMask(studioMorgenrot);
    for (const r of studioMorgenrot.rooms) {
      if (!r.open && (r.y ?? 0) + (r.h ?? DEFAULT_ROOM_H) <= 0.3) continue; // Keller: darüber darf es regnen
      for (const [u, v] of [[0.1, 0.1], [0.5, 0.5], [0.9, 0.9]]) expect(roofed(mask, r.x + u * r.w, r.z + v * r.d), r.id).toBe(!r.open);
    }
  });
  it('Tropfen laufen nur an Scheiben nach draußen', () => {
    const p = outerPanes(studioMorgenrot);
    expect(p.length).toBeGreaterThanOrEqual(6);
    for (const g of p) { expect(g.w).toBeGreaterThan(0.5); expect(g.y).toBeGreaterThan(0.5); }
  });
  it('drei Zeichenaufrufe, keine Lichter, bei klarem Wetter aus', () => {
    const v = new RainView(studioMorgenrot), c = new WeatherClock(), cam = new THREE.PerspectiveCamera();
    const lights: unknown[] = []; v.group.traverse((o) => { if ((o as THREE.Light).isLight) lights.push(o); });
    expect(lights).toEqual([]); expect(v.group.children).toHaveLength(3);
    c.set(CLEAR, { instant: true });
    v.update(0.1, c, cam, true, new THREE.Color(), 0);
    expect(v.group.children.some((o) => o.visible)).toBe(false);
    c.set({ rain: 1, cloud: 1, storm: 0 }, { instant: true });
    v.update(0.1, c, cam, true, new THREE.Color(), 0);
    expect(v.group.children.every((o) => o.visible)).toBe(true);
    v.dispose();
  });
});

describe('Wetter: Klang', () => {
  it('draußen offen, drinnen gedämpft, im Keller kaum, in der Kabine nichts', () => {
    const at = (id: string, l = false) => rainIn(ROOM_SOUNDS[id], 1, l);
    expect(at('vorplatz').open).toBeGreaterThan(0.8); expect(at('empfang').open).toBe(0);
    expect(at('empfang').inside).toBeGreaterThan(at('sonnengang').inside);
    expect(at('sonnengang').inside).toBeGreaterThan(at('heizungskeller').inside);
    expect(at('stimmkabine_1')).toEqual({ open: 0, inside: 0 });
    expect(at('vorplatz', true).open).toBeLessThan(at('vorplatz').open * 0.3);
    expect(thunderIn(ROOM_SOUNDS.vorplatz, 0)).toBeGreaterThan(thunderIn(ROOM_SOUNDS.heizungskeller, 0));
  });
});
