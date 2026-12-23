import * as THREE from 'three';
import { ball, cyl, part, put, rbox } from '../build/shapes';
import { lazyTexture } from '../build/lazyTexture';
import { registerProp, type PropBuild } from './registry';
import { rng, useEvent } from './rooms2';
import { dreh, grad, kissen, messing, PI, stab, stahl, stoff } from './moebelbau';

/**
 * Der Schlafsaal (docs/world.md, „Schlafsaal“). Alle Zurückgebrachten liegen unter einer einzigen Decke, zusammengenäht aus den Decken ihrer
 * Familien. Mitten im Gang steht ein Kinderzimmer-Nachtlicht, seine Schatten laufen über Wände und Gewölbe und erzählen, wie ein Andenken
 * abgeholt und wieder zurückgebracht wird. Es zeigt die Regel der Aufgabe: Schlafen alle, dreht es sich. Setzt sich jemand auf, bleibt es
 * stehen, und alle Schatten haben Augen.
 *
 * Alles Licht rechnet der Shader (`nacht()`), auch den Schatten des Spielers. Die einzige echte Lampe dazu ist die `always`-Lampe des Raums.
 */
export const SAAL = {
  w: 6.4, d: 9.6,
  /** Gewölbe: Ansatz an der Wand und Stich. */
  ansatz: 2.25, stich: 0.61,
  licht: { x: 3.2, y: 1.02, z: 4.3 },
  /** Liegefläche: Oberkante, Tiefe von der Wand bis zum Gang. */
  hoch: 0.53, tief: 2.12,
  west: { von: 1.75, bis: 6.7 }, ost: { von: 1.0, bis: 6.95 },
  /** Hier ist die große Decke aufgeschlagen: Platz 0416. */
  nest: { von: 5.88, z: 6.42 },
  bett: { x: 3.2, z: 8.53 },
  /** Der Schatten ohne Besitzer sitzt etwas näher am Licht, sonst ginge sein Kopf im dunklen Sockel unter. */
  geist: { z: 7.95, h: 1.5 },
  /** Türen in der Westwand (Mitte). */
  tueren: [0.8, 8.3],
};
/** Schlafende in der Reihenfolge der Requisiten schlaf_r_0 bis 7: Seite, Lage im Raum, Drehung wie im Level. */
export const SCHLAEFER: { seite: 'w' | 'o'; x: number; z: number; rot: number }[] = [
  ...[2.35, 3.6, 4.85, 6.05].map((z) => ({ seite: 'w' as const, x: 1.08, z, rot: 90 })),
  ...[1.65, 2.8, 3.95, 5.1].map((z) => ({ seite: 'o' as const, x: 5.32, z, rot: -90 })),
];
/** Hügel ohne Kopf. Wer hier liegt, hat die Decke über sich gezogen. */
const VERSTECKT: Record<'w' | 'o', number[]> = { w: [2.98, 5.46], o: [2.22, 4.53] };
const BETT = 8; // Index von Bett 0417 in uAuf

export const gewoelbe = (x: number): number => SAAL.ansatz + SAAL.stich * Math.sqrt(Math.max(0, 1 - ((x - SAAL.w / 2) / (SAAL.w / 2)) ** 2));

type Uniforms = Record<string, THREE.IUniform>;
/** Der Streifen auf der Trommel: Steigung (Höhe durch Abstand) seiner Unter- und Oberkante. */
const T0 = 0.0, T1 = 0.46;

const LICHT_GLSL = /* glsl */ `
uniform sampler2D uBand; uniform vec3 uNL, uNO; uniform float uDreh, uLicht, uBlick, uBild; uniform vec4 uIch, uGeist;
/** Umriss eines stehenden Menschen: halbe Breite in Höhe y (1 = Scheitel). */
float nachtBreite(float y) {
  float b = mix(0.155, 0.205, smoothstep(0.1, 0.72, y));
  b = mix(b, 0.24, smoothstep(0.7, 0.8, y)); b = mix(b, 0.062, smoothstep(0.815, 0.865, y));
  float k = (y - 0.932) / 0.068; if (y > 0.862) b = max(b, 0.098 * sqrt(max(0.0, 1.0 - k * k)));
  return y > 1.0 ? -0.2 : b;
}
float nachtMensch(vec3 d, vec4 wer) {
  if (wer.w <= 0.0) return 0.0;
  float rr = dot(d.xz, d.xz); vec2 q = wer.xy - uNL.xz; float t = dot(d.xz, q) / max(rr, 1e-4);
  if (t < 0.04 || t > 0.985) return 0.0;
  float y = (uNL.y + d.y * t) / wer.z, weich = 0.012 + 0.03 * (1.0 / t - 1.0) * t;
  return wer.w * smoothstep(weich, -weich, length(q - d.xz * t) - nachtBreite(y));
}
/** Licht der Trommel an einem Punkt (Raumkoordinaten), n und Blickraum wie im Material. */
vec3 nacht(vec3 welt, vec3 n) {
  vec3 p = welt - uNO, d = p - uNL; float r = max(length(d.xz), 0.05), s = d.y / r, a = atan(d.z, d.x) / 6.2831853 + uDreh;
  vec3 zu = normalize((viewMatrix * vec4(-d, 0.0)).xyz);
  float auf = max(0.0, dot(n, zu) * 0.88 + 0.12);
  float v = (s - ${T0.toFixed(3)}) / ${(T1 - T0).toFixed(3)};
  vec4 b = texture2D(uBand, vec2(a, clamp(v, 0.004, 0.996)));
  float streifen = smoothstep(-0.02, 0.01, v) * smoothstep(1.02, 0.99, v);
  // Unter dem Streifen: Pergament, darüber der offene Rand mit gestanzten Sternen
  vec2 zelle = vec2(a * 26.0, log(max(s, 0.01)) * 4.2); vec2 f = fract(zelle) - 0.5; float w = atan(f.y, f.x + 1e-5), stern = smoothstep(0.02, -0.02, length(f) - 0.085 - 0.15 * pow(max(0.0, 0.5 + 0.5 * cos(w * 5.0)), 1.7));
  float oben = mix(0.16 + 0.95 * stern, 1.15, smoothstep(2.0, 2.5, s));
  float hell = v < 0.0 ? 0.5 * smoothstep(-1.9, -0.2, s) + 0.14 : v > 1.0 ? oben : 1.0;
  hell = mix(hell, 1.0 - 0.94 * b.r * uBild, streifen);
  float augen = streifen * b.g * uBlick;
  hell *= (1.0 - 0.93 * nachtMensch(d, uIch)) * (1.0 - 0.96 * nachtMensch(d, uGeist));
  float fern = 0.66 / (0.6 + 0.018 * dot(d, d) * (1.0 + 0.16 * dot(d, d)));
  vec3 farbe = mix(vec3(1.0, 0.63, 0.29), vec3(0.72, 0.86, 0.78), uBlick * 0.8);
  return uLicht * (farbe * hell * (1.0 - 0.25 * uBlick) + vec3(1.0, 0.95, 0.8) * augen * 2.2) * fern * auf;
}`;

/** Material des Stils, das zusätzlich im Schein des Nachtlichts liegt. `decke` lässt Körper darunter atmen, `wand` malt den Ölsockel. */
function saalMaterial(b: PropBuild, spec: Record<string, unknown>, u: Uniforms, art: 'glatt' | 'wand' | 'boden' | 'decke'): THREE.Material {
  const m = b.ctx.style.materials.make(spec as never) as THREE.MeshStandardMaterial, vorher = m.onBeforeCompile?.bind(m), schluessel = m.customProgramCacheKey?.bind(m);
  if (!vorher || !m.isMeshStandardMaterial) return m;
  m.onBeforeCompile = (s, r) => {
    vorher(s, r);
    Object.assign(s.uniforms, u);
    if (art === 'decke') s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aLeib; attribute vec3 aNormAuf; uniform float uAuf[9]; uniform float uZeit, uAtem; uniform vec3 uBeule; uniform vec4 uRuck;
        float deckeAuf() { return uAuf[int(aLeib.z + 0.5)]; }
        float deckeBeule(vec2 p) { vec2 d = p - uBeule.xy; return uBeule.z * exp(-dot(d, d) / 0.045); }`)
      .replace('#include <beginnormal_vertex>', `
        vec2 dB = position.xz - uBeule.xy; float hB = deckeBeule(position.xz);
        vec3 objectNormal = normalize(mix(normal, aNormAuf, deckeAuf()) + vec3(dB.x, 0.0, dB.y) * hB * 44.0);`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        transformed.y += aLeib.w * deckeAuf() + aLeib.x * uAtem * (0.5 + 0.5 * sin(uZeit * 1.05 + aLeib.y)) + hB;
        float fR = distance(position.xz, uRuck.xy) - uRuck.z * 2.6; transformed.y += uRuck.w * exp(-fR * fR * 16.0) * smoothstep(0.2, 0.5, position.y);`);
    const mehr = art === 'wand' ? `
      { float y = vSbWorldPos.y - uNO.y; float so = smoothstep(1.125, 1.12, y); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.30, 0.50, 0.50), so);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.10, 0.05), smoothstep(0.014, 0.010, abs(y - 1.135))); }` : '';
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${LICHT_GLSL}`)
      .replace('#include <normal_fragment_maps>', `${mehr}\n#include <normal_fragment_maps>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * nacht(vSbWorldPos, normal) * ${art === 'boden' ? '0.6' : '1.0'};`);
  };
  m.customProgramCacheKey = () => `${schluessel?.() ?? ''}:nacht:${art}`;
  return m;
}

// ---------------------------------------------------------------- Schattenbilder auf der Trommel

const BW = 3072, BH = 256;
/** Rot: Umriss. Grün: Augen, die nur leuchten, wenn jemand wach ist. Eine Einheit ist hier ein Radius der Trommel, y zeigt nach oben. */
function maleBand(g: CanvasRenderingContext2D, W: number, H: number): void {
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.setTransform(W / (PI * 2), 0, 0, -H / (T1 - T0), 0, H);
  const rot = '#f00', loch = '#000', auge = '#ff0';
  const form = (pts: [number, number][], c = rot): void => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.fill(); };
  const kreis = (x: number, y: number, rx: number, ry = rx, c = rot): void => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI * 2); g.fill(); };
  const strich = (pts: [number, number][], w: number, c = rot): void => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
  const B = 0.03; // Bodenlinie
  g.fillStyle = rot; g.fillRect(0, 0, PI * 2, B);
  const augen = (x: number, y: number, k: number): void => { for (const s of [-1, 1]) kreis(x + s * 0.024 * k, y, 0.0115 * k, 0.014 * k, auge); };
  /** Mensch im Gehen, weich wie ein Scherenschnitt. dir: Blickrichtung, h: Höhe. Das Andenken (steif) hat geschlossene Beine und hängende Arme. */
  const mensch = (x: number, h: number, o: { dir?: number; hut?: boolean; rock?: boolean; steif?: boolean; hand?: [number, number]; hand2?: [number, number]; y?: number; sitzt?: boolean } = {}): void => {
    const y0 = o.y ?? B, d = o.dir ?? 1, P = (px: number, py: number): [number, number] => [x + px * h, y0 + py * h];
    const kurve = (pts: [number, number][]): void => { g.fillStyle = rot; g.beginPath(); const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], m: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (i === 0) { const z = pts[n - 1]; g.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); } g.quadraticCurveTo(a[0], a[1], m[0], m[1]); } g.fill(); };
    const beine = (pts: [number, number][]): void => { strich(pts, h * 0.075); const f = pts[pts.length - 1]; strich([f, [f[0] + d * h * 0.045, f[1] + h * 0.004]], h * 0.045); };
    const huefte = o.sitzt ? 0.3 : 0.5, sch = o.sitzt ? 0.62 : 0.8, kopf = sch + 0.125;
    if (o.sitzt) beine([P(0, 0.3), P(d * 0.22, 0.3), P(d * 0.22, 0.03)]);
    else if (o.steif) { for (const s of [-1, 1]) beine([P(s * 0.038, 0.5), P(s * 0.036, 0.03)]); }
    else if (o.rock) for (const s of [-1, 1]) beine([P(s * 0.03, 0.3), P(s * 0.075, 0.03)]);
    else { beine([P(0, 0.48), P(d * 0.1, 0.27), P(d * 0.13, 0.03)]); beine([P(0, 0.48), P(-d * 0.05, 0.26), P(-d * 0.15, 0.05)]); }
    // Rumpf: Mantel oder Kleid
    if (o.rock) kurve([P(-0.2, 0.24), P(0.2, 0.24), P(0.13, 0.42), P(0.055, 0.6), P(0.12, 0.8), P(0.03, 0.85), P(-0.03, 0.85), P(-0.12, 0.8), P(-0.055, 0.6), P(-0.13, 0.42)]);
    else { const w = o.steif ? 0.105 : 0.12, u = huefte - (o.sitzt || o.steif ? 0.06 : 0.12); kurve([P(-w, u), P(w, u), P(w * 0.95, (u + sch) / 2), P(w * 1.35, sch), P(0.03, sch + 0.05), P(-0.03, sch + 0.05), P(-w * 1.35, sch), P(-w * 0.95, (u + sch) / 2)]); }
    strich([P(0, sch), P(0, kopf)], h * 0.055); g.save(); kreis(x, y0 + kopf * h, h * 0.055, h * 0.07); g.restore();
    if (o.rock) { kreis(x - d * h * 0.035, y0 + (kopf + 0.02) * h, h * 0.055, h * 0.062); kreis(x - d * h * 0.085, y0 + (kopf + 0.02) * h, h * 0.03); }
    for (const ziel of [o.hand, o.hand2]) if (ziel) { const s = Math.sign(ziel[0] - x); strich([[x + s * h * 0.1, y0 + (sch - 0.02) * h], [(x + s * h * 0.1 + ziel[0]) / 2, Math.min(y0 + sch * h, ziel[1]) - h * 0.05], ziel], h * 0.045); }
    if (!o.hand) for (const s of [-1, 1]) strich(o.steif ? [P(s * 0.115, sch - 0.03), P(s * 0.125, sch - 0.2), P(s * 0.12, sch - 0.37)] : [P(s * 0.105, sch - 0.03), P(s * 0.15, sch - 0.18), P(s * 0.13 + d * 0.05, sch - 0.33)], h * 0.045);
    if (o.hut) { strich([P(-0.105, kopf + 0.04), P(0.105, kopf + 0.04)], h * 0.016); form([P(-0.06, kopf + 0.04), P(0.06, kopf + 0.04), P(0.05, kopf + 0.13), P(0, kopf + 0.115), P(-0.05, kopf + 0.13)]); }
    augen(x, y0 + (kopf + 0.005) * h, h);
  };
  const haus = (x: number, w: number, h: number, licht = true): void => {
    form([[x, B], [x + w, B], [x + w, B + h], [x + w / 2, B + h * 1.55], [x, B + h]]); form([[x + w * 0.72, B + h], [x + w * 0.84, B + h], [x + w * 0.84, B + h * 1.6], [x + w * 0.72, B + h * 1.6]]);
    if (licht) for (const dx of [0.2, 0.36]) form([[x + w * dx, B + h * 0.55], [x + w * (dx + 0.12), B + h * 0.55], [x + w * (dx + 0.12), B + h * 0.8], [x + w * dx, B + h * 0.8]], loch);
    form([[x + w * 0.62, B], [x + w * 0.82, B], [x + w * 0.82, B + h * 0.62], [x + w * 0.62, B + h * 0.62]], loch);
  };
  const baum = (x: number, h: number): void => { strich([[x, B], [x, B + h * 0.5]], h * 0.07); kreis(x, B + h * 0.68, h * 0.26, h * 0.33); kreis(x + h * 0.14, B + h * 0.52, h * 0.17); };
  const schaf = (x: number, hoch = 0): void => { const y = B + 0.06 + hoch; for (const dx of [-0.035, -0.015, 0.02, 0.04]) strich([[x + dx, y], [x + dx * 1.35, y - 0.055]], 0.008); for (let i = 0; i < 7; i++) kreis(x + Math.cos(i * 0.9) * 0.034, y + 0.02 + Math.sin(i * 0.9) * 0.018, 0.024); kreis(x + 0.07, y + 0.034, 0.02, 0.016); augen(x + 0.074, y + 0.036, 0.24); };
  const zaun = (x: number, n: number): void => { for (let i = 0; i < n; i++) form([[x + i * 0.034, B], [x + i * 0.034 + 0.018, B], [x + i * 0.034 + 0.018, B + 0.085], [x + i * 0.034 + 0.009, B + 0.1], [x + i * 0.034, B + 0.085]]); strich([[x, B + 0.055], [x + n * 0.034, B + 0.055]], 0.008); };
  // 1: Das Studio. Eine Familie holt ihr Andenken ab, das Kind hält seine Hand.
  haus(0.05, 0.42, 0.21); kreis(0.15, B + 0.315, 0.04); for (let i = 0; i < 7; i++) { const a = (i / 6) * PI; strich([[0.15 + Math.cos(a) * 0.05, B + 0.315 + Math.sin(a) * 0.05], [0.15 + Math.cos(a) * 0.068, B + 0.315 + Math.sin(a) * 0.068]], 0.007); }
  mensch(0.63, 0.3, { steif: true, hand: [0.71, 0.16] }); mensch(0.78, 0.17, { hand: [0.71, 0.16], hand2: [0.86, 0.15] }); mensch(0.93, 0.29, { rock: true, hand: [0.86, 0.15] }); mensch(1.1, 0.33, { hut: true });
  baum(1.28, 0.32); schaf(1.42); zaun(1.5, 4); schaf(1.62, 0.09);
  // 2: Zu Hause am Tisch. Es sitzt am Kopfende, niemand sieht hin.
  haus(1.82, 0.36, 0.19);
  mensch(2.3, 0.28, { sitzt: true, dir: 1, hut: true }); form([[2.4, B + 0.12], [2.78, B + 0.12], [2.78, B + 0.135], [2.4, B + 0.135]]); for (const x of [2.43, 2.75]) strich([[x, B], [x, B + 0.12]], 0.01); mensch(2.6, 0.2, { rock: true, y: B + 0.02 }); mensch(2.9, 0.3, { sitzt: true, dir: -1, steif: true });
  // 3: Nachts steht es am Kinderbett
  strich([[3.16, B], [3.16, B + 0.15]], 0.012); strich([[3.48, B], [3.48, B + 0.1]], 0.012); form([[3.16, B + 0.05], [3.48, B + 0.05], [3.48, B + 0.085], [3.16, B + 0.095]]); kreis(3.215, B + 0.112, 0.022, 0.019); kreis(3.34, B + 0.09, 0.09, 0.03);
  mensch(3.62, 0.36, { steif: true });
  kreis(3.86, 0.35, 0.055); kreis(3.885, 0.36, 0.05, 0.05, loch);
  // 4: Sie tragen es zurück, zu zweit, wie ein Brett. Das Kind geht hinterher und dreht sich um.
  baum(4.06, 0.27);
  mensch(4.3, 0.3, { hut: true, hand: [4.4, 0.235] }); mensch(4.8, 0.29, { rock: true, dir: -1, hand: [4.7, 0.235] });
  form([[4.34, 0.222], [4.72, 0.226], [4.72, 0.256], [4.36, 0.262]]); kreis(4.765, 0.243, 0.024, 0.021); augen(4.765, 0.243, 0.32);
  mensch(4.98, 0.17, { dir: -1 });
  // 5: Schafe springen, am Ende der Reihe steht einer allein
  schaf(5.18); zaun(5.27, 4); schaf(5.38, 0.1); schaf(5.55); baum(5.75, 0.33); mensch(6.02, 0.34, { steif: true });
  g.setTransform(1, 0, 0, 1, 0, 0);
  // Schatten einer Trommel sind nie ganz scharf
  if ('filter' in g) { g.filter = 'blur(1.6px)'; g.drawImage(g.canvas, 0, 0); g.filter = 'none'; }
}

// ---------------------------------------------------------------- Flickendecke

const FLECK = 96, SPALTEN = 20, ZEILEN = 7;
function maleDecke(g: CanvasRenderingContext2D, W: number, H: number): void {
  const r = rng('flickendecke'), farben = ['#2f6f74', '#a8432f', '#c99a3e', '#7a4a26', '#7ea588', '#d8c69e', '#cbbfae', '#b5652d', '#3b4f52', '#8e5a6a'], pick = (): string => farben[Math.floor(r() * farben.length)], q = W / SPALTEN;
  for (let j = 0; j < ZEILEN; j++) for (let i = 0; i < SPALTEN; i++) {
    const x = i * q, y = (j * H) / ZEILEN, h = H / ZEILEN, a = pick(); let c = pick(); if (c === a) c = '#e4d6b2';
    g.save(); g.beginPath(); g.rect(x, y, q, h); g.clip(); g.fillStyle = a; g.fillRect(x, y, q, h); g.fillStyle = g.strokeStyle = c;
    const art = Math.floor(r() * 8);
    if (art === 0) for (let k = 0; k < 6; k++) g.fillRect(x + (k * q) / 6, y, q / 13, h);
    else if (art === 1) { g.globalAlpha = 0.55; for (let k = 0; k < 4; k++) { g.fillRect(x + (k * q) / 4, y, q / 8, h); g.fillRect(x, y + (k * h) / 4, q, h / 8); } }
    else if (art === 2) for (let k = 0; k < 16; k++) { g.beginPath(); g.arc(x + ((k % 4) + (k >> 2) % 2 * 0.5 + 0.25) * q / 4, y + ((k >> 2) + 0.5) * h / 4, q * 0.045, 0, 7); g.fill(); }
    else if (art === 3) { for (const [R, f] of [[0.42, c], [0.3, a], [0.2, '#e4d6b2'], [0.09, c]] as const) { g.fillStyle = f; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + q / 2 + Math.cos(k * 1.047) * q * R * 0.5, y + h / 2 + Math.sin(k * 1.047) * h * R * 0.5, q * R * 0.42, 0, 7); g.fill(); } } }
    else if (art === 4) { g.lineWidth = q * 0.06; for (let k = -1; k < 5; k++) { g.beginPath(); for (let t = 0; t <= 8; t++) g.lineTo(x + (t * q) / 8, y + (k + (t % 2) * 0.5 + 0.5) * h / 4); g.stroke(); } }
    else if (art === 5) { // gestickte Nummer eines Andenkens
      g.fillStyle = '#e8dcbc'; g.fillRect(x + q * 0.1, y + h * 0.28, q * 0.8, h * 0.44); g.fillStyle = '#6a2018'; g.font = `700 ${Math.round(h * 0.3)}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(17 + Math.floor(r() * 396)).padStart(4, '0'), x + q / 2, y + h / 2);
    } else if (art === 6) { g.lineWidth = q * 0.05; for (let k = 1; k < 5; k++) { g.strokeRect(x + q * 0.1 * k, y + h * 0.1 * k, q * (1 - 0.2 * k), h * (1 - 0.2 * k)); } }
    // Gewebe und Abnutzung
    g.globalAlpha = 0.1; g.fillStyle = '#000'; for (let k = 0; k < q; k += 3) g.fillRect(x + k, y, 1, h); for (let k = 0; k < h; k += 3) g.fillRect(x, y + k, q, 1);
    g.globalAlpha = 0.16 + r() * 0.16; g.fillStyle = '#5a4630'; g.fillRect(x, y, q, h);
    g.restore();
    // Naht: dunkle Kante, darüber grobe Stiche
    g.globalAlpha = 0.6; g.strokeStyle = '#1c130d'; g.lineWidth = 3; g.strokeRect(x, y, q, h); g.globalAlpha = 1;
    g.strokeStyle = '#e0cfa0'; g.lineWidth = 2; for (let k = 4; k < q; k += 11) { g.beginPath(); g.moveTo(x + k, y - 5); g.lineTo(x + k + 3, y + 5); g.stroke(); } for (let k = 4; k < h; k += 11) { g.beginPath(); g.moveTo(x - 5, y + k); g.lineTo(x + 5, y + k + 3); g.stroke(); }
  }
}

const glocke = (x: number, z: number, cx: number, cz: number, sx: number, sz: number): number => Math.exp(-(((x - cx) / sx) ** 2) - ((z - cz) / sz) ** 2);
/** Körper unter der Decke. q: quer, l: längs (Kopf bei -0,72, Füße bei 0,85). */
const leib = (q: number, l: number, knie: number): number => 0.22 * glocke(q, l, 0, -0.33, 0.29, 0.34) + 0.2 * glocke(q, l, 0, 0.08, 0.27, 0.27) + 0.12 * glocke(q, l, -0.1 + knie, 0.4, 0.1, 0.4) + 0.11 * glocke(q, l, 0.1 + knie, 0.4, 0.1, 0.4) + 0.22 * glocke(q, l, 0, 0.8, 0.2, 0.13);
/** Aufgerichtet: vom Oberkörper gerutscht, Falten an der Hüfte. */
const sitzend = (q: number, l: number, knie: number): number => 0.13 * glocke(q, l, 0, 0.16, 0.3, 0.12) + 0.12 * glocke(q, l, -0.1 + knie, 0.45, 0.1, 0.36) + 0.11 * glocke(q, l, 0.1 + knie, 0.45, 0.1, 0.36) + 0.21 * glocke(q, l, 0, 0.8, 0.2, 0.12);

interface Punkt { x: number; y: number; z: number; auf: number; atem: number; phase: number; wer: number; u: number; v: number }
/** Netz aus Reihen von Punkten, zwei Normalen (liegend, aufgerichtet). `raus` lässt Felder weg, `kehrt` dreht die Vorderseite um. */
function tuch(rows: Punkt[][], kehrt: boolean, raus: (p: Punkt) => boolean = () => false): THREE.BufferGeometry {
  const n = rows[0].length, flat = rows.flat(), idx: number[] = [];
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    if ([a, b, c, d].some((k) => raus(flat[k]))) continue;
    if (kehrt) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(), nor = (auf: number): THREE.BufferAttribute => { g.setAttribute('position', new THREE.Float32BufferAttribute(flat.flatMap((p) => [p.x, p.y + p.auf * auf, p.z]), 3)); g.deleteAttribute('normal'); g.computeVertexNormals(); return (g.getAttribute('normal') as THREE.BufferAttribute).clone(); };
  g.setIndex(idx);
  const nAuf = nor(1), nZu = nor(0);
  g.setAttribute('normal', nZu); g.setAttribute('aNormAuf', nAuf);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(flat.flatMap((p) => [p.u, p.v]), 2));
  g.setAttribute('aLeib', new THREE.Float32BufferAttribute(flat.flatMap((p) => [p.atem, p.phase, p.wer, p.auf]), 4));
  return g;
}
const falten = (x: number, z: number): number => Math.sin(x * 19 + z * 7) * 0.006 + Math.sin(z * 15 - x * 8) * 0.006 + Math.sin(z * 31 + x * 4) * 0.003;

/** Eine Seite der großen Decke, vom Kinn der Schlafenden bis fast auf den Boden im Gang. */
function deckenSeite(seite: 'w' | 'o'): THREE.BufferGeometry {
  const { von, bis } = seite === 'w' ? SAAL.west : SAAL.ost, NZ = Math.round((bis - von) / 0.068), NL = 25, NF = 7, kinn = -0.52, kante = SAAL.tief - 1.08, r = rng(`decke${seite}`);
  const leiber = SCHLAEFER.map((s, i) => ({ ...s, i, knie: (r() - 0.5) * 0.14, phase: r() * 6 })).filter((s) => s.seite === seite);
  const klein = VERSTECKT[seite].map((z) => ({ z, l: 0.1 + r() * 0.2, phase: r() * 6 }));
  const rows: Punkt[][] = [];
  for (let j = 0; j <= NZ; j++) {
    const z = von + ((bis - von) * j) / NZ, row: Punkt[] = [];
    const nah = leiber.reduce((a, s) => (Math.abs(s.z - z) < Math.abs(a.z - z) ? s : a));
    const q = z - nah.z, zug = 0.05 * (1 - glocke(q, 0, 0, 0, 0.34, 1)); // zwischen zwei Köpfen reicht die Decke höher hinauf
    for (let i = 0; i <= NL + NF; i++) {
      const fall = Math.max(0, i - NL) / NF, l = i <= NL ? kinn - zug * 2 + ((kante - kinn + zug * 2) * i) / NL : kante;
      let y = SAAL.hoch + 0.035 + leib(q, l, nah.knie) + falten(l, z) * 1.6, auf = sitzend(q, l, nah.knie) - leib(q, l, nah.knie), atem = 0.024 * glocke(q, l, 0, -0.25, 0.32, 0.36), phase = nah.phase;
      for (const k of klein) { const h = glocke(z, l, k.z, k.l, 0.2, 0.4); y += 0.17 * h; if (0.02 * h > atem) { atem = 0.02 * h; phase = k.phase; } }
      if (i === 0) y -= 0.02;
      // Im Gang hängt sie in Falten herunter und zieht unten nach außen
      const welle = Math.sin(z * 9 + Math.sin(z * 3.1) * 1.4), unten = 0.07 + 0.05 * Math.sin(z * 2.3 + 1);
      const rund = Math.min(1, fall * 3), aus = 0.05 * Math.sin((rund * PI) / 2) + fall * (0.05 + 0.055 * welle);
      if (fall > 0) { y += (unten - y) * Math.pow(fall, 1.15); auf *= 1 - fall; }
      const ab = 1.08 + l + aus;
      row.push({ x: seite === 'w' ? ab : SAAL.w - ab, y, z, auf, atem, phase, wer: nah.i, u: seite === 'w' ? (z - von) / 6.4 : 0.45 - (z - von) / 6.4, v: (l - kinn + fall * 0.46) / 2.24 });
    }
    rows.push(row);
  }
  return tuch(rows, seite === 'w', seite === 'o' ? (p) => p.z > SAAL.nest.von && SAAL.w - p.x < 1.62 : undefined);
}

/** Decke von Bett 0417: glatt gemacht. Ist etwas darin (uAuf[8]), zeichnet sich ein Körper ab. */
function deckeBett(): THREE.BufferGeometry {
  const rows: Punkt[][] = [], NQ = 22, NL = 26;
  for (let j = 0; j <= NL; j++) {
    const l = -0.42 + (1.42 * j) / NL, row: Punkt[] = [];
    for (let i = 0; i <= NQ; i++) {
      const s = (i / NQ) * 2 - 1, bogen = s * 0.74, q = THREE.MathUtils.clamp(bogen, -0.47, 0.47), hang = Math.max(0, Math.abs(bogen) - 0.45);
      const y = SAAL.hoch + 0.06 + falten(q, l) * 0.35 - hang, voll = hang > 0 ? 0 : 1 - smooth(0.38, 0.45, Math.abs(q));
      row.push({ x: SAAL.bett.x - q - Math.sign(q) * hang * 0.06, y, z: SAAL.bett.z - l, auf: leib(q, l, 0.03) * voll, atem: 0, phase: 0, wer: BETT, u: (s + 1) * 0.12 + 0.3, v: j / NL * 0.64 });
    }
    rows.push(row);
  }
  return tuch(rows, false);
}
const smooth = (a: number, b: number, x: number): number => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Wände mit Gewölbe, eine Handbreit Putz vor der Raumhülle. */
function huelle(): THREE.BufferGeometry {
  const { w, d } = SAAL, e = 0.014, pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const quad = (p: number[][], n: number[][]): void => { const k = pos.length / 3; for (const v of p) pos.push(...v); for (const v of n) nor.push(...v); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  // Ostwand, Westwand mit zwei Türöffnungen
  const A = SAAL.ansatz + 0.04, seiteW = (z0: number, z1: number, y0: number): void => quad([[e, y0, z1], [e, y0, z0], [e, A, z0], [e, A, z1]], Array(4).fill([1, 0, 0]));
  quad([[w - e, 0, 0], [w - e, 0, d], [w - e, A, d], [w - e, A, 0]], Array(4).fill([-1, 0, 0]));
  let z = 0; for (const t of SAAL.tueren) { seiteW(z, t - 0.5, 0); seiteW(t - 0.5, t + 0.5, 2.12); z = t + 0.5; } seiteW(z, d, 0);
  const N = 26, x = (i: number): number => w / 2 - (w / 2) * Math.cos((i / N) * PI), n = (i: number): number[] => { const a = (i / N) * PI, nx = Math.cos(a) / (w / 2), ny = -Math.sin(a) / SAAL.stich, l = Math.hypot(nx, ny); return [nx / l, ny / l, 0]; };
  for (let i = 0; i < N; i++) { const a = x(i), c = x(i + 1); quad([[a, gewoelbe(a), d], [a, gewoelbe(a), 0], [c, gewoelbe(c), 0], [c, gewoelbe(c), d]], [n(i), n(i), n(i + 1), n(i + 1)]);
    quad([[a, 0, e], [c, 0, e], [c, gewoelbe(c), e], [a, gewoelbe(a), e]], Array(4).fill([0, 0, 1])); quad([[c, 0, d - e], [a, 0, d - e], [a, gewoelbe(a), d - e], [c, gewoelbe(c), d - e]], Array(4).fill([0, 0, -1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx);
  return g;
}

/** leer: Die Trommel läuft, aber alle Bilder sind von ihr verschwunden. */
export type SaalZustand = 'schlaf' | 'wach' | 'aus' | 'leer';

registerProp('nachtsaal', (b) => {
  /**
   * Der ganze Schlafsaal: Gewölbe, Liegeflächen, große Decke, Nachtlicht. Ursprung: Raumecke.
   * api: setState(SaalZustand), auf(nr, an) Decke rutscht von Schläfer 0 bis 7, beule(an) etwas kriecht unter der Decke mit,
   * insBett() es läuft zu Bett 0417 und füllt es, bettLeer(), geist('sitzt' | 'geht' | null) Schatten ohne Besitzer, setLevel (Mikro), getLight()
   */
  const L = SAAL.licht, g = b.group;
  const band = typeof document === 'undefined' ? null : lazyTexture(BW, BH, maleBand).texture;
  if (band) { band.wrapS = THREE.RepeatWrapping; band.generateMipmaps = false; band.minFilter = THREE.LinearFilter; band.colorSpace = THREE.NoColorSpace; }
  const flicken = typeof document === 'undefined' ? null : lazyTexture(FLECK * SPALTEN, FLECK * ZEILEN, maleDecke).texture;
  if (flicken) { flicken.wrapS = flicken.wrapT = THREE.RepeatWrapping; flicken.colorSpace = THREE.SRGBColorSpace; flicken.anisotropy = 4; }
  const auf = new Array<number>(9).fill(0), beule = new THREE.Vector3(5.2, 1.2, 0), ruck = new THREE.Vector4(0, 0, 9, 0), ich = new THREE.Vector4(0, 0, 1.72, 0), geist = new THREE.Vector4(SAAL.bett.x, SAAL.geist.z, SAAL.geist.h, 0);
  const u: Uniforms = {
    uBand: { value: band }, uNL: { value: new THREE.Vector3(L.x, L.y, L.z) }, uNO: { value: g.position.clone() }, uDreh: { value: 0 }, uLicht: { value: 1 }, uBlick: { value: 0 }, uBild: { value: 1 }, uIch: { value: ich }, uGeist: { value: geist },
    uAuf: { value: auf }, uZeit: { value: 0 }, uAtem: { value: 1 }, uBeule: { value: beule }, uRuck: { value: ruck },
  };
  const eigene: THREE.Material[] = [], mat = (spec: Record<string, unknown>, art: Parameters<typeof saalMaterial>[3]): THREE.Material => { const m = saalMaterial(b, spec, u, art); eigene.push(m); return m; };
  const putz = mat({ color: 'cream', grime: 1.3, roughness: 0.9 }, 'wand'), diele = mat({ color: 'wood', pattern: 'panel', patternColor: 'black', grime: 2, roughness: 0.7 }, 'boden'), leinen = mat({ color: 'white', grime: 1.4, roughness: 1 }, 'glatt'), eisen = mat({ color: 'clay', grime: 1.7, roughness: 0.5 }, 'glatt'), holz = mat({ color: 'wood', grime: 1.4, roughness: 0.6 }, 'glatt');
  const decke = mat({ color: 'white', ...(flicken ? { map: flicken } : {}), roughness: 1, grime: 0.8, doubleSided: true, patternInObjectSpace: true }, 'decke');
  const netz = (geo: THREE.BufferGeometry, m: THREE.Material, wirft = false): THREE.Mesh => { const q = put(part('netz'), new THREE.Mesh(geo, m)); q.userData.ownGeometry = true; q.castShadow = wirft; q.receiveShadow = true; g.add(q.parent!); return q; };
  const saal = netz(huelle(), putz);
  saal.userData.dispose = () => { for (const m of eigene) m.dispose(); band?.dispose(); flicken?.dispose(); };
  const boden = new THREE.PlaneGeometry(SAAL.w, SAAL.d); boden.rotateX(-PI / 2); boden.translate(SAAL.w / 2, 0.006, SAAL.d / 2); netz(boden, diele);
  // Gurtbögen aus Holz, dazwischen Milchglaskuppeln des Hauslichts
  for (const z of [0.06, 2.45, 6.15, 9.54]) for (let i = 0; i < 22; i++) {
    const f = (k: number): [number, number] => { const x = SAAL.w / 2 - (SAAL.w / 2) * Math.cos((k / 22) * PI); return [x, gewoelbe(x)]; }, [x0, y0] = f(i), [x1, y1] = f(i + 1);
    put(g, rbox(Math.hypot(x1 - x0, y1 - y0) + 0.01, 0.07, 0.11, holz, 0), (x0 + x1) / 2, (y0 + y1) / 2 - 0.02, z, 0, 0, Math.atan2(y1 - y0, x1 - x0));
  }
  for (const z of [1.4, 4.3, 7.9]) { put(g, cyl(0.15, 0.17, 0.05, eisen, 20), 3.2, 2.84, z); put(g, ball(0.12, leinen, 14), 3.2, 2.81, z).scale.y = 0.6; }

  // Liegeflächen: eine Matratze je Seite, ein durchgehendes Kopfgitter
  for (const [seite, { von, bis }] of [['w', SAAL.west], ['o', SAAL.ost]] as const) {
    const m = (x: number): number => (seite === 'w' ? x : SAAL.w - x), len = bis - von, mitte = (von + bis) / 2, X = m(0.07);
    put(g, rbox(SAAL.tief - 0.03, 0.2, len - 0.02, leinen, 0), m(SAAL.tief / 2), SAAL.hoch - 0.1, mitte); put(g, rbox(SAAL.tief - 0.12, 0.33, len - 0.1, holz, 0), m(SAAL.tief / 2 - 0.02), 0.165, mitte);
    stab(g, [X, 1.08, von], [X, 1.08, bis], 0.02, eisen, 0.02, 8); stab(g, [X, 0.92, von], [X, 0.92, bis], 0.01, eisen, 0.01, 6);
    const n = Math.round(len / 0.165); for (let i = 0; i <= n; i++) { const z = von + (len * i) / n; stab(g, [X, 0.5, z], [X, 1.08, z], i % 7 ? 0.007 : 0.018, eisen, i % 7 ? 0.007 : 0.018, i % 7 ? 5 : 8); if (i % 7 === 0) put(g, ball(0.034, eisen, 8), X, 1.11, z); }
    for (const s of SCHLAEFER) if (s.seite === seite) put(g, kissen(0.4, 0.13, 0.7, leinen, { r: 0.05, bauch: 0.022, mulde: 0.035, fein: 4, grob: true }), m(0.36), SAAL.hoch + 0.055, s.z, 0, 0, (seite === 'w' ? -1 : 1) * grad(7));
    netz(deckenSeite(seite), decke, true);
    b.collide(SAAL.tief, len, 0.75, { cx: m(SAAL.tief / 2), cz: mitte });
  }
  // Aufgeschlagene Ecke bei 0416: zurückgerollter Rand
  const wulst = new THREE.CatmullRomCurve3([[6.02, 0.6, 5.86], [5.5, 0.64, 5.84], [5.0, 0.66, 5.9], [4.86, 0.66, 6.1], [4.8, 0.64, 6.5], [4.82, 0.6, 6.93]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const rolle = new THREE.TubeGeometry(wulst, 26, 0.075, 8); { const n = rolle.getAttribute('position').count; rolle.setAttribute('aNormAuf', rolle.getAttribute('normal').clone()); rolle.setAttribute('aLeib', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4)); const uv = rolle.getAttribute('uv'); for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * 0.3, uv.getY(i) * 0.2 + 0.3); }
  netz(rolle, decke, true);
  netz(deckeBett(), decke, true);

  // Das Nachtlicht: gedrechselter Fuß, Trommel aus Papier, oben ein Flügelrad, das die Wärme dreht
  const ms = messing(b), fuss = put(g, new THREE.Group(), L.x, 0, L.z);
  dreh(fuss, [[0, 0], [0.2, 0], [0.2, 0.03], [0.13, 0.06], [0.05, 0.1], [0.035, 0.2], [0.055, 0.3], [0.035, 0.36], [0.03, 0.58], [0.05, 0.64], [0.035, 0.7], [0.16, 0.76], [0.19, 0.78], [0.19, 0.8], [0, 0.8]], holz, 0, 0, 0, 24);
  for (const y of [0.31, 0.645]) dreh(fuss, [[0.054, y - 0.008], [0.062, y], [0.054, y + 0.008]], ms, 0, 0, 0, 20);
  const trommel = put(g, part('trommel'), L.x, 0, L.z);
  const papier = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uBand; uniform float uLicht, uBlick, uBild; varying vec2 vUv;
      void main() { float v = (vUv.y - 0.14) / 0.62; vec4 b = texture2D(uBand, vec2(gl_FrontFacing ? 1.0 - vUv.x : vUv.x, clamp(v, 0.004, 0.996))); float s = step(0.0, v) * step(v, 1.0) * b.r;
        float rand = step(vUv.y, 0.05) + step(0.95, vUv.y); vec2 f = fract(vec2(vUv.x * 26.0, (vUv.y - 0.78) * 7.0)) - 0.5; float stern = step(0.8, vUv.y) * step(length(f), 0.24);
        vec3 c = mix(vec3(0.62, 0.30, 0.09), vec3(0.42, 0.55, 0.48), uBlick * 0.8) * (0.55 + 0.45 * exp(-pow((vUv.y - 0.5) * 2.4, 2.0)));
        c *= mix(1.0, 0.05, max(s * uBild, rand)); c = mix(c, vec3(0.9, 0.75, 0.5), stern * 0.8 + s * b.g * uBlick); gl_FragColor = vec4(c * (0.02 + 0.98 * uLicht), 1.0); }`,
  });
  const zyl = put(trommel, new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 40, 1, true), papier), 0, 1.02, 0); zyl.userData.ownGeometry = true; zyl.userData.dispose = () => papier.dispose();
  for (const y of [0.815, 1.225]) dreh(trommel, [[0.168, y - 0.01], [0.178, y - 0.01], [0.178, y + 0.01], [0.168, y + 0.01], [0.168, y - 0.01]], ms, 0, 0, 0, 32);
  const blech = b.m({ color: 'black', roughness: 0.8, grime: 1.2 } as never), rad = put(trommel, part('fluegelrad'), 0, 1.27, 0); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2, f = put(rad, rbox(0.13, 0.003, 0.055, blech, 0), Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09, 0, -a, 0); f.rotateX(0.55); }
  dreh(rad, [[0, 0.05], [0.012, 0.04], [0.02, 0.015], [0.01, -0.02], [0, -0.03]], blech, 0, 0, 0, 12);
  b.collide(0.36, 0.36, 1.3, { cx: L.x, cz: L.z });

  // ---------------------------------------------------------------- Ablauf
  let zustand: SaalZustand = 'schlaf', bild = 1, tempo = 0.1, licht = 1, blick = 0, atem = 1, laut = 0, kriecht = false, laeuft = false, strecke = 0, voll = 0, naechste = 0, zielX = 5.2, geh: 'sitzt' | 'geht' | null = null, gehT = 0;
  const wunsch = new Array<number>(9).fill(0), cam = new THREE.Vector3(), dir = new THREE.Vector3(), hin = new THREE.Vector3(), rnd = rng(b.id);
  b.onUpdate((dt, t) => {
    b.ctx.camera.getWorldPosition(cam); b.ctx.camera.getWorldDirection(dir); cam.sub(g.position);
    const wach = zustand === 'wach', k = (r: number): number => Math.min(1, dt * r);
    if (zustand === 'leer') bild = 0; else bild += (1 - bild) * k(0.5);
    u.uBild.value = bild;
    tempo += ((zustand === 'schlaf' || zustand === 'leer' ? 0.1 : 0) - tempo) * k(wach ? 5 : 1.2); u.uDreh.value = (u.uDreh.value - (tempo * dt) / (PI * 2)) % 1; trommel.rotation.y = -u.uDreh.value * PI * 2 + PI / 2;
    blick += ((wach ? 1 : 0) - blick) * k(wach ? 7 : 1.5); u.uBlick.value = blick;
    licht += ((zustand === 'aus' ? 0 : 1) - licht) * k(zustand === 'aus' ? 14 : 5); u.uLicht.value = licht * (1 + Math.sin(t * 9.1) * Math.sin(t * 5.3) * 0.05);
    // Laut: Alle halten den Atem an
    atem += ((wach || laut > 0.35 ? 0.08 : 1) - atem) * k(2.5); u.uAtem.value = atem; u.uZeit.value = t % 6000;
    for (let i = 0; i < 9; i++) auf[i] += (wunsch[i] - auf[i]) * k(i === BETT ? 2.2 : 2.6);
    ruck.z += dt; if (laut > 0.4 && ruck.z > 1.6) ruck.set(cam.x, cam.z, 0, 0.06); ruck.w = 0.06 * Math.max(0, 1 - ruck.z / 1.5);
    ich.set(cam.x, cam.z, Math.max(0.7, cam.y + 0.12), cam.x > 0 && cam.x < SAAL.w && cam.z > 0 && cam.z < SAAL.d && cam.y > 0 && cam.y < 2.4 ? 1 : 0);
    // Unter der Decke kriecht etwas mit. Sieht man genau hin, liegt es still und wird flach.
    if (laeuft) {
      strecke += dt; beule.y = Math.min(SAAL.ost.bis - 0.1, beule.y + dt * 3.4); beule.x = 4.72 + Math.sin(beule.y * 5) * 0.1; beule.z += ((beule.y > SAAL.ost.bis - 0.25 ? 0 : 0.24) - beule.z) * k(8);
      if (strecke > 1.9) { laeuft = false; wunsch[BETT] = 1; }
    } else if (kriecht) {
      hin.set(beule.x - cam.x, 0.7 - cam.y, beule.y - cam.z); const d = hin.length(), gesehen = !b.ctx.eyesClosed && hin.dot(dir) / d > 0.93;
      voll += ((gesehen ? 0 : 1) - voll) * k(gesehen ? 0.9 : 3);
      if (!gesehen) {
        naechste -= dt; if (naechste < 0) { naechste = 1.2 + rnd() * 1.6; zielX = 4.6 + rnd() * 0.9; }
        const zz = THREE.MathUtils.clamp(cam.z + 0.15, SAAL.ost.von + 0.3, SAAL.nest.von - 0.25), v = zz - beule.y;
        beule.y += THREE.MathUtils.clamp(v, -1, 1) * k(1.5); beule.x += (zielX - beule.x) * k(1.2);
      }
      beule.z = 0.19 * voll * (1 + 0.12 * Math.sin(t * 7));
    } else beule.z += (0 - beule.z) * k(3);
    // Schatten ohne Besitzer: Er sitzt noch im leeren Bett, steht auf und geht zur Tür
    if (geh) {
      geist.w += (1 - geist.w) * k(6);
      if (geh === 'geht') { gehT += dt; const s = smooth(0, 1.4, gehT), w = smooth(1.5, 5.2, gehT); geist.set(SAAL.bett.x - w * 3.6, SAAL.geist.z + (SAAL.tueren[1] - SAAL.geist.z) * w, SAAL.geist.h + 0.34 * s + Math.abs(Math.sin(gehT * 5)) * 0.03 * (w > 0 && w < 1 ? 1 : 0), 1 - smooth(5.0, 5.6, gehT)); if (gehT > 5.6) geh = null; }
    } else geist.w = 0;
  });
  b.api('setState', ((v: SaalZustand) => { zustand = v; }) as never);
  b.api('auf', ((nr: number, an: boolean) => { if (nr >= 0 && nr < 8) wunsch[nr] = an ? 1 : 0; }) as never);
  b.api('beule', ((an: boolean) => { kriecht = an; }) as never);
  b.api('insBett', (() => { kriecht = false; laeuft = true; strecke = 0; beule.y = Math.min(beule.y, SAAL.nest.von - 1.2); }) as never);
  b.api('bettLeer', (() => { laeuft = kriecht = false; wunsch[BETT] = 0; }) as never);
  b.api('geist', ((v: 'sitzt' | 'geht' | null) => { geh = v; gehT = 0; if (v === 'sitzt') geist.set(SAAL.bett.x, SAAL.geist.z, SAAL.geist.h, 0); }) as never);
  b.api('setLevel', ((v: number) => { laut += (v - laut) * 0.4; }) as never);
  b.api('getLight', (() => licht * (1 - blick * 0.25)) as never);
  b.api('schau', (() => ({ zustand, auf: [...auf], beule: beule.clone(), geist: geist.clone(), ich: ich.clone(), dreh: u.uDreh.value })) as never);
  b.anchor('licht', trommel);
});

registerProp('schlafnest', (b) => {
  /** Verlassener Platz 0416 unter der aufgeschlagenen Decke: Kissen mit Mulde, darauf das Namensschild. Ursprung auf dem Boden, Kopf bei -Z. api: setOn(false) nimmt das Schild weg */
  const g = b.group, laken = b.m({ color: 'white', grime: 1.5, roughness: 1 } as never);
  put(g, kissen(0.7, 0.13, 0.42, laken, { r: 0.05, bauch: 0.022, mulde: 0.05, fein: 5 }), 0, SAAL.hoch + 0.06, -0.7, grad(8));
  put(g, kissen(0.5, 0.04, 0.34, stoff(b, 'coral', 'cream'), { r: 0.018, bauch: 0.008 }), 0.22, SAAL.hoch + 0.02, -0.1, 0, 0.3); // gefaltete Strickjacke
  const schild = put(g, part('schild'), -0.08, SAAL.hoch + 0.03, -0.12, 0.3, -0.2);
  put(schild, rbox(0.2, 0.012, 0.13, stahl(b), 0)); put(schild, b.sign('0416\nMARGIT', { width: 0.185, aspect: 1.6 }), 0, 0.0075, 0, -PI / 2);
  put(schild, rbox(0.035, 0.012, 0.03, stahl(b), 0), 0, 0.004, -0.075);
  // Großzügige Fläche zum Anfassen: der ganze Platz, nicht nur das kleine Schild
  const touch = put(b.group, part('anfassen'), 0, SAAL.hoch + 0.12, 0.05); const flaeche = put(touch, new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 2.0), new THREE.MeshBasicMaterial({ visible: false }))); flaeche.userData.ownGeometry = true;
  b.api('setOn', ((an: boolean) => { schild.visible = an; }) as never);
  useEvent(b, 'bett', b.p('prompt', null as string | null));
});
