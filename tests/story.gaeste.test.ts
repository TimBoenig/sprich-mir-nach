import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { Director } from '../src/core/director';
import { EventBus } from '../src/core/events';
import { Flags, SaveManager } from '../src/core/save';
import { Scheduler } from '../src/core/scheduler';
import { alleSehenHer, amAnderenEnde, beifall, erWinkt, gaesteKommen, gaesteRaeumen, hinterDerScheibe, laechelnBleibt, spalierStehen } from '../src/story/extras/gaeste';
import { scene, type Script } from '../src/story/script';

const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

/** Bühne aus lauter Attrappen: Jede Figur merkt sich, was man ihr zuletzt gesagt hat. */
function start(fn: (s: Script) => Promise<void>) {
  const bus = new EventBus(), save = new SaveManager(bus), timers = new Scheduler(), director = new Director();
  const props = new Map<string, any>(), toene: string[] = [], lampen: string[] = [];
  const player = { position: new THREE.Vector3(4.3, 0, 0) };
  bus.on('story:cue', ({ id, data }: any) => {
    const [name, arg] = id.split(':');
    if (name === 'actor.place') {
      const group = new THREE.Group(), z: any = { gesicht: null, geste: '', kopf: 'frei' };
      group.position.set(data.x, 0, data.z); group.rotation.y = THREE.MathUtils.degToRad(data.rot);
      props.set(arg, { group, z, wer: data.params.wer, api: { setFace: (f: unknown) => { z.gesicht = f; }, setGeste: (g: string) => { z.geste = g; }, setHead: () => { z.kopf = 'fest'; }, lookAt: () => { z.kopf = 'spieler'; } } });
    } else if (name === 'actor.hide') { const p = props.get(arg); if (p) p.group.visible = false; }
    else if (name.startsWith('lamp.')) lampen.push(name);
  });
  const world = { prop: (id: string) => props.get(id), room: () => ({ def: { x: 2.8, z: -18.2, w: 3, d: 18 } }), setLamp: () => {}, getObject: () => null };
  const services: any = { worldStage: { world }, world, audio: { play: (id: string) => { toene.push(id); } }, clips: { hasAudio: () => false } };
  const ctx: any = { bus, save, timers, director, player, flags: new Flags(save, bus), settings: {}, time: { get now() { return timers.now; } }, services: { get: (n: string) => services[n], tryGet: (n: string) => services[n] } };
  director.register(scene('test.gaeste', 'act1', {}, fn));
  director.register(scene('test.danach', 'act1', {}, async () => { /* leer */ }));
  director.attach(ctx);
  director.goto('test.gaeste');
  const run = async (sec: number) => { for (let t = 0; t < sec; t += 0.05) { timers.update(0.05); await settle(); } };
  const da = (id: string) => props.get(id)?.group.visible === true;
  const alle = (anfang: string) => [...props].filter(([id]) => id.startsWith(anfang)).map(([, p]) => p);
  return { ctx, player, props, toene, lampen, run, da, alle, director };
}

describe('Die anderen Gäste in Akt 1', () => {
  beforeEach(() => localStorage.clear());

  it('stehen im Beifall und im Wartezimmer nie zweimal, und niemand ist der Mann aus dem Gang', async () => {
    const t = start(async (s) => { gaesteKommen(s); spalierStehen(s); });
    await t.run(0.1);
    for (const wer of [t.alle('gast_wartet'), t.alle('gast_spalier')].map((l) => l.map((p) => p.wer))) { expect(new Set(wer).size).toBe(wer.length); expect(wer).not.toContain('herr'); }
  });

  it('das Lächeln hört nach dem Foto nicht mehr auf', async () => {
    const t = start(async (s) => { gaesteKommen(s); await s.wait(1); laechelnBleibt(s); await s.wait(60); });
    await t.run(0.5);
    expect(t.props.get('gast_laechlerin').z.gesicht).toBeNull();
    await t.run(40);
    expect(t.props.get('gast_laechlerin').z).toMatchObject({ gesicht: 'laecheln', kopf: 'spieler' });
  });

  it('im Wartezimmer drehen sich alle im selben Augenblick um und wieder weg', async () => {
    const t = start(async (s) => { gaesteKommen(s); await alleSehenHer(s, () => s.wait(5)); });
    const zustand = () => new Set(t.alle('gast_wartet').map((p) => p.z.gesicht));
    const folge: string[] = [];
    for (let i = 0; i < 160; i++) { await t.run(0.05); const z = zustand(); expect(z.size).toBe(1); const n = String([...z][0]); if (folge.at(-1) !== n) folge.push(n); }
    expect(folge).toEqual(['null', 'laecheln', 'null']);
  });

  it('Margit steht nur hinter der Scheibe, solange es flüstert, und dabei hört das Band nicht zu', async () => {
    const t = start((s) => hinterDerScheibe(s, () => s.wait(4)));
    await t.run(2);
    expect(t.da('scheibe_margit')).toBe(true);
    expect(t.lampen).toEqual(['lamp.off']);
    await t.run(4);
    expect(t.da('scheibe_margit')).toBe(false);
    expect(t.lampen).toEqual(['lamp.off', 'lamp.on']);
  });

  it('verlässt man die Kabine mittendrin, ist sie trotzdem fort', async () => {
    const t = start((s) => hinterDerScheibe(s, () => s.wait(40)));
    await t.run(2);
    t.director.goto('test.danach');
    await t.run(0.5);
    expect(t.da('scheibe_margit')).toBe(false);
  });

  it('der Mann im Gang wartet, dreht sich um und winkt. Aus der Nähe ist er weg', async () => {
    const t = start(async (s) => { amAnderenEnde(s); await erWinkt(s); await s.wait(60); });
    const herr = () => t.props.get('gast_winkt');
    await t.run(0.8);
    expect(herr().group.rotation.y).toBeCloseTo(Math.PI);
    await t.run(4);
    expect(herr().group.rotation.y).toBeCloseTo(0);
    expect(herr().z).toMatchObject({ gesicht: 'laecheln', geste: 'gruss' });
    expect(t.ctx.flags.get('gast_gesehen')).toBe(true);
    t.player.position.copy(herr().group.position).setZ(herr().group.position.z + 2);
    await t.run(0.5);
    expect(t.da('gast_winkt')).toBe(false);
  });

  it('Beifall beginnt im Gang und endet für alle zugleich, danach ist es still', async () => {
    const t = start(async (s) => { spalierStehen(s); beifall(s); await s.wait(60); });
    t.player.position.set(9, 0, -2);
    await t.run(2);
    expect(t.toene).toEqual([]);
    t.player.position.set(4.3, 0, -3);
    await t.run(2);
    expect(t.toene.length).toBeGreaterThan(16);
    expect(t.alle('gast_spalier').every((p) => p.z.geste === 'klatschen')).toBe(true);
    t.player.position.z = -16.5;
    await t.run(0.1);
    const n = t.toene.length;
    expect(t.alle('gast_spalier').every((p) => p.z.geste === '' && p.z.gesicht === null)).toBe(true);
    await t.run(3);
    expect(t.toene.length).toBe(n);
  });

  it('räumt alle ab', async () => {
    const t = start(async (s) => { gaesteKommen(s); amAnderenEnde(s); spalierStehen(s); gaesteRaeumen(s); });
    await t.run(0.1);
    expect([...t.props.keys()].filter(t.da)).toEqual([]);
  });
});
