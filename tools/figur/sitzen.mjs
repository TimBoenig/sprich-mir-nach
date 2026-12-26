/**
 * Filmt sitzende Gäste nebeneinander, mit allen kleinen Bewegungen (docs/figuren.md, Sitzen).
 *   npm run dev            (in einem zweiten Fenster)
 *   node tools/figur/sitzen.mjs <film.mp4> [--wer oma,student,lehrer,dame,opa] [--sek 20] [--saat 5] [--leer]
 * Neben dem Film liegt eine Bildfolge (.jpg). Braucht ffmpeg.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }

const { values: o, positionals: [ziel = 'sitzen.mp4'] } = parseArgs({ allowPositionals: true, options: {
  wer: { type: 'string', default: 'oma,student,lehrer,dame,opa' }, sek: { type: 'string', default: '20' }, saat: { type: 'string', default: '5' }, leer: { type: 'boolean', default: false }, port: { type: 'string', default: '5173' },
} });
const FPS = 15, browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 480 } });
await page.goto(`http://localhost:${o.port}/src/world/style/demo/gaeste.html?sitzt=1&wer=${o.wer}&saat=${o.saat}${o.leer ? '&leer=1' : ''}`);
await page.waitForFunction(() => window.__ready, null, { timeout: 90000 });
await page.evaluate(() => { const { cam } = window.__g; cam.position.y -= 0.22; cam.updateMatrixWorld(); });
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', ziel], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let i = 0; i < +o.sek * FPS; i++) {
  const url = await page.evaluate((dt) => { window.__schritt(dt / 2); window.__schritt(dt / 2); return window.__g.renderer.domElement.toDataURL('image/jpeg', 0.9); }, 1 / FPS);
  if (!ff.stdin.write(Buffer.from(url.split(',')[1], 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', ziel, '-vf', `fps=${10 / +o.sek},scale=960:-1,tile=2x5`, '-frames:v', '1', ziel.replace(/\.\w+$/, '.jpg')]);
console.log(ziel);
