#!/usr/bin/env node
/**
 * Bilder der ersten Aufnahme (src/weichen) im zweiten Durchgang:
 *   node tools/playtest/ich.mjs act3.tv [--at wartezimmer,2,5,0] [--times 1,3,6] [--gelesen 5] [--dark]
 * --at: Raum, Ort in Metern, Blickrichtung in Grad (0 = -Z). Bei act4.door steht sie mit --gelesen 5 schon da, bei ending.a geht sie mit hinaus.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { launch, openPage, serve } from './common.mjs';

const { values: o, positionals: [phase] } = parseArgs({ allowPositionals: true, options: {
  at: { type: 'string' }, times: { type: 'string', default: '1,3,6' }, gelesen: { type: 'string', default: '0' }, dark: { type: 'boolean', default: false }, out: { type: 'string', default: 'playtest-out/ich' }, 'no-build': { type: 'boolean', default: false },
} });
const server = await serve({ noBuild: o['no-build'] }), browser = await launch();
let code = 0;
try {
  const page = await openPage(browser, { width: 960, height: 540 }, 'de', { cap: 60, until: '' });
  page.on('pageerror', (e) => { console.error(String(e)); code = 1; });
  page.on('console', (m) => { if (m.type() === 'error') console.error(m.text().slice(0, 400)); });
  // Schon beim Start zweiter Durchgang mit gelesenen Zetteln
  await page.addInitScript((n) => {
    localStorage.setItem('horrorgame.achievements.v1', JSON.stringify({ version: 1, unlocked: {}, stats: { endings: 1 } }));
    const t = () => { const w = window.__weichen; if (w && window.__game) w.runde(['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8'].slice(0, n)); window.__realT(t, 1); };
    if (n) t();
  }, +o.gelesen);
  await page.goto(`${server.url}/?debug=1&mock=1&fresh=1&phase=${phase}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.phase && window.__game.time.now > 3, null, { timeout: 90000, polling: 50 });
  const ok = await page.evaluate(async ({ at, dark, film }) => {
    const B = window.__bot, g = window.__game, w = window.__world;
    B.hold = true; await new Promise((r) => window.__realT(r, 200));
    window.__step = (n) => { for (let i = 0; i < n; i++) B.step(); };
    window.__draw = (n) => { for (let i = 0; i < n; i++) { g.services.get('worldStage').style.fx.setEyelid(0); B.pipe(0.05); } };
    g.input.down.clear();
    if (at) {
      const d = w.room(at[0]).def, V = g.player.position.clone(); V.set(d.x + at[1], d.y ?? 0, d.z + at[2]);
      g.player.teleport(V, at[3] * Math.PI / 180); g.player.pitch = -0.08; window.__step(3);
      if (dark) w.setRoomLights(at[0], false);
    }
    if (film) for (let i = 0; i < 3000 && !window.__weichen.stand().da; i++) { window.__step(1); if (i % 4 === 0) await new Promise((r) => window.__realT(r, 0)); } // bis der Film beginnt
    window.__draw(24);
    const da = window.__weichen.stand().da || window.__weichen.komm();
    window.__t0 = g.time.now;
    return { da, room: w.currentRoom, stand: window.__weichen.stand() };
  }, { at: o.at?.split(',').map((v, i) => (i ? +v : v)), dark: o.dark, film: phase.startsWith('ending') });
  console.log(JSON.stringify(ok));
  if (!ok.da) code = 1;
  mkdirSync(o.out, { recursive: true });
  for (const t of o.times.split(',').map(Number)) {
    const s = await page.evaluate((t) => {
      const g = window.__game;
      while (g.time.now - window.__t0 < t) window.__step(1);
      window.__draw(3);
      return { stand: window.__weichen.stand(), url: g.render.renderer.domElement.toDataURL('image/jpeg', 0.85) };
    }, t);
    const file = `${o.out}/${phase}-${t}.jpg`;
    writeFileSync(file, Buffer.from(s.url.split(',')[1], 'base64'));
    console.log(file, JSON.stringify(s.stand));
  }
} catch (e) { console.error(e.message); code = 1; }
await browser.close(); await server.close();
process.exit(code);
