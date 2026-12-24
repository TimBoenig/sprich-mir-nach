#!/usr/bin/env node
/**
 * Fasst alles aus src/anfassen einmal an: hingehen, ansehen, E. Schreibt mit, was klingt, und macht Bilder nach playtest-out/anfassen.
 *   node tools/playtest/anfassen.mjs [maske_stuhl_1 …] [--no-build]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { launch, openPage, root, serve } from './common.mjs';

const { values: o, positionals } = parseArgs({ allowPositionals: true, options: { 'no-build': { type: 'boolean', default: false } } });
/** Abschnitt, Requisite, Abstand, Höhe des Blicks, Bilder in Sekunden nach E. `spricht`: danach vor dem Ding reden. */
const FAELLE = [
  ['act1.waiting', 'empfang_anmeldung', 0.9, 0.05, [0.3]], ['act1.waiting', 'empfang_telefon', 0.9, 0.1, [1]], ['act1.waiting', 'aquarium', 1.3, 1.45, [0.1, 0.5]], ['act1.waiting', 'empfang_bild', 1.2, 0, [0, 1]],
  ['act2.darkroom', 'foyer_automat', 1.4, 0.9, [0.5, 8], true], ['act2.darkroom', 'empfang_anmeldung', 0.9, 0.05, [6]], ['act2.darkroom', 'aquarium', 1.3, 1.45, [5]], ['act2.darkroom', 'empfang_telefon', 0.9, 0.1, [6]],
  ['act3.fakejuna', 'maske_stuhl_1', 1.3, 0.8, [0.5, 10]], ['act3.fakejuna', 'schnitt_band_b', 1.1, 1, [2]], ['act3.fakejuna', 'gang_bild1', 1.3, 0, [0, 1]], ['act3.fakejuna', 'geraeusch_wind', 1.4, 0.7, [1]],
  ['act2.darkroom', 'maske_schalter', 0.9, 0, [1, 9]], ['act3.light', 'studio_schalter', 0.9, 0, [0.3]], ['act3.fakejuna', 'sicherungen.0', 1, 0, [0.4, 2.5]],
].filter((f) => !positionals.length || positionals.includes(f[1]));
const out = join(root, 'playtest-out/anfassen'); mkdirSync(out, { recursive: true });
const server = await serve({ noBuild: o['no-build'] }), browser = await launch();
let code = 0;
const abschnitt = async (phase) => {
  const page = await openPage(browser, { width: 960, height: 540 }, 'de', { cap: 60, until: '' });
  page.on('pageerror', (e) => { console.error(String(e)); code = 1; });
  page.on('console', (m) => { if (m.type() === 'error' && m.text().includes('[anfassen]')) { console.error(m.text()); code = 1; } });
  await page.goto(`${server.url}/?debug=1&mock=1&fresh=1&phase=${phase}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.phase && window.__game.time.now > 3, null, { timeout: 90000, polling: 100 });
  await page.evaluate(() => {
    const g = window.__game, a = g.services.get('audio'), play = a.play.bind(a);
    window.__bot.hold = true; window.__klang = [];
    a.play = (id, q) => { window.__klang.push([g.time.now, id]); return play(id, q); };
    window.__step = (s) => { for (const end = g.time.now + s; g.time.now < end;) window.__bot.step(); };
    // Ziele des Abschnitts ruhen lassen, sonst tritt das Beiwerk zurück
    g.bus.emit('story:goal', { id: -1, clear: true });
  });
  for (const [, id, weit, hoch, bilder, spricht] of FAELLE.filter((f) => f[0] === phase)) {
    const info = await page.evaluate(({ id, weit, hoch }) => {
      const g = window.__game, w = window.__world, p = w.prop(id.split('.')[0]), at = p.group.getWorldPosition(g.player.position.clone()), it = g.interaction.get(`anfassen:${id}`) ?? g.interaction.get(`world:${id}`);
      const versuch = [];
      const vorn = p.group.rotation.y;
      // Von vorn, sonst rundherum, bis der Punkt frei ist
      for (let k = 0; k < 8; k++) {
        const a = vorn + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.7, V = at.clone(); V.x += Math.sin(a) * weit; V.z += Math.cos(a) * weit; V.y = w.room(p.roomId).def.y ?? 0;
        g.player.teleport(V, Math.atan2(-(at.x - V.x), -(at.z - V.z)), 0); window.__step(0.12);
        const e = g.render.camera.position.clone().setFromMatrixPosition(g.render.camera.matrixWorld), d = Math.hypot(at.x - e.x, at.z - e.z);
        g.player.teleport(g.player.position.clone(), Math.atan2(-(at.x - e.x), -(at.z - e.z)), Math.atan2(at.y + hoch - e.y, d)); window.__step(0.25);
        if (g.interaction.focusedId === it?.id) break;
        versuch.push(g.interaction.focusedId);
      }
      window.__klang.length = 0; window.__t0 = g.time.now;
      const text = it?.prompt() ?? null, da = g.interaction.focusedId === it?.id;
      if (da) it.onInteract(g);
      return { text, da, raum: w.currentRoom, versuch };
    }, { id, weit, hoch });
    if (!info.da) { console.log(`FEHLT ${phase} ${id}: nicht angeboten (${JSON.stringify(info)})`); code = 1; continue; }
    if (spricht) { await page.evaluate(() => { const g = window.__game; window.__step(2); g.input.down.add('KeyV'); window.__step(0.9); g.input.down.delete('KeyV'); }); }
    let war = 0;
    for (const s of bilder) {
      await page.evaluate((d) => window.__step(d), Math.max(0.02, s - war)); war = s;
      // Der Testspieler malt sonst nicht. Ein paar Bilder nacheinander, bis sich die Helligkeit eingestellt hat.
      const url = await page.evaluate(() => { for (let i = 0; i < 6; i++) window.__bot.pipe(0.25); return window.__game.render.renderer.domElement.toDataURL('image/jpeg', 0.85); });
      writeFileSync(join(out, `${phase}-${id}-${s}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
    const klang = await page.evaluate(() => { window.__step(1); return window.__klang.map(([t, n]) => `${(t - window.__t0).toFixed(1)} ${n}`).join(', '); });
    console.log(`ok    ${phase} ${id} „${info.text}“: ${klang}`);
  }
  await page.close();
};
try { await Promise.all([...new Set(FAELLE.map((f) => f[0]))].map(abschnitt)); } catch (e) { console.error(e.message); code = 1; }
await browser.close(); await server.close();
process.exit(code);
