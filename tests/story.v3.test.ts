// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { groundGestalt } from '../src/world/style/gestalten';
import { HeadGesture } from '../src/story/extras/gesture';
import { AFTER, BEFORE, makeRounds } from '../src/story/extras/show';
import { ANOMALIES, nextPass } from '../src/story/extras/morning';
import { callOrder, isTape } from '../src/story/extras/calls';
import { stepTowards } from '../src/story/extras/erase';
import { STORY_ORDER } from '../src/story/extras/foley';
import { OBJECTS, PHASES, ZONES } from '../src/world/game/names';
import { PHASE_ORDER } from '../src/story/extras/order';

/** Kopfbewegung abspielen: f(t) liefert [yaw, pitch], 20 Werte je Sekunde. */
function run(f: (t: number) => [number, number], seconds = 3, swings = 3): string | null {
  const g = new HeadGesture(swings);
  for (let t = 0; t < seconds; t += 0.05) { const r = g.update(...f(t), 0.05); if (r) return r; }
  return null;
}
let seed = 1;
const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe('Nicken und Kopfschütteln', () => {
  it('erkennt Nicken, auch ein einzelnes', () => {
    expect(run((t) => [0, t > 0.5 && t < 1 ? -0.2 : 0])).toBe('nod');
    expect(run((t) => [0.02 * Math.sin(9 * t), 0.18 * Math.sin(7 * t)])).toBe('nod');
  });
  it('erkennt Kopfschütteln', () => {
    expect(run((t) => [0.3 * Math.sin(8 * t), 0.03 * Math.sin(8 * t)])).toBe('shake');
  });
  it('Zittern, schiefe Haltung, langsames Drehen und ein Blick zur Seite zählen nicht', () => {
    expect(run((t) => [0.04 * Math.sin(20 * t), 0.04 * Math.cos(17 * t)], 6)).toBeNull();
    expect(run(() => [0.4, -0.3], 6)).toBeNull();
    expect(run((t) => [0.05 * t, 0.04 * t], 6)).toBeNull();
    expect(run((t) => [t > 1 && t < 2 ? 0.5 : 0, 0], 5)).toBeNull();
  });
  it('im Trockenlauf reicht hin und zurück', () => {
    expect(run((t) => [t > 1 && t < 1.6 ? 0.7 : 0, 0], 4, 2)).toBe('shake');
  });
});

describe('Fassung 3', () => {
  it('Sendung: 7 Runden, erst echt, echt, Falle, danach gemischt, nie zweimal dieselbe Aktion', () => {
    for (let k = 0; k < 50; k++) {
      const r = makeRounds(rnd);
      expect(r).toHaveLength(BEFORE + AFTER);
      expect(r.slice(0, 3).map((x) => x.real)).toEqual([true, true, false]);
      expect(r.filter((x) => !x.real)).toHaveLength(3);
      r.forEach((x, i) => { expect(x.action).toBeGreaterThanOrEqual(0); expect(x.action).toBeLessThan(5); if (i) expect(x.action).not.toBe(r[i - 1].action); });
    }
  });

  it('Morgen: erster Fehler deutlich, höchstens zwei fehlerfreie Durchgänge am Stück, kein Fehler doppelt', () => {
    for (let k = 0; k < 50; k++) {
      const seen = new Set<string>();
      let clean = 0, firstDone = false;
      for (let i = 0; i < 9; i++) {
        const a = nextPass({ seen, clean, firstDone, pool: ANOMALIES, rnd });
        if (!firstDone) { expect(a).not.toBeNull(); expect(a!.subtle).toBeFalsy(); }
        if (a) { expect(seen.has(a.id)).toBe(false); seen.add(a.id); clean = 0; firstDone = true; } else expect(++clean).toBeLessThanOrEqual(2);
      }
    }
  });

  it('Vermittlung: beide Menschen und ein Band, gemischt, niemand ruft zweimal an', () => {
    for (let k = 0; k < 50; k++) {
      const o = callOrder(rnd);
      expect(new Set(o.map((c) => c.id)).size).toBe(3);
      expect(o.filter(isTape)).toHaveLength(1);
      expect(o.filter((c) => !isTape(c)).every((c) => c.flag && c.thanks)).toBe(true);
    }
  });

  it('Ohne Bild: Die Kopie kommt schrittweise näher und bleibt vor dem Spieler stehen', () => {
    let at = { x: 0, z: 0 };
    for (let i = 0; i < 30; i++) { const n = stepTowards(at, { x: 3, z: 4 }, 0.45, 0.65); expect(Math.hypot(n.x - at.x, n.z - at.z)).toBeLessThanOrEqual(0.4501); at = n; }
    expect(Math.hypot(3 - at.x, 4 - at.z)).toBeCloseTo(0.65);
  });

  it('Hörspiel: alle fünf Geräusche genau einmal', () => { expect(new Set(STORY_ORDER).size).toBe(5); });

  it('neue Abschnitte, Objekte und Zonen stehen im Namensvertrag', () => {
    for (const p of ['act2.foley', 'act3.mask', 'act3.show', 'act3.boiler', 'act3.dorm', 'act4.morning', 'act4.margit', 'act3.calls', 'act4.erase', 'act4.corridor']) {
      expect(PHASE_ORDER, p).toContain(p);
      expect(PHASES.map((x) => x.phase), p).toContain(p);
    }
    for (const o of ['erase.1', 'erase.2', 'erase.3', 'foley.script', 'foley.keys', 'foley.stairs', 'foley.gravel', 'foley.thunder', 'foley.door', 'mask.book', 'mask.0388', 'mask.0402', 'mask.0411', 'mask.0415', 'mask.0416', 'mask.0417',
      'show.board', 'show.program', 'boiler.valve1', 'boiler.valve2', 'boiler.valve3', 'boiler.gauge', 'boiler.furnace', 'boiler.tape6', 'boiler.reel1', 'boiler.reel2', 'boiler.reel3',
      'dorm.bed0416', 'dorm.bed0417', 'dorm.file', 'dorm.chair']) expect(o in OBJECTS, o).toBe(true);
    for (const z of ['zone.geraeuschkammer', 'zone.maske', 'zone.sendesaal', 'zone.sendesaal.stage', 'zone.heizungskeller', 'zone.schlafsaal', 'zone.innenhof', 'zone.hall.back']) expect(z in ZONES, z).toBe(true);
  });
});

describe('Figuren in tiefer liegenden Räumen', () => {
  it('stehen auf dem Boden, auch wenn die Welt ihre Lage noch nicht berechnet hat', () => {
    const cellar = new THREE.Group(), root = new THREE.Group(), body = new THREE.Group();
    cellar.position.y = -3;
    body.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.8, 0.4)));
    root.add(body); cellar.add(root);
    root.userData.body = body;
    groundGestalt(root);
    expect(body.position.y).toBeCloseTo(0.9);
  });
});
