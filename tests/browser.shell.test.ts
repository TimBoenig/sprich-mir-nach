import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrowserShell, browserMayUse } from '../src/core/browser';

const key = (key: string, init: KeyboardEventInit = {}, target: Element = document.body): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true, ...init });
  target.dispatchEvent(e);
  return e;
};
let shell: BrowserShell | null = null;
const make = (running = true) => {
  shell = new BrowserShell({ playing: () => false, running: () => running, wanted: () => true, setWanted: vi.fn() });
  shell.attach();
  return shell;
};
afterEach(() => { shell?.dispose(); shell = null; document.body.replaceChildren(); });

describe('Browser-Hülle', () => {
  it('sperrt Kürzel, lässt aber Spieltasten beim Spiel ankommen', () => {
    make();
    const seen = vi.fn();
    window.addEventListener('keydown', seen);
    for (const k of ['s', 'p', 'f', 'd', '+', '-', '0', 'w']) expect(key(k, { ctrlKey: true }).defaultPrevented, `Strg+${k}`).toBe(true);
    expect(key('ArrowLeft', { altKey: true }).defaultPrevented).toBe(true);
    expect(seen).toHaveBeenCalledTimes(9);
    window.removeEventListener('keydown', seen);
    expect(key('w').defaultPrevented).toBe(false);
    expect(key('F5').defaultPrevented).toBe(false);
  });

  it('Textfelder: Einfügen und @ gehen weiter, Speichern nicht', () => {
    make();
    const input = document.body.appendChild(document.createElement('input'));
    expect(key('v', { ctrlKey: true }, input).defaultPrevented).toBe(false);
    expect(key('/', {}, input).defaultPrevented).toBe(false);
    expect(key('s', { ctrlKey: true }, input).defaultPrevented).toBe(true);
    expect(browserMayUse({ key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, metaKey: false, shiftKey: false, target: input, getModifierState: (k) => k === 'AltGraph' })).toBe(true);
  });

  it('Zoom mit Strg und Mausrad ist aus, normales Rollen bleibt', () => {
    make();
    const wheel = (ctrlKey: boolean) => { const e = new WheelEvent('wheel', { cancelable: true, bubbles: true }); Object.defineProperty(e, 'ctrlKey', { value: ctrlKey }); document.body.dispatchEvent(e); return e.defaultPrevented; };
    expect(wheel(true)).toBe(true);
    expect(wheel(false)).toBe(false);
  });

  it('fragt beim Schließen nur nach, wenn ein Spiel läuft', () => {
    const leave = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
    const s = make();
    expect(leave()).toBe(true);
    s.leave();
    expect(leave()).toBe(false);
    s.dispose();
    make(false);
    expect(leave()).toBe(false);
  });
});
