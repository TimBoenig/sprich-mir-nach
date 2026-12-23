import { describe, expect, it } from 'vitest';
import { huelle, huelleBei, mundBei, mundfolge, SCHRITT } from '../src/world/style/lippen';

const leer = () => ({ auf: 0, rund: 0, breit: 0 });
/** Mundbild mitten in einem einzelnen Laut. */
const laut = (b: string) => mundBei(mundfolge(b), 0.5, leer());

describe('Mundbilder aus Text', () => {
  it('A ist weit offen, U rund, I breit, M geschlossen', () => {
    expect(laut('a').auf).toBeGreaterThan(0.9);
    expect(laut('u').rund).toBeGreaterThan(0.9);
    expect(laut('i').breit).toBeGreaterThan(0.6);
    expect(laut('m')).toEqual(leer());
  });

  it('Regieanweisungen spricht niemand, „sch“ und Doppellaute sind ein Laut', () => {
    expect(mundfolge('[flüstert] Komm')).toEqual(mundfolge('Komm'));
    expect(mundfolge('sch').length).toBe(2);
    expect(mundfolge('aa').length).toBe(1);
    expect(mundfolge('[seufzt] …')).toEqual([]);
  });

  it('die Zeile füllt genau den Bereich 0 bis 1, davor und danach ist der Mund zu', () => {
    const f = mundfolge('Sprich mir nach.');
    expect(f[f.length - 1].bis).toBeCloseTo(1);
    for (const u of [-0.1, 1, 1.5]) expect(mundBei(f, u, leer())).toEqual(leer());
  });
});

describe('Hüllkurve einer Aufnahme', () => {
  // Eine Sekunde Ton, eine Sekunde Stille, eine Sekunde Ton
  const rate = 8000, ton = Float32Array.from({ length: rate * 3 }, (_, i) => (i >= rate && i < rate * 2 ? 0 : 0.4 * Math.sin(i * 0.4)));
  const h = huelle(ton, rate);
  it('in der Pause ist der Pegel null, und der Text bleibt stehen', () => {
    expect(huelleBei(h, 0.5).pegel).toBeGreaterThan(0.7);
    expect(huelleBei(h, 1.5).pegel).toBeLessThan(0.02);
    expect(huelleBei(h, 1.2).u).toBeCloseTo(0.5, 1);
    expect(huelleBei(h, 1.8).u).toBeCloseTo(0.5, 1);
    expect(huelleBei(h, 3 - 2 * SCHRITT).u).toBeGreaterThan(0.97);
  });
  it('vor dem Anfang und nach dem Ende ist es still', () => {
    expect(huelleBei(h, -1)).toEqual({ u: 0, pegel: 0 });
    expect(huelleBei(h, 9)).toEqual({ u: 1, pegel: 0 });
  });
  it('eine stumme Aufnahme ergibt keinen Unsinn', () => {
    const s = huelle(new Float32Array(rate), rate);
    expect(Array.from(s.weg).every(Number.isFinite)).toBe(true);
    expect(Math.max(...s.pegel)).toBe(0);
  });
});
