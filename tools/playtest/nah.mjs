#!/usr/bin/env node
/**
 * Nahaufnahmen von Gegenständen an ihrem Platz im Spiel, im Taschenlicht:
 *   node tools/playtest/nah.mjs regie_pult tee_telefon [--phase act3.plan] [--weit 1.6] [--out ordner] [--no-build]
 * Abstand ist die Größe des Gegenstands mal --weit. Hinter `=` steht Weite,Drehung in Grad,Höhe,Zielpunkt (-0,5 bis 0,5 der Höhe): regie_pult=1.1,30,0.5
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, serve } from './common.mjs';

const { values: opt, positionals: ids } = parseArgs({ allowPositionals: true, options: {
  phase: { type: 'string', default: 'act3.plan' }, weit: { type: 'string', default: '1.5' }, out: { type: 'string', default: 'playtest-out/nah' }, lang: { type: 'string', default: 'de' }, 'no-build': { type: 'boolean', default: false },
} });
const server = await serve({ noBuild: opt['no-build'] }), browser = await launch(), out = resolve(opt.out);
mkdirSync(out, { recursive: true });
let code = 0;
try {
  const page = await openPage(browser, { width: 960, height: 540 }, opt.lang, { cap: 60, until: '' });
  await page.addInitScript(() => {
    let t0 = null;
    const check = () => { const g = window.__game, B = window.__bot; if (g && B.phase) { t0 ??= g.time.now; if (g.time.now - t0 > 2) { B.hold = true; return; } } window.__realT(check, 1); };
    check();
  });
  await page.goto(gameUrl(server.url, opt.phase, 0), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.hold, null, { timeout: 60000, polling: 200 });
  await page.evaluate(() => window.__game.save.updateSettings({ graphics: 'medium' }));
  await page.addStyleTag({ content: '#ui-root, .ui-root { visibility: hidden !important }' });
  for (const arg of ids) {
    const [id, extra = ''] = arg.split('='), [weit, dreh = 14, hoch = 0.35, ziel = 0] = extra ? extra.split(',').map(Number) : [+opt.weit];
    const problem = await page.evaluate(({ id, weit, dreh, hoch, ziel }) => {
      const g = window.__game, B = window.__bot, o = g.services.get('world').getObject(id);
      if (!o) return `nicht gefunden: ${id}`;
      o.updateWorldMatrix(true, true);
      const V = g.player.eyePosition().constructor, lo = new V(1e9, 1e9, 1e9), hi = new V(-1e9, -1e9, -1e9), p = new V();
      o.traverseVisible((m) => { const a = m.geometry?.attributes?.position; if (!a || m.material?.opacity === 0) return; for (let i = 0; i < a.count; i += Math.ceil(a.count / 60)) { p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); lo.min(p); hi.max(p); } });
      const c = lo.clone().add(hi).multiplyScalar(0.5), size = Math.max(0.3, hi.distanceTo(lo)), front = new V(0, 0, 1).transformDirection(o.matrixWorld);
      c.y += (hi.y - lo.y) * ziel;
      const a = (dreh * Math.PI) / 180, d = new V(front.x * Math.cos(a) + front.z * Math.sin(a), 0, front.z * Math.cos(a) - front.x * Math.sin(a)).normalize();
      const eye = c.clone().addScaledVector(d, size * weit); eye.y += size * hoch;
      g.player.position.set(eye.x, eye.y - (g.player.eyePosition().y - g.player.position.y), eye.z);
      const look = c.clone().sub(eye);
      g.player.yaw = Math.atan2(-look.x, -look.z); g.player.pitch = Math.atan2(look.y, Math.hypot(look.x, look.z));
      g.player.view = { prompt: () => null, close() {}, apply(cam) { cam.position.copy(eye); cam.lookAt(c); cam.fov = 45; cam.updateProjectionMatrix(); } };
      let n = 0; B.drawn = false; g.time.scale = 1; // Erst nachziehen lassen, die Lampe in der Hand folgt dem Blick verzögert
      g.render.setPipeline(() => { if (n === 8) g.time.scale = 0.01; B.pipe(0.25); if (++n >= 18) { B.hold = true; B.drawn = true; } });
      B.hold = false;
      return null;
    }, { id, weit, dreh, hoch, ziel });
    if (problem) { console.error(problem); code = 1; continue; }
    await page.waitForFunction(() => window.__bot.drawn, null, { timeout: 60000, polling: 100 });
    await page.screenshot({ path: `${out}/${id}.jpg`, type: 'jpeg', quality: 85 });
  }
  console.log(out);
} catch (e) { console.error(e.message); code = 1; }
await browser.close();
await server.close();
process.exit(code);
