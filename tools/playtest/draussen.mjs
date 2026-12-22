#!/usr/bin/env node
/**
 * Bilder von draußen (Straße, Fassade, Dach, Blick aus den Fenstern), mit freier Kamera:
 *   node tools/playtest/draussen.mjs [--view haus,strasse,luft] [--mode tag|nacht|morgen] [--out ordner] [--no-build] [--decay 0.7] [--cloud 0.5]
 * Eigene Ansicht: --cam "x,y,z>x,y,z@fov" (mehrere mit ;). --stat zählt, welche Requisiten die meisten Zeichenaufrufe kosten. Namen und Punkte stehen in VIEWS.
 */
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, serve } from './common.mjs';

export const VIEWS = {
  luft: [[16, 17, 46], [4, 1, 0], 42], anflug: [[5.5, 7, 26], [4, 1.4, 0], 45], tor: [[4, 1.7, 15.5], [4, 1.5, 0], 50],
  haus: [[11, 2.2, 20], [5, 2.2, 5], 50], front: [[8.5, 1.65, 10.6], [3.5, 1.8, 6], 60], spieler: [[4, 1.65, 10.1], [4, 1.65, 6], 72],
  strasse: [[4, 1.65, 10.4], [2, 1.7, 30], 72], links: [[2, 1.7, 13], [-16, 1.4, 17], 60], rechts: [[4, 1.7, 13], [22, 1.6, 18], 60],
  gegenueber: [[4, 1.8, 16], [2, 3, 31], 60], parkplatz: [[1.5, 1.9, 14], [-9, 1.2, 5], 55], dach: [[2.2, 6.6, 25], [5.4, 1.6, 8], 62],
  fenster: [[6.4, 1.55, 3.6], [6.6, 1.5, 12], 65], westfenster: [[2.2, 1.55, 4.7], [-8, 1.3, 5], 65], warten: [[10.6, 1.5, 2.6], [20, 1.4, 4], 65], hoch: [[-14, 13, 30], [6, 1, 0], 50],
};
const { values: opt } = parseArgs({ options: {
  view: { type: 'string', default: 'luft,haus,strasse' }, cam: { type: 'string' }, mode: { type: 'string', default: 'tag' }, phase: { type: 'string', default: 'act1.reception' }, out: { type: 'string', default: 'playtest-out/draussen' },
  stat: { type: 'boolean', default: false }, decay: { type: 'string' }, cloud: { type: 'string' }, graphics: { type: 'string', default: 'medium' }, size: { type: 'string', default: '1280x720' }, 'no-build': { type: 'boolean', default: false },
} });
const shots = opt.cam ? opt.cam.split(';').map((c, i) => { const [a, rest] = c.split('>'), [b, f] = rest.split('@'); return [`cam${i + 1}`, [a.split(',').map(Number), b.split(',').map(Number), +(f ?? 50)]]; })
  : (opt.view === 'alle' ? Object.keys(VIEWS) : opt.view.split(',')).map((n) => { if (!VIEWS[n]) throw new Error(`Unbekannte Ansicht: ${n}`); return [n, VIEWS[n]]; });
const out = resolve(opt.out), [width, height] = opt.size.split('x').map(Number);
mkdirSync(out, { recursive: true });
const server = await serve({ noBuild: opt['no-build'] }), browser = await launch();
let code = 0;
try {
  const page = await openPage(browser, { width, height }, 'de', { cap: 60, until: '' });
  page.on('pageerror', (e) => { console.error('SEITENFEHLER', e.message); code = 1; });
  page.on('console', (m) => { if (m.type() === 'error') { console.error(m.text().slice(0, 1500)); code = 1; } });
  await page.addInitScript(() => { const check = () => { const B = window.__bot; if (window.__game && B.phase) { B.hold = true; return; } window.__realT(check, 1); }; check(); });
  await page.goto(gameUrl(server.url, opt.phase, 0), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.hold, null, { timeout: 60000, polling: 100 });
  await page.addStyleTag({ content: 'body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
  await page.evaluate(({ mode, graphics, decay, cloud }) => {
    const g = window.__game;
    g.save.updateSettings({ graphics });
    if (decay) g.bus.emit('decay:set', { value: +decay });
    g.bus.emit('story:cue', { id: { tag: 'day.outside', nacht: 'night.outside', morgen: 'dawn.outside' }[mode] });
    if (cloud) { const w = g.services.tryGet('worldStage')?.weather; w?.set?.({ rain: 0, cloud: +cloud, storm: 0 }, { instant: true }); }
  }, opt);
  for (const [name, [eye, look, fov]] of shots) {
    await page.evaluate(({ eye, look, fov }) => {
      const g = window.__game, B = window.__bot, inside = eye[2] < 6.2 && eye[1] < 3;
      void g.services.get('kino').play([{ seconds: 1e6, path: eye, look, fov, room: inside ? undefined : 'vorplatz' }], { bars: false });
      let n = 0; B.drawn = false; g.time.scale = 1;
      g.render.setPipeline(() => { if (n < 7) { g.render.scene.updateMatrixWorld(); n++; return; } const info = g.render.renderer.info; info.autoReset = false; info.reset(); B.pipe(0.5); if (++n >= 13) { B.stats = { calls: info.render.calls, tris: info.render.triangles }; B.hold = true; B.drawn = true; } });
      B.hold = false;
    }, { eye, look, fov });
    await page.waitForFunction(() => window.__bot.drawn, null, { timeout: 60000, polling: 50 });
    const file = join(out, `${name}-${opt.mode}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
    console.log(file, JSON.stringify(await page.evaluate(() => window.__bot.stats)));
    if (opt.stat) console.log(await page.evaluate(() => {
      const g = window.__game, n = new Map(), cam = g.render.camera, V = cam.position.constructor, e = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse), p = new V();
      g.render.scene.traverseVisible((o) => {
        if (!(o.isMesh || o.isPoints || o.isLine) || o.material?.visible === false) return;
        if (o.frustumCulled) { const s = o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere); p.copy(s.center).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse); if (p.z > s.radius * o.matrixWorld.getMaxScaleOnAxis()) return; }
        let q = o, name = o.name; while (q) { if (/^(prop|room|door|surroundings)/.test(q.name)) { name = q.name; break; } q = q.parent; }
        const c = n.get(name) ?? [0, 0]; c[0]++; c[1] += (o.isInstancedMesh ? o.count : 1) * (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; n.set(name, c);
      });
      return [...n].sort((a, b) => b[1][0] - a[1][0]).slice(0, 45).map(([k, v]) => `${v[0]} ${Math.round(v[1])} ${k}`).join('\n');
    }));
  }
} catch (e) { console.error(e.message); code = 1; }
await browser.close();
await server.close();
process.exit(code);
