import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Director } from '../src/core/director';
import { EventBus } from '../src/core/events';
import { Flags, SaveManager } from '../src/core/save';
import { Scheduler } from '../src/core/scheduler';
import { Abort, scene } from '../src/story/script';

const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

describe('Zeitgeber brechen Wartende sauber ab', () => {
  it('cancelTag löst nur Wartende mit diesem Etikett auf, cancelAll alle', async () => {
    const t = new Scheduler(), done: string[] = [];
    void t.wait(5, 'a').then(() => done.push('a'));
    void t.wait(5, 'b').then(() => done.push('b'));
    let fired = false;
    t.after(5, () => { fired = true; }, 'a');
    t.cancelTag('a');
    await settle();
    expect(done).toEqual(['a']);
    t.cancelAll();
    await settle();
    expect(done).toEqual(['a', 'b']);
    t.update(10);
    expect(fired).toBe(false);
  });
});

describe('Ein verlassener Abschnitt räumt auf, bevor der nächste beginnt', () => {
  beforeEach(() => localStorage.clear());

  const start = (leave: (ctx: any) => void) => {
    const bus = new EventBus(), save = new SaveManager(bus), timers = new Scheduler(), director = new Director(), log: string[] = [];
    const ctx: any = { bus, save, timers, director, flags: new Flags(save, bus), time: { get now() { return timers.now; } } };
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    director.register(scene('test.eins', 'act3', {}, async (s) => {
      log.push('eins');
      try { await s.wait(30); log.push('nie'); } catch (e) { log.push(e instanceof Abort ? 'abbruch' : 'fehler'); throw e; } finally { log.push('aufgeräumt'); }
    }));
    director.register(scene('test.zwei', 'act3', {}, async () => { log.push('zwei'); }));
    director.attach(ctx);
    director.goto('test.eins');
    timers.update(0.05);
    leave(ctx);
    return { ctx, log, errors };
  };

  it('Sprung in einen anderen Abschnitt', async () => {
    const { ctx, log, errors } = start((c) => c.director.goto('test.zwei'));
    await settle();
    ctx.timers.update(0.05);
    expect(log).toEqual(['eins', 'abbruch', 'aufgeräumt', 'zwei']);
    expect(errors).not.toHaveBeenCalled();
  });

  it('Neustart desselben Abschnitts', async () => {
    const { ctx, log } = start((c) => c.director.goto('test.eins'));
    await settle();
    ctx.timers.update(0.05);
    expect(log).toEqual(['eins', 'abbruch', 'aufgeräumt', 'eins']);
  });
});
