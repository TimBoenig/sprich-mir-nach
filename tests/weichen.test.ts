import { describe, expect, it } from 'vitest';
import { newSave, SaveManager } from '../src/core/save';
import { EventBus } from '../src/core/events';
import { PHASE_ORDER } from '../src/story/extras/order';
import { KNOWN } from '../src/story/extras/regler';
import { AUFTRITTE, MOEGLICH, WEICHEN, ZU_ZWEIT, entschieden } from '../src/weichen/defs';
import { UI, WEICHEN_TEXTE, ZETTEL_TEXTE, type Text } from '../src/weichen/lines';
import { altesStueck, aufWeg, gueltigeSpur, laenge, neuesStueck, Schreiber, type Lage } from '../src/weichen/spur';
import { WeichenStore } from '../src/weichen/store';
import { uebersicht } from '../src/weichen/view';

const kv = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const flags = (f: Record<string, unknown>) => (k: string) => f[k];
const ids = (from: string, to: string, f: Record<string, unknown> = {}) => entschieden(from, to, flags(f)).map((x) => `${x.weiche.id}:${x.weg}`);

describe('Entscheidungen', () => {
  it('jede gehört zu einem Abschnitt, den es gibt, und jeder Text steht auf Deutsch und Englisch', () => {
    expect(new Set(WEICHEN.map((w) => w.id)).size).toBe(Object.keys(WEICHEN_TEXTE).length);
    for (const w of WEICHEN) expect(PHASE_ORDER, w.id).toContain(w.phase);
    const texte: Text[] = [...Object.values(UI), ...Object.values(WEICHEN_TEXTE).flatMap((w) => [w.titel, ...w.wege.flatMap((x) => [x.tat, x.folge, x.wink])]), ...Object.values(ZETTEL_TEXTE).flatMap((z) => Object.values(z))];
    for (const x of texte) {
      expect(x.de.length * x.en.length, x.de).toBeGreaterThan(0);
      expect((x.en.match(/\{\w+\}/g) ?? []).sort()).toEqual((x.de.match(/\{\w+\}/g) ?? []).sort());
      expect(x.de + x.en).not.toMatch(/[–—]/);
    }
  });

  it('liest jede Möglichkeit aus den Schaltern der Geschichte', () => {
    expect(ids('act1.booth', 'act1.light', { no_seventh: false })).toEqual(['siebter:gesagt']);
    expect(ids('act1.booth', 'act1.light', { no_seventh: true })).toEqual(['siebter:geschwiegen']);
    expect(ids('act2.phone', 'act3.calls')).toEqual(['telefon:klingeln']);
    expect(ids('act3.calls', 'act3.tv', { helga: true, taxi: true })).toEqual(['leitung:beide']);
    expect(ids('act3.calls', 'act3.tv')).toEqual(['leitung:keiner']);
    expect(ids('act3.regler', 'act3.blackout', { angst_du: KNOWN })).toEqual(['regler:erkannt']);
    expect(ids('act3.regler', 'act3.blackout', { angst_du: KNOWN + 1 })).toEqual(['regler:fremd']);
    expect(ids('act4.room', 'act4.song', { farewell_given: true })).toEqual(['abschied:gesagt']);
    expect(ids('act4.door', 'ending.a', { letter_taken: true })).toEqual(['brief:genommen']);
  });

  it('nur wer weitergeht, hat entschieden: nicht bei Scheitern, Zurückspulen, Hauptmenü oder 100 %', () => {
    for (const to of ['act3.calls', 'act2.blind1', 'boot.title', 'ending.b']) expect(ids('act3.calls', to, { helga: true })).toEqual([]);
    expect(ids('act4.door', 'ending.b')).toEqual([]);
    expect(ids('act3.boiler', 'act3.dorm')).toEqual([]); // Szene übersprungen, nichts verbrannt
  });
});

describe('Gedächtnis und Band', () => {
  it('sammelt über Durchgänge und übersteht kaputte Daten', () => {
    const s = kv();
    const a = new WeichenStore(s);
    a.merke('bild', 'juna'); a.merke('bild', 'du'); a.merke('bild', 'juna');
    const b = new WeichenStore(s);
    expect(b.mem.gesehen.bild).toEqual(['juna', 'du']);
    expect(b.mem.zuletzt.bild).toBe('juna');
    expect(b.anzahl()).toBe(2);
    s.setItem('sprich.weichen.v1', JSON.stringify({ gesehen: { bild: ['juna', 'quatsch', 3], fremd: ['x'] }, zuletzt: { bild: 'quatsch' } }));
    const c = new WeichenStore(s);
    expect(c.mem).toEqual({ gesehen: { bild: ['juna'] }, zuletzt: {} });
    s.setItem('sprich.weichen.v1', '{kaputt');
    expect(new WeichenStore(s).anzahl()).toBe(0);
    expect(() => new WeichenStore({ ...s, setItem: () => { throw new Error('voll'); } }).merke('bild', 'du')).not.toThrow();
  });

  it('spult an den Beginn einer Entscheidung zurück und behält Enden, Grad und Kalibrierung von heute', () => {
    const s = kv(), st = new WeichenStore(s), d = newSave();
    d.flags = { completeness: 21, has_mask: true }; d.stats.playTime = 100; d.difficulty = 'visit';
    st.nimmAuf(1, 'L1', 'act3.calls', d);
    d.flags.helga = true; // spätere Änderungen gehören nicht aufs Band
    const heute = newSave();
    heute.flags = { completeness: 60, helga: true, endings_seen: 'a' }; heute.stats.playTime = 5000; heute.difficulty = 'full'; heute.calibration.micVoiceDb = -20;
    const z = st.spule(1, 'L1', 'act3.calls', heute)!;
    expect(z.flags).toEqual({ completeness: 21, has_mask: true, endings_seen: 'a' });
    expect([z.act, z.resume, z.checkpoint, z.difficulty, z.stats.playTime, z.calibration.micVoiceDb]).toEqual(['act3', 'act3.calls', 'act3.calls', 'full', 5000, -20]);
    // Fremder Durchgang, fremder Spielstand, fremde Stelle: nichts
    expect(st.spule(1, 'L2', 'act3.calls', heute)).toBeNull();
    expect(st.spule(2, 'L1', 'act3.calls', heute)).toBeNull();
    expect(st.spule(1, 'L1', 'act4.echo', heute)).toBeNull();
    st.nimmAuf(1, 'L2', 'act1.booth', d);
    expect([...st.stellen(1, 'L2')]).toEqual(['act1.booth']);
    // So geladen, wie „Weiterspielen“ es tut
    const save = new SaveManager(new EventBus(), s); save.data = z; save.write(); save.selectSlot(1);
    expect(save.data.resume).toBe('act3.calls');
  });

  it('die Übersicht verrät nichts, was man nicht erreicht hat', () => {
    const st = new WeichenStore(kv()); st.merke('bild', 'juna');
    let gespult = '';
    const n = uebersicht({ lang: 'de', mem: st.mem, enden: 1, stellen: new Set(['act2.darkroom']), spule: (p) => { gespult = p; }, zurueck: () => {} });
    expect(n.textContent).toContain(`1 von ${MOEGLICH}`);
    expect(n.textContent).toContain('Du hast Junas Bild behalten.');
    expect(n.textContent).not.toContain('Margits Bild');
    expect(n.textContent).toContain(WEICHEN_TEXTE.bild.wege[1].wink.de);
    expect(n.textContent).not.toContain('Hallraum');
    const b = [...n.querySelectorAll('button')].find((x) => x.textContent === UI.rewind.de)!;
    b.click(); expect(gespult).toBe('');
    b.click(); expect(gespult).toBe('act2.darkroom');
  });
});

describe('Die erste Aufnahme', () => {
  const raum = { x: 10, z: 20, w: 6, d: 6 };
  const lage = (o: Partial<Lage> = {}): Lage => ({ spieler: { x: 13, z: 25.4 }, frei: (x, z) => x > 10.4 && x < 15.6 && z > 20.4 && z < 25.6, sichtbar: () => true, vorn: () => true, ...o });
  const geh = (punkte: [number, number][]) => { const s = new Schreiber(); s.beginne('act3.tv'); for (const [x, z] of punkte) s.schreib(0.4, x, z); return s.spur['act3.tv']; };

  it('Auftritte liegen vor ihrer Entscheidung, in getrennten Abschnitten', () => {
    const alle = AUFTRITTE.flatMap((a) => a.phasen);
    expect(new Set(alle).size).toBe(alle.length);
    for (const a of AUFTRITTE) {
      const w = WEICHEN.find((x) => x.id === a.vor)!, vor = PHASE_ORDER.indexOf(w.phase as never);
      for (const p of a.phasen) { const i = PHASE_ORDER.indexOf(p as never); expect(i, p).toBeGreaterThanOrEqual(0); expect(i, p).toBeLessThan(vor); }
      for (const k of Object.keys(ZETTEL_TEXTE[a.id])) if (k !== 'sonst') expect(WEICHEN_TEXTE[a.vor].wege.map((x) => x.id), `${a.id}.${k}`).toContain(k);
    }
    expect(AUFTRITTE.length).toBeGreaterThan(ZU_ZWEIT);
  });

  it('schreibt sparsam mit und verwirft Unsinn', () => {
    const s = new Schreiber(); s.beginne('act3.tv');
    for (let i = 0; i < 20000; i++) s.schreib(0.016, 11, 21);
    expect(s.spur['act3.tv'].length).toBe(3); // Stillstand kostet nichts
    for (let i = 0; i < 2000; i++) s.schreib(0.1, 11 + i, 21);
    expect(s.spur['act3.tv'].length).toBeLessThanOrEqual(720);
    expect(gueltigeSpur({ a: [1, 2, 3], b: [1, 2], c: 'x', d: [1, 2, null] })).toEqual({ a: [1, 2, 3] });
  });

  it('geht das alte Stück im selben Raum noch einmal, aber nie durch Möbel oder den Spieler', () => {
    const spur = geh([[2, 2], [9, 20], ...Array.from({ length: 10 }, (_, i): [number, number] => [11 + i * 0.45, 22])]);
    const w = altesStueck(spur, lage())!;
    expect(laenge(w)).toBeGreaterThan(1.6);
    expect(w.every((p) => p.z === 22)).toBe(true);
    expect(altesStueck(spur, lage({ frei: (x) => x > 10.4 && x < 12 }))).toBeNull(); // Schrank im Weg
    expect(altesStueck(spur, lage({ spieler: { x: 13, z: 22.3 } }))?.every((p) => Math.hypot(p.x - 13, p.z - 22.3) >= 1.5) ?? true).toBe(true);
    expect(altesStueck(spur, lage({ sichtbar: () => false }))).toBeNull();
    expect(altesStueck(undefined, lage())).toBeNull();
  });

  it('findet ohne Aufzeichnung einen eigenen Weg im Bild', () => {
    const w = neuesStueck(raum, lage())!;
    expect(laenge(w)).toBeGreaterThan(1.6);
    expect(neuesStueck(raum, lage({ sichtbar: () => false }))).toBeNull();
    expect(aufWeg(w, 0)).toMatchObject({ ...w[0], fertig: false });
    expect(aufWeg(w, 99)).toMatchObject({ ...w[1], fertig: true });
  });
});
