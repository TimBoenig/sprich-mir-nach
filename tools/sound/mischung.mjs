/**
 * Misst die Mischung des Spiels, ohne dass jemand zuhören muss: typische Stellen werden mit der echten AudioEngine schneller als in
 * Echtzeit gerechnet (bank.ts, im Browser) und als Tabelle ausgegeben.
 *
 *   node tools/sound/mischung.mjs                        alle Stellen, rund 90 s
 *   node tools/sound/mischung.mjs --nur saal,schrei      nur diese (Teile des Namens genügen)
 *   node tools/sound/mischung.mjs --wav /tmp/mischung    dazu je Stelle eine WAV zum Anhören
 *
 * Spalten in LUFS: leise = das leiseste Zehntel, laut = das lauteste Zwanzigstel. „Stimme“ ist die Lautheit der gesprochenen Zeile,
 * „Abstand“, wie weit sie im Sprachbereich (500 bis 4000 Hz) über allem anderen liegt: im Mittel und im schlechtesten Viertel.
 * Unter 6 dB versteht man sie schlecht; dann endet das Werkzeug mit Fehler.
 */
import { createServer } from 'node:http';
import { existsSync, createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : process.argv[i + 1]; };
const MIN_GAP = 6;

const line = (t, id, speaker, dist, more) => ({ t, line: id, speaker, dist, ...more });
const at = (room, phase, tension, props, steps, seconds = 40) => ({ room, phase, tension, props, steps, seconds });
/** Stellen quer durchs Spiel: [Raum, Abschnitt, Spannung, klingende Dinge, Schritte]. */
const SCENES = {
  a0_einleitung: at('empfang', 'act1.start', 0, [], [{ t: 1, score: 'mus_einleitung' }, line(3.8, 'A0_EIN_01', 'FILM', 1.5), line(9, 'A0_EIN_02', 'FILM', 1.5), line(16.2, 'A0_EIN_03', 'FILM', 1.5), line(20, 'A0_EIN_04', 'FILM', 1.5), line(26, 'A0_EIN_07', 'FILM', 1.5), line(32, 'A0_EIN_08', 'FILM', 1.5)], 44),
  a1_empfang: at('empfang', 'act1.reception', 0, ['morgensonne', 'uhr'], [line(12, 'A1_LIC_17', 'JUNA', 4)]),
  a1_wartezimmer_7m: at('wartezimmer', 'act1.waiting', 0.05, ['aquarium'], [line(12, 'A1_LIC_17', 'JUNA', 6)]),
  a2_hinterhaus: at('hinterhaus', 'act2.backhouse', 0.4, [], [line(22, 'A2_HIN_03', 'JUNA', 5)]),
  a2_teekueche: at('teekueche', 'act2.kitchen', 0.45, ['uhr', 'kuechenzeile'], [line(26, 'A2_KUE_08', 'JUNA', 3.5)]),
  a2_sonnengang: at('sonnengang', 'act2.listen1', 0.5, ['gangschlund'], [line(22, 'A2_SON_05', 'NACHHALL', 6)]),
  a2_empfang_durchsage: at('empfang', 'act2.phone', 0.5, ['morgensonne'], [line(22, 'A2_ZWI_07', 'HAUS', 4)]),
  a3_sendesaal: at('sendesaal', 'act3.show', 0.6, ['pfeifenwerk'], [line(12, 'A3_SHW_03', 'FILM', 7, { carry: 5 })]),
  a3_heizung: at('heizungskeller', 'act3.boiler', 0.65, ['ofen'], [line(22, 'A3_KEL_01', 'JUNA', 6)]),
  a3_schlafsaal: at('schlafsaal', 'act3.dorm', 0.65, ['nachtsaal'], [line(26, 'A3_SCL_01', 'JUNA', 7)]),
  a4_archiv: at('archiv', 'act4.archive', 0.65, ['bandwerk'], [line(22, 'A4_ARC_08', 'JUNA', 8)]),
  a4_archiv_band: at('archiv', 'act4.archive', 0.65, ['bandwerk'], [line(22, 'BAND_4', 'MORGENROTH', 3)]),
  a4_lied: at('junas_zimmer', 'act4.song', 0.5, [], [{ t: 2, score: 'mus_lied', bed: 0.15 }, line(17, 'A4_LIED_03', 'ANDENKEN', 1.5), { t: 44, jam: 53.8 }, line(60, 'A4_LIED_09', 'JUNA', 1.5)], 72),
  a4_platz: at('kulisse_0417', 'act4.place', 0.7, [], [line(22, 'A4_PLA_03', 'ANDENKEN', 3)]),
  a4_hallraum: at('hallraum', 'act4.echo', 0.7, ['schallkammer'], [line(22, 'A4_HAL_09', 'JUNA', 6)]),
  a4_flucht: at('sonnengang', 'act4.corridor', 1, ['gangschlund'], [line(12, 'A4_RUE_07', 'JUNA', 7)]),
  schreck: at('sonnengang', 'act3.calls', 0.6, ['gangschlund'], [{ t: 12, shock: 'hit' }], 24),
  // Figuren im Raumton, je zwei Schritte und das, was sie von selbst tun (src/audio/figuren.ts), 2,5 m entfernt
  figuren: at('foyer', 'act3.calls', 0.6, [], [['barefoot_step', 'fig_kopie_atem'], ['fig_schluessel', 'fig_schloss'], ['fig_stativ', 'fig_filmlauf'], ['fig_papier', 'fig_riss'], ['fig_tasten', 'fig_summen'], ['fig_nass', 'fig_schluchzen'],
    ['fig_messing', 'fig_horchen'], ['fig_bandschritt', 'fig_muender'], ['fig_kette', 'fig_haut'], ['footstep', 'fig_pfeifatem'], ['fig_nachziehen', 'fig_kopie_zaehne']]
    .flatMap(([a, b], i) => [{ t: 8 + i * 6, sfx: a, dist: 2.5, reach: 1.6 }, { t: 8.7 + i * 6, sfx: a, dist: 2.5, reach: 1.6 }, { t: 9.7 + i * 6, sfx: b, dist: 2.5, gain: 0.85, reach: 2 }]), 76),
  // Die Kopie kommt näher: eigene Schritte, ihre 0,6 s später, der Raum sackt weg
  kopie: at('regie', 'act4.erase', 0.6, [], [...Array.from({ length: 16 }, (_, i) => [{ t: 8 + i * 0.75, sfx: 'footstep', surface: 'carpet', gain: 0.8 }, { t: 8.6 + i * 0.75, sfx: 'footstep', surface: 'carpet', gain: 0.9, dist: 5 - i * 0.25, up: -1.5, reach: 2.4 }]).flat(),
    ...Array.from({ length: 12 }, (_, i) => ({ t: 8 + i, near: i / 11 })), { t: 21.5, sfx: 'fig_kopie_atem', dist: 1.2, gain: 0.85, reach: 2 }, { t: 25, sfx: 'fig_kopie_zaehne', dist: 1.2, reach: 2.4 }], 30),
  // Totenstille vor dem Schlag (score.ts, VOR_DEM_SCHLAG)
  stille: at('abgleich', 'act3.reverse', 0.75, ['schirmspiegel'], [{ t: 10, call: 'still', args: [30, 1, true] }, ...[15, 15.6, 16.2].map((t) => ({ t, sfx: 'barefoot_step', dist: 2 })), { t: 19, shock: 'hit' }, { t: 20.8, call: 'endStill', args: [6] }], 32),
  // Räume mit neuem eigenen Klang
  ...Object.fromEntries([['vorplatz', 0.05], ['innenhof', 0.45], ['foyer', 0.5], ['regie', 0.3], ['maske', 0.7], ['schleuse', 0.7], ['geraeuschkammer', 0.6], ['hoftreppe', 0.6], ['stimmkabine_1', 0.1], ['stimmkabine_2', 0.7]]
    .map(([r, t]) => [`raum_${r}`, at(r, t < 0.2 ? 'act1.booth' : 'act3.calls', t, [], [line(16, 'A3_KEL_01', 'JUNA', 4)], 26)])),
  schrei: at('sonnengang', 'act3.calls', 0.6, ['gangschlund'], [{ t: 12, shock: 'scream' }], 24),
};

const SR = 44100, CH = 10;
/** Biquad in Direktform; a0 = 1. */
const run = (x, [b0, b1, b2, a1, a2]) => { let u = 0, v = 0; for (let i = 0; i < x.length; i++) { const y = b0 * x[i] + u; u = b1 * x[i] - a1 * y + v; v = b2 * x[i] - a2 * y; x[i] = y; } return x; };
const K = [[1.5308412, -2.6509800, 1.1690790, -1.6636551, 0.7125954], [1, -2, 1, -1.9891697, 0.9891992]];
const pass = (type, f) => { const w = (2 * Math.PI * f) / SR, al = Math.sin(w) / Math.SQRT2, c = Math.cos(w), a = 1 + al, b = type === 'low' ? (1 - c) / 2 : (1 + c) / 2; return [b / a, (type === 'low' ? 2 : -2) * b / a, b / a, (-2 * c) / a, (1 - al) / a]; };
const SPEECH = [pass('high', 500), pass('low', 4000)];
const db = (p) => -0.691 + 10 * Math.log10(p + 1e-12);
const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];
const mean = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);

/** Leistung je 0,1 s über 0,4 s, für ein Kanalpaar. */
function power(pcm, pair, filters) {
  const n = pcm.length / CH, hop = SR / 10, tenth = new Float64Array(Math.floor(n / hop));
  for (let c = 0; c < 2; c++) {
    const x = new Float64Array(n);
    for (let i = 0; i < n; i++) x[i] = pcm[i * CH + pair * 2 + c] / 16384;
    for (const f of filters) run(x, f);
    for (let i = 0; i < tenth.length; i++) { let e = 0; for (let j = i * hop; j < (i + 1) * hop; j++) e += x[j] * x[j]; tenth[i] += e / hop; }
  }
  return Array.from({ length: tenth.length - 3 }, (_, i) => (tenth[i] + tenth[i + 1] + tenth[i + 2] + tenth[i + 3]) / 4);
}

const clips = JSON.parse(readFileSync(join(ROOT, 'public/voice/manifest.json'), 'utf8')).de;
function measure(name, scene, pcm) {
  const [out, voice, music, room] = [0, 1, 2, 3].map((p) => power(pcm, p, K));
  const s = [1, 2, 3, 4].map((p) => power(pcm, p, SPEECH));
  let peak = 0;
  for (let i = 0; i < pcm.length; i += CH) peak = Math.max(peak, Math.abs(pcm[i]), Math.abs(pcm[i + 1]));
  let on = out.map((_, i) => i).filter((i) => scene.steps.some((q) => q.line && i / 10 >= q.t + 0.05 && i / 10 + 0.4 <= q.t + clips[q.line].s));
  const top = Math.max(...on.map((i) => db(voice[i])));
  on = on.filter((i) => db(voice[i]) > top - 15); // Pausen im Satz zählen nicht
  const gap = on.map((i) => 10 * Math.log10(s[0][i] / (s[1][i] + s[2][i] + s[3][i] + 1e-12)));
  const f = (v, w = 7) => (Number.isFinite(v) ? v.toFixed(1) : '').padStart(w);
  const low = out.map(db);
  console.log(name.padEnd(22) + f(pct(low, 0.1)) + f(db(mean(out))) + f(pct(low, 0.95)) + f(20 * Math.log10(peak / 16384), 8) + ' |' + f(pct(music.map(db), 0.5)) + f(pct(room.map(db), 0.5)) + ' |'
    + (on.length ? f(db(mean(on.map((i) => voice[i])))) + f(pct(gap, 0.5), 9) + f(pct(gap, 0.25)) : ''));
  return on.length > 0 && pct(gap, 0.5) < MIN_GAP;
}
function wav(path, pcm) {
  const n = pcm.length / CH, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) b.writeInt16LE(Math.max(-32768, Math.min(32767, pcm[i * CH + c] * 2)), 44 + i * 4 + c * 2);
  writeFileSync(path, b);
}

const only = arg('nur')?.split(','), dir = arg('wav');
if (dir) mkdirSync(dir, { recursive: true });
const jobs = Object.entries(SCENES).filter(([n]) => !only || only.some((o) => n.includes(o)));
const bundle = await build({ root: ROOT, configFile: false, logLevel: 'error', publicDir: false, build: { write: false, minify: false, lib: { entry: join(ROOT, 'tools/sound/bank.ts'), formats: ['iife'], name: 'Bank' } } });
const code = [bundle].flat()[0].output[0].code;
const server = createServer((q, r) => {
  if (q.url === '/') { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><title>Mischung</title>'); return; }
  const f = join(ROOT, 'public', decodeURIComponent(q.url).replace(/\.\./g, ''));
  if (!existsSync(f)) { r.statusCode = 404; r.end(); return; }
  createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const { chromium } = await import('playwright').catch(() => createRequire('/opt/node-tools/node_modules/')('playwright'));
/** Eine Stelle rechnen. Je Stelle ein eigener Browser: Nach einem Dutzend in demselben bleibt er stehen. */
async function render(name, scene) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log(`${name}: ${e.message}`));
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.addScriptTag({ content: `${code};window.Bank=Bank` });
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('hängt')), 30000); });
    const take = await Promise.race([page.evaluate((s) => window.Bank.render(s), scene), late]);
    clearTimeout(timer);
    const raw = Buffer.from(take.pcm, 'base64');
    return new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  } finally { void browser.close().catch(() => {}); }
}
console.log(`${'Stelle'.padEnd(22)}  leise Mittel   laut  Spitze |  Musik   Raum | Stimme  Abstand schlecht`);
const weak = [], missing = [];
await Promise.all([0, 1, 2].map(async () => {
  for (let j; (j = jobs.shift());) {
    const [name, scene] = j;
    // Chromium bleibt unter Last ab und zu stehen, dann noch einmal. Klappt es nie, fehlt die Stelle, die anderen laufen weiter.
    let pcm = null;
    for (let n = 0; n < 4 && !pcm; n++) pcm = await render(name, scene).catch(() => null);
    if (!pcm) { console.log(`${name.padEnd(22)}  nicht gemessen, der Browser blieb viermal stehen`); missing.push(name); continue; }
    if (measure(name, scene, pcm)) weak.push(name);
    if (dir) wav(join(dir, `${name}.wav`), pcm);
  }
}));
if (weak.length) { console.log(`Zu schlecht zu verstehen (unter ${MIN_GAP} dB Abstand): ${weak.join(', ')}`); process.exit(1); }
process.exit(missing.length ? 1 : 0);
