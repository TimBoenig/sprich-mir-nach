#!/usr/bin/env node
/**
 * Erzeugt docs/story-lines.json aus docs/story-skript.md (alle Tabellen mit Kopf | ID | Sprecher | Text | Regie |).
 * Aufruf: node tools/build-story-lines.mjs [--check]
 * --check: schreibt nichts, endet mit Fehler, wenn die JSON-Datei nicht zum Skript passt.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'docs/story-skript.md');
const out = join(root, 'docs/story-lines.json');

export function parse(md) {
  const lines = [];
  let section = '';
  let inTable = false;
  for (const raw of md.split('\n')) {
    const h = /^#{2,3}\s+(.*)$/.exec(raw);
    if (h) { section = h[1].trim(); inTable = false; continue; }
    if (!raw.startsWith('|')) { inTable = false; continue; }
    const cells = raw.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim().replace(/\\\|/g, '|'));
    if (cells[0] === 'ID') { inTable = true; continue; }
    if (!inTable || /^-+$/.test(cells[0]) || cells.length < 3) continue;
    const [id, speaker, text, direction = ''] = cells;
    if (!/^[A-Z0-9_]+$/.test(id)) continue;
    const l = { id, speaker, text, section };
    if (direction) l.direction = direction;
    // Spielregel: Juna summt vor jeder Zeile, in deren Regie „summt“ steht. Nur für JUNA gesetzt.
    if (speaker === 'JUNA') l.hum = /summt/.test(direction);
    const clip = /(?:Clip|Aufnahme-Clip)\s+`([A-Z0-9_n]+)`/.exec(direction) ?? (speaker === 'DU_CLIP' ? /`([A-Z0-9_n]+)`/.exec(direction) : null);
    if (clip && speaker === 'DU_CLIP') l.clip = clip[1];
    if (/\[Stream\]/.test(direction)) l.streamOnly = true;
    lines.push(l);
  }
  return lines;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const lines = parse(readFileSync(src, 'utf8'));
  const ids = new Set();
  for (const l of lines) { if (ids.has(l.id)) { console.error(`Doppelte ID: ${l.id}`); process.exit(1); } ids.add(l.id); }
  const json = JSON.stringify({ version: '2.0', lang: 'de', source: 'docs/story-skript.md', lines }, null, 1) + '\n';
  if (process.argv.includes('--check')) {
    if (readFileSync(out, 'utf8') !== json) { console.error('docs/story-lines.json passt nicht zu docs/story-skript.md. Bitte node tools/build-story-lines.mjs ausführen.'); process.exit(1); }
    console.log(`ok, ${lines.length} Zeilen`);
  } else {
    writeFileSync(out, json);
    console.log(`${lines.length} Zeilen geschrieben`);
  }
}
