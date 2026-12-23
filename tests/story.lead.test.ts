import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { Director } from '../src/core/director';
import { EventBus } from '../src/core/events';
import { Flags, SaveManager } from '../src/core/save';
import { Scheduler } from '../src/core/scheduler';
import { scene, type Script } from '../src/story/script';

const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

/** Ein Abschnitt mit einem Ziel bei x = 10. Der Spieler steht am Anfang bei 0. */
function start(fn: (s: Script) => Promise<void>) {
  const bus = new EventBus(), save = new SaveManager(bus), timers = new Scheduler(), director = new Director();
  const target = new THREE.Object3D(); target.position.x = 10; target.updateMatrixWorld();
  const player = { position: new THREE.Vector3() }, goals: string[] = [];
  let current: string | null = null, id = 0;
  bus.on('story:goal', (g) => { if (!g.clear) { id = g.id; current = g.text ?? ''; goals.push(current); } else if (g.id === id) current = null; });
  const ctx: any = { bus, save, timers, director, player, flags: new Flags(save, bus), time: { get now() { return timers.now; } }, services: { get: () => ({ getObject: (n: string) => (n === 'ziel' ? target : null) }) } };
  const log: string[] = [];
  director.register(scene('test.lead', 'act3', {}, async (s) => { await fn(s); log.push('weiter'); }));
  director.attach(ctx);
  director.goto('test.lead');
  const run = async (sec: number) => { for (let t = 0; t < sec; t += 0.1) { timers.update(0.1); await settle(); } };
  return { player, log, goals, run, goal: () => current };
}

describe('Im Gehen zuhören (Script.lead)', () => {
  beforeEach(() => localStorage.clear());

  it('zeigt das Ziel schon beim Reden und wartet danach auf die Ankunft', async () => {
    const t = start((s) => s.lead('ziel', 'Geh hin', () => s.wait(5)));
    await t.run(1);
    expect(t.goal()).toBe('Geh hin');
    await t.run(6);
    expect(t.log).toEqual([]);
    t.player.position.x = 10;
    await t.run(0.5);
    expect(t.log).toEqual(['weiter']);
    expect(t.goal()).toBeNull();
    expect(t.goals).toHaveLength(1);
  });
  it('lässt niemanden vor dem Ende des Gesprächs weiter, nimmt das Ziel bei der Ankunft aber weg', async () => {
    const t = start((s) => s.lead('ziel', 'Geh hin', () => s.wait(5)));
    await t.run(1);
    t.player.position.x = 10;
    await t.run(1);
    expect(t.goal()).toBeNull();
    expect(t.log).toEqual([]);
    await t.run(4);
    expect(t.log).toEqual(['weiter']);
  });
  it('holt zurück, wer angekommen und wieder weggelaufen ist', async () => {
    const t = start((s) => s.lead('ziel', 'Geh hin', () => s.wait(5)));
    t.player.position.x = 10;
    await t.run(1);
    t.player.position.x = 0;
    await t.run(6);
    expect(t.log).toEqual([]);
    expect(t.goal()).toBe('Geh hin');
  });
  it('kündigt nur an, wenn der nächste Schritt das Ankommen übernimmt', async () => {
    const t = start((s) => s.lead('ziel', 'Nimm es', () => s.wait(5), { kind: 'use' }));
    await t.run(1);
    expect(t.goal()).toBe('Nimm es');
    await t.run(5);
    expect(t.log).toEqual(['weiter']);
    expect(t.goal()).toBeNull();
  });
});
