#!/usr/bin/env node
/**
 * Lädt in jedem Abschnitt mittendrin die Seite neu, klickt im Hauptmenü auf „Weiter“ und spielt den Abschnitt zu Ende.
 *   node tools/playtest/reload.mjs [--at 12] [--phases act3.boiler,act3.plan] [--no-build]
 */
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, phaseOrder, serve } from './common.mjs';

const { values: opt } = parseArgs({ options: { at: { type: 'string', default: '12' }, phases: { type: 'string' }, workers: { type: 'string', default: '4' }, 'no-build': { type: 'boolean', default: false } } });
const order = phaseOrder(), queue = opt.phases ? opt.phases.split(',') : [...order];
const server = await serve({ noBuild: opt['no-build'] }), browser = await launch();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;

async function until(page, fn, arg, ms) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(300)) if (await page.evaluate(fn, arg).catch(() => false)) return true;
  return false;
}

async function check(phase) {
  const context = await browser.newContext(), errors = [];
  const open = (o) => openPage({ newPage: (v) => context.newPage(v) }, { width: 640, height: 360 }, 'de', o);
  const first = await open({ cap: 60, ohneBild: 1 });
  await first.goto(gameUrl(server.url, phase), { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const there = await until(first, ([p, at]) => { const b = window.__bot; return b.phases.at(-1)?.id !== p && b.phases.length > 1 || (b.now ?? 0) >= at; }, [phase, +opt.at], 60_000);
  await first.evaluate(() => { const s = window.__game.save; s.data.checkpoint ??= 'act1.start'; s.write(); }); // den ersten Speicherpunkt hat im echten Spiel jeder
  await first.close();
  const page = await open({ cap: 60, ohneBild: 1, resumed: phase });
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 300)));
  await page.goto(`${server.url}/?debug=1&mock=1`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const next = await until(page, (p) => { const l = window.__bot.phases.map((x) => x.id).filter((x) => !x.startsWith('boot')); return window.__bot.stop || l.length > 1 || (l[0] && l[0] !== p); }, phase, 240_000);
  const r = await page.evaluate(() => { const b = window.__bot; return { path: b.phases.map((x) => x.id), stuck: b.stuck, goal: b.goal, room: b.room, last: b.last, log: b.log.slice(0, 3) }; });
  await context.close();
  const ok = there && next && !r.stuck.length && !errors.length && !r.log.length && r.path.includes(phase);
  if (!ok) failed++;
  console.log(ok ? 'OK    ' : 'FEHLER', phase, ok ? '' : JSON.stringify({ there, next, ...r, errors }));
}

await Promise.all(Array.from({ length: +opt.workers }, async () => { for (let p = queue.shift(); p; p = queue.shift()) await check(p).catch((e) => { failed++; console.log('FEHLER', p, String(e).slice(0, 300)); }); }));
await browser.close(); await server.close();
console.log(failed ? `${failed} FEHLGESCHLAGEN` : 'BESTANDEN');
process.exit(failed ? 1 : 0);
