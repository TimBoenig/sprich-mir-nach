#!/usr/bin/env node
/**
 * Bild einer Szene, ohne von Hand dorthin zu spielen:
 *   npm run shot -- act3.calls --line A3_ANR_H2B --look winker --after 1 --out bild.jpg
 * --demo: in der Demo (docs/demo.md)
 * --line: hält an, sobald diese Zeile lief (ohne: 2 s nach Beginn), --after: Spielsekunden danach, --look: Blick auf dieses Welt-Objekt, --lang en, --graphics medium (sonst niedrig: ohne Schatten).
 */
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, phaseOrder, serve } from './common.mjs';

const { values: opt, positionals: [phase] } = parseArgs({ allowPositionals: true, options: {
  line: { type: 'string' }, look: { type: 'string' }, after: { type: 'string', default: '2' }, lang: { type: 'string', default: 'de' }, graphics: { type: 'string' },
  out: { type: 'string', default: 'playtest-out/shot.jpg' }, 'no-build': { type: 'boolean', default: false }, demo: { type: 'boolean', default: false },
} });
if (!phaseOrder().includes(phase) && !(opt.demo && phase === 'ending.demo')) { console.error(`Unbekannter Abschnitt: ${phase}`); process.exit(2); }

const server = await serve({ noBuild: opt['no-build'], demo: opt.demo });
const browser = await launch();
let code = 0;
try {
  const page = await openPage(browser, { width: 1280, height: 720 }, opt.lang, { cap: 60, until: '' });
  await page.addInitScript(({ line, after }) => {
    let t0 = null;
    const check = () => {
      const g = window.__game, B = window.__bot;
      if (g && B.phase && (!line || B.lines.includes(line))) { t0 ??= g.time.now; if (g.time.now - t0 >= after) { B.hold = true; return; } }
      window.__realT(check, 1);
    };
    check();
  }, { line: opt.line, after: +opt.after });
  await page.goto(gameUrl(server.url, phase, 0), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.hold, null, { timeout: 60000, polling: 200 });
  if (opt.graphics) await page.evaluate((graphics) => window.__game.save.updateSettings({ graphics }), opt.graphics);
  const problem = await page.evaluate((look) => {
    const B = window.__bot, g = window.__game;
    if (look) {
      const o = g.services.get('world').getObject(look);
      if (!o) return `Objekt nicht gefunden: ${look}`;
      const eye = g.player.eyePosition(), d = o.getWorldPosition(eye.clone()).sub(eye);
      if (d.y < -1) d.y += 1; // Ursprung liegt meist am Boden
      g.player.yaw = Math.atan2(-d.x, -d.z); g.player.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    }
    // Zeit fast anhalten, wieder richtig zeichnen, nach 24 Bildern stehen bleiben. Der Look bekommt dabei sechs Sekunden:
    // Beim Vorspulen wurde nicht gezeichnet, Blitzlichter wären sonst noch nicht angekommen. Der Verfall braucht länger und wird gesetzt.
    g.bus.emit('decay:set', { value: g.flags.get('decay') ?? 0, instant: true });
    let n = 0;
    g.time.scale = 0.01;
    g.render.setPipeline(() => { B.pipe(0.25); if (++n >= 24) { B.hold = true; B.drawn = true; } });
    B.hold = false;
    return null;
  }, opt.look);
  if (problem) throw new Error(problem);
  await page.waitForFunction(() => window.__bot.drawn, null, { timeout: 60000, polling: 200 });
  const out = resolve(opt.out);
  mkdirSync(dirname(out), { recursive: true });
  await page.screenshot({ path: out, type: out.endsWith('.png') ? 'png' : 'jpeg', ...(!out.endsWith('.png') && { quality: 85 }) });
  console.log(out);
} catch (e) { console.error(e.message); code = 1; }
await browser.close();
await server.close();
process.exit(code);
