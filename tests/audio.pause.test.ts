import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Clock } from '../src/audio/clock';

describe('Uhr des Tons', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }); });
  afterEach(() => { vi.useRealTimers(); });

  it('hält in der Pause an und läuft danach mit der Restzeit weiter', () => {
    const c = new Clock(), fn = vi.fn();
    c.after(1000, fn);
    vi.advanceTimersByTime(600);
    c.hold();
    vi.advanceTimersByTime(60_000);
    expect(fn).not.toHaveBeenCalled();
    c.release();
    vi.advanceTimersByTime(399);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('lässt sich abbrechen, auch in der Pause', () => {
    const c = new Clock(), fn = vi.fn();
    const cancel = c.after(100, fn);
    c.hold(); cancel(); c.release();
    vi.advanceTimersByTime(1000);
    expect(fn).not.toHaveBeenCalled();
  });
});
