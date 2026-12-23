#!/usr/bin/env node
/**
 * Dreht und schneidet den Trailer aus echten Spielszenen (szenen.mjs, schnitt.mjs):
 *   node tools/steam/trailer.mjs --lang en --size 1920x1080 --out <ordner> [--fps 30] [--graphics high] [--nur kabine,saal] [--no-build]
 * Jedes Bild wird einzeln gerechnet und unter <ordner>/roh/ abgelegt. Fertige Szenen werden nicht neu gedreht: nach einer Änderung am Spiel den Ordner löschen
 * oder mit --neu drehen. --nur-schnitt schneidet nur aus dem, was schon da ist, --nur-ton mischt nur den Ton neu. Ohne Grafikkarte rund 1 bis 2 s je Bild.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { root, serve } from '../playtest/common.mjs';
import { launch, szene } from './aufnahme.mjs';
import { CSS, esc, logo } from './schrift.mjs';
import { BILD, LAENGE, PEGEL, SCHLUSS, STIMMEN, TITEL, TOENE } from './schnitt.mjs';
import { SZENEN } from './szenen.mjs';

const { values: o } = parseArgs({ options: {
  lang: { type: 'string', default: 'en' }, size: { type: 'string', default: '1920x1080' }, fps: { type: 'string', default: '30' }, graphics: { type: 'string', default: 'high' }, out: { type: 'string', default: 'playtest-out/trailer' },
  nur: { type: 'string', default: '' }, neu: { type: 'boolean', default: false }, 'nur-schnitt': { type: 'boolean', default: false }, 'nur-ton': { type: 'boolean', default: false }, 'no-build': { type: 'boolean', default: false }, arbeiter: { type: 'string', default: String(Math.max(1, cpus().length)) },
} });
const [W, H] = o.size.split('x').map(Number), fps = +o.fps, lang = o.lang, roh = resolve(o.out, 'roh', `${lang}-${H}`), datei = (i) => `${String(i).padStart(4, '0')}.jpg`;
const browser = await launch();
let code = 0;

// ---------------------------------------------------------------- Drehen
if (!o['nur-schnitt'] && !o['nur-ton']) {
  const server = await serve({ noBuild: o['no-build'] });
  const liste = BILD.filter((b) => !b.aus).filter((b) => !o.nur || o.nur.split(',').includes(b.szene));
  // Je Arbeiter ein eigener Browser: Innerhalb eines Browsers zeichnet immer nur ein Prozess.
  const drehen = async () => { const eigen = await launch(); for (let b; (b = liste.shift());) {
    const dir = join(roh, b.szene), n = Math.round(b.dauer * fps);
    if (o.neu) rmSync(dir, { recursive: true, force: true });
    if (existsSync(join(dir, datei(n - 1)))) continue;
    mkdirSync(dir, { recursive: true });
    try {
      const z = await szene(eigen, server.url, SZENEN[b.szene], { size: [W, H], lang, fps, graphics: o.graphics, zeilen: false });
      for (let i = 0; i < n; i++) writeFileSync(join(dir, datei(i)), await z.bild((b.ab ?? 0) + i / fps));
      await z.close();
      console.log(`${lang} ${b.szene}: ${n} Bilder`);
    } catch (e) { console.error(`${b.szene}: ${e.message}`); code = 1; }
  } await eigen.close(); };
  await Promise.all(Array.from({ length: +o.arbeiter }, drehen));
  await server.close();
}

// ---------------------------------------------------------------- Einblendungen
const zeilen = (() => { const de = JSON.parse(readFileSync(join(root, 'docs/story-lines.json'))).lines, en = JSON.parse(readFileSync(join(root, 'docs/story-lines.en.json'))).lines; return (id) => (lang === 'en' ? en[id] : de.find((l) => l.id === id)?.text); })();
const laenge = (f) => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]);
const seite = await browser.newPage({ viewport: { width: W, height: H } });
const tafeln = join(roh, 'tafeln'); mkdirSync(tafeln, { recursive: true });
const tafel = async (name, html, durchsichtig = true) => {
  const f = join(tafeln, `${name}.png`), u = H / 100;
  await seite.setContent(`<style>${CSS}
    .karte{position:absolute;left:0;right:0;top:${60 * u}px;text-align:center;font:${8.6 * u}px Slab;color:#f6e7c1;letter-spacing:.02em;text-shadow:.03em 0 rgba(235,70,50,.9),-.03em 0 rgba(40,170,170,.8),0 .06em .16em #000,0 0 .7em rgba(0,0,0,.8)}
    .hoch{top:${11 * u}px}
    .tief{top:${83 * u}px;padding:${2 * u}px 0;background:linear-gradient(transparent,rgba(0,0,0,.8) 35%)}
    .unter{position:absolute;left:12%;right:12%;bottom:${7 * u}px;text-align:center;font:${4.4 * u}px/1.15 VT;color:#fff6dc}.unter span{background:rgba(10,8,6,.72);padding:.1em .45em;box-decoration-break:clone;-webkit-box-decoration-break:clone}
    .ende{position:absolute;inset:0;background:#0a0706;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${4 * u}px;font:${4.6 * u}px VT;color:#f6e7c1;text-align:center}.ende p:last-child{color:#c9b891;font-size:${3.8 * u}px}
  </style>${html}`);
  await seite.evaluate(() => document.fonts.ready);
  await seite.screenshot({ path: f, omitBackground: durchsichtig });
  return f;
};
const ebenen = [];
for (const [i, b] of BILD.entries()) if (b.karte) ebenen.push({ f: await tafel(`karte${i}`, `<div class="karte${b.tief ? ' tief' : b.hoch ? ' hoch' : ''}">${esc(b.karte[lang])}</div>`), a: b.von + 0.35, e: b.von + b.dauer - 0.1 });
const stimmen = STIMMEN.map((s) => { const f = join(root, 'public/voice', lang, `${s.id}.mp3`); return { ...s, f, d: Math.min(laenge(f), s.hoechstens ?? 99) }; });
for (const s of stimmen) ebenen.push({ f: await tafel(s.id, `<div class="unter"><span>${esc(zeilen(s.id))}</span></div>`), a: s.von, e: s.von + s.d + 0.15 });
const ende = await tafel('ende', `<div class="ende">${logo(lang, { em: H * 0.19, mitte: true })}<div>${SCHLUSS[lang].map((t) => `<p>${esc(t)}</p>`).join('')}</div></div>`, false);
await browser.close();

// ---------------------------------------------------------------- Schneiden
if (!o.nur) {
  // Bildfolge: jede Szene genau so viele Bilder wie im Schnitt, Lücken schwarz
  const teile = [], schwarz = `color=black:s=${W}x${H}:r=${fps}`, args = ['-y', '-v', 'error'], filter = [];
  let t = 0, n = 0;
  const luecke = (d) => { filter.push(`${schwarz}:d=${d.toFixed(4)},format=yuv420p,setsar=1[v${teile.length}]`); teile.push(`[v${teile.length}]`); };
  for (const b of [...BILD, { ...TITEL, titel: true }].sort((x, y) => x.von - y.von)) {
    if (b.von - t > 0.01) luecke(b.von - t);
    if (b.titel) {
      args.push('-loop', '1', '-framerate', String(fps), '-t', String(b.dauer), '-i', ende);
      filter.push(`[${n++}:v]format=yuv420p,setsar=1,fps=${fps},fade=t=out:st=${b.dauer - 0.4}:d=0.4[v${teile.length}]`); teile.push(`[v${teile.length}]`);
      t = b.von + b.dauer; continue;
    }
    const erstes = b.aus ? Math.round((b.ab ?? 0) * fps) : 0, dir = join(roh, b.aus ?? b.szene), da = existsSync(dir) ? readdirSync(dir).length - erstes : 0, soll = Math.round((b.von + b.dauer) * fps) - Math.round(b.von * fps);
    if (da < soll) { console.error(`Szene ${b.aus ?? b.szene}: nur ${da} von ${soll} Bildern`); process.exit(1); }
    args.push('-framerate', String(fps), '-start_number', String(erstes), '-i', join(dir, '%04d.jpg'));
    filter.push(`[${n++}:v]trim=end_frame=${soll},setpts=PTS-STARTPTS,scale=${W}:${H},format=yuv420p,setsar=1${b.gamma ? `,eq=gamma=${b.gamma},curves=all='0/0 0.12/0.065 0.42/0.42 1/1'` : ''}[v${teile.length}]`); teile.push(`[v${teile.length}]`);
    t = b.von + b.dauer;
  }
  if (LAENGE - t > 0.01) luecke(LAENGE - t);
  filter.push(`${teile.join('')}concat=n=${teile.length}:v=1:a=0[b0]`);
  ebenen.forEach((e, i) => {
    args.push('-loop', '1', '-framerate', String(fps), '-t', (e.e - e.a).toFixed(3), '-i', e.f);
    filter.push(`[${n++}:v]format=rgba,fade=t=in:d=0.12:alpha=1,fade=t=out:st=${(e.e - e.a - 0.15).toFixed(3)}:d=0.15:alpha=1,setpts=PTS+${e.a}/TB[e${i}]`, `[b${i}][e${i}]overlay=eof_action=pass[b${i + 1}]`);
  });
  if (!o['nur-ton']) execFileSync('ffmpeg', [...args, '-filter_complex', filter.join(';'), '-map', `[b${ebenen.length}]`, '-t', String(LAENGE), '-r', String(fps), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-maxrate', '11M', '-bufsize', '22M', '-pix_fmt', 'yuv420p', join(roh, 'bild.mp4')], { stdio: 'inherit' });

  // Ton getrennt: mischt in Sekunden, --nur-ton lässt das Bild, wie es ist
  const musik0 = join(roh, 'musik.wav'), tonArgs = ['-y', '-v', 'error'], tf = [], spuren = [];
  execFileSync('python3', [join(root, 'tools/steam/musik.py'), musik0], { stdio: 'inherit' });
  const ton = (f, von, { ab = 0, d, laut = 1, ein = 0, aus = 0.05 }) => {
    tonArgs.push('-i', f);
    tf.push(`[${spuren.length}:a]atrim=${ab}:${ab + d},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=${laut}${ein ? `,afade=t=in:d=${ein}` : ''},afade=t=out:st=${Math.max(0, d - aus).toFixed(3)}:d=${aus},adelay=${Math.round(von * 1000)}:all=1[a${spuren.length}]`);
    spuren.push(`[a${spuren.length}]`);
  };
  for (const x of TOENE) { const f = x.ton === 'trailer' ? musik0 : join(root, 'public/sound', `${x.ton}.mp3`), da = laenge(f) - (x.ab ?? 0); ton(f, x.von, { ...x, d: x.bis ? Math.min(da, x.bis - x.von) : da }); }
  const musik = spuren.length;
  for (const s of stimmen) ton(s.f, s.von, { d: s.d, laut: s.laut ?? 1.05 });
  // Kein loudnorm: Das zieht Leises hoch und nimmt dem Einsatz und dem Schreck die Wucht. Fester Pegel, nur Spitzen werden gefangen.
  tf.push(`${spuren.slice(0, musik).join('')}amix=inputs=${musik}:normalize=0[mus]`, `${spuren.slice(musik).join('')}amix=inputs=${spuren.length - musik}:normalize=0,apad=whole_dur=${LAENGE},asplit[vo][key]`,
    '[mus][key]sidechaincompress=threshold=0.04:ratio=3:attack=40:release=300[duck]', `[duck][vo]amix=inputs=2:normalize=0,volume=${PEGEL},alimiter=limit=0.84:attack=3:release=80:level=0,atrim=0:${LAENGE}[ton]`);
  const mix = join(roh, 'ton.wav'), ziel = resolve(o.out, `trailer-${lang}-${H}p.mp4`);
  execFileSync('ffmpeg', [...tonArgs, '-filter_complex', tf.join(';'), '-map', '[ton]', '-ar', '48000', mix], { stdio: 'inherit' });
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(roh, 'bild.mp4'), '-i', mix, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-t', String(LAENGE), '-movflags', '+faststart', ziel], { stdio: 'inherit' });
  console.log(ziel);
}
process.exit(code);
