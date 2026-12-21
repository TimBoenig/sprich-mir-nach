// @vitest-environment node
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
const require = createRequire(import.meta.url);
const steamMod = require('../desktop/steam.cjs');
const display = require('../desktop/display.cjs');

function fakeSteam(over = {}) {
  const client = { achievement: { activate: vi.fn(() => true) }, stats: { setInt: vi.fn(() => true), store: vi.fn(() => true) } };
  return { client, mod: { init: vi.fn(() => client), restartAppIfNecessary: vi.fn(() => false), electronEnableSteamOverlay: vi.fn(), ...over } };
}
const quiet = { warn: vi.fn() };

describe('Steam-Schicht', () => {
  it('ohne App-ID oder ohne Steam bleibt alles lokal', () => {
    expect(steamMod.readAppId({ steamAppId: null }, {})).toBeNull();
    expect(steamMod.readAppId({ steamAppId: 480 }, {})).toBe(480);
    expect(steamMod.createSteam({ appId: null })).toBeNull();
    expect(steamMod.createSteam({ appId: 1, load: () => { throw new Error('fehlt'); }, log: quiet })).toBeNull();
    expect(steamMod.handle(null, { op: 'activate', name: 'ACH_X' })).toBe(false);
  });
  it('meldet Erfolge und Zählungen weiter, prüft Namen und Zahlen', () => {
    const { client, mod } = fakeSteam();
    const s = steamMod.createSteam({ appId: 1, load: () => mod, log: quiet });
    expect(steamMod.handle(s, { op: 'activate', name: 'ACH_FIRST_FAIL' })).toBe(true);
    expect(steamMod.handle(s, { op: 'stat', name: 'STAT_BLINKS', value: 12.7 })).toBe(true);
    expect(client.stats.setInt).toHaveBeenCalledWith('STAT_BLINKS', 12);
    expect(steamMod.handle(s, { op: 'store' })).toBe(true);
    expect(steamMod.handle(s, { op: 'activate', name: '../x' })).toBe(false);
    expect(steamMod.handle(s, { op: 'stat', name: 'STAT_BLINKS', value: NaN })).toBe(false);
    expect(client.achievement.activate).toHaveBeenCalledTimes(1);
  });
  it('gepackt und ohne Steam gestartet: Neustart über Steam', () => {
    const { mod } = fakeSteam({ restartAppIfNecessary: () => true });
    expect(steamMod.createSteam({ appId: 1, packaged: true, load: () => mod, log: quiet })).toEqual({ restart: true });
  });
});

describe('Fenster-Einstellungen', () => {
  it('bereinigt und behält Unverändertes', () => {
    expect(display.sanitize({ width: 5, height: 'x', fullscreen: 'ja' })).toEqual({ ...display.DEFAULTS, width: 960 });
    expect(display.sanitize({ vsync: false }, { ...display.DEFAULTS, width: 1280, height: 720 })).toMatchObject({ vsync: false, width: 1280, height: 720 });
  });
});
