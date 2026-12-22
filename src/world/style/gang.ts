import { Euler, Quaternion, Vector3, type Object3D } from 'three';
import type { GestaltPose } from './gestalten';

/**
 * Beine und Gang der Figuren, reine Rechnung ohne Zeit und ohne Zufall (tests/gang.test.ts).
 *  - `beinStellen`: Aus der Lage des Beckens und einem Ziel für den Fuß folgen Hüfte, Knie und Knöchel. So bleiben die Füße stehen,
 *    während der Körper darüber atmet, schwankt oder das Gewicht verlagert.
 *  - `gang`: ein Schrittbild je Phase. In der Standphase wandert der Fuß genau so schnell nach hinten, wie der Körper vorankommt, also rutscht er nicht.
 * Maße in Metern der Figur, sie steht auf y = 0 und schaut nach +Z. Links liegt bei -X.
 */
export interface Fuss {
  /** Knöchel. */
  x: number; y: number; z: number;
  /** Fußspitze nach unten (plus) oder oben, Fuß nach außen gedreht um die Hochachse. */
  nick: number; gier: number;
}
export interface BeinMass {
  /** Hüfte relativ zum Becken. */
  huefte: Vector3;
  ober: number; unter: number;
  /** Neigung des Unterschenkels in Ruhe. */
  neigung: number;
  /** Höhe des Knöchels über dem Boden und seine Lage vor und zurück. */
  knoechel: number; knoechelZ: number;
}

/** Vom Knöchel zum Ballen und zur Ferse. */
export const BALLEN = 0.115, FERSE = 0.05;

export function beinMass(ruhe: number[][], links: boolean): BeinMass {
  const s = links ? 0 : 1, p = ruhe[0], h = ruhe[8 + s], k = ruhe[10 + s], a = ruhe[18 + s];
  return {
    huefte: new Vector3(h[0] - p[0], h[1] - p[1], h[2] - p[2]),
    ober: Math.hypot(k[0] - h[0], k[1] - h[1], k[2] - h[2]), unter: Math.hypot(a[0] - k[0], a[1] - k[1], a[2] - k[2]),
    neigung: Math.atan2(k[2] - a[2], k[1] - a[1]), knoechel: a[1], knoechelZ: a[2],
  };
}

const UNTEN = new Vector3(0, -1, 0), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
const h = new Vector3(), d = new Vector3(), q = new Quaternion(), qi = new Quaternion(), qf = new Quaternion(), e = new Euler();
export interface BeinWinkel { huefte: Quaternion; knie: number; fuss: Quaternion }

/** Hüfte, Knie und Knöchel zu einem Fußziel. Zu weite Ziele werden mit gestrecktem Bein so weit wie möglich erreicht. */
export function beinStellen(m: BeinMass, becken: Vector3, dreh: Quaternion, fuss: Fuss, out: BeinWinkel): void {
  h.copy(m.huefte).applyQuaternion(dreh).add(becken);
  qi.copy(dreh).invert();
  d.set(fuss.x, fuss.y, fuss.z).sub(h).applyQuaternion(qi);
  const lang = Math.min(d.length(), (m.ober + m.unter) * 0.9995), D = Math.max(lang, Math.abs(m.ober - m.unter) + 0.05);
  d.normalize();
  const innen = Math.acos(clamp((m.ober ** 2 + m.unter ** 2 - D * D) / (2 * m.ober * m.unter), -1, 1));
  const vor = Math.acos(clamp((m.ober ** 2 + D * D - m.unter ** 2) / (2 * m.ober * D), -1, 1));
  // Das Knie zeigt dorthin, wohin der Fuß zeigt, halb so weit
  const beckenGier = Math.atan2(2 * (dreh.w * dreh.y + dreh.x * dreh.z), 1 - 2 * (dreh.y ** 2 + dreh.x ** 2));
  out.huefte.setFromUnitVectors(UNTEN, d).multiply(q.setFromAxisAngle(Y, (fuss.gier - beckenGier) * 0.8)).multiply(q.setFromAxisAngle(X, -vor));
  out.knie = Math.PI - innen - m.neigung;
  // Der Fuß hält seine Lage im Raum
  qf.copy(dreh).multiply(out.huefte).multiply(q.setFromAxisAngle(X, out.knie)).invert();
  out.fuss.copy(qf).multiply(q.setFromEuler(e.set(fuss.nick, fuss.gier, 0, 'YXZ')));
}

/** Knöchelhöhe, wenn der Fuß auf dem Ballen (Spitze unten) oder auf der Ferse (Spitze oben) steht. */
export const abrollen = (knoechel: number, nick: number): number => knoechel * Math.cos(nick) + (nick > 0 ? BALLEN * Math.sin(nick) : FERSE * Math.sin(-nick));

const q1 = new Quaternion(), q2 = new Quaternion(), v1 = new Vector3(), v2 = new Vector3();
/** Wo die Füße in einer stehenden Haltung aufsetzen und wie hoch das Becken dann ist (relativ zur Ruhehöhe). */
export function standAus(pose: GestaltPose, ruhe: number[][], L: Fuss, R: Fuss): number {
  const hoehe = (links: boolean, f: Fuss): number => {
    const m = beinMass(ruhe, links), hip = (links ? pose.hipL : pose.hipR) ?? [0, 0, 0], knie = (links ? pose.kneeL : pose.kneeR) ?? 0, p = pose.pelvis ?? [0, 0, 0];
    q1.setFromEuler(e.set(p[0], p[1], p[2], 'XYZ'));
    v1.copy(m.huefte).applyQuaternion(q1);
    q1.multiply(q2.setFromEuler(e.set(hip[0], hip[1], hip[2], 'XYZ')));
    v1.add(v2.set(0, -m.ober, 0).applyQuaternion(q1));
    q1.multiply(q2.setFromAxisAngle(X, knie + m.neigung));
    v1.add(v2.set(0, -m.unter, 0).applyQuaternion(q1));
    // Nur ein Fuß, der hinter dem Körper steht, hebt die Ferse
    f.nick = v1.z < -0.1 ? clamp((-v1.z - 0.1) * 2.6, 0, 0.7) : 0;
    f.x = v1.x; f.z = v1.z; f.gier = p[1] + hip[1];
    f.y = abrollen(m.knoechel, f.nick);
    return f.y - v1.y;
  };
  const a = hoehe(true, L), b = hoehe(false, R);
  // Beide Füße am Boden: so tief, dass auch das kürzer reichende Bein ankommt
  return Math.min(a, b) - ruhe[0][1] - 0.004;
}

export type Gangart = 'gehen' | 'schleppen' | 'rennen' | 'kriechen';
export interface Gangbild {
  L: Fuss; R: Fuss;
  /** Becken: seitlich, Höhe, vor und zurück, dazu Drehung. */
  bx: number; by: number; bz: number; br: [number, number, number];
  /** Zugabe zur Wirbelsäule. */
  spine: [number, number, number];
  armL: number; armR: number; ellbogenL: number; ellbogenR: number;
  /** Kopf pendelt nach (nur schleppend). */
  kopf: [number, number, number];
}
const leer = (): Fuss => ({ x: 0, y: 0, z: 0, nick: 0, gier: 0 });
export const gangbild = (): Gangbild => ({ L: leer(), R: leer(), bx: 0, by: 0, bz: 0, br: [0, 0, 0], spine: [0, 0, 0], armL: 0, armR: 0, ellbogenL: 0, ellbogenR: 0, kopf: [0, 0, 0] });

/** Weg eines vollen Schrittpaars bei Tempo `v` (m/s). */
export function zyklus(art: Gangart, v: number): number {
  if (art === 'kriechen') return clamp(0.55 + 0.16 * v, 0.55, 1.3);
  if (art === 'rennen') return clamp(0.9 + 0.42 * v, 1.2, 2.6);
  if (art === 'schleppen') return clamp(0.55 + 0.42 * v, 0.55, 1.15);
  return clamp(0.6 + 0.6 * v, 0.6, 1.5);
}

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const weich = (t: number): number => { const k = clamp(t, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };
const mod1 = (v: number): number => v - Math.floor(v);

/** Anteil eines Schrittpaars, in dem ein Fuß am Boden ist. */
export const STAND = { gehen: 0.62, schleppen: 0.68, rennen: 0.38, kriechen: 0.6 } as const;

function fuss(m: BeinMass, phase: number, D: number, S: number, hub: number, breite: number, gier: number, schleift: number, bew: number, out: Fuss): void {
  const halb = (D * S) / 2;
  out.x = m.huefte.x * breite; out.gier = gier * Math.sign(m.huefte.x);
  if (phase < D) {
    const u = phase / D;
    out.z = halb - u * D * S;
    // Mit der Ferse auf, über den Ballen ab. Der geschleifte Fuß liegt flach und hängt am Ende nach.
    out.nick = (schleift ? 0.12 : -0.26 * (1 - weich(u / 0.22))) + 0.52 * weich((u - 0.62) / 0.38);
    out.y = abrollen(m.knoechel, out.nick);
  } else {
    const s = (phase - D) / (1 - D);
    out.z = -halb + weich(s) * D * S;
    const ab = 0.52 + (schleift ? 0.12 : 0), an = schleift ? 0.12 : -0.26;
    out.nick = ab + (an - ab) * weich(schleift ? s : s * 1.15);
    out.y = abrollen(m.knoechel, out.nick) + hub * Math.sin(Math.PI * Math.pow(s, 0.8)) * bew;
  }
  out.nick *= 0.35 + 0.65 * bew;
  out.z += m.knoechelZ;
}

/**
 * Schrittbild. `phase` 0 bis 1 (0: linker Fuß setzt vorn auf), `S` Weg je Schrittpaar, `bew` 0 steht mitten im Schritt still, 1 geht.
 * Beim Rennen gibt es Flugphasen. Beim Schleppen zieht das rechte Bein nach und der Oberkörper fällt über das linke.
 */
export function gang(art: 'gehen' | 'schleppen' | 'rennen', mL: BeinMass, mR: BeinMass, phase: number, S: number, bew: number, out: Gangbild): void {
  const D = STAND[art], p = mod1(phase), schlepp = art === 'schleppen';
  const lang = mL.ober + mL.unter, halb = (D * S) / 2;
  const hub = art === 'rennen' ? 0.24 : 0.06;
  fuss(mL, p, D, S, schlepp ? 0.075 : hub, schlepp ? 1.05 : 0.75, schlepp ? 0.04 : 0.1, 0, bew, out.L);
  fuss(mR, mod1(p + (schlepp ? 0.44 : 0.5)), D, S, schlepp ? 0.006 : hub, schlepp ? 1.3 : 0.75, schlepp ? 0.5 : 0.1, schlepp ? 1 : 0, bew, out.R);
  const c = Math.cos(TAU * p), mitte = Math.cos(TAU * (p - D / 2)), gross = clamp(S / 1.3, 0.4, 1);
  const tief = (lang - Math.sqrt(Math.max(0.01, lang * lang - halb * halb))) * 0.55;
  out.bz = 0;
  if (art === 'rennen') {
    // Zwischen den Schritten fliegt der Körper kurz. Ein Arm greift voraus, der andere schlenkert, der Kopf fällt von Seite zu Seite.
    for (const f of [out.L, out.R]) { const vorn = (f.z - mL.knoechelZ) / Math.max(halb, 0.01); if (f.y > mL.knoechel * 1.6) f.nick = clamp(0.75 - 0.6 * (vorn + 1) / 2, 0.1, 0.8) * (0.35 + 0.65 * bew); }
    out.bx = -0.02 * mitte; out.by = -0.075 + 0.035 * Math.cos(2 * TAU * (p - (D + 0.5) / 2)) * bew; out.bz = 0.03;
    out.br = [0.16, 0.17 * c, -0.05 * mitte];
    out.spine = [0.24 + 0.05 * Math.cos(2 * TAU * p), -0.26 * c, 0.07 * mitte];
    out.armL = -0.95 + 0.28 * Math.cos(TAU * (p - 0.05)); out.armR = 0.12 - 0.6 * Math.cos(TAU * (p - 0.1));
    out.ellbogenL = 0.35 + 0.15 * Math.sin(TAU * p); out.ellbogenR = 0.55 - 0.3 * Math.cos(TAU * (p - 0.12));
    out.kopf = [0.06 * Math.cos(2 * TAU * (p - 0.12)), 0, 0.2 * Math.cos(TAU * (p - 0.2))];
  } else if (schlepp) {
    // Das Gewicht fällt auf das linke Bein, das rechte wird aus der Hüfte nachgezogen
    out.bx = -0.045 * mitte - 0.012; out.by = -tief - 0.028 - 0.022 * mitte;
    out.br = [0.06, 0.13 * c * gross, 0.055 * mitte + 0.02];
    out.spine = [0.13 + 0.05 * Math.cos(TAU * (p - 0.1)), -0.16 * c * gross, 0.13 * Math.cos(TAU * (p - D / 2 - 0.06)) + 0.04];
    out.armL = 0.12 * Math.cos(TAU * (p - 0.12)); out.armR = -0.2 * Math.cos(TAU * (p - 0.16)) - 0.06;
    out.ellbogenL = 0.1; out.ellbogenR = 0.22;
    out.kopf = [0.07 * Math.cos(TAU * (p - 0.2)), 0, 0.16 * Math.cos(TAU * (p - D / 2 - 0.16))];
  } else {
    out.bx = -0.022 * mitte; out.by = -tief * (1.05 + 0.6 * Math.cos(2 * TAU * p)) - 0.004;
    out.br = [0.02, 0.1 * c * gross, -0.045 * mitte];
    out.spine = [0.03, -0.19 * c * gross, 0.05 * mitte];
    const a = 0.42 * gross;
    out.armL = a * Math.cos(TAU * (p - 0.03)); out.armR = -a * Math.cos(TAU * (p - 0.03));
    // Vorn beugt sich der Ellbogen, hinten ist er fast gerade
    out.ellbogenL = 0.22 + 0.2 * (1 - Math.cos(TAU * (p - 0.06))) * gross; out.ellbogenR = 0.22 + 0.2 * (1 + Math.cos(TAU * (p - 0.06))) * gross;
    out.kopf = [0, 0, 0];
  }
}

/** Kriechen: Mischung der beiden Kriechhaltungen mit angehobener Hand und angehobenem Knie dort, wo gerade gegriffen wird. */
export function kriechen(a: GestaltPose, b: GestaltPose, phase: number, bew: number, out: GestaltPose): void {
  const p = mod1(phase), k = 0.5 - 0.5 * Math.cos(TAU * p), vor = Math.sin(TAU * p);
  const mix = (x?: [number, number, number], y?: [number, number, number]): [number, number, number] => [0, 1, 2].map((i) => (x?.[i] ?? 0) * (1 - k) + (y?.[i] ?? 0) * k) as [number, number, number];
  const zahl = (x = 0, y = 0): number => x * (1 - k) + y * k;
  const hebR = Math.max(0, vor) * bew, hebL = Math.max(0, -vor) * bew;
  out.pelvis = mix(a.pelvis, b.pelvis); out.pelvis[2] += 0.09 * vor;
  out.spine = mix(a.spine, b.spine); out.spine[1] += 0.12 * vor; out.spine[2] += 0.1 * Math.cos(TAU * p);
  out.neck = mix(a.neck, b.neck);
  out.shoulderL = mix(a.shoulderL, b.shoulderL); out.shoulderR = mix(a.shoulderR, b.shoulderR);
  out.shoulderL[2] -= 0.3 * hebL; out.shoulderR[2] += 0.3 * hebR;
  out.elbowL = zahl(a.elbowL, b.elbowL) + 0.75 * hebL; out.elbowR = zahl(a.elbowR, b.elbowR) + 0.75 * hebR;
  out.hipL = mix(a.hipL, b.hipL); out.hipR = mix(a.hipR, b.hipR);
  out.kneeL = zahl(a.kneeL, b.kneeL) + 0.3 * hebR; out.kneeR = zahl(a.kneeR, b.kneeR) + 0.3 * hebL;
}

/** Einem Gelenk seine Beinwinkel geben. */
export function beinSetzen(w: BeinWinkel, huefte: Object3D, knie: Object3D, fussG: Object3D): void {
  huefte.quaternion.copy(w.huefte); knie.rotation.set(w.knie, 0, 0); fussG.quaternion.copy(w.fuss);
}
