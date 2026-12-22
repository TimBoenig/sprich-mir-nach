#!/usr/bin/env node
/**
 * Bilder der Mappe (Taste M) mit vielen Einträgen: node tools/playtest/buch.mjs [ordner] [--lang en] [--phase act4.room] [--size 1920x1080] [--no-build] [--leer]
 * Zeigt Aufschlagen, Umblättern in Einzelbildern und jede Doppelseite.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gameUrl, launch, serve } from './common.mjs';

const { values: opt, positionals: [out = 'playtest-out/buch'] } = parseArgs({ allowPositionals: true, options: {
  lang: { type: 'string', default: 'de' }, phase: { type: 'string', default: 'act4.room' }, size: { type: 'string', default: '1920x1080' }, 'no-build': { type: 'boolean', default: false }, leer: { type: 'boolean', default: false },
} });
const [width, height] = opt.size.split('x').map(Number);
mkdirSync(out, { recursive: true });
const server = await serve({ noBuild: opt['no-build'] });
const browser = await launch();
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width, height }, locale: opt.lang === 'en' ? 'en-US' : 'de-DE' });
  page.on('pageerror', (e) => { console.error('FEHLER', e.message); code = 1; });
  // Eigene Uhr für die Bildschleife: läuft von selbst, bis __hand gesetzt ist, dann nur noch über __bild(ms).
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let q = [], t = 0;
    window.requestAnimationFrame = (f) => (window.__hand ? q.push(f) : raf((x) => { t = x; window.__hand ? q.push(f) : f(x); }));
    window.__bild = (ms) => { t += ms; const l = q; q = []; for (const f of l) f(t); };
  });
  await page.goto(gameUrl(server.url, opt.phase), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction((p) => window.__game?.director.current === p, opt.phase, { timeout: 90000 });
  await page.waitForTimeout(6000);
  await page.evaluate((leer) => {
    const g = window.__game, m = g.services.get('mappe');
    window.__hand = true;
    g.render.setPipeline(() => {});
    if (leer) return;
    g.bus.emit('story:goal', { id: 9e6, text: 'Leg Junas Platte auf den Plattenspieler' });
    for (const [speaker, text] of [['JUNA', 'Du bist schon weit gekommen.'], ['JUNA', 'Hier war lange niemand mehr. Fass ruhig alles an.'], ['VORGAENGER', 'Glauben Sie dem Tag nicht.'], ['JUNA', 'Leg die Platte auf. Bitte.']]) g.bus.emit('story:line', { id: 'x', speaker, text, seconds: 1 });
    for (const n of ['FILM', 'KIPP', 'AUGEN', 'NACHHALL', 'ZAHL', 'SUMMEN', 'BLINZELN', 'LAMPE', 'JUNA', 'KABINE', 'ROHLING', 'ABGLEICH', 'PLAN', 'STIMME', 'NAME', 'BLIND', 'STROM', 'KOPIE', 'FALSCH']) m.note(n);
    for (const f of ['01', '03', '05', 'M1', '06', '07', 'M2', '13', '20', '16', '17', 'B1', 'M4', '10', '21']) m.fund(f);
    m.note('HAND');
  }, opt.leer);
  await page.waitForTimeout(300);
  const bild = async (name) => { await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 88 }); };
  const taste = (c) => page.evaluate((x) => window.dispatchEvent(new KeyboardEvent('keydown', { code: x, cancelable: true })), c);
  const vor = (ms) => page.evaluate((x) => { window.__bild(0); for (let i = 0; i < x; i += 20) window.__bild(20); }, ms);
  await taste('KeyM');
  for (const [i, ms] of [120, 160, 140].entries()) { await vor(ms); await bild(`0-auf-${i}`); }
  await vor(900);
  await page.waitForTimeout(500);
  await taste('KeyD');
  for (const [i, ms] of [120, 120, 120, 120, 100].entries()) { await vor(ms); await bild(`1-blatt-${i}`); }
  await vor(900);
  await taste('KeyA');
  await vor(900);
  for (let i = 0; i < 30; i++) {
    await bild(`2-seite-${String(i).padStart(2, '0')}`);
    const ende = await page.evaluate(() => !!document.querySelector('#story-mappe .seite.r.ende'));
    if (ende) break;
    await taste('KeyD');
    await vor(900);
  }
  await taste('KeyS');
  await vor(260);
  await bild('3-sprung');
  await vor(900);
  await taste('KeyM');
  await page.waitForTimeout(400);
  const zu = await page.evaluate(() => !document.querySelector('#story-mappe.on') && !window.__game.time.paused);
  if (!zu) { console.error('Mappe schließt nicht'); code = 1; }
  if (!opt.leer) {
    await page.evaluate(() => { const l = window.__game.services.get('mappe'); void l.audit(['F1', 'SUMMEN', 'LAMPE', 'F2', 'AUGEN'], 3); });
    await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelector('[data-notiz="1"]').click());
    await bild('4-pruefblatt');
  }
  console.log(out);
} catch (e) { console.error(e); code = 1; }
await browser.close();
await server.close();
process.exit(code);
