#!/usr/bin/env node
/**
 * Automatischer Testspieler: spielt das gebaute Spiel in Teilstücken gleichzeitig durch und meldet Hänger und Fehler.
 *   npm run playtest                                  alles
 *   npm run playtest -- --from act3.calls --to act3.tv   nur ein Stück (--to = Abschnitt, bei dem Schluss ist)
 *   npm run playtest -- --from ending.b               ein Ende bis ins Hauptmenü
 *   Weitere: --lang en, --difficulty visit|donation|full, --mode lazy|blinky|turn|letter|silent|pad (alles über ein nachgemachtes Gamepad),
 *   zweit (zweiter Durchgang), idle|wander|full|stay|quit|die|look (menschliche Fehler, siehe human.js), --at 5 (Zeitpunkt der Störung), --seed 3, --cap 60 (Prozent-Deckel), --minutes 4 (Höchstdauer je Stück), --no-build
 * --demo: die Demo (docs/demo.md), vom Anfang oder --from bis zu ihrer letzten Tafel
 * Endet mit Code 1 bei Hängern, Abbrüchen oder Seitenfehlern. Protokolle: playtest-out/*.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, phaseOrder, root, serve } from './common.mjs';

const { values: opt } = parseArgs({ options: {
  from: { type: 'string' }, to: { type: 'string' }, mode: { type: 'string' },
  lang: { type: 'string', default: 'de' }, difficulty: { type: 'string', default: 'donation' }, at: { type: 'string', default: '0' }, seed: { type: 'string', default: '0' }, cap: { type: 'string', default: '60' }, minutes: { type: 'string', default: '4' }, 'no-build': { type: 'boolean', default: false }, demo: { type: 'boolean', default: false },
} });

/** Anfänge der Teilstücke, so gewählt, dass alle etwa gleich lang dauern. */
const STARTS = opt.mode && ['idle', 'wander', 'full', 'quit', 'die', 'look', 'stay'].includes(opt.mode)
  ? ['act2.blind1', 'act2.control', 'act2.darkroom', 'act3.tv', 'act3.fakejuna', 'act3.show', 'act3.decoy', 'act3.boiler', 'act3.dontlook', 'act4.stairs', 'act4.place', 'act4.corridor'] // dauern länger, dafür ohne Akt 1
  : ['act1.start', 'act2.kitchen', 'act3.fakejuna', 'act3.dontlook', 'act4.place'];

const order = [...phaseOrder(), 'ending.a', 'ending.b', 'ending.c', 'ending.d']; // Enden nur einzeln, mit --from
for (const id of [...STARTS, opt.from, opt.to]) if (id && !order.includes(id)) { console.error(`Unbekannter Abschnitt: ${id}`); process.exit(2); }
const parts = opt.from || opt.to || opt.demo
  ? [{ from: opt.from ?? order[0], to: opt.to ?? '' }]
  : STARTS.map((from, i) => ({ from, to: STARTS[i + 1] ?? '' }));

const out = join(root, 'playtest-out');
mkdirSync(out, { recursive: true });

async function play(browser, url, { from, to }) {
  const messages = {}, pageErrors = [], spuk = {};
  const page = await openPage(browser, { width: 640, height: 360 }, opt.lang, { ohneBild: 1, cap: +opt.cap, until: to, at: +opt.at, seed: +opt.seed, ...(opt.mode && { [opt.mode]: 1 }) });
  // --mode zweit: jemand, der das Spiel schon einmal beendet hat. Ihm begegnet seine erste Aufnahme (src/weichen).
  if (opt.mode === 'zweit') await page.addInitScript(() => localStorage.setItem('horrorgame.achievements.v1', JSON.stringify({ version: 1, unlocked: {}, stats: { endings: 1 } })));
  page.on('console', (m) => {
    const s = /^\[(?:dread|weichen)\] (.+)/.exec(m.text())?.[1]; if (s) spuk[s] = (spuk[s] ?? 0) + 1;
    if (!['error', 'warning'].includes(m.type()) || m.text().includes('GL Driver')) return;
    const t = m.text().slice(0, 300); messages[t] = (messages[t] ?? 0) + 1;
  });
  // Der Vorschau-Server schickt statt einer fehlenden Datei die Startseite: So fällt auf, wenn der Demo-Bau zu viel weglässt.
  page.on('response', (r) => { const path = new URL(r.url()).pathname; if (path !== '/' && r.headers()['content-type']?.includes('text/html')) pageErrors.push(`Datei fehlt: ${path}`); });
  page.on('pageerror', (e) => pageErrors.push(String(e.stack ?? e).slice(0, 500)));
  // Auf langsamen Rechnern (GitHub) belegen die anderen Teilstücke die CPU, dann dauert schon das Laden lange.
  await page.goto(gameUrl(url, from, 1, opt.difficulty), { waitUntil: 'domcontentloaded', timeout: 120_000 });
  const t0 = Date.now();
  while (Date.now() - t0 < +opt.minutes * 60000) {
    await new Promise((r) => setTimeout(r, 1000));
    if (await page.evaluate(() => window.__bot.done || window.__bot.stop)) break;
  }
  const r = await page.evaluate(() => {
    const { done, now, phases, stuck, log, gives, goal, pos, room, last, lines, padUsed, disturbed, returned, toys } = window.__bot;
    return { done: !!done, now: now ?? 0, phases, stuck, log, gives, goal, pos, room, last, padUsed, disturbed, returned, toys, lastLines: lines.slice(-5) };
  });
  await page.close();
  r.messages = messages; r.spuk = spuk; r.pageErrors = pageErrors; r.wall = Math.round((Date.now() - t0) / 1000);
  r.ok = r.done && !r.stuck.length && !pageErrors.length && !r.log.some((l) => /^(BOT|GAME:STUCK)/.test(l));
  writeFileSync(join(out, `${from}.json`), JSON.stringify(r, null, 1));
  return r;
}

const server = await serve({ noBuild: opt['no-build'], demo: opt.demo });
const browser = await launch();
const queue = [...parts], results = new Map();
await Promise.all(Array.from({ length: Math.min(parts.length, availableParallelism()) }, async () => {
  for (let p = queue.shift(); p; p = queue.shift()) results.set(p, await play(browser, server.url, p));
}));
await browser.close();
await server.close();

let minutes = 0, failed = false;
for (const p of parts) {
  const r = results.get(p);
  minutes += r.now / 60; failed ||= !r.ok;
  console.log(`\n${r.ok ? 'OK    ' : 'FEHLER'} ${p.from} bis ${p.to || 'Ende'}: ${(r.now / 60).toFixed(1)} Spielminuten in ${r.wall} s`);
  console.log('  ' + r.phases.map((x) => `${x.id} ${x.dur ?? '-'}s`).join(', '));
  if (r.returned) console.log('  gestört und zurück:', r.returned.join(', '));
  console.log('  Spuk: ' + (Object.entries(r.spuk).map(([id, n]) => (n > 1 ? `${id} ${n}x` : id)).join(', ') || 'keiner'));
  for (const s of r.stuck) console.log('  HÄNGER', JSON.stringify(s));
  if (!r.done) console.log('  NICHT FERTIG bei', JSON.stringify({ goal: r.goal, pos: r.pos, room: r.room, last: r.last, lines: r.lastLines }));
  for (const e of new Set(r.pageErrors)) console.log('  SEITENFEHLER', e);
  for (const l of r.log.slice(0, 5)) console.log('  PROTOKOLL', l.slice(0, 300));
  for (const [m, n] of Object.entries(r.messages)) console.log(`  Meldung ${n}x`, m);
}
console.log(`\n${failed ? 'FEHLGESCHLAGEN' : 'BESTANDEN'}, zusammen ${minutes.toFixed(0)} Spielminuten (Untergrenze: kennt jeden Weg, zögert nie)`);
process.exit(failed ? 1 : 0);
