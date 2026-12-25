import * as THREE from 'three';
import { ball, capsule, cyl, part, put, rbox } from '../build/shapes';
import { registerProp, type PropBuild } from './registry';
import { rod } from './rooms2';
import { tr } from '../../i18n/lang';

/** Mikrofon und Kopfhörer: Studiogeräte der siebziger Jahre. Der Spieler steht direkt davor, deshalb feiner gebaut als Möbel. */

type P3 = [number, number, number];
const deg = THREE.MathUtils.degToRad;

function ring(parent: THREE.Object3D, r: number, tube: number, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  return put(parent, new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 40), mat), x, y, z, rx, ry, rz);
}
function cable(parent: THREE.Object3D, pts: P3[], r: number, mat: THREE.Material, seg = 40): THREE.Mesh {
  return put(parent, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 6), mat));
}
/** Drehkörper aus [Radius, Höhe]. */
function lathe(parent: THREE.Object3D, profile: [number, number][], mat: THREE.Material, seg = 28): THREE.Mesh {
  return put(parent, new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat));
}

const materials = (b: PropBuild) => ({
  chrome: b.m({ color: 'cloth', roughness: 0.2, metalness: 0.6, grime: 0.4 } as never),
  nickel: b.m({ color: 'cloth', roughness: 0.42, metalness: 0.35, grime: 0.5 } as never),
  steel: b.m('metal'),
  black: b.m({ color: 'black', roughness: 0.42, grime: 0.4 } as never),
  rubber: b.m({ color: 'black', roughness: 0.95, grime: 0.4 } as never),
});

/**
 * Großmembran-Mikrofon in der Spinne, am Galgenstativ, mit Poppschutz. Einsprechrichtung ist +Z.
 * Liefert den Punkt vor der Kapsel.
 */
export function buildMic(b: PropBuild, parent: THREE.Object3D): THREE.Object3D {
  const { chrome, nickel, steel, black, rubber } = materials(b), MY = 1.44, MZ = 0.34;
  // Gussfuß, Rohr in zwei Stufen, Klemmen
  lathe(parent, [[0, 0], [0.19, 0], [0.19, 0.012], [0.165, 0.026], [0.06, 0.04], [0.03, 0.06], [0, 0.06]], black);
  ring(parent, 0.186, 0.007, rubber, 0, 0.008, 0, Math.PI / 2);
  put(parent, cyl(0.016, 0.016, 0.8, chrome, 16), 0, 0.45, 0); put(parent, cyl(0.011, 0.011, 0.72, chrome, 14), 0, 1.14, 0);
  lathe(parent, [[0.012, 0.8], [0.022, 0.81], [0.024, 0.85], [0.018, 0.88], [0.011, 0.885]], black, 16);
  rod(parent, [0, 0.845, 0], [0.05, 0.845, 0], 0.005, nickel); put(parent, cyl(0.013, 0.013, 0.014, black, 10), 0.054, 0.845, 0, 0, 0, Math.PI / 2);
  // Gelenk und Galgen mit Gegengewicht
  put(parent, cyl(0.026, 0.026, 0.044, black, 18), 0, 1.5, 0, 0, 0, Math.PI / 2); for (const s of [-1, 1]) put(parent, cyl(0.017, 0.02, 0.018, nickel, 12), s * 0.031, 1.5, 0, 0, 0, Math.PI / 2);
  const tip: P3 = [0, 1.585, MZ];
  rod(parent, [0, 1.44, -0.24], tip, 0.0085, chrome, 12); put(parent, cyl(0.027, 0.027, 0.09, black, 18), 0, 1.448, -0.207, deg(76));
  // Bügel hält die Spinne von oben
  put(parent, ball(0.014, black, 12), ...tip); put(parent, cyl(0.007, 0.007, 0.03, nickel, 10), 0, 1.568, MZ);
  const bow = new THREE.TorusGeometry(0.066, 0.0045, 8, 24, Math.PI); put(parent, new THREE.Mesh(bow, nickel), 0, MY + 0.045, MZ); for (const s of [-1, 1]) rod(parent, [s * 0.066, MY + 0.045, MZ], [s * 0.066, MY - 0.055, MZ], 0.0045, nickel);
  for (const y of [MY + 0.005, MY - 0.055]) ring(parent, 0.066, 0.0035, nickel, 0, y, MZ, Math.PI / 2);
  // Gummizüge im Zickzack zwischen Ring und Gehäuse
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2, c = a + 0.39, top = MY + 0.005, low = MY - 0.055, m = MY - 0.028; const out = (w: number, y: number): P3 => [Math.cos(w) * 0.066, y, MZ + Math.sin(w) * 0.066], inn = (w: number): P3 => [Math.cos(w) * 0.034, m, MZ + Math.sin(w) * 0.034]; rod(parent, out(a, top), inn(c), 0.0018, rubber, 5); rod(parent, out(a, low), inn(c), 0.0018, rubber, 5); }
  // Gehäuse
  const body = put(parent, new THREE.Group(), 0, MY, MZ);
  lathe(body, [[0, -0.112], [0.018, -0.112], [0.022, -0.106], [0.024, -0.094], [0.033, -0.082], [0.034, 0.002], [0.037, 0.005], [0.037, 0.013], [0.034, 0.016], [0, 0.016]], steel, 32);
  put(body, cyl(0.0345, 0.0345, 0.003, black, 32), 0, -0.07, 0);
  put(body, rbox(0.018, 0.012, 0.003, b.m({ color: 'coral', roughness: 0.3 } as never), 0), 0, -0.045, 0.0335);
  // Korb: dunkler Kern, darüber Drahtgeflecht, Mittelsteg
  put(body, capsule(0.0305, 0.03, b.m({ color: 'black', roughness: 0.7, grime: 0 } as never)), 0, 0.046, 0);
  put(body, cyl(0.02, 0.02, 0.006, brass(b), 20), 0, 0.045, 0.0285, Math.PI / 2);
  const R = 0.0345, prof = (t: number): [number, number] => (t < 0.55 ? [R, 0.016 + (t / 0.55) * 0.045] : [R * Math.cos(((t - 0.55) / 0.45) * Math.PI * 0.5), 0.061 + R * 0.75 * Math.sin(((t - 0.55) / 0.45) * Math.PI * 0.5)]);
  for (let i = 1; i < 11; i++) { const [r, y] = prof(i / 11); put(body, new THREE.Mesh(new THREE.TorusGeometry(r, 0.0011, 4, 28), steel), 0, y, 0, Math.PI / 2); }
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; cable(body, Array.from({ length: 8 }, (_, k): P3 => { const [r, y] = prof(k / 7); return [Math.cos(a) * r, y, Math.sin(a) * r]; }), 0.0011, steel, 9); }
  cable(body, Array.from({ length: 13 }, (_, k): P3 => { const u = k / 6 - 1, [r, y] = prof(1 - Math.abs(u)); return [Math.sign(u) * r * 1.02, y + 0.001, 0]; }), 0.003, steel, 30);
  // Kabel: aus dem Boden des Mikrofons im Bogen ans Stativ und hinunter
  put(body, cyl(0.011, 0.009, 0.045, black, 12), 0, -0.133, 0);
  cable(parent, [[0, MY - 0.15, MZ], [0, MY - 0.24, MZ - 0.02], [0.01, MY - 0.3, 0.18], [0.02, 1.16, 0.035], [0.022, 1.0, 0.012], [-0.02, 0.7, 0.016], [0.022, 0.35, 0.014], [0.03, 0.08, 0.05], [0.1, 0.03, 0.16], [0.2, 0.008, 0.2], [0.33, 0.007, 0.12]], 0.0048, rubber, 70);
  for (const y of [1.02, 0.6]) put(parent, cyl(0.021, 0.021, 0.012, black, 12), 0, y, 0.004);
  // Poppschutz: doppelter Holzring mit Nylon, Schwanenhals zum Stativ
  const PZ = MZ + 0.13, PY = 1.485;
  ring(parent, 0.078, 0.0055, black, 0, PY, PZ);
  put(parent, cyl(0.077, 0.077, 0.0015, b.m({ color: 'black', opacity: 0.72, roughness: 0.9, grime: 0 } as never), 36), 0, PY, PZ, Math.PI / 2);
  cable(parent, [[0.022, 1.3, 0], [0.09, 1.3, 0.06], [0.15, 1.34, 0.22], [0.14, 1.41, 0.4], [0.078, PY - 0.02, PZ]], 0.005, nickel, 40); put(parent, cyl(0.021, 0.021, 0.03, black, 14), 0, 1.3, 0);
  // Fassung der Bereitschaftslampe (die Lampe selbst setzt die Station)
  put(parent, cyl(0.013, 0.015, 0.03, black, 14), 0, 1.612, MZ);
  return put(parent, new THREE.Object3D(), 0, 1.48, 0.4);
}
/** Wo die Station ihre Statuslampe auf das Mikrofon setzt: Höhe, Tiefe, Radius. */
export const MIC_LAMP = { y: 1.632, z: 0.34, r: 0.013 };

const brass = (b: PropBuild): THREE.Material => b.m({ color: 'sun', roughness: 0.3, metalness: 0.5, grime: 0.3 } as never);

registerProp('mikro', (b) => { b.anchor('head', buildMic(b, b.group)); b.collide(0.3, 0.3, 1.5); });

/** Geschlossener Studiokopfhörer. Ursprung: Mitte zwischen den Muscheln, Bügel nach oben, Muscheln links und rechts. */
export function buildHeadphones(b: PropBuild, parent: THREE.Object3D): void {
  const { nickel, steel: chrome, black, rubber } = materials(b), leather = b.m({ color: 'brown', roughness: 0.6, grime: 0.5 } as never), shell = b.m({ color: b.p('color', 'orange'), roughness: 0.32, grime: 0.5 } as never);
  // Bügel: Stahlband, darunter breites Lederpolster
  const band = (r: number, w: number, t: number, a0: number, a1: number, mat: THREE.Material): void => {
    const s = new THREE.Shape(); s.absarc(0, 0, r + t, a0, a1, false); s.absarc(0, 0, r, a1, a0, true); s.closePath();
    put(parent, new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: Math.min(0.003, t * 0.4), bevelThickness: 0.003, bevelSegments: 2, curveSegments: 32 }), mat), 0, 0.05, -w / 2);
  };
  band(0.083, 0.014, 0.0025, 0.02, Math.PI - 0.02, chrome); band(0.071, 0.034, 0.009, 0.5, Math.PI - 0.5, leather);
  for (const s of [-1, 1]) {
    // Verstellschiene und Gabel
    put(parent, rbox(0.004, 0.05, 0.012, chrome, 0), s * 0.085, 0.042, 0); put(parent, rbox(0.012, 0.018, 0.022, black, -0.003), s * 0.086, 0.052, 0);
    const fork = new THREE.TorusGeometry(0.047, 0.0032, 8, 24, Math.PI); put(parent, new THREE.Mesh(fork, chrome), s * 0.082, -0.018, 0, 0, Math.PI / 2, 0); for (const z of [-1, 1]) put(parent, ball(0.006, nickel, 10), s * 0.082, -0.018, z * 0.046);
    // Muschel: Drehkörper, Achse nach außen
    const cup = put(parent, new THREE.Group(), s * 0.06, -0.018, 0, 0, 0, s * -Math.PI / 2 + s * 0.09);
    lathe(cup, [[0, 0.004], [0.041, 0.004], [0.043, 0.008], [0.043, 0.02], [0.038, 0.028], [0.03, 0.031]], black, 36);
    lathe(cup, [[0.031, 0.029], [0.029, 0.034], [0.02, 0.037], [0, 0.038]], shell, 36); ring(cup, 0.031, 0.0016, chrome, 0, 0.031, 0, Math.PI / 2); put(cup, cyl(0.007, 0.007, 0.003, chrome, 16), 0, 0.039, 0);
    // Ohrpolster: dicker Wulst nach innen, Stoff darin
    put(cup, new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0125, 12, 36), leather), 0, -0.003, 0, Math.PI / 2); put(cup, cyl(0.022, 0.022, 0.004, rubber, 24), 0, 0.0, 0);
  }
}

registerProp('kopfhoerer', (b) => {
  // Hängt an einem Holzbrett mit Haken, schräg zum Raum gedreht. Das Aufsetzen ist Teil der Mikrofon-Station. params: color
  const { nickel, black, rubber } = materials(b);
  put(b.group, rbox(0.13, 0.19, 0.018, b.m('wood'), 0.004), 0, 0.12, 0.009);
  for (const y of [0.195, 0.045]) put(b.group, cyl(0.005, 0.005, 0.003, nickel, 10), 0, y, 0.0195, Math.PI / 2);
  put(b.group, cyl(0.02, 0.02, 0.008, black, 18), 0, 0.12, 0.022, Math.PI / 2);
  cable(b.group, [[0, 0.12, 0.02], [0, 0.118, 0.06], [0, 0.118, 0.12], [0, 0.135, 0.14]], 0.007, nickel, 20); put(b.group, ball(0.01, nickel, 12), 0, 0.138, 0.141);
  const hang = put(b.group, new THREE.Group(), 0, 0.004, 0.092, deg(5), deg(32), 0);
  buildHeadphones(b, hang);
  // Wendelkabel: hängt durch und endet in der Buchse
  const from = hang.localToWorld(new THREE.Vector3(-0.08, -0.07, 0)); b.group.worldToLocal(from);
  const axis = new THREE.CatmullRomCurve3([from, new THREE.Vector3(from.x - 0.005, -0.2, from.z - 0.01), new THREE.Vector3(-0.03, -0.37, 0.07), new THREE.Vector3(0.05, -0.39, 0.06), new THREE.Vector3(0.1, -0.3, 0.045)]);
  const N = 380, turns = 40, pts: P3[] = [];
  for (let i = 0; i <= N; i++) { const t = i / N, c = axis.getPoint(t), d = axis.getTangent(t), u = new THREE.Vector3(0, 0, 1).cross(d).normalize(), v = d.clone().cross(u), a = t * turns * Math.PI * 2, r = 0.0075 * Math.min(1, t * 12, (1 - t) * 12); c.addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r); pts.push([c.x, c.y, c.z]); }
  put(b.group, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 480, 0.0024, 5), rubber));
  put(b.group, rbox(0.06, 0.06, 0.02, black, 0.003), 0.1, -0.27, 0.01); put(b.group, cyl(0.008, 0.008, 0.035, nickel, 12), 0.1, -0.275, 0.035, Math.PI / 2);
});

/** Lampe, die ihren Zustand über das Material zeigt: Die Zahl der Lichter im Raum bleibt gleich. `rot` blinkt und geht dann zurück. */
function zeigerLampe(b: PropBuild, parent: THREE.Object3D, x: number, y: number, z: number, r: number, zeigt?: (an: string) => void): (an: string) => void {
  const { black, nickel } = materials(b);
  put(parent, cyl(r * 1.25, r * 1.4, r * 0.9, black, 16), x, y - r * 0.7, z); ring(parent, r * 1.12, r * 0.14, nickel, x, y - r * 0.2, z, Math.PI / 2);
  // Eigene Farben statt der verblichenen Palette: Im Dunkeln wird aus deren Grün Weiß, und genau auf die Farbe kommt es hier an
  const hell = (c: string): THREE.Material => new THREE.MeshBasicMaterial({ color: c, fog: false });
  const mats: Record<string, THREE.Material> = { aus: b.m({ color: 'clay', roughness: 0.35, grime: 0.6 } as never), bereit: hell('#c98a2c'), hoert: hell('#ff3a20'), gruen: hell('#28d957'), rot: hell('#ff2a14') };
  mats.gehoert = mats.gruen;
  const birne = put(put(parent, part('lampe'), x, y, z), ball(r, mats.aus, 14));
  let ruhe = 'aus', blinkt = 0;
  b.onUpdate((dt) => { if (blinkt <= 0) return; blinkt -= dt; birne.material = blinkt <= 0 ? mats[ruhe] : Math.floor(blinkt * 5) % 2 ? mats.aus : mats.rot; if (blinkt <= 0) zeigt?.(ruhe); });
  return (an) => { if (an === 'rot') { if (ruhe === 'aus') ruhe = 'bereit'; blinkt = 1.6; birne.material = mats.rot; zeigt?.('rot'); return; } blinkt = 0; ruhe = an in mats ? an : 'aus'; birne.material = mats[ruhe]; zeigt?.(ruhe); };
}

registerProp('tischmikro', (b) => {
  // Tischmikrofon am Empfang: runder Fuß, Schwanenhals, Korb. Vorn die Lampe: rot, solange es zuhört, grün, wenn es etwas gehört hat.
  const { chrome, nickel, steel, black, rubber } = materials(b), g = put(b.group, new THREE.Group());
  g.scale.setScalar(1.45);
  lathe(g, [[0, 0], [0.088, 0], [0.09, 0.006], [0.086, 0.022], [0.06, 0.036], [0.028, 0.044], [0.018, 0.058], [0, 0.058]], black, 36);
  ring(g, 0.087, 0.0035, chrome, 0, 0.016, 0, Math.PI / 2);
  cable(g, [[0, 0.05, 0], [0, 0.14, -0.012], [0, 0.235, 0.004], [0, 0.29, 0.055]], 0.0085, nickel, 30);
  for (let i = 0; i < 12; i++) { const t = i / 11; ring(g, 0.0095, 0.0014, chrome, 0, 0.075 + t * 0.15, -0.012 * Math.sin(Math.PI * (0.35 + t * 0.55)), Math.PI / 2); }
  // Kopf zeigt schräg nach oben zum Sprecher
  const kopf = put(g, new THREE.Group(), 0, 0.31, 0.085, deg(62));
  lathe(kopf, [[0, -0.05], [0.017, -0.05], [0.021, -0.04], [0.025, -0.01], [0.032, 0.004], [0.034, 0.012], [0, 0.012]], steel, 28);
  ring(kopf, 0.034, 0.004, brass(b), 0, 0.012, 0, Math.PI / 2);
  // Dicke schwarze Kugel vor Sonne und roter Tür: Daran erkennt man es auch vom Eingang aus als Mikrofon
  put(kopf, ball(0.046, b.m({ color: 'black', roughness: 1, grime: 0.2 } as never), 22), 0, 0.044, 0).scale.y = 1.12;
  ring(kopf, 0.043, 0.0045, chrome, 0, 0.03, 0, Math.PI / 2);
  const lampe = zeigerLampe(b, g, 0, 0.056, 0.05, 0.016);
  put(g, b.sign(tr('BITTE SPRECHEN'), { width: 0.13, aspect: 4.6, bg: '#d9c79a', fg: '#2a1a12' }), 0, 0.02, 0.096, deg(-14));
  cable(g, [[0, 0.012, -0.085], [0.02, 0.006, -0.16], [-0.03, 0.005, -0.23], [0.01, 0.005, -0.3]], 0.0035, rubber, 24);
  b.anchor('focus', put(g, new THREE.Object3D(), 0, 0.33, 0.13));
  b.api('lampe', ((an: string) => lampe(an)) as never);
});

registerProp('geraeuschmarke', (b) => {
  // Leuchtschild neben einem Geräuschgerät: sagt im Dunkeln, was es macht, und die Lampe darüber, ob es auf Band ist. h = Höhe des Ständers, 0 = an der Wand.
  const { nickel, black } = materials(b), g = b.group, h = b.p('h', 0.95), w = b.p('w', 0.32), hoch = w / 3;
  if (h > 0) {
    lathe(g, [[0, 0], [0.11, 0], [0.112, 0.008], [0.09, 0.02], [0.03, 0.03], [0.014, 0.05], [0, 0.05]], black, 28);
    put(g, cyl(0.009, 0.011, h - 0.04, nickel, 12), 0, h / 2, -0.012);
  }
  const kopf = put(g, new THREE.Group(), 0, h, 0, h > 0 ? deg(-12) : 0);
  put(kopf, rbox(w + 0.03, hoch + 0.03, 0.03, black, 0.004), 0, 0, 0);
  const schrift = put(kopf, b.sign(b.p('text', ''), { width: w, aspect: 3, bg: '#d9c79a', fg: '#2a1a12', glow: true }), 0, 0, 0.0165);
  // Das ganze Schild färbt sich mit: So sieht man es auch, wenn man gerade auf das Gerät schaut
  const farbe: Record<string, string> = { gruen: '#5fd07a', rot: '#e8563c' };
  const lampe = zeigerLampe(b, kopf, 0, hoch / 2 + 0.055, 0, 0.032, (an) => schrift.userData.setColors(farbe[an] ?? '#d9c79a', '#2a1a12'));
  b.api('lampe', ((an: string) => lampe(an)) as never);
});
