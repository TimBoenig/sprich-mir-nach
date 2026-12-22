// @ts-expect-error Die Typen von Node sind im Projekt nicht eingebunden, nur dieser Test liest Dateien.
import { readFileSync } from 'node:fs';
import { Euler, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { leseFigur } from '../src/world/style/figur';
import { abrollen, beinMass, beinStellen, gang, gangbild, standAus, STAND, zyklus, type BeinWinkel, type Fuss } from '../src/world/style/gang';
import { HEILE_POSES, POSES, STANDING_POSES } from '../src/world/style/gestalten';

const lade = (name: string): number[][] => { const b = readFileSync(`public/figur/${name}.bin`); return leseFigur(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer).kopf.joints; };
const winkel = (): BeinWinkel => ({ huefte: new Quaternion(), knie: 0, fuss: new Quaternion() });

/** Rechnet die Winkel zurück: wo landet der Knöchel, und wie liegt der Fuß? */
function vorwaerts(ruhe: number[][], links: boolean, becken: Vector3, dreh: Quaternion, w: BeinWinkel): { p: Vector3; q: Quaternion } {
  const s = links ? 0 : 1, d = (a: number, b: number): Vector3 => new Vector3(ruhe[a][0] - ruhe[b][0], ruhe[a][1] - ruhe[b][1], ruhe[a][2] - ruhe[b][2]);
  const p = becken.clone().add(d(8 + s, 0).applyQuaternion(dreh)), q = dreh.clone().multiply(w.huefte);
  p.add(d(10 + s, 8 + s).applyQuaternion(q));
  q.multiply(new Quaternion().setFromEuler(new Euler(w.knie, 0, 0)));
  p.add(d(18 + s, 10 + s).applyQuaternion(q));
  return { p, q: q.multiply(w.fuss) };
}

describe('Beine und Gang der Figuren', () => {
  for (const name of ['herr', 'dame_leer']) {
    const ruhe = lade(name), mL = beinMass(ruhe, true), mR = beinMass(ruhe, false);

    it(`${name}: Der Fuß landet auf seinem Ziel und liegt flach, auch wenn das Becken schwankt`, () => {
      const w = winkel();
      for (const [x, z, roll] of [[0, 0, 0], [0.05, 0.02, 0.06], [-0.04, -0.03, -0.05]]) {
        const becken = new Vector3(x, ruhe[0][1] - 0.05, z), dreh = new Quaternion().setFromEuler(new Euler(0.04, 0.1, roll));
        const f: Fuss = { x: -0.13, y: mL.knoechel, z: 0.06, nick: 0, gier: -0.1 };
        beinStellen(mL, becken, dreh, f, w);
        const r = vorwaerts(ruhe, true, becken, dreh, w);
        expect(r.p.distanceTo(new Vector3(f.x, f.y, f.z))).toBeLessThan(0.015);
        expect(new Vector3(0, 1, 0).applyQuaternion(r.q).y).toBeGreaterThan(0.999);
        expect(w.knie).toBeGreaterThan(-0.05);
      }
    });

    it(`${name}: Im Stand rutscht kein Fuß, und keiner taucht in den Boden`, () => {
      for (const art of ['gehen', 'schleppen', 'rennen'] as const) {
        const S = zyklus(art, art === 'rennen' ? 3 : 1), b = gangbild(), n = 200;
        let vorher: Fuss | null = null;
        for (let i = 0; i <= n; i++) {
          const phase = i / n;
          gang(art, mL, mR, phase, S, 1, b);
          for (const f of [b.L, b.R]) expect(f.y).toBeGreaterThan(abrollen(mL.knoechel, f.nick) - 0.02);
          if (vorher && phase < STAND[art] - 0.01) expect(Math.abs(b.L.z - vorher.z + S / n)).toBeLessThan(1e-6);
          vorher = { ...b.L };
        }
      }
    });

    it(`${name}: Beide Füße stehen in jeder stehenden Haltung am Boden`, () => {
      const w = winkel(), L: Fuss = { x: 0, y: 0, z: 0, nick: 0, gier: 0 }, R = { ...L };
      for (const p of [...HEILE_POSES, ...STANDING_POSES, 'greifen', 'packen', 'spaehen', 'verbergen']) {
        const h = standAus(POSES[p], ruhe, L, R), becken = new Vector3(0, ruhe[0][1] + h, 0), dreh = new Quaternion();
        for (const [links, m, f] of [[true, mL, L], [false, mR, R]] as const) {
          beinStellen(m, becken, dreh, f, w);
          expect(vorwaerts(ruhe, links, becken, dreh, w).p.distanceTo(new Vector3(f.x, f.y, f.z)), `${p} ${links ? 'links' : 'rechts'}`).toBeLessThan(0.03);
        }
      }
    });
  }
});
