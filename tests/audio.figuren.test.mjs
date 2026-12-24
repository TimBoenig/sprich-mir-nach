import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIGUR_KLANG, naehe, werIst } from '../src/audio/figuren';
import { PROP_SOUNDS, ROOM_SOUNDS } from '../src/audio/rooms';
import { VOR_DEM_SCHLAG } from '../src/audio/score';
import { FIGUR_KLAENGE } from '../src/audio/sfx';
import { SCHLAEGE } from '../src/horror/bogen';
import { studioMorgenrot } from '../src/world/levels/studioMorgenrot';
import { WESEN } from '../src/world/style/figur';

const manifest = JSON.parse(readFileSync('public/sound/manifest.json', 'utf8'));
const story = ['src/story/extras', 'src/story/phases'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`${d}/${f}`, 'utf8'))).join('\n');

describe('Figuren klingen nach sich selbst', () => {
  it('jede wichtige Figur hat ein eigenes Geräusch, keine zwei dasselbe', () => {
    const wichtig = [...WESEN, 'kopie', 'lauscher', 'nachhall', 'margit', 'morgenroth'];
    const eigen = wichtig.map((w) => FIGUR_KLANG[w]?.da);
    expect(eigen.every(Boolean)).toBe(true);
    expect(new Set(eigen).size).toBe(wichtig.length);
  });
  it('jeder gerechnete Klang liegt mit mehreren Varianten bereit und wird benutzt', () => {
    const benutzt = new Set(Object.values(FIGUR_KLANG).flatMap((k) => [...k.schritt.map(([n]) => n), k.atem, k.da]));
    benutzt.add('fig_kopie_zaehne'); // beim Anstarren
    for (const n of FIGUR_KLAENGE) { expect(manifest.shots[n]?.length, n).toBeGreaterThan(2); expect(benutzt.has(n), n).toBe(true); }
  });
  it('erkennt sie an der Requisite', () => {
    expect(werIst('rohling', 'spiegel_nah', { color: 'paper' }, 0.8)).toBe('kopie');
    expect(werIst('rohling', 'x', { wer: 'pfoertner' }, 0.8)).toBe('pfoertner');
    expect(werIst('rohling', 'saal_r_3', {}, 0.1)).toBe('gast');
    expect(werIst('rohling', 'saal_r_3', {}, 0.7)).toBe('gast_leer');
    expect(werIst('rohling', 'margit', { wer: 'margit', zustand: 'heil' }, 0.9)).toBe('margit_heil');
    expect(werIst('nachhall', 'hall_gast', {}, 0.9)).toBe('nachhall');
    expect(werIst('tisch', 't', {}, 0.9)).toBeNull();
  });
  it('um die Kopie wird es stiller, je näher sie steht', () => {
    expect(naehe(7)).toBe(0);
    expect(naehe(1)).toBe(1);
    expect(naehe(2)).toBeGreaterThan(naehe(4));
  });
});

describe('Jeder Raum hat seinen eigenen Klang', () => {
  /** Klingt nur, wenn der Raum die Requisite wirklich hat. */
  const klaenge = (r) => [...(ROOM_SOUNDS[r.id].own ? [ROOM_SOUNDS[r.id].own.loop] : []), ...new Set((r.props ?? []).map((p) => PROP_SOUNDS[p.type]?.loop).filter(Boolean))];
  it('kein Raum ohne, und je Raum etwas, das es in keinem anderen gibt', () => {
    const alle = studioMorgenrot.rooms.map((r) => [r.id, klaenge(r)]);
    // Der Raum hinter dem Glas ist kein Ort, an dem man steht
    const doppelt = alle.filter(([id, k]) => id !== 'abgleich_spiegel' && !k.some((l) => alle.every(([o, m]) => o === id || (id === 'abgleich' && o === 'abgleich_spiegel') || !m.includes(l))));
    expect(doppelt).toEqual([]);
  });
  it('die Quelle steht im Raum, und die Aufnahme ist da', () => {
    for (const r of studioMorgenrot.rooms) {
      const own = ROOM_SOUNDS[r.id].own;
      if (!own) continue;
      expect(manifest.loops[own.loop], own.loop).toBeTruthy();
      if (own.prop) expect((r.props ?? []).some((p) => p.type === own.prop), `${r.id} ${own.prop}`).toBe(true);
    }
  });
});

describe('Stille vor dem Schlag', () => {
  it('gilt für alle sieben, und jeder Anfang kommt in der Story wirklich vor', () => {
    const ohne = Object.keys(SCHLAEGE).filter((id) => !VOR_DEM_SCHLAG[id]);
    expect(ohne).toEqual(['morgen_reisst']); // macht es selbst
    expect(story).toMatch(/cue\('stille:5'\)[\s\S]{0,400}morgen_reisst/);
    for (const [id, s] of Object.entries(VOR_DEM_SCHLAG)) {
      expect(story.includes(`'${s.ab}'`), `${id}: ${s.ab}`).toBe(true);
      expect(story.includes(`'${s.phase}'`), s.phase).toBe(true);
    }
  });
});
