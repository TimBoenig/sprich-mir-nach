/**
 * Trägt die Länge jeder Aufnahme neu in public/voice/manifest.json ein (braucht ffprobe).
 * Nötig, wenn eine mp3 von Hand ersetzt wurde oder beim Zusammenführen zweier Branches das Manifest kollidiert.
 *   node tools/voice/laengen.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const voice = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public/voice'), path = join(voice, 'manifest.json');
const manifest = JSON.parse(readFileSync(path, 'utf8'));
let changed = 0;
for (const [lang, entries] of Object.entries(manifest)) for (const [id, entry] of Object.entries(entries)) {
  const file = join(voice, lang, `${id}.mp3`);
  if (!existsSync(file)) { console.log(`fehlt: ${lang}/${id}`); continue; }
  const s = Math.round(Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])) * 100) / 100;
  if (Math.abs(s - entry.s) > 0.011) { console.log(`${lang}/${id}: ${entry.s} → ${s}`); entry.s = s; changed++; }
}
if (changed) writeFileSync(path, JSON.stringify(manifest));
console.log(`${changed} Längen geändert`);
