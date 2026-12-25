/** Der Spieler merkt sofort, ob etwas geklappt hat (nach dem ersten fremden Spieltest, 25.12.2026). */
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/events';
import { InteractionSystem, type Interactable } from '../src/core/interaction';
import { BlindPhase, EraseTape } from '../src/horror';
import coach from '../src/sensor/coach';
import { judge, repeat, STORY_ORDER } from '../src/story/extras/foley';
import { doneSign, Script } from '../src/story/script';
import { Sim } from './horror.sim';

const closed = { eyesClosed: 0.95 };
const settle = async (): Promise<void> => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

describe('Zeichen am Ende einer Sensor-Aufgabe', () => {
  it('nur ein klarer Erfolg gibt ein Zeichen', () => {
    expect([true, 'passed', { ok: true }].map(doneSign)).toEqual(['ok', 'ok', 'ok']);
    expect([doneSign('nod'), doneSign('shake')]).toEqual(['nod', 'shake']);
    expect([false, undefined, null, 'failed', { ok: false }, 3].map(doneSign)).toEqual(Array(6).fill(undefined));
  });

  const task = async (r: unknown, o: object): Promise<unknown> => {
    const got: any[] = [];
    const s = new Script({ bus: { emit: (_: string, g: unknown) => got.push(g) }, time: { now: 0 }, director: { current: 'x' }, input: { wasKeyPressed: () => false, wasPressed: () => false } } as any, 'x');
    await s.task('t', async () => r, o);
    return got.at(-1).done;
  };
  it('kein Zeichen beim Blinzeln, das verliert, bei noSign und ohne Sensor', async () => {
    expect(await task(true, { kind: 'do', sense: 'smile' })).toBe('ok');
    expect(await task(true, { kind: 'do', sense: 'noBlink' })).toBeUndefined();
    expect(await task(true, { kind: 'do', sense: 'smile', noSign: true })).toBeUndefined();
    expect(await task(true, { kind: 'do' })).toBeUndefined();
  });

  describe('Anzeige', () => {
    beforeEach(() => { document.body.innerHTML = ''; });
    const start = () => {
      const bus = new EventBus(), time = { realNow: 0 }, played: string[] = [];
      const cam = { faceVisible: true, eyesClosed: true, smiling: false, smile: 0, head: { yaw: 0 } };
      coach.init({ bus, time, sensors: { camera: cam, mic: { level: 0 }, cameraLive: false, mode: 'mock' }, settings: {}, input: { label: () => 'E', device: 'kb' }, director: { current: 'act2.x', act: 'act2' },
        services: { tryGet: (id: string) => (id === 'audio' ? { play: (x: string) => played.push(x) } : null) } } as any);
      const run = (s: number) => { for (let i = 0; i < s * 20; i++) { time.realNow += 0.05; (coach.lateUpdate as (dt: number) => void)(0.05); } };
      const box = document.querySelector('.coach')!;
      return { bus, played, run, box, goal: (id: number, sense: string) => bus.emit('story:goal', { id, kind: 'do', sense, text: 'x' } as never), end: (id: number, done?: string) => bus.emit('story:goal', { id, clear: true, done } as never) };
    };
    it('„Geschafft“ steht kurz da und geht dann weg', () => {
      const w = start();
      w.goal(1, 'smile'); w.run(1); w.end(1, 'ok'); w.run(0.5);
      expect(w.box.classList.contains('on')).toBe(true);
      expect(w.box.querySelector('.c-status')!.textContent).toBe('Geschafft');
      expect(w.played).toEqual([]);
      w.run(1.5);
      expect(w.box.classList.contains('on')).toBe(false);
    });
    it('mit geschlossenen Augen klingt es, ohne Erfolg nicht', () => {
      const w = start();
      w.goal(1, 'eyes'); w.run(1); w.end(1);
      expect(w.box.classList.contains('on')).toBe(false);
      expect(w.played).toEqual([]);
      w.goal(2, 'eyes'); w.run(1); w.end(2, 'ok');
      expect(w.played).toEqual(['signal_ok']);
    });
    it('Nicken und Kopfschütteln: Man sieht, was verstanden wurde', () => {
      const w = start();
      w.goal(1, 'head'); w.end(1, 'shake'); w.run(0.2);
      expect(w.box.querySelector('.c-status')!.textContent).toBe('Du hast den Kopf geschüttelt');
    });
    it('Ein neues Ziel löst das Zeichen sofort ab', () => {
      const w = start();
      w.goal(1, 'smile'); w.end(1, 'ok'); w.goal(2, 'head'); w.run(0.2);
      expect(w.box.classList.contains('done')).toBe(false);
      expect(w.box.querySelector('.c-status')!.textContent).not.toBe('Geschafft');
    });
  });
});

describe('Hörspiel: jeder Druck zählt', () => {
  it('richtig, schon auf Band, falsch', () => {
    expect(judge(STORY_ORDER, 0, 'KEYS')).toBe('richtig');
    expect(judge(STORY_ORDER, 1, 'KEYS')).toBe('schon');
    expect(judge(STORY_ORDER, 1, 'DOOR')).toBe('falsch');
  });
  const play = async (difficulty: string, presses: string[]) => {
    const lamps: Record<string, string> = {}, pressed: any[] = [], goals: string[] = [];
    let wrong = 0, fertig = false;
    const s: any = {
      ctx: { settings: { difficulty }, services: { get: () => ({ notice() {} }), tryGet: () => null } },
      cue: (id: string, d: any) => { if (id.startsWith('prop.call:geraeusch_marke_')) lamps[id.slice(26)] = d.args[0]; },
      task: (text: string, fn: () => Promise<unknown>) => { goals.push(text); return fn(); },
      until: async (p: () => boolean) => { while (!p()) await new Promise((r) => setTimeout(r)); return true; },
      wait: async () => {},
    };
    void repeat(s, STORY_ORDER, pressed, (n) => String(n), undefined, () => { wrong++; }).then(() => { fertig = true; });
    await settle();
    pressed.push(...presses); // alle auf einmal, schneller als jeder Satz
    await new Promise((r) => setTimeout(r, 20));
    return { lamps, wrong, fertig, at: goals.at(-1) };
  };
  it('schnell hintereinander gedrückt geht nichts verloren', async () => {
    expect(await play('donation', ['KEYS', 'STAIRS', 'GRAVEL', 'THUNDER', 'DOOR'])).toMatchObject({ fertig: true, wrong: 0, lamps: { schluessel: 'gruen', tuer: 'gruen' } });
  });
  it('ein Fehler leuchtet rot, das Richtige bleibt', async () => {
    expect(await play('donation', ['KEYS', 'STAIRS', 'DOOR'])).toMatchObject({ fertig: false, wrong: 1, at: '2', lamps: { schluessel: 'gruen', treppe: 'gruen', tuer: 'rot' } });
  });
  it('auf dem schwersten Grad beginnt das Band von vorn', async () => {
    expect(await play('full', ['KEYS', 'STAIRS', 'DOOR'])).toMatchObject({ wrong: 1, at: '0', lamps: { schluessel: 'bereit', tuer: 'rot' } });
  });
});

describe('Mit geschlossenen Augen', () => {
  const sim2 = (): Sim => { const s = new Sim(7); s.sys.setAct(2); s.run(1); return s; };
  const cues = (s: Sim, c: string): number => s.of('sound').filter((e) => e.cue === c).length;
  it('Band löschen: Jede Sekunde ein Ton, ein kurzes Flackern verliert nichts, ein echter Abbruch ist zu hören', async () => {
    const sim = sim2();
    sim.sys.completeness.give('give.noise', 20);
    const p = sim.sys.run(new EraseTape());
    sim.run(3, closed);
    expect(cues(sim, 'tape_erasing_step')).toBe(3);
    sim.run(0.2, {}); sim.run(1, closed);
    expect(cues(sim, 'tape_erasing_stop')).toBe(0);
    sim.run(1, {});
    expect(cues(sim, 'tape_erasing_stop')).toBe(1);
    sim.run(9, closed);
    await expect(p).resolves.toBe('passed');
  });
  it('Sobald Juna summt, steht niemand mehr im Bild: Wer jetzt öffnet, macht alles richtig', () => {
    const sim = sim2();
    void sim.sys.run(new BlindPhase({ passage: 12 }));
    sim.run(16, closed);
    expect(cues(sim, 'juna_hum_true')).toBe(1);
    expect(sim.of('entity').filter((e) => e.id.endsWith('_unseen')).at(-1)!.action).toBe('despawn');
  });
});

describe('Hinsetzen, ohne genau zu zielen', () => {
  const prompt = (at: [number, number, number], look: number, item: Partial<Interactable>): string | null => {
    const sys = new InteractionSystem(), camera = new THREE.PerspectiveCamera(70, 1, 0.05, 50);
    const stool = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.3), new THREE.MeshBasicMaterial());
    stool.position.set(...at); stool.updateMatrixWorld(true);
    camera.position.set(0, 1.6, 0); camera.rotation.y = look; camera.updateMatrixWorld(true);
    let shown: string | null = null;
    sys.add({ id: 's', object: stool, prompt: 'Hinsetzen', onInteract() {}, ...item });
    sys.update({ time: { now: 0 }, player: {}, input: { locked: true, wasPressed: () => false }, render: { camera }, bus: { emit() {} }, services: { get: () => ({ showPrompt: (p: string | null) => { shown = p; } }) } } as any);
    return shown;
  };
  const near = { radius: 1.4, deg: 65 };
  it('Geradeaus davor genügt, ohne `near` nicht', () => {
    expect(prompt([0.3, 0.25, -1], 0, { near })).toBe('Hinsetzen');
    expect(prompt([0.3, 0.25, -1], 0, {})).toBeNull();
  });
  it('Zu weit weg oder im Rücken nicht', () => {
    expect(prompt([0, 0.25, -2], 0, { near })).toBeNull();
    expect(prompt([0, 0.25, -1], Math.PI, { near })).toBeNull();
  });
});
