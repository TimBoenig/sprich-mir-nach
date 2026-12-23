/** Gemeinsames für play.mjs und shot.mjs: Browser finden, Seite mit Testspieler öffnen, gebautes Spiel ausliefern. */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import { buildDemo, DEMO_DIST } from '../../scripts/build-demo.mjs';

export const here = dirname(fileURLToPath(import.meta.url));
export const root = join(here, '../..');

/** Reihenfolge der Abschnitte, direkt aus dem Quelltext gelesen, damit sie nicht doppelt gepflegt wird. */
export function phaseOrder() {
  const src = readFileSync(join(root, 'src/story/extras/order.ts'), 'utf8');
  const list = /PHASE_ORDER = \[([\s\S]*?)\]/.exec(src)?.[1] ?? '';
  return [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

function playwright() {
  // Cloud-Container bringen Playwright samt Browser mit, sonst: npm install --no-save playwright && npx playwright install chromium
  for (const from of [import.meta.url, '/opt/node-tools/node_modules/']) {
    try { return createRequire(from)('playwright'); } catch { /* nächster Ort */ }
  }
  throw new Error('Playwright fehlt: npm install --no-save playwright && npx playwright install chromium');
}

export const launch = () => playwright().chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});

/** Baut (außer mit noBuild) und liefert dist/ aus. Nie gegen den Vite-Entwicklungsserver testen: der lädt bei Dateiänderungen neu. */
export async function serve({ noBuild = false, demo = false } = {}) {
  const outDir = demo ? DEMO_DIST : join(root, 'dist');
  if (!noBuild || !existsSync(join(outDir, 'index.html'))) await (demo ? buildDemo({ logLevel: 'error' }) : build({ root, logLevel: 'error' }));
  const server = await preview({ root, logLevel: 'error', build: { outDir }, preview: { port: 0, host: '127.0.0.1' } });
  return { url: `http://127.0.0.1:${server.httpServer.address().port}`, close: () => server.close() };
}

/** Neue Seite mit Testspieler. options landen auf window.__bot (cap, until, lazy, blinky). */
export async function openPage(browser, viewport, lang, options) {
  const page = await browser.newPage({ viewport, locale: lang === 'en' ? 'en-US' : 'de-DE' });
  await page.addInitScript({ path: join(here, 'bot.js') });
  await page.addInitScript({ path: join(here, 'hands.js') });
  await page.addInitScript({ path: join(here, 'human.js') });
  await page.addInitScript((o) => Object.assign(window.__bot, o), options);
  return page;
}

export const gameUrl = (url, phase, debug = 1, difficulty = 'donation') => `${url}/?debug=${debug}&mock=1&fresh=1&phase=${phase}&difficulty=${difficulty}`;
