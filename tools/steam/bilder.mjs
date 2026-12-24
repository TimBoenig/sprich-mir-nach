#!/usr/bin/env node
/**
 * Alle Bilder für die Steam-Seite, frisch aus dem Spiel:
 *   node tools/steam/bilder.mjs --out <ordner> [--nur werbebilder|screenshots|<name>] [--lang de,en] [--graphics ultra] [--no-build]
 * Größen nach https://partner.steamgames.com/doc/store/assets/standard und /libraryassets (geprüft 23.12.2026).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { serve } from '../playtest/common.mjs';
import { launch, szene } from './aufnahme.mjs';
import { CSS, logo } from './schrift.mjs';
import { SZENEN } from './szenen.mjs';

const { values: o } = parseArgs({ options: { out: { type: 'string', default: 'playtest-out/steam' }, nur: { type: 'string', default: '' }, lang: { type: 'string', default: 'en,de' }, graphics: { type: 'string', default: 'ultra' }, 'no-build': { type: 'boolean', default: false } } });
const out = resolve(o.out), langs = o.lang.split(','), nur = o.nur ? o.nur.split(',') : null;

/** Format: Größe, Ausschnitt (seite: Figur aus der Mitte schieben, nah: Abstand), Schriftzug (em höchstens, breit höchstens als Anteil der Bildbreite, Ort als CSS). */
export const WERBEBILDER = {
  header: { size: [920, 430], cam: { fov: 31, seite: -0.5 }, em: 112, breit: 0.56, ort: 'left:38px;top:50%;transform:translateY(-50%)' },
  klein: { size: [462, 174], cam: { fov: 27, seite: -0.68 }, em: 66, breit: 0.55, ort: 'left:14px;top:50%;transform:translateY(-50%)' },
  gross: { size: [1232, 706], cam: { fov: 38, seite: -0.4 }, em: 170, breit: 0.56, ort: 'left:56px;bottom:56px' },
  hochkant: { size: [748, 896], cam: { fov: 42, seite: 0, hoch: 1.4 }, em: 142, breit: 0.86, ort: 'left:0;right:0;bottom:44px;text-align:center', mitte: true },
  bibliothek: { size: [600, 900], cam: { fov: 48, seite: 0, hoch: 1.36 }, em: 114, breit: 0.86, ort: 'left:0;right:0;bottom:48px;text-align:center', mitte: true },
  bibliothek_header: { size: [920, 430], cam: { fov: 31, seite: -0.5 }, em: 112, breit: 0.56, ort: 'left:38px;top:50%;transform:translateY(-50%)' },
  bibliothek_hero: { size: [3840, 1240], cam: { fov: 26, seite: 0 }, em: 0 },
  hintergrund: { size: [1438, 810], cam: { fov: 60, seite: 0, nah: 3.2 }, em: 0, matt: true },
  symbol: { size: [184, 184], cam: { fov: 15, hoch: 1.6 }, em: 0 },
  verknuepfung: { size: [256, 256], cam: { fov: 15, hoch: 1.6 }, em: 0 },
};
/** Screenshots: Szene, Sekunde und ob die Anzeige des Spiels mit aufs Bild kommt. Steam verlangt mindestens fünf, nur echtes Spiel, vier davon „für alle Altersstufen“. */
export const SCREENSHOTS = [
  ['01_nacht', 'nacht', 1.6, false], ['02_kabine', 'kabine', 3], ['03_schleuse', 'schleuse', 1.4], ['04_naeher', 'naeher', 2.2, false], ['05_empfang', 'ankunft', 3.1, false], ['06_hier', 'hier', 2.5, false], ['07_spiegel', 'spiegel', 2],
  ['08_verfolger', 'verfolger', 2.65, false], ['09_sendesaal', 'saal', 2], ['10_decke', 'decke', 1.9, false], ['11_blick', 'blick', 1.4, false], ['12_inventur', 'inventur', 8.9, false], ['13_wachskammer', 'muender', 1.6, false], ['14_wartezimmer', 'aufruf', 3], ['15_vater', 'vater', 3, false],
];

const will = (gruppe, name) => !nur || nur.includes(gruppe) || nur.includes(name);
const server = await serve({ noBuild: o['no-build'] }), browser = await launch();
let code = 0;
const schreibe = (lang, name, buf) => { const d = join(out, lang); mkdirSync(d, { recursive: true }); const f = join(d, name); writeFileSync(f, buf); console.log(f); };
try {
  const flaeche = await browser.newPage();
  const formate = Object.entries(WERBEBILDER).filter(([name]) => will('werbebilder', name));
  // Einmal laden, dann nur noch das Fenster umstellen
  const z = formate.length ? await szene(browser, server.url, SZENEN.plakat, { size: [640, 360], graphics: o.graphics, hud: false }) : null;
  for (const [name, f] of formate) {
    const [w, h] = f.size;
    await z.format(f.cam);
    await z.groesse(w, h);
    await z.bis(0, 0.6);
    const roh = (await z.bild(3, { quality: 96 })).toString('base64');
    await flaeche.setViewportSize({ width: w, height: h });
    for (const lang of f.em ? langs : ['alle']) {
      await flaeche.setContent(`<style>${CSS} body{width:${w}px;height:${h}px;background:#0c0906 url(data:image/jpeg;base64,${roh}) center/104%} .s{position:absolute;inset:0;background:${f.matt ? 'rgba(10,8,6,.62)' : f.mitte ? 'linear-gradient(transparent 52%,rgba(10,6,4,.82) 88%)' : f.em ? 'linear-gradient(90deg,rgba(10,6,4,.78),rgba(10,6,4,.35) 45%,transparent 65%)' : 'none'}} .l{position:absolute;${f.ort ?? ''}}</style><div class="s"></div><div class="l">${f.em ? logo(lang, f) : ''}</div>`);
      await flaeche.evaluate(async (max) => { await document.fonts.ready; const l = document.querySelector('.logo'); if (l) l.style.fontSize = `${parseFloat(l.style.fontSize) * Math.min(1, max / l.getBoundingClientRect().width)}px`; }, (f.breit ?? 1) * w);
      schreibe(lang, `${name}_${w}x${h}.png`, await flaeche.screenshot());
    }
  }
  await z?.close();
  if (will('werbebilder', 'logo')) for (const lang of langs) {
    await flaeche.setViewportSize({ width: 1280, height: 720 });
    await flaeche.setContent(`<style>${CSS} body{padding:30px}</style>${logo(lang, { em: 230 })}`);
    await flaeche.evaluate(() => { const l = document.querySelector('.logo'); l.style.fontSize = `${230 * 1210 / l.getBoundingClientRect().width}px`; return document.fonts.ready; });
    const b = await flaeche.locator('.logo').boundingBox();
    schreibe(lang, 'logo_1280.png', await flaeche.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: 1280, height: Math.min(720, Math.ceil(b.y + b.height + 40)) } }));
  }
  const auftraege = langs.flatMap((lang) => SCREENSHOTS.filter(([n]) => will('screenshots', n)).map((s) => [lang, ...s]));
  const arbeiter = async () => { const eigen = await launch(); for (let a; (a = auftraege.shift());) {
    const [lang, name, id, t, hud = true] = a;
    try {
      const z = await szene(eigen, server.url, SZENEN[id], { lang, graphics: o.graphics, hud });
      await z.bis(0, t); schreibe(lang, `${name}.jpg`, await z.bild(t, { quality: 94 })); await z.close();
    } catch (e) { console.error(`${lang}/${name}: ${e.message}`); code = 1; }
  } await eigen.close(); };
  if (auftraege.length) await Promise.all([arbeiter(), arbeiter(), arbeiter()]);
} catch (e) { console.error(e.message); code = 1; }
await browser.close(); await server.close();
process.exit(code);
