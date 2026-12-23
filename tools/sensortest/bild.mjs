/**
 * Prüfstand für die Kamera: schickt Porträts (Augen offen und zu, acht erfundene Leute, eine mit Brille) durch die echte
 * Gesichtserkennung, so wie sie aus schlechten Webcams kämen: dunkel, verrauscht, Gegenlicht, klein, ruckelig.
 * Aufruf: node tools/sensortest/bild.mjs [--only dunkel] [--alle] [--v] [--bilder ordner]   (--bilder legt je Bedingung ein Beispiel ab)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { launch, root } from '../playtest/common.mjs';

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : process.argv[i + 1] ?? ''; };
const ONLY = arg('only'), PICS = arg('bilder'), VERBOSE = process.argv.includes('--v');
/** Sonst reichen vier von acht Gesichtern (45 s statt 90 s). */
const PEOPLE = process.argv.includes('--alle') ? [0, 1, 2, 4, 5, 6, 7, 8] : [0, 1, 5, 7], PAGES = 4;

/** Bedingungen. Schlüssel siehe `Look` in bild-seite.ts. */
const LOOKS = {
  'gute Webcam': {},
  'Abendlicht': { light: 0.45, noise: 8 },
  'dunkles Zimmer': { light: 0.2, noise: 12 },
  'sehr dunkel': { light: 0.1, noise: 10 },
  'fast schwarz': { light: 0.05, noise: 8 },
  'nur Bildschirmlicht': { light: 0.3, noise: 12, screen: 0.8 },
  'Lampe von der Seite': { side: 0.85, light: 0.7, noise: 6 },
  'Fenster im Rücken': { backlight: 0.75, zoom: 0.8 },
  'überbelichtet': { light: 2.2 },
  'alte Webcam 160 Punkte': { width: 160, noise: 8 },
  'verschmierte Linse': { blur: 5 },
  'sitzt weit weg': { zoom: 0.4, dy: 0.15 },
  'sitzt am Rand': { dx: 0.28, dy: 0.12, zoom: 0.8 },
  'Kopf schief': { roll: 18, zoom: 0.8 },
  '7 Bilder je Sekunde': { fps: 7, light: 0.35, noise: 10, smear: 6 },
  'dicke Brille': { glasses: true },
  'Brille im Dunkeln': { glasses: true, light: 0.2, noise: 12 },
  'Brille spiegelt etwas': { glasses: true, glare: 0.45 },
  'Brille spiegelt stark': { glasses: true, glare: 0.85 },
};
/** Ablauf: schauen, dreimal blinzeln, Augen zu, schauen. */
const BLINK = [{ eyes: 'zu', s: 0.2 }, { eyes: 'offen', s: 0.6 }];
const STEPS = [{ eyes: 'offen', s: 2 }, ...BLINK, ...BLINK, ...BLINK, { eyes: 'zu', s: 1.6 }, { eyes: 'offen', s: 1 }];
const SHUT = STEPS.findIndex((x) => x.eyes === 'zu' && x.s > 1);
/** Hand vor die Linse, Klappe zu, aufstehen: Das muss trotz allem erkannt werden. */
const SCENES = { 'Hand vor der Linse': { scene: 'hand' }, 'Klappe zu': { scene: 'schwarz' }, 'Stuhl leer': { scene: 'weg' } };

const vite = await createServer({ root, logLevel: 'silent', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } });
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}/tools/sensortest/bild.html`;
const browser = await launch();
const pages = await Promise.all(Array.from({ length: PAGES }, async () => {
  const p = await (await browser.newContext()).newPage(); p.on('pageerror', (e) => console.error(e.message));
  await p.goto(url); await p.waitForFunction(() => window.__bild); await p.evaluate(() => window.__bild.setup()); return p;
}));

const jobs = [];
for (const [name, look] of Object.entries(LOOKS)) if (!ONLY || name.includes(ONLY)) for (const who of PEOPLE) jobs.push({ name, look, who, steps: STEPS });
for (const [name, scene] of Object.entries(SCENES)) if (!ONLY || name.includes(ONLY)) for (const [light, l] of [['hell', {}], ['dunkel', LOOKS['dunkles Zimmer']]]) for (const who of [0, 1, 8]) jobs.push({ name: `${name}, ${light}`, look: l, who, scene: true, steps: [{ eyes: 'offen', s: 3 }, { eyes: 'offen', s: 3, look: scene }, { eyes: 'offen', s: 2 }] });
const done = new Map();
let next = 0;
await Promise.all(pages.map(async (p) => { while (next < jobs.length) { const j = jobs[next++]; const r = await p.evaluate(([w, l, s]) => window.__bild.run(w, l, s), [j.who, j.look, j.steps]); done.set(j.name, [...(done.get(j.name) ?? []), { ...j, ...r }]); } }));
if (PICS) { mkdirSync(PICS, { recursive: true }); for (const [n, l] of Object.entries(LOOKS)) writeFileSync(`${PICS}/${n.replace(/\W+/g, '_')}.jpg`, Buffer.from((await pages[0].evaluate(([k]) => window.__bild.picture(1, 'offen', k), [l])).split(',')[1], 'base64')); }

const share = (a, f) => (a.length ? Math.round(100 * a.filter(f).length / a.length) : 0);
const pct = (v) => `${v}%`.padStart(5);
console.log(`${'Bedingung'.padEnd(26)} Gesicht Blinzeln  Augen zu  fälschlich zu  fälschlich weg  Kamera meldet   (hell, Kontrast)`);
for (const [name, runs] of [...new Set(jobs.map((j) => j.name))].map((n) => [n, done.get(n)])) {
  const t = runs.flatMap((r) => r.ticks);
  if (runs[0].scene) {
    const mid = t.filter((x) => x.step === 1 && x.at > 1500);
    const health = {}; for (const x of mid) health[x.health] = (health[x.health] ?? 0) + 1;
    console.log(`${name.padEnd(26)} Gesicht noch da ${pct(share(mid, (x) => x.face))}  Meldung ${JSON.stringify(health)}  danach wieder da ${pct(share(t.filter((x) => x.step === 2 && x.at > 1000), (x) => x.face))}`);
    continue;
  }
  const open = t.filter((x) => (x.step === 0 && x.at > 1000) || (x.step > 0 && STEPS[x.step].eyes === 'offen' && x.at > 400)), shut = t.filter((x) => x.step === SHUT && x.at > 400);
  const blink = Math.min(100, Math.round(runs.reduce((n, r) => n + r.events.filter((e) => e.e === 'blink' && e.step < SHUT).length, 0) / runs.length / 3 * 100));
  const away = runs.reduce((n, r) => n + r.events.filter((e) => e.e === 'lookAway').length, 0);
  const health = {}; for (const x of t) if (x.health !== 'ok') health[x.health] = (health[x.health] ?? 0) + 1;
  const mean = (k) => (t.reduce((s, x) => s + x[k], 0) / t.length).toFixed(2);
  console.log(`${name.padEnd(26)} ${pct(share(open, (x) => x.face))}  ${pct(blink)}     ${pct(share(shut, (x) => x.eyes === 'closed'))}     ${pct(share(open, (x) => x.eyes === 'closed'))}          ${String(away).padStart(3)}×       ${Object.entries(health).map(([k, v]) => `${k} ${Math.round(100 * v / t.length)}%`).join(' ') || 'ok'}  (${mean('bright')}, ${mean('contrast')})`);
  if (VERBOSE) for (const r of runs) { const o = r.ticks.filter((x) => x.step === 0 && x.at > 1000), z = r.ticks.filter((x) => x.step === SHUT && x.at > 400), m = (a, k) => (a.reduce((s, x) => s + x[k], 0) / Math.max(1, a.length)).toFixed(2); console.log(`    Person ${r.who}: Gesicht ${pct(share(o, (x) => x.raw))}, offen Spalt ${m(o, 'gap')} Score ${m(o, 'blink')} zu ${m(o, 'closure')} | zu Spalt ${m(z, 'gap')} Score ${m(z, 'blink')} zu ${m(z, 'closure')} erkannt ${pct(share(z, (x) => x.eyes === 'closed'))} | Neigung ${m(o, 'pitch')} ${m(z, 'pitch')} Drehung ${m(o, 'yaw')}`); }
}
await browser.close(); await vite.close(); process.exit(0);
