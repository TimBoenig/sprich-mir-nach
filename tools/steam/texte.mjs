#!/usr/bin/env node
/** Setzt den Titel aus titel.json in die Steam-Texte ein und legt sie fertig zum Einfügen ab: node tools/steam/texte.mjs --out <ordner> [--anbieter "…"] [--kontakt "…"] */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: o } = parseArgs({ options: { out: { type: 'string', default: 'playtest-out/steam' }, anbieter: { type: 'string', default: '{ANBIETER}' }, kontakt: { type: 'string', default: '{KONTAKT}' } } });
const lies = (f) => readFileSync(new URL(f, import.meta.url), 'utf8'), titel = JSON.parse(lies('./titel.json'));
mkdirSync(resolve(o.out), { recursive: true });
let code = 0;
for (const lang of Object.keys(titel)) {
  const text = lies(`./texte/${lang}.txt`).replaceAll('{TITEL}', titel[lang].titel).replaceAll('{ANBIETER}', o.anbieter).replaceAll('{KONTAKT}', o.kontakt);
  const kurz = text.split('\n')[1];
  if (kurz.length > 300) { console.error(`${lang}: Kurztext hat ${kurz.length} Zeichen, höchstens 300`); code = 1; }
  if (/https?:|www\./.test(text)) { console.error(`${lang}: Links sind in Steam-Beschreibungen nicht erlaubt`); code = 1; }
  const f = join(resolve(o.out), `texte-${lang}.txt`);
  writeFileSync(f, text); console.log(f);
}
process.exit(code);
