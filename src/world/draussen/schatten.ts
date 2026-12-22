import * as THREE from 'three';
import { lazyTexture } from '../build/lazyTexture';
import type { TreeSpec } from '../game/baeume';
import { AUTOS, HOUSES, LAMPS, SONNE, STUDIO, TREES, mulberry } from './plan';

/**
 * Schatten der Kulisse als ein gemaltes Bild auf dem Boden: Das echte Schattenbild reicht nur 14 m um die Kamera.
 * Rot: Schlagschatten der Sonne (am Tag, verschwindet mit den Wolken). Grün: weicher Kontaktschatten unter allem, was steht (immer).
 */
const FLAECHE = { x0: -62, z0: -46, w: 136, d: 96 }, PX = 8;
type P = [number, number];

function huelle(pts: P[]): P[] {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), kreuz = (o: P, a: P, b: P): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const halb = (l: P[]): P[] => { const h: P[] = []; for (const p of l) { while (h.length > 1 && kreuz(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...halb(s), ...halb(s.reverse())];
}
const wurf = (x: number, z: number, y: number): P => [x - (SONNE.x / SONNE.y) * y, z - (SONNE.z / SONNE.y) * y];

const KRONE: Record<TreeSpec['kind'], [y: number, r: number, hoch: number]> = { laub: [4.3, 2.1, 1.6], tanne: [3.2, 1.2, 3], birke: [4.8, 1.1, 1.7], pappel: [8, 1.1, 6] };

function male(g: CanvasRenderingContext2D): void {
  g.fillStyle = '#000'; g.fillRect(0, 0, FLAECHE.w * PX, FLAECHE.d * PX);
  g.setTransform(PX, 0, 0, PX, -FLAECHE.x0 * PX, -FLAECHE.z0 * PX);
  g.globalCompositeOperation = 'lighter';
  const vieleck = (pts: P[]): void => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); };
  const quader = (x0: number, x1: number, z0: number, z1: number, h: number): void => { const e: P[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; vieleck(huelle([...e, ...e.map((p) => wurf(...p, h))])); };
  const rnd = mulberry(5);
  g.fillStyle = '#f00';
  for (const h of HOUSES) {
    const a = h.w / 2 + 0.5, b = h.d / 2 + 0.5, e = (dx: number, dz: number, y: number): P => wurf(h.x + dx, h.z + dz, y), t = h.wallH, f = h.wallH + h.roofH;
    vieleck(huelle([[h.x - h.w / 2, h.z - h.d / 2], [h.x + h.w / 2, h.z - h.d / 2], [h.x + h.w / 2, h.z + h.d / 2], [h.x - h.w / 2, h.z + h.d / 2], e(-a, -b, t), e(a, -b, t), e(a, b, t), e(-a, b, t), ...(h.gable ? [e(0, -b, f), e(0, b, f)] : [e(-a, 0, f), e(a, 0, f)])]));
    if (h.garage) { const s = (h.face === 180 ? -1 : 1) * h.garage, gx = h.x + s * (h.w / 2 + 1.7); quader(gx - 1.7, gx + 1.7, h.z - h.d / 2, h.z + h.d / 2 - 1, 2.5); }
  }
  for (const b of STUDIO) quader(b.x0, b.x1, b.z0, b.z1, b.h);
  for (const t of TREES) {
    if (t.x < FLAECHE.x0 - 5 || t.x > FLAECHE.x0 + FLAECHE.w + 5 || Math.abs(t.z) > 60) continue;
    const [y, r, hoch] = KRONE[t.kind], [ex, ez] = wurf(t.x, t.z, y * t.s);
    g.strokeStyle = '#f00'; g.lineWidth = 0.3 * t.s; g.beginPath(); g.moveTo(t.x, t.z); g.lineTo(ex, ez); g.stroke();
    // Krone aus vielen Flecken: Dazwischen fällt Licht durch
    for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()), u = (rnd() - 0.5) * 2, breit = t.kind === 'tanne' ? 1 - (u + 1) * 0.42 : Math.sqrt(1 - u * u * 0.7), [px, pz] = wurf(t.x + Math.cos(a) * q * r * breit * t.s, t.z + Math.sin(a) * q * r * breit * t.s, (y + u * hoch) * t.s); g.beginPath(); g.arc(px, pz, (0.26 + rnd() * 0.3) * t.s, 0, 7); g.fill(); }
  }
  for (const l of LAMPS) { g.strokeStyle = '#f00'; g.lineWidth = 0.14; const [a, b] = wurf(l.x, l.z, 6.4), [c, d] = wurf(l.x, l.z + l.dir * 2.6, 6.95); g.beginPath(); g.moveTo(l.x, l.z); g.lineTo(a, b); g.lineTo(c, d); g.stroke(); }
  for (const a of AUTOS) { const lang = Math.abs(a.rot) === 90, hw = lang ? 2.1 : 0.82, hd = lang ? 0.82 : 2.1; quader(a.x - hw, a.x + hw, a.z - hd, a.z + hd, a.art === 'bus' ? 1.9 : 1.05); }
  quader(10.75, 12.05, 12.15, 13.45, 3.3); quader(-12.1, -11.1, 12.2, 13.2, 2.35); quader(-5.95, -2.45, 21.3, 22.8, 2.3);
  // Kontaktschatten: Ringe, nach außen schwächer
  const saum = (x0: number, x1: number, z0: number, z1: number, breit: number, stark: number): void => { g.lineJoin = 'round'; for (let i = 1; i <= 7; i++) { g.strokeStyle = `rgba(0,255,0,${stark / 7})`; g.lineWidth = (breit * 2 * i) / 7; g.strokeRect(x0, z0, x1 - x0, z1 - z0); } };
  for (const h of HOUSES) saum(h.x - h.w / 2, h.x + h.w / 2, h.z - h.d / 2, h.z + h.d / 2, 1.3, 0.9);
  for (const b of STUDIO) saum(b.x0, b.x1, b.z0, b.z1, 1.1, 0.7);
  for (const a of AUTOS) { const lang = Math.abs(a.rot) === 90, hw = lang ? 1.75 : 0.45, hd = lang ? 0.45 : 1.75; saum(a.x - hw, a.x + hw, a.z - hd, a.z + hd, 0.75, 1); g.fillStyle = '#0f0'; g.fillRect(a.x - hw, a.z - hd, hw * 2, hd * 2); }
  for (const t of TREES) if (Math.abs(t.z) < 60) for (let i = 1; i <= 5; i++) { g.fillStyle = 'rgba(0,255,0,0.09)'; g.beginPath(); g.arc(t.x, t.z, (KRONE[t.kind][1] * t.s * i) / 5, 0, 7); g.fill(); }
  saum(10.8, 12, 12.2, 13.4, 0.5, 0.9); saum(-12.05, -11.15, 12.25, 13.15, 0.4, 0.8); saum(-5.8, -2.6, 21.5, 22.7, 0.6, 0.8);
  // Im Haus und auf dem Vorplatz gibt es echtes Licht
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000';
  for (const b of STUDIO) g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
  g.fillRect(-1.1, 6.1, 14.4, 5.2);
}

export function schattenMalerei(): { geo: THREE.BufferGeometry; mat: THREE.ShaderMaterial; setzen(sonne: number, kontakt: number): void } {
  const { x0, z0, w, d } = FLAECHE, geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2); geo.translate(x0 + w / 2, 0.022, z0 + d / 2);
  const map = typeof document === 'undefined' ? null : lazyTexture(w * PX, d * PX, male).texture;
  if (map) map.anisotropy = 4;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    uniforms: { tMap: { value: map }, uSonne: { value: 0 }, uKontakt: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tMap; uniform float uSonne, uKontakt; varying vec2 vUv; void main() { vec2 t = texture2D(tMap, vUv).rg; float a = 1.0 - (1.0 - t.r * uSonne) * (1.0 - t.g * uKontakt); if (a < 0.004) discard; gl_FragColor = vec4(0.012, 0.014, 0.03, a); }',
  });
  mat.addEventListener('dispose', () => map?.dispose());
  return { geo, mat, setzen(sonne, kontakt) { mat.uniforms.uSonne.value = sonne; mat.uniforms.uKontakt.value = kontakt; } };
}
