// @ts-expect-error Die Typen von Node sind im Projekt nicht eingebunden, nur dieser Test liest Dateien.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import de from '../docs/story-lines.json';
import en from '../docs/story-lines.en.json';
import { GELENKE, leseFigur } from '../src/world/style/figur';
import { createHand, GRIFFE } from '../src/world/style/haende';
import type { GestaltRig } from '../src/world/style/gestalten';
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
        else expect(v.z, g).toBeGreaterThan(0.05);
        // Jede Hand bleibt auf ihrer Seite oder vor der Mitte
        expect(v.x * (links ? -1 : 1), g).toBeGreaterThan(-0.04);
      }
      hand.nimm(null, 0.4); lauf(3);
      expect(v.y).toBeLessThan(j[GELENKE.indexOf('elbowL')][1]);
    }
  });
});
