import { Matrix4, Quaternion, Vector3 } from 'three';
import { GELENKE, type FigurForm } from './figur';
import type { GestaltRig } from './gestalten';

/**
 * Hände, die ein Ziel haben: an die Wange, an die Brust, über die Augen, zum Spieler (docs/figuren.md, Schauspiel).
 * Ein Griff sagt, wo die Hand liegt, wohin die Finger zeigen und wohin die Handfläche sieht. Ellbogen und Schulter folgen daraus.
 * Gerechnet wird im Raum des Rumpfgelenks, die Hand bleibt also am Gesicht, auch wenn der Kopf sich bewegt.
 */
interface Griffmass {
  /** Woran das Ziel hängt: `kopf` ab der Mitte zwischen den Augen, `brust` ab dem Rumpfgelenk, `spieler` in Richtung seiner Augen,
   * `schenkel` auf dem eigenen Oberschenkel, `mitte` zwischen beiden (im Sitzen: nach außen, Anteil des Wegs zum Knie, Höhe über dem Stoff). */
  an: 'kopf' | 'brust' | 'spieler' | 'schenkel' | 'mitte';
  /** Berührter Punkt in Metern, für die rechte Hand. Links ist gespiegelt. Bei `spieler`: rechts, hoch, Weite als Anteil der Armlänge. */
  p: [number, number, number];
  /** Richtung der Finger und Richtung, in die die Handfläche sieht. */
  finger: [number, number, number];
  flaeche: [number, number, number];
  /** Welcher Teil der Hand den Punkt berührt: Abstand vom Handgelenk (0,07 Ballen, 0,16 Fingerspitzen). */
  punkt: number;
  /** Krümmung der Finger und ihrer Spitzen. */
  krumm: [number, number];
  /** Bei `brust`: liegt auf der Kleidung auf, der Abstand wird am Netz gemessen und kommt dazu: vorn und hinten zu `p[2]`, an der Seite zu `p[0]`. */
  auf?: 'vorn' | 'seite' | 'hinten';
  /** Wohin der Ellbogen zeigt. */
  ellbogen?: [number, number, number];
}
const GRIFFMASSE = {
  wange: { an: 'kopf', p: [0.062, -0.052, -0.04], finger: [-0.12, 0.92, -0.36], flaeche: [-0.88, 0, -0.45], punkt: 0.105, krumm: [0.1, 0.15] },
  /** Unter dem Auge entlang wischen. */
  auge: { an: 'kopf', p: [0.036, -0.026, -0.002], finger: [-0.62, 0.76, -0.12], flaeche: [-0.25, -0.1, -0.95], punkt: 0.158, krumm: [0.22, 0.3] },
  mund: { an: 'kopf', p: [-0.004, -0.076, 0.012], finger: [-0.78, 0.62, 0], flaeche: [0, 0, -1], punkt: 0.135, krumm: [0.12, 0.2] },
  /** Brille am Bügel zurechtrücken. */
  brille: { an: 'kopf', p: [0.066, -0.004, 0], finger: [-0.42, 0.84, -0.3], flaeche: [-0.85, 0, -0.5], punkt: 0.155, krumm: [0.4, 0.5], ellbogen: [0.8, -1, 0.1] },
  /** Gegen das Licht. */
  stirn: { an: 'kopf', p: [0.0, 0.045, 0.04], finger: [-0.95, 0.12, 0.25], flaeche: [0, -0.85, -0.5], punkt: 0.12, krumm: [0.08, 0.1], ellbogen: [1, -0.35, 0.1] },
  ohr: { an: 'kopf', p: [0.1, -0.008, -0.105], finger: [-0.05, 0.9, -0.4], flaeche: [-1, 0, 0], punkt: 0.09, krumm: [0.12, 0.25], ellbogen: [1, -0.8, 0] },
  /** Über ein Gesicht tasten, das nicht da ist. */
  gesicht: { an: 'kopf', p: [0.034, -0.03, 0.008], finger: [-0.16, 0.97, -0.14], flaeche: [-0.15, 0, -1], punkt: 0.145, krumm: [0.12, 0.3], ellbogen: [0.75, -1, 0] },
  herz: { an: 'brust', p: [0.005, 0.24, 0.004], finger: [-0.86, 0.46, 0.06], flaeche: [0, -0.12, -1], punkt: 0.09, krumm: [0.12, 0.18], auf: 'vorn' },
  /** Darüber gelegt: die zweite Hand auf der ersten. */
  herz2: { an: 'brust', p: [-0.03, 0.215, 0.034], finger: [-0.92, 0.3, 0.04], flaeche: [0, -0.12, -1], punkt: 0.1, krumm: [0.16, 0.24], auf: 'vorn' },
  /** Die Hand vor sich halten und ansehen. */
  ansehen: { an: 'brust', p: [0.1, 0.23, 0.33], finger: [-0.3, 0.85, 0.42], flaeche: [-0.15, 0.35, -0.9], punkt: 0.09, krumm: [0.22, 0.35] },
  falten: { an: 'brust', p: [0.0, 0.05, 0.03], finger: [-0.93, -0.2, 0.2], flaeche: [-0.1, 0.35, -0.95], punkt: 0.12, krumm: [0.55, 0.75], auf: 'vorn' },
  /** Bitte, nach Ihnen: offene Hand zur Seite. */
  bitte: { an: 'brust', p: [0.34, 0.1, 0.3], finger: [0.7, 0.08, 0.7], flaeche: [-0.35, 0.9, 0.2], punkt: 0.09, krumm: [0.1, 0.12] },
  /** Die Hand geht dem Spieler entgegen, noch unsicher, dann weit. */
  halb: { an: 'spieler', p: [0.04, -0.07, 0.66], finger: [0, 0.35, 1], flaeche: [-0.5, -0.75, 0.3], punkt: 0.12, krumm: [0.24, 0.32] },
  spieler: { an: 'spieler', p: [0.03, -0.05, 0.94], finger: [-0.05, 0.42, 1], flaeche: [-0.35, -0.6, 0.8], punkt: 0.12, krumm: [0.14, 0.2] },
  /** Offen hingehalten, die Fläche nach oben. */
  bittend: { an: 'spieler', p: [0.06, -0.02, 0.93], finger: [0, 0.3, 1], flaeche: [-0.3, 0.95, -0.2], punkt: 0.12, krumm: [0.2, 0.28] },
  // Im Stehen: in der Hüfte, in der Tasche (die Hand steckt im Stoff), im Rücken, vor dem Bauch, an den anderen Arm gefasst
  huefte: { an: 'brust', p: [-0.004, -0.09, 0.035], finger: [-0.5, -0.5, 0.75], flaeche: [-0.92, -0.05, -0.4], punkt: 0.07, krumm: [0.35, 0.5], auf: 'seite', ellbogen: [1, 0.1, -0.55] },
  tasche: { an: 'brust', p: [-0.045, -0.17, 0.035], finger: [-0.12, -1, 0.22], flaeche: [-1, 0, 0], punkt: 0.09, krumm: [0.3, 0.4], auf: 'seite', ellbogen: [0.55, 0.1, -1] },
  ruecken: { an: 'brust', p: [0.0, -0.07, -0.012], finger: [-0.9, -0.42, 0], flaeche: [0, 0.1, -1], punkt: 0.1, krumm: [0.3, 0.4], auf: 'hinten', ellbogen: [0.9, 0.1, -0.7] },
  ruecken2: { an: 'brust', p: [0.02, -0.075, -0.045], finger: [-0.95, -0.25, 0], flaeche: [0, 0.1, -1], punkt: 0.08, krumm: [0.45, 0.6], auf: 'hinten', ellbogen: [0.9, 0.1, -0.7] },
  bauch: { an: 'brust', p: [0.0, -0.05, 0.012], finger: [-0.9, -0.35, 0.12], flaeche: [0, 0.1, -1], punkt: 0.11, krumm: [0.3, 0.4], auf: 'vorn', ellbogen: [0.9, -0.8, -0.4] },
  bauch2: { an: 'brust', p: [-0.02, -0.045, 0.042], finger: [-0.94, -0.25, 0.05], flaeche: [0, 0.1, -1], punkt: 0.1, krumm: [0.4, 0.55], auf: 'vorn', ellbogen: [0.9, -0.8, -0.4] },
  arm: { an: 'brust', p: [-0.12, 0.03, 0.045], finger: [-0.95, 0.12, -0.25], flaeche: [0, 0.05, -1], punkt: 0.12, krumm: [0.3, 0.45], auf: 'vorn', ellbogen: [1, -0.8, 0.25] },
  /** Auf die Uhr sehen (am linken Handgelenk), an den Kragen fassen, freundlich winken. */
  uhr: { an: 'brust', p: [0.07, 0.16, 0.2], finger: [-0.95, 0.12, 0.2], flaeche: [0, -0.8, -0.6], punkt: 0.02, krumm: [0.35, 0.45], ellbogen: [1, -0.6, 0.1] },
  kragen: { an: 'brust', p: [0.03, 0.34, 0.012], finger: [-0.62, 0.78, 0], flaeche: [0, -0.1, -1], punkt: 0.15, krumm: [0.5, 0.6], auf: 'vorn', ellbogen: [0.75, -1, 0] },
  winken: { an: 'brust', p: [0.27, 0.38, 0.2], finger: [0.05, 1, 0.05], flaeche: [-0.15, 0, 1], punkt: 0.08, krumm: [0.12, 0.16], ellbogen: [0.6, -1, -0.2] },
  // Mit etwas in der Hand (mitbringsel.ts)
  becher: { an: 'brust', p: [0.1, 0.07, 0.16], finger: [-0.42, 0.12, 1], flaeche: [-1, 0, -0.42], punkt: 0.09, krumm: [0.75, 0.6], auf: 'vorn', ellbogen: [0.5, -1, -0.4] },
  trinken: { an: 'kopf', p: [0.035, -0.1, 0.075], finger: [-0.72, 0.5, 0.25], flaeche: [-0.4, -0.1, -0.92], punkt: 0.09, krumm: [0.75, 0.6], ellbogen: [0.75, -1, 0.2] },
  heft: { an: 'brust', p: [0.1, 0.09, 0.2], finger: [-0.75, 0.3, 0.5], flaeche: [0, 0.85, -0.53], punkt: 0.09, krumm: [0.16, 0.22], auf: 'vorn', ellbogen: [0.55, -1, -0.3] },
  heftTief: { an: 'brust', p: [0.09, -0.02, 0.14], finger: [-0.75, 0.05, 0.6], flaeche: [0, 1, -0.1], punkt: 0.09, krumm: [0.16, 0.22], auf: 'vorn', ellbogen: [0.55, -1, -0.3] },
  blaettern: { an: 'brust', p: [-0.01, 0.13, 0.2], finger: [-0.8, 0.45, 0.4], flaeche: [0.1, -0.7, 0.6], punkt: 0.15, krumm: [0.35, 0.4], auf: 'vorn', ellbogen: [0.6, -1, -0.3] },
  // Im Sitzen. Richtungen am Schenkel: nach außen, zum Knie, nach oben
  schenkel: { an: 'schenkel', p: [-0.005, 0.66, 0], finger: [-0.3, 1, -0.04], flaeche: [0, 0, -1], punkt: 0.09, krumm: [0.14, 0.22], ellbogen: [0.9, -0.7, -0.5] },
  /** Weiter oben auf dem Schenkel, der Ellbogen steht ab. */
  schenkel2: { an: 'schenkel', p: [0.012, 0.52, 0], finger: [-0.55, 1, -0.04], flaeche: [0, 0, -1], punkt: 0.09, krumm: [0.2, 0.3], ellbogen: [1, -0.5, -0.4] },
  knie: { an: 'schenkel', p: [0, 0.93, 0], finger: [-0.12, 1, -0.5], flaeche: [0, -0.4, -1], punkt: 0.09, krumm: [0.32, 0.45], ellbogen: [0.9, -0.8, -0.3] },
  schoss: { an: 'mitte', p: [0.0, 0.5, 0.014], finger: [-0.93, 0.35, 0.04], flaeche: [0, 0, -1], punkt: 0.1, krumm: [0.2, 0.3], ellbogen: [0.9, -0.7, -0.5] },
  /** Die zweite Hand liegt auf der ersten. */
  schoss2: { an: 'mitte', p: [-0.012, 0.51, 0.044], finger: [-0.96, 0.26, -0.03], flaeche: [0, 0, -1], punkt: 0.1, krumm: [0.3, 0.42], ellbogen: [0.9, -0.7, -0.5] },
  gefaltet: { an: 'mitte', p: [0.004, 0.62, 0.035], finger: [-0.72, 0.7, 0.05], flaeche: [-0.7, -0.35, -0.6], punkt: 0.1, krumm: [0.6, 0.8], ellbogen: [0.9, -0.7, -0.4] },
  gefaltet2: { an: 'mitte', p: [0.004, 0.64, 0.05], finger: [-0.78, 0.6, 0], flaeche: [-0.55, -0.35, -0.75], punkt: 0.1, krumm: [0.6, 0.8], ellbogen: [0.9, -0.7, -0.4] },
} satisfies Record<string, Griffmass>;
export type Griff = keyof typeof GRIFFMASSE;
export const GRIFFE = Object.keys(GRIFFMASSE) as Griff[];

export interface Hand {
  /** `null` lässt die Hand los, sie sinkt in die Haltung zurück. `sek`: So lange braucht sie ungefähr, 0 liegt sofort dort. */
  nimm(griff: Griff | null, sek?: number): void;
  readonly griff: Griff | null;
  /** Im Sitzen: mit den Fingern tippen (0 bis 1), auf dem Schenkel vor und zurück reiben (-1 bis 1). */
  tippen: number;
  reiben: number;
  /** Lange, gespreizte Finger (Leere und Kopie): flacher und etwas höher auflegen, sonst stechen sie durch den Stoff. */
  lang: boolean;
  /** Nach der Haltung, vor dem Zeichnen. `spieler`: seine Augen im Raum des Rumpfgelenks. */
  update(dt: number, zeit: number, zittern: number, spieler: Vector3 | null, form: FigurForm | undefined): void;
}

const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), m = new Matrix4();
/** Drehung, die Y auf `y` und Z möglichst auf `z` legt. */
const achsen = (y: Vector3, z: Vector3, out: Quaternion): Quaternion => {
  Y.copy(y).normalize(); X.crossVectors(Y, z).normalize(); Z.crossVectors(X, Y);
  return out.setFromRotationMatrix(m.makeBasis(X, Y, Z));
};

/** Wie weit die Kleidung (oder der Bart) hier vor dem Rumpfgelenk steht, je Form und Stelle einmal gemessen. */
const tiefen = new WeakMap<FigurForm, Map<string, number>>();
function brustTiefe(form: FigurForm, x: number, y: number): number {
  const key = `${Math.round(x * 50)}:${Math.round(y * 50)}`, p = form.nah.getAttribute('position'), j = form.kopf.joints[1];
  let m = tiefen.get(form);
  if (!m) tiefen.set(form, (m = new Map()));
  let z = m.get(key);
  if (z === undefined) {
    z = 0.1;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - j[0] - x) < 0.035 && Math.abs(p.getY(i) - j[1] - y) < 0.035) z = Math.max(z, p.getZ(i) - j[2]);
    m.set(key, z);
  }
  return z;
}

/** Wie breit der Rumpf mit Kleidung in dieser Höhe ist (halbe Breite) oder wie weit er hinter dem Rumpfgelenk steht. Die Arme zählen nicht mit. */
const weiten = new WeakMap<FigurForm, Map<string, number>>();
function rumpfWeite(form: FigurForm, wo: 'seite' | 'hinten', y: number): number {
  const key = `${wo}:${Math.round(y * 50)}`, p = form.nah.getAttribute('position'), { parts, joints } = form.kopf, j = joints[1];
  let m = weiten.get(form);
  if (!m) weiten.set(form, (m = new Map()));
  let d = m.get(key);
  if (d === undefined) {
    d = 0.08;
    for (const teil of [parts.rumpf, parts.saum, parts.beinL, parts.beinR]) for (let i = teil?.[0] ?? 0, n = i + (teil?.[1] ?? 0); i < n; i++) if (Math.abs(p.getY(i) - j[1] - y) < 0.04 && Math.abs(p.getX(i)) < (wo === 'seite' ? 0.3 : 0.06)) d = Math.max(d, wo === 'seite' ? Math.abs(p.getX(i)) : j[2] - p.getZ(i));
    m.set(key, d);
  }
  return d;
}

/** Wie dick der Oberschenkel samt Stoff nach vorn ist, je Form und Stelle einmal gemessen. `u`: Anteil des Wegs zum Knie. */
const dicken = new WeakMap<FigurForm, Map<string, number>>();
function schenkelDicke(form: FigurForm, links: boolean, u: number): number {
  const key = `${links}:${Math.round(u * 20)}`, p = form.nah.getAttribute('position'), { joints } = form.kopf, h = joints[GELENKE.indexOf(links ? 'hipL' : 'hipR')], k = joints[GELENKE.indexOf(links ? 'kneeL' : 'kneeR')];
  let m = dicken.get(form);
  if (!m) dicken.set(form, (m = new Map()));
  let d = m.get(key);
  if (d === undefined) {
    const x = h[0] + (k[0] - h[0]) * u, y = h[1] + (k[1] - h[1]) * u, z = h[2] + (k[2] - h[2]) * u;
    d = 0.05;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - x) < 0.04 && Math.abs(p.getY(i) - y) < 0.03) d = Math.max(d, p.getZ(i) - z);
    m.set(key, (d = Math.min(d, 0.16)));
  }
  return d;
}

/** Zwischen zwei Drehungen, ohne selbst die Seite zu wechseln (anders als `slerp`). */
function drehen(a: Quaternion, b: Quaternion, u: number, out: Quaternion): void {
  const c = Math.min(1, Math.max(-1, a.dot(b))), w = Math.acos(c), si = Math.sin(w), x = si < 1e-3 ? 1 - u : Math.sin((1 - u) * w) / si, y = si < 1e-3 ? u : Math.sin(u * w) / si;
  out.set(a.x * x + b.x * y, a.y * x + b.y * y, a.z * x + b.z * y, a.w * x + b.w * y).normalize();
}

export function createHand(rig: GestaltRig, links: boolean): Hand {
  const s = links ? -1 : 1, seite = links ? 'L' : 'R';
  const schulter = rig[`shoulder${seite}`], ellbogen = rig[`elbow${seite}`], hand = rig[`hand${seite}`], finger = rig[`finger${seite}`], spitze = rig[`tip${seite}`];
  let griff: Griff | null = null, letzter: Griff | null = null, dauer = 0.8, sofort = false;
  // Eine Bewegung geht vom Ort, an dem die Hand gerade ist, zum Ziel dieses Bildes: `t` läuft von 0 bis `dauer`, langsam an und langsam aus.
  // Losgelassen ist das Ziel die Hand der Haltung. `k`: wie weit der gerechnete Arm schon gilt
  let unterwegs = false, t = 0, k = 0, neu = false, weit = 0;
  const jetzt = { p: new Vector3(), q: new Quaternion(), pol: new Vector3(), krumm: [0, 0] }, von = { p: new Vector3(), q: new Quaternion(), pol: new Vector3(), krumm: [0, 0] }, schwung = new Vector3(), zielQ = new Quaternion(), vorQ = new Quaternion(), handOrt = new Vector3(), handQ = new Quaternion(), beuge = new Vector3();
  const p = new Vector3(), f = new Vector3(), n = new Vector3(), pol = new Vector3(), kopfOrt = new Vector3(), kopfDreh = new Quaternion();
  const ziel = new Vector3(), tempo = new Vector3(), richtung = new Vector3(), oben = new Vector3(), unten = new Vector3(), knick = new Vector3(), v = new Vector3(), vorn = new Vector3();
  const q0 = new Quaternion(), qS = new Quaternion(), qE = new Quaternion(), qH = new Quaternion(), qa = new Quaternion(), dreh = new Quaternion(), EINS = new Quaternion();
  const VORN = new Vector3(0, 0, 1);

  /** Punkt und Richtungen auf einem Oberschenkel in den Raum des Rumpfgelenks. */
  const amSchenkel = (l: boolean, g: Griffmass, form: FigurForm, anteil: number, erster: boolean): void => {
    const hip = l ? rig.hipL : rig.hipR, knie = l ? rig.kneeL : rig.kneeR, u = g.p[1] + reiben * 0.13;
    qa.copy(rig.spine.quaternion).invert();
    v.copy(knie.position).multiplyScalar(u); v.z += schenkelDicke(form, l, u) + g.p[2] + (lang ? 0.012 : 0);
    if (g.an === 'schenkel') v.x += g.p[0] * s;
    v.applyQuaternion(hip.quaternion).add(hip.position).sub(rig.spine.position).applyQuaternion(qa);
    if (erster) p.copy(v).multiplyScalar(anteil); else p.addScaledVector(v, anteil);
    // Schenkelraum: zum Knie ist -Y, vom Stoff weg +Z
    qS.copy(qa).multiply(hip.quaternion);
    richtung.set(g.finger[0] * s, -g.finger[1], g.finger[2]).applyQuaternion(qS); oben.set(g.flaeche[0] * s, -g.flaeche[1], g.flaeche[2]).applyQuaternion(qS);
    if (erster) { f.copy(richtung).multiplyScalar(anteil); n.copy(oben).multiplyScalar(anteil); } else { f.addScaledVector(richtung, anteil); n.addScaledVector(oben, anteil); }
  };
  let tippen = 0, reiben = 0, lang = false;

  /** Wo Hand, Finger und Handfläche hinwollen, im Raum des Rumpfgelenks. */
  const zielen = (g: Griffmass, form: FigurForm, spieler: Vector3 | null): void => {
    const { kopf } = form;
    p.set(g.p[0] * s, g.p[1], g.p[2]); f.set(g.finger[0] * s, g.finger[1], g.finger[2]).normalize(); n.set(g.flaeche[0] * s, g.flaeche[1], g.flaeche[2]).normalize();
    if (g.an === 'kopf') {
      kopfDreh.copy(rig.neck.quaternion); kopfOrt.copy(rig.head.position).applyQuaternion(kopfDreh).add(rig.neck.position); kopfDreh.multiply(rig.head.quaternion);
      p.y += kopf.eye - kopf.joints[3][1]; p.z += kopf.face[2] - kopf.joints[3][2];
      p.applyQuaternion(kopfDreh).add(kopfOrt); f.applyQuaternion(kopfDreh); n.applyQuaternion(kopfDreh);
    } else if (g.an === 'spieler') {
      const arm = ellbogen.position.length() + hand.position.length() + g.punkt;
      richtung.set(0, 0.25, 1); if (spieler) richtung.copy(spieler).sub(schulter.position);
      const weit = Math.min(richtung.length() - 0.12, arm * g.p[2]);
      richtung.normalize();
      // Nicht nach hinten durch den eigenen Rücken greifen
      if (richtung.z < 0.25) { richtung.z = 0.25; richtung.normalize(); }
      achsen(v.set(0, 1, 0).addScaledVector(richtung, -richtung.y), richtung, qa);
      p.set(g.p[0] * s, g.p[1], Math.max(0.2, weit)).applyQuaternion(qa).add(schulter.position); f.applyQuaternion(qa); n.applyQuaternion(qa);
    }
    if (g.an === 'schenkel') { amSchenkel(links, g, form, 1, true); f.normalize(); n.normalize(); }
    else if (g.an === 'mitte') { amSchenkel(true, g, form, 0.5, true); amSchenkel(false, g, form, 0.5, false); p.x += g.p[0] * s; f.normalize(); n.normalize(); }
    if (g.auf === 'vorn') p.z += brustTiefe(form, p.x, p.y);
    else if (g.auf === 'hinten') p.z -= rumpfWeite(form, 'hinten', p.y);
    else if (g.auf) p.x += s * rumpfWeite(form, 'seite', p.y);
    // Vom berührten Punkt zurück zum Handgelenk, die Hand hat dabei eine Dicke
    n.addScaledVector(f, -n.dot(f)).normalize();
    p.addScaledVector(f, -g.punkt).addScaledVector(n, -0.017);
  };

  return {
    get griff() { return griff; },
    get tippen() { return tippen; }, set tippen(x) { tippen = x; },
    get reiben() { return reiben; }, set reiben(x) { reiben = x; },
    get lang() { return lang; }, set lang(x) { lang = x; },
    nimm(g, sek = 0.8) { griff = g; dauer = Math.max(0.05, sek * 1.35); sofort = sek === 0; neu = true; schwung.copy(tempo); },
    update(dt, zeit, zittern, spieler, form) {
      if (!form) return;
      if (!griff && !unterwegs) { neu = false; return; }
      if (griff) letzter = griff;
      if (!letzter) return;
      const g: Griffmass = GRIFFMASSE[letzter], o = links ? 2.1 : 0;
      // Wo die Hand in der Haltung dieses Bildes wäre
      handOrt.copy(ellbogen.position).applyQuaternion(schulter.quaternion); beuge.copy(handOrt);
      qa.copy(schulter.quaternion).multiply(ellbogen.quaternion);
      handOrt.add(v.copy(hand.position).applyQuaternion(qa)); handQ.copy(qa).multiply(hand.quaternion);
      richtung.copy(handOrt).normalize(); beuge.addScaledVector(richtung, -beuge.dot(richtung));
      if (beuge.lengthSq() < 1e-6) beuge.set(0.3 * s, 0, -1);
      beuge.normalize(); handOrt.add(schulter.position);
      const ruhe0 = finger.rotation.z * -s, ruhe1 = spitze.rotation.z * -s;
      if (!unterwegs) { unterwegs = true; k = 0; jetzt.p.copy(handOrt); jetzt.q.copy(handQ); jetzt.pol.copy(beuge); jetzt.krumm = [ruhe0, ruhe1]; schwung.set(0, 0, 0); neu = true; }
      if (neu) { von.p.copy(jetzt.p); von.q.copy(jetzt.q); von.pol.copy(jetzt.pol); von.krumm = [...jetzt.krumm]; t = 0; }
      t = sofort ? dauer : Math.min(dauer, t + dt);
      const x = t / dauer, u = x * x * x * (10 + x * (6 * x - 15));
      let ziel0 = ruhe0, ziel1 = ruhe1;
      if (griff) {
        zielen(g, form, spieler);
        // Hände halten nie ganz still, tastende wandern
        const wander = letzter === 'gesicht' ? 0.016 : letzter === 'ansehen' ? 0.004 : letzter === 'falten' ? 0.005 : 0.0015;
        p.x += wander * Math.sin(zeit * 0.83 + o); p.y += wander * 1.5 * Math.sin(zeit * 0.61 + o * 1.7) + zittern * 0.0035 * Math.sin(zeit * 47 + o); p.x += zittern * 0.003 * Math.sin(zeit * 39 + o);
        if (letzter === 'winken') { const welle = Math.sin(zeit * 6.4); f.x += s * 0.34 * welle; p.x += s * 0.03 * welle; f.normalize(); }
        achsen(f, n, zielQ); achsen(v.set(0, -1, 0.12), vorn.set(-s, 0, 0), q0); zielQ.multiply(q0.invert());
        const e = g.ellbogen ?? [0.55, -1, -0.15], spiel = 0.1 * Math.sin(zeit * 0.9 + o) * (wander > 0.003 ? 1 : 0.3), flach = lang && (g.an === 'schenkel' || g.an === 'mitte') ? 0.35 : 1;
        pol.set(e[0] * s, e[1], e[2]).normalize(); ziel0 = g.krumm[0] * flach + spiel; ziel1 = g.krumm[1] * flach + spiel;
      } else { p.copy(handOrt); zielQ.copy(handQ); pol.copy(beuge); }
      // Den kürzeren Weg nur zu Beginn wählen und dabei bleiben, sonst springt die Hand mitten in einer halben Drehung auf die andere Seite
      if ((neu ? von.q : vorQ).dot(zielQ) < 0) zielQ.set(-zielQ.x, -zielQ.y, -zielQ.z, -zielQ.w);
      vorQ.copy(zielQ);
      if (neu) weit = von.p.distanceTo(p);
      neu = false; sofort = false;
      // Wer mitten in der Bewegung umentscheidet, läuft erst aus
      von.p.addScaledVector(schwung, dt); schwung.multiplyScalar(Math.exp(-dt / 0.16));
      v.copy(jetzt.p);
      jetzt.p.copy(von.p).lerp(p, u); jetzt.pol.copy(von.pol).lerp(pol, u);
      // Von der Tasche zum Ohr geht es außen am Körper vorbei, nicht hindurch
      const bogen = Math.sin(Math.PI * u) * Math.min(0.08, weit * 0.16);
      jetzt.p.x += s * bogen * 0.7; jetzt.p.z += bogen;
      drehen(von.q, zielQ, u, jetzt.q);
      jetzt.krumm = [von.krumm[0] + (ziel0 - von.krumm[0]) * u, von.krumm[1] + (ziel1 - von.krumm[1]) * u];
      if (dt > 0 && x < 1 && x > 0.02) tempo.copy(jetzt.p).sub(v).divideScalar(dt); else tempo.set(0, 0, 0);
      k = griff ? (dauer < 0.1 ? 1 : Math.min(1, k + dt / 0.3)) : Math.min(k, (dauer - t) / Math.min(0.3, dauer));
      if (!griff && t >= dauer) { unterwegs = false; return; }
      // Schulter und Ellbogen
      const a = ellbogen.position.length(), b = hand.position.length();
      ziel.copy(jetzt.p).sub(schulter.position);
      const d = Math.min((a + b) * 0.995, Math.max(Math.abs(a - b) + 0.05, ziel.length()));
      richtung.copy(ziel).normalize(); ziel.copy(richtung).multiplyScalar(d);
      pol.copy(jetzt.pol); pol.addScaledVector(richtung, -pol.dot(richtung)).normalize();
      const co = (a * a + d * d - b * b) / (2 * a * d), si = Math.sqrt(Math.max(0, 1 - co * co));
      oben.copy(richtung).multiplyScalar(co).addScaledVector(pol, si);
      unten.copy(ziel).addScaledVector(oben, -a).normalize();
      // Das Gelenk knickt um seine X-Achse nach vorn: Die Z-Achse des Oberarms zeigt dahin, wohin der Unterarm geht
      knick.copy(unten).addScaledVector(oben, -unten.dot(oben));
      if (knick.lengthSq() < 1e-6) knick.copy(pol).negate();
      achsen(v.copy(oben).negate(), knick, qS);
      achsen(v.copy(ellbogen.position).negate(), VORN, q0);
      qS.multiply(q0.invert());
      const ruhe = Math.atan2(hand.position.z, -hand.position.y) - Math.atan2(ellbogen.position.z, -ellbogen.position.y);
      qE.setFromAxisAngle(v.set(1, 0, 0), -(Math.acos(Math.max(-1, Math.min(1, oben.dot(unten)))) - ruhe));
      // Die Gelenke liegen in Ruhe nicht genau untereinander: den Rest dreht die Schulter
      v.copy(hand.position).applyQuaternion(qE).add(ellbogen.position).applyQuaternion(qS);
      qS.premultiply(qa.setFromUnitVectors(v.normalize(), richtung));

      // Hand: Finger und Fläche, die Drehung teilt sich mit dem Unterarm
      qH.copy(jetzt.q);
      qa.copy(qS).multiply(qE).invert(); qH.premultiply(qa);
      v.copy(hand.position).normalize();
      if (qH.w < 0) qH.set(-qH.x, -qH.y, -qH.z, -qH.w);
      const um = qH.x * v.x + qH.y * v.y + qH.z * v.z;
      dreh.set(v.x * um, v.y * um, v.z * um, qH.w).normalize();
      qa.copy(EINS).slerp(dreh, 0.55);
      qE.multiply(qa); qH.premultiply(qa.invert());
      const winkel = 2 * Math.acos(Math.min(1, Math.abs(qH.w)));
      if (winkel > 1.35) qH.slerp(EINS, 1 - 1.35 / winkel);

      k = Math.max(0, k);
      schulter.quaternion.slerp(qS, k); ellbogen.quaternion.slerp(qE, k); hand.quaternion.slerp(qH, k);
      finger.rotation.z += (-s * jetzt.krumm[0] - finger.rotation.z) * k; spitze.rotation.z += (-s * jetzt.krumm[1] - spitze.rotation.z) * k;
      if (tippen > 0) { const tipp = tippen * Math.pow(Math.max(0, Math.sin(zeit * 13)), 2) * (Math.sin(zeit * 2.3) > -0.5 ? 1 : 0); finger.rotation.z += s * 0.2 * tipp * k; spitze.rotation.z += s * 0.1 * tipp * k; }
    },
  };
}
