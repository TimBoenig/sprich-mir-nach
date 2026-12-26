#!/usr/bin/env node
/**
 * Macht an jeder Verfolgung absichtlich das Falsche (oder das Kluge) und zeigt, was es kostet und wie lange der Weg zurück dauert:
 *   node tools/playtest/gefahr.mjs                     alle Fälle
 *   node tools/playtest/gefahr.mjs kopie-steht tuer-zu --difficulty full --no-build
 * --bild 1.5 hält jeden Fall so viele Sekunden nach dem ersten Kontakt an und macht ein Bild nach playtest-out/gefahr/.
 * Endet mit Code 1, wenn ein Fall nicht so ausgeht wie erwartet (`gut` am Fall) oder hängen bleibt.
 */
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { gameUrl, launch, openPage, serve } from './common.mjs';

const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { difficulty: { type: 'string', default: 'donation' }, 'no-build': { type: 'boolean', default: false }, protokoll: { type: 'boolean', default: false }, bild: { type: 'string' } } });

/** `spiel` läuft im Browser vor jeder Entscheidung des Testspielers: true = übernimmt. m: Merkzettel des Falls. */
const FAELLE = {
  'kopie-steht': { from: 'act4.corridor', to: 'act4.morning', gut: (r) => r.beruehrt >= 2 && r.zurueck === 1,
    spiel: (g, goal, api, m) => { if (!goal?.target || m.zurueck) return false; api.release(); return true; } },
  'kopie-geht': { from: 'act4.corridor', to: 'act4.morning', gut: (r) => (r.beruehrt >= 1 || opt.difficulty === 'visit') && r.fertig,
    spiel: () => { window.__bot.slow = 1; return false; } },
  'publikum-steht': { from: 'act3.show', to: 'act3.blindwalk', gut: (r) => r.beruehrt >= 2 && r.zurueck >= 1,
    spiel: (g, goal, api, m) => { if (goal?.rule !== 'crowd' || m.zurueck) return false; api.release(); return true; } },
  'publikum-geht': { from: 'act3.show', to: 'act3.blindwalk', gut: (r) => (r.beruehrt >= 1 || opt.difficulty === 'visit') && r.fertig, spiel: () => { window.__bot.slow = 1; return false; } },
  'publikum-ruft': { from: 'act3.show', to: 'act3.blindwalk', gut: (r) => r.chor >= 2 && r.fertig,
    spiel: (g, goal, api, m) => { window.__bot.slow = 1; if (goal?.rule !== 'crowd') return false; api.key('ShiftLeft', false); api.walk(goal.target, 0.5); api.key('KeyV', g.time.now % 2 < 0.5); return true; } },
  'tuer-steht': { from: 'act3.lures', to: 'act3.cutting', gut: (r) => r.tode === 1 && r.fertig,
    spiel: (g, goal, api, m) => { if (m.tode || !goal || goal.rule !== 'lures' && goal.rule !== 'shut') return false; if (goal.rule === 'shut') { api.release(); if (window.__bot.bild !== undefined && !m.steht) { m.steht = 1; g.player.teleport(g.player.position.clone().set(4.5, g.player.position.y, -12)); } return true; } return m.klinke(g, api, 'lure.door1'); } },
  'tuer-zu': { from: 'act3.lures', to: 'act3.cutting', gut: (r) => r.tode === 0 && r.zu === 2 && r.fertig,
    spiel: (g, goal, api, m) => {
      if (goal?.rule === 'shut') { if (m.offen !== goal.id) { m.offen = goal.id; m.zu++; } api.release(); if (g.time.now - api.goalAt > 1.2) api.tap('KeyE'); return true; }
      return goal?.rule === 'lures' && m.zu < 2 ? m.klinke(g, api, m.zu ? 'lure.door2' : 'lure.door1') : false;
    } },
  'margit-blinzelt': { from: 'act2.kitchen', to: 'act2.foley', gut: (r) => r.tode === 1 && r.fertig,
    // Während Juna erklärt, ist Margit noch harmlos: stehen bleiben, sonst ist der Testspieler vorher zur Tür hinaus
    spiel: (g, goal, api, m) => { if (goal?.target !== 'zone.hall' || m.tode) return false; api.release(); if (window.__bot.frames % 30 === 0) api.tap('KeyJ'); return true; } },
  'rohlinge-blinzelt': { from: 'act2.blanks', to: 'act2.listen1', gut: (r) => r.tode === 1 && r.fertig,
    spiel: (g, goal, api, m) => { if (goal?.rule !== 'blanks' || m.tode) return false; api.release(); if (window.__bot.frames % 12 === 0) api.tap('KeyJ'); return true; } },
  'strom-blinzelt': { from: 'act3.blackout', to: 'act3.boiler', gut: (r) => r.tode === 1 && r.fertig,
    spiel: (g, goal, api, m) => { if (goal?.target !== 'blanks.fuse' || m.tode || (window.__bot.fuse ?? []).filter(Boolean).length < 2) return false; api.release(); if (window.__bot.frames % 12 === 0) api.tap('KeyJ'); return true; } },
  'spind-guckt': { from: 'act3.boiler', to: 'act3.dorm', gut: (r) => r.tode === 1 && r.fertig,
    spiel: (g, goal, api, m) => { if (goal?.sense !== 'eyes' || m.tode) return false; if (m.augen !== goal.id) { m.augen = goal.id; m.besuch = (m.besuch ?? 0) + 1; } if (m.besuch < 2) return false; api.release(); return true; } },
  'band-steht': { from: 'act4.erase', to: 'act4.corridor', gut: (r) => r.beruehrt >= 2 && Math.min(...r.abstand) > 6 && r.fertig,
    spiel: (g, goal, api, m) => { if (goal?.rule !== 'erase' || m.beruehrt >= 3) return false; api.release(); return true; } },
  regale: { from: 'act4.archive', to: 'act4.room', gut: (r) => r.beruehrt === 0 && r.fertig, spiel: () => false },
  'lauscher-still': { from: 'act3.decoy', to: 'act3.plan', gut: (r) => r.horcht >= 1 && r.beruehrt === 0 && r.fertig, spiel: (g, goal, api, m) => m.imWeg(g, goal, api, false) },
  'lauscher-laut': { from: 'act3.decoy', to: 'act3.plan', gut: (r) => r.horcht >= 1 && r.beruehrt >= 1 && r.fertig, spiel: (g, goal, api, m) => m.imWeg(g, goal, api, true) },
};

function einbauen(quelle) {
  const spiel = (0, eval)(`(${quelle})`), B = window.__bot, alt = window.__human;
  const m = (B.m = { beruehrt: 0, zurueck: 0, tode: 0, chor: 0, zu: 0, horcht: 0, gekostet: 0, log: [], abstand: [], wieder: [] });
  const kontakt = () => { m.kontakt ??= window.__game.time.now; };
  let verdrahtet = false, gestorben = 0, vorher = null;
  /** Hingehen und die falsche Tür öffnen. */
  m.klinke = (g, api, name) => {
    const it = [...g.interaction.items.values()].find((i) => i.id.endsWith(':' + name)); if (!it) return false;
    if (['walk', 'door', 'frei'].includes(api.walk(name, 1.1))) return true;
    api.key('KeyW', false); api.aim(it.object, Math.floor(g.time.now * 5)); if (g.interaction.focusedId === it.id) api.tap('KeyE');
    return true;
  };
  /** Dem Lauscher im Gang in den Weg stellen, bis er einmal gehorcht hat und weg ist. */
  m.imWeg = (g, goal, api, laut) => {
    if (goal?.rule !== 'decoy' || m.gehorcht && g.time.now - m.gehorcht > 9 || m.beruehrt) return false;
    api.release(); const p = g.player.position;
    if (!m.steht) { m.steht = 1; g.player.teleport(p.clone().set(4.3, p.y, -13.5)); }
    if (laut && m.gehorcht && g.time.now - m.gehorcht > 1.5) api.key('KeyV', true);
    return true;
  };
  window.__human = (g, goal, api) => {
    if (!verdrahtet) {
      verdrahtet = true;
      const wann = () => +g.time.now.toFixed(1), log = (t) => m.log.push(`${wann()} ${t}`);
      g.bus.on('completeness:change', (e) => { if (e.kind === 'give.reached') { if (m.beruehrt++) m.abstand.push(+(g.time.now - m.zuletzt).toFixed(1)); m.zuletzt = g.time.now; m.gekostet += e.to - e.from; log(`berührt +${(e.to - e.from).toFixed(0)}`); } });
      g.bus.on('player:death', () => { m.tode++; gestorben = g.time.now; vorher = goal0; log('gefangen'); });
      let goal0 = null;
      g.bus.on('story:goal', (e) => {
        if (e.clear) return; if (['shut', 'flee', 'crowd'].includes(e.rule)) kontakt(); goal0 = e.text; log('Ziel ' + (e.text ?? e.target));
        if (gestorben && e.text === vorher) { m.wieder.push(+(g.time.now - gestorben).toFixed(1)); gestorben = 0; }
      });
      g.bus.on('story:cue', (e) => {
        if (e.id === 'publikum:nachsprechen') { if (++m.chor === 2) kontakt(); log('Publikum spricht nach'); }
        if (e.id === 'prop.call:lauscher' && e.data?.fn === 'lookAt') { kontakt(); m.horcht++; m.gehorcht ??= g.time.now; log('Lauscher horcht'); }
      });
      const ui = g.services.get('ui'), notice = ui.notice.bind(ui);
      ui.notice = (t, ...a) => { if (/noch einmal\.$|again\.$/.test(t)) { m.zurueck++; log('zurückgespult'); } return notice(t, ...a); };
    }
    if (g.services.get('ui').isMenuOpen() || g.time.paused) return false;
    if (B.bild !== undefined && m.kontakt && g.time.now - m.kontakt > B.bild) {
      // Zum Verfolger drehen und stehen bleiben, wie in shot.mjs
      const W = window.__world, room = (o) => W.roomAt(o.x, o.z), name = ['flucht_saal_0', 'flucht_kopie_0', 'lauscher', 'lock_rohling_1', 'kopie_studio'].find((n) => g.services.get('world').getObject(n));
      const where = name && g.services.get('world').getObject(name).getWorldPosition(g.player.position.clone());
      if (goal?.kind === 'go' && where && g.time.now - m.kontakt < 25 && (room(where) !== room(g.player.position) || where.distanceTo(g.player.position) > 5)) return spiel(g, goal, api, m) || alt(g, goal, api); // hinter der Ecke sieht man nichts
      if (name) { const eye = g.player.eyePosition(), d = g.services.get('world').getObject(name).getWorldPosition(eye.clone()).sub(eye); g.player.yaw = Math.atan2(-d.x, -d.z); g.player.pitch = Math.atan2(d.y + 1.4, Math.hypot(d.x, d.z)); }
      B.bild = undefined; m.foto = true; api.release(); let n = 0;
      g.time.scale = 0.01;
      g.render.setPipeline(() => { B.pipe(0.25); if (++n >= 24) { B.hold = true; B.drawn = true; } });
    }
    if (m.foto) return true;
    return spiel(g, goal, api, m) || alt(g, goal, api);
  };
}

const namen = positionals.length ? positionals : Object.keys(FAELLE);
for (const n of namen) if (!FAELLE[n]) { console.error(`Unbekannter Fall: ${n}. Es gibt: ${Object.keys(FAELLE).join(', ')}`); process.exit(2); }
const server = await serve({ noBuild: opt['no-build'] }), browser = await launch();
let schlecht = 0;
const schlange = [...namen];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let n = schlange.shift(); n; n = schlange.shift()) {
    const f = FAELLE[n], page = await openPage(browser, opt.bild ? { width: 1280, height: 720 } : { width: 640, height: 360 }, 'de', { cap: 60, until: f.to, ...(opt.bild && { bild: +opt.bild }) }), fehler = [];
    page.on('pageerror', (e) => fehler.push(String(e.stack ?? e).slice(0, 300)));
    await page.addInitScript(`(${einbauen})(${JSON.stringify(String(f.spiel))})`);
    await page.goto(gameUrl(server.url, f.from, opt.bild ? 0 : 1, opt.difficulty), { waitUntil: 'domcontentloaded' });
    if (opt.bild) {
      await page.waitForFunction(() => window.__bot.drawn, null, { timeout: 120_000, polling: 300 });
      mkdirSync('playtest-out/gefahr', { recursive: true });
      await page.screenshot({ path: `playtest-out/gefahr/${n}.jpg`, type: 'jpeg', quality: 85 });
      console.log(`playtest-out/gefahr/${n}.jpg`); await page.close(); continue;
    }
    await page.waitForFunction(() => window.__bot.done || window.__bot.stop || window.__bot.stuck.length, null, { timeout: 120_000, polling: 300 }).catch(() => fehler.push('Zeit abgelaufen'));
    const r = await page.evaluate(() => { const { m, done, stuck, now } = window.__bot, { beruehrt, zurueck, tode, chor, zu, horcht, gekostet, log, abstand, wieder } = m; return { beruehrt, zurueck, tode, chor, zu, horcht, gekostet: Math.round(gekostet), abstand, wieder, log, fertig: !!done && !stuck.length, sekunden: Math.round(now ?? 0), stuck }; });
    await page.close();
    const { log, stuck, ...kurz } = r, ok = f.gut(r) && !fehler.length;
    if (!ok) schlecht++;
    console.log(`${ok ? 'OK    ' : 'FEHLER'} ${n.padEnd(18)} ${JSON.stringify(kurz)}`);
    if (!ok || opt.protokoll) console.log([...log.slice(-30), ...stuck.map((s) => 'HÄNGER ' + JSON.stringify(s)), ...fehler].map((l) => '    ' + l).join('\n'));
  }
}));
await browser.close(); await server.close();
process.exit(schlecht ? 1 : 0);
