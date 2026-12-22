/**
 * Misst, wie laut das Spiel wirklich ist. Ersetzt kein Ohr, findet aber Ausreißer.
 *
 *   node tools/sound/pegel.mjs klaenge              jeder Klang einzeln: erzeugt gegen Aufnahme (lauteste 50 ms, dBFS)
 *   node tools/sound/pegel.mjs szenen [abschnitt…]  laufendes Spiel: mittlerer und höchster Pegel am Ausgang
 *   --no-build   vorhandenes dist/ benutzen
 */
import { gameUrl, launch, openPage, serve } from '../playtest/common.mjs';

const args = process.argv.slice(2);
const noBuild = args.includes('--no-build');
const [mode = 'szenen', ...phases] = args.filter((a) => !a.startsWith('--'));
const SCENES = phases.length ? phases : ['act1.reception', 'act2.lights', 'act2.booth1', 'act3.calls', 'act3.booth2', 'act4.stairs', 'act4.archive', 'act4.corridor'];

const server = await serve({ noBuild });
const browser = await launch();
const db = (v) => (20 * Math.log10(Math.max(v, 1e-6))).toFixed(1).padStart(6);

async function open(phase) {
  const page = await openPage(browser, { width: 320, height: 200 }, 'de', { cap: 1, lazy: true });
  page.on('pageerror', (e) => console.log('   Fehler:', e.message));
  await page.goto(gameUrl(server.url, phase));
  await page.waitForFunction(() => window.__game?.services?.tryGet('audio'), null, { timeout: 30000 });
  await page.evaluate(async () => { const a = window.__game.services.get('audio'); await a.resume(); await a.engine.samples?.start(); });
  return page;
}

try {
  if (mode === 'klaenge') {
    const page = await open('act1.reception');
    const rows = await page.evaluate(async () => {
      const live = window.__game.services.get('audio').engine;
      const measure = async (name, real, opts) => {
        const ctx = new OfflineAudioContext(1, 44100 * 5, 44100);
        const e = new live.constructor(ctx);
        clearInterval(e.tickTimer);
        e.samples = live.samples;
        live.samples.enabled = real;
        e.buses.sfx.input.disconnect();
        e.buses.sfx.input.connect(ctx.destination);
        const seconds = e.sfx.play(name, opts);
        live.samples.enabled = true;
        const d = (await ctx.startRendering()).getChannelData(0);
        let top = 0, peak = 0;
        for (let i = 0; i + 2205 < d.length; i += 1102) { let s = 0; for (let k = 0; k < 2205; k++) s += d[i + k] ** 2; top = Math.max(top, Math.sqrt(s / 2205)); }
        for (const v of d) peak = Math.max(peak, Math.abs(v));
        return [top, peak, seconds];
      };
      const out = [];
      const list = Object.keys(live.sfx.table).filter((n) => n !== 'footstep').map((n) => [n, {}]);
      for (const s of ['tile', 'wood', 'carpet', 'concrete', 'gravel']) list.push(['footstep', { surface: s }]);
      for (const [n, o] of list) out.push([o.surface ? `${n} ${o.surface}` : n, await measure(n, false, o), await measure(n, true, o)]);
      return out;
    });
    console.log('Klang                 erzeugt  Spitze | Aufnahme Spitze  Dauer');
    for (const [n, a, b] of rows) console.log(`${n.padEnd(20)} ${db(a[0])} ${db(a[1])} | ${Math.abs(a[0] - b[0]) < 1e-3 && a[1] === b[1] ? '   wie links' : `${db(b[0])} ${db(b[1])}`}  ${b[2].toFixed(1)} s`);
  } else {
    console.log('Abschnitt            Mittel   laut (95 %)   Spitze   Spannung');
    // Mehrere Seiten gleichzeitig: Ton läuft in Echtzeit, Warten kostet keine Rechenzeit.
    const run = async (phase) => {
      const page = await open(phase);
      const r = await page.evaluate(async () => {
        const e = window.__game.services.get('audio').engine;
        const an = e.ctx.createAnalyser();
        an.fftSize = 4096;
        e.master.connect(an);
        const buf = new Float32Array(4096), rms = [];
        let peak = 0;
        const t0 = performance.now();
        while (performance.now() - t0 < 20000) {
          await new Promise((res) => setTimeout(res, 60));
          an.getFloatTimeDomainData(buf);
          let s = 0;
          for (const v of buf) { s += v * v; peak = Math.max(peak, Math.abs(v)); }
          rms.push(Math.sqrt(s / buf.length));
        }
        const sorted = [...rms].sort((a, b) => a - b);
        return { mean: Math.sqrt(rms.reduce((a, b) => a + b * b, 0) / rms.length), p95: sorted[Math.floor(sorted.length * 0.95)], peak, tension: e.tension };
      });
      await page.close();
      return `${phase.padEnd(18)} ${db(r.mean)}   ${db(r.p95)}        ${db(r.peak)}   ${r.tension.toFixed(2)}`;
    };
    for (let i = 0; i < SCENES.length; i += 4) for (const line of await Promise.all(SCENES.slice(i, i + 4).map(run))) console.log(line);
  }
} finally {
  await browser.close();
  server.close();
}
