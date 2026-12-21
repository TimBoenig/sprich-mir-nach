'use strict';
// Fenster-Einstellungen (display.json im Benutzerordner). Eigene Datei, weil VSync schon vor dem ersten Fenster feststehen muss.
const fs = require('node:fs');

const DEFAULTS = { fullscreen: true, width: 1600, height: 900, vsync: true };
const int = (v, lo, hi, d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);

function sanitize(raw, base = DEFAULTS) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    fullscreen: typeof r.fullscreen === 'boolean' ? r.fullscreen : base.fullscreen,
    width: int(r.width, 960, 7680, base.width),
    height: int(r.height, 540, 4320, base.height),
    vsync: typeof r.vsync === 'boolean' ? r.vsync : base.vsync,
  };
}
function load(file) { try { return sanitize(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch { return { ...DEFAULTS }; } }
function save(file, s) { try { fs.writeFileSync(file, JSON.stringify(s)); } catch (e) { console.warn('[display]', e.message); } }

module.exports = { DEFAULTS, sanitize, load, save };
