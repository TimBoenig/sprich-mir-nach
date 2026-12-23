import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/world/props';
import { World } from '../src/world/World';
import { studioMorgenrot as L } from '../src/world/levels/studioMorgenrot';
import { PHASES } from '../src/world/game/names';
import { musterAufWand } from '../src/haus/muster';
import { freieMuster, GANG_ZU, ohneNordseite, STELLEN, type Umwelt } from '../src/haus/stellen';

const bau = () => {
  const camera = new THREE.PerspectiveCamera(), world = new World({ scene: new THREE.Scene(), camera, def: L });
  const cues: string[] = [], toene: string[] = [];
  let lampe = true;
  const ctx = { bus: { emit: (n: string, e: { id?: string }) => { if (n === 'story:cue') { cues.push(e.id!); lampe = e.id === 'torch:on'; } } } };
  const u = { ctx, world, auge: new THREE.Vector3(), blick: new THREE.Vector3(0, 0, -1), lampe: () => lampe, wellung: () => 0.1, ton: (id: string) => { toene.push(id); }, riss: () => {}, ruhe: () => {} } as unknown as Umwelt;
  /** Spieler samt Kamera in einen Raum stellen und die Welt nachziehen. */
  const steh = (room: string, x: number, z: number, grad = 0): void => {
    world.teleportTo(room, x, z, grad);
    const d = world.room(room)!.def;
    u.auge.set(d.x + x, 1.6, d.z + z); u.blick.set(-Math.sin((grad * Math.PI) / 180), 0, -Math.cos((grad * Math.PI) / 180));
    camera.position.copy(u.auge); camera.rotation.set(0, (grad * Math.PI) / 180, 0); camera.updateMatrixWorld(true);
  };
  return { world, u, steh, cues, toene };
};
const stelle = (id: string) => STELLEN.find((s) => s.id === id)!;
/** Lage aller Requisiten, Sperren und Wandteile eines Raums. */
const abdruck = (w: World, room: string): string => {
  const rt = w.room(room)!;
  return JSON.stringify([
    [...rt.props.values()].map((p) => [p.id, p.group.position.toArray(), p.group.rotation.z, p.group.scale.y, p.colliders.map((c) => c.enabled)]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    rt.lamps.map((l) => [l.fixture?.position.y, l.fixture?.scale.y]),
    rt.group.children.filter((c) => c.name).map((c) => [c.name, c.visible, c.position.y, c.scale.y, ((c as THREE.Mesh).material as THREE.Material | undefined)?.uuid, (c as THREE.Mesh).geometry?.index?.count]),
  ]);
};

describe('Das Haus spricht nach', () => {
  it('jede Stelle gehört zu Abschnitten, die es gibt, und keine zwei zum selben', () => {
    const alle = STELLEN.flatMap((s) => s.phasen);
    for (const p of alle) expect(PHASES.some((x) => x.phase === p), p).toBe(true);
    expect(new Set(alle).size).toBe(alle.length);
  });

  // Je Stelle ein eigener Test: Jede baut die ganze Welt neu, zusammen reißt das auf langsamen Rechnern die Zeitgrenze.
  it.each(STELLEN.map((def) => [def.id, def] as const))('%s lässt sich sofort abbrechen und hinterlässt nichts', (id, def) => {
    const { world, u, steh } = bau(), raeume = ['sonnengang', 'empfang', 'wartezimmer', 'hinterhaus'];
    const vorher = raeume.map((r) => abdruck(world, r));
    const s = def.start(u);
    steh('sonnengang', 1.5, 12.5);
    s.cue?.('door.unlock:tuer_empfang'); s.cue?.('lights.out:all');
    for (let i = 0; i < 12; i++) if (!s.update(0.1)) break;
    s.ende();
    raeume.forEach((r, i) => expect(abdruck(world, r), `${id} in ${r}`).toBe(vorher[i]));
    world.dispose();
  });

  it('Empfang steht kopf, sperrt nicht und steht wieder richtig, sobald man weg ist', () => {
    const { world, u, steh } = bau();
    steh('sendesaal', 5, 4);
    const vorher = abdruck(world, 'empfang'), s = stelle('kopfueber').start(u);
    s.cue!('door.unlock:tuer_empfang');
    expect(abdruck(world, 'empfang')).not.toBe(vorher);
    expect([...world.room('empfang')!.props.values()].flatMap((p) => p.colliders).every((c) => !c.enabled)).toBe(true);
    steh('empfang', 4, 3); expect(s.update(0.1)).toBe(true);
    steh('sonnengang', 1.5, 9, 0); expect(s.update(0.1)).toBe(false);
    expect(abdruck(world, 'empfang')).toBe(vorher);
    world.dispose();
  });

  it('der lange Gang schließt sich, bevor man an seine unsichtbare Wand kommt, und gibt die Lampe zurück', () => {
    const { world, u, steh, cues } = bau();
    steh('sonnengang', 1.5, 14);
    const vorher = abdruck(world, 'sonnengang'), s = stelle('gang').start(u);
    s.cue!('lights.out:all');
    expect(world.prop('haus_gang')).toBeTruthy();
    expect(s.update(0.1)).toBe(true);
    expect(world.door('tuer_abgleich')!.object.visible).toBe(false);
    steh('sonnengang', 1.5, GANG_ZU - 0.1);
    let n = 0; while (s.update(0.05) && n++ < 40);
    expect(n).toBeLessThan(20);
    expect(abdruck(world, 'sonnengang')).toBe(vorher);
    expect(cues).toEqual(['torch:off', 'torch:on']);
    expect(GANG_ZU).toBeGreaterThan(5);
    world.dispose();
  });

  it('nur die Nordseite verschwindet aus Sockel und Leisten', () => {
    const { world } = bau(), rt = world.room('sonnengang')!, geo = (rt.group.children.find((c) => c.name === 'wainscot') as THREE.Mesh).geometry, n = geo.index!.count;
    ohneNordseite(geo, rt.def.z);
    expect(geo.index!.count).toBeLessThan(n);
    expect(geo.index!.count).toBeGreaterThan(n * 0.6);
    world.dispose();
  });

  it('Augen sitzen im Raster der Tapete und verdecken nichts', () => {
    for (const m of musterAufWand(2.8, -12, -2, 1, 2.6, 0)) {
      const reihe = Math.round(m.y / 0.45 - 0.5), z = m.z / 0.45 - (Math.abs(reihe) % 2 ? 0.5 : 0);
      expect(Math.abs(z - Math.round(z))).toBeLessThan(1e-6);
    }
    const { world } = bau(), frei = freieMuster(world, 0.1);
    expect(frei.length).toBeGreaterThan(14);
    expect(frei.length).toBeLessThan(90);
    world.dispose();
  });

  it('Schatten verschwindet durch die Lagertür, auch wenn der Spieler nur stehen bleibt oder ihm nachläuft', () => {
    const { world, u, steh } = bau(), s = stelle('schatten').start(u);
    let n = 0, x = 4.75;
    for (steh('hinterhaus', x, 0.6, 180); s.update(0.05) && n++ < 400; steh('hinterhaus', (x = Math.min(8.2, x + 0.09)), 0.9, -90));
    expect(n).toBeLessThan(200);
    s.ende();
    expect(world.prop('haus_schatten')).toBeUndefined();
    world.dispose();
  });
});
