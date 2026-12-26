// @ts-expect-error Die Typen von Node sind im Projekt nicht eingebunden, nur dieser Test liest Dateien.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import de from '../docs/story-lines.json';
import en from '../docs/story-lines.en.json';
import { GELENKE, leseFigur } from '../src/world/style/figur';
import { createHand, GRIFFE } from '../src/world/style/haende';
import type { GestaltRig } from '../src/world/style/gestalten';
import { ausweichen, createStand } from '../src/world/style/stehen';
import { createSitz, sitzbein } from '../src/world/style/sitzen';
import { createSchauspiel, satzanfaenge, SPIEL, type Regung, type Rolle } from '../src/world/style/spiel';

const texte = { de: Object.fromEntries((de.lines as { id: string; text: string }[]).map((l) => [l.id, l.text])), en: en.lines as Record<string, string> };

describe('Schauspiel zu den Aufnahmen', () => {
  it('jeder Einsatz hat seinen Satz, auf Deutsch und auf Englisch, und alle kommen der Reihe nach', () => {
    for (const rolle of Object.keys(SPIEL) as Rolle[]) for (const [id, liste] of Object.entries(SPIEL[rolle])) {
      const wann = liste.map((e) => e.satz ?? e.t ?? 0);
      expect([...wann].sort((a, b) => a - b), id).toEqual(wann);
      if (/^[a-z]/.test(id)) { expect(liste.every((e) => e.t !== undefined), id).toBe(true); continue; }
      for (const text of [texte.de[id], texte.en[id]]) {
        expect(text, id).toBeTruthy();
        expect(satzanfaenge(text).length - 1, `${id}: ${text}`).toBeGreaterThan(Math.floor(Math.max(...wann)));
      }
    }
  });

  it('Satzanfänge sind Anteile der Buchstaben', () => {
    expect(satzanfaenge('Ja. … Nein.').map((x) => +x.toFixed(2))).toEqual([0, 0.33, 1]);
    expect(satzanfaenge('')).toEqual([0]);
  });

  it('folgt der Aufnahme, wartet in Pausen, holt beim Überspringen auf und lässt danach los', () => {
    const war: (Regung | null)[] = [], geweint = { n: 0 };
    const s = createSchauspiel('margit', { setSpiel: (r) => { war.push(r); } }, () => { geweint.n++; });
    s.zeile('A4_MAR_04', texte.de.A4_MAR_04);
    expect(war.at(-1)?.blick).toBe('hand');
    s.stelle(0.05); s.update(5);
    expect(war).toHaveLength(1);
    s.stelle(0.3);
    expect(war.at(-1)?.rechts).toBe('wange');
    s.zeile(null);
    expect(war.at(-1)?.links).toBe('herz2');
    expect(geweint.n).toBe(1);
    s.update(1); expect(war.at(-1)).not.toBeNull();
    s.update(3); expect(war.at(-1)).toBeNull();
    // Zeilen, die nicht im Buch stehen, ändern nichts
    const n = war.length; s.zeile('A0_EIN_01', 'Hallo.'); s.stelle(1); expect(war).toHaveLength(n);
  });
});

describe('Hände mit Ziel', () => {
  const ELTERN = [-1, 0, 1, 2, 1, 1, 4, 5, 0, 0, 8, 9, 6, 7, 12, 13, 14, 15, 10, 11];
  for (const name of ['margit', 'morgenroth']) it(`${name}: jeder Griff ist erreichbar, ohne Sprung und ohne kaputte Zahlen`, () => {
    const b = readFileSync(`public/figur/${name}.bin`), form = leseFigur(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), j = form.kopf.joints;
    const bones = GELENKE.map(() => new THREE.Bone());
    ELTERN.forEach((e, i) => { const p = e < 0 ? [0, 0, 0] : j[e]; bones[i].position.set(j[i][0] - p[0], j[i][1] - p[1], j[i][2] - p[2]); if (e >= 0) bones[e].add(bones[i]); });
    const rig = Object.fromEntries(GELENKE.map((g, i) => [g, bones[i]])) as unknown as GestaltRig, spieler = new THREE.Vector3(0, 0.5, 1.4), v = new THREE.Vector3(), alt = new THREE.Vector3();
    for (const links of [true, false]) {
      const hand = createHand(rig, links), s = links ? 'L' : 'R', lauf = (sek: number): void => {
        for (let t = 0; t < sek; t += 1 / 60) {
          for (const g of ['shoulder', 'elbow', 'hand'] as const) rig[`${g}${s}`].quaternion.identity();
          hand.update(1 / 60, t, 0, spieler, form); rig.pelvis.updateMatrixWorld(true); rig[`hand${s}`].getWorldPosition(v);
          expect(Number.isFinite(v.x + v.y + v.z)).toBe(true);
          if (alt.lengthSq()) expect(v.distanceTo(alt), `${s} springt`).toBeLessThan(0.09);
          alt.copy(v);
        }
      };
      alt.set(0, 0, 0);
      for (const g of GRIFFE) {
        hand.nimm(g, 0.5); lauf(2.5);
        const auge = new THREE.Vector3(0, form.kopf.eye, form.kopf.face[2]);
        if (['wange', 'auge', 'mund', 'brille', 'stirn', 'ohr', 'gesicht'].includes(g)) expect(v.distanceTo(auge), g).toBeLessThan(0.26);
        else if (/^ruecken/.test(g)) expect(v.z, g).toBeLessThan(-0.05);
        else if (g !== 'huefte' && g !== 'tasche') expect(v.z, g).toBeGreaterThan(0.05);
        // Jede Hand bleibt auf ihrer Seite oder vor der Mitte
        expect(v.x * (links ? -1 : 1), g).toBeGreaterThan(-0.04);
      }
      hand.nimm(null, 0.4); lauf(3);
      expect(v.y).toBeLessThan(j[GELENKE.indexOf('elbowL')][1]);
    }
  });
});

describe('Sitzen', () => {
  const zufall = (saat: number) => (): number => { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };

  it('der Fuß bleibt am Boden, egal wie weit er vorn steht', () => {
    const hoehe = (vor: number): number => { const b = sitzbein(vor); return Math.cos(b.huefte) + Math.cos(b.huefte + b.knie); };
    for (const vor of [-0.1, 0.1, 0.2, 0.3]) expect(hoehe(vor)).toBeCloseTo(hoehe(0), 2);
  });

  it('Gäste rühren sich alle paar Sekunden, Leere seltener, das Spiegelbild nie von selbst', () => {
    const regt = (wer: string, leer: boolean): { lagen: number; taten: number } => {
      const s = createSitz(wer, leer, zufall(4711)); let lagen = 0, taten = 0, pose = s.pose, spielt = false;
      for (let t = 0; t < 180; t += 1 / 30) {
        if (s.update(1 / 30, leer, false)) taten++;
        if (s.pose !== pose) { lagen++; pose = s.pose; }
        const jetzt = s.tippen + Math.abs(s.reiben) + s.wippen > 0.02;
        if (jetzt && !spielt) taten++;
        spielt = jetzt;
      }
      return { lagen, taten };
    };
    const heil = regt('oma', false), leer = regt('oma', true), kopie = regt('kopie', true);
    expect(heil.lagen).toBeGreaterThan(7); expect(heil.taten).toBeGreaterThan(10);
    expect(leer.lagen).toBeGreaterThan(3); expect(leer.lagen).toBeLessThan(heil.lagen);
    expect(kopie).toEqual({ lagen: 0, taten: 0 });
  });

  it('wer redet oder geführt wird, hat keine eigenen Einfälle', () => {
    const s = createSitz('herr', false, zufall(99)), pose = s.pose;
    for (let t = 0; t < 60; t += 1 / 30) expect(s.update(1 / 30, false, true)).toBeNull();
    expect(s.pose).toBe(pose);
  });
});

describe('Stehen', () => {
  const zufall = (saat: number) => (): number => { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };
  const laufen = (wer: string, hat?: 'becher' | 'heft', gestoert = false) => {
    const s = createStand(wer, zufall(815), hat), griffe = new Set<string>();
    let taten = 0;
    for (let t = 0; t < 180; t += 1 / 30) {
      const tat = s.update(1 / 30, false, gestoert);
      if (tat) { taten++; if ('griff' in tat) griffe.add(tat.griff); }
      for (const g of [s.links, s.rechts]) if (g) griffe.add(g);
    }
    return { lagen: s.lage, taten, griffe, s };
  };

  it('niemand steht lange gleich da', () => {
    for (const wer of ['opa', 'dame', 'student']) { const { lagen, taten, griffe } = laufen(wer); expect(lagen).toBeGreaterThan(5); expect(lagen).toBeLessThan(16); expect(taten).toBeGreaterThan(7); expect(griffe.size).toBeGreaterThan(2); }
  });

  it('Tasse und Heft bleiben in der linken Hand, mit ihnen geschieht auch etwas', () => {
    const tasse = laufen('vertreter', 'becher'), heft = laufen('student', 'heft'), gestoert = laufen('student', 'heft', true);
    expect(tasse.s.links).toBe('becher'); expect(tasse.griffe).toContain('trinken');
    expect(heft.s.liest).toBe(true); expect(heft.griffe).toContain('blaettern');
    expect(gestoert.s.liest).toBe(false); expect(gestoert.griffe).toContain('heftTief');
  });

  it('wer redet oder geführt wird, bleibt bei seiner Haltung', () => {
    const s = createStand('herr', zufall(5));
    for (let t = 0; t < 60; t += 1 / 30) expect(s.update(1 / 30, true, false)).toBeNull();
    expect(s.lage).toBe(0);
  });

  it('weicht nur aus, wenn man ihm zu nahe kommt', () => { expect(ausweichen(2)).toBe(0); expect(ausweichen(0.6)).toBe(1); });
});
