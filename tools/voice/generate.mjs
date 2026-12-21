#!/usr/bin/env node
// Erzeugt die Sprachaufnahmen aller Figuren aus docs/story-lines.json (de) und docs/story-lines.en.json (en).
// Nur neue oder geänderte Zeilen werden erzeugt (Hash im Manifest), also bequem nach jeder Story-Änderung laufen lassen.
//
//   OPENAI_API_KEY=sk-...  npm run voice                    # alles, OpenAI gpt-4o-mini-tts
//   ELEVENLABS_API_KEY=... npm run voice -- --provider elevenlabs --lang en
//   npm run voice -- --dry-run                              # zeigt nur, was fehlt, und die ungefähren Zeichen
//   npm run voice -- --only A1_JUNA_01,A1_JUNA_02 --force
//
// Ausgabe: public/voice/<lang>/<id>.mp3 und public/voice/manifest.json ({lang:{id:{s:Sekunden,h:hash}}}).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const provider = opt('provider', 'openai');
const langs = (opt('lang', 'de,en')).split(',');
const only = opt('only', '') ? new Set(opt('only').split(',')) : null;
const dry = flag('dry-run'), force = flag('force');
const SPOKEN = new Set(['JUNA', 'FALSCHE_JUNA', 'HAUS', 'NACHHALL', 'MORGENROTH', 'ANDENKEN', 'RADIO', 'FILM', 'VORGAENGER']);
const voices = JSON.parse(readFileSync(join(root, 'tools/voice/voices.json'), 'utf8'));

const speakable = (t) => t.replace(/\[[^\]]*\]/g, ' ').replace(/([.?!…])\s*\/\s*/g, '$1 ').replace(/\s*\/\s*/g, ', ').replace(/[*_~`]+/g, '').replace(/\s+/g, ' ').trim();
const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 10);

const manifestPath = join(root, 'public/voice/manifest.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};

function styleFor(speaker, lang) {
  const s = voices[speaker]?.openai?.style ?? '';
  const [de, en] = s.split(' | ');
  return lang === 'de' ? de : en ?? de;
}

async function synth(speaker, lang, text) {
  if (provider === 'openai') {
    const key = process.env.OPENAI_API_KEY; if (!key) throw new Error('OPENAI_API_KEY fehlt');
    const r = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: voices[speaker].openai.voice, input: text, instructions: styleFor(speaker, lang), response_format: 'mp3' }),
    });
    if (!r.ok) throw new Error(`OpenAI ${r.status}: ${await r.text()}`);
    return Buffer.from(await r.arrayBuffer());
  }
  if (provider === 'elevenlabs') {
    const key = process.env.ELEVENLABS_API_KEY; if (!key) throw new Error('ELEVENLABS_API_KEY fehlt');
    const id = voices[speaker].elevenlabs?.voice_id; if (!id) throw new Error(`voices.json: elevenlabs.voice_id für ${speaker} fehlt`);
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${id}?output_format=mp3_44100_96`, {
      method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', language_code: lang }),
    });
    if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${await r.text()}`);
    return Buffer.from(await r.arrayBuffer());
  }
  throw new Error(`Unbekannter Anbieter: ${provider}`);
}

function seconds(file, bytes) {
  try { return Math.round(parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString()) * 100) / 100; }
  catch { return Math.round((bytes / 16000) * 100) / 100; } // ~128 kbit/s
}

let todo = 0, chars = 0;
for (const lang of langs) {
  const src = join(root, lang === 'de' ? 'docs/story-lines.json' : `docs/story-lines.${lang}.json`);
  if (!existsSync(src)) { console.log(`[${lang}] ${src} fehlt, übersprungen`); continue; }
  const lines = JSON.parse(readFileSync(src, 'utf8')).lines.filter((l) => SPOKEN.has(l.speaker) && (!only || only.has(l.id)));
  mkdirSync(join(root, 'public/voice', lang), { recursive: true });
  manifest[lang] ??= {};
  for (const l of lines) {
    const text = speakable(l.text);
    if (!/[\p{L}\p{N}]/u.test(text)) continue;
    // {n}, {prozent} usw. kann man nicht vorab sprechen: solche Zeilen übernimmt die System-Stimme.
    if (/\{\w+\}/.test(text)) { delete manifest[lang][l.id]; continue; }
    const h = hash(`${provider}|${l.speaker}|${styleFor(l.speaker, lang)}|${text}`);
    const file = join(root, 'public/voice', lang, `${l.id}.mp3`);
    if (!force && manifest[lang][l.id]?.h === h && existsSync(file)) continue;
    todo++; chars += text.length;
    if (dry) { console.log(`[${lang}] ${l.id} ${l.speaker}: ${text.slice(0, 60)}`); continue; }
    try {
      const mp3 = await synth(l.speaker, lang, text);
      writeFileSync(file, mp3);
      manifest[lang][l.id] = { s: seconds(file, mp3.length), h };
      console.log(`[${lang}] ${l.id} ok`);
      writeFileSync(manifestPath, JSON.stringify(manifest)); // nach jeder Zeile sichern
    } catch (e) { console.error(`[${lang}] ${l.id} FEHLER: ${e.message}`); if (/401|403|fehlt/.test(e.message)) process.exit(1); }
  }
}
console.log(dry ? `${todo} Zeilen fehlen, ${chars} Zeichen.` : `Fertig. ${todo} Zeilen erzeugt.`);
if (!dry) writeFileSync(manifestPath, JSON.stringify(manifest));
