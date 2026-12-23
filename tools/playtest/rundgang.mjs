#!/usr/bin/env node
/**
 * Rundgang durch die Räume: von jedem Raum mehrere Bilder auf einem Bogen, dazu wie viel des Bildes ausbrennt (fast weiß ist).
 *   node tools/playtest/rundgang.mjs --phase act2.crew --graphics high [--rooms empfang,flur] [--torch] [--lights off] [--views 3] [--out playtest-out/rundgang]
 * --cam "raum:x,z>x,z@neigung;…": feste Blicke statt der Ecken (Standort > Ziel in Raumkoordinaten), sechs Blicke je Reihe zu --views Bildern. Gut für Flure und Treppen.
 * --tun "js": läuft vor jedem Bild, bekommt g (Spiel), w (Welt), step(n) und die Nummer i, etwa um etwas auszulösen.
 * --stat: Dreiecke und Zeichenaufrufe je Blick. --torch: Taschenlampe an, --lights off: Raumlicht aus, --lights spiel: Raumlicht wie im Abschnitt, --near: Wand aus 1,2 m Abstand anleuchten. Findet grelle Flächen und tote Ecken im ganzen Haus.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, serve } from './common.mjs';

const { values: o } = parseArgs({ options: {
  phase: { type: 'string', default: 'act2.crew' }, graphics: { type: 'string', default: 'high' }, rooms: { type: 'string', default: '' }, views: { type: 'string', default: '3' },
  torch: { type: 'boolean', default: false }, near: { type: 'boolean', default: false }, cam: { type: 'string', default: '' }, stat: { type: 'boolean', default: false }, tun: { type: 'string', default: '' }, lights: { type: 'string', default: 'on' }, size: { type: 'string', default: '960x540' }, tile: { type: 'string', default: '480' },
  out: { type: 'string', default: 'playtest-out/rundgang' }, 'no-build': { type: 'boolean', default: false },
} });
const [width, height] = o.size.split('x').map(Number), tw = +o.tile, th = Math.round(tw * height / width), views = +o.views;
mkdirSync(o.out, { recursive: true });
const server = await serve({ noBuild: o['no-build'] }), browser = await launch();
let code = 0;
try {
  const page = await openPage(browser, { width, height }, 'de', { cap: 60, until: '' });
  page.on('pageerror', (e) => { console.error(String(e)); code = 1; });
  await page.goto(gameUrl(server.url, o.phase), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.phase && window.__game.time.now > 4, null, { timeout: 90000, polling: 100 });
  const all = await page.evaluate(async (graphics) => {
    const B = window.__bot, g = window.__game;
    B.hold = true;
    await new Promise((r) => window.__realT(r, 200));
    g.save.updateSettings({ graphics });
    g.input.down.clear();
    return [...window.__world.rooms.keys()];
  }, o.graphics);
  // Feste Blicke, je Raum gesammelt
  const cams = {};
  for (const t of o.cam.split(';').filter(Boolean)) { const [r, v] = t.trim().split(':'), [weg, neig] = v.split('@'), [a, b] = weg.split('>').map((q) => q.split(',').map(Number)); (cams[r] ??= []).push([...a, ...b, +(neig ?? -0.08)]); }
  const rooms = o.cam ? Object.entries(cams).flatMap(([r, l]) => Array.from({ length: Math.ceil(l.length / views) }, (_, i) => ({ id: r, blicke: l.slice(i * views, (i + 1) * views) }))) : (o.rooms ? o.rooms.split(',') : all).map((id) => ({ id }));
  let sheet = 0, row = 0;
  const perSheet = 6;
  for (const [n, { id: room, blicke }] of rooms.entries()) {
    const res = await page.evaluate(({ tun, room, blicke, views, torch, near, lights, tw, th, row, perSheet }) => {
      const B = window.__bot, g = window.__game, w = window.__world, d = w.room(room)?.def;
      if (!d) return null;
      const S = (window.__sheet ??= document.createElement('canvas')), c = S.getContext('2d', { willReadFrequently: true });
      if (row === 0) { S.width = tw * views; S.height = th * perSheet; }
      const V = g.player.position.clone(), inset = Math.min(0.8, d.w / 4, d.d / 4), hot = [], stat = [];
      const spots = [[inset, inset], [d.w - inset, d.d - inset], [d.w - inset, inset], [inset, d.d - inset]];
      for (let i = 0; i < (blicke?.length ?? views); i++) {
        let [x, z] = spots[i % 4], tx = d.w / 2, tz = d.d / 2;
        if (near) { x = d.w * (0.3 + 0.2 * (i % 3)); z = i % 2 ? 1.2 : d.d - 1.2; tx = x; tz = i % 2 ? 0 : d.d; }
        if (blicke) [x, z, tx, tz] = blicke[i];
        V.set(d.x + x, blicke ? w.floorHeight(d.x + x, d.z + z) : d.y ?? 0, d.z + z);
        g.player.teleport(V, Math.atan2(-(tx - x), -(tz - z)));
        g.player.pitch = blicke?.[i][4] ?? -0.12;
        B.step(); B.step();
        if (lights !== 'spiel') w.setRoomLights(room, lights === 'on');
        const on = window.__dread.state().torchOn;
        if (on !== torch) { g.input.pressed.add('KeyF'); B.step(); B.step(); }
        B.step();
        if (tun) new Function('g', 'w', 'step', 'i', tun)(g, w, (n) => { for (let k = 0; k < n; k++) B.step(); }, i);
        const info = g.render.renderer.info;
        for (let k = 0; k < 4; k++) { info.autoReset = false; info.reset(); g.services.get('worldStage').style.fx.setEyelid(0); B.pipe(0.6); }
        stat.push(`${Math.round(info.render.triangles / 1000)}k/${info.render.calls}`);
        c.drawImage(g.render.renderer.domElement, i * tw, row * th, tw, th);
        const px = c.getImageData(i * tw, row * th, tw, th).data;
        let h = 0, sum = 0;
        for (let k = 0; k < px.length; k += 4) { const l = px[k] * 0.3 + px[k + 1] * 0.59 + px[k + 2] * 0.11; sum += l; if (l > 225) h++; }
        hot.push([+(h / (px.length / 400)).toFixed(1), Math.round(sum / (px.length / 4))]);
      }
      c.fillStyle = '#000a'; c.fillRect(0, row * th, tw * 0.7, 22); c.fillStyle = '#fff'; c.font = '15px sans-serif';
      c.fillText(`${room}  ${hot.map((h) => `${h[0]}%`).join(' ')}`, 6, row * th + 16);
      return { hot, stat, url: row === perSheet - 1 ? S.toDataURL('image/jpeg', 0.85) : null };
    }, { tun: o.tun, room, blicke, views, torch: o.torch, near: o.near, lights: o.lights, tw, th, row, perSheet });
    if (!res) { console.error(`Raum fehlt: ${room}`); code = 1; continue; }
    console.log(room.padEnd(20), 'ausgebrannt %:', res.hot.map((h) => String(h[0]).padStart(5)).join(' '), '  mittlere Helligkeit:', res.hot.map((h) => String(h[1]).padStart(4)).join(' '), o.stat ? `  ${res.stat.join(' ')}` : '');
    row++;
    if (row === perSheet || n === rooms.length - 1) {
      const url = res.url ?? await page.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.85));
      const file = `${o.out}/${o.phase}-${o.graphics}${o.torch ? '-lampe' : ''}${o.near ? '-nah' : ''}-${++sheet}.jpg`;
      writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
      console.log(file); row = 0;
    }
  }
} catch (e) { console.error(e.message); code = 1; }
await browser.close(); await server.close();
process.exit(code);
