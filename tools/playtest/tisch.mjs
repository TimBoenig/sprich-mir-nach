#!/usr/bin/env node
/**
 * Requisiten einzeln auf einem Tisch ansehen, ohne sie im Haus zu suchen, und ihre Dreiecke zählen:
 *   node tools/playtest/tisch.mjs 'gegenstand:{"form":"band"}' sofortbildkamera spule=1.4,30,0.5 [--dunkel] [--wand gipsmaske ...] [--out ordner] [--no-build]
 * Hinter `=` stehen Weite, Drehung in Grad, Höhe wie bei nah.mjs. `--wand`: Requisite hängt statt zu liegen. Alles landet zusätzlich in bogen.html.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, serve } from './common.mjs';

const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: {
  dunkel: { type: 'boolean', default: false }, wand: { type: 'boolean', default: false }, out: { type: 'string', default: 'playtest-out/tisch' }, 'no-build': { type: 'boolean', default: false },
} });
const server = await serve({ noBuild: opt['no-build'] }), browser = await launch(), out = resolve(opt.out);
mkdirSync(out, { recursive: true });
let code = 0;
try {
  const page = await openPage(browser, { width: 720, height: 468 }, 'de', { cap: 60, until: '' });
  page.on('pageerror', (e) => console.error('Seite:', e.message));
  await page.addInitScript(() => { let t0 = null; const check = () => { const g = window.__game, B = window.__bot; if (g && B.phase) { t0 ??= g.time.now; if (g.time.now - t0 > 2) { B.hold = true; return; } } window.__realT(check, 1); }; check(); });
  await page.goto(gameUrl(server.url, 'act3.plan', 1), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.hold, null, { timeout: 60000, polling: 200 });
  await page.evaluate(() => window.__game.save.updateSettings({ graphics: 'medium' }));
  await page.addStyleTag({ content: 'body > *:not(canvas):not(:has(canvas)) { display: none !important }' });
  if (!opt.dunkel) await page.evaluate(() => window.__game.bus.emit('decay:set', { value: 0, instant: true }));
  const karten = [];
  for (const [k, arg] of positionals.entries()) {
    const m = /^(\w+)(?::(\{.*\}))?(?:=([-\d.,]+))?$/.exec(arg);
    if (!m) { console.error(`Versteht ${arg} nicht`); code = 1; continue; }
    const [weit = 1.5, dreh = 25, hoch = 0.55] = (m[3] ?? '').split(',').filter(Boolean).map(Number);
    const zahl = await page.evaluate(({ type, params, weit, dreh, hoch, wand, k }) => {
      const g = window.__game, B = window.__bot, w = window.__world, V = g.player.eyePosition().constructor;
      for (const id of ['probe', 'probe_tisch', 'probe_wand']) if (w.hasProp(id)) w.removeProp(id);
      const raum = 'lichtstudio', x = 3.2, z = 2.1, y = wand ? 1.4 : 0.74;
      w.setRoomLights?.(raum, true);
      if (wand) w.spawnProp(raum, { id: 'probe_wand', type: 'kiste', x, z: z - 0.31, params: {} }); else w.spawnProp(raum, { id: 'probe_tisch', type: 'tisch', x, z, params: { w: 1.2, d: 0.8 } });
      const inst = w.spawnProp(raum, { id: `probe`, type, x, z, y, params });
      const o = inst.group; o.updateWorldMatrix(true, true);
      const lo = new V(1e9, 1e9, 1e9), hi = new V(-1e9, -1e9, -1e9), p = new V(); let n = 0, rufe = 0;
      o.traverseVisible((q) => { const a = q.geometry?.attributes?.position; if (!a) return; if (q.material?.name !== 'nur-schatten') { n += (q.geometry.index?.count ?? a.count) / 3; rufe++; } for (let i = 0; i < a.count; i += Math.ceil(a.count / 200)) { p.fromBufferAttribute(a, i).applyMatrix4(q.matrixWorld); lo.min(p); hi.max(p); } });
      const c = lo.clone().add(hi).multiplyScalar(0.5), size = Math.max(0.05, hi.distanceTo(lo)), a = dreh * Math.PI / 180, d = Math.max(0.16, size * weit);
      const eye = c.clone().add(new V(Math.sin(a) * d, hoch * d, Math.cos(a) * d));
      g.player.position.set(eye.x, eye.y - (g.player.eyePosition().y - g.player.position.y), eye.z);
      const look = c.clone().sub(eye); g.player.yaw = Math.atan2(-look.x, -look.z); g.player.pitch = Math.atan2(look.y, Math.hypot(look.x, look.z));
      const sicht = { prompt: () => null, close() {}, apply(cam) { cam.position.copy(eye); cam.lookAt(c); cam.fov = 40; cam.updateProjectionMatrix(); } };
      g.player.view = sicht;
      // Was sonst um die Bühne steht, ist für die Aufnahme weg. Die Einleitung läuft weiter und versetzt den Spieler, darum jedes Bild neu hinstellen.
      const hier = g.player.position.clone(), q = new V(); let wurzel = o; while (wurzel.parent) wurzel = wurzel.parent; wurzel.traverse((s) => { if (s.name && s !== o && s.parent && s.userData.weg === undefined && /^prop:/.test(s.name) && !/probe/.test(s.name)) { s.getWorldPosition(q); if (Math.hypot(q.x - c.x, q.z - c.z) < 2.6 && q.y < 2.2) { s.userData.weg = true; s.visible = false; } } });
      let i = 0; B.drawn = false; g.time.scale = 1;
      g.render.setPipeline(() => { if (i === 5) g.time.scale = 0.01; g.player.view = sicht; g.player.position.copy(hier); B.pipe(0.25); if (++i >= 10) { B.hold = true; B.drawn = true; } });
      B.hold = false;
      return { n: Math.round(n), rufe, cm: [hi.x - lo.x, hi.y - lo.y, hi.z - lo.z].map((v) => Math.round(v * 100)).join('×') };
    }, { type: m[1], params: m[2] ? JSON.parse(m[2]) : {}, weit, dreh, hoch, wand: opt.wand, k });
    await page.waitForFunction(() => window.__bot.drawn, null, { timeout: 60000, polling: 60 });
    const name = `${String(k).padStart(2, '0')}_${m[1]}.jpg`;
    await page.screenshot({ path: `${out}/${name}`, type: 'jpeg', quality: 88 });
    console.log(`${name}  ${zahl.n} Dreiecke, ${zahl.rufe} Zeichenaufrufe, ${zahl.cm} cm`);
    karten.push(`<figure><img src="${name}"><figcaption>${arg} · ${zahl.n}</figcaption></figure>`);
  }
  // Kontaktbogen
  writeFileSync(`${out}/bogen.html`, `<style>body{margin:0;background:#111;color:#ccc;font:13px sans-serif;display:grid;grid-template-columns:repeat(3,1fr);gap:4px}figure{margin:0}img{width:100%;display:block}figcaption{padding:2px 6px}</style>${karten.join('')}`);
  const bogen = await browser.newPage({ viewport: { width: 1800, height: 400 } });
  await bogen.goto(`file://${out}/bogen.html`); await bogen.screenshot({ path: `${out}/bogen.jpg`, type: 'jpeg', quality: 85, fullPage: true });
} catch (e) { console.error(e.message); code = 1; }
await browser.close();
await server.close();
process.exit(code);
