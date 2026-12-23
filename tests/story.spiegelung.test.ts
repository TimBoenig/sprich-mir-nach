import { describe, expect, it } from 'vitest';
import { ABLAUF, Nachbild, nachlauf } from '../src/story/extras/spiegelung';

const film = (zu: (t: number) => boolean, bis: number = ABLAUF.los) => {
  const n = new Nachbild<number>();
  for (let i = 0; i / 12 < bis; i++) n.add({ t: i / 12, zu: zu(i / 12), haltung: { x: 0, y: 0 }, c: i });
  return n;
};

describe('Spiegelbild im toten Fernseher', () => {
  it('folgt erst genau, hängt dann immer weiter nach und springt nie nach vorn', () => {
    expect(nachlauf(ABLAUF.traege - 0.1)).toBe(0);
    let gezeigt = -1;
    for (let t = 0; t < ABLAUF.los; t += 0.05) { const g = t - nachlauf(t); expect(g).toBeGreaterThan(gezeigt); gezeigt = g; }
    expect(nachlauf(ABLAUF.los)).toBeGreaterThan(1.5);
  });

  it('lässt mit geschlossenen Augen los, auch wenn der letzte Lidschlag Sekunden her ist, und schlägt sie dann auf', () => {
    const n = film((t) => t > 5 && t < 5.3);
    expect(n.schlafend()?.zu).toBe(true);
    expect(n.wach()?.zu).toBe(false);
  });

  it('ohne Lidschlag bleibt das letzte Bild stehen, ohne Bilder passiert nichts', () => {
    const n = film(() => false);
    expect(n.schlafend()).toBe(n.bilder.at(-1));
    expect(new Nachbild().schlafend()).toBeUndefined();
    expect(new Nachbild().vor(1, 0)).toBeUndefined();
  });

  it('hält nur wenige Sekunden im Speicher und gibt alte Flächen zurück', () => {
    const n = film(() => false, 30);
    expect(n.bilder.length).toBeLessThanOrEqual(72);
    expect(n.add({ t: 31, zu: false, haltung: { x: 0, y: 0 }, c: -1 })).toBeTypeOf('number');
  });
});
