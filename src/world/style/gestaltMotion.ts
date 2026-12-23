import { Euler, Quaternion, Vector3, type Group, type Mesh } from 'three';
import { applyPose, festerZustand, formName, HEILE_POSES, ohneSchild, POSES, sheetGeometry, STANDING_POSES, type GestaltPose, type GestaltRig } from './gestalten';
import { GESICHTER, type Figur, type FigurForm } from './figur';
import type { Zubehoer } from './zubehoer';
import { beinMass, beinSetzen, beinStellen, gang, gangbild, kriechen, standAus, zyklus, type BeinWinkel, type Fuss, type Gangart } from './gang';

/**
 * Wie sich die Figuren bewegen (docs/figuren.md, Abschnitt Bewegung).
 *
 * Heil, vor dem Kippen: gewöhnliche Leute. Sie atmen, blinzeln, verlagern das Gewicht, sehen sich um, nicken einem zu, sehen auf die Uhr.
 * Leer, danach:
 *  - Solange der Spieler hinsieht, stehen sie fast still: flacher Atem mit langen Pausen, kriechende Finger, und der Kopf dreht sich so langsam nach,
 *    dass man es erst merkt, wenn er einen ansieht. Selten reißt es sie, wie ein Bildfehler im Band.
 *  - Sieht der Spieler weg, stehen sie danach anders da und näher. Dreht er sich früh genug um, sieht er noch das Ende des Schritts.
 *  - Blinzelt er oder schließt die Augen, reißen sie die Augen auf und grinsen.
 * Alles hängt an `liveliness` (0 Musterfigur am Anfang, 1 dunkles Haus), die Welt gibt dafür den Verfall herein.
 *
 * Aufbau je Bild: Haltung (Ziel) → Federn (Übergang, Hüfte zuerst, Hände zuletzt) → Gang aus dem wirklich zurückgelegten Weg → Atem, Gesten, Zucken → Beine aus den Fußzielen.
 */
export interface GestaltSense {
  /** Kamera des Spielers in Weltkoordinaten. */
  camPos: Vector3;
  /** Blickrichtung des Spielers, normiert. */
  camDir: Vector3;
  /** Augen des Spielers sind zu (Webcam). */
  eyesClosed: boolean;
  /** 0 bis 1, üblicherweise der Verfall des Stils. */
  liveliness: number;
}

export type GestaltFace = 'zu' | 'offen' | 'schrei';

export interface GestaltMotion {
  update(dt: number, time: number, sense: GestaltSense): void;
  /** Kopf von außen führen (Spiegelbild, Regie). Schaltet das eigene Nachdrehen ab, bis `releaseHead`. */
  setHead(yaw: number, pitch: number, roll: number): void;
  releaseHead(): void;
  /** Arme nach vorn heben, Bogenmaß. */
  setArms(left: number, right: number): void;
  /** Feste Haltung setzen oder mit `null` wieder frei wechseln lassen. `dauer`: so lange braucht der Übergang ungefähr. */
  setPose(name: string | null, dauer?: number): void;
  /** Gangart, mit der die Figur einem Ortswechsel nachläuft. `null` wählt selbst: heil geht, leer schleppt sich. */
  setGang(art: Gangart | null): void;
  /** Kleine Handlung anstoßen: 'uhr', 'kragen', 'winken', 'gruss', 'kinn', 'mahnen'. */
  setGeste(name: string): void;
  /** Gesicht erzwingen: Augen zu, aufgerissene Augen mit Grinsen, aufgerissener Mund. `null` gibt es wieder frei. */
  setFace(face: GestaltFace | null): void;
  /** Kopfüber unter der Decke hängen (Höhe in Metern über dem Boden) oder mit `null` wieder auf dem Boden stehen. */
  setHang(height: number | null): void;
  /** Zustand festhalten, gleich und vor aller Augen (Margit bekommt ihr Gesicht zurück), oder mit `null` wieder dem Verfall überlassen. */
  setZustand(z: 'heil' | 'leer' | null): void;
  readonly eyesOpen: boolean;
  /** Schon gekippt? */
  readonly leer: boolean;
}

/** So viel größer sind sie, wenn sie leer sind. */
const GROESSER = 1.07;
/** Ab diesem Sprung (Meter) wird versetzt statt gelaufen. */
const SPRUNG = 1.7;
const UNHEIMLICH = new Set(['packen', 'kauern', 'kriechen', 'kriechen2', 'spaehen', 'spaehen2', 'verbergen']);
/** Haltungen, in denen nicht die Füße den Körper tragen: Beine kommen aus der Haltung statt aus den Fußzielen. */
const BODEN = new Set(['kauern', 'kriechen', 'kriechen2', 'sitzen', 'versunken']);
/** Hier führen die Arme die Haltung auch im Gehen. */
const ARME_FEST = new Set(['packen', 'greifen']);
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const weich = (t: number): number => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Gedämpfte Feder, die ihr Ziel in etwa `T` Sekunden ohne Überschwingen erreicht. */
class Feder {
  v = 0;
  constructor(public x = 0) {}
  zu(ziel: number, T: number, dt: number): number {
    const w = 2 / Math.max(T, 1e-3), k = w * dt, ex = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k), d = this.x - ziel, tmp = (this.v + w * d) * dt;
    this.v = (this.v - w * tmp) * ex;
    return (this.x = ziel + (d + tmp) * ex);
  }
  setze(x: number): void { this.x = x; this.v = 0; }
}

/** Reihenfolge der Winkel im Haltungsspeicher und wie träge sie folgen. */
const TEILE = ['pelvis', 'spine', 'neck', 'shoulderL', 'shoulderR', 'hipL', 'hipR'] as const;
const TRAEGE = [0.8, 0.9, 1.15, 1.2, 1.35, 0.85, 0.85];
const KNICKE = ['elbowL', 'elbowR', 'kneeL', 'kneeR'] as const;
const KNICK_TRAEGE = [1.45, 1.6, 0.9, 0.9];
const FUSSTEILE = ['x', 'y', 'z', 'nick', 'gier'] as const;

interface Geste { dauer: number; arme: GestaltPose; kopf?: [number, number]; schwung?: 'winken' }
/** Kleine Handlungen der heilen Gäste, über die Haltung gelegt. `kopf`: Gier und Nicken. */
const GESTEN: Record<string, Geste> = {
  uhr: { dauer: 3.4, kopf: [-0.3, 0.42], arme: { shoulderL: [-0.42, 0.75, -0.06], elbowL: 1.72 } },
  kragen: { dauer: 2.6, kopf: [0.12, -0.06], arme: { shoulderR: [-0.72, -0.62, 0.04], elbowR: 2.25 } },
  winken: { dauer: 2.3, arme: { shoulderR: [-0.5, 0.35, 0.5], elbowR: 2.15 }, schwung: 'winken' },
  /** Mit hoch gehobenem Arm, auch durch den ganzen Raum zu erkennen (Der Gast, src/dread/besuch.ts). */
  gruss: { dauer: 3, arme: { shoulderR: [-0.15, 0, 2.35], elbowR: 0.55 }, schwung: 'winken' },
  /** Erhobener Zeigefinger: Margit bringt eine Klasse zur Ruhe. */
  mahnen: { dauer: 5.5, kopf: [0, 0.1], arme: { shoulderR: [-1.0, -0.15, 0.25], elbowR: 1.75, shoulderL: [0.1, 0.7, -0.35], elbowL: 1.5 } },
  kinn: { dauer: 4.6, kopf: [0.25, 0.1], arme: { shoulderL: [-0.12, 0.85, -0.05], elbowL: 1.5, shoulderR: [-0.5, -0.5, 0.03], elbowR: 2.2 } },
};

/** Haltungen, die nur „unterwegs“ meinen. Den Schritt selbst macht der Gang. */
const UNTERWEGS = new Set(['schritt', 'schritt2']);
/** Wechselt eine Requisite den Raum, wird sie neu gebaut. Hier steht, wie sie eben noch lief, damit der Schritt nicht abreißt. */
interface Lauf { t: number; x: number; z: number; r: number; phase: number; tempo: number; geh: number; rennt: boolean }
const laeufe = new Map<string, Lauf>();

/** Wie tief der Körper in einer Bodenhaltung liegt, je Form einmal gemessen. */
const tiefen = new WeakMap<FigurForm, Map<string, { min: number; max: number }>>();

export function createGestaltMotion(root: Group, options: { seed?: number; sit?: boolean; id?: string } = {}): GestaltMotion {
  const rig = root.userData.rig as GestaltRig;
  const figur = root.userData.figur as Figur;
  const body = root.userData.body as Group;
  const wer = root.userData.wer as string;
  const sheet = root.userData.sheet as Mesh | undefined;
  const sit = options.sit ?? false;
  let s = Math.floor((options.seed ?? Math.random()) * 2147483000) + 1;
  const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const eigen = rnd() * 100;

  // ---------------------------------------------------------------- Zustand
  let manualHead = false;
  let fixedPose: string | null = sit ? 'sitzen' : null;
  const zubehoer = root.userData.zubehoer as Zubehoer | undefined;
  let zustand = festerZustand(wer) ?? null;
  let leer = figur.name.endsWith('_leer') || zustand === 'leer';
  const groesse = root.scale.y / (leer ? GROESSER : 1);
  const frei = (): readonly string[] => (leer ? STANDING_POSES : HEILE_POSES);
  let pose = sit ? 'sitzen' : leer ? 'schief' : HEILE_POSES[Math.floor(rnd() * HEILE_POSES.length)];
  /** Dauer des laufenden Übergangs. 0: beim nächsten Bild sofort da. */
  let dauer = 0;
  let kippIn = 0, neu = true, zuletzt = -1, sah = false;
  let armL = 0, armR = 0;
  let face: GestaltFace | null = null;
  let hang: number | null = null;
  let gangWahl: Gangart | null = null;
  /** Blickrichtung der Figur in der Welt. */
  let gier = 0;
  /** Neue Haltung verlangt: nicht länger mitten im Schritt stehen. */
  let angehalten = false;
  let rennt = false;
  const armLF = new Feder(), armRF = new Feder(), packF = new Feder();
  /** Kopfüber: so weit in den Nacken, dass das Gesicht zum Spieler zeigt. */
  let hangNick = 0;

  // Kopf: Ziel (Gier, Nicken, Rollen) und Federn
  const cur = { yaw: 0, pitch: leer ? 0.15 : 0, roll: leer ? 0.3 * (rnd() - 0.5) : 0 };
  const want = { yaw: 0, pitch: 0 };
  const kopfF = [new Feder(), new Feder(cur.pitch), new Feder(cur.roll)];
  let unseen = 0, stepIn = 0.4 + rnd() * 0.6;
  let openHold = 0, eyesOpen = false, angestarrt = 0;
  let sheetLook = 0.25, sheetStep = 0;

  // Haltung
  const winkelF = TEILE.map(() => [new Feder(), new Feder(), new Feder()]);
  const knickF = KNICKE.map(() => new Feder());
  const fussF = [0, 1].map(() => FUSSTEILE.map(() => new Feder()));
  const hoeheF = new Feder(), standF = new Feder(1);
  const zielL: Fuss = { x: 0, y: 0, z: 0, nick: 0, gier: 0 }, zielR: Fuss = { ...zielL }, iL: Fuss = { ...zielL }, iR: Fuss = { ...zielL };
  let zielHoehe = 0;

  // Weg: der Körper läuft der Requisite nach
  const versatzX = new Feder(), versatzZ = new Feder(), versatzR = new Feder();
  const letzte = { x: NaN, z: 0, r: 0 };
  let phase = rnd(), tempo = 0;
  const gehF = new Feder(), bewF = new Feder();
  const bild = gangbild();
  const kriech: GestaltPose = {};

  // Zugaben
  let atemP = rnd() * 6, gewicht = 0, gewichtIn = 2 + rnd() * 5;
  const gewichtF = new Feder(), kopfZuckF = [new Feder(), new Feder(), new Feder()], schulterF = new Feder();
  const zuck = { an: 0, stufen: 0, yaw: 0, pitch: 0, roll: 0, schulter: 0 };
  let geste: Geste | null = null, gesteT = 0, gesteIn = 2.5 + rnd() * 6, gegruesst = false;
  const blickF = { an: false, in: 0.6 + rnd() * 1.5, yaw: 0, pitch: 0 };
  let nicken = 0, lidIn = 1 + rnd() * 4, lid = 0, finger = rnd() * 9;
  const mimik = { zu: 0, offen: 0, laecheln: 0, schrei: 0 };

  // Rechenplatz
  const local = new Vector3(), headPos = new Vector3(), toHead = new Vector3(), ort = new Vector3(), becken = new Vector3();
  const dreh = new Quaternion(), qa = new Quaternion(), qb = new Quaternion(), eul = new Euler();
  const beinL: BeinWinkel = { huefte: new Quaternion(), knie: 0, fuss: new Quaternion() }, beinR: BeinWinkel = { huefte: new Quaternion(), knie: 0, fuss: new Quaternion() };
  let massL = beinMass(figur.ruhe, true), massR = beinMass(figur.ruhe, false);

  /** Fuß in Bodenhaltungen: flach, solange das Bein darüber steht, beim Kriechen nach hinten gestreckt, beim Kauern auf den Ballen. */
  const freierFuss = (becken0: number, hip: number, knie: number): number => (becken0 > 0.8 ? 0.5 : clamp(-(becken0 + hip + knie), -0.7, 0.7) + (hip < -1.9 ? 0.6 : 0));
  /** Tiefster und höchster Punkt einer Bodenhaltung über dem Ursprung, bei Becken in Ruhehöhe. */
  const messen = (name: string): { min: number; max: number } => {
    const form = figur.form, p = POSES[name];
    if (!form) return { min: 0.35, max: 1.2 };
    let m = tiefen.get(form);
    if (!m) tiefen.set(form, (m = new Map()));
    let t = m.get(name);
    if (!t) {
      const alt = [body.position.clone(), body.rotation.clone()] as const;
      applyPose(rig, p);
      rig.pelvis.position.fromArray(figur.ruhe[0]);
      rig.footL.rotation.set(freierFuss(p.pelvis?.[0] ?? 0, p.hipL?.[0] ?? 0, p.kneeL ?? 0), 0, 0); rig.footR.rotation.set(freierFuss(p.pelvis?.[0] ?? 0, p.hipR?.[0] ?? 0, p.kneeR ?? 0), 0, 0);
      body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
      root.updateWorldMatrix(true, true);
      const h = figur.hoehe(), y = root.getWorldPosition(ort).y, k = root.getWorldScale(local).y || 1;
      m.set(name, (t = { min: (h.min - y) / k, max: (h.max - y) / k }));
      body.position.copy(alt[0]); body.rotation.copy(alt[1]);
    }
    return t;
  };
  /** Ziele aus der aktuellen Haltung ableiten. */
  const zieleSetzen = (): void => {
    const p = POSES[pose] ?? POSES.schief;
    const h = standAus(p, figur.ruhe, zielL, zielR);
    zielHoehe = BODEN.has(pose) ? (hang !== null ? 0 : -messen(pose).min) : h;
  };
  const kopfZiel = (): void => { kopfF[0].setze(cur.yaw); kopfF[1].setze(cur.pitch); kopfF[2].setze(cur.roll); };
  /** Sofort in der Haltung stehen, ohne Übergang. */
  const einrasten = (): void => {
    const p = POSES[pose] ?? POSES.schief;
    TEILE.forEach((t, i) => { for (let k = 0; k < 3; k++) winkelF[i][k].setze(p[t]?.[k] ?? 0); });
    KNICKE.forEach((t, i) => knickF[i].setze(p[t] ?? 0));
    FUSSTEILE.forEach((t, i) => { fussF[0][i].setze(zielL[t]); fussF[1][i].setze(zielR[t]); });
    hoeheF.setze(zielHoehe); standF.setze(BODEN.has(pose) ? 0 : 1);
    if (!manualHead) kopfZiel();
  };
  const nimm = (name: string, zeit: number): void => { pose = name; dauer = zeit; zieleSetzen(); if (zeit <= 0) einrasten(); };

  // ---------------------------------------------------------------- Gesicht
  const gesicht = (dt: number, nah: number): void => {
    const f = face ?? (leer ? (eyesOpen ? 'offen' : null) : null);
    const ziel = {
      zu: f === 'zu' ? 1 : f === null && !leer ? lid : 0,
      offen: f === 'offen' ? 1 : 0,
      // Wer eine leere Figur lange ansieht, sieht ihr Grinsen wachsen
      laecheln: f === 'offen' ? 1 : f === null ? (leer ? weich((angestarrt - 3.5) / 7) * 0.85 : 0.5 + 0.3 * nah) : 0,
      schrei: f === 'schrei' ? 1 : 0,
    };
    for (const g of GESICHTER) {
      const T = dt <= 0 ? 0 : g === 'zu' ? 0.035 : g === 'schrei' ? 0.07 : g === 'offen' ? 0.06 : f === 'offen' ? 0.1 : 0.35;
      mimik[g] = T <= 0 ? ziel[g] : mimik[g] + (ziel[g] - mimik[g]) * (1 - Math.exp(-dt / T));
      figur.gesichtsform(g, mimik[g]);
    }
    // Der ausgerenkte Kiefer hält nicht still
    if (f === 'schrei') figur.gesichtsform('schrei', mimik.schrei * (0.93 + 0.07 * Math.sin(finger * 31)));
  };

  // ---------------------------------------------------------------- Ein Bild rechnen
  const rechne = (dt: number, time: number, L: number, dist: number, seen: boolean): void => {
    if (sheet) return; // unter dem Laken bleibt der Körper gerade, nur das Gesicht im Stoff bewegt sich
    const p = POSES[pose] ?? POSES.schief;
    const T = dauer || 0.3, amBoden = BODEN.has(pose);
    rennt = tempo > (rennt ? 1.9 : 2.3);
    const grund: Gangart = gangWahl ?? (pose.startsWith('kriechen') ? 'kriechen' : leer ? 'schleppen' : 'gehen'), art: Gangart = rennt && grund !== 'kriechen' ? 'rennen' : grund;

    // Weg und Gang
    const vx = versatzX.x, vz = versatzZ.x;
    // Je schneller, desto dichter bleibt der Körper an seinem Ort, sonst hinge er einen Meter zurück
    const folgt = art === 'kriechen' ? 0.12 : pose === 'packen' ? 0.13 : clamp(0.3 - 0.05 * tempo, 0.14, 0.24);
    versatzX.zu(0, folgt, dt); versatzZ.zu(0, folgt, dt); versatzR.zu(0, 0.16, dt);
    const k = 1 / (root.scale.y || 1);
    // Richtung zählt mit: Rückwärts läuft auch der Schritt rückwärts
    const c = Math.cos(gier), si = Math.sin(gier), wx0 = (versatzX.x - vx) * k, wz0 = (versatzZ.x - vz) * k;
    const weg = Math.hypot(wx0, wz0) * (wx0 * si + wz0 * c < -0.35 * Math.abs(wx0 * c - wz0 * si) ? -1 : 1);
    tempo += (Math.abs(weg) / Math.max(dt, 1e-3) - tempo) * (1 - Math.exp(-dt / 0.09));
    const S = zyklus(art, tempo), geht = tempo > 0.12;
    phase += weg / S;
    const bew = clamp(bewF.zu(geht ? 1 : 0, 0.1, dt), 0, 1);
    // Eine leere Figur bleibt mitten im Schritt stehen, bis sie eine neue Haltung annimmt. Ein Gast stellt die Füße wieder nebeneinander.
    if (geht) angehalten = false;
    const w = weich(gehF.zu(geht || (leer && gehF.x > 0.5 && !angehalten && gangWahl !== 'gehen') ? 1 : 0, geht ? 0.09 : 0.22, dt));
    if (w > 0.001 && art !== 'kriechen') gang(art, massL, massR, phase, S, bew, bild);
    const kr = art === 'kriechen' && pose.startsWith('kriechen') ? w : 0, g = art === 'kriechen' ? 0 : w * weich(standF.x);
    if (kr > 0) kriechen(POSES.kriechen, POSES.kriechen2, phase, bew, kriech);

    // Haltung über Federn: die Hüfte beginnt, die Hände kommen zuletzt
    if (geste && (gesteT += dt) > geste.dauer) { geste = null; gesteIn = 5 + rnd() * 10; }
    const gE = geste ? weich(gesteT / 0.65) * weich((geste.dauer - gesteT) / 0.75) : 0;
    TEILE.forEach((t, i) => {
      const a = p[t], b = kr > 0 ? kriech[t] : undefined, cg = geste?.arme[t];
      for (let n = 0; n < 3; n++) {
        let z = a?.[n] ?? 0;
        if (b) z += (b[n] - z) * kr;
        if (cg) z += (cg[n] - z) * gE;
        winkelF[i][n].zu(z, kr > 0.5 ? 0.03 : T * TRAEGE[i], dt);
      }
    });
    KNICKE.forEach((t, i) => {
      let z = p[t] ?? 0;
      const b = kr > 0 ? kriech[t] : undefined, cg = geste?.arme[t];
      if (b !== undefined) z += (b - z) * kr;
      if (cg !== undefined) z += (cg - z) * gE;
      knickF[i].zu(z, kr > 0.5 ? 0.03 : T * KNICK_TRAEGE[i], dt);
    });
    hoeheF.zu(zielHoehe, T, dt);
    const stand = weich(standF.zu(amBoden ? 0 : 1, T * 0.8, dt));

    // Atem: heil ruhig, leer mit langen Pausen, in der Nähe schneller
    const nah = clamp((4 - dist) / 3, 0, 1);
    atemP += dt * (leer ? 0.9 + 1.6 * nah * L : 1.5);
    const a = Math.sin(atemP), atem = leer ? Math.sign(a) * Math.pow(Math.abs(a), 0.6) * (Math.sin(atemP * 0.31 + eigen) > -0.35 ? 1 : 0.15) : a;
    const hub = leer ? 0.03 : 0.016;
    // Wer kauert, weint stoßweise
    const schluchz = pose === 'kauern' && face === null ? Math.max(0, Math.sin(time * 0.9 + eigen)) * Math.pow(Math.max(0, Math.sin(time * 19)), 2) * 0.055 : 0;

    // Gewicht von einem Bein auf das andere, dazu ein leises Schwanken
    if (!leer && !amBoden && (gewichtIn -= dt) <= 0) { gewichtIn = 5 + rnd() * 9; gewicht = gewicht === 0 ? (rnd() < 0.5 ? -1 : 1) : rnd() < 0.4 ? 0 : -gewicht; }
    const seite = gewichtF.zu(leer ? 0 : gewicht * (pose === 'gerade' ? 0.4 : 1), 0.75, dt) * stand * (1 - g);
    const wank = (leer ? 0.35 + 0.65 * L : 0.7) * stand * (1 - g), t1 = time * 0.55 + eigen;
    const wx = (Math.sin(t1) + 0.6 * Math.sin(t1 * 1.73 + 1)) * 0.006 * wank, wz = (Math.sin(t1 * 0.8 + 2) + 0.5 * Math.sin(t1 * 1.9)) * 0.006 * wank;

    // Becken
    const ruhe = figur.ruhe[0];
    const gemischt = (i: number, n: number, dazu: number): number => winkelF[i][n].x * (1 - g) + dazu * g;
    becken.set(ruhe[0] + (seite * 0.05 + wx) * (1 - g) + bild.bx * g, ruhe[1] + hoeheF.x * (1 - g) + bild.by * g - Math.abs(seite) * 0.006, ruhe[2] + wz + bild.bz * g);
    eul.set(gemischt(0, 0, bild.br[0]), gemischt(0, 1, bild.br[1]), gemischt(0, 2, bild.br[2]) - seite * 0.055, 'XYZ');
    dreh.setFromEuler(eul);
    rig.pelvis.position.copy(becken); rig.pelvis.quaternion.copy(dreh);

    // Zucken: ein bis drei Rucke, dazwischen hält es, dann sinkt alles langsam zurück
    if (zuck.stufen > 0 && (zuck.an -= dt) <= 0) {
      zuck.stufen--; zuck.an = zuck.stufen ? 0.07 + rnd() * 0.2 : 0;
      const kraft = zuck.stufen ? 1 : 0;
      zuck.yaw = (rnd() - 0.5) * 0.9 * kraft; zuck.pitch = (rnd() - 0.6) * 0.6 * kraft; zuck.roll = (rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.4) * kraft; zuck.schulter = (rnd() - 0.3) * 0.5 * kraft;
    }
    const zT = zuck.stufen > 0 ? 0.035 : 0.45;
    const zy = kopfZuckF[0].zu(zuck.yaw, zT, dt), zp = kopfZuckF[1].zu(zuck.pitch, zT, dt), zr = kopfZuckF[2].zu(zuck.roll, zT, dt), zs = schulterF.zu(zuck.schulter, zT, dt);

    // Rumpf. Im Gehen bleibt etwas von der Haltung übrig (Vorbeugen beim Greifen)
    const sp = winkelF[1], rest = 1 - g * (ARME_FEST.has(pose) ? 0.35 : 0.75);
    const spY = sp[1].x * rest + bild.spine[1] * g;
    rig.spine.rotation.set(sp[0].x * rest + bild.spine[0] * g - atem * hub + schluchz, spY, sp[2].x * rest + bild.spine[2] * g + seite * 0.075 + zs * 0.12);

    // Arme: Haltung, Regie, Pendeln
    const frei_ = ARME_FEST.has(pose) ? 0 : g;
    const wink = geste?.schwung === 'winken' ? Math.sin(gesteT * 9.5) * 0.3 * gE : 0;
    const sl = winkelF[3], sr = winkelF[4], kl = kr > 0 ? 0 : 1;
    rig.shoulderL.rotation.set(sl[0].x * (1 - frei_) + bild.armL * frei_ - armLF.zu(armL, 0.14, dt) - zs * 0.7 * kl + atem * hub * 0.7, sl[1].x * (1 - frei_), sl[2].x - atem * hub * 0.7 - 0.02 * frei_);
    rig.shoulderR.rotation.set(sr[0].x * (1 - frei_) + bild.armR * frei_ - armRF.zu(armR, 0.17, dt) + zs * 0.4 * kl + atem * hub * 0.7, sr[1].x * (1 - frei_), sr[2].x + atem * hub * 0.7 + 0.02 * frei_ + wink);
    rig.elbowL.rotation.x = -Math.max(0.02, knickF[0].x * (1 - frei_) + bild.ellbogenL * frei_ + Math.max(0, zs) * 0.9 * kl);
    rig.elbowR.rotation.x = -Math.max(0.02, knickF[1].x * (1 - frei_) + bild.ellbogenR * frei_);

    // Hände: heil locker, leer gespreizt und gekrümmt. Die Finger kriechen, auch wenn sonst alles stillsteht.
    finger += dt;
    const greift = pose === 'packen' || pose === 'greifen';
    const fk = !leer ? 0.16 : greift ? -0.22 + 0.3 * Math.max(0, Math.sin(finger * 5.2)) : 0.34;
    for (const [seiteN, m, o] of [['L', 1, 0], ['R', -1, 1.9]] as const) {
      const kriecht = leer ? Math.sin(finger * 0.7 + o) * Math.sin(finger * 1.9 + o * 2) * 0.2 * L : Math.sin(finger * 0.4 + o) * 0.05;
      rig[`finger${seiteN}`].rotation.z = m * (fk + kriecht);
      rig[`tip${seiteN}`].rotation.z = m * ((leer ? 0.55 : fk * 1.4) + kriecht * 1.6);
      rig[`hand${seiteN}`].rotation.x = pose === 'verbergen' ? 0 : pose.startsWith('kriechen') ? -1.15 : leer ? -0.18 + kriecht * 0.4 : 0;
    }

    // Kopf: Der Hals trägt einen Teil der Drehung, damit der Kopf weiter herumkommt, als ein Hals es sollte. Er gleicht aus, was der Rumpf im Gehen tut.
    const kT = manualHead ? 0.05 : leer ? 0.09 : 0.3;
    const gk = geste?.kopf;
    const ky = kopfF[0].zu(cur.yaw + (gk ? (gk[0] - cur.yaw) * gE : 0), kT, dt), kp = kopfF[1].zu(cur.pitch + (gk ? (gk[1] - cur.pitch) * gE : 0), kT, dt), kro = kopfF[2].zu(cur.roll, kT, dt);
    const n = winkelF[2], yaw = ky - sp[1].x * rest - bild.spine[1] * g - eul.y;
    nicken = Math.max(0, nicken - dt / 0.95);
    const nick = Math.sin((1 - nicken) * Math.PI * 3) * nicken * 0.16;
    rig.neck.rotation.set(n[0].x * (1 - 0.5 * g) + atem * hub * 0.6 - schluchz * 0.6, yaw * 0.4, n[2].x * 0.5 - seite * 0.03);
    rig.head.rotation.set(kp + zp + nick - (bild.spine[0] - 0.03) * 0.6 * g + bild.kopf[0] * g, yaw * 0.6 + zy, kro + zr + bild.kopf[2] * g);

    // Wer kriecht, kauert oder zupackt, hat den Rumpf so weit geneigt, dass der Kopf sein Ziel nur im Raum gerechnet trifft
    packF.zu(pose === 'packen' ? 0.85 : 0, 0.15, dt);
    const imRaum = hang !== null ? 0.95 : pose.startsWith('kriechen') ? 0.9 : pose === 'kauern' ? weich((Math.abs(ky) - 0.5) / 0.9) : packF.x;
    if (imRaum > 0) {
      qa.copy(dreh).multiply(rig.spine.quaternion).multiply(rig.neck.quaternion).invert().multiply(qb.setFromEuler(eul.set((hang !== null ? hangNick : kp - (pose.startsWith('kriechen') ? 0.35 : pose === 'packen' ? 0.06 : 0)) + zp, (hang !== null ? -ky : ky) + zy, kro + zr, 'YXZ')));
      rig.head.quaternion.slerp(qa, imRaum);
    }

    // Beine: Füße stehen, der Körper bewegt sich darüber
    FUSSTEILE.forEach((t, i) => { iL[t] = fussF[0][i].zu(zielL[t], T, dt); iR[t] = fussF[1][i].zu(zielR[t], T, dt); });
    // Wer umsteigt, hebt den Fuß dabei an, statt ihn zu ziehen
    iL.y += Math.min(0.06, Math.hypot(fussF[0][0].v, fussF[0][2].v) * 0.06); iR.y += Math.min(0.06, Math.hypot(fussF[1][0].v, fussF[1][2].v) * 0.06);
    if (g > 0) for (const t of FUSSTEILE) { iL[t] += (bild.L[t] - iL[t]) * g; iR[t] += (bild.R[t] - iR[t]) * g; }
    const hl = winkelF[5], hr = winkelF[6];
    if (stand > 0.001) {
      beinStellen(massL, becken, dreh, iL, beinL); beinStellen(massR, becken, dreh, iR, beinR);
      beinSetzen(beinL, rig.hipL, rig.kneeL, rig.footL); beinSetzen(beinR, rig.hipR, rig.kneeR, rig.footR);
    }
    if (stand < 0.999) {
      const bp = winkelF[0][0].x;
      for (const [hf, knie, hip, kn, fu] of [[hl, knickF[2].x, rig.hipL, rig.kneeL, rig.footL], [hr, knickF[3].x, rig.hipR, rig.kneeR, rig.footR]] as const) {
        qa.setFromEuler(eul.set(hf[0].x, hf[1].x, hf[2].x, 'XYZ')); hip.quaternion.slerp(qa, 1 - stand);
        qa.setFromEuler(eul.set(knie, 0, 0)); kn.quaternion.slerp(qa, 1 - stand);
        qa.setFromEuler(eul.set(freierFuss(bp, hf[0].x, knie), 0, 0)); fu.quaternion.slerp(qa, 1 - stand);
      }
    }

    // Lage des ganzen Körpers
    body.position.set((versatzX.x * c - versatzZ.x * si) * k, 0, (versatzX.x * si + versatzZ.x * c) * k);
    body.rotation.set(0, versatzR.x, hang !== null ? Math.PI : 0);
    if (hang !== null) body.position.y = hang * k + (amBoden ? messen(pose).min : 0); // kopfüber ist der tiefste Punkt der höchste
    if (dauer > 0 && !seen) dauer = Math.min(dauer, 0.12);
    gesicht(dt, nah);
  };

  /** Wechselt zwischen heilem Gast und leerer Hülle. */
  const kippe = (zu: boolean): void => {
    leer = zu;
    if (!sheet) (root.userData.schild as Mesh).visible = zu && !ohneSchild(wer);
    root.scale.setScalar(groesse * (leer ? GROESSER : 1));
    figur.setze(formName(wer, leer), root.userData.schildLage as () => void);
    massL = beinMass(figur.ruhe, true); massR = beinMass(figur.ruhe, false);
    if (!fixedPose) pose = frei()[Math.floor(rnd() * frei().length)];
    if (!manualHead) { cur.roll = leer ? 0.4 * (rnd() - 0.5) : 0; cur.pitch = leer ? 0.12 : 0; }
    geste = null; gewicht = 0; mimik.laecheln = 0; lid = 0; angestarrt = 0; gehF.setze(0);
    if (!sheet) nimm(pose, 0);
  };
  const zeige = (name: string): void => { geste = GESTEN[name] ?? null; gesteT = 0; };
  const zucken = (kraft = 1): void => { zuck.stufen = 1 + Math.ceil(rnd() * 3 * kraft); zuck.an = 0; };

  if (!sheet) { nimm(pose, 0); rechne(0.0001, 0, 0, 20, false); }
  gesicht(0, 0);
  // Kommt die Form erst später an, stimmen die Maße erst dann
  if (!sheet) figur.bereit = () => { massL = beinMass(figur.ruhe, true); massR = beinMass(figur.ruhe, false); nimm(pose, 0); rechne(0.0001, Math.max(0, zuletzt), 0, 20, false); };

  return {
    setFace(f) { face = f; },
    setZustand(z) { zustand = z; if (z && leer !== (z === 'leer')) kippe(z === 'leer'); },
    setHang(h) { if (h === hang) return; hang = h; root.userData.hang = h; if (!sheet) nimm(pose, 0); },
    setGang(art) { gangWahl = art; },
    setGeste(name) { zeige(name); },
    get eyesOpen() { return eyesOpen; },
    get leer() { return leer; },
    setHead(yaw, pitch, roll) { manualHead = true; cur.yaw = yaw; cur.pitch = pitch; cur.roll = roll; },
    releaseHead() { manualHead = false; },
    setArms(left, right) { armL = left; armR = right; },
    setPose(name, zeit) {
      fixedPose = name;
      if (!name || name === pose || sheet || (UNTERWEGS.has(name) && UNTERWEGS.has(pose) && tempo > 0.1)) return;
      angehalten = true;
      // Was niemand sieht, braucht keinen Übergang
      nimm(name, zeit ?? (sah && !neu ? (name === 'packen' ? 0.13 : 0.25) : 0));
    },
    update(dt, time, sense) {
      const L = clamp(sense.liveliness, 0, 1), eltern = root.parent;
      root.getWorldPosition(ort);
      gier = root.rotation.y + (eltern?.rotation.y ?? 0);
      headPos.copy(ort); headPos.x += versatzX.x; headPos.z += versatzZ.x; headPos.y += (sit ? 1.2 : 1.6) * root.scale.y;
      toHead.copy(headPos).sub(sense.camPos);
      const dist = toHead.length();
      figur.entfernung(dist);
      if (dist > 30 || !root.visible) return;
      toHead.multiplyScalar(1 / Math.max(dist, 0.001));
      const seen = !sense.eyesClosed && toHead.dot(sense.camDir) > 0.74;

      // Kippen: sofort beim ersten Bild, sonst nur im Rücken des Spielers. Starrt er zu lange, geschieht es vor seinen Augen.
      // Stand der Raum still, weil der Spieler woanders war, zählt das als Wegsehen.
      if (time - zuletzt > 0.6) neu = true;
      zuletzt = time;
      // Wer kriecht, kauert, an der Decke hängt oder schreit, ist nie heil.
      const soll = zustand ? zustand === 'leer' : (UNHEIMLICH.has(pose) || hang !== null || face === 'schrei' || (leer ? L > 0.3 : L > 0.4));
      if (soll !== leer) {
        kippIn += dt;
        if (neu || !seen || dist > 14 || kippIn > 9) { kippe(soll); kippIn = 0; if (seen && !neu) zucken(); }
      } else kippIn = 0;

      // Augen
      if (sense.eyesClosed) openHold = 0.16 + rnd() * 0.22;
      else openHold -= dt;
      eyesOpen = L > 0.3 && (sense.eyesClosed || openHold > 0);

      // Wohin der Kopf will: zum Spieler
      local.copy(sense.camPos);
      root.worldToLocal(local);
      const eye = sit ? 1.2 : 1.6;
      want.yaw = clamp(Math.atan2(local.x, local.z), -2.0, 2.0);
      want.pitch = clamp(-Math.atan2(local.y - eye, Math.hypot(local.x, local.z)), -0.5, 0.6);

      if (hang !== null) hangNick = -clamp(Math.atan2(ort.y + hang - 0.5 - sense.camPos.y, Math.hypot(sense.camPos.x - headPos.x, sense.camPos.z - headPos.z)), 0, 1.2);

      // Wurde die Figur versetzt? Kurze Wege läuft der Körper nach, weite Sprünge und alles bei geschlossenen Augen gelten sofort.
      const l = neu && options.id ? laeufe.get(options.id) : undefined;
      let weiter = false;
      if (l && time - l.t < 0.3 && time >= l.t && !sit && Math.hypot(ort.x - l.x, ort.z - l.z) < SPRUNG) {
        weiter = true; letzte.x = l.x; letzte.z = l.z; letzte.r = l.r; phase = l.phase; tempo = l.tempo; rennt = l.rennt; gehF.setze(l.geh); bewF.setze(l.geh);
      }
      const dx = ort.x - letzte.x, dz = ort.z - letzte.z, da = wrap(gier - letzte.r), sprung = Math.hypot(dx, dz);
      letzte.x = ort.x; letzte.z = ort.z; letzte.r = gier;
      const moved = sprung > 0.03;
      if (Number.isFinite(sprung) && (!neu || weiter) && !sheet && sprung < SPRUNG && !(sense.eyesClosed && !gangWahl) && !sit) {
        versatzX.x -= dx; versatzZ.x -= dz; versatzR.x = wrap(versatzR.x - da);
        if (sprung > 0 && Math.hypot(versatzX.x, versatzZ.x) > SPRUNG) { versatzX.setze(0); versatzZ.setze(0); versatzR.setze(0); }
      } else if (neu || sprung > 0 || da !== 0) {
        for (const f of [versatzX, versatzZ, versatzR]) f.setze(0);
        gehF.setze(0); bewF.setze(0); tempo = 0;
        if (Number.isFinite(sprung) && moved && !fixedPose) {
          const wahl = frei();
          nimm(dist < 2.2 && leer ? 'greifen' : wahl[Math.floor(rnd() * wahl.length)], 0);
        }
        if (!manualHead && moved && L > 0.05) { cur.yaw = want.yaw; cur.pitch = want.pitch; cur.roll = leer ? (rnd() - 0.5) * 0.9 : 0; kopfZiel(); }
      }

      if (seen) {
        unseen = 0;
        angestarrt = dist < 6 ? angestarrt + dt : 0;
        if (leer && !manualHead) {
          // Unmerklich langsam nachdrehen
          const rate = (0.012 + 0.05 * L) * dt;
          cur.yaw += clamp(want.yaw - cur.yaw, -rate, rate);
          cur.pitch += clamp(want.pitch - cur.pitch, -rate * 0.5, rate * 0.5);
          if (zuck.stufen <= 0 && dist < 9 && rnd() < L * L * 0.07 * dt) zucken();
        }
      } else {
        unseen += dt; angestarrt = 0;
        stepIn -= dt;
        if (leer && stepIn <= 0 && L > 0.05) {
          stepIn = 0.5 + rnd() * (2.2 - 1.4 * L);
          if (!manualHead) {
            // Kopf springt ein Stück weiter zum Spieler, nie fließend
            const k = 0.35 + rnd() * 0.65;
            cur.yaw += (want.yaw - cur.yaw) * k;
            cur.pitch += (want.pitch - cur.pitch) * k;
            if (rnd() < 0.5) cur.roll = (rnd() - 0.5) * (0.3 + 0.7 * L);
          }
          if (!fixedPose && unseen > 1.2 && tempo < 0.1 && rnd() < 0.2 + 0.4 * L) {
            const wahl = STANDING_POSES.filter((n) => n !== pose);
            gehF.setze(0); angehalten = true;
            nimm(wahl[Math.floor(rnd() * wahl.length)], 0);
          }
        }
      }
      if (!leer) gast(dt, dist, seen);
      sah = seen; neu = false;

      if (dt > 0) rechne(Math.min(dt, 0.1), time, L, dist, seen);
      // Ort des Körpers, nicht der Requisite: Dort setzt die neu gebaute Figur an
      if (options.id && (tempo > 0.1 || laeufe.has(options.id))) {
        if (tempo > 0.1) laeufe.set(options.id, { t: time, x: ort.x + versatzX.x, z: ort.z + versatzZ.x, r: gier + versatzR.x, phase, tempo, geh: gehF.x, rennt });
        else laeufe.delete(options.id);
      }

      // Laken: Gesicht dreht sich unter dem Stoff nach, der Stoff atmet am Mund
      if (sheet) {
        gesicht(dt, 0);
        sheetStep -= dt;
        if (sheetStep <= 0 && dist < 12) {
          sheetStep = 1 / 14;
          const target = clamp(want.yaw, -1.2, 1.2);
          sheetLook += seen ? clamp(target - sheetLook, -0.0025, 0.0025) : (target - sheetLook) * 0.3;
          sheetGeometry(sheetLook, 0.5 + 0.5 * Math.sin(time * 1.1), 0.55 * L, sheet.geometry);
        }
      }
    },
  };

  /** Was ein gewöhnlicher Gast tut, während er wartet. */
  function gast(dt: number, dist: number, seen: boolean): void {
    // Lidschlag
    if ((lidIn -= dt) <= 0) { lid = lid ? 0 : 1; lidIn = lid ? 0.11 : rnd() < 0.15 ? 0.16 : 2 + rnd() * 4.5; }
    if (manualHead) return;
    // Blick: sieht den Spieler an, wenn er nah ist, und dann wieder woandershin
    if ((blickF.in -= dt) <= 0) {
      const kann = dist < 5 && Math.abs(want.yaw) < 1.25;
      blickF.an = kann && !blickF.an;
      blickF.in = blickF.an ? 2 + rnd() * 3 : 1.6 + rnd() * 3.5;
      blickF.yaw = (rnd() - 0.5) * 1.3; blickF.pitch = (rnd() - 0.35) * 0.22;
    }
    cur.yaw = blickF.an ? clamp(want.yaw, -1.25, 1.25) : blickF.yaw;
    cur.pitch = blickF.an ? want.pitch * 0.8 : blickF.pitch;
    cur.roll = blickF.an ? 0.04 * Math.sin(eigen) : 0;
    // Gruß, einmal, wenn man herankommt
    if (!gegruesst && seen && blickF.an && dist < 3.6) { gegruesst = true; if (rnd() < 0.45 && !fixedPose) zeige('winken'); else nicken = 1; }
    if (!geste && !fixedPose && tempo < 0.1 && (gesteIn -= dt) <= 0) {
      const wahl = ['uhr', 'kragen', 'kinn'];
      zeige(wahl[Math.floor(rnd() * wahl.length)]);
    }
  }
}
