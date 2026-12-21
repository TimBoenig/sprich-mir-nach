'use strict';
// Steam-Schicht. Das Spiel kennt nur window.steamBridge (src/achievements/backend.ts); hier entscheidet sich, ob dahinter Steam steckt.
// Aktiv wird sie erst, wenn beides da ist: eine App-ID (desktop/package.json "steamAppId" oder STEAM_APP_ID) und das Paket steamworks.js.
// Fehlt etwas oder läuft Steam nicht, gibt es keine Bridge und das Spiel speichert Erfolge nur lokal.

function readAppId(pkg, env = process.env) {
  const id = Number(env.STEAM_APP_ID || pkg.steamAppId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** @returns {{ activate(n: string): boolean, setStat(n: string, v: number): boolean, store(): boolean } | { restart: true } | null} */
function createSteam({ appId, packaged = false, load = () => require('steamworks.js'), log = console }) {
  if (!appId) return null;
  try {
    const sw = load();
    // Direkt per Doppelklick gestartet: Steam soll das Spiel selbst starten.
    if (packaged && sw.restartAppIfNecessary(appId)) return { restart: true };
    const client = sw.init(appId);
    sw.electronEnableSteamOverlay();
    const safe = (fn) => { try { return fn() !== false; } catch (e) { log.warn('[steam]', e); return false; } };
    return {
      activate: (name) => safe(() => client.achievement.activate(name)),
      setStat: (name, value) => safe(() => client.stats.setInt(name, Math.trunc(value))),
      store: () => safe(() => client.stats.store()),
    };
  } catch (e) {
    log.warn('[steam] nicht verfügbar, Erfolge bleiben lokal:', e && e.message);
    return null;
  }
}

const NAME = /^(ACH|STAT)_[A-Z0-9_]{1,64}$/;
/** Nachrichten aus dem Spielfenster annehmen, nur mit sauberen Namen und Zahlen. */
function handle(steam, msg) {
  if (!steam || !msg) return false;
  if (msg.op === 'store') return steam.store();
  if (typeof msg.name !== 'string' || !NAME.test(msg.name)) return false;
  if (msg.op === 'activate') return steam.activate(msg.name);
  if (msg.op === 'stat' && Number.isFinite(msg.value)) return steam.setStat(msg.name, msg.value);
  return false;
}

module.exports = { readAppId, createSteam, handle };
