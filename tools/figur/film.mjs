/**
 * Filmt die Bewegung der Figuren in der Testszene und legt Film und Bildfolge ab.
 *   npm run dev            (in einem zweiten Fenster)
 *   node tools/figur/film.mjs <ordner> [szene …] [--wer dame] [--hell] [--fps 24]
 * Szenen stehen unten in SZENEN. Braucht ffmpeg.
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args.splice(i, 2)[1]; }, flag = (n) => { const i = args.indexOf(`--${n}`); if (i >= 0) args.splice(i, 1); return i >= 0; };
const fps = Number(opt('fps', 24)), wer = opt('wer', 'herr'), hell = flag('hell');
const [out, ...namen] = args;

/** q: Adresse der Testszene, s: Sekunden, start und bild laufen im Browser (d: fig, halter, motion, camera, sense; t: Zeit). */
const SZENEN = {
  gast: { q: 'decay=0.05&d=2.6', s: 14 },
  gesten: { q: 'decay=0.05&d=2.1&pose=locker', s: 13, bild: (d, t) => { const n = ['uhr', 'winken', 'kragen', 'kinn'][Math.floor(t / 3.2)]; if (n && n !== d.n) { d.n = n; d.motion.releaseHead(); d.motion.setGeste(n); } } },
  gehen: { q: 'decay=0.05&d=3.4', s: 5, start: (d) => { d.halter.rotation.y = Math.PI / 2; d.halter.position.x = -2.2; }, bild: (d, t) => { d.halter.position.x = -2.2 + Math.min(4, Math.max(0, t - 0.5) * 1.15); d.camera.position.x = d.halter.position.x * 0.9; } , offen: true },
  gehenVorn: { q: 'decay=0.05&d=7', s: 6, start: (d) => { d.halter.rotation.y = 0; }, bild: (d, t) => { d.halter.position.z = -7 + Math.min(4.6, Math.max(0, t - 0.5) * 1.1); } },
  schleppen: { q: 'decay=0.82&d=3.4', s: 6, start: (d) => { d.halter.rotation.y = Math.PI / 2; d.halter.position.x = -2.2; }, bild: (d, t) => { d.halter.position.x = -2.2 + Math.min(4, Math.max(0, t - 0.5) * 0.85); d.camera.position.x = d.halter.position.x * 0.9; }, offen: true },
  schleppenVorn: { q: 'decay=0.82&d=7.5', s: 8, start: (d) => { d.halter.rotation.y = 0; }, bild: (d, t) => { d.halter.position.z = -7.5 + Math.min(5.6, Math.max(0, t - 0.5) * 0.85); if (t > 7.1 && !d.p) { d.p = 1; d.motion.setPose('packen'); d.motion.setFace('schrei'); d.halter.position.z += 0.55; } } },
  rennen: { q: 'decay=0.82&d=3.4', s: 4, start: (d) => { d.halter.rotation.y = Math.PI / 2; d.halter.position.x = -4; }, bild: (d, t) => { d.halter.position.x = -4 + Math.floor(Math.max(0, t - 0.4) / 0.11) * 0.11 * 3.2; d.motion.setPose(Math.floor(t / 0.11) % 2 ? 'schritt' : 'schritt2'); d.camera.position.x += (Math.min(3.4, d.halter.position.x * 0.95) - d.camera.position.x) * 0.2; }, offen: true },
  rennenVorn: { q: 'decay=0.82&d=12', s: 4, start: (d) => { d.halter.rotation.y = 0; }, bild: (d, t) => { d.halter.position.z = Math.min(-1.1, -12 + Math.floor(Math.max(0, t - 0.3) / 0.11) * 0.11 * 3.2); d.motion.setPose(d.halter.position.z > -2.4 ? 'packen' : Math.floor(t / 0.11) % 2 ? 'schritt' : 'schritt2'); } },
  kriechen: { q: 'decay=0.82&d=3.2', s: 3, start: (d) => { d.motion.setPose('kriechen'); d.motion.setGang('kriechen'); d.halter.rotation.y = Math.PI / 2; d.halter.position.x = -2.2; }, bild: (d, t) => { d.halter.position.x = -2.2 + Math.max(0, t - 0.4) * 1.8; d.camera.position.x = d.halter.position.x * 0.9; }, offen: true },
  kriechenVorn: { q: 'decay=0.82&d=8', s: 3, start: (d) => { d.motion.setPose('kriechen'); d.motion.setGang('kriechen'); d.motion.setFace('schrei'); d.halter.rotation.y = 0; }, bild: (d, t) => { d.halter.position.z = -8 + Math.min(5.6, Math.max(0, t - 0.3) * 3.4); d.motion.setHead(0, 0, 0.15 * Math.sin(t * 9)); } },
  starren: { q: 'decay=0.82&d=2.2', s: 14, start: (d) => { d.motion.setPose('schief'); } , bild: (d, t) => { d.t = t; } },
  haltungen: { q: 'decay=0.82&d=3', s: 9, bild: (d, t) => { const n = ['schief', 'greifen', 'haengend', 'verbergen', 'packen', 'zurueck', 'kauern', 'schief', 'spaehen'][Math.floor(t)]; if (n && n !== d.n) { d.n = n; d.motion.setPose(n); } } },
  kauern: { q: 'decay=0.82&d=2.6', s: 5, start: (d) => { d.motion.setPose('kauern'); d.halter.rotation.y = 2.6; d.motion.setHead(0, 0.35, 0); }, bild: (d, t) => { if (t > 2.4) { const k = Math.min(4, 1 + Math.floor((t - 2.4) / 0.24)); d.motion.setHead(-2.5 * k / 4, 0.35 - k * 0.14, k * 0.09); if (k === 4) d.motion.setFace('offen'); } } },
  decke: { q: 'decay=0.82&d=3', s: 3, start: (d) => { d.motion.setPose('kriechen'); d.motion.setGang('kriechen'); d.motion.setHang(2.78); d.camera.lookAt(0, 2.2, -3); d.halter.rotation.y = 0.4; }, bild: (d, t) => { if (t > 1) { d.halter.position.z = -3 - (t - 1) * 2.4; } } },
  mahnen: { q: 'decay=0.05&d=2.4', s: 5, start: (d) => { d.motion.setPose('locker'); }, bild: (d, t) => { if (t > 1 && !d.n) { d.n = 1; d.motion.setGeste('mahnen'); } } },
  sitzen: { q: 'decay=0.05&d=2.6&sit=1', s: 4 },
};

const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
mkdirSync(out, { recursive: true });
await Promise.all((namen.length ? namen : Object.keys(SZENEN)).map(async (name) => {
  const z = SZENEN[name];
  if (!z) throw new Error(`Szene ${name} gibt es nicht`);
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
  page.on('pageerror', (e) => console.log(name, String(e)));
  await page.goto(`http://localhost:5173/src/world/style/demo/gestalten.html?${z.q}&wer=${wer}&shot=nah&quality=medium${hell ? '&hell=1' : ''}`);
  await page.waitForFunction('window.__ready', null, { timeout: 60000 });
  await page.evaluate(`window.__z = { start: ${z.start ?? '() => {}'}, bild: ${z.bild ?? '() => {}'} }; window.__z.start(window.__demo); if (${!!z.offen}) window.__demo.offen?.()`);
  const dir = `${out}/.${name}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir);
  const n = Math.round(z.s * fps);
  for (let i = 0; i < n; i++) {
    const url = await page.evaluate(([t, dt]) => { window.__z.bild(window.__demo, t); for (let k = 0; k < 2; k++) window.__schritt(dt / 2); return window.__bild(); }, [i / fps, 1 / fps]);
    writeFileSync(`${dir}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
  const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', `${dir}/%04d.jpg`, ...a]);
  ff('-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', `${out}/${name}.mp4`);
  // Zwanzig Bilder gleichmäßig verteilt
  ff('-vf', `select='not(mod(n,${Math.max(1, Math.floor(n / 20))}))',scale=320:-1,tile=5x4`, '-frames:v', '1', '-q:v', '4', `${out}/${name}.jpg`);
  rmSync(dir, { recursive: true });
  await page.close();
  console.log(name);
}));
await browser.close();
