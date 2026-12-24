/**
 * Filmt die Bewegung der Figuren in der Testszene und legt Film und Bildfolge ab.
 *   npm run dev            (in einem zweiten Fenster)
 *   node tools/figur/film.mjs <ordner> [szene …] [--wer dame] [--hell] [--fps 24] [--stufe low]
 * Mit `pfoertner:gehenVorn` spielt eine andere Figur diese Szene.
 * Szenen stehen unten in SZENEN. Braucht ffmpeg.
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args.splice(i, 2)[1]; }, flag = (n) => { const i = args.indexOf(`--${n}`); if (i >= 0) args.splice(i, 1); return i >= 0; };
const fps = Number(opt('fps', 24)), stufe = opt('stufe', 'medium'), wer = opt('wer', 'herr'), hell = flag('hell');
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
  /** Beifall, der auf einen Schlag aufhört. */
  klatschen: { q: 'decay=0.05&d=1.5&pose=locker', s: 5, bild: (d, t) => { if (t > 0.5 && !d.n) { d.n = 1; d.motion.setFace('laecheln'); d.motion.setGeste('klatschen', 99); } if (t > 3.8 && d.n === 1) { d.n = 2; d.motion.setGeste(''); } } },
  /** Das Lächeln, das stehen bleibt: erst gewöhnlich, ab 2 s fest. */
  laecheln: { q: 'decay=0.05&d=0.95&shot=portrait&pose=locker&frei=1', s: 5, bild: (d, t) => { if (t > 2 && !d.n) { d.n = 1; d.motion.setFace('laecheln'); } } },
  mahnen: { q: 'decay=0.05&d=2.4', s: 5, start: (d) => { d.motion.setPose('locker'); }, bild: (d, t) => { if (t > 1 && !d.n) { d.n = 1; d.motion.setGeste('mahnen'); } } },
  /** Gesicht aus der Nähe: Augen, Lider, Brauen. Nach 7 s spricht der Spieler. */
  blick: { q: 'decay=0.05&d=0.95&shot=portrait&pose=locker&frei=1', s: 12, bild: (d, t) => { d.sense.stimme = t > 7 && t < 9 ? 0.6 + 0.4 * Math.sin(t * 20) : 0; } },
  /** Spricht einen Satz, ohne Ton mit gleichmäßiger Lautstärke. */
  reden: { q: 'decay=0.05&d=0.95&shot=portrait&pose=locker&frei=1', s: 7, bild: (d, t) => { const u = (t - 1) / 5; if (u > 0 && u < 1) d.motion.lippen('Sie haben meine Notizen gefunden. Das freut mich. Ich hatte schon Sorge um den Nächsten.', u, 0.55 + 0.45 * Math.sin(t * 13)); } },
  redenGanz: { q: 'decay=0.05&d=2&pose=locker&frei=1', s: 9, bild: (d, t) => { const u = (t - 1) / 7; if (u > 0 && u < 1) d.motion.lippen('Sie haben meine Notizen gefunden. Das freut mich. Ich hatte schon Sorge um den Nächsten.', u, 0.55 + 0.45 * Math.sin(t * 13)); } },
  redenLeer: { q: 'decay=0.82&d=1.1&shot=portrait&pose=schief&prozent=40', s: 7, bild: (d, t) => { const u = (t - 1) / 5; if (u > 0 && u < 1) d.motion.lippen('Warum läufst du vor mir weg? Ich bin doch du. Ich weiß nicht, wer du bist.', u, 0.55 + 0.45 * Math.sin(t * 13)); } },
  /** Leer, der Spieler redet, die Figur spricht lautlos mit. */
  nachsprechen: { q: 'decay=0.82&d=1.1&shot=portrait&frei=1', s: 10, bild: (d, t) => { d.sense.stimme = t > 1 && t < 4.5 ? Math.max(0, 0.6 + 0.4 * Math.sin(t * 17)) : 0; } },
  umdrehen: { q: 'decay=0.05&d=3&pose=locker&frei=1', s: 6, bild: (d, t) => { d.halter.rotation.y = 0.12 + (t > 1 ? 1.6 : 0) + (t > 3.5 ? 1.5 : 0); } },
  /** Gesichter der Erscheinungen: still, offen, Schrei. */
  gesichter: { q: 'decay=0.82&d=1.4&shot=portrait', s: 6, bild: (d, t) => { const n = t < 1.5 ? null : t < 3.5 ? 'offen' : t < 5 ? 'schrei' : null; if (n !== d.n) { d.n = n; d.motion.setFace(n); } } },
  /** Die Kopie, weiß wie Papier: steht mit geschlossenen Augen da und öffnet sie erst, wenn man sie ansieht. */
  aufwachen: { q: 'decay=0.82&d=1.2&shot=portrait&pose=gerade&frei=1&nach=0.2', s: 11 },
  /** Die Kopie macht nach, wohin der Spieler schaut: rechts, links, zu Boden, zurück. */
  nachmachen: { q: 'decay=0.82&d=1.7&pose=gerade&frei=1&prozent=60', s: 9, bild: (d, t) => { d.camera.rotation.set(t > 5.4 && t < 7 ? -0.3 : 0, t < 1.5 ? 0 : t < 3.2 ? 0.45 : t < 5 ? -0.45 : 0, 0, 'YXZ'); } },
  sitzen: { q: 'decay=0.05&d=2.1&sit=1', s: 4 },
};

const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
mkdirSync(out, { recursive: true });
const reihum = async (liste, tu) => { const l = [...liste]; await Promise.all([0, 1, 2].map(async () => { while (l.length) await tu(l.shift()); })); };
await reihum(namen.length ? namen : Object.keys(SZENEN), async (eintrag) => {
  const [figur, szene] = eintrag.includes(':') ? eintrag.split(':') : [wer, eintrag], z = SZENEN[szene], name = eintrag.replace(':', '-');
  if (!z) throw new Error(`Szene ${name} gibt es nicht`);
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
  page.on('pageerror', (e) => console.log(name, String(e)));
  await page.goto(`http://localhost:5173/src/world/style/demo/gestalten.html?${z.q}${/shot=/.test(z.q) ? '' : '&shot=nah'}&wer=${figur}&quality=${stufe}${hell ? '&hell=1' : ''}`);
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
});
await browser.close();
