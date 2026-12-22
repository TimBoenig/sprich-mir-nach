import * as THREE from 'three';
import { ball, capsule, cyl, disc, label, part, put, rbox } from '../build/shapes';
import { istGruen } from '../build/gruen';
import { bildnis, landschaft } from '../build/gemalt';
import { bildFlaeche } from '../build/bilder';
import { registerProp, wechselBild, type PropBuild } from './registry';
import { tr } from '../../i18n/lang';

/** Möbel und Dekoration für Studio Morgenrot (Einrichtung um 1979). Lokale Achsen: +Z vorne, Ursprung am Boden. */

const deg = THREE.MathUtils.degToRad;

/** Einfaches benutzbares Objekt, das nur ein Ereignis auslöst (der Rest ist Sache von Story und Horror). */
function simpleUse(b: PropBuild, kind: string, prompt: string | null, onUse?: () => void): void {
  if (!prompt) return;
  let text: string | null = prompt;
  b.interact({ id: b.id, kind, object: b.group, enabled: true, prompt: () => text, use: () => onUse?.() });
  b.api('setPrompt', ((t: string | null) => { text = t; }) as never);
}

registerProp('theke', (b) => {
  // Empfangstresen: gerippte Front, Sockel, überstehende Platte mit Metallkante, dahinter Schubladen
  const w = b.p('w', 2.6), col = b.m({ color: b.p('color', 'mint'), roughness: 0.4 } as never), metal = b.m('metal');
  put(b.group, rbox(w, 0.92, 0.5, col, 0.02), 0, 0.54, -0.01);
  put(b.group, rbox(w - 0.08, 0.08, 0.44, b.m({ color: 'black' }), 0), 0, 0.04, -0.01);
  const n = Math.round(w / 0.09);
  for (let i = 0; i < n; i++) put(b.group, cyl(0.036, 0.036, 0.8, b.m('wood'), 8), -w / 2 + (i + 0.5) * (w / n), 0.52, 0.25);
  put(b.group, rbox(w + 0.12, 0.06, 0.72, b.m('wood'), 0.02), 0, 1.03, 0.02);
  put(b.group, rbox(w + 0.13, 0.018, 0.73, metal, 0), 0, 0.995, 0.02);
  for (let i = 0; i < 4; i++) for (const y of [0.3, 0.56, 0.82]) { const x = -w / 2 + (i + 0.5) * (w / 4); put(b.group, rbox(w / 4 - 0.04, 0.23, 0.015, col, 0), x, y, -0.268); put(b.group, rbox(0.1, 0.014, 0.02, metal, 0), x, y + 0.06, -0.28); }
  const top = new THREE.Object3D(); put(b.group, top, 0, 1.06, 0);
  b.anchor('top', top);
  b.collide(w + 0.1, 0.7, 1.1);
});

/** Polsterstück: runde Kanten, gewölbte Oberfläche und Knopfheftung. */
function polster(parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, rx = 0): THREE.Mesh {
  return put(parent, rbox(w, h, d, mat, -Math.min(h, d, w) * 0.38), x, y, z, rx);
}


registerProp('sofa', (b) => {
  const w = b.p('w', 1.8), col = b.m({ color: b.p('color', 'sun'), pattern: 'carpet', patternScale: 0.02, patternStrength: 0.2, roughness: 1 } as never), light = b.m({ color: b.p('cushion', 'cream'), pattern: 'carpet', patternScale: 0.02, patternStrength: 0.2, roughness: 1 } as never), wood = b.m('wood');
  put(b.group, rbox(w, 0.1, 0.78, wood, 0.02), 0, 0.2, 0);
  put(b.group, rbox(w - 0.3, 0.16, 0.74, col, 0.02), 0, 0.31, 0);
  for (const s of [-1, 1]) { polster(b.group, 0.19, 0.4, 0.78, col, s * (w / 2 - 0.1), 0.44, 0); put(b.group, rbox(0.17, 0.025, 0.7, wood, 0.01), s * (w / 2 - 0.1), 0.65, 0.01); }
  const n = Math.max(1, Math.round((w - 0.4) / 0.7)), cw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.2 + cw * (i + 0.5);
    polster(b.group, cw - 0.015, 0.17, 0.6, light, x, 0.475, 0.06);
    polster(b.group, cw - 0.015, 0.46, 0.2, col, x, 0.72, -0.27, deg(-10));
    for (const dx of [-0.16, 0.16]) for (const dy of [0.64, 0.82]) put(b.group, ball(0.014, wood, 6), x + dx, dy, -0.165 - (dy - 0.72) * 0.18);
  }
  polster(b.group, 0.36, 0.34, 0.13, b.m({ color: 'coral', pattern: 'carpet', roughness: 1 } as never), w / 2 - 0.38, 0.7, 0.0, deg(-22)).rotation.z = 0.2;
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [-0.3, 0.3]) put(b.group, cyl(0.026, 0.016, 0.16, wood, 10), x, 0.08, z);
  b.collide(w, 0.8, 0.85);
});

registerProp('sessel', (b) => {
  const col = b.m({ color: b.p('color', 'mint'), pattern: 'carpet', patternScale: 0.02, patternStrength: 0.2, roughness: 1 } as never), light = b.m({ color: 'cream', pattern: 'carpet', patternScale: 0.02, patternStrength: 0.2, roughness: 1 } as never), wood = b.m('wood');
  put(b.group, rbox(0.78, 0.1, 0.74, wood, 0.02), 0, 0.2, 0);
  put(b.group, rbox(0.5, 0.16, 0.7, col, 0.02), 0, 0.31, 0);
  polster(b.group, 0.62, 0.62, 0.2, col, 0, 0.7, -0.28, deg(-9));
  for (const s of [-1, 1]) { polster(b.group, 0.17, 0.4, 0.76, col, s * 0.32, 0.44, 0); put(b.group, rbox(0.15, 0.025, 0.66, wood, 0.01), s * 0.32, 0.65, 0.01); polster(b.group, 0.13, 0.3, 0.2, col, s * 0.3, 0.86, -0.23, deg(-9)); }
  polster(b.group, 0.48, 0.17, 0.58, light, 0, 0.475, 0.07);
  for (const dx of [-0.13, 0.13]) for (const dy of [0.7, 0.88]) put(b.group, ball(0.013, wood, 6), dx, dy, -0.175 - (dy - 0.7) * 0.16);
  for (const x of [-0.3, 0.3]) for (const z of [-0.28, 0.28]) put(b.group, cyl(0.025, 0.016, 0.16, wood, 10), x, 0.08, z);
  b.collide(0.8, 0.78, 0.85);
});

registerProp('couchtisch', (b) => {
  const r = b.p('r', 0.45);
  put(b.group, cyl(r, r, 0.05, b.m('wood'), 20), 0, 0.42, 0);
  put(b.group, cyl(0.05, 0.05, 0.38, b.m('metal'), 8), 0, 0.2, 0);
  put(b.group, cyl(r * 0.6, r * 0.65, 0.03, b.m('metal'), 16), 0, 0.015, 0);
  const top = new THREE.Object3D(); put(b.group, top, 0, 0.445, 0);
  b.anchor('top', top);
  b.collide(r * 1.7, r * 1.7, 0.45);
});

registerProp('tisch', (b) => {
  const w = b.p('w', 1.4), d = b.p('d', 0.8), h = b.p('h', 0.74);
  put(b.group, rbox(w, 0.05, d, b.m(b.p('top', 'wood')), 0.02), 0, h - 0.025, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(b.group, rbox(0.06, h - 0.05, 0.06, b.m('wood'), 0.015), sx * (w / 2 - 0.07), (h - 0.05) / 2, sz * (d / 2 - 0.07));
  const top = new THREE.Object3D(); put(b.group, top, 0, h, 0);
  b.anchor('top', top);
  b.collide(w, d, h);
});

registerProp('stuhl', (b) => {
  // Stapelstuhl: gebogene Schale auf Stahlrohr
  const col = b.m({ color: b.p('color', 'sun'), roughness: 0.4 } as never), metal = b.m('metal');
  put(b.group, rbox(0.44, 0.035, 0.42, col, -0.015), 0, 0.46, 0.01);
  put(b.group, rbox(0.44, 0.035, 0.06, col, -0.015), 0, 0.452, 0.225, deg(35));
  put(b.group, rbox(0.42, 0.1, 0.03, col, -0.013), 0, 0.53, -0.2, deg(-28));
  put(b.group, rbox(0.42, 0.34, 0.03, col, -0.013), 0, 0.77, -0.235, deg(-7));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) put(b.group, cyl(0.013, 0.013, 0.46, metal, 8), sx * 0.195, 0.225, sz * 0.18, deg(sz * -5), 0, deg(sx * 4));
    put(b.group, cyl(0.012, 0.012, 0.5, metal, 8), sx * 0.18, 0.67, -0.245, deg(-7));
    put(b.group, cyl(0.011, 0.011, 0.37, metal, 6), sx * 0.185, 0.44, 0, Math.PI / 2);
  }
  put(b.group, cyl(0.011, 0.011, 0.37, metal, 6), 0, 0.2, -0.19, 0, 0, Math.PI / 2);
  b.collide(0.46, 0.46, 0.95);
});

registerProp('hocker', (b) => {
  const h = b.p('h', 0.55);
  put(b.group, cyl(0.19, 0.19, 0.07, b.m({ color: b.p('color', 'orange') }), 16), 0, h, 0);
  put(b.group, cyl(0.025, 0.025, h, b.m('metal'), 8), 0, h / 2, 0);
  put(b.group, cyl(0.2, 0.22, 0.03, b.m('metal'), 16), 0, 0.015, 0);
  b.collide(0.4, 0.4, h + 0.05);
});

// ---- Blätter: ein gebogenes Blatt mit Mittelrippe, einmal je Form angelegt
const leafCache = new Map<string, THREE.BufferGeometry>();
/** Blatt entlang +Z, Ansatz im Ursprung. bend biegt die Spitze nach unten, fold knickt es an der Mittelrippe. */
function leafGeo(len: number, w: number, bend: number, fold = 0.25): THREE.BufferGeometry {
  const key = `${len.toFixed(2)}|${w.toFixed(2)}|${bend.toFixed(2)}|${fold}`;
  let g = leafCache.get(key);
  if (!g) {
    g = new THREE.PlaneGeometry(1, 1, 2, 4);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const side = p.getX(i) * 2, t = p.getY(i) + 0.5;
      const half = (w / 2) * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94) ** 0.75);
      p.setXYZ(i, side * half, -bend * len * t * t + Math.abs(side) * half * fold, t * len * (1 - bend * 0.25 * t));
    }
    g.computeVertexNormals();
    leafCache.set(key, g);
  }
  return g;
}
const leafMat = (b: PropBuild, i: number) => b.m({ color: i % 3 === 0 ? 'mint' : 'laub', pattern: 'none', grime: 0.9, doubleSided: true, roughness: 0.55 } as never);
export function leaf(b: PropBuild, parent: THREE.Object3D, i: number, len: number, w: number, bend: number, x: number, y: number, z: number, yaw: number, lift: number): void {
  const holder = put(parent, new THREE.Group(), x, y, z, 0, yaw, 0);
  put(holder, new THREE.Mesh(leafGeo(len, w, bend), leafMat(b, i)), 0, 0, 0, -lift).castShadow = true;
}


registerProp('pflanze', (b) => {
  const s = b.p('size', 1), kind = b.p<string>('kind', 'busch'), pot = b.p('pot', 'orange');
  let seed = 3; for (const c of b.id) seed = (seed * 31 + c.charCodeAt(0)) % 2147483647;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clay = b.m({ color: pot, grime: 0.8, roughness: 0.45 } as never);
  put(b.group, cyl(0.2 * s, 0.14 * s, 0.3 * s, clay, 16), 0, 0.15 * s, 0);
  put(b.group, cyl(0.215 * s, 0.205 * s, 0.05 * s, clay, 16), 0, 0.3 * s, 0);
  put(b.group, cyl(0.185 * s, 0.185 * s, 0.01, b.m({ color: 'black', grime: 1.5 }), 14), 0, 0.327 * s, 0);
  if (kind === 'palme') {
    // Zimmerpalme: geringelter Stamm, überhängende Wedel aus einzelnen Fiedern
    for (let i = 0; i < 7; i++) put(b.group, cyl((0.032 - i * 0.0015) * s, (0.04 - i * 0.002) * s, 0.115 * s, b.m({ color: 'wood', grime: 1.4 }), 8), Math.sin(i * 0.5) * 0.012 * s, (0.38 + i * 0.11) * s, 0);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rnd() * 0.4, lift = 0.25 + rnd() * 0.75, len = (0.6 + rnd() * 0.2) * s;
      const frond = put(b.group, new THREE.Group(), 0.0, 1.12 * s, 0, 0, a, 0);
      for (let k = 1; k <= 8; k++) {
        const t = k / 8, z = t * len * 0.95, y = (lift * t - 1.05 * t * t) * len, fl = (0.24 - Math.abs(t - 0.45) * 0.24) * s;
        for (const side of [-1, 1]) leaf(b, frond, i, fl, 0.035 * s, 0.5, 0, y, z, side * (1.15 - t * 0.55), 0.1 - t * 0.5);
        const t0 = (k - 1) / 8, y0 = (lift * t0 - 1.05 * t0 * t0) * len, z0 = t0 * len * 0.95;
        put(frond, cyl(0.004 * s, 0.006 * s, Math.hypot(z - z0, y - y0), leafMat(b, 1), 4), 0, (y + y0) / 2, (z + z0) / 2, Math.PI / 2 - Math.atan2(y - y0, z - z0));
      }
    }
  } else {
    // Gummibaum: mehrere Triebe, große Blätter im Wechsel
    for (let st = 0; st < 5; st++) {
      const a = st * 1.3 + rnd(), out = st ? 0.09 + rnd() * 0.05 : 0, top = (st ? 0.75 + rnd() * 0.3 : 1.15) * s;
      const x0 = Math.cos(a) * out * 0.5 * s, z0 = Math.sin(a) * out * 0.5 * s, x1 = Math.cos(a) * out * 2.2 * s, z1 = Math.sin(a) * out * 2.2 * s;
      const n = Math.round((top / s - 0.4) / 0.075);
      const dir = new THREE.Vector3(x1 - x0, top - 0.3 * s, z1 - z0), stem = put(b.group, cyl(0.007 * s, 0.013 * s, dir.length(), b.m({ color: 'wood' }), 5), (x0 + x1) / 2, (top + 0.3 * s) / 2, (z0 + z1) / 2);
      stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      for (let k = 0; k <= n; k++) { const t = 0.15 + (0.85 * k) / n; leaf(b, b.group, st + k, (0.2 + rnd() * 0.08) * s, 0.1 * s, 0.25 + rnd() * 0.35, x0 + (x1 - x0) * t, 0.3 * s + (top - 0.3 * s) * t, z0 + (z1 - z0) * t, k * 2.4 + st, k === n ? 1.2 : 0.55 - rnd() * 0.5); }
    }
  }
  istGruen(b.group, 0.22 * s);
  b.collide(0.42 * s, 0.42 * s, 1.2 * s);
});

registerProp('regal', (b) => {
  const w = b.p('w', 1.0), h = b.p('h', 1.9), d = b.p('d', 0.34), fill = b.p<string>('fill', 'baender');
  const wood = b.m('wood');
  for (const s of [-1, 1]) put(b.group, rbox(0.04, h, d, wood, 0.012), s * (w / 2 - 0.02), h / 2, 0);
  put(b.group, rbox(w, h, 0.02, b.m({ color: 'cream' }), 0.005), 0, h / 2, -d / 2 + 0.01);
  const levels = Math.max(2, Math.round(h / 0.42));
  const cols = ['sun', 'mint', 'sky', 'lilac', 'cream', 'orange'];
  let seed = Math.round(w * 97 + h * 31 + b.id.length * 7);
  const rnd = () => { seed = (seed * 16807 + 11) % 2147483647; return (seed % 1000) / 1000; };
  for (let i = 0; i <= levels; i++) {
    const y = 0.03 + (i / levels) * (h - 0.06);
    put(b.group, rbox(w - 0.06, 0.035, d, wood, 0), 0, y, 0);
    if (i === levels || fill === 'leer') continue;
    let x = -w / 2 + 0.07;
    while (x < w / 2 - 0.12) {
      const bw = fill === 'akten' ? 0.07 : 0.05 + rnd() * 0.05, bh = fill === 'akten' ? 0.3 : 0.2 + rnd() * 0.1;
      if (rnd() > 0.18) put(b.group, rbox(bw, bh, d * 0.7, b.m({ color: cols[Math.floor(rnd() * (fill === 'akten' ? 3 : 5))] }), 0), x + bw / 2, y + 0.02 + bh / 2, 0.02);
      x += bw + 0.012;
    }
  }
  b.collide(w, d, h);
});

registerProp('stehlampe', (b) => {
  put(b.group, cyl(0.16, 0.18, 0.04, b.m('metal'), 14), 0, 0.02, 0);
  put(b.group, cyl(0.018, 0.018, 1.45, b.m('metal'), 6), 0, 0.75, 0);
  put(b.group, cyl(0.15, 0.24, 0.3, b.m({ color: b.p('color', 'sun') }), 14), 0, 1.55, 0);
  const bulb = put(b.group, part('bulb'), 0, 1.5, 0);
  put(bulb, ball(0.06, b.glow('sun'), 8));
  b.anchor('bulb', bulb);
  b.collide(0.3, 0.3, 1.7);
});

registerProp('teppich', (b) => {
  const w = b.p('w', 2.4), d = b.p('d', 1.6), col = b.m({ color: b.p('color', 'orange') });
  if (b.p('round', false)) put(b.group, cyl(w / 2, w / 2, 0.015, col, 28), 0, 0.008, 0);
  else {
    put(b.group, rbox(w, 0.015, d, col, 0.006), 0, 0.008, 0);
    const inner = b.p('inner', ''), s = Math.min(w, d);
    // Ohne eigene Innenfarbe: ineinander liegende Rahmen, wie man sie 1979 kaufte
    if (inner) put(b.group, rbox(w - 0.3, 0.017, d - 0.3, b.m({ color: inner }), 0.006), 0, 0.009, 0);
    else ['brown', 'clay', 'orange', 'brown', 'sun', 'clay'].forEach((c, k) => { const e = 0.14 + k * s * 0.135; if (s - e > 0.12) put(b.group, rbox(w - e, 0.016 + k * 0.0014, d - e, b.m({ color: c, pattern: 'carpet', roughness: 1 } as never), 0.006), 0, 0.009 + k * 0.0007, 0); });
  }
});

registerProp('bild', (b) => {
  const w = b.p('w', 0.7), h = b.p('h', 0.5), motif = b.p<string>('motif', 'sonne');
  put(b.group, rbox(w, h, 0.035, b.m('wood'), 0.012), 0, 0, 0.018);
  put(b.group, rbox(w - 0.05, h - 0.05, 0.006, b.m({ color: 'paper' }), 0), 0, 0, 0.034);
  let nr = 0; for (const c of b.id) nr += c.charCodeAt(0);
  const paint = (vorgabe: string, ersatz: (g: CanvasRenderingContext2D, W: number, H: number) => void): void => {
    const ref = b.p('bild', vorgabe);
    wechselBild(b, put(b.group, bildFlaeche(w - 0.09, h - 0.09, ref, ersatz), 0, 0, 0.0385), ref);
  };
  if (motif === 'sonne') paint('landschaft', (g, W, H) => landschaft(g, W, H, nr));
  // Porträt ohne Gesicht: am Anfang harmlos, später nicht mehr.
  else if (motif === 'portrait') paint(`gaeste_leer:${nr % 8}`, (g, W, H) => bildnis(g, 0, 0, W, H, nr, 'leer'));
  else {
    put(b.group, disc(h * 0.18, b.m({ color: 'orange' })), -w * 0.15, 0.02, 0.045);
    put(b.group, rbox(w * 0.3, h * 0.3, 0.004, b.m({ color: 'sun' }), 0.001), w * 0.14, -0.03, 0.044, 0, 0, deg(20));
  }
});

registerProp('uhr', (b) => {
  const r = b.p('r', 0.18);
  put(b.group, cyl(r, r, 0.04, b.m({ color: 'sun' }), 20), 0, 0, 0.02, Math.PI / 2);
  put(b.group, cyl(r * 0.86, r * 0.86, 0.042, b.m({ color: 'paper' }), 20), 0, 0, 0.022, Math.PI / 2);
  const ink = b.m({ color: 'ink' });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(b.group, rbox(0.012, i % 3 ? 0.02 : 0.04, 0.004, ink, 0), Math.sin(a) * r * 0.72, Math.cos(a) * r * 0.72, 0.045, 0, 0, -a); }
  const hour = put(b.group, part('hour'), 0, 0, 0.048), minute = put(b.group, part('minute'), 0, 0, 0.052);
  put(hour, rbox(0.018, r * 0.45, 0.005, ink, 0), 0, r * 0.2, 0);
  put(minute, rbox(0.012, r * 0.7, 0.005, ink, 0), 0, r * 0.32, 0);
  // Standard: 9:41 morgens, läuft in Echtzeit weiter. stop() hält sie an, setTime stellt sie.
  let minutes = b.p('time', 9 * 60 + 41), running = b.p('running', true), speed = 1;
  const show = () => { minute.rotation.z = -((minutes % 60) / 60) * Math.PI * 2; hour.rotation.z = -((minutes % 720) / 720) * Math.PI * 2; };
  show();
  b.onUpdate((dt) => { if (running) { minutes += (dt / 60) * speed; show(); } });
  b.api('setTime', ((h: number, m: number) => { minutes = h * 60 + m; show(); }) as never);
  b.api('setRunning', ((on: boolean, factor = 1) => { running = on; speed = factor; }) as never);
});

registerProp('logo', (b) => {
  // Sonnenaufgang von Studio Morgenrot
  const s = b.p('size', 1);
  put(b.group, disc(0.42 * s, b.m({ color: 'sun' }), 24, Math.PI), 0, 0, 0.012);
  put(b.group, disc(0.26 * s, b.m({ color: 'orange' }), 20, Math.PI), 0, 0, 0.016);
  for (let i = 0; i < 7; i++) { const a = deg(15 + i * 25); put(b.group, rbox(0.16 * s, 0.045 * s, 0.01, b.m({ color: 'sun' }), 0.004), Math.cos(a) * 0.58 * s, Math.sin(a) * 0.58 * s, 0.012, 0, 0, a); }
  put(b.group, rbox(1.5 * s, 0.05 * s, 0.02, b.m({ color: 'ink' }), 0.008), 0, -0.03 * s, 0.014);
  const text = put(b.group, b.sign(b.p('text', 'STUDIO MORGENROT'), { width: 1.5 * s, aspect: 7 }), 0, -0.2 * s, 0.012);
  b.anchor('text', text);
  b.api('setText', ((t: string) => text.userData.setText(t)) as never);
});

registerProp('schild', (b) => {
  const w = b.p('w', 0.6), aspect = b.p('aspect', 4);
  put(b.group, rbox(w + 0.04, w / aspect + 0.04, 0.02, b.m('wood'), 0.008), 0, 0, 0.01);
  const text = put(b.group, (b.p('glow', false) ? label : b.sign)(b.p('text', ''), { width: w, aspect }), 0, 0, 0.022);
  b.anchor('text', text);
  b.api('setText', ((t: string) => text.userData.setText(t)) as never);
  b.api('setColors', ((bg: string, fg: string) => text.userData.setColors(bg, fg)) as never);
});

registerProp('garderobe', (b) => {
  put(b.group, cyl(0.2, 0.22, 0.04, b.m('wood'), 14), 0, 0.02, 0);
  put(b.group, cyl(0.025, 0.025, 1.7, b.m('wood'), 8), 0, 0.87, 0);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; put(b.group, cyl(0.012, 0.012, 0.2, b.m('wood'), 6), Math.cos(a) * 0.08, 1.62, Math.sin(a) * 0.08, deg(55) * Math.sin(a), 0, -deg(55) * Math.cos(a)); }
  if (b.p('coat', true)) put(b.group, capsule(0.14, 0.6, b.m({ color: b.p('color', 'sky') })), 0.16, 1.15, 0).scale.z = 0.5;
  b.collide(0.4, 0.4, 1.75);
});

registerProp('telefon', (b) => {
  // Wählscheibentelefon. api.ring(true) lässt es wackeln; den Klingelton macht der Ton-Thread.
  const body = put(b.group, part('body'), 0, 0, 0);
  const col = b.m({ color: b.p('color', 'orange') });
  put(body, rbox(0.22, 0.09, 0.2, col, 0.03), 0, 0.045, 0);
  put(body, cyl(0.06, 0.06, 0.012, b.m({ color: 'paper' }), 14), 0, 0.095, 0.02);
  const hs = put(body, part('hoerer'), 0, 0.13, -0.04);
  put(hs, capsule(0.028, 0.2, col), 0, 0, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) put(hs, cyl(0.04, 0.035, 0.04, col, 10), s * 0.11, -0.025, 0);
  let ringing = false;
  b.onUpdate((_dt, t) => { body.rotation.z = ringing && t % 3 < 1.4 ? Math.sin(t * 60) * 0.035 : 0; });
  b.api('ring', ((on: boolean) => { ringing = on; }) as never);
  b.api('setHandset', ((on: boolean) => { hs.visible = on; }) as never);
  // Hörer liegt neben dem Apparat (true) oder auf der Gabel (false).
  b.api('layHandset', ((on: boolean) => { hs.visible = true; hs.position.set(on ? -0.27 : 0, on ? 0.03 : 0.13, on ? 0.03 : -0.04); hs.rotation.set(on ? Math.PI / 2 : 0, on ? 1.1 : 0, 0); }) as never);
  b.anchor('speaker', hs);
  simpleUse(b, 'telefon', b.p('prompt', tr('Abheben')));
});

registerProp('kiste', (b) => {
  const w = b.p('w', 0.5), h = b.p('h', 0.4), d = b.p('d', 0.4);
  put(b.group, rbox(w, h, d, b.m({ color: b.p('color', 'wood') }), 0.015), 0, h / 2, 0);
  put(b.group, rbox(w * 0.3, 0.004, d + 0.004, b.m({ color: 'cream' }), 0), 0, h - 0.001, 0);
  b.collide(w, d, h);
});

registerProp('lichtschalter', (b) => {
  put(b.group, rbox(0.09, 0.09, 0.015, b.m({ color: 'paper' }), 0.008), 0, 0, 0.008);
  const rocker = put(b.group, part('wippe'), 0, 0, 0.018);
  put(rocker, rbox(0.045, 0.06, 0.014, b.m({ color: 'cream' }), 0.005));
  const room = b.p('room', b.roomId);
  const show = () => { rocker.rotation.x = b.ctx.roomLightsOn(room) ? deg(-10) : deg(10); };
  show();
  b.onUpdate(show);
  b.interact({ id: b.id, kind: 'lichtschalter', object: b.group, enabled: true, range: 1.8, prompt: () => (b.ctx.roomLightsOn(room) ? tr('Licht aus') : tr('Licht an')), use: () => b.ctx.setRoomLights(room, !b.ctx.roomLightsOn(room), 'player') });
});

registerProp('kuechenzeile', (b) => {
  const w = b.p('w', 2.4), body = b.m({ color: b.p('color', 'sky'), roughness: 0.4 } as never), front = b.m({ color: 'cream', roughness: 0.35, grime: 1 } as never), metal = b.m('metal'), n = Math.round(w / 0.6);
  put(b.group, rbox(w, 0.78, 0.56, body, 0), 0, 0.47, 0);
  put(b.group, rbox(w - 0.04, 0.08, 0.5, b.m({ color: 'black' }), 0), 0, 0.04, -0.02);
  put(b.group, rbox(w + 0.04, 0.04, 0.62, b.m({ color: 'wood', roughness: 0.4 } as never), 0), 0, 0.88, 0);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    put(b.group, rbox(w / n - 0.02, 0.15, 0.02, front, 0), x, 0.77, 0.29); put(b.group, rbox(0.16, 0.012, 0.022, metal, 0), x, 0.79, 0.306);
    put(b.group, rbox(w / n - 0.02, 0.56, 0.02, front, 0), x, 0.4, 0.29); put(b.group, rbox(0.012, 0.14, 0.022, metal, 0), x + w / n / 2 - 0.06, 0.57, 0.306);
    put(b.group, rbox(w / n - 0.02, 0.53, 0.018, front, 0), x, 1.75, 0.04); put(b.group, rbox(0.012, 0.12, 0.02, metal, 0), x + w / n / 2 - 0.06, 1.6, 0.055);
  }
  // Fliesenspiegel, Spüle mit Hahn, Geschirr, Handtuch
  put(b.group, rbox(w, 0.56, 0.012, b.m({ color: 'cream', pattern: 'tiles', patternColor: 'orange', patternScale: 0.15, roughness: 0.25 } as never), 0), 0, 1.18, -0.29);
  put(b.group, rbox(0.52, 0.012, 0.4, metal, 0), -w / 2 + 0.45, 0.905, 0.02); put(b.group, rbox(0.4, 0.006, 0.3, b.m({ color: 'black', roughness: 0.3 } as never), 0), -w / 2 + 0.45, 0.913, 0.02);
  put(b.group, cyl(0.013, 0.013, 0.24, metal, 8), -w / 2 + 0.45, 1.02, -0.2); put(b.group, cyl(0.011, 0.011, 0.17, metal, 8), -w / 2 + 0.45, 1.13, -0.13, Math.PI / 2); for (const s of [-1, 1]) put(b.group, cyl(0.02, 0.02, 0.03, metal, 8), -w / 2 + 0.45 + s * 0.08, 0.93, -0.2);
  for (let i = 0; i < 5; i++) put(b.group, cyl(0.1, 0.07, 0.012, front, 16), -w / 2 + 0.92, 0.915 + i * 0.012, -0.05);
  put(b.group, rbox(0.24, 0.34, 0.012, b.m({ color: 'coral', pattern: 'stripes', patternColor: 'cream', patternScale: 0.05, roughness: 1 } as never), 0), -w / 2 + 0.3, 0.62, 0.315);
  // Hängeschrank
  put(b.group, rbox(w, 0.55, 0.32, body, 0), 0, 1.75, -0.13);
  const top = new THREE.Object3D(); put(b.group, top, 0, 0.9, 0.05);
  b.anchor('top', top);
  b.collide(w, 0.6, 2.05);
});

registerProp('vorhang', (b) => {
  const w = b.p('w', 1.6), h = b.p('h', 2.3), col = b.m({ color: b.p('color', 'orange') });
  put(b.group, cyl(0.015, 0.015, w + 0.2, b.m('wood'), 6), 0, h, 0.05, 0, 0, Math.PI / 2);
  const n = Math.round(w / 0.16);
  for (let i = 0; i < n; i++) put(b.group, cyl(0.07, 0.08, h - 0.05, col, 7), -w / 2 + (i + 0.5) * (w / n), h / 2, 0.05 + (i % 2) * 0.03);
  if (b.p('solid', false)) b.collide(w, 0.2, h);
});
