#!/usr/bin/env node
/**
 * Bilderfolge einer Erscheinung aus src/dread, ohne auf sie zu warten:
 *   node tools/playtest/spuk.mjs versammlung lichtstudio --at 3.5,5.4,0 --times 0.5,2,4 [--dark] [--turn 1] [--phase act3.light]
 * --at: Ort im Raum in Metern und Blickrichtung in Grad (0 = -Z), --times: Sekunden nach dem Auslösen,
 * --turn: dreht nach so vielen Sekunden zur Figur (viele stellen sich hinter dem Rücken auf), --say: spricht zu diesen Zeiten je eine Sekunde (Tastatur statt Mikro).
 */
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { launch, openPage, serve } from './common.mjs';

const { values: o, positionals: [id, room] } = parseArgs({ allowPositionals: true, options: {
  at: { type: 'string', default: '2,2,0' }, times: { type: 'string', default: '1' }, turn: { type: 'string' }, say: { type: 'string', default: '' }, phase: { type: 'string', default: 'act3.light' },
  flags: { type: 'string', default: '{}' }, dark: { type: 'boolean', default: false }, out: { type: 'string', default: 'playtest-out/spuk' }, 'no-build': { type: 'boolean', default: false },
} });
const server = await serve({ noBuild: o['no-build'] }), browser = await launch();
let code = 0;
try {
  const page = await openPage(browser, { width: 960, height: 540 }, 'de', { cap: 60, until: '' });
  page.on('pageerror', (e) => { console.error(String(e)); code = 1; });
  await page.goto(`${server.url}/?debug=1&mock=1&fresh=1&phase=${o.phase}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.phase && window.__game.time.now > 6, null, { timeout: 90000, polling: 100 });
  // Ab hier führt niemand mehr das Spiel: Testspieler und Story halten still, das Bild wird von Hand weitergestellt.
  const ok = await page.evaluate(async ({ id, room, at, dark, flags }) => {
    const B = window.__bot, g = window.__game, w = window.__world;
    B.hold = true;
    await new Promise((r) => window.__realT(r, 200));
    for (const [k, v] of Object.entries(flags)) g.flags.set(k, v);
    let now = g.time.now;
    window.__step = (n, before) => { for (let i = 0; i < n; i++) { before?.(); B.step(); } return (now = g.time.now); };
    const d = w.room(room).def, [x, z, yaw] = at;
    const V = g.player.position.clone(); V.set(d.x + x, d.y ?? 0, d.z + z);
    g.player.teleport(V, yaw * Math.PI / 180);
    window.__step(4);
    w.setRoomLights(room, !dark);
    if (dark) { g.input.pressed.add('KeyF'); window.__step(2); if (!window.__dread.state().torchOn) { g.input.pressed.add('KeyF'); } }
    window.__step(30);
    g.player.teleport(V, yaw * Math.PI / 180);
    window.__t0 = g.time.now;
    return { ok: window.__dread.fire(id), room: w.currentRoom, torch: window.__dread.state().torchOn };
  }, { id, room, at: o.at.split(',').map(Number), dark: o.dark, flags: JSON.parse(o.flags) });
  console.log(JSON.stringify(ok));
  if (!ok.ok) code = 1;
  mkdirSync(o.out, { recursive: true });
  const says = o.say ? o.say.split(',').map(Number) : [];
  for (const t of o.times.split(',').map(Number)) {
    const s = await page.evaluate(({ t, turn, says }) => {
      const g = window.__game, D = window.__dread;
      while (g.time.now - window.__t0 < t) {
        const a = g.time.now - window.__t0, mic = g.sensors.mic;
        void mic;
        const talk = says.some((s) => a >= s && a < s + 1);
        if (talk) g.input.down.add('KeyV'); else g.input.down.delete('KeyV');
        const p = D.state().where ?? D.state().figure;
        if (turn !== null && a >= turn && p) g.player.yaw = Math.atan2(-(p.x - g.player.position.x), -(p.z - g.player.position.z));
        window.__step(1);
      }
      window.__bot.pipe(0.016);
      const st = D.state();
      return { t, wesen: st.wesen, figure: !!st.figure, black: +st.blackout, url: g.render.renderer.domElement.toDataURL('image/jpeg', 0.85) };
    }, { t, turn: o.turn === undefined ? null : +o.turn, says });
    const file = `${o.out}/${id}-${t}.jpg`;
    (await import('node:fs')).writeFileSync(file, Buffer.from(s.url.split(',')[1], 'base64'));
    console.log(file, JSON.stringify({ ...s, url: undefined }));
  }
} catch (e) { console.error(e.message); code = 1; }
await browser.close(); await server.close();
process.exit(code);
