/** Schriftzug, Einblendungen und Untertitel als HTML, für Bilder und Trailer. Der Spieltitel steht nur in titel.json. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../playtest/common.mjs';

export const TITEL = JSON.parse(readFileSync(new URL('./titel.json', import.meta.url), 'utf8'));
const font = (name, file) => `@font-face { font-family: '${name}'; src: url(data:font/woff2;base64,${readFileSync(join(root, 'node_modules/@fontsource', file, 'files', `${file}-latin-400-normal.woff2`)).toString('base64')}) format('woff2'); }`;
export const CSS = `${font('Slab', 'alfa-slab-one')} ${font('VT', 'vt323')}
* { margin: 0; box-sizing: border-box } html, body { background: transparent; overflow: hidden }
.logo { font-family: Slab; color: #f6e7c1; line-height: .92; letter-spacing: .01em; text-align: left; white-space: nowrap; display: inline-block;
  text-shadow: .022em 0 rgba(235,70,50,.95), -.022em 0 rgba(40,170,170,.85), 0 .05em .1em rgba(0,0,0,.85), 0 0 .5em rgba(0,0,0,.6); }
.logo span { display: block } .logo .punkt { display: inline-block; width: .3em; height: .3em; border-radius: 50%; background: #ff3b2a; box-shadow: 0 0 .2em #ff3b2a, 0 0 .5em rgba(255,60,40,.8); margin-left: .16em; vertical-align: .22em }
.logo.mitte { text-align: center } .logo.mitte .punkt { margin-right: -.46em }`;

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Der rote Punkt ist die Lampe AUFNAHME, die einzige rote Sache im Spiel. */
export const logo = (lang, { em, mitte = false } = {}) => { const z = TITEL[lang].zeilen; return `<div class="logo${mitte ? ' mitte' : ''}" style="font-size:${em}px">${z.map((t, i) => `<span>${esc(t)}${i === 0 ? '<i class="punkt"></i>' : ''}</span>`).join('')}</div>`; };
