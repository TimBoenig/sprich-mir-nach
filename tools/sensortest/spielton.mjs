/**
 * Hält das Mikrofon den Ton des Spiels für den Spieler? Spielt die Stellen aus der Mischung leiser und verzögert ins
 * nachgebildete Mikrofon, als kämen sie aus Lautsprechern. Niemand spricht, jede Sekunde Stimme ist also ein Fehler.
 *
 *   node tools/sound/mischung.mjs --wav /tmp/mischung
 *   node tools/sensortest/spielton.mjs /tmp/mischung [--genau]     --genau nennt die Stellen
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const dir = process.argv[2], detail = process.argv.includes('--genau');
if (!dir) { console.log('Ordner mit den WAV-Dateien aus mischung.mjs angeben.'); process.exit(1); }
const vite = await createServer({ root: join(dirname(fileURLToPath(import.meta.url)), '../..'), configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }, appType: 'custom' });
const { MicAnalyzer } = await vite.ssrLoadModule('/src/sensor/mic/analyzer.ts');
const { Synth } = await vite.ssrLoadModule('/src/sensor/mic/synth.ts');
const { HighPass } = await vite.ssrLoadModule('/src/sensor/mic/dsp.ts');
const SR = 44100, N = 1024, DT = N / SR, LAG = Math.round(0.08 * SR);
const load = (f) => { const b = readFileSync(join(dir, f)), x = new Float32Array((b.length - 44) >> 2); for (let i = 0; i < x.length; i++) x[i] = (b.readInt16LE(44 + i * 4) + b.readInt16LE(46 + i * 4)) / 65536; return x; };
const files = readdirSync(dir).filter((f) => f.endsWith('.wav')).sort(), takes = new Map(files.map((f) => [f, load(f)]));

function run(list, loss, voice) {
  const s = new Synth(SR, 7), a = new MicAnalyzer(), out = new HighPass(), g = 10 ** (-loss / 20), where = [];
  if (voice !== null) a.seedVoice(voice);
  let t = 0, sum = 0;
  for (const f of list) {
    const x = takes.get(f); let v = 0;
    for (let i = 0; i + N <= x.length; i += N, t += DT) {
      const m = s.room(N, -60), h = s.whisper(N, -66); let e = 0;
      for (let j = 0; j < N; j++) m[j] += h[j] + g * (x[i + j - LAG] ?? 0);
      for (const y of out.run(x.subarray(i, i + N), SR)) e += y * y;
      a.setPlayback(Math.max(-100, 10 * Math.log10(e / N + 1e-12)));
      if (a.push(m, SR, t).vocal) v += DT;
    }
    sum += v; if (v) where.push(`${f.slice(0, -4)} ${v.toFixed(1)}`);
  }
  return { sum, where };
}
const total = files.reduce((n, f) => n + takes.get(f).length / SR, 0);
console.log(`${files.length} Stellen, ${(total / 60).toFixed(1)} min. Sekunden, die fälschlich als Stimme zählen`);
console.log('eigene Stimme'.padEnd(16), 'Boxen am Mikro'.padEnd(16), 'alle Stellen'.padStart(13), 'nur Junas Lied'.padStart(16));
for (const voice of [null, -30, -36]) for (const loss of [10, 14, 22, 30]) {
  const all = run(files, loss, voice), song = files.includes('a4_lied.wav') ? run(['a4_lied.wav'], loss, voice).sum.toFixed(1) : '';
  console.log((voice === null ? 'unbekannt' : `${voice} dB`).padEnd(16), `-${loss} dB`.padEnd(16), all.sum.toFixed(1).padStart(13), song.padStart(16));
  if (detail && all.where.length) console.log('   ', all.where.join(', '));
}
await vite.close();
process.exit(0);
