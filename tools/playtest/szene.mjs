#!/usr/bin/env node
/**
 * Eine gespielte Stelle als Bilderbogen oder Film, aus den Augen des Spielers und mit den Kamerafahrten der Szene:
 *   node tools/playtest/szene.mjs act4.margit --from A4_MAR_03 --look margit_tuer --every 1.5 --count 24 --out playtest-out/margit
 *   … --every 0.125 --count 240 --film margit.mp4     (braucht ffmpeg, rund 0,4 s je Bild)
 * --from: Zeile, ab der aufgenommen wird, --after: Spielsekunden danach, --look: Figur, deren Gesicht der Spieler ansieht (ohne: wohin der Testspieler sieht), --graphics, --size, --lang.
 * --watch 'g.flags.get("decay")' druckt je Bild einen Ausdruck (g Spiel, w Welt). --dist 1.4 stellt den Spieler so weit vor die Figur.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, serve } from './common.mjs';

const { values: opt, positionals: [phase] } = parseArgs({ allowPositionals: true, options: {
  from: { type: 'string' }, after: { type: 'string', default: '0' }, look: { type: 'string' }, dist: { type: 'string' }, every: { type: 'string', default: '1' }, count: { type: 'string', default: '12' }, film: { type: 'string' }, watch: { type: 'string' },
  lang: { type: 'string', default: 'de' }, graphics: { type: 'string', default: 'medium' }, size: { type: 'string', default: '960x540' }, out: { type: 'string', default: 'playtest-out/szene' }, 'no-build': { type: 'boolean', default: false },
} });
const [width, height] = opt.size.split('x').map(Number), out = resolve(opt.out), n = +opt.count;
mkdirSync(out, { recursive: true });
const server = await serve({ noBuild: opt['no-build'] });
const browser = await launch();
let code = 0;
try {
  const page = await openPage(browser, { width, height }, opt.lang, { cap: 60, until: '' });
  page.on('pageerror', (e) => { console.error('SEITENFEHLER', e.message); code = 1; });
  await page.addInitScript(({ from, after, look, dist, every, count, graphics }) => {
    let t0 = null, next = 0, wired = false;
    const check = () => {
      const g = window.__game, B = window.__bot;
      if (g && B.phase && !wired) {
        wired = true;
        g.save.updateSettings({ graphics });
        g.render.setPipeline(() => {
          g.render.scene.updateMatrixWorld();
          if (t0 === null) { if (from && !B.lines.includes(from)) return;
            t0 = g.time.now + after;
            // Der Verfall wächst nur, wenn gezeichnet wird, und wäre nach dem Vorspulen noch nicht da
            g.bus.emit('decay:set', { value: g.flags.get('decay'), instant: true });
          }
          const kino = g.services.tryGet('kino'), p = look && window.__world?.prop(look);
          if (p && !kino?.playing) {
            const o = p.anchors.face ?? p.group, eye = g.player.eyePosition(), z = o.getWorldPosition(eye.clone());
            if (dist) { const d = Math.hypot(eye.x - z.x, eye.z - z.z) || 1; g.player.position.x = z.x + ((eye.x - z.x) / d) * dist; g.player.position.z = z.z + ((eye.z - z.z) / d) * dist; }
            const d = z.sub(g.player.eyePosition());
            g.player.yaw = Math.atan2(-d.x, -d.z); g.player.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
          }
          const left = t0 + next * every - g.time.now;
          if (next >= count || left > 0.1) return;
          B.pipe(Math.min(0.25, every));
          if (left <= 0) { B.hold = true; B.shot = next++; }
        });
      }
      window.__realT(check, 2);
    };
    check();
  }, { from: opt.from, after: +opt.after, look: opt.look, dist: +(opt.dist ?? 0), every: +opt.every, count: n, graphics: opt.graphics });
  await page.goto(gameUrl(server.url, phase, 1), { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < n; i++) {
    await page.waitForFunction((k) => window.__bot.shot === k, i, { timeout: 120000, polling: 20 });
    if (opt.watch) console.log(i, JSON.stringify(await page.evaluate((x) => new Function('g', 'w', `return ${x}`)(window.__game, window.__world), opt.watch)));
    await page.screenshot({ path: join(out, `${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 88 });
    await page.evaluate(() => { window.__bot.hold = false; });
  }
  if (opt.film) spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(1 / +opt.every), '-i', join(out, '%04d.jpg'), '-pix_fmt', 'yuv420p', '-crf', '20', resolve(opt.film)], { stdio: 'inherit' });
  console.log(opt.film ? resolve(opt.film) : out);
} catch (e) { console.error(e.message); code = 1; }
await browser.close();
await server.close();
process.exit(code);
