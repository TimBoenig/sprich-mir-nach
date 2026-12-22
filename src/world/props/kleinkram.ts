import * as THREE from 'three';
import { bake, ball, capsule, cyl, part, picture, put, rbox, torus } from '../build/shapes';
import { bildnis, kratzer, landschaft } from '../build/gemalt';
import { bildFlaeche } from '../build/bilder';
import { lazyTexture } from '../build/lazyTexture';
import { buildProp, decayOf, registerProp, watched, wechselBild, type PropBuild } from './registry';
import { schmalGerahmt } from './rahmen';
import { rng, rod } from './rooms2';
import type { PropDef } from '../core/defs';
import { tr } from '../../i18n/lang';

/**
 * Kleinkram für alle Räume: Dinge, die niemand braucht und die das Haus trotzdem bewohnt aussehen lassen.
 * Aufgestellt werden sie in levels/kleinigkeiten.ts, meist gebündelt als `sammlung` (ein Zeichenaufruf je Material).
 */

const deg = THREE.MathUtils.degToRad;
const PI2 = Math.PI * 2;

/** Ein Gegenstand in einer Sammlung. tilt kippt ihn (Grad um X und Z), für Umgefallenes. */
export type Item = PropDef & { tilt?: [number, number] };

registerProp('sammlung', (b) => {
  /** Viele kleine Requisiten als eine. params.items: Item[] in Raumkoordinaten. Nur für Dinge ohne eigene Bedienung. */
  const at = b.group.position;
  for (const item of b.p<Item[]>('items', [])) {
    const sub = buildProp(item, b.roomId, at.x, at.z, b.ctx, at.y);
    sub.group.position.sub(at);
    if (item.tilt) { sub.group.rotation.x = deg(item.tilt[0]); sub.group.rotation.z = deg(item.tilt[1]); }
    b.group.add(sub.group);
    b.inst.colliders.push(...sub.colliders);
    b.inst.updaters.push(...sub.updaters);
  }
});

/** Durchsichtiges Bild auf einer Fläche (Abdruck, Fleck, Kreide). Nimmt das Raumlicht an. Zufall nur aus `r`, sonst ändert sich das Bild beim Neumalen. */
export function decal(b: PropBuild, w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number, r: () => number) => void, px = 512): THREE.Object3D {
  const holder = new THREE.Group();
  if (typeof document === 'undefined') return holder;
  const map = lazyTexture(w >= h ? px : Math.round((px * w) / h), w >= h ? Math.round((px * h) / w) : px, (g, W, H) => draw(g, W, H, rng(b.id))).texture;
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = b.ctx.style.materials.make({ color: 'white', map, opacity: 0.98, grime: 0 } as never);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.name = 'label';
  mesh.receiveShadow = true;
  mesh.userData.dispose = () => { map.dispose(); mat.dispose(); mesh.geometry.dispose(); };
  holder.add(mesh);
  return holder;
}

const paper = (b: PropBuild) => b.m({ color: 'paper', grime: 0.4 });
const dark = (b: PropBuild) => b.m({ color: 'black', roughness: 0.5 } as never);
const brass = (b: PropBuild) => b.m({ color: 'sun', roughness: 0.3, metalness: 0.7 } as never);

// ---------------------------------------------------------------- Büro und Empfang

registerProp('schreibmaschine', (b) => {
  const c = b.m({ color: b.p('color', 'petrol'), roughness: 0.4 } as never), k = b.m({ color: 'cream', roughness: 0.4 } as never);
  put(b.group, rbox(0.36, 0.06, 0.34, c), 0, 0.03, 0); put(b.group, rbox(0.36, 0.09, 0.16, c), 0, 0.1, -0.08);
  put(b.group, cyl(0.025, 0.025, 0.42, dark(b), 12), 0, 0.165, -0.1, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) put(b.group, cyl(0.032, 0.032, 0.025, dark(b), 12), s * 0.215, 0.165, -0.1, 0, 0, Math.PI / 2);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 10; i++) put(b.group, rbox(0.022, 0.014, 0.02, k, 0), -0.135 + i * 0.03 + (r % 2) * 0.008, 0.068 + (3 - r) * 0.008, 0.06 + r * 0.03);
  put(b.group, rbox(0.21, 0.2, 0.002, paper(b), 0), 0, 0.26, -0.125, deg(-12));
  for (let i = 0; i < 5; i++) put(b.group, rbox(0.15, 0.004, 0.001, dark(b), 0), 0, 0.31 - i * 0.022, -0.134 + (0.31 - i * 0.022 - 0.26) * -0.2 + 0.012, deg(-12));
});

registerProp('papiere', (b) => {
  // Lose Blätter. params: n, spread
  const r = rng(b.id), n = b.p('n', 5), s = b.p('spread', 0.12);
  for (let i = 0; i < n; i++) {
    const g = put(b.group, new THREE.Group(), (r() - 0.5) * s * 2, 0.002 + i * 0.0025, (r() - 0.5) * s * 2, 0, (r() - 0.5) * (0.4 + s * 5), 0);
    put(g, rbox(0.21, 0.002, 0.297, paper(b), 0));
    if (i === n - 1 || s > 0.3) for (let k = 0; k < 7; k++) put(g, rbox(0.1 + r() * 0.06, 0.0006, 0.004, dark(b), 0), -0.01, 0.0014, -0.11 + k * 0.03);
  }
});

registerProp('stempel', (b) => {
  put(b.group, cyl(0.05, 0.06, 0.015, dark(b), 14), 0, 0.008, 0); put(b.group, cyl(0.006, 0.006, 0.17, b.m('metal'), 6), 0, 0.09, 0); put(b.group, torus(0.05, 0.004, b.m('metal')), 0, 0.15, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI2; put(b.group, cyl(0.01, 0.012, 0.06, b.m('wood'), 8), Math.cos(a) * 0.055, 0.11, Math.sin(a) * 0.055); put(b.group, rbox(0.03, 0.012, 0.016, b.m({ color: 'coral' }), 0), Math.cos(a) * 0.055, 0.075, Math.sin(a) * 0.055, 0, -a, 0); }
});

registerProp('schreibtischlampe', (b) => {
  const c = b.m({ color: b.p('color', 'orange'), roughness: 0.35 } as never), m = b.m('metal');
  put(b.group, cyl(0.08, 0.09, 0.025, c, 18), 0, 0.0125, 0);
  rod(b.group, [0, 0.02, 0], [0, 0.26, -0.08], 0.008, m); rod(b.group, [0, 0.26, -0.08], [0, 0.42, 0.08], 0.008, m);
  put(b.group, cyl(0.03, 0.085, 0.12, c, 18), 0, 0.4, 0.12, deg(-35)); put(b.group, ball(0.028, b.glow('cream', 1.4), 10), 0, 0.37, 0.135);
});

registerProp('postfaecher', (b) => {
  // Fächer für die Nummern, in einigen steckt noch Post. params: w, h
  const w = b.p('w', 1.0), h = b.p('h', 0.7), d = 0.2, r = rng(b.id), wood = b.m('wood'), nx = Math.round(w / 0.125), ny = Math.round(h / 0.14);
  put(b.group, rbox(w, h, 0.015, wood, 0), 0, 0, 0.008);
  for (let i = 0; i <= nx; i++) put(b.group, rbox(0.012, h + 0.012, d, wood, 0), -w / 2 + (i * w) / nx, 0, d / 2);
  for (let j = 0; j <= ny; j++) put(b.group, rbox(w, 0.012, d, wood, 0), 0, -h / 2 + (j * h) / ny, d / 2);
  const cols = ['paper', 'cream', 'sky', 'coral', 'white'];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = -w / 2 + ((i + 0.5) * w) / nx, y = -h / 2 + (j * h) / ny;
    put(b.group, rbox(0.045, 0.014, 0.003, brass(b), 0), x, y + 0.006, d + 0.002);
    for (let k = Math.floor(r() * 3.2); k > 0; k--) put(b.group, rbox(0.004, 0.08 + r() * 0.03, 0.15, b.m({ color: cols[Math.floor(r() * 5)] }), 0), x - 0.03 + k * 0.018, y + 0.055, d / 2 + 0.02, 0, 0, deg(-8 + r() * 5));
  }
});

registerProp('goldplatte', (b) => {
  const w = 0.4;
  put(b.group, rbox(w, 0.5, 0.03, dark(b), 0.004), 0, 0, 0.015); put(b.group, rbox(w - 0.05, 0.45, 0.004, b.m({ color: b.p('color', 'petrol'), roughness: 1 } as never), 0), 0, 0, 0.032);
  put(b.group, cyl(0.15, 0.15, 0.006, brass(b), 36), 0, 0.05, 0.037, Math.PI / 2);
  for (const q of [0.135, 0.115, 0.095, 0.075]) put(b.group, torus(q, 0.0012, b.m({ color: 'brown', roughness: 0.3 } as never)), 0, 0.05, 0.0405);
  put(b.group, cyl(0.05, 0.05, 0.007, b.m({ color: 'coral' }), 20), 0, 0.05, 0.0375, Math.PI / 2); put(b.group, cyl(0.007, 0.007, 0.009, dark(b), 8), 0, 0.05, 0.038, Math.PI / 2);
  put(b.group, b.sign(b.p('text', tr('Für 100 Stimmen')), { width: 0.24, aspect: 4.5 }), 0, -0.175, 0.036);
});

const GRUPPEN = ['technik', 'ausflug', 'chor', 'weihnacht'];

registerProp('foto', (b) => {
  /** Gerahmtes Foto. params: w, art ('gruppe' | 'bildnis' | 'landschaft'), mode ('heil' | 'leer' | 'zerkratzt'), nr, stand (steht auf einem Tisch), bild (Verweis aus build/bilder.ts, sonst aus art und nr) */
  const w = b.p('w', 0.34), h = w * b.p('ratio', 0.75), art = b.p<string>('art', 'gruppe'), mode = b.p<'heil' | 'leer' | 'zerkratzt'>('mode', 'heil'), nr = b.p('nr', 7);
  const g = put(b.group, new THREE.Group(), 0, b.p('stand', false) ? h / 2 + 0.02 : 0, 0, b.p('stand', false) ? deg(-12) : 0, 0, deg(b.p('schief', 0)));
  put(g, rbox(w + 0.01, h + 0.01, 0.022, b.m(b.p('frame', 'wood')), 0), 0, 0, 0.011); schmalGerahmt(g, w, h, b.m(b.p('frame', 'wood')));
  put(g, rbox(w + 0.02, h + 0.02, 0.003, paper(b), 0), 0, 0, 0.0235);
  // Feld 8 des Gästebogens bleibt frei (Postbote mit Horn auf der Mütze)
  const ref = b.p('bild', art === 'landschaft' ? 'landschaft' : art === 'bildnis' ? `${mode === 'leer' ? 'gaeste_leer' : 'gaeste'}:${nr % 8}` : GRUPPEN[nr % GRUPPEN.length]);
  const flaeche = put(g, bildFlaeche(w - 0.02, h - 0.02, ref, (c, W, H) => {
    if (art === 'landschaft') { landschaft(c, W, H, nr); return; }
    if (art === 'bildnis') { bildnis(c, 0, 0, W, H, nr, mode); return; }
    c.fillStyle = '#8b7a5c'; c.fillRect(0, 0, W, H);
    const n = 5;
    for (let row = 0; row < 2; row++) for (let i = 0; i < n + row; i++) bildnis(c, (W / (n + row)) * (i - 0.12), H * (row ? 0.34 : 0.05), (W / (n + row)) * 1.25, H * 0.72, nr * 13 + row * 7 + i, mode === 'leer' && (row * n + i) % 9 === nr % 9 ? 'heil' : mode, false);
  }, { darueber: mode !== 'zerkratzt' ? undefined : art === 'bildnis' ? (c, W, H) => kratzer(c, W * 0.5, H * 0.4, W * 0.2, H * 0.22)
    : (c, W, H) => { for (let i = 0; i < 6; i++) kratzer(c, W * (0.12 + i * 0.15), H * (i % 2 ? 0.28 : 0.55), W * 0.06, H * 0.12); } }), 0, 0, 0.0255);
  wechselBild(b, flaeche, ref);
});

registerProp('pinnwand', (b) => {
  const w = b.p('w', 0.9), h = b.p('h', 0.6), r = rng(b.id), cols = ['paper', 'white', 'sun', 'sky', 'coral', 'mint'];
  put(b.group, rbox(w, h, 0.025, b.m('wood'), 0), 0, 0, 0.0125); put(b.group, rbox(w - 0.05, h - 0.05, 0.006, b.m({ color: 'wood', pattern: 'carpet', roughness: 1 } as never), 0), 0, 0, 0.026);
  for (let i = 0; i < Math.round(w * 11); i++) {
    const pw = 0.08 + r() * 0.09, ph = 0.07 + r() * 0.1, x = (r() - 0.5) * (w - 0.2), y = (r() - 0.5) * (h - 0.2), g = put(b.group, new THREE.Group(), x, y, 0.03 + i * 0.0006, 0, 0, (r() - 0.5) * 0.35);
    put(g, rbox(pw, ph, 0.0012, b.m({ color: cols[Math.floor(r() * 6)] }), 0));
    for (let k = 1; k < 5; k++) put(g, rbox(pw * (0.5 + r() * 0.25), 0.003, 0.0006, dark(b), 0), 0, ph / 2 - (k * ph) / 5.5, 0.001);
    put(g, ball(0.007, b.m({ color: 'coral', roughness: 0.3 } as never), 8), 0, ph / 2 - 0.012, 0.004);
  }
  if (b.p('text', '')) put(b.group, b.sign(b.p('text', ''), { width: 0.3, aspect: 1.5 }), 0, 0, 0.041, 0, 0, deg(-3));
});

registerProp('stempeluhr', (b) => {
  const m = b.m({ color: 'petrol', roughness: 0.4 } as never), r = rng(b.id);
  put(b.group, rbox(0.3, 0.42, 0.16, m), 0, 0, 0.08); put(b.group, cyl(0.1, 0.1, 0.01, paper(b), 24), 0, 0.08, 0.163, Math.PI / 2); rod(b.group, [0, 0.08, 0.17], [0.03, 0.13, 0.17], 0.004, dark(b)); rod(b.group, [0, 0.08, 0.17], [-0.01, 0.01, 0.17], 0.003, dark(b));
  put(b.group, rbox(0.12, 0.012, 0.02, dark(b), 0), 0, -0.1, 0.162);
  put(b.group, rbox(0.3, 0.46, 0.05, b.m('wood'), 0), 0.38, 0, 0.025);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 2; i++) if (r() > 0.25) put(b.group, rbox(0.11, 0.075, 0.003, b.m({ color: r() > 0.3 ? 'paper' : 'sun' }), 0), 0.315 + i * 0.13, 0.18 - j * 0.07, 0.053 + (5 - j) * 0.001, deg(-6));
});

registerProp('schirmstaender', (b) => {
  const r = rng(b.id), cols = ['cloth', 'petrol', 'coral', 'brown'];
  put(b.group, cyl(0.12, 0.1, 0.46, b.m({ color: 'brown', roughness: 0.4 } as never), 16), 0, 0.23, 0); put(b.group, cyl(0.105, 0.105, 0.01, dark(b), 14), 0, 0.458, 0);
  for (let i = 0; i < 4; i++) { const a = r() * 6, g = put(b.group, new THREE.Group(), Math.cos(a) * 0.045, 0.1, Math.sin(a) * 0.045, Math.sin(a) * 0.13, 0, -Math.cos(a) * 0.13); put(g, cyl(0.03, 0.012, 0.6, b.m({ color: cols[i], roughness: 0.9 } as never), 9), 0, 0.38, 0); put(g, cyl(0.007, 0.007, 0.14, b.m('wood'), 6), 0, 0.74, 0); put(g, new THREE.Mesh(HOOK, b.m('wood')), 0.03, 0.81, 0); }
});
const HOOK = new THREE.TorusGeometry(0.03, 0.008, 6, 10, Math.PI);

registerProp('mantelleiste', (b) => {
  // Hakenleiste mit Mänteln, Hüten, Taschen. params: w, n
  const w = b.p('w', 1.2), n = b.p('n', 4), r = rng(b.id), cols = ['brown', 'petrol', 'cloth', 'clay', 'orange', 'lilac'];
  put(b.group, rbox(w, 0.12, 0.025, b.m('wood'), 0), 0, 0, 0.013); put(b.group, rbox(w, 0.025, 0.22, b.m('wood'), 0), 0, 0.16, 0.11);
  for (let i = 0; i < Math.round(w / 0.2); i++) rod(b.group, [-w / 2 + 0.1 + i * 0.2, 0, 0.02], [-w / 2 + 0.1 + i * 0.2, 0.02, 0.08], 0.008, brass(b));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n, c = b.m({ color: cols[Math.floor(r() * 6)], pattern: 'carpet', roughness: 1, patternInObjectSpace: true } as never), len = 0.75 + r() * 0.3;
    // Mantel: schmale Schultern, unten Falten
    put(b.group, new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.2, len, 14, 1), c), x, -len / 2 + 0.03, 0.1).scale.z = 0.42;
    for (const s of [-1, 1]) put(b.group, capsule(0.042, len * 0.55, c), x + s * 0.14, -len * 0.42, 0.11, 0, 0, s * 0.13);
    for (let k = 0; k < 4; k++) put(b.group, ball(0.011, dark(b), 6), x + 0.012, -0.18 - k * 0.13, 0.15 + k * 0.012);
  }
  for (let i = 0; i < 2; i++) { const x = -w / 4 + i * (w / 2.2), c = b.m({ color: cols[Math.floor(r() * 4)], roughness: 1 } as never); put(b.group, cyl(0.15, 0.15, 0.012, c, 20), x, 0.18, 0.12); put(b.group, cyl(0.075, 0.09, 0.1, c, 16), x, 0.23, 0.12); put(b.group, cyl(0.091, 0.092, 0.022, dark(b), 16), x, 0.2, 0.12); }
});

registerProp('zeitungsstaender', (b) => {
  const r = rng(b.id), cols = ['coral', 'sun', 'sky', 'mint', 'cream', 'lilac'], m = b.m('metal');
  for (const s of [-1, 1]) { rod(b.group, [s * 0.24, 0, 0.12], [s * 0.24, 0.62, -0.08], 0.009, m); rod(b.group, [s * 0.24, 0, -0.14], [s * 0.24, 0.5, -0.04], 0.009, m); }
  for (let k = 0; k < 3; k++) { const y = 0.12 + k * 0.17, z = 0.1 - k * 0.055; rod(b.group, [-0.24, y, z + 0.03], [0.24, y, z + 0.03], 0.006, m); for (let i = 0; i < 2; i++) for (let q = 0; q < 2; q++) { const x = -0.12 + i * 0.24 + r() * 0.02, g = put(b.group, new THREE.Group(), x, y + 0.1, z + q * 0.01, deg(-18)); put(g, rbox(0.2, 0.26, 0.006, b.m({ color: cols[Math.floor(r() * 6)], roughness: 0.4 } as never), 0)); put(g, rbox(0.17, 0.035, 0.002, b.m({ color: cols[Math.floor(r() * 6)] }), 0), 0, 0.095, 0.004); put(g, ball(0.045, b.m({ color: 'clay' }), 10), 0, 0.02, 0.003).scale.z = 0.08; } }
});

registerProp('gardine', (b) => {
  // Zwei Schals neben einem Fenster. Die Raumseite ist +Z, Ursprung am Boden in der Fenstermitte. params: w, h, color
  const w = b.p('w', 1.8), h = b.p('h', 2.35), m = b.m({ color: b.p('color', 'orange'), pattern: 'stripes', patternColor: b.p('stripe', 'brown'), patternScale: 0.4, roughness: 1, doubleSided: true, patternInObjectSpace: true } as never);
  rod(b.group, [-w / 2 - 0.28, h + 0.02, 0.09], [w / 2 + 0.28, h + 0.02, 0.09], 0.013, brass(b));
  for (const s of [-1, 1]) {
    put(b.group, ball(0.028, brass(b), 10), s * (w / 2 + 0.29), h + 0.02, 0.09);
    const g = put(b.group, part('schal'), s * (w / 2 + 0.1), 0, 0.09), geo = new THREE.PlaneGeometry(0.34, h - 0.12, 26, 8), p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.34 + 0.5, v = p.getY(i) / (h - 0.12) + 0.5; p.setXYZ(i, p.getX(i) * (0.82 + 0.25 * (1 - v)), p.getY(i) + h / 2 + 0.05, Math.sin(u * PI2 * 4 + s) * 0.032 * (0.7 + 0.6 * (1 - v))); }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.ownGeometry = true; g.add(mesh);
    // Im heilen Haus ein Luftzug. Später atmet der Stoff, obwohl das Fenster zu ist.
    b.onUpdate((_dt, t) => { const d = decayOf(b); g.rotation.x = Math.sin(t * (0.6 + d * 0.5) + s) * (0.004 + d * 0.018); g.scale.x = 1 + Math.sin(t * 1.1) * d * 0.05; });
  }
});

registerProp('jalousie', (b) => {
  // params: w, h, tilt, kaputt
  const w = b.p('w', 1.6), h = b.p('h', 1.2), r = rng(b.id), m = b.m({ color: b.p('color', 'cream'), roughness: 0.45 } as never), n = Math.round(h / 0.045), bad = b.p('kaputt', false);
  put(b.group, rbox(w, 0.05, 0.05, m, 0), 0, 0, 0.03);
  for (let i = 1; i < n; i++) { const off = bad && r() < 0.2; put(b.group, rbox(w, 0.003, 0.04, m, 0), 0, -i * 0.045 - (off ? 0.02 : 0), 0.03, deg(b.p('tilt', 28)), 0, off ? (r() - 0.5) * 0.12 : 0); }
  for (const s of [-0.35, 0.35]) rod(b.group, [s * w, 0, 0.03], [s * w, -h, 0.03], 0.002, m, 4);
});

registerProp('muenztelefon', (b) => {
  const m = b.m({ color: 'sun', roughness: 0.35 } as never), k = dark(b), met = b.m('metal');
  put(b.group, rbox(0.5, 0.75, 0.02, b.m('wood'), 0), 0, 0.02, 0.01); for (const s of [-1, 1]) put(b.group, rbox(0.02, 0.6, 0.3, b.m({ color: 'orange', roughness: 0.4 } as never), 0), s * 0.25, 0.08, 0.15); put(b.group, rbox(0.52, 0.02, 0.3, b.m({ color: 'orange', roughness: 0.4 } as never), 0), 0, 0.39, 0.15);
  put(b.group, rbox(0.26, 0.42, 0.14, m), 0.03, 0.08, 0.09); put(b.group, cyl(0.065, 0.065, 0.012, k, 22), 0.05, 0.06, 0.166, Math.PI / 2); for (let i = 0; i < 10; i++) { const a = i * 0.5 + 0.3; put(b.group, cyl(0.009, 0.009, 0.016, paper(b), 8), 0.05 + Math.cos(a) * 0.045, 0.06 + Math.sin(a) * 0.045, 0.166, Math.PI / 2); }
  put(b.group, rbox(0.09, 0.012, 0.02, met, 0), 0.06, 0.22, 0.165); put(b.group, rbox(0.07, 0.05, 0.02, met, 0), 0.06, -0.08, 0.165);
  put(b.group, capsule(0.022, 0.18, k), -0.15, 0.1, 0.12); for (const y of [0.2, 0]) put(b.group, cyl(0.032, 0.028, 0.035, k, 12), -0.15, y, 0.15, Math.PI / 2);
  for (let i = 0; i < 9; i++) put(b.group, torus(0.018, 0.004, k), -0.15 + i * 0.012, -0.05 - Math.sin((i / 8) * Math.PI) * 0.14, 0.12, 0, Math.PI / 2, 0);
  put(b.group, rbox(0.3, 0.02, 0.2, b.m('wood'), 0), 0, -0.34, 0.1); put(b.group, rbox(0.18, 0.035, 0.14, b.m({ color: 'coral' }), 0), 0.02, -0.31, 0.1, 0, 0.2, 0);
});

registerProp('wasserspender', (b) => {
  const m = b.m({ color: 'cream', roughness: 0.4 } as never), gl = b.m('glass');
  put(b.group, rbox(0.3, 0.95, 0.3, m), 0, 0.475, 0); put(b.group, rbox(0.2, 0.16, 0.02, dark(b), 0), 0, 0.76, 0.145);
  for (const [s, c] of [[-1, 'sky'], [1, 'coral']] as const) put(b.group, rbox(0.03, 0.03, 0.05, b.m({ color: c }), 0), s * 0.045, 0.81, 0.17);
  put(b.group, cyl(0.13, 0.13, 0.3, gl, 20), 0, 1.16, 0); put(b.group, cyl(0.1, 0.13, 0.05, gl, 20), 0, 1.33, 0); put(b.group, cyl(0.125, 0.125, 0.2, b.m({ color: 'sky', opacity: 0.45, roughness: 0.1 } as never), 20), 0, 1.1, 0);
  put(b.group, cyl(0.03, 0.03, 0.25, paper(b), 10), 0.18, 0.78, 0.05); b.collide(0.32, 0.32, 1.35);
});

registerProp('bandwagen', (b) => {
  // Rollwagen mit Bandspulen und Kartons
  const m = b.m('metal'), r = rng(b.id), cols = ['orange', 'cream', 'petrol', 'brown'];
  for (const y of [0.2, 0.75]) { put(b.group, rbox(0.72, 0.02, 0.36, m, 0), 0, y, 0); for (const s of [-1, 1]) rod(b.group, [-0.36, y + 0.05, s * 0.18], [0.36, y + 0.05, s * 0.18], 0.006, m); }
  for (const x of [-0.35, 0.35]) for (const z of [-0.17, 0.17]) { rod(b.group, [x, 0.06, z], [x, x < 0 ? 0.95 : 0.8, z], 0.01, m); put(b.group, cyl(0.04, 0.04, 0.02, dark(b), 12), x, 0.04, z, Math.PI / 2); }
  rod(b.group, [-0.35, 0.95, -0.17], [-0.35, 0.95, 0.17], 0.01, m);
  for (let i = 0; i < 8; i++) put(b.group, rbox(0.032, 0.27, 0.27, b.m({ color: cols[Math.floor(r() * 4)] }), 0), -0.28 + i * 0.045, 0.35, 0, 0, 0, i === 7 ? -0.2 : 0);
  for (let i = 0; i < 3; i++) { const x = -0.16 + i * 0.17, y = 0.775 + (i === 1 ? 0.0 : 0); put(b.group, cyl(0.13, 0.13, 0.006, m, 24), x, y, (i % 2) * 0.05); put(b.group, cyl(0.1, 0.1, 0.02, b.m({ color: 'brown', roughness: 0.25 } as never), 24), x, y + 0.013, (i % 2) * 0.05); put(b.group, cyl(0.13, 0.13, 0.006, m, 24), x, y + 0.026, (i % 2) * 0.05); }
  b.collide(0.76, 0.4, 0.95);
});

registerProp('kabeltrasse', (b) => {
  // Offene Kabelbahn unter der Decke, entlang X. Ursprung an der Decke. params: len, haengt (lose Schlaufen)
  const len = b.p('len', 6), m = b.m('metal'), r = rng(b.id), cols = ['black', 'cloth', 'petrol', 'coral', 'cream'];
  for (const s of [-1, 1]) put(b.group, rbox(len, 0.05, 0.008, m, 0), 0, -0.13, s * 0.12);
  for (let x = -len / 2 + 0.15; x < len / 2; x += 0.3) put(b.group, rbox(0.02, 0.006, 0.24, m, 0), x, -0.15, 0);
  for (let x = -len / 2 + 0.4; x < len / 2; x += 1.5) for (const s of [-1, 1]) rod(b.group, [x, 0, s * 0.12], [x, -0.13, s * 0.12], 0.005, m, 5);
  for (let i = 0; i < 6; i++) put(b.group, cyl(0.011, 0.011, len, b.m({ color: cols[i % 5] }), 6), 0, -0.135 + (i % 2) * 0.012, -0.085 + i * 0.034, 0, 0, Math.PI / 2);
  for (let i = 0; i < b.p('haengt', 0); i++) { const x = (r() - 0.5) * (len - 1), w = 0.3 + r() * 0.5, dep = 0.25 + r() * 0.45; tube(b, [[x - w / 2, -0.14, 0.1], [x - w * 0.3, -0.14 - dep * 0.8, 0.12], [x + w * 0.1, -0.14 - dep, 0.1], [x + w / 2, -0.14, 0.1]], 0.009, b.m({ color: cols[i % 3] })); }
});

function tube(b: PropBuild, pts: [number, number, number][], r: number, mat: THREE.Material, seg = 24): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 5), mat);
  m.castShadow = m.receiveShadow = true;
  b.group.add(m);
  return m;
}

registerProp('deckenloch', (b) => {
  // Fehlende Deckenplatte: schwarzes Loch, die Platte hängt an einer Kante, Kabel und Dämmung quellen heraus
  const r = rng(b.id), s = 0.58;
  put(b.group, rbox(s, 0.004, s, b.m({ color: 'black', grime: 0, roughness: 1 } as never), 0), 0, -0.003, 0);
  for (const [x, z, w, d] of [[0, s / 2, s, 0.015], [0, -s / 2, s, 0.015], [s / 2, 0, 0.015, s], [-s / 2, 0, 0.015, s]]) put(b.group, rbox(w, 0.02, d, b.m('metal'), 0), x, -0.008, z);
  if (b.p('platte', true)) { const g = put(b.group, new THREE.Group(), -s / 2, -0.01, 0, 0, 0, deg(-68)); put(g, rbox(s, 0.02, s * 0.96, b.m('ceiling'), 0), s / 2, 0, 0); }
  for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 0.3, z = (r() - 0.5) * 0.3, l = 0.2 + r() * 0.7; tube(b, [[x, 0, z], [x + 0.03, -l * 0.5, z + 0.05], [x - 0.04 + r() * 0.1, -l, z]], 0.007, b.m({ color: i % 2 ? 'black' : 'coral' }), 10); }
  for (let i = 0; i < 5; i++) put(b.group, ball(0.06 + r() * 0.04, b.m({ color: 'sun', pattern: 'carpet', roughness: 1 } as never), 7), (r() - 0.5) * 0.4, -0.03, 0.2 + r() * 0.06).scale.y = 0.5;
});

// ---------------------------------------------------------------- Kinderecke

registerProp('bauklotz', (b) => {
  /**
   * Buchstabenklötze. params: text, texte (weitere Wörter, eines je Verfallsstufe). Sie liegen neu, wenn man wegsieht.
   */
  const words = [b.p('text', 'SONNI'), ...b.p<string[]>('texte', [])], n = Math.max(...words.map((w) => w.length)), r = rng(b.id), s = 0.085;
  const cols = ['sun', 'coral', 'sky', 'mint', 'orange'], signs: THREE.Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const g = put(b.group, part(`klotz${i}`), (i - (n - 1) / 2) * (s + 0.018), s / 2, (r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.25, 0);
    put(g, rbox(s, s, s, b.m({ color: cols[i % 5], roughness: 0.5 } as never), 0.02));
    signs.push(put(g, b.sign(words[0][i] ?? '', { width: s * 0.78, aspect: 1, font: '"Alfa Slab One", Georgia, serif' }), 0, 0, s / 2 + 0.001));
  }
  let shown = 0, away = 0;
  b.onUpdate((dt) => {
    const d = decayOf(b), want = words.length < 2 ? 0 : d < 0.12 ? 0 : Math.min(words.length - 1, 1 + Math.floor(((d - 0.12) / 0.88) * (words.length - 1)));
    away = watched(b) ? 0 : away + dt;
    if (want === shown || away < 1.2) return;
    shown = want;
    signs.forEach((m, i) => { const c = words[shown][i]; m.parent!.visible = c !== undefined; m.userData.setText(c ?? ''); m.parent!.rotation.y = (r() - 0.5) * (0.25 + d); });
  });
});

registerProp('teddy', (b) => {
  // Sitzt da. Sein Kopf ist dem Spieler zugewandt, sobald dieser wieder hinsieht (erst ab Verfall 0,15).
  const fur = b.m({ color: b.p('color', 'wood'), pattern: 'carpet', roughness: 1, patternInObjectSpace: true } as never), light = b.m({ color: 'clay', pattern: 'carpet', roughness: 1 } as never), k = b.m({ color: 'black', roughness: 0.15 } as never);
  put(b.group, ball(0.1, fur, 16), 0, 0.1, 0).scale.set(1, 1.15, 0.9); put(b.group, ball(0.068, light, 14), 0, 0.1, 0.04).scale.set(1, 1.15, 0.8);
  for (const s of [-1, 1]) { put(b.group, capsule(0.034, 0.08, fur), s * 0.07, 0.035, 0.09, Math.PI / 2 - 0.1, 0, s * -0.35); put(b.group, ball(0.036, light, 12), s * 0.095, 0.045, 0.15).scale.z = 0.4; put(b.group, capsule(0.028, 0.08, fur), s * 0.105, 0.13, 0.03, -0.5, 0, s * 0.55); }
  const head = put(b.group, part('kopf'), 0, 0.27, 0.005);
  put(head, ball(0.078, fur, 16)); put(head, ball(0.036, light, 12), 0, -0.018, 0.06); put(head, ball(0.012, k, 8), 0, -0.005, 0.094);
  for (const s of [-1, 1]) { put(head, ball(0.03, fur, 12), s * 0.058, 0.06, 0).scale.z = 0.5; if (!(b.p('einauge', false) && s > 0)) put(head, ball(0.011, k, 10), s * 0.029, 0.014, 0.068); }
  if (b.p('einauge', false)) rod(head, [0.029, 0.014, 0.07], [0.034, -0.03, 0.085], 0.0015, k, 4);
  bake(head);
  let away = 0;
  b.onUpdate((dt) => {
    away = watched(b) ? 0 : away + dt;
    if (away < 0.8 || decayOf(b) < 0.15) return;
    const p = b.group.matrixWorld.elements, c = b.ctx.playerPosition, a = Math.atan2(c.x - p[12], c.z - p[14]) - Math.atan2(p[8], p[10]);
    head.rotation.y = Math.atan2(Math.sin(a), Math.cos(a)); head.rotation.z = 0.22;
  });
});

registerProp('schaukelpferd', (b) => {
  // Schaukelt im Rücken des Spielers und hält an, wenn er hinsieht. Je höher der Verfall, desto weiter.
  const g = put(b.group, part('pferd')), w = b.m({ color: 'cream', roughness: 0.45 } as never), red = b.m({ color: 'coral', roughness: 0.5 } as never), wood = b.m('wood'), hair = b.m({ color: 'brown', pattern: 'carpet', roughness: 1 } as never);
  for (const s of [-1, 1]) { const arc = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.018, 6, 24, 1.15), wood); put(g, arc, 0, 0.77, s * 0.13, 0, 0, -Math.PI / 2 - 0.575); for (const x of [-0.17, 0.17]) rod(g, [x * 1.4, 0.08, s * 0.13], [x, 0.36, s * 0.07], 0.02, w); }
  for (const x of [-0.22, 0.22]) rod(g, [x, 0.07, -0.14], [x, 0.07, 0.14], 0.014, wood);
  put(g, capsule(0.1, 0.3, w), 0, 0.42, 0, 0, 0, Math.PI / 2); rod(g, [0.18, 0.46, 0], [0.3, 0.68, 0], 0.062, w, 12); put(g, capsule(0.05, 0.12, w), 0.37, 0.7, 0, 0, 0, 1.15);
  for (const s of [-1, 1]) { put(g, cyl(0.004, 0.018, 0.06, w, 8), 0.3, 0.78, s * 0.03); put(g, ball(0.013, dark(b), 8), 0.36, 0.725, s * 0.045); }
  put(g, rbox(0.16, 0.03, 0.18, red, -0.014), -0.02, 0.53, 0); for (let i = 0; i < 6; i++) put(g, ball(0.035, hair, 7), 0.17 + i * 0.022, 0.55 + i * 0.043, 0); rod(g, [-0.24, 0.46, 0], [-0.36, 0.26, 0], 0.025, hair, 7);
  rod(g, [0.3, 0.64, -0.12], [0.3, 0.64, 0.12], 0.011, wood);
  bake(g);
  let amp = 0, t = 0, away = 0;
  b.onUpdate((dt) => {
    const d = decayOf(b);
    away = watched(b) ? 0 : away + dt;
    const want = d > 0.25 && away > 0.6 ? 0.05 + d * 0.13 : 0;
    amp += (want - amp) * Math.min(1, dt * (want ? 0.8 : 1.6));
    t += dt * 2.6;
    g.rotation.z = Math.sin(t) * amp; g.position.x = -Math.sin(t) * amp * 0.75;
  });
  b.collide(0.7, 0.32, 0.75);
});

registerProp('spielzeug', (b) => {
  const r = rng(b.id), cols = ['sun', 'coral', 'sky', 'mint', 'orange', 'petrol'];
  for (let i = 0; i < 6; i++) put(b.group, cyl(0.07 - i * 0.009, 0.07 - i * 0.009, 0.022, b.m({ color: cols[i], roughness: 0.4 } as never), 20), 0, 0.011 + i * 0.022, 0);
  for (let i = 0; i < 7; i++) { put(b.group, rbox(0.034, 0.008, 0.2 - i * 0.016, b.m({ color: cols[i % 6], roughness: 0.4 } as never), 0), 0.22 + i * 0.04, 0.03, 0.1); } for (const s of [-1, 1]) put(b.group, rbox(0.3, 0.02, 0.012, b.m('wood'), 0), 0.34, 0.012, 0.1 + s * 0.05);
  put(b.group, ball(0.07, b.m({ color: 'coral', roughness: 0.35 } as never), 18), -0.22, 0.07, 0.12);
  for (let i = 0; i < 5; i++) put(b.group, rbox(0.06, 0.06, 0.06, b.m({ color: cols[Math.floor(r() * 6)], roughness: 0.5 } as never)), -0.1 + r() * 0.3, 0.03, 0.25 + r() * 0.15, 0, r() * 3, 0);
});

// ---------------------------------------------------------------- Teeküche

registerProp('kuehlschrank', (b) => {
  const m = b.m({ color: b.p('color', 'mint'), roughness: 0.3 } as never), met = b.m('metal'), r = rng(b.id);
  put(b.group, rbox(0.6, 1.5, 0.58, m, -0.05), 0, 0.79, 0); put(b.group, rbox(0.56, 0.05, 0.52, dark(b), 0), 0, 0.025, 0); put(b.group, rbox(0.595, 0.012, 0.02, dark(b), 0), 0, 1.16, 0.285);
  for (const [y, l] of [[1.0, 0.24], [1.3, 0.14]]) { put(b.group, rbox(0.02, l, 0.02, met, 0), -0.24, y, 0.33); for (const s of [-1, 1]) put(b.group, rbox(0.018, 0.018, 0.04, met, 0), -0.24, y + s * (l / 2 - 0.01), 0.31); }
  put(b.group, rbox(0.12, 0.03, 0.008, met, 0), 0.16, 1.42, 0.292);
  const cols = ['coral', 'sun', 'sky', 'petrol'];
  for (let i = 0; i < 6; i++) { const x = -0.12 + r() * 0.32, y = 0.65 + r() * 0.42, g = put(b.group, new THREE.Group(), x, y, 0.2915, 0, 0, (r() - 0.5) * 0.3); if (i < 4) put(g, rbox(0.1, 0.13, 0.001, b.m({ color: i % 2 ? 'paper' : 'white' }), 0), 0, -0.05, 0); put(g, cyl(0.012, 0.012, 0.008, b.m({ color: cols[i % 4], roughness: 0.3 } as never), 10), 0, 0, 0.004, Math.PI / 2); }
  put(b.group, b.sign(b.p('text', tr('Milch ist für\ndie Gäste!')), { width: 0.16, aspect: 1.3 }), 0.14, 1.0, 0.2935, 0, 0, 0.06);
  b.collide(0.62, 0.6, 1.55);
});

registerProp('kuechenkram', (b) => {
  // Kaffeemaschine, Brotkasten, Dosen auf der Arbeitsplatte. params: teile
  const parts = b.p<string[]>('teile', ['kaffee', 'dosen']), met = b.m('metal'); let x = 0;
  for (const p of parts) {
    const g = put(b.group, new THREE.Group(), x, 0, 0);
    if (p === 'kaffee') { const c = b.m({ color: 'orange', roughness: 0.35 } as never); put(g, rbox(0.17, 0.03, 0.24, c), 0, 0.015, 0); put(g, rbox(0.17, 0.32, 0.09, c), 0, 0.17, -0.075); put(g, rbox(0.17, 0.09, 0.22, c), 0, 0.3, 0); put(g, cyl(0.055, 0.065, 0.12, b.m('glass'), 16), 0, 0.095, 0.045); put(g, cyl(0.053, 0.062, 0.06, b.m({ color: 'black', roughness: 0.1 } as never), 16), 0, 0.065, 0.045); x += 0.3; }
    else if (p === 'dosen') { ['coral', 'sun', 'petrol', 'cream'].forEach((c, i) => { put(g, cyl(0.045, 0.045, 0.16 - i * 0.022, b.m({ color: c, roughness: 0.35 } as never), 16), i * 0.1, (0.16 - i * 0.022) / 2, 0); put(g, cyl(0.047, 0.047, 0.015, met, 16), i * 0.1, 0.165 - i * 0.022, 0); }); x += 0.5; }
    else if (p === 'brot') { const c = b.m({ color: 'cream', roughness: 0.35 } as never); put(g, capsule(0.09, 0.2, c), 0, 0.09, 0, 0, 0, Math.PI / 2); put(g, rbox(0.38, 0.09, 0.18, c, 0), 0, 0.045, 0); put(g, rbox(0.06, 0.012, 0.02, b.m('wood'), 0), 0, 0.09, 0.095); x += 0.45; }
    else { for (let i = 0; i < 4; i++) { put(g, cyl(0.036, 0.03, 0.08, b.m({ color: ['sun', 'orange', 'cream', 'petrol'][i], roughness: 0.3 } as never), 14), (i % 2) * 0.09, 0.04, i > 1 ? 0.09 : 0); put(g, torus(0.022, 0.006, b.m({ color: ['sun', 'orange', 'cream', 'petrol'][i], roughness: 0.3 } as never)), (i % 2) * 0.09 + 0.04, 0.04, i > 1 ? 0.09 : 0); } x += 0.25; }
  }
});

registerProp('gewuerzbord', (b) => {
  const cols = ['coral', 'sun', 'mint', 'brown', 'orange'], w = 0.6;
  for (const y of [0, 0.17]) { put(b.group, rbox(w, 0.015, 0.09, b.m('wood'), 0), 0, y, 0.045); for (let i = 0; i < 7; i++) { put(b.group, cyl(0.026, 0.026, 0.07, b.m('glass'), 12), -w / 2 + 0.06 + i * 0.08, y + 0.043, 0.045); put(b.group, cyl(0.023, 0.023, 0.045, b.m({ color: cols[(i + (y ? 2 : 0)) % 5] }), 12), -w / 2 + 0.06 + i * 0.08, y + 0.032, 0.045); put(b.group, cyl(0.027, 0.027, 0.014, b.m('wood'), 12), -w / 2 + 0.06 + i * 0.08, y + 0.085, 0.045); } }
  for (const s of [-1, 1]) put(b.group, rbox(0.015, 0.3, 0.09, b.m('wood'), 0), s * w / 2, 0.13, 0.045);
});

registerProp('haengelampe', (b) => {
  // Tellerlampe über dem Tisch. Ursprung an der Decke. Pendelt, wenn das Haus verfällt. params: len, color
  const len = b.p('len', 1.1), g = put(b.group, part('pendel')), c = b.m({ color: b.p('color', 'coral'), roughness: 0.3, doubleSided: true } as never);
  rod(g, [0, 0, 0], [0, -len, 0], 0.006, dark(b)); put(g, cyl(0.04, 0.04, 0.03, dark(b), 12), 0, -0.015, 0);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.24, 0.16, 28, 1, true), c); shade.userData.ownGeometry = true; shade.castShadow = true; put(g, shade, 0, -len - 0.05, 0); put(g, cyl(0.052, 0.052, 0.02, c, 16), 0, -len + 0.03, 0);
  const bulb = put(g, ball(0.055, b.glow('cream', 2), 14), 0, -len - 0.07, 0), on = bulb.material, off = b.m({ color: 'cream', grime: 0.4 });
  const seed = b.id.length;
  b.onUpdate((_dt, t) => { const d = decayOf(b), a = d > 0.3 ? (d - 0.3) * 0.16 : 0; g.rotation.z = Math.sin(t * 1.7 + seed) * a; g.rotation.x = Math.cos(t * 1.55 + seed) * a * 0.5; bulb.material = b.ctx.roomLightsOn(b.roomId) ? on : off; });
});

// ---------------------------------------------------------------- Studio und Technik

registerProp('steckfeld', (b) => {
  // Klinkenfeld mit Kabeln im Gestellschrank. params: h, wand (nur Feld)
  const w = 0.56, h = b.p('h', 1.7), r = rng(b.id), met = b.m({ color: 'cloth', roughness: 0.45, metalness: 0.4 } as never), cols = ['coral', 'sun', 'petrol', 'cream', 'orange'];
  put(b.group, rbox(w + 0.06, h, 0.42, met), 0, h / 2, 0);
  let y = h - 0.14, i = 0;
  while (y > 0.45) {
    const kind = i++ % 3;
    put(b.group, rbox(w, 0.19, 0.012, b.m({ color: kind === 1 ? 'cream' : 'petrol', roughness: 0.4 } as never), 0), 0, y, 0.215);
    if (kind === 0) for (let a = 0; a < 2; a++) for (let k = 0; k < 14; k++) put(b.group, cyl(0.009, 0.009, 0.006, dark(b), 8), -0.25 + k * 0.0385, y + 0.04 - a * 0.08, 0.223, Math.PI / 2);
    else if (kind === 1) for (let k = 0; k < 4; k++) { put(b.group, cyl(0.045, 0.045, 0.01, paper(b), 18), -0.195 + k * 0.13, y + 0.01, 0.223, Math.PI / 2); rod(b.group, [-0.195 + k * 0.13, y - 0.015, 0.23], [-0.21 + k * 0.13 + r() * 0.03, y + 0.035, 0.23], 0.002, dark(b), 4); }
    else for (let k = 0; k < 9; k++) { put(b.group, cyl(0.018, 0.02, 0.025, dark(b), 12), -0.22 + k * 0.055, y + 0.02, 0.232, Math.PI / 2); put(b.group, cyl(0.006, 0.006, 0.008, b.glow(r() > 0.6 ? 'coral' : 'sun', 1.2), 8), -0.22 + k * 0.055, y - 0.05, 0.224, Math.PI / 2); }
    y -= 0.21;
  }
  for (let k = 0; k < b.p('kabel', 6); k++) { const x0 = -0.24 + r() * 0.48, x1 = -0.24 + r() * 0.48, y0 = h - 0.14 + (r() > 0.5 ? 0.04 : -0.04), y1 = h - 0.77 + (r() > 0.5 ? 0.04 : -0.04), dep = 0.07 + r() * 0.08; tube(b, [[x0, y0, 0.22], [x0, y0 - 0.02, 0.24 + dep * 0.7], [(x0 + x1) / 2, Math.min(y0, y1) - 0.12, 0.24 + dep], [x1, y1 - 0.02, 0.24 + dep * 0.7], [x1, y1, 0.22]], 0.006, b.m({ color: cols[k % 5], roughness: 0.5 } as never), 18); }
  b.collide(w + 0.06, 0.46, h);
});

registerProp('klappe', (b) => {
  // Regieklappe. params: text
  const g = put(b.group, new THREE.Group(), 0, 0.12, 0, deg(-14)), k = dark(b);
  put(g, rbox(0.3, 0.22, 0.012, k, 0)); put(g, b.sign(b.p('text', tr('ROLLE 0417\nEINSTELLUNG 3')), { width: 0.27, aspect: 1.5, bg: '#1d1a18', fg: '#e8e0cc' }), 0, -0.015, 0.007);
  for (const [y, z] of [[0.125, 0], [0.165, 0.18]]) { const s = put(g, new THREE.Group(), -0.15, y, 0, 0, 0, z); put(s, rbox(0.3, 0.025, 0.012, k, 0), 0.15, 0, 0); for (let i = 0; i < 5; i++) put(s, rbox(0.028, 0.026, 0.0125, paper(b), 0), 0.035 + i * 0.06, 0, 0.0005, 0, 0, 0.0); }
});

registerProp('papprollen', (b) => {
  // Hintergrundrollen, an die Wand gelehnt
  const cols = ['coral', 'sun', 'petrol', 'cream', 'lilac'], n = b.p('n', 4), r = rng(b.id);
  for (let i = 0; i < n; i++) { const l = 1.8 + r() * 0.5, g = put(b.group, new THREE.Group(), (i - (n - 1) / 2) * 0.15, 0, 0.24, deg(-7), 0, (r() - 0.5) * 0.08); put(g, cyl(0.055, 0.055, l, b.m({ color: cols[i % 5], roughness: 0.9 } as never), 14), 0, l / 2, 0); put(g, cyl(0.03, 0.03, l + 0.06, b.m({ color: 'clay' }), 10), 0, l / 2, 0); }
  b.collide(n * 0.15, 0.3, 1.8);
});

registerProp('filmgalgen', (b) => {
  // Galgen mit Filmstreifen über dem Stoffkorb
  const r = rng(b.id), m = b.m('metal'), film = b.m({ color: 'brown', roughness: 0.2, doubleSided: true } as never), sack = b.m({ color: 'clay', pattern: 'carpet', roughness: 1 } as never);
  put(b.group, rbox(0.62, 0.5, 0.4, sack, -0.04), 0, 0.3, 0); put(b.group, rbox(0.56, 0.01, 0.34, dark(b), 0), 0, 0.552, 0);
  for (const s of [-1, 1]) rod(b.group, [s * 0.32, 0, 0], [s * 0.32, 1.75, 0], 0.011, m); rod(b.group, [-0.32, 1.75, 0], [0.32, 1.75, 0], 0.011, m);
  for (let i = 0; i < 11; i++) { const l = 0.75 + r() * 0.5, x = -0.27 + i * 0.054; put(b.group, rbox(0.03, l, 0.001, film, 0), x, 1.72 - l / 2, 0.012, 0, (r() - 0.5) * 0.9, 0); for (let k = 0; k < 3; k++) put(b.group, rbox(0.02, 0.026, 0.0016, b.m({ color: ['sky', 'sun', 'clay'][k] }), 0), x, 1.6 - k * 0.16 - r() * 0.05, 0.012, 0, 0, 0); }
  b.collide(0.66, 0.42, 1.1);
});

registerProp('karteischrank', (b) => {
  // Karteikasten mit vielen Schubladen, eine davon offen. params: w, h
  const w = b.p('w', 0.9), h = b.p('h', 1.3), d = 0.42, wood = b.m('wood'), r = rng(b.id), nx = Math.round(w / 0.18), ny = Math.round((h - 0.12) / 0.15);
  put(b.group, rbox(w, h, d, wood), 0, h / 2, 0);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = -w / 2 + ((i + 0.5) * w) / nx, y = 0.13 + j * 0.15, out = r() < 0.07 ? 0.16 + r() * 0.1 : r() < 0.2 ? 0.02 : 0;
    put(b.group, rbox(w / nx - 0.014, 0.136, 0.018 + out, wood, 0), x, y, d / 2 + 0.006 + out / 2); put(b.group, rbox(0.075, 0.03, 0.004, paper(b), 0), x, y + 0.025, d / 2 + 0.017 + out); put(b.group, ball(0.01, brass(b), 8), x, y - 0.03, d / 2 + 0.024 + out);
    if (out > 0.1) for (let k = 0; k < 9; k++) put(b.group, rbox(0.12, 0.09, 0.002, b.m({ color: k % 3 ? 'paper' : 'sun' }), 0), x, y + 0.055 + r() * 0.02, d / 2 + 0.02 + k * 0.016);
  }
  b.collide(w, d + 0.04, h);
});

registerProp('leiter', (b) => {
  const h = b.p('h', 2.2), g = put(b.group, new THREE.Group(), 0, 0, 0.42, deg(-10)), wood = b.m('wood');
  for (const s of [-1, 1]) put(g, rbox(0.05, h, 0.03, wood, 0), s * 0.21, h / 2, 0); for (let y = 0.25; y < h; y += 0.28) put(g, cyl(0.015, 0.015, 0.42, wood, 8), 0, y, 0, 0, 0, Math.PI / 2);
  b.collide(0.46, 0.4, h);
});

registerProp('werkzeugwand', (b) => {
  const w = b.p('w', 1.2), m = b.m('metal'), wood = b.m('wood');
  put(b.group, rbox(w, 0.7, 0.02, b.m({ color: 'clay', grime: 1.6 }), 0), 0, 0, 0.01);
  for (let i = 0; i < 5; i++) { const x = -w / 2 + 0.12 + i * 0.12, l = 0.3 - i * 0.03; put(b.group, rbox(0.022, l, 0.008, m, 0), x, 0.27 - l / 2, 0.03); put(b.group, torus(0.018, 0.006, m), x, 0.27 - l, 0.03); }
  put(b.group, rbox(0.03, 0.26, 0.03, wood, 0), 0.12, 0.1, 0.035); put(b.group, rbox(0.12, 0.045, 0.04, m, 0), 0.12, 0.24, 0.035);
  put(b.group, rbox(0.34, 0.1, 0.004, m, 0), 0.36, 0.17, 0.03, 0, 0, 0.12); put(b.group, rbox(0.1, 0.12, 0.022, wood, 0), 0.2 - 0.0, 0.0 + 0.02, 0.03);
  for (const x of [-0.35, 0.0, 0.35]) put(b.group, cyl(0.03, 0.03, 0.05, m, 10), x, -0.25, 0.045); put(b.group, rbox(w, 0.02, 0.09, wood, 0), 0, -0.285, 0.055);
});

registerProp('schaufel', (b) => {
  const g = put(b.group, new THREE.Group(), 0, 0, 0.3, deg(-12)), m = b.m({ color: 'cloth', roughness: 0.4, metalness: 0.6 } as never);
  put(g, cyl(0.016, 0.016, 1.15, b.m('wood'), 8), 0, 0.82, 0); put(g, rbox(0.24, 0.3, 0.012, m, 0), 0, 0.16, 0); put(g, rbox(0.13, 0.022, 0.022, b.m('wood'), 0), 0, 1.4, 0);
});

// ---------------------------------------------------------------- Spuren der Gäste

registerProp('koffer', (b) => {
  // Koffer der Gäste, jeder mit Nummer. params: n (gestapelt), text
  const r = rng(b.id), cols = ['brown', 'petrol', 'coral', 'clay', 'cloth', 'sun'], n = b.p('n', 3), tags = b.p<string[]>('tags', []); let y = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.62 - i * 0.05 - r() * 0.05, d = 0.4 - i * 0.02, h = 0.17 + r() * 0.05, c = b.m({ color: cols[Math.floor(r() * 6)], roughness: 0.55, grime: 1.4 } as never), g = put(b.group, new THREE.Group(), (r() - 0.5) * 0.05, y, (r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.4, 0);
    put(g, rbox(w, h, d, c, -0.025), 0, h / 2, 0); for (const s of [-1, 1]) { put(g, rbox(0.035, h + 0.004, d + 0.006, b.m({ color: 'brown', roughness: 0.6 } as never), 0), s * w * 0.3, h / 2, 0); put(g, rbox(0.04, 0.03, 0.008, brass(b), 0), s * w * 0.3, h * 0.6, d / 2 + 0.005); for (const q of [-1, 1]) put(g, rbox(0.04, 0.04, 0.04, brass(b), 0), s * (w / 2 - 0.019), h / 2 + q * (h / 2 - 0.019), d / 2 - 0.019); }
    put(g, rbox(0.12, 0.018, 0.022, b.m({ color: 'brown' }), 0), 0, h * 0.65, d / 2 + 0.03); put(g, rbox(0.16, 0.003, 0.002, dark(b), 0), 0, h / 2, d / 2 + 0.001);
    if (tags[i]) put(g, b.sign(tags[i], { width: 0.1, aspect: 1.9 }), 0.02, h * 0.36, d / 2 + 0.012, 0, 0, 0.1);
    y += h;
  }
  b.collide(0.62, 0.42, y);
});

registerProp('abdruecke', (b) => {
  // Handabdrücke. params: w, h, n, zieh (Schlieren nach unten), farbe
  const w = b.p('w', 0.9), h = b.p('h', 0.9), n = b.p('n', 5), pull = b.p('zieh', 0.5), col = b.p('farbe', '30,10,7');
  put(b.group, decal(b, w, h, (g, W, H, r) => {
    const u = W / w; // Bildpunkte je Meter
    for (let i = 0; i < n; i++) {
      const x = W * (0.15 + r() * 0.7), y = H * (0.12 + r() * 0.45), a = (r() - 0.5) * 0.9, s = u * 0.1 * (0.85 + r() * 0.25), flip = r() > 0.5 ? 1 : -1;
      g.save(); g.translate(x, y); g.rotate(a); g.scale(flip, 1); g.fillStyle = g.strokeStyle = `rgba(${col},${0.7 + r() * 0.25})`; g.lineCap = 'round';
      g.beginPath(); g.ellipse(0, 0, s * 0.42, s * 0.48, 0, 0, PI2); g.fill();
      [[-0.32, -1.05, 0.13], [-0.1, -1.22, 0.14], [0.13, -1.16, 0.135], [0.35, -0.92, 0.115]].forEach(([fx, fy, fw]) => { g.lineWidth = s * fw * 1.5; g.beginPath(); g.moveTo(fx * s * 0.85, -s * 0.52); g.lineTo(fx * s * 1.1, fy * s); g.stroke(); });
      g.lineWidth = s * 0.2; g.beginPath(); g.moveTo(-s * 0.42, s * 0.1); g.lineTo(-s * 0.82, -s * 0.32); g.stroke();
      g.restore();
      if (r() < pull) { const len = H * (0.2 + r() * 0.3); for (const k of [-0.3, -0.08, 0.14, 0.34]) { const gr = g.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, `rgba(${col},0.75)`); gr.addColorStop(1, `rgba(${col},0)`); g.strokeStyle = gr; g.lineWidth = s * 0.13; g.beginPath(); g.moveTo(x + k * s, y - s * 0.3); g.quadraticCurveTo(x + k * s * 1.2, y + len * 0.5, x + k * s * (0.7 + r() * 0.8), y + len); g.stroke(); } }
    }
  }), 0, 0, 0.004);
});

registerProp('gekritzel', (b) => {
  // Immer derselbe Satz, von Hand, immer enger. params: text, w, h, zeilen, farbe
  const w = b.p('w', 1.2), h = b.p('h', 1.1), rows = b.p('zeilen', 9), text = b.p('text', tr('sprich mir nach')), col = b.p('farbe', '22,8,6');
  put(b.group, decal(b, w, h, (g, W, H, r) => {
    g.lineCap = 'round'; g.textBaseline = 'middle'; g.textAlign = 'center';
    for (let i = 0; i < rows; i++) {
      const size = (H / rows) * 1.12;
      // Zeilen laufen verschieden weit, damit kein sauberer Kasten entsteht
      let x = W * (0.02 + r() * 0.12);
      const end = W * (0.8 + r() * 0.19), ink = 0.7 + r() * 0.3, drift = (r() - 0.5) * 0.05;
      while (x < end) {
        for (const ch of text) {
          const s = size * (0.85 + r() * 0.3);
          g.save(); g.translate(x, (i + 0.55) * (H / rows) + (x - W / 2) * drift + (r() - 0.5) * size * 0.16); g.rotate((r() - 0.5) * 0.3); g.scale(0.8 + r() * 0.2, 1);
          g.font = `${s}px "Segoe Print", "Bradley Hand", "Gill Sans", "Trebuchet MS", sans-serif`; g.fillStyle = g.strokeStyle = `rgba(${col},${ink})`; g.lineWidth = s * 0.035;
          g.fillText(ch, 0, 0); if (r() > 0.6) g.strokeText(ch, s * 0.03, s * 0.02);
          x += ch === ' ' ? size * 0.42 : g.measureText(ch).width * 0.95; g.restore();
          if (x > end) break;
        }
        x += size * 0.35;
      }
    }
  }, 768), 0, 0, 0.004);
});

registerProp('kinderbild', (b) => {
  // Mit Kreide auf die Wand gemalt: ein Haus, eine Sonne, eine Familie. Eine Figur hat kein Gesicht. params: w, mode
  const w = b.p('w', 0.9), h = w * 0.62, many = b.p('viele', false);
  put(b.group, decal(b, w, h, (g, W, H, r) => {
    g.lineCap = g.lineJoin = 'round';
    const line = (c: string, pts: [number, number][], lw = 0.013): void => { g.strokeStyle = c; for (let k = 0; k < 2; k++) { g.globalAlpha = 0.9; g.lineWidth = W * lw * (0.7 + r() * 0.6); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, (x + (r() - 0.5) * 0.006) * W, (y + (r() - 0.5) * 0.01) * H)); g.stroke(); } };
    const circ = (c: string, x: number, y: number, q: number): void => line(c, Array.from({ length: 15 }, (_, i) => [x + (Math.cos((i / 14) * PI2) * q * H) / W, y + Math.sin((i / 14) * PI2) * q] as [number, number]));
    line('#d8683a', [[0.08, 0.85], [0.08, 0.45], [0.2, 0.25], [0.32, 0.45], [0.32, 0.85], [0.08, 0.85]]); line('#d8683a', [[0.08, 0.45], [0.32, 0.45]]); line('#3f8086', [[0.17, 0.85], [0.17, 0.62], [0.24, 0.62], [0.24, 0.85]]);
    circ('#e2b04a', 0.88, 0.2, 0.11); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI2; line('#e2b04a', [[0.88 + (Math.cos(a) * 0.15 * H) / W, 0.2 + Math.sin(a) * 0.15], [0.88 + (Math.cos(a) * 0.22 * H) / W, 0.2 + Math.sin(a) * 0.22]]); }
    const fig = (x: number, s: number, c: string, face: boolean): void => { circ(c, x, 0.86 - s, s * 0.2); line(c, [[x, 0.86 - s * 0.8], [x, 0.86 - s * 0.32]]); line(c, [[x - s * 0.17, 0.86 - s * 0.55], [x + s * 0.17, 0.86 - s * 0.55]]); line(c, [[x - s * 0.1, 0.86], [x, 0.86 - s * 0.32], [x + s * 0.1, 0.86]]); if (face) { for (const q of [-1, 1]) line(c, [[x + q * s * 0.05, 0.86 - s * 1.04], [x + q * s * 0.05, 0.86 - s * 1.02]], 0.01); line(c, [[x - s * 0.06, 0.86 - s * 0.95], [x, 0.86 - s * 0.9], [x + s * 0.06, 0.86 - s * 0.95]]); } };
    fig(0.46, 0.42, '#efe6d0', true); fig(0.58, 0.36, '#e58fa0', true); fig(0.68, 0.24, '#8fbf9a', true); fig(0.8, 0.56, '#1c1512', false);
    if (many) for (let i = 0; i < 7; i++) fig(0.38 + i * 0.085, 0.5 + r() * 0.1, '#1c1512', false);
  }), 0, 0, 0.004);
});

registerProp('zeichnung', (b) => {
  /** Kinderzeichnung auf Papier, mit Klebestreifen oder Magnet. params: nr (0 bis 5: Haus, Familie, Mikrofon, Fisch, Sonni, Bandmaschine), w, schief, flach (liegt) */
  const w = b.p('w', 0.3), h = w * 0.97, ref = `kinder:${b.p('nr', 0)}`;
  const g = put(b.group, new THREE.Group(), 0, 0, 0, b.p('flach', false) ? -Math.PI / 2 : 0, 0, deg(b.p('schief', 0)));
  const blatt = put(g, bildFlaeche(w, h, ref, (c, W, H) => { c.fillStyle = '#efe3c4'; c.fillRect(0, 0, W, H); }, { px: 320 }), 0, 0, 0.004);
  wechselBild(b, blatt, ref);
  if (!b.p('flach', false)) put(g, rbox(0.06, 0.018, 0.001, b.m({ color: 'cream', opacity: 0.7 } as never), 0), 0, h / 2, 0.005, 0, 0, deg(4));
});

registerProp('spuren', (b) => {
  // Fußspuren am Boden, barfuß und nass. Laufen entlang +Z. params: len, farbe, zurueck (enden mitten im Raum)
  const len = b.p('len', 3), w = 0.5, col = b.p('farbe', '12,14,12');
  put(b.group, decal(b, w, len, (g, W, H, r) => {
    const u = W / w, n = Math.floor(len / 0.36);
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, x = W / 2 + s * 0.09 * u, y = (i + 0.5) * (H / n), a = 0.65 * (1 - (i / n) * 0.55);
      g.save(); g.translate(x, y); g.rotate(s * -0.12 + Math.PI); g.fillStyle = `rgba(${col},${a})`; const f = 0.12 * u;
      g.beginPath(); g.ellipse(0, f * 0.55, f * 0.27, f * 0.33, 0, 0, PI2); g.fill(); g.beginPath(); g.ellipse(s * -f * 0.02, -f * 0.35, f * 0.36, f * 0.42, 0, 0, PI2); g.fill(); g.beginPath(); g.ellipse(s * -f * 0.14, f * 0.1, f * 0.17, f * 0.5, 0, 0, PI2); g.fill();
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(s * f * (0.26 - k * 0.135), -f * (0.93 - Math.abs(k - 0.4) * 0.055), f * (0.11 - k * 0.013), 0, PI2); g.fill(); }
      if (r() > 0.5) { g.beginPath(); g.arc((r() - 0.5) * f * 2, (r() - 0.5) * f * 2, f * 0.05, 0, PI2); g.fill(); }
      g.restore();
    }
  }, 1024), 0, 0.006, 0, -Math.PI / 2);
});

registerProp('schleifspur', (b) => {
  const len = b.p('len', 3), w = b.p('w', 0.6);
  put(b.group, decal(b, w, len, (g, W, H, r) => { for (let i = 0; i < 46; i++) { const x = W * (0.12 + r() * 0.76), y0 = H * r() * 0.35, y1 = H * (0.55 + r() * 0.45); g.strokeStyle = `rgba(20,10,7,${0.06 + r() * 0.22})`; g.lineWidth = 1 + r() * W * 0.03; g.beginPath(); g.moveTo(x, y0); g.bezierCurveTo(x + (r() - 0.5) * W * 0.2, H * 0.4, x + (r() - 0.5) * W * 0.2, H * 0.6, x + (r() - 0.5) * W * 0.15, y1); g.stroke(); } }, 1024), 0, 0.005, 0, -Math.PI / 2);
});

registerProp('fleck', (b) => {
  // Wasserfleck an Wand oder Decke. params: w, h, flach (liegt an der Decke, Bild nach unten)
  const w = b.p('w', 1), h = b.p('h', 0.8), flat = b.p('flach', false);
  put(b.group, decal(b, w, h, (g, W, H, r) => { for (let i = 0; i < 9; i++) { const x = W * (0.3 + r() * 0.4), y = H * (0.3 + r() * 0.4), q = Math.min(W, H) * (0.12 + r() * 0.2), gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(70,45,18,0.12)'); gr.addColorStop(0.84, 'rgba(70,45,18,0.2)'); gr.addColorStop(0.93, 'rgba(50,30,10,0.5)'); gr.addColorStop(1, 'rgba(50,30,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, q, 0, PI2); g.fill(); } }), 0, flat ? -0.004 : 0, flat ? 0 : 0.004, flat ? Math.PI / 2 : 0);
});

registerProp('bandsalat', (b) => {
  // Haufen aus losem Tonband. params: r, n
  const r = rng(b.id), q = b.p('r', 0.35), n = b.p('n', 7), m = b.m({ color: 'brown', roughness: 0.18 } as never), k = b.m({ color: 'black', roughness: 0.18 } as never);
  for (let i = 0; i < n; i++) { const pts: [number, number, number][] = []; let a = r() * 6; for (let j = 0; j < 9; j++) { a += 0.8 + r() * 1.2; const d = q * (0.25 + r() * 0.75); pts.push([Math.cos(a) * d, 0.012 + r() * r() * q * 0.45, Math.sin(a) * d]); } tube(b, pts, 0.0035, i % 2 ? m : k, 60); }
});

registerProp('scherben', (b) => {
  const r = rng(b.id), q = b.p('r', 0.4), g = b.m({ color: 'sky', opacity: 0.55, roughness: 0.05 } as never);
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = q * Math.sqrt(r()), s = 0.02 + r() * 0.06; put(b.group, cyl(s, s, 0.004, g, 3), Math.cos(a) * d, 0.005 + r() * 0.006, Math.sin(a) * d, r() * 0.25, r() * 6, 0).scale.x = 0.4 + r(); }
});

registerProp('spinnwebe', (b) => {
  // In einer Ecke zwischen Wand und Decke. Ursprung in der Ecke, Fäden nach +X, −Y und +Z. params: s
  const s = b.p('s', 0.6), r = rng(b.id), m = b.m({ color: 'white', opacity: 0.3, grime: 0, roughness: 1 } as never), ray = (a: number, q: number): [number, number, number] => [Math.cos(a) * s * q, -Math.sin(a) * s * q, 0.02 + q * s * 0.35];
  const arms = [0.03, 0.34, 0.66, 0.98, 1.28, 1.54];
  for (const a of arms) rod(b.group, [0, 0, 0.02], ray(a, 1), 0.0014, m, 3);
  for (let k = 2; k < 9; k++) for (let i = 0; i < arms.length - 1; i++) { if (r() < 0.12) continue; const q = k / 9, p0 = ray(arms[i], q), p1 = ray(arms[i + 1], q), mid = ray((arms[i] + arms[i + 1]) / 2, q * 0.93); rod(b.group, p0, mid, 0.0011, m, 3); rod(b.group, mid, p1, 0.0011, m, 3); }
});

registerProp('gedenkecke', (b) => {
  // Fotos und heruntergebrannte Kerzen. params: n, an
  const r = rng(b.id), n = b.p('n', 9), wax = b.m({ color: 'cream', roughness: 0.4 } as never), on = b.p('an', true);
  for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 0.9, z = 0.12 + r() * 0.35, h = 0.04 + r() * 0.13; put(b.group, cyl(0.022, 0.026, h, wax, 12), x, h / 2, z); put(b.group, cyl(0.045, 0.055, 0.008, wax, 12), x, 0.004, z); if (on && i % 3 !== 2) { const f = put(b.group, part(`flamme${i}`), x, h + 0.022, z); put(f, ball(0.009, b.glow('orange', 5), 8)).scale.y = 2; const k = r() * 9; b.onUpdate((_d, t) => { f.scale.setScalar(0.85 + 0.2 * Math.sin(t * 9 + k) * Math.sin(t * 5.3 + k)); }); } }
  if (on) { const lamp = b.ctx.addLamp({ position: b.group.localToWorld(new THREE.Vector3(0, 0.3, 0.45)), color: 'orange', range: 3.2, intensity: 0.32, immune: true, flicker: 1 }); b.group.userData.dispose = () => lamp.remove?.(); }
});

registerProp('rollstuhl', (b) => {
  const m = b.m('metal'), seat = b.m({ color: 'petrol', roughness: 0.6, grime: 1.5 } as never), k = dark(b);
  for (const s of [-1, 1]) { put(b.group, torus(0.29, 0.016, k), s * 0.27, 0.3, -0.08, 0, Math.PI / 2, 0); put(b.group, torus(0.24, 0.006, m), s * 0.3, 0.3, -0.08, 0, Math.PI / 2, 0); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI; rod(b.group, [s * 0.27, 0.3 + Math.cos(a) * 0.28, -0.08 + Math.sin(a) * 0.28], [s * 0.27, 0.3 - Math.cos(a) * 0.28, -0.08 - Math.sin(a) * 0.28], 0.003, m, 4); } put(b.group, torus(0.07, 0.014, k), s * 0.24, 0.085, 0.32, 0, Math.PI / 2, 0); rod(b.group, [s * 0.24, 0.48, -0.2], [s * 0.24, 0.96, -0.26], 0.012, m); rod(b.group, [s * 0.24, 0.96, -0.26], [s * 0.24, 0.96, -0.38], 0.014, k); rod(b.group, [s * 0.24, 0.48, 0.2], [s * 0.24, 0.15, 0.36], 0.012, m); rod(b.group, [s * 0.24, 0.68, -0.22], [s * 0.24, 0.68, 0.16], 0.014, k); rod(b.group, [s * 0.24, 0.68, 0.14], [s * 0.24, 0.48, 0.2], 0.01, m); put(b.group, rbox(0.16, 0.01, 0.12, m, 0), s * 0.12, 0.12, 0.42, 0.15); }
  put(b.group, rbox(0.46, 0.03, 0.42, seat, 0), 0, 0.48, 0); put(b.group, rbox(0.46, 0.44, 0.025, seat, 0), 0, 0.72, -0.23, deg(-7));
  b.collide(0.62, 0.75, 0.95);
});

registerProp('tropf', (b) => {
  const m = b.m('metal'), bag = b.m({ color: 'sky', opacity: 0.55, roughness: 0.15 } as never);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * PI2 + 0.4; rod(b.group, [0, 0.06, 0], [Math.cos(a) * 0.24, 0.05, Math.sin(a) * 0.24], 0.012, m); put(b.group, ball(0.022, dark(b), 8), Math.cos(a) * 0.24, 0.022, Math.sin(a) * 0.24); }
  rod(b.group, [0, 0.05, 0], [0, 1.8, 0], 0.011, m); rod(b.group, [-0.13, 1.8, 0], [0.13, 1.8, 0], 0.007, m); put(b.group, rbox(0.11, 0.2, 0.03, bag, -0.012), 0.12, 1.66, 0); put(b.group, rbox(0.105, 0.09, 0.024, b.m({ color: b.p('color', 'coral'), opacity: 0.7, roughness: 0.2 } as never), 0), 0.12, 1.61, 0);
  tube(b, [[0.12, 1.56, 0], [0.13, 1.2, 0.03], [0.2, 0.8, 0.1], [0.42, 0.72, 0.2]], 0.004, bag);
});

registerProp('hausschuhe', (b) => {
  const c = b.m({ color: b.p('color', 'coral'), pattern: 'carpet', roughness: 1 } as never), n = b.p('n', 1);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { put(b.group, capsule(0.045, 0.14, c), s * 0.06 + i * 0.26, 0.018, 0, Math.PI / 2, 0, s * 0.06).scale.set(1, 1, 0.4); put(b.group, ball(0.05, c, 12), s * 0.06 + i * 0.26, 0.035, 0.06).scale.set(0.95, 0.75, 1.2); }
});

registerProp('matratze', (b) => {
  // Schlafplatz am Boden: Matratze, Decke, Kissen
  put(b.group, rbox(0.8, 0.14, 1.85, b.m({ color: 'cream', pattern: 'stripes', patternColor: 'petrol', patternScale: 0.16, grime: 2, roughness: 1 } as never), -0.05), 0, 0.07, 0);
  put(b.group, rbox(0.55, 0.1, 0.34, b.m({ color: 'white', grime: 2, roughness: 1 } as never), -0.045), 0, 0.17, -0.7, 0, 0.1, 0); put(b.group, rbox(0.84, 0.07, 1.0, b.m({ color: b.p('color', 'brown'), pattern: 'carpet', grime: 1.6, roughness: 1 } as never), -0.03), 0.05, 0.16, 0.32, 0, 0.12, 0.03);
  b.collide(0.8, 1.85, 0.2);
});

// ---------------------------------------------------------------- Draußen

registerProp('fahrrad', (b) => {
  // An die Wand gelehnt, entlang X
  const g = put(b.group, new THREE.Group(), 0, 0, 0.12, deg(-9)), c = b.m({ color: b.p('color', 'coral'), roughness: 0.35 } as never), k = dark(b), m = b.m('metal');
  for (const x of [-0.52, 0.52]) { put(g, torus(0.32, 0.017, k), x, 0.34, 0); put(g, torus(0.3, 0.006, m), x, 0.34, 0); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI; rod(g, [x + Math.cos(a) * 0.3, 0.34 + Math.sin(a) * 0.3, 0], [x - Math.cos(a) * 0.3, 0.34 - Math.sin(a) * 0.3, 0], 0.0016, m, 3); } }
  const F: [number, number, number][][] = [[[-0.52, 0.34, 0], [-0.08, 0.3, 0]], [[-0.52, 0.34, 0], [-0.2, 0.78, 0]], [[-0.08, 0.3, 0], [-0.22, 0.88, 0]], [[-0.08, 0.3, 0], [0.4, 0.62, 0]], [[-0.18, 0.62, 0], [0.38, 0.72, 0]], [[0.36, 0.86, 0], [0.52, 0.34, 0]]];
  for (const [a, q] of F) rod(g, a, q, 0.015, c); rod(g, [0.36, 0.86, 0], [0.34, 1.0, 0], 0.012, m); rod(g, [0.34, 1.0, -0.24], [0.34, 1.0, 0.24], 0.011, m); for (const s of [-1, 1]) rod(g, [0.34, 1.0, s * 0.24], [0.2, 0.98, s * 0.25], 0.015, k);
  put(g, rbox(0.25, 0.05, 0.14, b.m({ color: 'brown' }), -0.022), -0.23, 0.91, 0); put(g, cyl(0.08, 0.08, 0.008, m, 18), -0.08, 0.3, 0.03, Math.PI / 2); put(g, rbox(0.28, 0.2, 0.3, b.m({ color: 'wood', pattern: 'dots', patternColor: 'black', patternScale: 0.05 }), 0), 0.56, 0.92, 0); put(g, ball(0.04, b.m({ color: 'cream', roughness: 0.2 } as never), 12), 0.45, 0.76, 0);
  b.collide(1.6, 0.4, 1.0);
});

registerProp('gartenbank', (b) => {
  const w = b.p('w', 1.4), wood = b.m('wood'), k = dark(b);
  for (let i = 0; i < 4; i++) put(b.group, rbox(w, 0.03, 0.09, wood, 0), 0, 0.45, -0.15 + i * 0.105); for (let i = 0; i < 3; i++) put(b.group, rbox(w, 0.09, 0.025, wood, 0), 0, 0.58 + i * 0.12, -0.22 - i * 0.025, deg(-12));
  for (const s of [-1, 1]) { rod(b.group, [s * (w / 2 - 0.15), 0, 0.17], [s * (w / 2 - 0.15), 0.44, 0.17], 0.018, k); rod(b.group, [s * (w / 2 - 0.15), 0, -0.24], [s * (w / 2 - 0.15), 0.9, -0.28], 0.018, k); }
  b.collide(w, 0.5, 0.9);
});

registerProp('gartenzwerg', (b) => {
  // Hat die Hände vor den Augen. Ab der Nacht nicht mehr. api: setBlind(false)
  const red = b.m({ color: 'coral', roughness: 0.4 } as never), skin = b.m({ color: 'clay', roughness: 0.4 } as never), blue = b.m({ color: 'petrol', roughness: 0.4 } as never), w = b.m({ color: 'white', roughness: 0.5 } as never), blind = b.p('blind', true);
  put(b.group, cyl(0.05, 0.085, 0.17, blue, 16), 0, 0.12, 0); for (const s of [-1, 1]) put(b.group, ball(0.036, dark(b), 10), s * 0.04, 0.025, 0.03).scale.set(1, 0.7, 1.4);
  put(b.group, ball(0.055, skin, 16), 0, 0.245, 0); put(b.group, cyl(0.003, 0.06, 0.15, red, 16), 0, 0.345, -0.01, -0.12); put(b.group, ball(0.048, w, 12), 0, 0.205, 0.03).scale.set(1, 1.25, 0.7); put(b.group, ball(0.014, skin, 8), 0, 0.24, 0.056);
  for (const s of [-1, 1]) { put(b.group, capsule(0.018, 0.07, blue), s * 0.075, 0.19, 0.03, blind ? -1.0 : 0, 0, s * (blind ? 0.5 : 0.25)); put(b.group, ball(0.02, skin, 10), blind ? s * 0.024 : s * 0.09, blind ? 0.258 : 0.13, blind ? 0.06 : 0.035); if (!blind) put(b.group, ball(0.009, dark(b), 8), s * 0.02, 0.258, 0.05); }
});

registerProp('milchflaschen', (b) => {
  const g = b.m({ color: 'white', roughness: 0.15 } as never), m = b.m('metal');
  for (let i = 0; i < 4; i++) { const x = (i % 2) * 0.1 - 0.05, z = Math.floor(i / 2) * 0.1 - 0.05; put(b.group, cyl(0.035, 0.035, 0.15, g, 14), x, 0.09, z); put(b.group, cyl(0.018, 0.034, 0.06, g, 14), x, 0.195, z); put(b.group, cyl(0.02, 0.02, 0.012, b.m({ color: i ? 'sky' : 'coral', roughness: 0.3 } as never), 12), x, 0.23, z); }
  for (const s of [-1, 1]) { rod(b.group, [s * 0.1, 0.08, -0.1], [s * 0.1, 0.08, 0.1], 0.004, m, 5); rod(b.group, [-0.1, 0.08, s * 0.1], [0.1, 0.08, s * 0.1], 0.004, m, 5); }
});

registerProp('laub', (b) => {
  // Verstreutes Laub. params: w, d, n
  const w = b.p('w', 3), d = b.p('d', 2), r = rng(b.id), cols = ['orange', 'brown', 'sun', 'coral'];
  for (let i = 0; i < b.p('n', 60); i++) put(b.group, cyl(0.03 + r() * 0.025, 0.03, 0.002, b.m({ color: cols[Math.floor(r() * 4)], roughness: 0.9 } as never), 5), (r() - 0.5) * w, 0.008 + r() * 0.01, (r() - 0.5) * d, (r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6).scale.x = 0.55;
});

registerProp('blumenkasten', (b) => {
  const w = b.p('w', 1.6), r = rng(b.id), cols = ['coral', 'sun', 'white', 'coral'], tot = b.p('tot', false);
  put(b.group, rbox(w, 0.17, 0.2, b.m('wood'), 0), 0, 0, 0.11); put(b.group, rbox(w - 0.03, 0.01, 0.17, dark(b), 0), 0, 0.083, 0.11);
  for (let i = 0; i < w * 14; i++) { const x = (r() - 0.5) * (w - 0.1), z = 0.05 + r() * 0.12, h = tot ? 0.04 + r() * 0.06 : 0.09 + r() * 0.12, lean = (r() - 0.5) * (tot ? 0.35 : 0.08); rod(b.group, [x, 0.08, z], [x + lean, 0.08 + h, z + 0.03], 0.004, b.m({ color: tot ? 'brown' : 'mint' }), 4); if (!tot) { for (let k = 0; k < 5; k++) put(b.group, ball(0.016, b.m({ color: cols[i % 4], roughness: 0.7 } as never), 6), x + lean + Math.cos(k * 1.257) * 0.018, 0.085 + h, z + 0.03 + Math.sin(k * 1.257) * 0.018).scale.y = 0.5; put(b.group, ball(0.03, b.m({ color: 'mint', grime: 0.6 }), 6), x, 0.11, z).scale.y = 0.6; } }
});

registerProp('sonnenlicht', (b) => {
  /**
   * Morgensonne durch ein Fenster: heller Fleck mit Sprossenschatten am Boden und ein Lichtband in der Luft.
   * Ursprung am Boden unter der Fenstermitte, +Z in den Raum. params: w, sill, h, schraeg (seitlicher Versatz je Meter), flach (Länge je Meter Höhe)
   */
  const w = b.p('w', 1.8), y0 = b.p('sill', 0.9), y1 = y0 + b.p('h', 1.3), sl = b.p('schraeg', 0.45), run = b.p('flach', 1.05);
  if (typeof document === 'undefined') return;
  const tex = (beam: boolean): THREE.CanvasTexture => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      // Weiche Kanten aus übereinanderliegenden Rechtecken (ctx.filter gibt es in Safari nicht)
      g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = 'rgba(255,255,255,0.32)'; for (let k = 1; k < 9; k++) g.fillRect(k, k, 128 - 2 * k, 128 - 2 * k);
      if (!beam) { g.fillStyle = 'rgba(0,0,0,0.45)'; for (let k = 0; k < 3; k++) { g.fillRect(59 + k, 0, 10 - 2 * k, 128); g.fillRect(0, 43 + k, 128, 8 - 2 * k); } }
      const v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, beam ? '#000' : 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, 128, 128);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const quad = (p: number[], map: THREE.Texture, base: number): void => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: p.length / 12 }, () => [0, 1, 1, 1, 0, 0, 1, 0]).flat(), 2)); geo.setIndex(Array.from({ length: p.length / 12 }, (_, k) => [0, 2, 1, 1, 2, 3].map((n) => n + k * 4)).flat());
    const mat = new THREE.MeshBasicMaterial({ map, color: 0xffc27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: base });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'label'; mesh.renderOrder = 3; mesh.userData.dispose = () => { geo.dispose(); mat.dispose(); map.dispose(); };
    b.group.add(mesh);
    // Die Sonne geht mit dem Verfall unter
    b.onUpdate(() => { mat.opacity = base * Math.max(0, 1 - decayOf(b) * 3.2); mesh.visible = mat.opacity > 0.004; });
  };
  const z0 = y0 * run, z1 = y1 * run, h = w / 2, f = 0.03, beam = tex(true);
  quad([-h + y1 * sl, f, z1, h + y1 * sl, f, z1, -h + y0 * sl, f, z0, h + y0 * sl, f, z0], tex(false), 0.5);
  quad(Array.from({ length: 5 }, (_, k) => { const y = y0 + ((k + 0.5) / 5) * (y1 - y0); return [-h, y, 0.02, h, y, 0.02, -h + y * sl, 0.03, y * run, h + y * sl, 0.03, y * run]; }).flat(), beam, 0.05);
});
