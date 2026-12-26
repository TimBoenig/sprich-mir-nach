/**
 * Prüfstand für das Mikrofon: spielt der echten Auswertung (src/sensor/mic) Sprachaufnahmen und Geräusche vor, so wie sie aus
 * sehr verschiedenen Mikrofonen kämen. Kein Browser, kein Gerät. Aufruf: node tools/sensortest/ton.mjs [--only name] [--teil summen] [--schnell] [--bekannt]
 *
 * Braucht ffmpeg. Als Sprecher dienen die Figuren des Spiels (public/voice), Flüstern ist daraus nachgebildet.
 */
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : process.argv[i + 1] ?? ''; };
const ONLY = arg('only'), FAST = process.argv.includes('--schnell'), VERBOSE = process.argv.includes('--v');
/** --bekannt: Die Lautstärke des Spielers ist schon gelernt, wie überall nach der Tonprobe. */
const KNOWN = process.argv.includes('--bekannt');
/** --teil sprechen,summen,geraeusche: nur diese Abschnitte. */
const WANT = arg('teil')?.split(','), SKIP = new Set(['sprechen', 'summen', 'geraeusche'].filter((x) => WANT && !WANT.includes(x)));
const SR = 48000, N = 1024, DT = N / SR;
const PARTS = 4, PART = process.env.TON_TEIL === undefined ? null : Number(process.env.TON_TEIL);
if (PART === null) {
  // Vier Prozesse nebeneinander, jeder rechnet jede vierte Zeile. Die Ausgabe wird danach wieder sortiert.
  const outs = await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((done, fail) => {
    let buf = ''; const p = spawn(process.execPath, process.argv.slice(1), { env: { ...process.env, TON_TEIL: String(i) }, stdio: ['ignore', 'pipe', 'inherit'] });
    p.stdout.on('data', (d) => (buf += d)); p.on('close', (c) => (c ? fail(new Error(`Teil ${i}: ${c}`)) : done(buf)));
  })));
  const rows = outs.flatMap((o) => o.split('\n').filter(Boolean).map((l) => { const [, k, text] = /^(\d+)\|(.*)$/.exec(l) ?? [0, 0, l]; return [Number(k), text]; }));
  console.log(rows.sort((a, b) => a[0] - b[0]).map((r) => r[1]).filter((t, i, all) => t !== all[i - 1]).join('\n'));
  process.exit(0);
}
let row = 0;
/** Gehört die nächste Zeile diesem Prozess? */
const mine = () => row++ % PARTS === PART;
const print = (...x) => console.log(`${row}|${x.join(' ')}`);

const vite = await createServer({ root: ROOT, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] }, resolve: { alias: { '@core': `${ROOT}/src/core/index.ts` } } });
const { MicAnalyzer } = await vite.ssrLoadModule('/src/sensor/mic/analyzer.ts');
const { MelodyTracker, MORGENLIED } = await vite.ssrLoadModule('/src/sensor/mic/melody.ts');
const { SpeechMeter } = await vite.ssrLoadModule('/src/sensor/mic/speechMeter.ts');

// ------------------------------------------------------------------ Zufall und Rechnen
let seed = 1;
const rand = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => (rand() + rand() + rand() + rand() - 2) * 1.7;
const lin = (db) => 10 ** (db / 20);
const rms = (x) => { let e = 0; for (const v of x) e += v * v; return Math.sqrt(e / x.length); };
const scale = (x, g) => { for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
/** Pegel der gesprochenen Stellen (nicht der Pausen). */
const speechLevel = (x) => { const f = []; for (let i = 0; i + N <= x.length; i += N) f.push(rms(x.subarray(i, i + N))); f.sort((a, b) => b - a); return 20 * Math.log10(f[Math.floor(f.length * 0.25)] + 1e-9); };
const atLevel = (x, db) => scale(Float32Array.from(x), lin(db - speechLevel(x)));
const atRms = (x, db) => scale(x, lin(db) / (rms(x) || 1));
function biquad(x, type, f, q = 0.707) {
  const w = (2 * Math.PI * Math.min(f, SR * 0.49)) / SR, c = Math.cos(w), a = Math.sin(w) / (2 * q);
  const b0 = type === 'lp' ? (1 - c) / 2 : (1 + c) / 2, b1 = type === 'lp' ? 1 - c : -(1 + c), a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
const mix = (...xs) => { const y = new Float32Array(Math.max(...xs.map((x) => x.length))); for (const x of xs) for (let i = 0; i < x.length; i++) y[i] += x[i]; return y; };

// ------------------------------------------------------------------ Sprecher
const decode = (file) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1e9 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const manifest = JSON.parse(readFileSync(`${ROOT}/public/voice/manifest.json`, 'utf8'));
const lines = JSON.parse(readFileSync(`${ROOT}/docs/story-lines.json`, 'utf8')).lines;
const voices = [];
{
  const per = new Map();
  for (const l of lines) for (const lang of ['de', 'en']) {
    const m = manifest[lang][l.id], k = `${l.speaker}/${lang}`;
    if (!m || m.s < 1.4 || m.s > 3.2 || (per.get(k) ?? 0) >= (FAST ? 1 : 2)) continue;
    per.set(k, (per.get(k) ?? 0) + 1);
    voices.push({ name: `${k}/${l.id}`, x: decode(`${ROOT}/public/voice/${lang}/${l.id}.mp3`) });
  }
}
const FT = [150, 300, 500, 800, 1200, 1800, 2600, 3600, 5000, 7000, 10000];
/** Geflüstert: Rauschen, dem je Band die Hüllkurve der Aufnahme aufgeprägt ist. */
function whisper(x) {
  const out = new Float32Array(x.length), w = Math.round(0.012 * SR);
  for (let b = 2; b + 1 < FT.length; b++) {
    const band = biquad(biquad(x, 'hp', FT[b]), 'lp', FT[b + 1]);
    const no = biquad(biquad(Float32Array.from(x, gauss), 'hp', FT[b]), 'lp', FT[b + 1]), nr = rms(no);
    let e = 0; const k = 1 / w;
    for (let i = 0; i < x.length; i++) { e += k * (band[i] * band[i] - e); out[i] += (no[i] / nr) * Math.sqrt(Math.max(e, 0)) * (1 + b * 0.35); }
  }
  return out;
}
for (const v of voices) v.w = whisper(v.x);

// ------------------------------------------------------------------ Geräusche (Länge in s, Pegel in dBFS)
const S = (s) => Math.round(s * SR);
const noise = {
  raum: (s, db) => { let lp = 0; return atRms(Float32Array.from({ length: S(s) }, () => (lp += 0.15 * (gauss() - lp)) + 0.05 * gauss()), db); },
  luefter: (s, db) => mix(noise.raum(s, db), atRms(Float32Array.from({ length: S(s) }, (_, i) => Math.sin((2 * Math.PI * 118 * i) / SR) + 0.5 * Math.sin((2 * Math.PI * 236 * i) / SR)), db - 6)),
  brummen: (s, db) => atRms(Float32Array.from({ length: S(s) }, (_, i) => [1, 2, 3, 5].reduce((a, h) => a + Math.sin((2 * Math.PI * 50 * h * i) / SR) / h, 0)), db),
  strasse: (s, db) => { const x = biquad(noise.raum(s, db), 'lp', 900); let a = 0, z = 0; for (let i = 0; i < x.length; i++) { if (i % 4800 === 0) z = 0.93 * z + 0.37 * gauss(); a += (z - a) / 9600; x[i] *= lin(5 * a); } return atRms(x, db); },
  tippen: (s, db) => { const x = new Float32Array(S(s)); for (let t = 0.2; t < s; t += 0.09 + rand() * 0.25) { const g = lin(db + 8 * (rand() - 0.5)) * 3, o = S(t), f = 180 + 300 * rand(); for (let i = 0; i < 2600 && o + i < x.length; i++) x[o + i] += g * (gauss() * Math.exp(-i / 90) + 0.5 * Math.sin((2 * Math.PI * f * i) / SR) * Math.exp(-i / 500)); } return x; },
  atmen: (s, db) => { let lp = 0; const g = lin(db) * 2.6; return Float32Array.from({ length: S(s) }, (_, i) => { lp += 0.3 * (gauss() - lp); return lp * g * Math.sin((Math.PI * i) / SR / 2) ** 2; }); },
  rascheln: (s, db) => { const x = new Float32Array(S(s)); for (let t = 0.5; t < s; t += 0.8 + 2 * rand()) { const len = S(0.15 + 0.5 * rand()), o = S(t), c = 0.1 + 0.6 * rand(); let lp = 0; for (let i = 0; i < len && o + i < x.length; i++) { const g0 = gauss(); lp += c * (g0 - lp); x[o + i] += lin(db) * 2 * (g0 - lp) * Math.sin((Math.PI * i) / len) * (0.6 + 0.4 * Math.sin(i / 700)); } } return x; },
  husten: (s, db) => { const x = new Float32Array(S(s)); for (let t = 1; t < s; t += 2.5 + 3 * rand()) for (const d of [0, 0.35]) { const o = S(t + d); let lp = 0; for (let i = 0; i < 12000 && o + i < x.length; i++) { lp += 0.35 * (gauss() - lp); x[o + i] += lin(db) * 3 * lp * Math.exp(-i / 3500); } } return x; },
  fernseher: (s, db) => { const x = new Float32Array(S(s)); let o = 0; while (o < x.length) { const v = voices[Math.floor(rand() * voices.length)].x; for (let i = 0; i < v.length && o + i < x.length; i++) x[o + i] += v[i]; o += v.length + 4000; } return atLevel(biquad(x, 'lp', 2500), db); },
};

// ------------------------------------------------------------------ Mikrofone: was das Gerät aus dem Schall macht
const bandpass = (lo, hi) => (x) => biquad(biquad(biquad(x, 'hp', lo), 'lp', hi), 'lp', hi);
const clip = (x) => x.map((v) => Math.max(-1, Math.min(1, v)));
/** Pegelautomatik: zieht Leises hoch (langsam) und Lautes herunter (schnell), auf rund −20 dBFS. */
const agc = (maxGain) => (x) => { const y = new Float32Array(x.length); let g = 1, e = 1e-4; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); e += (a > e ? 0.002 : 0.00003) * (a - e); const want = Math.min(lin(maxGain), 0.08 / (e + 1e-6)); g += (want < g ? 0.0005 : 0.00001) * (want - g); y[i] = x[i] * g; } return clip(y); };
/** Rauschsperre: unter der Schwelle digitale Stille. */
const gate = (db) => (x) => { const y = new Float32Array(x.length); let open = 0; for (let i = 0; i < x.length; i += 240) { const f = x.subarray(i, i + 240); if (rms(f) > lin(db)) open = 40; if (open-- > 0) y.set(f, i); } return y; };
/** Rauschunterdrückung wie in Treibern und Chat-Programmen: drückt gleichmäßiges Rauschen um 25 dB, atmet dabei. */
const denoise = (x) => { const y = new Float32Array(x.length); let nf = rms(x.subarray(0, 9600)), g = 1; for (let i = 0; i < x.length; i += 240) { const f = x.subarray(i, i + 240), r = rms(f); nf = r < nf * 1.5 ? nf + 0.02 * (r - nf) : nf * 1.0004; const want = r > nf * 2 ? 1 : 0.056; for (let j = 0; j < f.length; j++) { g += (want - g) * 0.004; y[i + j] = f[j] * g; } } return y; };
const hall = (x) => { const y = Float32Array.from(x); for (const [d, g] of [[0.013, 0.6], [0.029, 0.5], [0.047, 0.45], [0.083, 0.35], [0.131, 0.25], [0.19, 0.18]]) { const o = S(d); for (let i = o; i < x.length; i++) y[i] += g * x[i - o]; } return y; };

/** [Name, Sprechpegel, Geräusch-Funktion(s), Gerät] */
const CASES = [
  ['gut (Headset)', -26, (s) => noise.raum(s, -62)],
  ['Laptop, 1 m', -42, (s) => noise.raum(s, -62), hall],
  ['sehr leises Mikro', -58, (s) => noise.raum(s, -80)],
  ['extrem leises Mikro', -66, (s) => noise.raum(s, -86)],
  ['leise + Eigenrauschen', -52, (s) => noise.raum(s, -64)],
  ['übersteuert', 4, (s) => noise.raum(s, -45), clip],
  ['Telefonband (Bluetooth)', -30, (s) => noise.raum(s, -58), bandpass(300, 3400)],
  ['Lüfter, 14 dB Abstand', -36, (s) => noise.luefter(s, -50)],
  ['Lüfter, 9 dB Abstand', -36, (s) => noise.luefter(s, -45)],
  ['Lüfter laut, 6 dB', -30, (s) => noise.luefter(s, -36)],
  ['Netzbrummen, 10 dB', -36, (s) => mix(noise.brummen(s, -46), noise.raum(s, -62))],
  ['Netzbrummen gleich laut', -36, (s) => mix(noise.brummen(s, -36), noise.raum(s, -62))],
  ['Straße, 12 dB', -36, (s) => noise.strasse(s, -48)],
  ['Fernseher nebenan, 15 dB', -34, (s) => mix(noise.fernseher(s, -49), noise.raum(s, -62))],
  ['Pegelautomatik', -45, (s) => noise.raum(s, -66), agc(30)],
  ['Rauschsperre', -32, (s) => noise.raum(s, -62), gate(-46)],
  ['Rauschsperre, leise Stimme', -44, (s) => noise.raum(s, -62), gate(-46)],
  ['Rauschunterdrückung', -36, (s) => noise.luefter(s, -52), denoise],
  ['Mitbewohner redet, 8 dB leiser', -34, (s) => mix(noise.fernseher(s, -42), noise.raum(s, -62))],
  ['tippt nebenbei', -36, (s) => mix(noise.tippen(s, -38), noise.raum(s, -62))],
  ['Billig-Headset', -40, (s) => mix(noise.raum(s, -58), noise.brummen(s, -56)), (x) => clip(bandpass(250, 5000)(mix(x, atRms(Float32Array.from(x, gauss), -56))))],
  ['schüchtern leise, 1 m', -52, (s) => noise.raum(s, -62), hall],
  ['Rauschunt. + Automatik', -42, (s) => noise.luefter(s, -58), (x) => agc(25)(denoise(x))],
];

function feed(x, onFrame) {
  const a = new MicAnalyzer();
  for (let i = 0, t = 0; i + N <= x.length; i += N, t += DT) onFrame(a.push(x.subarray(i, i + N), SR, t), t, a);
  return a;
}
/** 5 s Raum, dann beginnt die Aufgabe: 0,8 s später ein Satz, nach 1,5 s Pause derselbe noch einmal. */
function sentence(v, db, bg, dev, whispered = false, silentS = 5) {
  const db0 = whispered ? db + 12 : db;
  const say = atLevel(v, db), start = silentS + 0.8, second = start + v.length / SR + 1.5, total = second + v.length / SR + 1;
  const x = bg(total); for (const at of [start, second]) for (let i = 0, o = S(at); i < say.length && o + i < x.length; i++) x[o + i] += say[i];
  const y = dev ? dev(x) : x;
  const m = new SpeechMeter(whispered); let okAt = Infinity;
  feed(y, (s, t, a) => { if (t < silentS) { if (KNOWN && t > silentS - 0.1) a.seedVoice(db0); return; } m.push(s, DT); if (m.heard >= 0.4 && okAt === Infinity) okAt = t; });
  return { first: okAt < start + v.length / SR + 0.6, ok: okAt < Infinity, wait: okAt - start };
}
const pct = (a) => `${Math.round((100 * a.filter(Boolean).length) / a.length)}`.padStart(4);

if (PART === 0) print(`${voices.length} Sätze, je einmal gesprochen und geflüstert. 1. = beim ersten Satz erkannt, 2. = spätestens beim zweiten, laut = Anteil der Zeit, in der ein stiller Spieler zu laut wäre (7 dB)`);
if (PART === 0) print('Mikrofon'.padEnd(30), 'sprechen 1.  2.', ' flüstern 1.  2.', '  still: spricht(s/20) laut% Knalle');
if (!SKIP.has('sprechen')) for (const [name, db, bg, dev] of CASES) {
  if ((ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) || !mine()) continue;
  seed = 7;
  const say = voices.map((v) => ({ v: v.name, ...sentence(v.x, db, bg, dev) })), wh = voices.map((v) => ({ v: v.name, ...sentence(v.w, db - 12, bg, dev, true) }));
  let voc = 0, loud = 0, n = 0, spikes = 0;
  // Erst zwei Sätze des Spielers, damit seine Lautstärke bekannt ist, dann 20 s Schweigen.
  const quiet = bg(34), hello = atLevel(voices[0].v ?? voices[0].x, db); for (const at of [3, 7]) for (let i = 0; i < hello.length; i++) quiet[S(at) + i] += hello[i];
  feed(dev ? dev(quiet) : quiet, (s, t) => { if (t < 14) return; n++; voc += s.cls === 'speech' || s.cls === 'shout' ? DT : 0; loud += (s.overRoom ?? s.relDb) >= 7; spikes += s.spike; });
  print(name.padEnd(30), '       ', pct(say.map((r) => r.first)), pct(say.map((r) => r.ok)), '       ', pct(wh.map((r) => r.first)), pct(wh.map((r) => r.ok)), '        ', voc.toFixed(1).padStart(5), `${Math.round((100 * loud) / n)}`.padStart(12), String(spikes).padStart(5));
  if (VERBOSE) for (const r of say) if (!r.ok) print('    fehlt:', r.v);
}
/** Das Morgenlied, gesummt wie von Laien: Vibrato, Hineingleiten, etwas verstimmt. */
function song(base, legato) {
  const parts = []; let ph = 0, prev = -2;
  for (const st of [0, -2.7, -7.2]) {
    parts.push(Float32Array.from({ length: S(0.75) }, (_, j) => { const u = j / SR, semi = st + (prev - st) * Math.exp(-u / 0.06) + 0.35 * Math.sin(2 * Math.PI * 5.2 * u); ph += (2 * Math.PI * base * 2 ** (semi / 12)) / SR; return Math.min(1, u * 20, (0.75 - u) * 20) * (Math.sin(ph) + 0.45 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph)); }));
    if (!legato) parts.push(new Float32Array(S(0.25))); prev = st;
  }
  const y = new Float32Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { y.set(p, o); o += p.length; } return y;
}
if (!SKIP.has('summen') && PART === 0) print('Summen: drei Töne erkannt (von 100). Rufen: 14 dB lauter als vorher gesprochen gilt als Ruf, normales Sprechen als Ruf (Fehler)');
if (!SKIP.has('summen')) for (const [name, db, bg, dev] of CASES) {
  if ((ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) || !mine()) continue;
  seed = 5;
  const through = (x) => (dev ? dev(x) : x);
  const sung = [98, 131, 175, 220, 294].flatMap((f) => [true, false].map((leg) => {
    const y = atLevel(song(f, leg), db - 6), x = bg(6 + y.length / SR + 0.5); for (let i = 0; i < y.length; i++) x[S(6) + i] += y[i];
    const m = new MelodyTracker(); let best = 0; feed(through(x), (s, t) => { if (t > 5.5) { m.feed(s); best = Math.max(best, m.contour(MORGENLIED)); } }); return best >= 3;
  }));
  const calls = voices.slice(0, 10).map((v) => {
    const a = atLevel(v.x, db), b = atLevel(v.x, db + 14), gap = 1.2, L = v.x.length / SR, x = bg(5 + 3 * L + 3 * gap);
    for (let i = 0; i < a.length; i++) { x[S(5) + i] += a[i]; x[S(5 + L + gap) + i] += a[i]; x[S(5 + 2 * (L + gap)) + i] += b[i]; }
    let yes = false, wrong = false; feed(through(x), (s, t) => { if (s.cls === 'shout') { if (t > 5 + 2 * (L + gap)) yes = true; else wrong = true; } }); return { yes, wrong };
  });
  print(name.padEnd(30), 'Summen', pct(sung), '  Rufen', pct(calls.map((c) => c.yes)), '  falsch', pct(calls.map((c) => c.wrong)));
}
if (!ONLY && !SKIP.has('geraeusche')) {
  if (PART === 0) print('Geräusche ohne Stimme, 60 s je Zeile: gilt als Stimme (s), würde eine Sprech-Aufgabe auslösen (nach s), Schreie');
  for (const [name, lv] of [['luefter', [-45, -35]], ['tippen', [-40, -30]], ['atmen', [-46, -38]], ['rascheln', [-44, -34]], ['husten', [-34, -24]], ['strasse', [-48, -38]], ['brummen', [-46, -36]]]) for (const db of lv) {
    if (!mine()) continue;
    seed = 11;
    const x = mix(noise.raum(66, -62), (() => { const y = new Float32Array(S(66)); y.set(noise[name](60, db), S(6)); return y; })());
    let voc = 0, at = null, sh = 0; const m = new SpeechMeter();
    feed(x, (s, t) => { if (t < 6) return; voc += s.vocal ? DT : 0; sh += s.cls === 'shout' ? DT : 0; m.push(s, DT); if (at === null && m.heard >= 0.4) at = t - 6; });
    print(`${name} ${db} dB`.padEnd(30), voc.toFixed(1).padStart(6), (at === null ? 'nie' : at.toFixed(1)).padStart(8), sh.toFixed(1).padStart(6));
  }
}
await vite.close();
