// Baut die Demo nach dist-demo: derselbe Code mit VITE_DEMO=1 (.env.demo), ohne Stimmen, Filme, Dias und Musik, die erst nach ihrem Ende kämen.
// Aufruf: npm run build:demo
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
export const DEMO_DIST = join(root, 'dist-demo');

/** Quelltexte, die auch in der Demo laufen und einzelne Sätze aus späteren Akten benutzen (z. B. „Jetzt.“ in den Augen-zu-Phasen). */
const sources = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));
const LATER = /^(A3|A4|E[ABCD])_/;
const used = () => {
  const files = sources(join(root, 'src')).filter((f) => !/src\/(i18n|story)\//.test(f.replaceAll('\\', '/')));
  for (const f of ['extras/demo.ts', 'extras/clues.ts', 'phases/act1.ts', 'phases/act2.ts']) files.push(join(root, 'src/story', f));
  return new Set(files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/['"]((?:A3|A4|E[ABCD])_[A-Z0-9_]+)['"]/g)].map((m) => m[1])));
};

export async function buildDemo({ logLevel = 'info' } = {}) {
  await build({ root, mode: 'demo', logLevel, build: { outDir: DEMO_DIST, emptyOutDir: true, sourcemap: false } });
  let bytes = 0;
  const drop = (file) => { if (existsSync(file)) { bytes += readFileSync(file).length; rmSync(file); } };
  const inside = (dir, test) => { for (const f of readdirSync(join(DEMO_DIST, dir))) if (test(f)) drop(join(DEMO_DIST, dir, f)); };

  const keep = used(), voices = join(DEMO_DIST, 'voice/manifest.json'), voice = JSON.parse(readFileSync(voices, 'utf8'));
  for (const lang of Object.keys(voice)) for (const id of Object.keys(voice[lang])) if (LATER.test(id) && !keep.has(id)) { delete voice[lang][id]; drop(join(DEMO_DIST, 'voice', lang, `${id}.mp3`)); }
  writeFileSync(voices, JSON.stringify(voice));

  const sounds = join(DEMO_DIST, 'sound/manifest.json'), sound = JSON.parse(readFileSync(sounds, 'utf8'));
  const music = /^mus_(ende_|abspann_hell|finale|show|erinnerung|fremd|sog)/;
  for (const kind of ['scores', 'loops']) for (const name of Object.keys(sound[kind] ?? {})) if (music.test(name)) { delete sound[kind][name]; drop(join(DEMO_DIST, 'sound', `${name}.mp3`)); }
  writeFileSync(sounds, JSON.stringify(sound));

  inside('film', (f) => !f.startsWith('vorspann.'));
  inside('tv', (f) => /^(fruehstueck_417|aufnahme_417|unterwegs|sonnenuntergang)\./.test(f)); // der Sendeschluss
  inside('dia', () => true);
  if (logLevel !== 'error') console.log(`Demo fertig: dist-demo, ${(bytes / 1048576).toFixed(0)} MB aus späteren Akten weggelassen`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildDemo();
