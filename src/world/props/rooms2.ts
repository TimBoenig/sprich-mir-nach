import * as THREE from 'three';
import { bake, ball, capsule, cyl, disc, label, part, picture, put, rbox, torus } from '../build/shapes';
import { bildFlaeche } from '../build/bilder';
import { registerProp, wechselBild, type PropBuild } from './registry';
import { Figur } from '../style/figur';
import { gipsmaske } from '../style/gestalten';
import { tr } from '../../i18n/lang';

/** Requisiten der Räume im Westflügel (Foyer, Sendesaal, Geräuschkammer, Maske) und im Untergeschoss (Heizung, Schlafsaal). */

const deg = THREE.MathUtils.degToRad;
const PI2 = Math.PI * 2;

/** Zufall je Requisite, damit gleiche Dinge nicht gleich aussehen, aber nach jedem Umbau dieselben sind. */
export function rng(id: string): () => number {
  let s = 11;
  for (let i = 0; i < id.length; i++) s = (s * 31 + id.charCodeAt(i)) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function useEvent(b: PropBuild, kind: string, prompt: string | null, onUse?: () => void): void {
  if (!prompt) return;
  let text: string | null = prompt;
  b.interact({ id: b.id, kind, object: b.group, enabled: true, prompt: () => text, use: () => onUse?.() });
  b.api('setPrompt', ((t: string | null) => { text = t; }) as never);
}

/** Stange zwischen zwei Punkten. */
export function rod(parent: THREE.Object3D, a: [number, number, number], c: [number, number, number], r: number, mat: THREE.Material, seg = 8): THREE.Mesh {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...c), dir = q.clone().sub(p);
  const m = put(parent, cyl(r, r, dir.length(), mat, seg), (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

/**
 * Leuchtfläche, die mit dem Raumlicht an- und ausgeht. Das Licht selbst steht als Lampe in der Raumbeschreibung.
 * Alle Birnen eines Elternteils werden zu einem Stück verschmolzen.
 */
export function roomGlow(b: PropBuild, parent: THREE.Object3D, make: (mat: THREE.Material) => THREE.Mesh, color = 'sun'): void {
  const on = b.glow(color, 2.2);
  const all = (parent.userData.birnen ??= {}) as Record<string, THREE.Group>;
  let holder = all[color];
  if (!holder) {
    holder = all[color] = part('birnen');
    parent.add(holder);
    const off = b.m({ color: 'cream', grime: 0.4 }), h = holder;
    let was: boolean | null = null;
    b.onUpdate(() => {
      if (was === null) bake(h);
      const l = b.ctx.roomLightsOn(b.roomId);
      if (l === was) return;
      was = l;
      h.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = l ? on : off; });
    });
  }
  holder.add(make(on));
}

/** Stoffbahn mit Falten: Kasten, dessen Vorderseite gewellt ist. Ursprung unten in der Mitte. */
function drape(w: number, h: number, folds: number, depth: number, mat: THREE.Material, seed = 0, gather = 0): THREE.Mesh {
  const nx = Math.max(8, Math.round(folds * 6)), ny = gather ? 10 : 3;
  const g = new THREE.PlaneGeometry(w, h, nx, ny);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5, v = p.getY(i) / h + 0.5;
    const wave = Math.sin(u * folds * PI2 + seed) * 0.5 + Math.sin(u * folds * 2.3 * Math.PI + seed * 3 + v) * 0.22;
    const pinch = gather ? 1 - gather * Math.exp(-((v - 0.38) ** 2) / 0.02) : 1;
    p.setXYZ(i, p.getX(i) * pinch, p.getY(i) + h / 2, wave * depth * (0.7 + 0.5 * (1 - v)));
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.userData.ownGeometry = true;
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- Allgemeine Ausstattung

const POSTERS: Record<string, { bg: string; fg: string; title: () => string; sub: () => string; art: (g: CanvasRenderingContext2D, w: number, h: number) => void }> = {
  konzert: { bg: '#b5471f', fg: '#f2e3bd', title: () => tr('DER GROSSE\nBUNTE ABEND'), sub: () => tr('Sendesaal · Samstag 20 Uhr'), art: (g, w, h) => {
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#e2b04a' : '#7a2f14'; g.beginPath(); g.moveTo(w / 2, h * 0.62); g.arc(w / 2, h * 0.62, w * 0.62, Math.PI + (i * Math.PI) / 9, Math.PI + ((i + 1) * Math.PI) / 9); g.fill(); }
    g.fillStyle = '#f2e3bd'; g.beginPath(); g.arc(w / 2, h * 0.62, w * 0.15, 0, PI2); g.fill();
    g.fillStyle = '#2a1a10'; g.fillRect(w * 0.47, h * 0.6, w * 0.06, h * 0.2);
  } },
  stimme: { bg: '#2f6f74', fg: '#f2e3bd', title: () => tr('IHRE STIMME\nBLEIBT.'), sub: () => 'STUDIO MORGENROT', art: (g, w, h) => {
    g.strokeStyle = '#e2b04a'; g.lineWidth = w * 0.022;
    for (let i = 1; i < 7; i++) { g.beginPath(); g.arc(w * 0.5, h * 0.55, w * 0.07 * i, -0.8, 0.8); g.stroke(); g.beginPath(); g.arc(w * 0.5, h * 0.55, w * 0.07 * i, Math.PI - 0.8, Math.PI + 0.8); g.stroke(); }
    g.fillStyle = '#f2e3bd'; g.beginPath(); g.ellipse(w * 0.5, h * 0.55, w * 0.11, h * 0.115, 0, 0, PI2); g.fill();
    g.fillStyle = '#2a1a10'; g.beginPath(); g.ellipse(w * 0.5, h * 0.585, w * 0.05, h * 0.028, 0, 0, PI2); g.fill();
  } },
  sonni: { bg: '#e2b04a', fg: '#5a2c12', title: () => tr('LÄCHELN\nSTECKT AN!'), sub: () => tr('Sonni zeigt, wie es geht'), art: (g, w, h) => {
    g.fillStyle = '#c96f2a'; for (let i = 0; i < 12; i++) { g.save(); g.translate(w / 2, h * 0.56); g.rotate((i * PI2) / 12); g.fillRect(-w * 0.03, -w * 0.4, w * 0.06, w * 0.12); g.restore(); }
    g.fillStyle = '#f2e3bd'; g.beginPath(); g.arc(w / 2, h * 0.56, w * 0.24, 0, PI2); g.fill();
    g.fillStyle = '#2a1a10'; for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * w * 0.085, h * 0.53, w * 0.022, 0, PI2); g.fill(); }
    g.strokeStyle = '#2a1a10'; g.lineWidth = w * 0.018; g.beginPath(); g.arc(w / 2, h * 0.56, w * 0.14, 0.25, Math.PI - 0.25); g.stroke();
  } },
  ruhe: { bg: '#d9cfb4', fg: '#2a1a10', title: () => tr('RUHE,\nBITTE.'), sub: () => tr('Hier schläft jemand.'), art: (g, w, h) => {
    g.fillStyle = '#8a4a22'; g.beginPath(); g.ellipse(w / 2, h * 0.57, w * 0.2, h * 0.17, 0, 0, PI2); g.fill();
    g.strokeStyle = '#d9cfb4'; g.lineWidth = w * 0.016; for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * w * 0.08, h * 0.55, w * 0.045, 0.2, Math.PI - 0.2); g.stroke(); }
    g.fillStyle = '#d9cfb4'; g.fillRect(w * 0.485, h * 0.56, w * 0.03, h * 0.2);
  } },
};

registerProp('plakat', (b) => {
  // Gerahmtes Plakat des Studios. params: art ('konzert' | 'stimme' | 'sonni' | 'ruhe'), w, frame
  const w = b.p('w', 0.6), h = w * 1.42, p = POSTERS[b.p('art', 'konzert')] ?? POSTERS.konzert;
  if (b.p('frame', true)) put(b.group, rbox(w + 0.05, h + 0.05, 0.025, b.m({ color: 'black', roughness: 0.4 } as never), 0.004), 0, 0, 0.0125);
  const art = b.p('art', 'konzert');
  /** Schrift, Knicke und Rand liegen über dem Motiv, damit das Plakat in beiden Sprachen stimmt. */
  const druck = (g: CanvasRenderingContext2D, W: number, H: number): void => {
    g.fillStyle = p.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = p.title().split('\n');
    let size = H * 0.095;
    g.font = `800 ${size}px "Alfa Slab One", Georgia, serif`;
    const wide = Math.max(...lines.map((l) => g.measureText(l).width));
    if (wide > W * 0.88) { size *= (W * 0.88) / wide; g.font = `800 ${size}px "Alfa Slab One", Georgia, serif`; }
    lines.forEach((l, i) => g.fillText(l, W / 2, H * 0.1 + i * size * 1.12));
    g.font = `600 ${H * 0.036}px Helvetica, Arial, sans-serif`; g.fillText(p.sub(), W / 2, H * 0.93, W * 0.9);
    // Knicke und vergilbter Rand
    g.strokeStyle = 'rgba(255,240,200,0.18)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, H * 0.5); g.lineTo(W, H * 0.505); g.moveTo(W * 0.5, 0); g.lineTo(W * 0.495, H); g.stroke();
    const e = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.72); e.addColorStop(0, 'rgba(60,35,10,0)'); e.addColorStop(1, 'rgba(60,35,10,0.42)'); g.fillStyle = e; g.fillRect(0, 0, W, H);
  };
  const motiv = put(b.group, bildFlaeche(w, h, art, (g, W, H) => { g.fillStyle = p.bg; g.fillRect(0, 0, W, H); p.art(g, W, H); druck(g, W, H); }, { px: 512, darueber: druck }), 0, 0, 0.027);
  wechselBild(b, motiv, art);
});

registerProp('wandlampe', (b) => {
  // Zwei Glastüten auf Messingplatte. Leuchtet mit dem Raumlicht. params: color
  const brass = b.m({ color: 'sun', roughness: 0.3, metalness: 0.6 } as never);
  put(b.group, rbox(0.1, 0.2, 0.02, brass, 0.004), 0, 0, 0.01);
  for (const s of [-1, 1]) {
    rod(b.group, [0, -0.02, 0.02], [s * 0.11, 0.0, 0.09], 0.008, brass, 6);
    put(b.group, cyl(0.02, 0.02, 0.03, brass, 10), s * 0.11, 0.015, 0.09);
    roomGlow(b, b.group, (m) => put(new THREE.Group(), cyl(0.055, 0.03, 0.13, m, 12), s * 0.11, 0.095, 0.09), b.p('color', 'sun'));
  }
});

registerProp('kugellampen', (b) => {
  // Traube aus Kugellampen an langen Schnüren. Ursprung an der Decke. params: n, r (Streuung), drop
  const n = b.p('n', 5), r = b.p('r', 0.5), drop = b.p('drop', 1.1), rnd = rng(b.id), cord = b.m({ color: 'black' });
  put(b.group, cyl(r * 0.5, r * 0.5, 0.05, b.m({ color: 'brown' }), 20), 0, -0.025, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI2 + 0.4, x = Math.cos(a) * r * (i % 2 ? 1 : 0.55), z = Math.sin(a) * r * (i % 2 ? 1 : 0.55), len = drop * (0.65 + 0.5 * rnd());
    rod(b.group, [x * 0.5, -0.04, z * 0.5], [x, -len, z], 0.006, cord, 4);
    put(b.group, cyl(0.03, 0.05, 0.06, b.m('metal'), 10), x, -len, z);
    roomGlow(b, b.group, (m) => put(new THREE.Group(), ball(0.13, m, 14), x, -len - 0.14, z));
  }
});

registerProp('heizkoerper', (b) => {
  const w = b.p('w', 1.0), h = b.p('h', 0.6), m = b.m({ color: 'cream', grime: 1.4, roughness: 0.4 } as never), n = Math.round(w / 0.07);
  for (let i = 0; i < n; i++) put(b.group, rbox(0.045, h, 0.09, m, 0.01), -w / 2 + (i + 0.5) * (w / n), 0.12 + h / 2, 0.075);
  for (const y of [0.17, 0.07 + h]) put(b.group, rbox(w, 0.035, 0.05, m, 0), 0, y, 0.075);
  rod(b.group, [w / 2, 0.17, 0.075], [w / 2 + 0.08, 0.17, 0.075], 0.014, m, 6);
  rod(b.group, [w / 2 + 0.08, 0, 0.075], [w / 2 + 0.08, 0.17, 0.075], 0.014, m, 6);
  put(b.group, cyl(0.03, 0.03, 0.05, b.m({ color: 'black' }), 10), w / 2 + 0.06, 0.07 + h, 0.075, 0, 0, Math.PI / 2);
  b.collide(w, 0.16, h + 0.15, { cz: 0.08 });
});

registerProp('feuerloescher', (b) => {
  const red = b.m({ color: 'coral', grime: 0.5, roughness: 0.35 } as never);
  put(b.group, rbox(0.07, 0.3, 0.02, b.m('metal'), 0), 0, 0, 0.01);
  put(b.group, cyl(0.075, 0.075, 0.38, red, 14), 0, -0.02, 0.1);
  put(b.group, ball(0.075, red, 14), 0, 0.17, 0.1).scale.y = 0.6;
  put(b.group, cyl(0.02, 0.02, 0.07, b.m({ color: 'black' }), 8), 0, 0.24, 0.1);
  put(b.group, rbox(0.03, 0.02, 0.12, b.m({ color: 'black' }), 0), 0, 0.28, 0.13);
  rod(b.group, [0.02, 0.25, 0.12], [0.085, 0.1, 0.15], 0.01, b.m({ color: 'black' }), 6);
  rod(b.group, [0.085, 0.1, 0.15], [0.07, -0.14, 0.15], 0.01, b.m({ color: 'black' }), 6);
  put(b.group, rbox(0.09, 0.11, 0.002, b.m({ color: 'paper' }), 0), 0, 0, 0.176);
});

registerProp('papierkorb', (b) => {
  const rnd = rng(b.id);
  put(b.group, cyl(0.15, 0.11, 0.32, b.m({ color: b.p('color', 'orange'), roughness: 0.5 } as never), 14), 0, 0.16, 0);
  put(b.group, cyl(0.14, 0.14, 0.01, b.m({ color: 'black' }), 14), 0, 0.318, 0);
  for (let i = 0; i < 4; i++) put(b.group, ball(0.05, b.m({ color: 'paper' }), 5), (rnd() - 0.5) * 0.15, 0.33, (rnd() - 0.5) * 0.15, rnd() * 3, rnd() * 3, 0);
  put(b.group, ball(0.045, b.m({ color: 'paper' }), 5), 0.25, 0.035, 0.1, 1, 2, 0);
});

registerProp('standascher', (b) => {
  const m = b.m({ color: 'sun', roughness: 0.3, metalness: 0.7 } as never);
  put(b.group, cyl(0.13, 0.15, 0.03, m, 16), 0, 0.015, 0);
  put(b.group, cyl(0.018, 0.018, 0.55, m, 8), 0, 0.3, 0);
  put(b.group, cyl(0.12, 0.07, 0.06, m, 16), 0, 0.6, 0);
  put(b.group, cyl(0.1, 0.1, 0.01, b.m({ color: 'clay' }), 14), 0, 0.626, 0);
  for (let i = 0; i < 4; i++) put(b.group, cyl(0.005, 0.005, 0.05, b.m({ color: 'paper' }), 5), Math.cos(i * 1.9) * 0.05, 0.645, Math.sin(i * 1.9) * 0.05, 0.9, i, 0.5);
  b.collide(0.26, 0.26, 0.65);
});

registerProp('getraenkeautomat', (b) => {
  // Leuchtender Automat. Brummt nur im Bild. params: on
  const red = b.m({ color: 'orange', roughness: 0.4 } as never), dark = b.m({ color: 'black', roughness: 0.4 } as never);
  put(b.group, rbox(0.86, 1.78, 0.62, red, 0.02), 0, 0.93, 0);
  put(b.group, rbox(0.8, 0.08, 0.56, dark, 0), 0, 0.04, 0);
  put(b.group, rbox(0.5, 0.3, 0.02, dark, 0), -0.12, 0.42, 0.312);
  put(b.group, rbox(0.12, 0.5, 0.02, b.m('metal'), 0), 0.31, 1.05, 0.315);
  put(b.group, rbox(0.05, 0.008, 0.01, dark, 0), 0.31, 1.18, 0.328);
  const front = put(b.group, part('front'), -0.09, 1.28, 0.316);
  put(front, label(tr('ERFRISCHUNG\n♪ ♪ ♪'), { width: 0.6, aspect: 1.5, glow: true, bg: '#f4d58a', fg: '#8a2f12' }));
  put(front, label(tr('Bitte sprechen Sie Ihren Wunsch.'), { width: 0.6, aspect: 7, glow: true, bg: '#5a1d0a', fg: '#f4d58a' }), 0, -0.27, 0);
  for (let i = 0; i < 4; i++) put(b.group, rbox(0.12, 0.05, 0.02, b.m({ color: ['sun', 'mint', 'coral', 'cream'][i] }), 0), -0.31 + i * 0.145, 0.83, 0.32);
  b.onUpdate((_d, t) => { front.visible = b.p('on', true) && (Math.sin(t * 2.1) > -0.985 || b.ctx.roomLightsOn(b.roomId)); });
  b.collide(0.86, 0.62, 1.85);
  useEvent(b, 'automat', b.p('prompt', null as string | null));
});

registerProp('rohre', (b) => {
  /** Rohrbündel an der Decke oder Wand. Läuft entlang X. params: len, n, r, drop (Abzweig nach unten), color */
  const len = b.p('len', 4), n = b.p('n', 3), r = b.p('r', 0.05), rnd = rng(b.id);
  const cols = [b.m({ color: b.p('color', 'cream'), grime: 1.6, roughness: 0.5 } as never), b.m({ color: 'brown', grime: 1.4, roughness: 0.45 } as never), b.m({ color: 'petrol', grime: 1.4, roughness: 0.5 } as never)];
  for (let i = 0; i < n; i++) {
    const z = i * r * 3.1, y = -(i % 2) * r * 1.4, rr = r * (0.7 + rnd() * 0.6), m = cols[i % 3];
    put(b.group, cyl(rr, rr, len, m, 10), 0, y, z, 0, 0, Math.PI / 2);
    for (let x = -len / 2 + 0.4 + rnd() * 0.5; x < len / 2; x += 1.3 + rnd()) put(b.group, cyl(rr * 1.35, rr * 1.35, 0.06, m, 10), x, y, z, 0, 0, Math.PI / 2);
  }
  for (let x = -len / 2 + 0.3; x < len / 2; x += 1.6) put(b.group, rbox(0.03, r * 5, n * r * 3.1 + 0.04, b.m('metal'), 0), x, r * 0.8, ((n - 1) * r * 3.1) / 2);
});

registerProp('lueftung', (b) => {
  const w = b.p('w', 0.5), h = b.p('h', 0.3);
  put(b.group, rbox(w, h, 0.03, b.m('metal'), 0), 0, 0, 0.015);
  put(b.group, rbox(w - 0.06, h - 0.06, 0.004, b.m({ color: 'black' }), 0), 0, 0, 0.032);
  for (let i = 0; i < 6; i++) put(b.group, rbox(w - 0.05, 0.022, 0.012, b.m('metal'), 0), 0, -h / 2 + 0.05 + (i * (h - 0.1)) / 5, 0.036, deg(35));
});

registerProp('notausgang', (b) => {
  // Grünes Leuchtschild, bleibt auch im Dunkeln an. Das Licht dazu steht als Lampe im Raum.
  put(b.group, rbox(0.5, 0.2, 0.08, b.m('metal'), 0.01), 0, 0, 0.04);
  const h = put(b.group, part('schild'), 0, 0, 0.082);
  put(h, label(b.p('text', tr('AUSGANG')), { width: 0.46, aspect: 2.8, glow: true, bg: '#0d4a2c', fg: '#a8f5c4' }));
});

registerProp('stapel', (b) => {
  // Gestapelte Bandkartons und Kisten. params: n, color
  const n = b.p('n', 5), rnd = rng(b.id), cols = ['wood', 'cream', 'orange', 'clay', 'petrol'];
  let y = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.12 + rnd() * 0.16, w = 0.34 + rnd() * 0.16, d = 0.3 + rnd() * 0.1, g = put(b.group, new THREE.Group(), (rnd() - 0.5) * 0.06, y, (rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.35, 0);
    put(g, rbox(w, h, d, b.m({ color: cols[Math.floor(rnd() * cols.length)], grime: 1 }), 0.01), 0, h / 2, 0);
    put(g, rbox(w * 0.4, h * 0.5, 0.004, b.m({ color: 'paper' }), 0), 0, h / 2, d / 2 + 0.002);
    y += h;
  }
  b.collide(0.46, 0.42, y);
});

registerProp('kabel', (b) => {
  // Kabelschlangen am Boden. params: len, n
  const n = b.p('n', 2), len = b.p('len', 2), rnd = rng(b.id);
  for (let k = 0; k < n; k++) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3(-len / 2 + (i / 6) * len, 0.012, (rnd() - 0.5) * 0.7 + k * 0.12));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.011, 5), b.m({ color: k % 2 ? 'cloth' : 'black' }));
    m.userData.ownGeometry = true; m.receiveShadow = true;
    b.group.add(m);
  }
});

registerProp('lichtschacht', (b) => {
  /** Sichtbarer Lichtkegel (Scheinwerfer, Fenster). Reine Leuchtfläche ohne Lampe. params: h, r0, r1, color, power. Ursprung an der Lampe, strahlt nach -Y. */
  const h = b.p('h', 3), r0 = b.p('r0', 0.12), r1 = b.p('r1', 0.9), pow = b.p('power', 0.16);
  const holder = put(b.group, part('kegel'));
  const col = new THREE.Color(b.p('hex', '#ffe2a8'));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uCol: { value: col }, uPow: { value: pow } },
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uCol; uniform float uPow; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); gl_FragColor = vec4(uCol * uPow * e * smoothstep(0.0, 0.9, vY), 1.0); }',
  });
  const g = new THREE.CylinderGeometry(r0, r1, h, 24, 1, true); g.translate(0, -h / 2, 0);
  const m = put(holder, new THREE.Mesh(g, mat));
  m.userData.ownGeometry = true; m.userData.dispose = () => mat.dispose(); m.renderOrder = 4;
  let on = b.p('on', true);
  b.onUpdate(() => { holder.visible = on && (b.p('always', false) || b.ctx.roomLightsOn(b.roomId)); });
  b.api('setOn', ((v: boolean) => { on = v; }) as never);
  b.group.rotation.set(deg(b.p('tiltX', 0)), b.group.rotation.y, deg(b.p('tiltZ', 0)), 'YXZ');
});

// ---------------------------------------------------------------- Foyer und Sendesaal

registerProp('kasse', (b) => {
  // Kartenschalter: Holzhäuschen mit Scheibe und Sprechloch
  const wood = b.m('wood'), w = 1.5;
  put(b.group, rbox(w, 1.0, 0.7, wood, 0.02), 0, 0.5, 0);
  put(b.group, rbox(w + 0.1, 0.05, 0.86, b.m({ color: 'brown', roughness: 0.4 } as never), 0), 0, 1.02, 0.03);
  for (const s of [-1, 1]) put(b.group, rbox(0.08, 1.3, 0.7, wood, 0), s * (w / 2 - 0.04), 1.65, 0);
  put(b.group, rbox(w + 0.06, 0.3, 0.76, wood, 0.02), 0, 2.3, 0);
  put(b.group, rbox(w - 0.16, 1.1, 0.02, b.m({ color: 'black' }), 0), 0, 1.6, -0.33);
  put(b.group, rbox(w - 0.16, 1.1, 0.012, b.m('glass'), 0), 0, 1.6, 0.3);
  put(b.group, torus(0.08, 0.008, b.m('metal')), 0, 1.45, 0.312);
  put(b.group, b.sign(b.p('text', tr('Kasse')), { width: 0.9, aspect: 4.4, bg: '#7a2f14', fg: '#f2e3bd' }), 0, 2.3, 0.386);
  put(b.group, b.sign(tr('Geschlossen.\nBitte warten Sie, bis Sie gerufen werden.'), { width: 0.5, aspect: 3.2 }), -0.35, 1.18, 0.312);
  put(b.group, rbox(0.16, 0.06, 0.1, b.m('metal'), 0), 0.4, 1.075, 0.2);
  b.collide(w, 0.8, 2.4);
});

registerProp('sitzbank', (b) => {
  const w = b.p('w', 1.6), col = b.m({ color: b.p('color', 'orange'), pattern: 'carpet', roughness: 1 } as never), leg = b.m('metal');
  put(b.group, rbox(w, 0.12, 0.46, col, 0.03), 0, 0.42, 0);
  const n = Math.round(w / 0.4); for (let i = 1; i < n; i++) put(b.group, rbox(0.008, 0.006, 0.46, b.m({ color: 'black' }), 0), -w / 2 + (i * w) / n, 0.482, 0);
  for (const s of [-1, 1]) { put(b.group, rbox(0.04, 0.36, 0.04, leg, 0), s * (w / 2 - 0.12), 0.18, 0.16); put(b.group, rbox(0.04, 0.36, 0.04, leg, 0), s * (w / 2 - 0.12), 0.18, -0.16); }
  b.collide(w, 0.46, 0.48);
});

registerProp('stuhlreihe', (b) => {
  /** Klappstühle des Saals, schauen nach +Z. params: n, pitch, up (Liste hochgeklappter Sitze) */
  const n = b.p('n', 4), pitch = b.p('pitch', 0.65), up = new Set(b.p<number[]>('up', []));
  const red = b.m({ color: 'coral', pattern: 'carpet', grime: 1.4, roughness: 1 } as never), wood = b.m('wood'), dark = b.m({ color: 'black' });
  for (let i = 0; i <= n; i++) {
    const x = (i - n / 2) * pitch;
    put(b.group, rbox(0.05, 0.6, 0.42, wood, 0), x, 0.32, 0.02);
    put(b.group, rbox(0.065, 0.03, 0.4, dark, 0), x, 0.635, 0.04);
  }
  for (let i = 0; i < n; i++) {
    const x = (i - n / 2 + 0.5) * pitch;
    put(b.group, rbox(pitch - 0.08, 0.56, 0.08, red, 0.02), x, 0.72, -0.2, deg(-9));
    put(b.group, rbox(pitch - 0.1, 0.5, 0.02, wood, 0), x, 0.7, -0.255, deg(-9));
    if (up.has(i)) put(b.group, rbox(pitch - 0.09, 0.42, 0.09, red, 0.02), x, 0.6, -0.08, deg(-12));
    else put(b.group, rbox(pitch - 0.09, 0.09, 0.42, red, 0.02), x, 0.42, 0.04);
  }
  b.collide(n * pitch + 0.05, 0.42, 0.95);
});

registerProp('buehne', (b) => {
  // Bühnenkörper: Dielen, Kante mit Rampenlichtern. Vorderkante zeigt nach +Z. params: w, d, h
  const w = b.p('w', 8), d = b.p('d', 3.6), h = b.p('h', 0.3);
  put(b.group, rbox(w, h - 0.03, d, b.m({ color: 'black' }), 0), 0, (h - 0.03) / 2, 0);
  put(b.group, rbox(w + 0.06, 0.03, d + 0.06, b.m({ color: 'wood', pattern: 'planks', patternColor: 'black', roughness: 0.35 } as never), 0), 0, h - 0.015, 0);
  put(b.group, rbox(w + 0.02, h - 0.08, 0.02, b.m({ color: 'wood', pattern: 'panel', patternColor: 'black', roughness: 0.5 } as never), 0), 0, (h - 0.06) / 2, d / 2 + 0.01);
  const n = Math.floor(w / 0.9);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.9;
    put(b.group, rbox(0.16, 0.09, 0.09, b.m('metal'), 0), x, h + 0.045, d / 2 - 0.06);
    roomGlow(b, b.group, (m) => put(new THREE.Group(), rbox(0.12, 0.05, 0.01, m, 0), x, h + 0.05, d / 2 - 0.108));
  }
});

registerProp('samtvorhang', (b) => {
  /** Schwerer Vorhang. params: w, h, color, open (0 zu, 1 zur Seite gerafft), side (-1 | 1), gather */
  const w = b.p('w', 3), h = b.p('h', 4), m = b.m({ color: b.p('color', 'coral'), grime: 1.6, roughness: 1, doubleSided: true, patternInObjectSpace: true } as never);
  const g = put(b.group, part('stoff'));
  put(g, drape(w, h, Math.round(w * 3.2), 0.075, m, b.id.length, b.p('gather', 0)));
  if (b.p('rail', true)) put(b.group, cyl(0.025, 0.025, w + 0.1, b.m({ color: 'sun', roughness: 0.3, metalness: 0.7 } as never), 8), 0, h + 0.02, 0, 0, 0, Math.PI / 2);
  // Ganz leichtes Wehen, stärker wenn das Haus verfällt
  b.onUpdate((_dt, t) => { const d = (b.ctx.style as { decay?: number }).decay ?? 0; g.rotation.x = Math.sin(t * 0.7 + b.id.length) * 0.006 * (0.4 + d * 2); });
  if (b.p('solid', false)) b.collide(w, 0.18, h);
});

registerProp('schabracke', (b) => {
  // Bogen aus Stoff über der Bühne. params: w, n
  const w = b.p('w', 9), n = b.p('n', 6), m = b.m({ color: 'coral', grime: 1.6, roughness: 1, doubleSided: true } as never), gold = b.m({ color: 'sun', roughness: 0.4 } as never);
  for (let i = 0; i < n; i++) {
    const cw = w / n, g = new THREE.PlaneGeometry(cw + 0.05, 1, 14, 6), p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) { const u = p.getX(k) / cw, v = 0.5 - p.getY(k); const sag = 0.42 + 0.38 * Math.cos(u * Math.PI); p.setXYZ(k, p.getX(k), -v * sag, Math.sin(v * 9 + Math.abs(u) * 6) * 0.045 + 0.05 * v); }
    g.computeVertexNormals();
    const mesh = put(b.group, new THREE.Mesh(g, m), (i - (n - 1) / 2) * cw, 0, 0); mesh.userData.ownGeometry = true; mesh.castShadow = true;
    put(b.group, ball(0.05, gold, 8), (i - n / 2) * cw, -0.44, 0.05);
  }
});

registerProp('fluegel', (b) => {
  // Konzertflügel, Deckel offen. Tasten zeigen nach +Z. api.press(on): die Tasten bewegen sich von selbst.
  const black = b.m({ color: 'black', roughness: 0.16, grime: 0.5 } as never), white = b.m({ color: 'white', roughness: 0.3 } as never);
  const outline = (y0: number, h: number, inset = 0): THREE.BufferGeometry => {
    const s = new THREE.Shape(), k = inset;
    s.moveTo(-0.75 + k, 0.45 - k); s.lineTo(0.75 - k, 0.45 - k); s.lineTo(0.75 - k, -0.1); s.bezierCurveTo(0.75 - k, -0.7, 0.2, -0.6, 0.05, -1.1); s.bezierCurveTo(-0.05, -1.5 + k, -0.72 + k, -1.5 + k, -0.75 + k, -1.0); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 10 }); g.rotateX(Math.PI / 2); g.translate(0, y0 + h, 0); return g;
  };
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => { const x = put(b.group, new THREE.Mesh(g, m)); x.userData.ownGeometry = true; x.castShadow = true; x.receiveShadow = true; return x; };
  add(outline(0.62, 0.3), black); add(outline(0.93, 0.006, 0.05), b.m({ color: 'brown', roughness: 0.3 } as never));
  const lid = add(outline(0, 0.025), black); lid.position.set(-0.75, 0.95, 0); lid.rotation.z = deg(38); lid.geometry.translate(0.75, 0, 0);
  rod(b.group, [0.62, 0.93, -0.1], [0.42, 1.82, -0.1], 0.012, black, 6);
  put(b.group, rbox(1.5, 0.06, 0.3, black, 0), 0, 0.62, 0.56);
  for (const s of [-1, 1]) put(b.group, rbox(0.07, 0.2, 0.32, black, 0.01), s * 0.72, 0.74, 0.56);
  put(b.group, rbox(1.38, 0.24, 0.04, black, 0), 0, 0.82, 0.41);
  const keys: THREE.Group[] = [];
  for (let i = 0; i < 12; i++) { const k = put(b.group, part('taste'), -0.63 + i * 0.1145, 0.665, 0.43); keys.push(k); put(k, rbox(0.106, 0.025, 0.22, white, 0), 0, 0, 0.12); for (let j = 0; j < 2; j++) put(k, rbox(0.018, 0.02, 0.13, black, 0), -0.025 + j * 0.05, 0.02, 0.075); for (let j = 1; j < 3; j++) put(k, rbox(0.002, 0.026, 0.22, black, 0), -0.053 + j * 0.0353, 0.001, 0.121); }
  for (const [x, z] of [[-0.62, 0.35], [0.62, 0.35], [-0.35, -1.0]] as const) { put(b.group, cyl(0.055, 0.035, 0.6, black, 10), x, 0.32, z); put(b.group, ball(0.03, b.m('metal'), 8), x, 0.03, z); }
  put(b.group, rbox(0.62, 0.3, 0.02, black, 0), 0, 1.08, 0.2, deg(-15));
  put(b.group, b.sign(tr('Morgenrot-Walzer\n— für 0417 —'), { width: 0.32, aspect: 1.1 }), 0, 1.09, 0.217, deg(-15));
  // Hocker
  put(b.group, rbox(0.7, 0.09, 0.34, black, 0.02), 0, 0.46, 1.05); for (const x of [-0.3, 0.3]) for (const z of [0.93, 1.17]) put(b.group, cyl(0.02, 0.015, 0.42, black, 6), x, 0.21, z);
  let play = false; const rnd = rng(b.id);
  keys.forEach((k) => bake(k));
  const push = keys.map(() => 0);
  b.onUpdate((dt) => { for (let i = 0; i < keys.length; i++) { if (play && rnd() < dt * 0.9) push[i] = 1; push[i] = Math.max(0, push[i] - dt * 3); keys[i].rotation.x = push[i] * 0.06; } });
  b.api('press', ((on: boolean) => { play = on; }) as never);
  b.collide(1.5, 1.95, 1.0, { cz: -0.45 }); b.collide(0.7, 0.34, 0.5, { cz: 1.05 });
});

registerProp('anzeigetafel', (b) => {
  // Große Anzeigetafel aus Glühlampen, von der Bühne aus zu lesen. api.setText, setOn, setColors
  const w = b.p('w', 3.4), aspect = b.p('aspect', 2.6), h = w / aspect;
  put(b.group, rbox(w + 0.24, h + 0.24, 0.14, b.m({ color: 'brown', roughness: 0.4 } as never), 0.02), 0, 0, 0.07);
  put(b.group, rbox(w + 0.06, h + 0.06, 0.02, b.m({ color: 'black' }), 0), 0, 0, 0.145);
  const holder = put(b.group, part('text'), 0, 0, 0.158);
  const t = put(holder, label(b.p('text', tr('BITTE\nAPPLAUS')), { width: w, aspect, glow: true, bg: '#160d06', fg: '#ffc65c', font: 'VT323, monospace' }));
  const bulbs = put(b.group, part('birnen'));
  const on = b.glow('sun', 1.8), off = b.m({ color: 'brown' });
  const list: THREE.Mesh[] = [];
  const nx = Math.round(w / 0.28), ny = Math.round(h / 0.28);
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) list.push(put(bulbs, ball(0.025, on, 6), (i / nx - 0.5) * (w + 0.15), s * (h / 2 + 0.075), 0.15));
  for (let i = 1; i < ny; i++) for (const s of [-1, 1]) list.push(put(bulbs, ball(0.025, on, 6), s * (w / 2 + 0.075), (i / ny - 0.5) * (h + 0.15), 0.15));
  // Zwei Lauflicht-Gruppen, jede zu einem Stück verschmolzen
  const groups = [part('a'), part('b')];
  list.forEach((m, i) => { const p = m.position.clone(); groups[i % 2].add(m); m.position.copy(p); });
  bulbs.add(...groups);
  groups.forEach((g) => bake(g));
  let lit = b.p('on', true), chase = b.p('chase', true), step = -1;
  b.onUpdate((_dt, time) => { const s = !lit ? 2 : chase ? Math.floor(time * 2) % 2 : 3; if (s === step) return; step = s; groups.forEach((g, k) => g.children.forEach((c) => { (c as THREE.Mesh).material = s === 3 || (s < 2 && s === k) ? on : off; })); });
  b.anchor('text', t);
  b.api('setText', ((s: string) => t.userData.setText(s)) as never);
  b.api('setColors', ((bg: string, fg: string) => t.userData.setColors(bg, fg)) as never);
  b.api('setOn', ((v: boolean) => { lit = v; holder.visible = v; }) as never);
  b.api('setChase', ((v: boolean) => { chase = v; }) as never);
});

registerProp('scheinwerfer', (b) => {
  // Bühnenscheinwerfer mit Torblenden an der Decke. Zeigt nach unten-vorn. params: tilt, color
  const dark = b.m({ color: 'black', roughness: 0.5 } as never);
  put(b.group, cyl(0.02, 0.02, 0.25, dark, 6), 0, -0.12, 0);
  const g = put(b.group, new THREE.Group(), 0, -0.36, 0, deg(b.p('tilt', 40)));
  put(g, cyl(0.12, 0.15, 0.34, dark, 14)); put(g, torus(0.15, 0.012, b.m('metal')), 0, -0.17, 0, Math.PI / 2);
  roomGlow(b, g, (m) => put(new THREE.Group(), cyl(0.12, 0.12, 0.01, m, 14), 0, -0.172, 0), b.p('color', 'cream'));
  for (let i = 0; i < 4; i++) { const f = put(g, new THREE.Group(), 0, -0.18, 0, 0, (i * Math.PI) / 2, 0); put(f, rbox(0.2, 0.16, 0.006, dark, 0), 0, -0.07, 0.17, deg(-25)); }
});

registerProp('holzlamellen', (b) => {
  // Senkrechte Holzlamellen als Saalwand. params: w, h
  const w = b.p('w', 4), h = b.p('h', 3), m = b.m({ color: 'wood', roughness: 0.45 } as never), n = Math.round(w / 0.16), rnd = rng(b.id);
  put(b.group, rbox(w, h, 0.02, b.m({ color: 'black' }), 0), 0, h / 2, 0.01);
  for (let i = 0; i < n; i++) { const d = 0.05 + Math.floor(rnd() * 3) * 0.035; put(b.group, rbox(0.09, h, d, m, 0), -w / 2 + (i + 0.5) * (w / n), h / 2, 0.02 + d / 2); }
});

registerProp('heft', (b) => {
  // Kleines Heft oder Blatt zum Lesen, liegt flach. params: text, w, aspect, color
  const w = b.p('w', 0.22), a = b.p('aspect', 0.75);
  put(b.group, rbox(w, 0.008, w / a, b.m({ color: b.p('color', 'paper') }), 0), 0, 0.004, 0);
  put(b.group, b.sign(b.p('text', ''), { width: w * 0.94, aspect: a }), 0, 0.0095, 0, -Math.PI / 2);
  useEvent(b, 'heft', b.p('prompt', tr('Lesen')));
});

// ---------------------------------------------------------------- Geräuschkammer

registerProp('geraeuschtuer', (b) => {
  // Tür im freistehenden Rahmen, führt nirgendwohin. api.knock() lässt sie zittern, api.swing(0..1) öffnet sie.
  const wood = b.m('wood');
  for (const s of [-1, 1]) { put(b.group, rbox(0.09, 2.12, 0.12, wood, 0), s * 0.47, 1.06, 0); put(b.group, rbox(0.06, 0.06, 1.0, wood, 0), s * 0.47, 0.03, 0); rod(b.group, [s * 0.47, 0.05, 0.45], [s * 0.47, 0.9, 0.05], 0.018, wood, 6); rod(b.group, [s * 0.47, 0.05, -0.45], [s * 0.47, 0.9, -0.05], 0.018, wood, 6); }
  put(b.group, rbox(1.03, 0.09, 0.12, wood, 0), 0, 2.16, 0);
  const leaf = put(b.group, part('blatt'), -0.42, 0, 0);
  put(leaf, rbox(0.84, 2.08, 0.045, b.m({ color: b.p('color', 'petrol'), grime: 1.6 }), 0), 0.42, 1.06, 0);
  for (const y of [0.55, 1.5]) for (const s of [-1, 1]) put(leaf, rbox(0.56, 0.7, 0.01, b.m({ color: 'black', grime: 0.5 }), 0), 0.42, y, s * 0.024).scale.setScalar(0.98);
  for (const y of [0.55, 1.5]) for (const s of [-1, 1]) put(leaf, rbox(0.5, 0.64, 0.014, b.m({ color: b.p('color', 'petrol'), grime: 1.6 }), 0), 0.42, y, s * 0.025);
  for (const s of [-1, 1]) put(leaf, ball(0.03, b.m({ color: 'sun', roughness: 0.3, metalness: 0.7 } as never), 10), 0.76, 1.02, s * 0.055);
  // Fünf verschiedene Schlösser
  for (let i = 0; i < 4; i++) put(leaf, rbox(0.06, 0.05, 0.03, b.m('metal'), 0), 0.78, 1.25 + i * 0.13, 0.035);
  bake(leaf);
  let shake = 0, open = 0, want = 0;
  b.onUpdate((dt, t) => { shake = Math.max(0, shake - dt * 2.5); open += (want - open) * Math.min(1, dt * 1.4); leaf.rotation.y = -open * 1.5 + Math.sin(t * 70) * shake * 0.012; });
  b.api('knock', (() => { shake = 1; }) as never);
  // Vorführen: aufreißen und zuschlagen
  let slam = 0;
  b.onUpdate((dt) => { if (slam > 0 && (slam -= dt) <= 0.32 && want > 0) { want = 0; open = 0; shake = 1; } });
  b.api('play', (() => { open = 0.45; want = 0.6; slam = 0.5; }) as never);
  b.api('swing', ((v: number) => { want = v; }) as never);
  b.collide(1.0, 0.2, 2.1);
  useEvent(b, 'geraeusch', b.p('prompt', tr('Klopfen')), () => { shake = 1; });
});

registerProp('kieskasten', (b) => {
  // Flache Holzkästen mit Kies, Sand und Laub zum Hineintreten
  const wood = b.m('wood'), rnd = rng(b.id), kinds = [['clay', 'cream', 'black'], ['sun', 'cream', 'sun'], ['brown', 'wood', 'orange']];
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * 0.64;
    put(b.group, rbox(0.58, 0.03, 0.58, b.m({ color: kinds[k][0], pattern: 'carpet', roughness: 1 } as never), 0), x, 0.045, 0);
    for (const s of [-1, 1]) { put(b.group, rbox(0.6, 0.1, 0.025, wood, 0), x, 0.05, s * 0.29); put(b.group, rbox(0.025, 0.1, 0.6, wood, 0), x + s * 0.29, 0.05, 0); }
    if (k !== 1) for (let i = 0; i < 36; i++) { const st = put(b.group, k ? rbox(0.07, 0.004, 0.05, b.m({ color: kinds[k][i % 3] }), 0) : ball(0.022, b.m({ color: kinds[k][i % 3] }), 5), x + (rnd() - 0.5) * 0.5, 0.066, (rnd() - 0.5) * 0.5, rnd() - 0.5, rnd() * 6, rnd() - 0.5); st.scale.y = k ? 1 : 0.7; }
  }
  useEvent(b, 'geraeusch', b.p('prompt', tr('Hineintreten')));
});

registerProp('geraeuschtreppe', (b) => {
  // Vier Stufen ins Nichts: links Holz, rechts Stein
  const wood = b.m('wood'), stone = b.m({ color: 'clay', grime: 1.6, roughness: 0.9 } as never);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(b.group, rbox(0.5, 0.18 * (i + 1), 0.28, s < 0 ? wood : stone, 0.01), s * 0.25, 0.09 * (i + 1), 0.42 - i * 0.28);
  put(b.group, rbox(0.04, 0.95, 0.04, wood, 0), -0.52, 1.0, -0.42); put(b.group, rbox(0.04, 0.95, 0.04, wood, 0), -0.52, 0.5, 0.42);
  rod(b.group, [-0.52, 0.97, 0.44], [-0.52, 1.47, -0.44], 0.025, wood, 8);
  b.collide(1.05, 1.15, 0.75);
  useEvent(b, 'geraeusch', b.p('prompt', tr('Stufen treten')));
});

registerProp('donnerblech', (b) => {
  // Großes hängendes Blech. api.shake()
  const wood = b.m('wood');
  for (const s of [-1, 1]) { put(b.group, rbox(0.07, 2.3, 0.07, wood, 0), s * 0.62, 1.15, 0); put(b.group, rbox(0.07, 0.06, 0.7, wood, 0), s * 0.62, 0.03, 0); }
  put(b.group, rbox(1.36, 0.07, 0.07, wood, 0), 0, 2.32, 0);
  const sheet = put(b.group, part('blech'), 0, 2.22, 0);
  const g = new THREE.PlaneGeometry(1.0, 1.6, 10, 16), p = g.getAttribute('position');
  const base = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { base[i] = Math.sin(p.getY(i) * 4) * 0.02 + p.getX(i) * p.getY(i) * 0.04; p.setZ(i, base[i]); }
  g.translate(0, -0.88, 0); g.computeVertexNormals();
  const m = put(sheet, new THREE.Mesh(g, b.m({ color: 'sky', roughness: 0.22, metalness: 0.75, doubleSided: true, grime: 1.2 } as never))); m.userData.ownGeometry = true; m.castShadow = true;
  for (const s of [-1, 1]) rod(sheet, [s * 0.4, 0, 0], [s * 0.4, 0.08, 0], 0.006, b.m({ color: 'black' }), 4);
  put(sheet, rbox(0.3, 0.05, 0.05, wood, 0), 0.2, -1.7, 0.02);
  let amp = 0;
  b.onUpdate((dt, t) => { if (amp <= 0) return; amp = Math.max(0, amp - dt * 0.5); for (let i = 0; i < p.count; i++) p.setZ(i, base[i] + Math.sin(t * 38 + p.getY(i) * 7) * 0.045 * amp * (0.2 - p.getY(i) * 0.5)); p.needsUpdate = true; sheet.rotation.x = Math.sin(t * 11) * 0.05 * amp; });
  b.api('shake', (() => { amp = 1; }) as never); b.api('play', (() => { amp = 1; }) as never);
  b.collide(1.36, 0.3, 2.3);
  useEvent(b, 'geraeusch', b.p('prompt', tr('Am Blech rütteln')), () => { amp = 1; });
});

registerProp('windmaschine', (b) => {
  // Trommel aus Latten unter gespanntem Tuch. api.run(speed)
  const wood = b.m('wood');
  for (const s of [-1, 1]) { rod(b.group, [s * 0.5, 0, 0.35], [s * 0.5, 0.75, 0], 0.028, wood); rod(b.group, [s * 0.5, 0, -0.35], [s * 0.5, 0.75, 0], 0.028, wood); }
  const drum = put(b.group, part('trommel'), 0, 0.75, 0);
  for (const s of [-1, 1]) put(drum, cyl(0.36, 0.36, 0.03, wood, 18), s * 0.38, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * PI2; put(drum, rbox(0.76, 0.05, 0.03, wood, 0), 0, Math.cos(a) * 0.36, Math.sin(a) * 0.36, a); }
  rod(drum, [0.4, 0, 0], [0.62, 0, 0], 0.014, b.m('metal'), 6); rod(drum, [0.62, 0, 0], [0.62, 0.2, 0], 0.012, b.m('metal'), 6); rod(drum, [0.62, 0.2, 0], [0.76, 0.2, 0], 0.02, wood, 8);
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.395, 0.395, 0.6, 20, 1, true, -0.4, Math.PI + 0.8), b.m({ color: 'cream', doubleSided: true, grime: 1.6 })); cloth.userData.ownGeometry = true;
  put(b.group, cloth, 0, 0.75, 0, 0, 0, Math.PI / 2);
  bake(drum);
  let v = 0, want = 0; b.onUpdate((dt) => { v += (want - v) * Math.min(1, dt); drum.rotation.x += v * dt * 4; });
  b.api('run', ((s: number) => { want = s; }) as never);
  b.collide(1.1, 0.7, 1.15);
});

registerProp('schluesselbrett', (b) => {
  // Hakenbrett voller Schlüssel. api.jingle()
  const rnd = rng(b.id), brass = b.m({ color: 'sun', roughness: 0.3, metalness: 0.7 } as never), iron = b.m('metal');
  put(b.group, rbox(0.7, 0.42, 0.025, b.m('wood'), 0), 0, 0, 0.012);
  const hang = put(b.group, part('schluessel'));
  const list: THREE.Group[] = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) {
    put(b.group, cyl(0.005, 0.005, 0.03, iron, 5), -0.29 + i * 0.097, 0.14 - r * 0.18, 0.04, Math.PI / 2);
    if (r === 1 && i === 4) continue; // einer fehlt
    const k = put(hang, new THREE.Group(), -0.29 + i * 0.097, 0.135 - r * 0.18, 0.045); list.push(k);
    const m = rnd() > 0.5 ? brass : iron;
    put(k, torus(0.018, 0.004, m), 0, -0.02, 0); put(k, rbox(0.007, 0.07, 0.005, m, 0), 0, -0.072, 0); put(k, rbox(0.02, 0.016, 0.005, m, 0), 0.01, -0.1, 0);
  }
  list.forEach((k) => bake(k));
  let amp = 0; b.onUpdate((dt, t) => { if (amp <= 0) return; amp = Math.max(0, amp - dt * 0.6); list.forEach((k, i) => { k.rotation.z = Math.sin(t * 14 + i * 2) * 0.5 * amp; }); });
  b.api('jingle', (() => { amp = 1; }) as never); b.api('play', (() => { amp = 1; }) as never);
  useEvent(b, 'geraeusch', b.p('prompt', tr('Mit den Schlüsseln klappern')), () => { amp = 1; });
});

registerProp('krimskrams', (b) => {
  // Tisch voller Dinge, die nach etwas anderem klingen: Kokosnüsse, Hupe, Glocken, Regenrohr
  const top = 0.8, wood = b.m('wood'), brass = b.m({ color: 'sun', roughness: 0.3, metalness: 0.7 } as never);
  put(b.group, rbox(1.7, 0.05, 0.65, wood, 0), 0, top - 0.025, 0); for (const x of [-0.78, 0.78]) for (const z of [-0.26, 0.26]) put(b.group, rbox(0.06, top - 0.05, 0.06, wood, 0), x, (top - 0.05) / 2, z);
  put(b.group, rbox(1.6, 0.03, 0.55, wood, 0), 0, 0.2, 0);
  for (const s of [0, 1]) put(b.group, new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8, 0, PI2, 0, Math.PI / 2), b.m({ color: 'brown', roughness: 1, doubleSided: true } as never)), -0.6 + s * 0.17, top, 0.1).userData.ownGeometry = true;
  for (let i = 0; i < 4; i++) { put(b.group, cyl(0.012 + i * 0.006, 0.03 + i * 0.012, 0.06 + i * 0.018, brass, 12), -0.2 + i * 0.13, top + 0.04 + i * 0.008, -0.12); }
  rod(b.group, [0.3, top + 0.05, 0.15], [0.8, top + 0.05, 0.05], 0.045, b.m({ color: 'sky' }), 12);
  put(b.group, cyl(0.09, 0.02, 0.2, brass, 14), 0.05, top + 0.05, 0.16, 0, 0, Math.PI / 2); put(b.group, ball(0.05, b.m({ color: 'coral' }), 10), -0.1, top + 0.05, 0.16);
  for (let i = 0; i < 3; i++) put(b.group, rbox(0.3, 0.22, 0.3, b.m({ color: ['cream', 'orange', 'clay'][i], grime: 1.2 }), 0.01), -0.55 + i * 0.5, 0.33, 0, 0, i * 0.2, 0);
  b.collide(1.7, 0.65, 0.95);
});

// ---------------------------------------------------------------- Maske

registerProp('schminkplatz', (b) => {
  /** Schminktisch mit Lampenspiegel. Der Spiegel zeigt nichts, nur einen matten Schimmer. api.setText schreibt in den Belag. */
  const wood = b.m({ color: 'cream', roughness: 0.4, grime: 1.3 } as never);
  put(b.group, rbox(1.3, 0.05, 0.48, wood, 0), 0, 0.76, 0.24);
  for (const s of [-1, 1]) { put(b.group, rbox(0.3, 0.68, 0.44, wood, 0.01), s * 0.49, 0.36, 0.22); for (let i = 0; i < 3; i++) { put(b.group, rbox(0.26, 0.18, 0.012, b.m({ color: 'orange', roughness: 0.5 } as never), 0), s * 0.49, 0.15 + i * 0.21, 0.446); put(b.group, ball(0.012, b.m('metal'), 6), s * 0.49, 0.15 + i * 0.21, 0.46); } }
  put(b.group, rbox(1.2, 0.95, 0.05, b.m({ color: 'orange', roughness: 0.5 } as never), 0), 0, 1.4, 0.025);
  const glass = b.m({ color: 'sky', roughness: 0.05, metalness: 0.95, grime: 1.5 } as never);
  put(b.group, rbox(0.94, 0.74, 0.012, glass, 0), 0, 1.4, 0.056);
  const broken = b.p('broken', false);
  if (broken) for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; rod(b.group, [0.1, 1.45, 0.064], [0.1 + Math.cos(a) * 0.36, 1.45 + Math.sin(a) * 0.3, 0.064], 0.0025, b.m({ color: 'black' }), 3); }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const y = 1.05 + i * 0.175; put(b.group, cyl(0.022, 0.022, 0.02, b.m('metal'), 8), s * 0.535, y, 0.055, Math.PI / 2); if (!broken || (i + (s > 0 ? 1 : 0)) % 3) roomGlow(b, b.group, (m) => put(new THREE.Group(), ball(0.035, m, 8), s * 0.535, y, 0.09)); }
  const writing = put(b.group, part('schrift'), 0, 1.4, 0.066);
  let text: THREE.Mesh | null = null;
  b.api('setText', ((t: string) => { if (!text) text = put(writing, b.sign(t, { width: 0.8, aspect: 2.4, bg: '#8fb0bb', fg: '#a02c1c', font: '"Segoe Script", "Comic Sans MS", cursive' })); text.visible = !!t; text.userData.setText(t); }) as never);
  if (b.p('text', '')) (b.inst.api.setText as unknown as (t: string) => void)(b.p('text', ''));
  const rnd = rng(b.id), cols = ['coral', 'cream', 'lilac', 'petrol', 'sun', 'clay'];
  for (let i = 0; i < 9; i++) { const x = -0.55 + rnd() * 1.1, z = 0.12 + rnd() * 0.2, h = 0.04 + rnd() * 0.1; put(b.group, cyl(0.016 + rnd() * 0.018, 0.02 + rnd() * 0.018, h, b.m({ color: cols[i % 6], roughness: 0.4 } as never), 10), x, 0.785 + h / 2, z); }
  put(b.group, cyl(0.06, 0.06, 0.02, b.m({ color: 'clay' }), 14), 0.12, 0.795, 0.36); rod(b.group, [-0.2, 0.795, 0.4], [-0.02, 0.8, 0.34], 0.006, b.m('wood'), 5);
  b.collide(1.3, 0.5, 1.9, { cz: 0.25 });
});

registerProp('frisierstuhl', (b) => {
  const red = b.m({ color: b.p('color', 'petrol'), roughness: 0.35, grime: 1 } as never), metal = b.m('metal');
  put(b.group, cyl(0.28, 0.32, 0.05, metal, 20), 0, 0.025, 0); put(b.group, cyl(0.06, 0.06, 0.4, metal, 12), 0, 0.24, 0);
  put(b.group, rbox(0.54, 0.14, 0.52, red, 0.03), 0, 0.5, 0); put(b.group, rbox(0.52, 0.62, 0.12, red, 0.03), 0, 0.88, -0.25, deg(-10)); put(b.group, rbox(0.3, 0.16, 0.1, red, 0.03), 0, 1.3, -0.33, deg(-10));
  for (const s of [-1, 1]) { put(b.group, rbox(0.08, 0.05, 0.4, red, 0), s * 0.31, 0.76, 0.02); rod(b.group, [s * 0.31, 0.5, 0.1], [s * 0.31, 0.74, 0.1], 0.015, metal, 6); put(b.group, rbox(0.1, 0.012, 0.03, b.m({ color: 'brown' }), 0), s * 0.31, 0.79, 0.12); }
  put(b.group, rbox(0.36, 0.03, 0.2, metal, 0), 0, 0.2, 0.48, deg(15)); rod(b.group, [0, 0.45, 0.2], [0, 0.22, 0.45], 0.02, metal, 6);
  b.collide(0.62, 0.7, 1.35);
});

let maskSource: { geo: THREE.BufferGeometry; closed: THREE.Material | THREE.Material[]; geoOpen: THREE.BufferGeometry; open: THREE.Material | THREE.Material[] } | null = null;
let maskStyle: unknown = null;
/** Form und Gips der Schlafenden-Maske, einmal je Stil gebaut. */
function maskParts(b: PropBuild): NonNullable<typeof maskSource> {
  if (!maskSource || maskStyle !== b.ctx.style) {
    const c = gipsmaske(b.ctx.style.materials, false), o = gipsmaske(b.ctx.style.materials, true);
    maskSource = { geo: c.geo, closed: c.mat, geoOpen: o.geo, open: o.mat };
    maskStyle = b.ctx.style;
  }
  return maskSource;
}

registerProp('gipsmaske', (b) => {
  /**
   * Gipsabdruck eines Spenders an der Wand, mit Nummer. Schaut man weg oder blinzelt, sind die Augen einen Moment offen.
   * params: nr (0 ohne Schild), scale. api: setOpen(true | false | null), setText
   */
  const s = b.p('scale', 1.95), nr = b.p('nr', 0), src = maskParts(b);
  const g = put(b.group, part('maske'), 0, 0.02, 0.02); g.scale.setScalar(s);
  const closed = put(g, new THREE.Mesh(src.geo, src.closed), 0, 0, -0.035), open = put(g, new THREE.Mesh(src.geoOpen, src.open), 0, 0, -0.035);
  closed.castShadow = open.castShadow = true; open.visible = false;
  put(b.group, rbox(0.42, 0.52, 0.02, b.m({ color: 'brown', roughness: 0.45 } as never), 0), 0, 0, 0.01); put(b.group, rbox(0.37, 0.47, 0.006, b.m({ color: 'coral', grime: 1.6, roughness: 1 } as never), 0), 0, 0, 0.022);
  let plate: THREE.Mesh | null = null;
  if (nr) plate = put(b.group, b.sign(String(nr).padStart(4, '0'), { width: 0.2, aspect: 3.2 }), 0, -0.225, 0.027);
  b.api('setText', ((t: string) => plate?.userData.setText(t)) as never);
  const rnd = rng(b.id + 'x'), wp = new THREE.Vector3(), cam = new THREE.Vector3(), dir = new THREE.Vector3();
  let forced: boolean | null = null, hold = 0, away = 0;
  b.onUpdate((dt) => {
    const decay = (b.ctx.style as { decay?: number }).decay ?? 0;
    b.ctx.camera.getWorldPosition(cam); b.ctx.camera.getWorldDirection(dir); g.getWorldPosition(wp);
    const to = wp.sub(cam), dist = to.length(), seen = !b.ctx.eyesClosed && to.dot(dir) / Math.max(dist, 0.01) > 0.72;
    if (decay > 0.3) { if (!seen) { away += dt; if (away > 1 + rnd()) hold = 0.12 + rnd() * 0.35; } else { away = 0; hold -= dt; } }
    const o = forced ?? (decay > 0.3 && (!seen || hold > 0));
    if (o !== open.visible) { open.visible = o; closed.visible = !o; }
    // Dreht sich im Rücken des Spielers ein Stück zu ihm hin
    if (!seen && decay > 0.3 && dist < 7) { b.group.updateWorldMatrix(true, false); const l = b.group.worldToLocal(cam.clone()); g.rotation.y = THREE.MathUtils.clamp(Math.atan2(l.x, l.z), -0.5, 0.5) * Math.min(1, (decay - 0.3) * 2); }
  });
  b.api('setOpen', ((v: boolean | null) => { forced = v; }) as never);
  b.anchor('face', g);
  useEvent(b, 'gipsmaske', b.p('prompt', null as string | null));
});

registerProp('perueckenkopf', (b) => {
  const rnd = rng(b.id), hair = b.m({ color: ['brown', 'black', 'sun', 'wood', 'clay'][Math.floor(rnd() * 5)], roughness: 1 } as never), head = b.m({ color: 'cream', roughness: 0.8 } as never);
  put(b.group, cyl(0.05, 0.075, 0.12, head, 12), 0, 0.06, 0); const h = put(b.group, ball(0.1, head, 14), 0, 0.22, 0.01); h.scale.set(0.85, 1.15, 1);
  if (b.p('hair', true)) {
    const cap = put(b.group, ball(0.115, hair, 12), 0, 0.255, -0.018); cap.scale.set(0.98, 1, 1.02);
    const kind = Math.floor(rnd() * 3);
    if (kind) for (let i = 0; i < 9; i++) { const a = Math.PI * (0.05 + (i / 8) * 0.9) + Math.PI; put(b.group, capsule(0.026, kind === 1 ? 0.12 : 0.22, hair), Math.cos(a) * 0.1, kind === 1 ? 0.2 : 0.15, Math.sin(a) * 0.1 + 0.005); }
    else put(b.group, ball(0.06, hair, 10), 0, 0.37, -0.03);
  }
});

registerProp('wandbrett', (b) => {
  const w = b.p('w', 1.2);
  put(b.group, rbox(w, 0.03, 0.24, b.m('wood'), 0), 0, 0, 0.12);
  for (const s of [-1, 1]) rod(b.group, [s * (w / 2 - 0.1), -0.18, 0.01], [s * (w / 2 - 0.1), -0.015, 0.2], 0.01, b.m('metal'), 5);
});

registerProp('kleiderstange', (b) => {
  // Kostüme auf einer Rollstange. Eines ist kein Kostüm.
  const w = b.p('w', 1.5), rnd = rng(b.id), metal = b.m('metal');
  for (const s of [-1, 1]) { rod(b.group, [s * w / 2, 0.05, 0], [s * w / 2, 1.65, 0], 0.016, metal); rod(b.group, [s * w / 2, 0.06, -0.25], [s * w / 2, 0.06, 0.25], 0.016, metal); }
  rod(b.group, [-w / 2, 1.65, 0], [w / 2, 1.65, 0], 0.016, metal);
  const cols = ['coral', 'petrol', 'sun', 'lilac', 'cloth', 'orange', 'mint'], n = Math.round(w / 0.17);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.12 + (i / Math.max(1, n - 1)) * (w - 0.24), h = 0.85 + rnd() * 0.35, m = b.m({ color: cols[Math.floor(rnd() * 7)], roughness: 1, grime: 1.2 } as never);
    const g = put(b.group, new THREE.Group(), x, 1.58, 0, 0, Math.PI / 2 + (rnd() - 0.5) * 0.35, 0);
    put(g, cyl(0.06, 0.2, 0.16, m, 10), 0, -0.1, 0).scale.z = 0.45; put(g, cyl(0.19, 0.26, h, m, 10), 0, -0.17 - h / 2, 0).scale.z = 0.36;
    for (const s of [-1, 1]) put(g, cyl(0.055, 0.045, h * 0.62, m, 8), s * 0.225, -0.2 - h * 0.3, 0, 0, 0, s * 0.12);
    put(g, torus(0.03, 0.004, metal), 0, 0.03, 0);
  }
  b.collide(w, 0.5, 1.7);
});

// ---------------------------------------------------------------- Heizungskeller

registerProp('ofen', (b) => {
  /**
   * Der Kessel: liegende Trommel mit Feuertür, Anzeigen und Rohren. Glut hinter den Schlitzen, atmet. Feuertür zeigt nach +Z.
   * api: setGlow(0..1), openDoor(on)
   */
  const iron = b.m({ color: 'black', roughness: 0.55, grime: 1.8 } as never), rust = b.m({ color: 'brown', roughness: 0.8, grime: 1.8 } as never), brass = b.m({ color: 'sun', roughness: 0.3, metalness: 0.7 } as never);
  put(b.group, rbox(1.9, 0.35, 2.3, b.m({ color: 'clay', pattern: 'tiles', patternColor: 'black', grime: 2 } as never), 0), 0, 0.17, -0.1);
  put(b.group, cyl(0.86, 0.86, 2.1, iron, 26), 0, 1.15, -0.1, Math.PI / 2);
  for (const z of [-1.0, -0.4, 0.3, 0.85]) put(b.group, torus(0.86, 0.035, rust), 0, 1.15, z);
  put(b.group, cyl(0.8, 0.8, 0.08, rust, 26), 0, 1.15, 0.98, Math.PI / 2);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * PI2; put(b.group, ball(0.03, iron, 6), Math.cos(a) * 0.74, 1.15 + Math.sin(a) * 0.74, 1.03); }
  // Zwei Sichtlöcher über der Feuertür, darunter der Schlitz: Von weitem ist es ein Gesicht.
  const fire = b.glow('orange', 3.2), hot = put(b.group, part('glut'), 0, 0, 0);
  for (const s of [-1, 1]) { put(hot, cyl(0.075, 0.075, 0.02, fire, 14), s * 0.3, 1.5, 1.025, Math.PI / 2); put(b.group, torus(0.09, 0.022, brass), s * 0.3, 1.5, 1.035); }
  put(hot, rbox(0.62, 0.36, 0.02, fire, 0), 0, 0.92, 1.025);
  const door = put(b.group, part('feuertuer'), -0.38, 0.92, 1.06);
  put(door, rbox(0.76, 0.06, 0.05, iron, 0), 0.38, 0.2, 0); put(door, rbox(0.76, 0.06, 0.05, iron, 0), 0.38, -0.2, 0);
  for (let i = 0; i < 8; i++) put(door, rbox(0.055, 0.4, 0.04, iron, 0), 0.05 + i * 0.094, 0, 0);
  put(door, ball(0.035, brass, 8), 0.74, 0, 0.05);
  bake(door);
  // Schornstein und Rohre
  put(b.group, cyl(0.2, 0.2, 1.0, rust, 14), 0, 2.45, -0.7); put(b.group, cyl(0.24, 0.24, 0.06, iron, 14), 0, 2.05, -0.7);
  for (const s of [-1, 1]) { rod(b.group, [s * 0.86, 1.3, 0.1], [s * 1.12, 1.3, 0.1], 0.05, rust); rod(b.group, [s * 1.12, 1.3, 0.1], [s * 1.12, 3.0, 0.1], 0.05, rust); put(b.group, ball(0.07, rust, 10), s * 1.12, 1.3, 0.1); }
  let glow = b.p('glow', 1), want = glow, open = 0, wantOpen = 0;
  const mats = { fire, dead: b.m({ color: 'black' }) };
  b.onUpdate((dt, t) => {
    glow += (want - glow) * Math.min(1, dt); open += (wantOpen - open) * Math.min(1, dt * 2); door.rotation.y = -open * 1.9;
    const breath = 0.5 + 0.5 * Math.sin(t * 1.15); hot.children.forEach((c, i) => { (c as THREE.Mesh).material = glow > 0.05 ? mats.fire : mats.dead; if (i < 2) c.scale.y = 1; c.scale.x = (0.93 + 0.07 * breath) * (glow > 0.05 ? 1 : 0.9); });
  });
  b.api('setGlow', ((v: number) => { want = v; }) as never); b.api('openDoor', ((on: boolean) => { wantOpen = on ? 1 : 0; }) as never);
  // Story: Spule verbrennen. Klappe auf, kurz danach wieder zu.
  let shut = 0; b.onUpdate((dt) => { if (shut > 0 && (shut -= dt) <= 0) wantOpen = 0; });
  b.api('setOn', ((on: boolean) => { wantOpen = on ? 1 : 0; shut = on ? 4 : 0; }) as never);
  const sp = new THREE.Object3D(); put(b.group, sp, 0, 1.0, 1.1); b.anchor('speaker', sp); b.anchor('fire', sp);
  b.collide(1.95, 2.4, 2.4, { cz: -0.08 });
  useEvent(b, 'ofen', b.p('prompt', null as string | null));
});

registerProp('ventil', (b) => {
  // Handrad am Standrohr. api.turn() dreht es, params: color
  const pipe = b.m({ color: 'brown', roughness: 0.5, grime: 1.6 } as never), red = b.m({ color: b.p('color', 'coral'), roughness: 0.4, grime: 0.8 } as never);
  put(b.group, cyl(0.06, 0.06, b.p('h', 3), pipe, 12), 0, b.p('h', 3) / 2, 0.1);
  for (const y of [0.85, 1.4]) put(b.group, cyl(0.09, 0.09, 0.05, pipe, 12), 0, y, 0.1);
  put(b.group, rbox(0.17, 0.2, 0.17, pipe, 0.02), 0, 1.15, 0.12); rod(b.group, [0, 1.15, 0.15], [0, 1.15, 0.3], 0.018, b.m('metal'), 8);
  const wheel = put(b.group, part('rad'), 0, 1.15, 0.3);
  put(wheel, torus(0.13, 0.017, red)); for (let i = 0; i < 3; i++) put(wheel, rbox(0.25, 0.02, 0.015, red, 0), 0, 0, 0, 0, 0, (i * Math.PI) / 3); put(wheel, cyl(0.03, 0.03, 0.03, red, 10), 0, 0, 0, Math.PI / 2);
  bake(wheel);
  let target = 0; b.onUpdate((dt) => { wheel.rotation.z += (target - wheel.rotation.z) * Math.min(1, dt * 2.5); });
  b.api('turn', ((n = 1) => { target -= n * Math.PI * 1.5; }) as never); b.api('play', (() => { target -= Math.PI * 1.5; }) as never);
  b.collide(0.22, 0.24, 2.2, { cz: 0.12 });
  useEvent(b, 'ventil', b.p('prompt', null as string | null), () => { target -= Math.PI * 1.5; });
});

registerProp('druckanzeige', (b) => {
  // Großes rundes Manometer mit Textfeld. api.setText, setLevel(0..1)
  const brass = b.m({ color: 'sun', roughness: 0.3, metalness: 0.6 } as never);
  put(b.group, cyl(0.26, 0.26, 0.07, brass, 24), 0, 0.14, 0.035, Math.PI / 2); put(b.group, cyl(0.225, 0.225, 0.074, b.m({ color: 'paper' }), 24), 0, 0.14, 0.037, Math.PI / 2);
  for (let i = 0; i < 9; i++) { const a = deg(-120 + i * 30); put(b.group, rbox(0.01, 0.035, 0.003, b.m({ color: i > 6 ? 'coral' : 'black' }), 0), Math.sin(a) * 0.185, 0.14 + Math.cos(a) * 0.185, 0.076, 0, 0, -a); }
  const n = put(b.group, part('zeiger'), 0, 0.14, 0.08); put(n, rbox(0.012, 0.17, 0.004, b.m({ color: 'coral' }), 0), 0, 0.06, 0);
  const t = put(b.group, b.sign(b.p('text', ''), { width: 0.6, aspect: 2.8 }), 0, -0.24, 0.02); put(b.group, rbox(0.64, 0.26, 0.018, b.m('metal'), 0), 0, -0.24, 0.008);
  bake(n);
  let level = b.p('level', 0.35), shown = level; b.onUpdate((dt, time) => { shown += (level - shown) * Math.min(1, dt * 2); n.rotation.z = deg(120 - 240 * shown) + Math.sin(time * 23) * 0.015; });
  b.api('setLevel', ((v: number) => { level = v; }) as never); b.api('setText', ((s: string) => t.userData.setText(s)) as never);
});

registerProp('tank', (b) => {
  const m = b.m({ color: b.p('color', 'petrol'), grime: 2, roughness: 0.6 } as never), h = b.p('h', 2.2), r = b.p('r', 0.5);
  put(b.group, cyl(r, r, h - 0.5, m, 18), 0, h / 2 + 0.1, 0); put(b.group, ball(r, m, 18), 0, h - 0.15, 0).scale.y = 0.4; put(b.group, ball(r, m, 18), 0, 0.35, 0).scale.y = 0.4;
  for (const y of [0.7, h - 0.5]) put(b.group, cyl(r + 0.02, r + 0.02, 0.05, b.m({ color: 'brown' }), 18), 0, y, 0);
  for (let i = 0; i < 3; i++) put(b.group, cyl(0.04, 0.05, 0.3, m, 8), Math.cos(i * 2.1) * r * 0.75, 0.13, Math.sin(i * 2.1) * r * 0.75);
  rod(b.group, [0, h, 0], [0, h + 0.9, 0], 0.05, b.m({ color: 'brown' }));
  b.collide(r * 1.8, r * 1.8, h);
});

registerProp('kohlen', (b) => {
  const rnd = rng(b.id), c = b.m({ color: 'black', roughness: 0.5, grime: 0.4 } as never), n = b.p('n', 60), r = b.p('r', 0.8);
  for (let i = 0; i < n; i++) { const a = rnd() * PI2, q = Math.sqrt(rnd()), s = 0.06 + rnd() * 0.07; put(b.group, ball(s, c, 4), Math.cos(a) * q * r, Math.max(0.03, (1 - q) * r * 0.55 + (rnd() - 0.5) * 0.05), Math.sin(a) * q * r * 0.8, rnd() * 3, rnd() * 3, 0); }
  const sh = put(b.group, new THREE.Group(), r * 0.5, 0.3, r * 0.3, deg(-55), 0.6, 0); rod(sh, [0, 0, 0], [0, 1.1, 0], 0.016, b.m('wood')); put(sh, rbox(0.24, 0.3, 0.015, b.m('metal'), 0), 0, -0.12, 0);
  b.collide(r * 1.5, r * 1.2, 0.5);
});

registerProp('tropfen', (b) => {
  // Tropfende Stelle: Pfütze am Boden, Tropfen fallen. Ursprung am Boden. params: h
  const h = b.p('h', 2.8), water = b.m({ color: 'black', roughness: 0.04, grime: 0, opacity: 0.5 } as never), form = rng(b.id + 'pfuetze');
  // Unregelmäßiger Rand und durchscheinend, sonst sieht die Pfütze aus wie ein Loch im Boden
  const rand = [0, 1, 2].map(() => form() * PI2), r = b.p('r', 0.45), umriss = new THREE.Shape();
  for (let i = 0; i <= 40; i++) { const a = (i / 40) * PI2, q = r * (0.8 + 0.13 * Math.sin(a * 2 + rand[0]) + 0.09 * Math.sin(a * 3 + rand[1]) + 0.05 * Math.sin(a * 7 + rand[2])); umriss[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q * 0.75); }
  put(b.group, new THREE.Mesh(new THREE.ShapeGeometry(umriss), water), 0, 0.006, 0, -Math.PI / 2).userData.ownGeometry = true;
  const d = put(b.group, part('tropfen'), 0, h, 0); put(d, ball(0.012, b.m({ color: 'sky', roughness: 0.05 } as never), 6)).scale.y = 1.8;
  const ring = put(b.group, part('ring'), 0, 0.01, 0); const rm = put(ring, torus(0.1, 0.004, b.m({ color: 'sky', roughness: 0.1 } as never)), 0, 0, 0, Math.PI / 2);
  const rnd = rng(b.id); let t = rnd() * 2, wait = 1 + rnd() * 2;
  b.onUpdate((dt) => { t += dt; const y = h - 4.9 * Math.max(0, t - wait) ** 2; if (y <= 0) { t = 0; wait = 1.2 + rnd() * 2.6; ring.userData.t = 0; } d.position.y = Math.max(0.01, y); d.visible = t > wait; const rt = (ring.userData.t = (ring.userData.t ?? 9) + dt); ring.visible = rt < 0.7; rm.scale.setScalar(0.3 + rt * 3); });
});

registerProp('birne', (b) => {
  // Nackte Glühbirne am Kabel. Ursprung an der Decke. Schwingt leicht.
  const g = put(b.group, part('pendel')), len = b.p('len', 0.7); rod(g, [0, 0, 0], [0, -len, 0], 0.005, b.m({ color: 'black' }), 4); put(g, cyl(0.02, 0.025, 0.06, b.m({ color: 'black' }), 8), 0, -len, 0);
  roomGlow(b, g, (m) => put(new THREE.Group(), ball(0.045, m, 10), 0, -len - 0.065, 0));
  b.onUpdate((_d, t) => { g.rotation.x = Math.sin(t * 1.3 + b.id.length) * 0.04; g.rotation.z = Math.cos(t * 1.05) * 0.03; });
});

registerProp('pfeiler', (b) => { const h = b.p('h', 3), w = b.p('w', 0.45); put(b.group, rbox(w, h, w, b.m({ color: 'clay', grime: 2 }), 0.01), 0, h / 2, 0); put(b.group, rbox(w + 0.02, 0.9, w + 0.02, b.m({ color: 'petrol', grime: 1.8 }), 0), 0, 0.45, 0); b.collide(w, w, h); });

registerProp('spule', (b) => {
  // Einzelne Tonbandspule, angelehnt oder liegend. params: flat, text, size
  const flat = b.p('flat', false), g = put(b.group, new THREE.Group(), 0, flat ? 0.012 : 0.13, 0, flat ? -Math.PI / 2 : deg(-16));
  put(g, cyl(0.13, 0.13, 0.006, b.m('metal'), 22), 0, 0, 0.012, Math.PI / 2); put(g, cyl(0.13, 0.13, 0.006, b.m('metal'), 22), 0, 0, -0.012, Math.PI / 2); put(g, cyl(0.1, 0.1, 0.02, b.m({ color: 'brown', roughness: 0.3 } as never), 20), 0, 0, 0, Math.PI / 2); put(g, cyl(0.035, 0.035, 0.032, b.m({ color: 'paper' }), 12), 0, 0, 0, Math.PI / 2);
  if (b.p('text', '')) {
    // Dunkles Kärtchen vor der Spule: auf dem hellen Blech überstrahlt die Taschenlampe jede Schrift
    put(g, rbox(0.25, 0.085, 0.006, b.m('wood'), 0), 0, -0.07, 0.03);
    put(g, b.sign(b.p('text', ''), { width: 0.24, aspect: 3.2, fg: '#f1e6c8', bg: '#17120f' }), 0, -0.07, 0.035);
  }
  b.group.scale.setScalar(b.p('size', 1));
  useEvent(b, 'spule', b.p('prompt', null as string | null));
});

// ---------------------------------------------------------------- Schlafsaal

registerProp('krankenbett', (b) => {
  /** Eisernes Bett, Kopfende bei -Z. params: nr, color, state ('gemacht' | 'offen' | 'belegt'). api: setText (Schild) */
  const iron = b.m({ color: 'cream', grime: 1.8, roughness: 0.45 } as never), sheet = b.m({ color: 'white', grime: 1.4, roughness: 1 } as never), wool = b.m({ color: b.p('color', 'petrol'), pattern: 'carpet', grime: 1.4, roughness: 1 } as never), state = b.p<string>('state', 'gemacht');
  for (const [z, h] of [[-1.0, 1.05], [1.0, 0.8]] as const) { for (const s of [-1, 1]) { rod(b.group, [s * 0.44, 0, z], [s * 0.44, h, z], 0.02, iron); put(b.group, ball(0.03, iron, 8), s * 0.44, h, z); } rod(b.group, [-0.44, h - 0.05, z], [0.44, h - 0.05, z], 0.014, iron); rod(b.group, [-0.44, 0.45, z], [0.44, 0.45, z], 0.014, iron); for (let i = 1; i < 6; i++) rod(b.group, [-0.44 + i * 0.147, 0.45, z], [-0.44 + i * 0.147, h - 0.05, z], 0.008, iron, 5); }
  for (const s of [-1, 1]) rod(b.group, [s * 0.42, 0.36, -1], [s * 0.42, 0.36, 1], 0.02, iron);
  put(b.group, rbox(0.84, 0.16, 1.94, sheet, 0.03), 0, 0.47, 0); put(b.group, rbox(0.62, 0.11, 0.36, sheet, 0.03), 0, 0.6, -0.72, deg(8));
  if (state === 'gemacht') { put(b.group, rbox(0.9, 0.03, 1.3, wool, 0.01), 0, 0.565, 0.3); put(b.group, rbox(0.9, 0.035, 0.2, sheet, 0.01), 0, 0.57, -0.4); for (const s of [-1, 1]) put(b.group, rbox(0.02, 0.26, 1.3, wool, 0), s * 0.45, 0.44, 0.3); }
  else if (state === 'offen') { put(b.group, rbox(0.9, 0.03, 0.75, wool, 0.01), 0, 0.565, 0.58); const f = put(b.group, new THREE.Group(), 0.16, 0.58, 0.14, 0, 0.35, 0); put(f, rbox(0.75, 0.08, 0.3, wool, 0.02)); put(f, rbox(0.72, 0.05, 0.16, sheet, 0.02), 0, 0.035, -0.14); }
  const plate = put(b.group, b.sign(b.p('nr', '0000'), { width: 0.3, aspect: 2.6 }), 0, 0.62, 1.025); put(b.group, rbox(0.33, 0.14, 0.012, b.m('wood'), 0), 0, 0.62, 1.016);
  b.api('setText', ((t: string) => plate.userData.setText(t)) as never);
  b.collide(0.92, 2.05, 0.75);
  useEvent(b, 'bett', b.p('prompt', null as string | null));
});

registerProp('schlaefer', (b) => {
  /**
   * Eine Schlafende im Bett: Kopf auf dem Kissen (-Z), Körper unter der Decke, die sich hebt und senkt.
   * Der Atem stockt, wenn der Spieler nah ist. Schaut man weg, dreht sich der Kopf zu ihm; beim Blinzeln sind die Augen offen.
   * params: pose 'sitzen' setzt sie auf (die Story ändert das hinter dem Rücken des Spielers).
   * api: setHead(Grad), setUp(0..1) richtet sie langsam auf, setArms ohne Wirkung (gleiche Schnittstelle wie rohling)
   */
  const wool = b.m({ color: b.p('color', 'petrol'), pattern: 'carpet', grime: 1.4, roughness: 1, patternInObjectSpace: true } as never);
  const blanket = put(b.group, part('decke'));
  const g = new THREE.PlaneGeometry(0.98, 1.62, 22, 30); g.rotateX(-Math.PI / 2);
  const p = g.getAttribute('position'), base = new Float32Array(p.count);
  const bump = (x: number, z: number, cx: number, cz: number, sx: number, sz: number) => Math.exp(-(((x - cx) / sx) ** 2) - ((z - cz) / sz) ** 2);
  const rnd = rng(b.id), knee = (rnd() - 0.5) * 0.16;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i) + 0.22;
    let y = 0.21 * bump(x, z, 0, -0.35, 0.3, 0.34) + 0.12 * bump(x, z, 0, 0.05, 0.2, 0.3) + 0.11 * bump(x, z, -0.1 + knee, 0.35, 0.09, 0.42) + 0.1 * bump(x, z, 0.1 + knee, 0.35, 0.09, 0.42) + 0.2 * bump(x, z, 0, 0.8, 0.2, 0.11);
    y += Math.sin(x * 21 + z * 7) * 0.006 + Math.sin(z * 17 - x * 9) * 0.005;
    const edge = Math.max(0, Math.abs(x) - 0.42); y -= edge * 3.2;
    p.setXYZ(i, Math.sign(x) * Math.min(Math.abs(x), 0.455), 0.565 + y, z); base[i] = 0.565 + y;
  }
  g.computeVertexNormals();
  const m = put(blanket, new THREE.Mesh(g, wool)); m.userData.ownGeometry = true; m.castShadow = true; m.receiveShadow = true;
  // Auf dem Rücken: Kopf bei -Z, Gesicht nach oben, Beine unter der Decke
  const lie = put(b.group, part('oberkoerper'), 0, 0.565, 0.84, -Math.PI / 2);
  const figur = new Figur(b.ctx.style.materials, lie, rnd() < 0.5 ? 'dame_leer' : 'herr_leer'), rig = figur.gelenke, head = rig.head;
  for (const s of ['L', 'R'] as const) { rig[`hip${s}`].rotation.x = 0.03; rig[`shoulder${s}`].rotation.x = 0.34; }
  let offen = false, time = 0;
  let roll = (rnd() - 0.5) * 0.5, target = roll, up = b.p<string>('pose', 'liegen') === 'sitzen' ? 1 : 0, wantUp = up, wait = 1, phase = rnd() * 6, manual = false, hold = 0;
  const cam = new THREE.Vector3(), dir = new THREE.Vector3(), w = new THREE.Vector3();
  let tick = 0;
  b.onUpdate((dt) => {
    b.ctx.camera.getWorldPosition(cam); b.ctx.camera.getWorldDirection(dir); head.getWorldPosition(w);
    const to = w.clone().sub(cam), dist = to.length(), seen = !b.ctx.eyesClosed && to.dot(dir) / Math.max(0.01, dist) > 0.7, decay = (b.ctx.style as { decay?: number }).decay ?? 0;
    phase += dt * (dist < 1.6 ? 0.12 : 1.05); // hält den Atem an
    if (++tick % 3 === 0 && dist < 14) { const k = 0.5 + 0.5 * Math.sin(phase); for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, base[i] + 0.02 * k * Math.exp(-((z + 0.2) ** 2) / 0.12)); } p.needsUpdate = true; }
    if (!seen && !manual && decay > 0.2) { wait -= dt; if (wait <= 0) { wait = 0.8 + rnd() * 2; const l = b.group.worldToLocal(cam.clone()); target = THREE.MathUtils.clamp(-Math.atan2(l.x, 0.7), -1.35, 1.35); roll = target; } }
    if (b.ctx.eyesClosed) hold = 0.2; else hold -= dt; const o = decay > 0.3 && (b.ctx.eyesClosed || hold > 0); if (o !== offen || !time) { offen = o; time = 1; figur.gesichtsform('zu', o ? 0 : 1); figur.gesichtsform('offen', o ? 1 : 0); }
    figur.entfernung(dist);
    head.rotation.y += (-roll - head.rotation.y) * Math.min(1, dt * 6);
    up += (wantUp - up) * Math.min(1, dt * 1.2); rig.spine.rotation.x = 0.2 + up * 1.05;
  });
  b.api('setHead', ((d: number) => { manual = true; roll = deg(-d); }) as never); b.api('releaseHead', (() => { manual = false; }) as never); b.api('setUp', ((v: number) => { wantUp = v; }) as never); b.api('setArms', (() => {}) as never);
  b.anchor('head', head); b.anchor('face', figur.gesicht);
});

registerProp('nachttisch', (b) => {
  const m = b.m({ color: 'cream', grime: 1.6, roughness: 0.45 } as never); put(b.group, rbox(0.4, 0.5, 0.36, m, 0.01), 0, 0.33, 0); for (const y of [0.24, 0.46]) { put(b.group, rbox(0.34, 0.18, 0.012, m, 0), 0, y, 0.184); put(b.group, rbox(0.08, 0.015, 0.02, b.m('metal'), 0), 0, y, 0.196); }
  for (const x of [-0.17, 0.17]) for (const z of [-0.15, 0.15]) put(b.group, cyl(0.012, 0.012, 0.09, b.m('metal'), 6), x, 0.045, z);
  if (b.p('glas', true)) { put(b.group, cyl(0.03, 0.026, 0.1, b.m('glass'), 12), 0.09, 0.63, 0.02); put(b.group, rbox(0.1, 0.03, 0.05, b.m({ color: 'orange' }), 0), -0.08, 0.595, 0.06); }
  b.collide(0.4, 0.36, 0.6);
});

registerProp('bettvorhang', (b) => {
  // Trennvorhang auf einer Schiene. Läuft entlang Z. params: len
  const len = b.p('len', 2), h = 1.9, m = b.m({ color: 'mint', grime: 1.7, roughness: 1, doubleSided: true, patternInObjectSpace: true } as never), g = put(b.group, part('stoff'), 0, 0.25, 0, 0, Math.PI / 2, 0);
  put(g, drape(len, h, Math.round(len * 3), 0.05, m, b.id.length)); rod(b.group, [0, 2.17, -len / 2 - 0.05], [0, 2.17, len / 2 + 0.05], 0.012, b.m('metal'), 6); for (const s of [-1, 1]) rod(b.group, [0, 2.17, (s * len) / 2], [0, 2.9, (s * len) / 2], 0.006, b.m('metal'), 4);
  // Bauscht sich, als ginge jemand dahinter entlang
  const rnd = rng(b.id); let puff = 0, wait = 6 + rnd() * 14; b.onUpdate((dt, t) => { wait -= dt; if (wait < 0) { wait = 9 + rnd() * 16; puff = 1; } puff = Math.max(0, puff - dt * 0.35); g.position.x = Math.sin(puff * Math.PI) * 0.09; g.rotation.x = Math.sin(t * 0.8 + b.id.length) * 0.008; });
});

registerProp('rollwagen', (b) => {
  const m = b.m('metal'); for (const y of [0.25, 0.8]) put(b.group, rbox(0.75, 0.03, 0.45, m, 0), 0, y, 0); for (const x of [-0.35, 0.35]) for (const z of [-0.2, 0.2]) { rod(b.group, [x, 0.08, z], [x, 0.92, z], 0.012, m); put(b.group, ball(0.035, b.m({ color: 'black' }), 8), x, 0.04, z); }
  const rnd = rng(b.id); for (let i = 0; i < 6; i++) { const h = 0.06 + rnd() * 0.12; put(b.group, cyl(0.025, 0.025, h, b.m({ color: ['brown', 'cream', 'petrol'][i % 3], roughness: 0.2 } as never), 10), -0.28 + i * 0.11, 0.815 + h / 2, (rnd() - 0.5) * 0.2); }
  put(b.group, rbox(0.3, 0.12, 0.28, b.m({ color: 'clay' }), 0.01), 0.1, 0.33, 0); b.collide(0.75, 0.45, 0.95);
});
