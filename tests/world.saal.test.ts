import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { World } from '../src/world/World';
import '../src/world/props';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';
import { MIKRO, PUBLIKUM, REIHEN, SCHWELLWERKE, SITZE, SPIELERPLATZ, sendesaal } from '../src/world/levels/sendesaal';
import { LAUFZEIT, TRICHTER_Y } from '../src/world/props/orgel';
import { SEATS } from '../src/story/extras/show';

function saal(): { w: World; ruf: (id: string, fn: string, ...a: unknown[]) => unknown; lauf: (s: number) => void } {
  const w = new World({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), def: L });
  w.teleportTo('sendesaal', 2.6, 4.6, -90);
  return { w, ruf: (id, fn, ...a) => (w.prop(id)!.api[fn] as (...x: unknown[]) => unknown)(...a), lauf: (s) => { for (let i = 0; i < s * 20; i++) w.update(0.05); } };
}

describe('Sendesaal', () => {
  it('spricht der Spieler, gehen die Wände auf und danach langsam wieder zu', () => {
    const { w, ruf, lauf } = saal(), id = SCHWELLWERKE[0].id;
    lauf(1); expect(ruf(id, 'offen')).toBe(0);
    ruf(id, 'setLevel', 0.6); lauf(1.5); expect(ruf(id, 'offen') as number).toBeGreaterThan(0.4);
    ruf(id, 'setLevel', 0); lauf(0.4); expect(ruf(id, 'offen') as number).toBeGreaterThan(0.1);
    lauf(8); expect(ruf(id, 'offen') as number).toBeLessThan(0.01);
    w.dispose();
  });

  it('wer hinter der Wand steht, wechselt nie, solange sie offen ist', () => {
    const { w, ruf, lauf } = saal(), id = SCHWELLWERKE[1].id;
    const tiefe = w.prop(id)!.group.getObjectByName('tiefe') as THREE.Mesh, voll = (): number => (tiefe.material as THREE.ShaderMaterial).uniforms.uVoll.value as number;
    ruf(id, 'setZwang', 1); lauf(2); ruf(id, 'setBesetzt', true); lauf(1); expect(voll()).toBe(0);
    ruf(id, 'setZwang', 0); lauf(6); expect(voll()).toBe(1);
    w.dispose();
  });

  it('jeder Gast hat eine Pfeife, sie bleibt rot, bis alles zurückgestellt wird', () => {
    const { w, ruf, lauf } = saal();
    expect(PUBLIKUM.length).toBe(SEATS);
    ruf('saal_pfeifen', 'gast', 3); ruf('saal_pfeifen', 'gast', 3); lauf(LAUFZEIT + 1); expect(ruf('saal_pfeifen', 'rot')).toBe(1);
    ruf('saal_pfeifen', 'still'); expect(ruf('saal_pfeifen', 'rot')).toBe(0);
    w.dispose();
  });

  it('kein Schalltrichter hängt zwischen dem reservierten Platz und der Leinwand', () => {
    const auge = { x: REIHEN[SPIELERPLATZ[0]], y: 1.2 }, wand = sendesaal.props!.find((p) => p.id === 'saal_leinwand')!, oben = wand.y! - 0.12;
    REIHEN.forEach((x, r) => { if (x < auge.x) expect(TRICHTER_Y[r], `Reihe ${r}`).toBeGreaterThan(auge.y + ((oben - auge.y) * (auge.x - x + 0.3)) / (auge.x - wand.x)); });
  });

  it('auf der Bühne bleibt Platz zwischen Orgelbank und Mikrofon', () => {
    const { w } = saal(), im = w.colliders().filter((c) => c.tag === 'prop' && c.maxY > 0.6 && c.minX < sendesaal.x + MIKRO.x - 0.25 && c.maxX > sendesaal.x + MIKRO.x - 0.6 && c.minZ < sendesaal.z + MIKRO.z + 0.3 && c.maxZ > sendesaal.z + MIKRO.z - 0.3);
    expect(im.map((c) => c.owner)).toEqual([]);
    expect(SITZE.length).toBe(8);
    w.dispose();
  });
});
