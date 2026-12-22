import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Completeness } from '../src/core/completeness';
import { Director } from '../src/core/director';
import { EventBus } from '../src/core/events';
import { Flags, SaveManager } from '../src/core/save';
import { Scheduler } from '../src/core/scheduler';
import { Script, bumpGeneration } from '../src/story/script';
import storyModule from '../src/story';

/** Story-Modul am echten Ablauf (Abschnitte, Zeitgeber, Vollständigkeit), Anzeige und Horror nachgemacht. */
function start() {
  const bus = new EventBus(), save = new SaveManager(bus), flags = new Flags(save, bus), timers = new Scheduler(), director = new Director();
  const view = { black: 0, lid: 0 };
  const ui = { fade: async (to: number) => { view.black = to; }, notice() {}, subtitle() {}, setHud() {} };
  const services: Record<string, unknown> = { ui, horror: { abortAll() {} }, audio: { play: () => null, voiceBusy: () => false }, world: { getObject: () => null } };
  const ctx: any = {
    bus, save, flags, timers, director, debug: false,
    get settings() { return save.settings; },
    time: { get now() { return timers.now; } },
    completeness: new Completeness(flags, bus, () => save.settings, () => timers.now * 1000),
    services: { provide: (n: string, s: unknown) => { services[n] = s; }, get: (n: string) => services[n], tryGet: (n: string) => services[n] ?? null, isStub: () => false },
    interaction: { add: () => () => {} },
    player: { movementLocked: false, noclip: false, position: { x: 0, y: 0, z: 0 } },
    sensors: { mode: 'mock', cameraLive: false, camera: { eyesClosed: true, faceVisible: true }, mic: {} },
  };
  bus.on('horror:event', (e) => { if (e.type === 'eyelid') view.lid = e.amount; });
  director.attach(ctx);
  storyModule.init(ctx);
  // Wie im Augen-zu-Gang: Bild schwarz, dann mitten in einer Wartezeit.
  const enter = async (c: any): Promise<void> => {
    bumpGeneration();
    const s = new Script(c, 'test.dunkel');
    void ui.fade(1);
    bus.emit('horror:event', { type: 'eyelid', amount: 1 });
    c.player.noclip = true;
    try { await s.wait(5); } catch { /* verlassen */ } finally { void ui.fade(0); }
  };
  director.register({ id: 'test.dunkel', act: 'act3', enter });
  director.register({ id: 'test.danach', act: 'act3' });
  director.register({ id: 'ending.b', act: 'ending' });
  director.goto('test.dunkel');
  return { ctx, view };
}

describe('Bild nach einem abgebrochenen Abschnitt', () => {
  beforeEach(() => { localStorage.clear(); vi.spyOn(console, 'warn').mockImplementation(() => {}); });

  it('100 % mit geschlossenen Augen: Blende und Lid gehen auf', async () => {
    const { ctx, view } = start();
    expect(view).toEqual({ black: 1, lid: 1 });
    ctx.completeness.give('give.eyesOpen', 300);
    await Promise.resolve();
    expect(ctx.director.current).toBe('ending.b');
    expect(view).toEqual({ black: 0, lid: 0 });
    expect(ctx.player.noclip).toBe(false);
  });

  it('Spielstand mit 100 % (Ende B abgebrochen): Zahl geht zurück, und 100 % führt wieder zum Ende', () => {
    const { ctx } = start();
    ctx.flags.set('completeness_at_act3', 30);
    ctx.flags.set('completeness', 100);
    ctx.director.goto('test.danach');
    expect(ctx.completeness.value).toBe(30);
    ctx.completeness.give('give.eyesOpen', 300);
    expect(ctx.director.current).toBe('ending.b');
  });

  it('100 % löst auch im zweiten Durchgang derselben Sitzung aus', () => {
    const { ctx } = start();
    ctx.completeness.give('give.eyesOpen', 300);
    ctx.flags.set('completeness', 0); // Neues Spiel
    ctx.director.goto('test.danach');
    ctx.completeness.give('give.eyesOpen', 300);
    expect(ctx.director.current).toBe('ending.b');
  });

  it('jeder andere Abschnittswechsel räumt ebenso auf', () => {
    const { ctx, view } = start();
    ctx.director.goto('test.danach');
    expect(view).toEqual({ black: 0, lid: 0 });
  });
});
