#!/usr/bin/env node
/**
 * Was sieht jemand ohne Vorwissen? Spielt mit dem Testspieler durch und schreibt mit, was auf dem Bildschirm steht: Untertitel, Ziel, Regel, Tipp,
 * Meldungen. Findet dabei Stellen, an denen man frei herumlaufen kann und der Zielkasten leer ist („ziellos“). „Hör zu“ gilt nicht als leer.
 *   node tools/playtest/neuling.mjs                         Bericht über alles: playtest-out/neuling/<abschnitt>.txt, Übersicht im Terminal,
 *                                                           dazu je Akt, wie viel Text im Bild steht
 *   node tools/playtest/neuling.mjs --from act3.decoy --to act3.regler --bilder   dazu je Ziel ein Bild, 1,5 s nach Beginn
 *   Weitere: --lang en, --no-build, --minutes 12 (Höchstdauer je Stück)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, phaseOrder, root, serve } from './common.mjs';

const { values: opt } = parseArgs({ options: {
  from: { type: 'string' }, to: { type: 'string' }, lang: { type: 'string', default: 'de' }, bilder: { type: 'boolean', default: false },
  minutes: { type: 'string', default: '12' }, 'no-build': { type: 'boolean', default: false },
} });
const STARTS = ['act1.start', 'act2.blind1', 'act2.foley', 'act3.calls', 'act3.fakejuna', 'act3.blindwalk', 'act3.boiler', 'act3.dontlook', 'act4.stairs', 'act4.place', 'act4.corridor'];
const order = phaseOrder();
for (const id of [opt.from, opt.to]) if (id && !order.includes(id)) { console.error(`Unbekannter Abschnitt: ${id}`); process.exit(2); }
const at = (id) => order.indexOf(id), first = opt.from ?? order[0];
const starts = [first, ...STARTS.filter((id) => at(id) > at(first) && (!opt.to || at(id) < at(opt.to)))];
const parts = starts.map((from, i) => ({ from, to: starts[i + 1] ?? opt.to ?? '' }));
const out = join(root, 'playtest-out/neuling');
mkdirSync(out, { recursive: true });

/** Läuft in der Seite: hängt sich an die Anzeige und schreibt mit. */
function record({ bilder }) {
  const B = window.__bot, L = B.neu = { log: [], idle: [], want: null, full: {} };
  const seen = new Set();
  let wired = false, last = '', idleAt = null, idleSaid = '', empty = true;
  const strip = (h) => String(h ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const add = (kind, text) => { const g = window.__game; L.log.push({ t: +g.time.now.toFixed(1), phase: g.director.current, kind, text }); };
  const watch = () => {
    const g = window.__game;
    if (g && B.phase && !wired) {
      wired = true;
      const ui = g.services.get('ui');
      const wrap = (name, f) => { const was = ui[name]?.bind(ui); if (was) ui[name] = (...a) => { f(...a); return was(...a); }; };
      wrap('subtitle', (text, o) => { if (text) { idleSaid = strip(text); add('UT', `${o?.speaker ? `${o.speaker}: ` : ''}${idleSaid}`); } });
      wrap('notice', (text) => add('MELDUNG', strip(text)));
      wrap('setObjective', (v) => {
        empty = !v;
        if (!v) return;
        const line = [v.text, v.detail && `(${v.detail})`, v.count && `[${v.count}]`, v.key && `<${typeof v.key === 'string' ? v.key : JSON.stringify(v.key)}>`, v.sign && `ZEICHEN ${v.sign}`,
          v.ruleOn && v.rule && `REGEL + ${v.rule.yes} ! ${v.rule.no}`, v.whyOn && `WOZU ${v.why}`, v.hint && `TIPP ${v.hint}`].filter(Boolean).join(' ');
        if (line !== last) { last = line; add('KASTEN', line); }
      });
      g.bus.on('phase:change', (e) => add('ABSCHNITT', e.to));
      g.bus.on('completeness:change', (e) => { if (e.kind && Math.abs(e.to - e.from) >= 0.5) add('PROZENT', `${(e.to - e.from).toFixed(1)} ${e.kind}`); });
      g.bus.on('story:goal', (e) => {
        if (e.clear) return;
        add('ZIEL', `${e.kind ?? ''} ${e.target ?? ''} ${e.sense ?? ''}`.trim());
        const key = `${g.director.current}|${(e.text ?? e.target ?? '').replace(/\d/g, '')}|${e.kind}`;
        if (bilder && !seen.has(key)) { seen.add(key); L.next = { at: g.time.now + 1.5, name: `${String(seen.size).padStart(3, '0')}_${g.director.current}` }; }
      });
      let tick = 0;
      g.timers.every(0.25, () => {
        tick++;
        // Wie voll ist das Bild? Textblöcke ohne Untertitel, nur während gespielt wird.
        if (!g.time.paused && !document.body.classList.contains('film-on') && /^act/.test(g.director.current) && !g.services.get('ui').isMenuOpen?.()) {
          const hush = !!document.querySelector('.ui-root.hush');
          const on = ['.hud .plan.on', '.hud .tasks.on', '.hud .complete.on', '.hud .loud.on', '.toast.on', '.lesson.on', '.coach.on'].flatMap((q) => [...document.querySelectorAll(q)]).filter((n) => !(hush && n.matches('.plan, .complete, .loud, .toast')));
          const act = g.director.current.slice(0, 4), f = L.full[act] ??= { ticks: 0, none: 0, blocks: 0, chars: 0, many: 0 };
          f.ticks++; f.blocks += on.length; f.none += on.length === 0; f.many += on.length > 2;
          f.chars += on.reduce((n, x) => n + x.innerText.trim().length, 0);
        }
        const free = g.input.enabled && !g.player.movementLocked && !g.time.paused && !document.body.classList.contains('film-on') && /^act/.test(g.director.current) && !g.services.get('ui').isMenuOpen?.();
        const aimless = free && empty;
        if (aimless && idleAt === null) idleAt = { t: g.time.now, phase: g.director.current, said: idleSaid };
        if (!aimless && idleAt) { const d = g.time.now - idleAt.t; if (d >= 6) { L.idle.push({ ...idleAt, d: +d.toFixed(0) }); add('ZIELLOS', `${d.toFixed(0)} s frei bei leerem Kasten, seit „${idleAt.said}“`); } idleAt = null; }
      }, 'neuling');
    }
    if (wired && L.next && g.time.now >= L.next.at && !B.hold && !g.time.paused) { L.want = L.next; L.next = null; B.hold = true; }
    window.__realT(watch, 1);
  };
  watch();
}

async function play(browser, url, { from, to }) {
  const page = await openPage(browser, { width: 960, height: 540 }, opt.lang, { cap: 60, until: to });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(record, { bilder: opt.bilder });
  await page.goto(gameUrl(url, from, 0), { waitUntil: 'domcontentloaded', timeout: 120_000 });
  const t0 = Date.now();
  while (Date.now() - t0 < +opt.minutes * 60000) {
    await new Promise((r) => setTimeout(r, 150));
    const st = await page.evaluate(() => ({ end: window.__bot.done || window.__bot.stop, want: window.__bot.neu?.want }));
    if (st.end) break;
    if (!st.want) continue;
    // Zeit fast anhalten, zeichnen, Bild, weiter (wie shot.mjs)
    await page.evaluate(() => {
      const B = window.__bot, g = window.__game; let n = 0;
      g.bus.emit('decay:set', { value: g.flags.get('decay') ?? 0, instant: true }); // wächst sonst nur, wenn gezeichnet wird
      B.neu.want = null; B.drawn = false; B.scale = g.time.scale; g.time.scale = 0.01;
      g.render.setPipeline(() => { B.pipe(0.25); if (++n >= 16) { B.hold = true; B.drawn = true; } });
      B.hold = false;
    });
    // Geht gerade ein Menü oder ein Film auf, wird nicht gezeichnet: dann ohne dieses Bild weiter
    const drawn = await page.waitForFunction(() => window.__bot.drawn, null, { timeout: 30000, polling: 100 }).catch(() => null);
    if (drawn) await page.screenshot({ path: join(out, `${st.want.name}.jpg`), type: 'jpeg', quality: 80 });
    await page.evaluate(() => { const B = window.__bot, g = window.__game; g.time.scale = B.scale; g.render.setPipeline(() => { g.render.scene.updateMatrixWorld(); }); B.hold = false; });
  }
  const r = await page.evaluate(() => ({ ...window.__bot.neu, done: !!window.__bot.done, stuck: window.__bot.stuck }));
  await page.close();
  writeFileSync(join(out, `${from}.txt`), r.log.map((l) => (l.kind === 'ABSCHNITT' ? `\n=== ${l.text} ===` : `${String(l.t).padStart(7)} ${l.kind.padEnd(8)} ${l.text}`)).join('\n'));
  return { ...r, errors };
}

const server = await serve({ noBuild: opt['no-build'] });
const browser = await launch();
const queue = [...parts], results = new Map();
await Promise.all(Array.from({ length: Math.min(parts.length, availableParallelism()) }, async () => {
  for (let p = queue.shift(); p; p = queue.shift()) results.set(p, await play(browser, server.url, p));
}));
await browser.close();
await server.close();
const full = {};
for (const { full: f } of results.values()) for (const [act, v] of Object.entries(f)) for (const [k, n] of Object.entries(v)) (full[act] ??= {})[k] = (full[act][k] ?? 0) + n;
console.log('Text im Bild ohne Untertitel: Zeichen und Blöcke im Schnitt, Anteil ganz leer, Anteil mit mehr als zwei Blöcken');
for (const [act, f] of Object.entries(full).sort()) console.log(`  ${act}  ${(f.chars / f.ticks).toFixed(0).padStart(4)} Zeichen  ${(f.blocks / f.ticks).toFixed(1)} Blöcke  leer ${(f.none / f.ticks * 100).toFixed(0)} %  voll ${(f.many / f.ticks * 100).toFixed(0)} %`);
for (const p of parts) {
  const r = results.get(p);
  console.log(`\n${r.done ? 'fertig' : 'NICHT FERTIG'} ${p.from} bis ${p.to || 'Ende'}${r.stuck.length ? ` Hänger: ${JSON.stringify(r.stuck)}` : ''}${r.errors.length ? ` Fehler: ${r.errors.join(' | ')}` : ''}`);
  for (const i of r.idle) console.log(`  ziellos ${String(i.d).padStart(3)} s  ${i.phase}  nach „${i.said.slice(0, 90)}“`);
}
