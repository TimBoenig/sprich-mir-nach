#!/usr/bin/env node
/**
 * Bilderfolge einer Erscheinung aus src/dread, ohne auf sie zu warten:
 *   node tools/playtest/spuk.mjs versammlung lichtstudio --at 3.5,5.4,0 --times 0.5,2,4 [--dark] [--turn 1] [--phase act3.lures]
 * --at: Ort im Raum in Metern und Blickrichtung in Grad (0 = -Z), --times: Sekunden nach dem Auslösen,
 * --walk: kommt vorher so viele Meter in Blickrichtung an (der Nachgänger braucht eine Spur), --away 0.5,2: sieht in dieser Zeit vom Bildschirm weg; `nichts` als Name löst nichts aus, `nahlauf` stellt die Gestalt der Augen-zu-Phase vor das Gesicht, `nah` ist ihr Schreck.
 * --ziel zone.blanks: dorthin schickt die Story gerade (die Kopie hält nur die Tür auf dem Weg auf).
 * --turn: dreht nach so vielen Sekunden zur Figur (viele stellen sich hinter dem Rücken auf), --near: geht danach bis auf so viele Meter an sie heran, --say: spricht zu diesen Zeiten je eine Sekunde (Tastatur statt Mikro).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { launch, openPage, serve } from './common.mjs';

const { values: o, positionals: [id, room] } = parseArgs({ allowPositionals: true, options: {
  at: { type: 'string', default: '2,2,0' }, times: { type: 'string', default: '1' }, turn: { type: 'string' }, near: { type: 'string' }, say: { type: 'string', default: '' }, phase: { type: 'string', default: 'act3.lures' },
  walk: { type: 'string', default: '0' }, away: { type: 'string', default: '' }, flags: { type: 'string', default: '{}' }, ziel: { type: 'string', default: '' }, dark: { type: 'boolean', default: false }, out: { type: 'string', default: 'playtest-out/spuk' }, 'no-build': { type: 'boolean', default: false },
} });
const server = await serve({ noBuild: o['no-build'] }), browser = await launch();
let code = 0;
try {
  const page = await openPage(browser, { width: 960, height: 540 }, 'de', { cap: 60, until: '' });
  page.on('pageerror', (e) => { console.error(String(e)); code = 1; });
  await page.goto(`${server.url}/?debug=1&mock=1&fresh=1&phase=${o.phase}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.phase && window.__game.time.now > 6, null, { timeout: 90000, polling: 100 });
  // Ab hier führt niemand mehr das Spiel: Testspieler und Story halten still, das Bild wird von Hand weitergestellt.
  const ok = await page.evaluate(async ({ id, room, at, dark, flags, walk, ziel }) => {
    const B = window.__bot, g = window.__game, w = window.__world;
    B.hold = true;
    await new Promise((r) => window.__realT(r, 200));
    for (const [k, v] of Object.entries(flags)) g.flags.set(k, v);
    window.__step = (n) => { for (let i = 0; i < n; i++) B.step(); };
    const d = w.room(room).def, [x, z, yaw] = at;
    g.input.down.clear(); // was der Testspieler gerade hielt (Augen zu, Gehen)
    const V = g.player.position.clone(); V.set(d.x + x, d.y ?? 0, d.z + z);
    g.player.teleport(V, yaw * Math.PI / 180);
    window.__step(4);
    w.setRoomLights(room, !dark);
    if (dark) { g.input.pressed.add('KeyF'); window.__step(2); if (!window.__dread.state().torchOn) { g.input.pressed.add('KeyF'); } }
    window.__step(30);
    const a = yaw * Math.PI / 180, P = V.clone();
    for (let m = walk; m >= 0; m -= 0.1) { P.set(V.x + Math.sin(a) * m, V.y, V.z + Math.cos(a) * m); g.player.teleport(P, a); window.__step(1); }
    g.player.teleport(V, a);
    // Der Look (Verfall, Lid) kommt nur beim Zeichnen nach, und beim Vorspulen wurde nicht gezeichnet.
    window.__draw = (n, dt) => { for (let i = 0; i < n; i++) { g.services.get('worldStage').style.fx.setEyelid(0); B.pipe(dt); } };
    window.__draw(24, 0.25);
    if (ziel) g.bus.emit('story:goal', { id: 1e6, target: ziel });
    window.__t0 = g.time.now;
    if (id === 'nah' || id === 'nahlauf') {
      g.bus.emit('horror:event', { type: 'mechanic', id: 'blind_phase', state: 'started' });
      g.bus.emit('horror:event', id === 'nah' ? { type: 'entity', id: 'spuk', action: 'lunge' } : { type: 'entity', id: 'spuk_unseen', action: 'move', angle: 0, distance: 1.6, progress: 1 });
    }
    return { ok: ['nichts', 'nah', 'nahlauf'].includes(id) || Array.from({ length: 30 }).some(() => window.__dread.fire(id)) /* manche würfeln ihren Platz */, room: w.currentRoom, torch: window.__dread.state().torchOn };
  }, { id, room, at: o.at.split(',').map(Number), dark: o.dark, walk: +o.walk, flags: JSON.parse(o.flags), ziel: o.ziel });
  console.log(JSON.stringify(ok));
  if (!ok.ok) code = 1;
  mkdirSync(o.out, { recursive: true });
  const says = o.say ? o.say.split(',').map(Number) : [];
  for (const t of o.times.split(',').map(Number)) {
    const s = await page.evaluate(({ t, turn, says, away, near }) => {
      const g = window.__game, D = window.__dread;
      while (g.time.now - window.__t0 < t) {
        const a = g.time.now - window.__t0;
        const talk = says.some((s) => a >= s && a < s + 1);
        if (talk) g.input.down.add('KeyV'); else g.input.down.delete('KeyV');
        if (a >= away[0] && a < away[1]) g.input.down.add('KeyK'); else g.input.down.delete('KeyK');
        const p = D.state().where ?? D.state().figure;
        if (turn !== null && a >= turn && p) g.player.yaw = Math.atan2(-(p.x - g.player.position.x), -(p.z - g.player.position.z));
        if (near !== null && p && a > (turn ?? 0) + 0.5) {
          const q = g.player.position, d = Math.hypot(p.x - q.x, p.z - q.z), k = Math.min(0.03, d - near) / d;
          if (d > near) g.player.teleport(q.clone().set(q.x + (p.x - q.x) * k, q.y, q.z + (p.z - q.z) * k), g.player.yaw);
        }
        window.__step(1);
      }
      window.__draw(3, 0.05);
      const st = D.state();
      return { t, wesen: st.wesen, figure: !!st.figure, black: +st.blackout, url: g.render.renderer.domElement.toDataURL('image/jpeg', 0.85) };
    }, { t, turn: o.turn === undefined ? null : +o.turn, near: o.near === undefined ? null : +o.near, says, away: o.away.split(',').map(Number) });
    const file = `${o.out}/${id}-${t}.jpg`;
    writeFileSync(file, Buffer.from(s.url.split(',')[1], 'base64'));
    console.log(file, JSON.stringify({ ...s, url: undefined }));
  }
} catch (e) { console.error(e.message); code = 1; }
await browser.close(); await server.close();
process.exit(code);
