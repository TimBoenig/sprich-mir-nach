import * as THREE from 'three';
import { bake, cyl, part, picture, put, rbox } from '../build/shapes';
import { registerProp, watched, type PropBuild } from './registry';
import { rng, rod } from './rooms2';
import { tr } from '../../i18n/lang';

/**
 * Das Rohlingslager (docs/world.md, „Rohlingslager“). Hier werden Menschen als Hohlform aufbewahrt:
 *   `koerperform`  mannshohe Gipsformen an den Wänden, innen der Abdruck eines Menschen. Eine steht offen und leuchtet: 0417.
 *   `gesichterwand` Abgüsse von Gesichtern, nach innen gewölbt. Hohle Gesichter sieht das Auge als volle, und sie scheinen dem
 *                  Spieler nachzusehen (Hohlmasken-Täuschung, ganz ohne Rechnung). Blinzelt er, wölben sich einige wirklich heraus.
 *   `foerderbahn`  Laufschiene unter der Decke, daran Hände aus Gips. Sie ruckt mit jedem Schritt der Rohlinge.
 */
const PI = Math.PI, { clamp, smoothstep, lerp } = THREE.MathUtils;
const gauss = (x: number, y: number, cx: number, cy: number, sx: number, sy: number): number => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2) / 2);
const gips = (b: PropBuild): THREE.Material => b.m({ color: 'clay', pattern: 'estrich', patternColor: 'black', roughness: 0.95, grime: 2, patternInObjectSpace: true } as never);
const GRAU = 0.6;
/**
 * Feiner Gips für Gesichter und Hände, ohne Risse. Die Helligkeit steht in den Eckpunkten (GRAU, in Mulden dunkler): Reines Weiß brennt im
 * Taschenlicht aus. Die Rauheit 0,94 macht das Material eigen, sonst träfe `vertexColors` auch andere Flächen.
 */
const feingips = (b: PropBuild): THREE.Material => { const m = b.m({ color: 'clay', roughness: 0.94, grime: 1.8, patternInObjectSpace: true } as never) as THREE.MeshStandardMaterial; m.vertexColors = true; return m; };
const toenen = (g: THREE.BufferGeometry, ton: (x: number, y: number) => number): THREE.BufferGeometry => {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.fill(ton(p.getX(i), p.getY(i)), i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
};
const eisenOf = (b: PropBuild): THREE.Material => b.m({ color: 'black', roughness: 0.6, metalness: 0.35, grime: 1.4 } as never);

/** Fläche aus Stützstellen xs × ys, Höhe aus f. Normalen aus der Funktion selbst, damit wenige Dreiecke reichen. */
function relief(xs: number[], ys: number[], f: (x: number, y: number) => number, e = 0.004): THREE.BufferGeometry {
  const nx = xs.length, ny = ys.length, pos = new Float32Array(nx * ny * 3), nor = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2), index: number[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], y = ys[j], dx = (f(x + e, y) - f(x - e, y)) / (2 * e), dy = (f(x, y + e) - f(x, y - e)) / (2 * e), l = Math.hypot(dx, dy, 1);
    pos.set([x, y, f(x, y)], k * 3); nor.set([-dx / l, -dy / l, 1 / l], k * 3); uv.set([i / (nx - 1), j / (ny - 1)], k * 2);
    if (!i || !j) continue;
    // Die Diagonale folgt der Kante, sonst bekommen steile Ränder Zacken
    const z = (q: number): number => pos[q * 3 + 2], a = k - nx - 1, c = k - nx, o = k - 1;
    if (Math.abs(z(a) - z(k)) <= Math.abs(z(c) - z(o))) index.push(a, c, k, a, k, o); else index.push(a, c, o, c, k, o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(index);
  return g;
}
/** n Stützstellen von a bis b, um m herum dichter (dort sitzt das Gesicht). */
const reihe = (a: number, b: number, n: number, dicht = 0, m = (a + b) / 2): number[] => Array.from({ length: n }, (_, i) => {
  const u = (i / (n - 1)) * 2 - 1, w = lerp(u, u * u * u, dicht);
  return m + w * (w < 0 ? m - a : b - m);
});

// ---------------------------------------------------------------- Gesicht

type Miene = 'zu' | 'offen' | 'schmal';
/** Höhe eines Gesichts über seinem Rand, in Metern. Ursprung zwischen Nase und Augen, 0 außerhalb. */
function gesicht(x: number, y: number, art: Miene): number {
  const breit = (art === 'schmal' ? 0.071 : 0.079) * (y < 0 ? 1 - 1.6 * y * y * 20 : 1), e = 1 - (x / breit) ** 2 - (y / (y < 0 ? 0.118 : 0.108)) ** 2;
  if (e <= 0) return 0;
  const ax = Math.abs(x), t = clamp((0.03 - y) / 0.055, 0, 1), nase = y > 0.034 || y < -0.034 ? 0 : 1;
  let z = 0.052 * Math.pow(e, 0.55);
  z += nase * (0.008 + 0.02 * t) * Math.exp(-((x / (0.007 + 0.006 * t)) ** 2) / 2) * smoothstep(y, -0.034, -0.021) * (1 - smoothstep(y, 0.022, 0.034));
  z += 0.007 * gauss(ax, y, 0.031, 0.041, 0.018, 0.007) - 0.017 * gauss(ax, y, 0.031, 0.019, 0.015, 0.0105) + 0.011 * gauss(ax, y, 0.031, 0.017, 0.0105, 0.0065);
  z -= 0.004 * gauss(ax, y, 0.031, 0.0125, 0.012, 0.0018); // geschlossene Lider
  z += 0.006 * gauss(ax, y, 0.043, -0.014, 0.016, 0.014) + 0.009 * gauss(x, y, 0, -0.093, 0.017, 0.011);
  if (art === 'offen') z += 0.008 * gauss(x, y, 0, -0.042, 0.02, 0.005) + 0.008 * gauss(x, y, 0, -0.074, 0.017, 0.005) - 0.03 * gauss(x, y, 0, -0.058, 0.0125, 0.0085);
  else z += 0.008 * gauss(x, y, 0, -0.049, 0.02, 0.0045) + 0.009 * gauss(x, y, 0, -0.063, 0.017, 0.005) - 0.007 * gauss(x, y, 0, -0.0555, 0.024, 0.0018);
  return z * smoothstep(e, 0, 0.12);
}

const ZELLE = { w: 0.35, h: 0.37, s: 1.32, tief: 0.13 };
const MIENEN: Miene[] = ['zu', 'offen', 'schmal'];
const kacheln = new Map<string, THREE.BufferGeometry>();
/** Gipskachel mit Gesicht, hohl (-1) oder herausgewölbt (1). Einmal gebaut, danach geteilt. */
function kachel(art: Miene, richtung: 1 | -1): THREE.BufferGeometry {
  const key = `${art}${richtung}`;
  let g = kacheln.get(key);
  if (!g) {
    // Ringe um die Nase bis zum Rand des Gesichts, dann ein letzter bis zum Rand der Kachel: So bleibt der Umriss glatt
    const { w, h, s } = ZELLE, SEG = 32, RINGE = 11, steil = richtung * s * (richtung < 0 ? 1.15 : 1), f = (x: number, y: number): number => steil * gesicht(x / s, y / s, art), e = 0.003;
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], index: number[] = [];
    const punkt = (x: number, y: number, flach = false): void => { const dx = flach ? 0 : (f(x + e, y) - f(x - e, y)) / (2 * e), dy = flach ? 0 : (f(x, y + e) - f(x, y - e)) / (2 * e), l = Math.hypot(dx, dy, 1); pos.push(x, y, flach ? 0 : f(x, y)); nor.push(-dx / l, -dy / l, 1 / l); uv.push(x / w + 0.5, y / h + 0.5); };
    for (let r = 0; r <= RINGE + 1; r++) for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * PI * 2, c = Math.cos(a), t = Math.sin(a);
      if (r > RINGE) { const m = Math.min(w / 2 / Math.max(1e-6, Math.abs(c)), h / 2 / Math.max(1e-6, Math.abs(t))); punkt(c * m, t * m, true); }
      else { let lo = 0, hi = 0.2; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (Math.abs(f(c * m, t * m)) > 1e-5) lo = m; else hi = m; } const q = (r / RINGE) * hi; punkt(c * q, t * q, r === RINGE); }
      if (r) { const k = r * SEG, n = (i + 1) % SEG; index.push(k - SEG + i, k + i, k + n, k - SEG + i, k + n, k - SEG + n); }
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
    // Augenhöhlen, Nasenflügel, Mund und Rand dunkel, auch wo das Gesicht hohl ist: Dann liest das Auge es als voll
    toenen(g, (x, y) => { const z = (u: number, v: number): number => gesicht((x + u) / s, (y + v) / s, art), rund = (z(0.013, 0) + z(-0.013, 0) + z(0, 0.011) + z(0, -0.011)) / 4 - z(0, 0); return GRAU * (1 - 0.72 * clamp(rund / 0.0045, 0, 1)); });
    kacheln.set(key, g);
  }
  return g;
}

registerProp('gesichterwand', (b) => {
  /**
   * Regal voller Gesichtsabgüsse. Ursprung am Boden in der Mitte der Rückseite. params: cols, rows, y (Unterkante), von (erste Nummer)
   * api: setOut(0..1): dieser Anteil wölbt sich heraus, aber nur, wenn gerade niemand hinsieht.  getOut(): Anzahl
   */
  const cols = b.p('cols', 14), rows = b.p('rows', 4), y0 = b.p('y', 1.0), von = b.p('von', 1), { w, h, tief } = ZELLE, W = cols * w, H = rows * h, rnd = rng(b.id);
  const eisen = eisenOf(b), n = cols * rows;
  for (const s of [-1, 1]) put(b.group, rbox(0.05, H + 0.1, tief + 0.05, eisen, 0), s * (W / 2 + 0.025), y0 + H / 2, (tief + 0.05) / 2);
  for (const y of [y0 - 0.025, y0 + H + 0.025]) put(b.group, rbox(W + 0.1, 0.05, tief + 0.05, eisen, 0), 0, y, (tief + 0.05) / 2);
  for (let i = 1; i < cols; i++) put(b.group, rbox(0.016, H, 0.03, eisen, 0), -W / 2 + i * w, y0 + H / 2, tief + 0.012);
  for (let j = 1; j < rows; j++) put(b.group, rbox(W, 0.03, 0.03, eisen, 0), 0, y0 + j * h, tief + 0.012);
  // Nummern: ein Bild für alle, je Reihe ein Streifen auf der Leiste
  for (let j = 0; j < rows; j++) put(b.group, picture(W, 0.034, (g, pw, ph) => {
    g.fillStyle = '#17120f'; g.fillRect(0, 0, pw, ph); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${ph * 0.82}px sans-serif`;
    for (let i = 0; i < cols; i++) { const x = ((i + 0.5) / cols) * pw; g.fillStyle = '#cdbf98'; g.fillRect(x - ph * 1.7, ph * 0.06, ph * 3.4, ph * 0.88); g.fillStyle = '#2a1c14'; g.fillText(String(von + (rows - 1 - j) * cols + i).padStart(4, '0'), x, ph * 0.54); }
  }, 2048), 0, y0 + j * h + (j ? 0 : -0.022), tief + 0.052 - (j ? 0.024 : 0));

  const felder = part('gesichter'), mat = feingips(b), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), eins = new THREE.Vector3(1, 1, 1);
  put(b.group, felder);
  const plaetze = Array.from({ length: n }, (_, k) => ({ at: new THREE.Vector3(-W / 2 + (k % cols + 0.5) * w, y0 + (Math.floor(k / cols) + 0.5) * h, tief), art: Math.floor(rnd() * 5.2) % 3, rang: rnd() }));
  const sets = MIENEN.map((art, a) => {
    const ids = plaetze.flatMap((p, k) => (p.art === a ? [k] : [])), mk = (r: 1 | -1): THREE.InstancedMesh => { const m = put(felder, new THREE.InstancedMesh(kachel(art, r), mat, Math.max(1, ids.length))); m.receiveShadow = true; m.userData.dispose = () => m.dispose(); return m; };
    return { ids, hohl: mk(-1), voll: mk(1) };
  });
  let soll = 0, ist = -1;
  const stellen = (): void => {
    ist = soll;
    for (const { ids, hohl, voll } of sets) {
      hohl.count = voll.count = 0;
      for (const k of ids) { const m = plaetze[k].rang < ist ? voll : hohl; mm.compose(plaetze[k].at, q, eins); m.setMatrixAt(m.count++, mm); }
      hohl.instanceMatrix.needsUpdate = voll.instanceMatrix.needsUpdate = true;
      hohl.computeBoundingSphere(); voll.computeBoundingSphere(); // damit die Wand im Rücken des Spielers nicht mitgezeichnet wird
    }
  };
  stellen();
  b.onUpdate(() => { if (soll !== ist && (b.ctx.eyesClosed || !watched(b))) stellen(); });
  b.api('setOut', ((v: number) => { soll = clamp(v, 0, 1); }) as never);
  b.api('getOut', (() => plaetze.filter((p) => p.rang < ist).length) as never);
  b.collide(W + 0.1, 0.2, y0 + H, { cz: 0.1 });
});

// ---------------------------------------------------------------- Körperform

const FORM = { w: 0.94, h: 2.08, d: 0.32, hohl: 0.25 };
/** Abstand zu einer Strecke. */
function strecke(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const ux = bx - ax, uy = by - ay, t = clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy), 0, 1);
  return Math.hypot(x - ax - ux * t, y - ay - uy * t);
}
/** Tiefe des Abdrucks: ein Mensch, der gerade steht, die Arme etwas vom Körper weg. */
function abdruck(x: number, y: number): number {
  const ax = Math.abs(x);
  let tief = 0;
  // Jedes Körperteil ist ein Wulst mit rundem Boden, das tiefste zählt
  const teil = (d: number, r: number, t: number): void => { const u = 1 - (d / r) ** 2; if (u > 0) tief = Math.max(tief, t * Math.pow(u, 0.6) * smoothstep(u, 0, 0.3)); };
  teil(strecke(ax, y, 0, 1.36, 0.1, 1.33), 0.135, 0.2); teil(strecke(ax, y, 0.02, 1.28, 0.02, 1.0), 0.175, 0.21); teil(strecke(ax, y, 0.03, 0.98, 0.07, 0.94), 0.15, 0.2);
  teil(strecke(ax, y, 0, 1.45, 0, 1.55), 0.062, 0.12);
  teil(Math.hypot(ax * 1.22, y - 1.68), 0.142, 0.17);
  teil(strecke(ax, y, 0.2, 1.36, 0.28, 1.08), 0.06, 0.13); teil(strecke(ax, y, 0.28, 1.08, 0.33, 0.84), 0.047, 0.11);
  teil(strecke(ax, y, 0.335, 0.8, 0.345, 0.73), 0.047, 0.08); for (let i = 0; i < 4; i++) teil(strecke(ax, y, 0.318 + i * 0.019, 0.72, 0.312 + i * 0.026, 0.645 + Math.abs(i - 1.4) * 0.01), 0.0105, 0.05); teil(strecke(ax, y, 0.3, 0.78, 0.272, 0.72), 0.013, 0.05);
  teil(strecke(ax, y, 0.095, 0.92, 0.105, 0.54), 0.088, 0.17); teil(strecke(ax, y, 0.105, 0.52, 0.11, 0.2), 0.066, 0.14); teil(strecke(ax, y, 0.112, 0.16, 0.135, 0.1), 0.058, 0.17);
  // Das Gesicht darin, ebenfalls hohl
  return tief + gesicht(x * 0.86, (y - 1.665) * 0.86, 'zu') * 0.85;
}
let koerper: THREE.BufferGeometry | null = null, wulst: THREE.BufferGeometry | null = null;
/** Geschlossene Form: Der Mensch darin drückt sich durch den Gips. */
const wulstGeo = (): THREE.BufferGeometry => (wulst ??= relief(reihe(-FORM.w / 2, FORM.w / 2, 31, 0.1), reihe(0, FORM.h, 50), (x, y) => abdruck(x, y) * 0.5, 0.013));
const koerperGeo = (): THREE.BufferGeometry => (koerper ??= relief(reihe(-FORM.w / 2, FORM.w / 2, 37, 0.1), reihe(0, FORM.h, 60), (x, y) => -Math.min(FORM.hohl, abdruck(x, y)), 0.011));

/** Eine Hälfte: Gipsblock im Eisenrahmen, vorn der Abdruck. Ursprung unten in der Mitte der Vorderseite, das Material liegt dahinter. tiefe staucht den Abdruck: flach bleibt er auch im Streiflicht sauber. */
function haelfte(b: PropBuild, parent: THREE.Object3D, mat = gips(b), tiefe = 0.6): void {
  const { w, h, d } = FORM, eisen = eisenOf(b);
  put(parent, new THREE.Mesh(koerperGeo(), mat)).scale.z = tiefe;
  for (const s of [-1, 1]) { put(parent, rbox(0.02, h, d, mat, 0), s * (w / 2 - 0.008), h / 2, -d / 2 - 0.001); put(parent, rbox(0.035, h + 0.02, 0.05, eisen, 0), s * (w / 2 + 0.01), h / 2, -0.03); }
  for (const y of [0.012, h - 0.008]) put(parent, rbox(w, 0.02, d, mat, 0), 0, y, -d / 2 - 0.001);
  put(parent, rbox(w, h, 0.02, mat, 0), 0, h / 2, -d + 0.01); put(parent, rbox(w + 0.055, 0.035, 0.05, eisen, 0), 0, h + 0.005, -0.03);
  // Zapfen und Löcher, damit die Hälften genau aufeinander passen
  for (const s of [-1, 1]) for (const y of [0.3, 1.05, 1.86]) put(parent, cyl(0.02, 0.026, 0.03, eisen, 10), s * (w / 2 - 0.055), y, 0.008, PI / 2);
}

registerProp('koerperform', (b) => {
  /**
   * Gussform eines Menschen, steht mit dem Rücken zur Wand (Ursprung am Boden, Wandseite). params: nr, zu (geschlossen), frei (die eine offene Form
   * mit Deckel, leuchtendem Abdruck und Anzeige).
   * api der freien Form: setLevel(0..1) wie weit der Schein im Abdruck steht, setOn(an), getLight() Stärke ihrer Lampe.
   */
  const { w, h, d } = FORM, nr = b.p('nr', '0000'), frei = b.p('frei', false), eisen = eisenOf(b), stahl = b.m({ color: 'brown', roughness: 0.7, metalness: 0.3, grime: 1.8 } as never), mat = gips(b);
  const tafel = (text: string, z: number): void => { put(b.group, rbox(0.5, 0.15, 0.014, eisen, 0), 0, h + 0.13, z); put(b.group, b.sign(text, { width: 0.47, aspect: 3.7, bg: '#d8cba4', fg: '#2a1c14' }), 0, h + 0.13, z + 0.0085); };
  b.collide(w, frei ? d : d * 0.8, h, { cz: frei ? d / 2 : d * 0.4 });

  if (b.p('zu', false)) {
    // Zwei Hälften aufeinander, mit Bändern verschraubt, aus der Naht ist Gips gelaufen
    const rnd = rng(b.id);
    put(b.group, rbox(w, h, d * 0.56, mat, 0.02), 0, h / 2, d * 0.28); put(b.group, rbox(w - 0.02, h - 0.02, d * 0.24, mat, 0.02), 0, h / 2, d * 0.68); put(b.group, new THREE.Mesh(wulstGeo(), mat), 0, 0, d * 0.803);
    for (const y of [0.34, 1.05, 1.78]) {
      put(b.group, rbox(w + 0.03, 0.05, d * 0.86, stahl, 0), 0, y, d * 0.42);
      // Das Band spannt sich über den Körper
      let vor: [number, number, number] | null = null;
      for (let i = 0; i <= 12; i++) { const x = (i / 12 - 0.5) * w, p: [number, number, number] = [x, y, d * 0.82 + Math.max(abdruck(x, y), abdruck(x, y + 0.02)) * 0.5 + 0.004]; if (vor) { const l = Math.hypot(p[0] - vor[0], p[2] - vor[2]); put(b.group, rbox(l + 0.008, 0.05, 0.014, stahl, 0), (p[0] + vor[0]) / 2, y, (p[2] + vor[2]) / 2, 0, -Math.atan2(p[2] - vor[2], p[0] - vor[0])); } vor = p; }
      for (const s of [-1, 1]) { put(b.group, cyl(0.022, 0.022, 0.03, eisen, 6), s * (w / 2 - 0.07), y, d * 0.86, PI / 2); put(b.group, rbox(0.03, 0.12, 0.09, eisen, 0), s * (w / 2 + 0.025), y, d * 0.56); }
    }
    for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, l = 0.08 + rnd() * 0.22; put(b.group, rbox(0.012, l, 0.02 + rnd() * 0.02, mat, 0), s * (w / 2 + 0.005), 0.15 + rnd() * 1.6, d * 0.56); }
    tafel(`${nr}  ${tr('BELEGT')}`, d * 0.8);
    return;
  }
  // Die freie ist aus dunklem Eisenguss: Nur der Abdruck leuchtet
  haelfte(b, put(b.group, new THREE.Group(), 0, 0, d), frei ? b.m({ color: 'wood', roughness: 0.9, grime: 2, patternInObjectSpace: true } as never) : mat, frei ? 1 : 0.6);
  if (!frei) { tafel(`${nr}  ${tr('BELEGT')}`, d); return; }

  // ---- Die freie Form
  const deckel = put(b.group, part('deckel'), -w / 2 - 0.02, 0, d + 0.02);
  haelfte(b, put(deckel, new THREE.Group(), w / 2, 0, 0, 0, PI));
  for (const y of [0.4, 1.7]) put(b.group, cyl(0.03, 0.03, 0.16, stahl, 12), -w / 2 - 0.03, y, d + 0.01);
  bake(deckel);
  // Der Schein sitzt auf dem Gips selbst: warm vom Boden herauf bis zur Füllhöhe, darüber nur ein Hauch
  const u = { uTime: { value: 0 }, uOn: { value: 1 }, uLevel: { value: b.p('level', 0.12) } };
  const licht = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uOn, uLevel; varying vec3 vP, vN;
      void main() {
        float tief = smoothstep(0.004, 0.09, -vP.z), rand = smoothstep(0.0, 0.02, -vP.z) * (1.0 - smoothstep(0.02, 0.07, -vP.z));
        float hoehe = 0.06 + uLevel * 1.78, welle = 0.006 * sin(vP.x * 26.0 + uTime * 1.7) + 0.004 * sin(vP.x * 51.0 - uTime * 2.3);
        float voll = 1.0 - smoothstep(-0.02, 0.012, vP.y - hoehe - welle), linie = exp(-pow((vP.y - hoehe - welle) / 0.012, 2.0));
        float form = 0.42 + 0.58 * clamp(vN.z, 0.0, 1.0), atem = 0.9 + 0.1 * sin(uTime * 1.1);
        vec3 c = vec3(1.0, 0.34, 0.07) * tief * form * (0.20 + 0.62 * voll) + vec3(1.0, 0.62, 0.22) * (rand * 0.35 + linie * tief * 0.9);
        gl_FragColor = vec4(c * uOn * atem, 1.0);
      }`,
  });
  const schein = put(b.group, part('schein'), 0, 0, d), haut = put(schein, new THREE.Mesh(koerperGeo(), licht)); haut.renderOrder = 2; haut.userData.dispose = () => licht.dispose();
  // Lichtfleck auf dem Boden davor
  const fleck = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uOn, uLevel; varying vec2 vUv; void main() { float d = 1.0 - vUv.y, x = (vUv.x - 0.5) * 2.0 / (0.4 + d * 0.6); float f = smoothstep(1.0, 0.2, abs(x)) * pow(1.0 - d, 1.6) * smoothstep(0.0, 0.04, d); gl_FragColor = vec4(vec3(1.0, 0.36, 0.08) * f * uOn * (0.16 + 0.2 * uLevel), 1.0); }',
  });
  const boden = put(schein, new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.1), fleck), 0, 0.012, 1.06, -PI / 2); boden.userData.ownGeometry = true; boden.userData.dispose = () => fleck.dispose(); boden.renderOrder = 3;
  // Leuchtkasten darüber wie am Taxi: diese ist frei
  put(b.group, rbox(0.62, 0.24, 0.13, eisen, 0.01), 0, h + 0.17, d - 0.05); for (const s of [-1, 1]) rod(b.group, [s * 0.2, h, d - 0.05], [s * 0.2, h + 0.06, d - 0.05], 0.014, stahl);
  const an = put(b.group, part('schild'), 0, h + 0.17, d + 0.0165), text = (): string => `0417 ${tr('FREI')}`;
  const hell = put(an, b.screen(text(), { width: 0.58, aspect: 2.8, bg: '#1a0d06', fg: '#ff9a3c' }));
  const kabel = b.m({ color: 'black', roughness: 0.6 } as never); rod(b.group, [0.25, h + 0.28, d - 0.08], [0.3, 3, 0.1], 0.012, kabel, 6);

  let on = true, level = u.uLevel.value, winkel = -1;
  b.onUpdate((dt, t) => {
    u.uTime.value = t % 1000;
    const flackern = Math.sin(t * 0.7) * Math.sin(t * 2.9) > 0.93 ? 0.55 + 0.45 * Math.sin(t * 70) : 1;
    u.uOn.value += ((on ? flackern : 0) - u.uOn.value) * Math.min(1, dt * 14);
    u.uLevel.value += (level - u.uLevel.value) * Math.min(1, dt * 0.8);
    // Je voller der Abdruck, desto weiter ist der Deckel zu. Er bewegt sich nur, wenn niemand hinsieht.
    if (winkel < 0 || b.ctx.eyesClosed || !watched(b)) winkel = 100 - 24 * level;
    deckel.rotation.y = -THREE.MathUtils.degToRad(winkel);
  });
  b.api('setLevel', ((v: number) => { level = clamp(v, 0, 1); }) as never);
  b.api('setOn', ((v: boolean) => { on = v; hell.visible = v; }) as never);
  b.api('getLight', (() => u.uOn.value * (0.75 + 0.5 * u.uLevel.value)) as never);
  b.collide(0.3, 0.9, h, { cx: -w / 2 - 0.18, cz: d + 0.46 });
});

// ---------------------------------------------------------------- Laufschiene

/** Gipshand, hängt mit den Fingern nach unten. Ursprung am Handgelenk. s spiegelt sie. */
function hand(parent: THREE.Object3D, mat: THREE.Material, s: 1 | -1): void {
  put(parent, cyl(0.03, 0.026, 0.11, mat, 9), 0, -0.045, 0).scale.z = 0.8;
  put(parent, cyl(0.036, 0.043, 0.095, mat, 9), 0, -0.135, 0).scale.z = 0.46;
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.021, l = [0.075, 0.09, 0.084, 0.062][i], krumm = 0.012 + i * 0.004; rod(parent, [x * 0.95, -0.175, 0], [x * 1.12, -0.175 - l * 0.55, krumm], 0.0098, mat, 5); rod(parent, [x * 1.12, -0.175 - l * 0.55, krumm], [x * 1.14, -0.175 - l, krumm * 2.6], 0.0085, mat, 5); }
  rod(parent, [s * 0.032, -0.11, 0.004], [s * 0.062, -0.165, 0.022], 0.011, mat, 5); rod(parent, [s * 0.062, -0.165, 0.022], [s * 0.066, -0.2, 0.032], 0.009, mat, 5);
}

registerProp('foerderbahn', (b) => {
  /**
   * Laufschiene unter der Lagerdecke mit Haken, an jedem dritten ein Paar Hände aus Gips. Ursprung: Raumecke auf Deckenhöhe.
   * params: punkte ([x, z][]), tief. api: setRun(m/s) läuft durch, ruck(m) ein Ruck weiter, alles schwingt nach
   */
  const pts = b.p<[number, number][]>('punkte', []), tief = b.p('tief', 0.32), eisen = b.m({ color: 'black', roughness: 0.4, metalness: 0.6 } as never), blech = b.m({ color: 'sun', roughness: 0.6, grime: 1.6 } as never), rnd = rng(b.id), ABSTAND = 0.46;
  const wege: { ax: number; az: number; dx: number; dz: number; len: number; rot: number; von: number }[] = [];
  let laenge = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [cx, cz] = pts[i + 1], len = Math.hypot(cx - ax, cz - az), rot = Math.atan2(cx - ax, cz - az);
    put(b.group, rbox(0.045, 0.07, len + 0.045, eisen, 0), (ax + cx) / 2, -tief, (az + cz) / 2, 0, rot);
    for (let v = 0.3; v < len; v += 2.3) { const x = ax + ((cx - ax) * v) / len, z = az + ((cz - az) * v) / len; rod(b.group, [x, 0, z], [x, -tief, z], 0.012, eisen, 5); }
    wege.push({ ax, az, dx: (cx - ax) / len, dz: (cz - az) / len, len, rot, von: laenge }); laenge += len;
  }
  const stueck = (mat: THREE.Material, baue: (g: THREE.Group) => void): THREE.BufferGeometry => { const g = new THREE.Group(); baue(g); g.add(rbox(0.001, 0.001, 0.001, mat, 0)); bake(g); return (g.children.find((o) => (o as THREE.Mesh).isMesh) as THREE.Mesh).geometry; };
  const n = Math.max(1, Math.floor(laenge / ABSTAND)), paare = Math.ceil(n / 3), weiss = feingips(b);
  const feld = (geo: THREE.BufferGeometry, mat: THREE.Material, zahl: number): THREE.InstancedMesh => { const m = put(halter, new THREE.InstancedMesh(geo, mat, zahl)); m.userData.ownGeometry = true; m.frustumCulled = false; m.receiveShadow = true; m.userData.dispose = () => m.dispose(); return m; };
  const halter = put(b.group, part('haken'));
  const haken = feld(stueck(eisen, (g) => { rod(g, [0, 0, 0], [0, -0.13, 0], 0.006, eisen, 4); rod(g, [-0.1, -0.13, 0], [0.1, -0.13, 0], 0.006, eisen, 4); for (const s of [-1, 1]) rod(g, [s * 0.09, -0.13, 0], [s * 0.09, -0.17, 0], 0.004, eisen, 4); }), eisen, n);
  const marken = feld(stueck(blech, (g) => put(g, rbox(0.075, 0.05, 0.004, blech, 0), 0, -0.09, 0.008)), blech, n);
  const haende = feld(stueck(weiss, (g) => { for (const s of [-1, 1] as const) hand(put(g, new THREE.Group(), s * 0.09, -0.17, 0), weiss, s === 1 ? -1 : 1); }), weiss, paare); toenen(haende.geometry, () => GRAU); haende.castShadow = true;
  const eigen = Array.from({ length: n }, () => ({ dreh: (rnd() - 0.5) * 0.7, phase: rnd() * 6.28, takt: 2.7 + rnd() * 0.9 }));
  const mm = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), p = new THREE.Vector3(), eins = new THREE.Vector3(1, 1, 1);
  let lauf = 0, soll = 0, weg = 0, rest = 0, schwung = 0.05;
  const stellen = (t: number): void => {
    for (let k = 0; k < n; k++) {
      const s = (weg + 0.3 + k * ABSTAND) % laenge, w = wege.find((o) => s <= o.von + o.len) ?? wege[wege.length - 1], v = s - w.von, o = eigen[k];
      p.set(w.ax + w.dx * v, -tief, w.az + w.dz * v);
      q.setFromEuler(e.set(Math.sin(t * o.takt + o.phase) * schwung, w.rot + o.dreh, Math.sin(t * o.takt * 0.83 + o.phase * 2) * schwung * 0.5));
      mm.compose(p, q, eins); haken.setMatrixAt(k, mm); marken.setMatrixAt(k, mm); if (k % 3 === 1 || (k === n - 1 && n % 3 === 1)) haende.setMatrixAt(Math.floor(k / 3), mm);
    }
    haken.instanceMatrix.needsUpdate = marken.instanceMatrix.needsUpdate = haende.instanceMatrix.needsUpdate = true;
  };
  if (wege.length) stellen(0);
  b.onUpdate((dt, t) => {
    if (!wege.length) return;
    lauf += (soll - lauf) * Math.min(1, dt * 7);
    const zug = Math.min(rest, dt * 0.9); rest -= zug;
    weg += lauf * dt + zug;
    schwung = Math.max(0.012, schwung - dt * schwung * 0.45);
    if (schwung > 0.0125 || lauf > 0.001 || zug > 0) stellen(t);
  });
  b.api('setRun', ((v: number) => { if (v !== soll) schwung = Math.min(0.24, schwung + 0.13); soll = v; }) as never);
  b.api('ruck', ((m = 0.12) => { rest = Math.min(0.5, rest + m); schwung = Math.min(0.26, schwung + 0.1); }) as never);
});
