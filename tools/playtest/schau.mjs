#!/usr/bin/env node
/**
 * Möbelschau: einzelne Requisiten in einem leeren Zimmer, hell und im Taschenlicht, auf einem Bogen. Schneller als nah.mjs, weil kein Spiel läuft.
 *   node tools/playtest/schau.mjs sofa sessel stehlampe [--out playtest-out/schau.jpg] [--size 480x360] [--spalten 6] [--nur hell|dunkel]
 *   node tools/playtest/schau.mjs 'tisch={"params":{"w":2},"dreh":40,"weit":1.1}'
 * Ohne Namen: alle Stücke aus STUECKE. Gibt je Stück Dreiecke und Zeichenaufrufe aus.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, root } from './common.mjs';

const WAND = { z: 0.02 }, DECKE = { y: 2.8 };
/** Vorgaben je Art: Lage im Zimmer, Parameter, Blick. */
const STUECKE = {
  sofa: { params: { w: 2, color: 'orange' } }, sessel: { params: { color: 'petrol' } }, stuhl: { params: { color: 'orange' } }, hocker: {}, sitzbank: { params: { w: 1.8, color: 'petrol' } },
  stuhlreihe: { params: { n: 4, up: [2] } }, frisierstuhl: {}, couchtisch: { hoch: 0.5 }, tisch: { hoch: 0.5 }, theke: { dreh: 40, params: { color: 'petrol' } }, 'theke#hinten': { type: 'theke', dreh: 215, params: { color: 'petrol' } },
  regal: { params: { w: 1.6 }, dreh: 20 }, 'regal#akten': { type: 'regal', params: { w: 1.6, fill: 'akten' }, dreh: 20 }, kuechenzeile: { z: 0.33, dreh: 20, params: { color: 'petrol' } }, kuehlschrank: {}, karteischrank: { params: { w: 1.26, h: 1.45 } }, postfaecher: { ...WAND, y: 1.4, params: { w: 1.5 }, hoch: 0.1 },
  wandbrett: { ...WAND, y: 1.4 }, nachttisch: {}, krankenbett: { hoch: 0.5, params: { nr: '0417' } }, bett: { hoch: 0.5, params: { color: 'petrol' } }, rollwagen: {}, schminkplatz: { z: 0, dreh: 20 }, kleiderstange: {},
  stehlampe: { hoch: 0.1 }, wandlampe: { ...WAND, y: 1.6, hoch: 0.1 }, kugellampen: { ...DECKE, hoch: -0.4 }, haengelampe: { ...DECKE, hoch: -0.3 }, birne: { ...DECKE, hoch: -0.2 }, schreibtischlampe: { weit: 1.8 },
  pflanze: { params: { size: 1.1, pot: 'sun' } }, 'pflanze#palme': { type: 'pflanze', params: { kind: 'palme', size: 1.2 } }, garderobe: { hoch: 0.1 }, textpult: { params: { text: 'Guten Morgen.\nIch bin noch da.' } }, papierkorb: { weit: 1.7 }, standascher: {},
  heizkoerper: { ...WAND, z: 0 }, schirmstaender: {}, zeitungsstaender: {}, mantelleiste: { ...WAND, y: 1.6, hoch: 0 }, vorhang: {}, teppich: { hoch: 0.6 }, spind: {}, geraeteschrank: { dreh: 20 },
};
const { values: o, positionals } = parseArgs({ allowPositionals: true, options: {
  out: { type: 'string', default: 'playtest-out/schau.jpg' }, size: { type: 'string', default: '480x360' }, spalten: { type: 'string', default: '6' }, nur: { type: 'string', default: '' }, decay: { type: 'string', default: '0.6' },
} });
const [width, height] = o.size.split('x').map(Number), out = resolve(o.out);
const liste = (positionals.length ? positionals : Object.keys(STUECKE)).map((arg) => {
  const [name, extra] = [arg.split('=')[0], arg.includes('=') ? JSON.parse(arg.slice(arg.indexOf('=') + 1)) : {}], v = STUECKE[name] ?? {};
  const { dreh, hoch, weit, ziel, ...spec } = { type: name.split('#')[0], ...v, ...extra, params: { ...v.params, ...extra.params } };
  return { name, spec, blick: { dreh, hoch, weit, ziel } };
});
const server = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } });
await server.listen();
const browser = await launch();
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => { console.error(String(e)); code = 1; });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/src/world/style/demo/moebel.html`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  const arten = [['hell', { licht: true, decay: 0 }], ['dunkel', { licht: false, decay: +o.decay }]].filter(([n]) => !o.nur || n === o.nur);
  const url = await page.evaluate(async ({ liste, arten, spalten, width, height }) => {
    const n = liste.length * arten.length, S = document.createElement('canvas'), g = S.getContext('2d'), zeilen = [];
    S.width = width * Math.min(spalten, n); S.height = height * Math.ceil(n / spalten);
    // Erst alles hell, dann alles dunkel: Lichtwechsel übersetzen sonst jedes Mal neu
    for (const [a, [, opt]] of arten.entries()) for (const [i, s] of liste.entries()) {
      const z = window.__schau(s.spec, { ...s.blick, ...opt }), k = i * arten.length + a, x = (k % spalten) * width, y = Math.floor(k / spalten) * height;
      g.drawImage(document.querySelector('canvas'), x, y, width, height);
      g.fillStyle = '#ffd84a'; g.font = '16px sans-serif'; g.fillText(`${s.name} · ${z.dreiecke}`, x + 8, y + 20);
      if (!a) zeilen.push(`${s.name.padEnd(20)} ${String(z.dreiecke).padStart(7)} Dreiecke ${String(z.aufrufe).padStart(3)} Aufrufe`);
    }
    return { bild: S.toDataURL('image/jpeg', 0.88), zeilen };
  }, { liste, arten, spalten: +o.spalten, width, height });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(url.bild.split(',')[1], 'base64'));
  console.log(url.zeilen.join('\n') + `\n${out}`);
} catch (e) { console.error(e.message); code = 1; }
await browser.close();
await server.close();
process.exit(code);
