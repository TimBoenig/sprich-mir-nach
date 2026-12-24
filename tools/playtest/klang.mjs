#!/usr/bin/env node
/**
 * Schreibt mit, was im Spiel klingt, wenn eine Figur in der Nähe ist (src/audio/figuren.ts).
 *   node tools/playtest/klang.mjs [kopie pfoertner …] [--phase act3.lures] [--room sonnengang]
 * Je Figur: Der Spieler geht einige Schritte und bleibt dann stehen, danach macht die Figur Schritt und Atem wie in den Szenen.
 */
import { parseArgs } from 'node:util';
import { launch, openPage, serve } from './common.mjs';

const { values: o, positionals } = parseArgs({ allowPositionals: true, options: {
  phase: { type: 'string', default: 'act3.lures' }, room: { type: 'string', default: 'sonnengang' }, 'no-build': { type: 'boolean', default: false },
} });
const wer = positionals.length ? positionals : ['kopie', 'pfoertner', 'kameramann', 'tapetenmann', 'blindekuh', 'kauernde', 'lauscher', 'nachhall', 'margit', 'morgenroth', ''];
const server = await serve({ noBuild: o['no-build'] }), browser = await launch();
let code = 0;
try {
  const page = await openPage(browser, { width: 640, height: 360 }, 'de', { cap: 60, until: '' });
  page.on('pageerror', (e) => { console.error(String(e)); code = 1; });
  await page.goto(`${server.url}/?debug=1&mock=1&fresh=1&phase=${o.phase}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.phase && window.__game.time.now > 6, null, { timeout: 90000, polling: 100 });
  await page.evaluate(async () => {
    const a = window.__game.services.get('audio');
    await a.resume();
    await a.engine.samples.start();
    window.__bot.hold = true;
  });
  for (const w of wer) {
    const log = await page.evaluate(({ room, wer }) => {
      const B = window.__bot, g = window.__game, world = window.__world, e = g.services.get('audio').engine, d = world.room(room).def;
      const log = [], play = e.sfx.play.bind(e.sfx), later = e.clock.after.bind(e.clock);
      // Die Uhr des Tons läuft hier mit der Spielzeit
      const warten = []; e.clock.after = (ms, fn) => { const x = { t: g.time.now + ms / 1000, fn }; warten.push(x); return () => { const i = warten.indexOf(x); if (i >= 0) warten.splice(i, 1); }; };
      let t0 = g.time.now;
      const step = (s) => { for (const end = g.time.now + s; g.time.now < end;) { B.step(); for (const x of [...warten]) if (x.t <= g.time.now) { warten.splice(warten.indexOf(x), 1); x.fn(); } } };
      const V = g.player.position.clone().set(d.x + 1.5, d.y ?? 0, d.z + d.d / 2);
      g.player.teleport(V, -Math.PI / 2); step(0.2);
      if (world.hasProp('klang_probe')) world.removeProp('klang_probe');
      const type = wer === 'nachhall' || wer === 'morgenroth' ? wer : 'rohling';
      world.spawnProp(room, { id: 'klang_probe', type, x: 4.5, z: d.d / 2, rot: -90, params: { solid: false, ...(type === 'rohling' && wer && { wer }) } });
      e.sfx.play = (n, q = {}) => { if (q.raw || !q.at || !e.figur?.(n, q.at)) log.push(`${(g.time.now - t0).toFixed(1)} ${n}`); return play(n, q); };
      t0 = g.time.now;
      g.input.down.add('KeyW'); step(1.6); g.input.down.delete('KeyW'); step(14);
      log.push('| Szene:');
      const p = world.prop('klang_probe').group.position, at = world.prop('klang_probe').group.getWorldPosition(p.clone());
      const a = g.services.get('audio');
      a.play('barefoot_step', { position: at }); a.play('breath', { position: at });
      const raum = e.ambience.near?.gain.value;
      e.sfx.play = play; e.clock.after = later;
      return { log, still: raum };
    }, { room: o.room, wer: w });
    console.log(`${(w || 'gast').padEnd(12)} ${log.log.join(', ')}`);
  }
} catch (e) { console.error(e.message); code = 1; }
await browser.close(); await server.close();
process.exit(code);
