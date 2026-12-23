#!/usr/bin/env node
/**
 * Standbilder aus einer Kamerafahrt (src/kino), mit Balken, Schrift und Untertitel:
 *   npm run fahrt -- act1.start --at 1,5,12 --out playtest-out/fahrt
 * --demo: in der Demo (docs/demo.md), z. B. `ending.demo --demo --nr 2`
 * --at: Sekunden der Folge, --nr 2: erst die zweite Folge des Abschnitts. Mehrere Folgen in einem Lauf: --at 1:3,1:6,2:4
 * --flags helga,taxi,fixed=juna,echo_off=false: Entscheidungen vorgeben, --prozent 70: Stand der Kopie. --lang en, --graphics high, --size 1280x720. Filme davor werden übersprungen.
 * Gibt je Bild die Zeichenaufrufe und Dreiecke aus.
 */
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, serve } from './common.mjs';

const { values: opt, positionals: [phase] } = parseArgs({ allowPositionals: true, options: {
  at: { type: 'string', default: '1,4,8' }, nr: { type: 'string', default: '1' }, lang: { type: 'string', default: 'de' }, graphics: { type: 'string', default: 'medium' },
  size: { type: 'string', default: '1280x720' }, out: { type: 'string', default: 'playtest-out/fahrt' }, flags: { type: 'string', default: '' }, prozent: { type: 'string', default: '' }, 'no-build': { type: 'boolean', default: false }, demo: { type: 'boolean', default: false },
} });
const times = opt.at.split(',').map((x) => (x.includes(':') ? x.split(':').map(Number) : [+opt.nr, +x])), [width, height] = opt.size.split('x').map(Number), out = resolve(opt.out);
mkdirSync(out, { recursive: true });
const flags = opt.flags.split(',').filter(Boolean).map((f) => { const [k, v = 'true'] = f.split('='); return [k, v === 'true' ? true : v === 'false' ? false : v]; });
const server = await serve({ noBuild: opt['no-build'], demo: opt.demo });
const browser = await launch();
let code = 0;
try {
  const page = await openPage(browser, { width, height }, opt.lang, { cap: 60, until: '' });
  page.on('pageerror', (e) => { console.error('SEITENFEHLER', e.message); code = 1; });
  page.on('console', (m) => { if (m.text().startsWith('[kino]')) { console.error(m.text()); code = 1; } });
  await page.addInitScript(({ times, graphics, flags, prozent }) => {
    let next = 0, seen = 0, before = false, wired = false;
    const check = () => {
      const g = window.__game, B = window.__bot, kino = g?.services.tryGet('kino');
      if (g?.services.tryGet('film')?.playing) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      if (kino && B.phase) {
        if (!wired) {
          wired = true;
          for (const [k, v] of flags) g.flags.set(k, v);
          if (prozent) g.completeness.set(+prozent);
          g.save.updateSettings({ graphics });
          // Nur kurz vor einem gewünschten Bild wirklich zeichnen, sonst dauert die Fahrt ohne Grafikkarte Minuten.
          g.render.setPipeline(() => {
            if (kino.playing !== before) { before = kino.playing; if (before) seen++; }
            g.render.scene.updateMatrixWorld();
            if (!kino.playing || next >= times.length || seen !== times[next][0]) return;
            const left = times[next][1] - kino.clock;
            if (left < 0.35) { const i = g.render.renderer.info; i.autoReset = false; i.reset(); B.pipe(0.12); B.stats = { calls: i.render.calls, tris: i.render.triangles }; }
            if (left <= 0) { B.hold = true; B.shot = next++; }
          });
        }
      }
      window.__realT(check, 2);
    };
    check();
  }, { times, graphics: opt.graphics, flags, prozent: opt.prozent });
  await page.goto(gameUrl(server.url, phase, 0), { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < times.length; i++) {
    await page.waitForFunction((n) => window.__bot.shot === n, i, { timeout: 90000, polling: 50 });
    await page.waitForTimeout(700); // Schrift blendet in echter Zeit ein
    const file = join(out, `${times.some((t) => t[0] !== times[0][0]) ? `${times[i][0]}-` : ''}${String(times[i][1]).padStart(4, '0')}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
    console.log(file, JSON.stringify(await page.evaluate(() => window.__bot.stats)));
    await page.evaluate(() => { window.__bot.hold = false; });
  }
} catch (e) { console.error(e.message); code = 1; }
await browser.close();
await server.close();
process.exit(code);
