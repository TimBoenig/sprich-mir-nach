import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TechReport, copyText, lowFps } from '../src/core/report';
import { whileMoving } from '../src/core/loading';
import { Director } from '../src/core/director';
import { EventBus } from '../src/core/events';
import { InteractionSystem } from '../src/core/interaction';
import { Flags, SaveManager } from '../src/core/save';
import { Scheduler } from '../src/core/scheduler';
import { scene } from '../src/story/script';

beforeEach(() => localStorage.clear());

describe('Technik-Bericht', () => {
  it('rechnet Bildrate, langsamstes Prozent und Hänger je Abschnitt', () => {
    const r = new TechReport('v1 karte');
    for (let i = 0; i < 1002; i++) r.frame('act1.start', 16, 6, i / 60); // die ersten zwei zählen nicht
    for (let i = 0; i < 97; i++) r.frame('act3.dorm', 20, 9, i / 50);
    for (let i = 0; i < 3; i++) r.frame('act3.dorm', 300, 250, 4);
    const t = r.text(['Grafikkarte: Test'], ['kaputt']);
    expect(t).toContain('act1.start: 63 Bilder/s');
    expect(t).toMatch(/act3\.dorm: 35 Bilder\/s, langsamstes Prozent 5\.0, .*längstes Bild 300 ms/);
    expect(t.indexOf('act3.dorm')).toBeLessThan(t.indexOf('act1.start')); // Langsames zuerst
    expect(t).toContain('act3.dorm nach 4 s: 300 ms (Rechenzeit des Bildes 250 ms)');
    expect(t).toContain('kaputt');
  });
  it('das langsamste Prozent übersieht einen einzelnen Ausreißer', () => {
    const bins = Array.from({ length: 20 }, () => 0); bins[6] = 999; bins[19] = 1;
    expect(lowFps({ n: 1000, bins })).toBeGreaterThan(60);
  });
  it('überlebt das Neuladen, aber nicht eine neue Fassung', () => {
    const a = new TechReport('v1'); a.gap(); for (let i = 0; i < 12; i++) a.frame('x', 16, 5, 0); a.save();
    expect(new TechReport('v1').text([], [])).toContain('x: 63 Bilder/s');
    expect(new TechReport('v2').text([], [])).toContain('Noch keine Bilder gemessen');
    localStorage.setItem('horrorgame.technik.v1', '{"key":"v1","phases":{"x":{}}}');
    expect(new TechReport('v1').text([], [])).toContain('Noch keine Bilder gemessen');
  });
  it('kopiert auch ohne die neue Zwischenablage', async () => {
    const exec = vi.fn(() => true);
    (document as unknown as { execCommand: unknown }).execCommand = exec;
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('gesperrt')) } });
    expect(await copyText('hallo')).toBe(true);
    expect(exec).toHaveBeenCalledWith('copy');
    expect(document.querySelector('textarea')).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('Warten auf Shader', () => {
  it('wartet, solange es vorangeht, und gibt erst bei Stillstand auf', async () => {
    let n = 0;
    expect(await whileMoving(new Promise((r) => setTimeout(r, 120)), () => ++n, 40, 1000, 10)).toBe(true);
    expect(await whileMoving(new Promise(() => {}), () => 3, 40, 1000, 10)).toBe(false);
    expect(await whileMoving(new Promise(() => {}), () => ++n, 40, 90, 10)).toBe(false);
    await expect(whileMoving(Promise.reject(new Error('x')), () => 1, 40, 1000, 10)).rejects.toThrow('x');
  });
});

describe('Gegenstände der Story bleiben greifbar', () => {
  const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
  const setup = () => {
    const bus = new EventBus(), save = new SaveManager(bus), timers = new Scheduler(), director = new Director(), interaction = new InteractionSystem();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 50); camera.updateMatrixWorld(true);
    const make = (x = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.2), new THREE.MeshBasicMaterial()); m.position.set(x, 0, -1.5); m.updateMatrixWorld(true); return m; };
    const w = { object: make() as THREE.Mesh, final: true }, notes: string[] = [];
    let press = false, done = false;
    const ctx: any = {
      bus, save, timers, director, interaction, flags: new Flags(save, bus), render: { camera }, time: { get now() { return timers.now; } },
      player: { view: null, position: new THREE.Vector3(), yaw: 0 }, input: { locked: true, wasPressed: () => press },
      services: { get: (n: string) => (n === 'ui' ? { showPrompt() {} } : { getObject: () => w.object, waypoint: () => ({ final: w.final }) }), tryGet: () => null },
    };
    bus.on('report:note', (e) => notes.push(e.text));
    director.register(scene('test.schild', 'act3', {}, async (s) => { await s.interact('schild', 'Nehmen'); done = true; }));
    director.attach(ctx);
    director.goto('test.schild');
    const step = async (use = false) => { timers.update(0.05); await settle(); press = use; interaction.update(ctx); press = false; timers.update(0.05); await settle(); };
    return { ctx, w, make, step, notes, isDone: () => done };
  };

  it('auch wenn die Welt den Raum neu gebaut hat', async () => {
    const t = setup();
    await t.step();
    t.w.object = t.make(); // Raumvariante: gleicher Name, neues Objekt, das alte ist weg
    await t.step(true);
    expect(t.isDone()).toBe(true);
    expect(t.notes).toEqual([]);
  });
  it('Fangnetz: viermal drücken hilft, wenn nichts im Fadenkreuz liegt', async () => {
    const t = setup();
    await t.step();
    t.w.object.position.x = 1; t.w.object.updateMatrixWorld(true); // steht schräg davor, der Blick geht daneben
    for (let i = 0; i < 3; i++) await t.step(); // Nachgriff (LATE in interaction.ts) ist vorbei
    for (let i = 0; i < 3; i++) await t.step(true);
    expect(t.isDone()).toBe(false);
    await t.step(true);
    expect(t.isDone()).toBe(true);
    expect(t.notes[0]).toContain('test.schild schild');
  });
  it('aber nicht durch die Wand und nicht mit dem Rücken dazu', async () => {
    for (const change of [(t: any) => { t.w.final = false; }, (t: any) => { t.ctx.player.yaw = Math.PI; }]) {
      const t = setup();
      await t.step();
      t.w.object.position.x = 1; t.w.object.updateMatrixWorld(true);
      change(t);
      for (let i = 0; i < 3; i++) await t.step();
      for (let i = 0; i < 8; i++) await t.step(true);
      expect(t.isDone()).toBe(false);
    }
  });
});
