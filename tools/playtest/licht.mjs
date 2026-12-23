#!/usr/bin/env node
/**
 * Prüft das Gruselicht (src/grusellicht): stellt Figuren in den Lichtkegel und macht Bilder davon.
 *   node tools/playtest/licht.mjs sonnengang:1.5,6,0:4 foyer:3,5,0:2.5:pfoertner [--phase act3.lures] [--moment auftritt --times 0.2,0.6,1.5] [--ruhig]
 * Je Eintrag Raum : Ort im Raum in Metern und Blickrichtung in Grad (0 = -Z) : Abstand der Figur (0 = keine) : wer (docs/figuren.md).
 * --moment löst danach einen Lichtmoment aus (`auftritt`, `schlag`, `stich`, `zeichen`), --times: Sekunden danach. --ruhig schaltet „Flackern und Blitze reduzieren“ ein.
 * Nennt je Bild die mittlere Helligkeit und den Anteil fast schwarzer Bildpunkte.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { launch, openPage, serve } from './common.mjs';

const { values: o, positionals } = parseArgs({ allowPositionals: true, options: {
  phase: { type: 'string', default: 'act3.lures' }, moment: { type: 'string' }, times: { type: 'string', default: '1' }, ruhig: { type: 'boolean', default: false },
  out: { type: 'string', default: 'playtest-out/licht' }, 'no-build': { type: 'boolean', default: false },
} });
const server = await serve({ noBuild: o['no-build'] }), browser = await launch();
let code = 0;
try {
  const page = await openPage(browser, { width: 960, height: 540 }, 'de', { cap: 60, until: '' });
  page.on('pageerror', (e) => { console.error(String(e)); code = 1; });
  await page.goto(`${server.url}/?debug=1&mock=1&fresh=1&phase=${o.phase}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.phase && window.__game.time.now > 6, null, { timeout: 90000, polling: 100 });
  await page.evaluate(async (ruhig) => {
    window.__bot.hold = true;
    window.__game.settings.reduceFlashes = ruhig;
    await new Promise((r) => window.__realT(r, 200));
  }, o.ruhig);
  mkdirSync(o.out, { recursive: true });
  for (const spec of positionals) {
    const [room, at, dist = '0', wer] = spec.split(':');
    for (const t of o.moment ? o.times.split(',').map(Number) : [0]) {
      const s = await page.evaluate(({ room, at, dist, wer, t, moment }) => {
        const B = window.__bot, g = window.__game, w = window.__world, style = g.services.get('worldStage').style;
        const step = (n) => { for (let i = 0; i < n; i++) B.step(); };
        const draw = (n, dt) => { for (let i = 0; i < n; i++) { style.fx.setEyelid(0); B.pipe(dt); } };
        const d = w.room(room).def, [x, z, yaw] = at, a = yaw * Math.PI / 180, V = g.player.position.clone().set(d.x + x, d.y ?? 0, d.z + z);
        const there = () => { g.player.teleport(V, a); };
        if (!t || window.__lichtAt !== room + at + dist + wer) {
          window.__lichtAt = room + at + dist + wer;
          g.input.down.clear(); there(); step(4);
          if (w.hasProp('dread_probe')) w.removeProp('dread_probe');
          if (dist) w.spawnProp(room, { id: 'dread_probe', type: 'rohling', x: x - Math.sin(a) * dist, z: z - Math.cos(a) * dist, rot: yaw, params: { solid: false, ...(wer && { wer }) } });
          if (!window.__dread.state().torchOn) g.input.pressed.add('KeyF');
          step(90); there(); for (let i = 0; i < 24; i++) style.update(0.25); draw(8, 0.12);
          window.__lichtT = 0;
          if (moment) window.__licht?.moment(moment);
        }
        for (; window.__lichtT < t; window.__lichtT += 1 / 30) { step(1); there(); style.update(1 / 30); }
        draw(1, 0);
        const el = g.render.renderer.domElement, c = document.createElement('canvas');
        c.width = 192; c.height = 108;
        const q = c.getContext('2d'); q.drawImage(el, 0, 0, 192, 108);
        const p = q.getImageData(0, 0, 192, 108).data; let sum = 0, dark = 0;
        for (let i = 0; i < p.length; i += 4) { const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255; sum += l; if (l < 0.06) dark++; }
        return { hell: +(sum / 20736).toFixed(3), schwarz: +(dark / 20736).toFixed(2), url: el.toDataURL('image/jpeg', 0.85) };
      }, { room, at: at.split(',').map(Number), dist: +dist, wer, t, moment: o.moment });
      const file = `${o.out}/${room}-${dist}${wer ? `-${wer}` : ''}${o.moment ? `-${o.moment}-${t}` : ''}.jpg`;
      writeFileSync(file, Buffer.from(s.url.split(',')[1], 'base64'));
      console.log(file, `Helligkeit ${s.hell}, schwarz ${s.schwarz}`);
    }
  }
} catch (e) { console.error(e.message); code = 1; }
await browser.close(); await server.close();
process.exit(code);
