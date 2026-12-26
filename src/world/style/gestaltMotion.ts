import { Euler, Quaternion, Vector3, type Group, type Mesh } from 'three';
import { applyPose, festerZustand, formName, HEILE_POSES, ohneSchild, POSES, sheetGeometry, STANDING_POSES, type GestaltPose, type GestaltRig } from './gestalten';
import { GAESTE, MIENEN, type Figur, type FigurForm, type Gast } from './figur';
import { mundBei, mundfolge, type Laut } from './lippen';
import { Feder } from './feder';
import { createFuesse } from './fuesse';
import { createHand, type Griff } from './haende';
import { createSitz, ROCK } from './sitzen';
import { ausweichen, createStand, type Mitbringsel } from './stehen';
import type { Regung } from './spiel';
import { KOPIE_GANZ, kopieStand, type Zubehoer } from './zubehoer';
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
 * Blick: Die Augen springen zuerst, der Kopf kommt nach, bei großen Wegen auch die Schultern. Beim Sprechen folgen Kiefer und Lippen der Aufnahme (lippen.ts).
 * Leere sprechen dem Spieler lautlos nach, wenn er nah bei ihnen redet.
 * Die Kopie ist die Ausnahme: Sie ist leer, bewegt sich aber wie ein Mensch, blinzelt nie, lächelt immer breiter, je länger man sie ansieht, und macht dem Spieler nach, wohin er schaut (nachmachen).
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
  /** Wie laut der Spieler gerade spricht, 0 bis 1. */
  stimme?: number;
}

/** `laecheln`: freundliches Lächeln, das stehen bleibt. Wer es trägt, blinzelt nicht. */
export type GestaltFace = 'zu' | 'offen' | 'schrei' | 'laecheln';

export interface GestaltMotion {
  update(dt: number, time: number, sense: GestaltSense): void;
  /** Kopf von außen führen (Spiegelbild, Regie). Schaltet das eigene Nachdrehen ab, bis `releaseHead`. */
  setHead(yaw: number, pitch: number, roll: number): void;
  releaseHead(): void;
  /** Womit sich ein Gast beschäftigt: Dorthin sieht er meistens (Gier und Nicken, Bogenmaß), blickt aber auf, wenn der Spieler kommt. `null`: irgendwohin. */
  setInteresse(blick: [number, number] | null): void;
  /** Arme nach vorn heben, Bogenmaß. */
  setArms(left: number, right: number): void;
  /** Feste Haltung setzen oder mit `null` wieder frei wechseln lassen. `dauer`: so lange braucht der Übergang ungefähr. */
  setPose(name: string | null, dauer?: number): void;
  /** Gangart, mit der die Figur einem Ortswechsel nachläuft. `null` wählt selbst: heil geht, leer schleppt sich. */
  setGang(art: Gangart | null): void;
  /** Kleine Handlung anstoßen: 'uhr', 'kragen', 'winken', 'gruss', 'kinn', 'mahnen', 'klatschen'. `dauer` in Sekunden statt der eigenen, '' lässt die Hände sinken. */
  setGeste(name: string, dauer?: number): void;
  /** Gesicht erzwingen: Augen zu, aufgerissene Augen mit Grinsen, aufgerissener Mund. `null` gibt es wieder frei. */
  setFace(face: GestaltFace | null): void;
  /**
   * Der Mund spricht: je Bild aufrufen, solange die Stimme läuft. `u` Stelle im Text (0 bis 1), `pegel` Lautstärke (0 bis 1).
   * Ohne Text (Stimme des Spielers) kommen die Mundbilder aus irgendwelchen Silben.
   */
  lippen(text: string | null, u: number, pegel: number): void;
  /** Schauspiel (spiel.ts): Hände, Blick, Kopf, Rumpf und Miene über alles andere gelegt. `null` lässt los. `sek`: so lange braucht der Übergang ungefähr. */
  setSpiel(regung: Regung | null, sek?: number): void;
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
const GRAD = Math.PI / 180;
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const weich = (t: number): number => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Reihenfolge der Winkel im Haltungsspeicher und wie träge sie folgen. */
const TEILE = ['pelvis', 'spine', 'neck', 'shoulderL', 'shoulderR', 'hipL', 'hipR'] as const;
const TRAEGE = [0.8, 0.9, 1.15, 1.2, 1.35, 0.85, 0.85];
const KNICKE = ['elbowL', 'elbowR', 'kneeL', 'kneeR'] as const;
const KNICK_TRAEGE = [1.45, 1.6, 0.9, 0.9];
const FUSSTEILE = ['x', 'y', 'z', 'nick', 'gier'] as const;

interface Geste { dauer: number; arme: GestaltPose; kopf?: [number, number]; schwung?: 'winken' | 'reden' | 'klatschen' }
/** Kleine Handlungen der heilen Gäste, über die Haltung gelegt. `kopf`: Gier und Nicken. */
const GESTEN: Record<string, Geste> = {
  uhr: { dauer: 3.4, kopf: [-0.3, 0.42], arme: { shoulderL: [-0.42, 0.75, -0.06], elbowL: 1.72 } },
  kragen: { dauer: 2.6, kopf: [0.12, -0.06], arme: { shoulderR: [-0.72, -0.62, 0.04], elbowR: 2.25 } },
  winken: { dauer: 2.3, arme: { shoulderR: [-0.5, 0.35, 0.5], elbowR: 2.15 }, schwung: 'winken' },
  /** Mit hoch gehobenem Arm, auch durch den ganzen Raum zu erkennen (Der Gast, src/dread/besuch.ts). */
  gruss: { dauer: 3, arme: { shoulderR: [-0.15, 0, 2.35], elbowR: 0.55 }, schwung: 'winken' },
  /** Beifall vor der Brust, in festem Takt (`KLATSCH`). */
  klatschen: { dauer: 3, arme: { shoulderL: [-0.6, 0.86, -0.05], elbowL: 1.5, shoulderR: [-0.6, -0.86, 0.05], elbowR: 1.5 }, schwung: 'klatschen' },
  /** Erhobener Zeigefinger: Margit bringt eine Klasse zur Ruhe. */
  mahnen: { dauer: 5.5, kopf: [0, 0.1], arme: { shoulderR: [-1.0, -0.15, 0.25], elbowR: 1.75, shoulderL: [0.1, 0.7, -0.35], elbowL: 1.5 } },
  /** „Nach dir“: Der Arm zeigt zur Seite hinaus und bleibt dort (Kopie an der Tür, src/dread/kopie.ts). Links und rechts. */
  bitte: { dauer: 60, kopf: [0, 0.12], arme: { shoulderL: [-0.35, 0, -1.05], elbowL: 0.35 } },
  bitte2: { dauer: 60, kopf: [0, 0.12], arme: { shoulderR: [-0.35, 0, 1.05], elbowR: 0.35 } },
  /** Beim Reden: eine Hand geht mit, beide öffnen sich, die Hand kurz an die Brust. */
  rede1: { dauer: 1.7, arme: { shoulderR: [-0.42, -0.2, 0.16], elbowR: 1.25 }, schwung: 'reden' },
  rede2: { dauer: 2.2, arme: { shoulderL: [-0.3, 0.12, -0.2], elbowL: 1.15, shoulderR: [-0.3, -0.12, 0.2], elbowR: 1.1 }, schwung: 'reden' },
  rede3: { dauer: 2.0, arme: { shoulderR: [-0.5, -0.72, 0.06], elbowR: 1.72 } },
  kinn: { dauer: 4.6, kopf: [0.25, 0.1], arme: { shoulderL: [-0.12, 0.85, -0.05], elbowL: 1.5, shoulderR: [-0.5, -0.5, 0.03], elbowR: 2.2 } },
};

/** Sekunden von einem Klatschen zum nächsten. */
export const KLATSCH = 0.42;

/** Haltungen, die nur „unterwegs“ meinen. Den Schritt selbst macht der Gang. */
const UNTERWEGS = new Set(['schritt', 'schritt2']);
/** Wechselt eine Requisite den Raum, wird sie neu gebaut. Hier steht, wie sie eben noch lief, damit der Schritt nicht abreißt. */
interface Lauf { t: number; x: number; z: number; r: number; phase: number; tempo: number; geh: number; rennt: boolean }
const laeufe = new Map<string, Lauf>();

/** Wer sonst noch in der Nähe steht: Gäste sehen einander an. */
interface Nachbar { ort: Vector3; t: number; heil: boolean; angesehen(von: Nachbar): void }
const nachbarn = new Set<Nachbar>();
/** Silben für eine Stimme, deren Worte niemand kennt. */
const IRGENDWAS = mundfolge('ba le mo ni ra du se wa ko li ma fe to bi scha lu ne wo');

/** Wie tief der Körper in einer Bodenhaltung liegt, je Form einmal gemessen. */
const tiefen = new WeakMap<FigurForm, Map<string, { min: number; max: number }>>();

/** Haltungen im Stehen, die jeder Gast auf seine Art einnimmt. */
const STEHEND = new Set(['gerade', 'locker', 'schief', 'blick', 'zurueck', 'hoeflich']);
/** Dieselbe Haltung, wie sie genau dieser Mensch steht: Standbein, runde oder gerade Schultern, ein Arm mehr gebeugt, Füße verschieden gestellt. */
export function eigenart(p: GestaltPose, saat: number, lage = 0, bein = 1): GestaltPose {
  // `bein`: wie weit das freie Bein vorsteht, unter einem Sakko weniger. `lage`: dieselbe Person, etwas später anders hingestellt. Nur die Rundung der Schultern bleibt
  const z = (i: number): number => { const x = Math.sin((saat + (i === 2 ? 0 : lage * 3.7)) * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
  const um = (i: number, weite: number): number => (z(i) * 2 - 1) * weite;
  const plus = (r: [number, number, number] | undefined, x: number, y: number, w: number): [number, number, number] => [(r?.[0] ?? 0) + x, (r?.[1] ?? 0) + y, (r?.[2] ?? 0) + w];
  // Das Standbein trägt, die Hüfte kippt darüber, die Schultern gleichen aus. Das andere Knie ist weich, der Fuß steht vor und nach außen.
  const seite = z(0) < 0.5 ? 1 : -1, last = 0.35 + 0.65 * z(1), frei = (0.1 + 0.2 * last) * bein, rund = 0.02 + 0.12 * z(2);
  const haende = p === POSES.hoeflich ? 0 : 1; // gefaltete Hände bleiben gefaltet
  const spiel = (links: boolean): number => (links === seite > 0 ? 0 : 1);
  return {
    ...p,
    pelvis: plus(p.pelvis, 0, um(3, 0.08), 0.06 * seite * last),
    spine: plus(p.spine, rund, um(4, 0.1), -0.1 * seite * last), neck: plus(p.neck, 0.05 - rund * 0.6, 0, 0.05 * seite * last),
    shoulderL: plus(p.shoulderL, haende * (um(5, 0.12) - rund), haende * 0.12, haende * -0.02), shoulderR: plus(p.shoulderR, haende * (um(6, 0.12) - rund), haende * -0.12, haende * 0.02),
    elbowL: (p.elbowL ?? 0) + haende * (0.08 + 0.26 * z(7)), elbowR: (p.elbowR ?? 0) + haende * (0.08 + 0.26 * z(8)),
    hipL: plus(p.hipL, -frei * 0.75 * spiel(true), 0.06 + 0.2 * z(9) * spiel(true), 0.03 - 0.06 * seite * last), hipR: plus(p.hipR, -frei * 0.75 * spiel(false), -0.06 - 0.2 * z(10) * spiel(false), -0.03 - 0.06 * seite * last),
    kneeL: (p.kneeL ?? 0) + frei * spiel(true), kneeR: (p.kneeR ?? 0) + frei * spiel(false),
  };
}

export function createGestaltMotion(root: Group, options: { seed?: number; sit?: boolean; id?: string; eigen?: boolean; hat?: Mitbringsel } = {}): GestaltMotion {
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
  /** Die Kopie des Spielers: so groß wie er, steht, geht und atmet wie ein Mensch. */
  const kopie = wer === 'kopie', huelle = (): boolean => leer && !kopie;
  const groesse = root.scale.y / (huelle() ? GROESSER : 1);
  const frei = (): readonly string[] => (huelle() ? STANDING_POSES : HEILE_POSES);
  let pose = sit ? 'sitzen' : huelle() ? 'schief' : HEILE_POSES[Math.floor(rnd() * HEILE_POSES.length)];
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
  const cur = { yaw: 0, pitch: huelle() ? 0.15 : 0, roll: huelle() ? 0.3 * (rnd() - 0.5) : 0 };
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
  let nicken = 0, lidIn = 1 + rnd() * 4, lid = 0, lidT = 9, finger = rnd() * 9;
  const mimik = { zu: 0, offen: 0, laecheln: 0, schrei: 0, rund: 0, brauen: 0, sorge: 0 };

  // Augen: Ziel in Winkeln vor dem Körper oder der Spieler oder ein Nachbar. Der Kopf folgt mit Verzug und nicht ganz
  const blick = { spieler: leer, yaw: 0, pitch: 0, nachbar: null as Nachbar | null, kopfIn: 0, zuckIn: 0.4, dx: 0, dy: 0 };
  const augeX = new Feder(), augeY = new Feder(), schulterBlick = new Feder();
  /** Die Kopie macht nach: wohin der Spieler schaut, gespiegelt und um gut eine halbe Sekunde verspätet. */
  const NACH = 36, nachY = new Float32Array(NACH), nachP = new Float32Array(NACH), macht = { t: 0, y: 0, p: 0 };
  /** Wie weit ihre Augen offen sind, solange sie noch nicht sehen gelernt hat. */
  let wach = 0, gesehen = 0;
  let lidBlick = 0, freude = 0, staunen = 0, hinhoeren = 0;
  /** Leere heben langsam das Kinn aus dem Kragen, wenn sie reden oder den Spieler reden hören. */
  let heben = 0;
  // Mund
  const mund = { auf: 0, rund: 0, breit: 0 }, soll = { auf: 0, rund: 0, breit: 0 };
  let zeile: string | null = null, folge: readonly Laut[] = [], stille = 9, wort = 0, betont = 0, redeIn = 0.4;
  /** Stimme des Spielers, verzögert: So lange braucht die Leere, um nachzusprechen. */
  const gehoert = new Float32Array(20);
  let gehoertT = 0;
  const sprichtNach = rnd() < 0.5 || kopie, eigenesTempo = 0.8 + rnd() * 0.5;
  const ich: Nachbar = {
    ort: new Vector3(), t: -1, heil: !leer,
    // Wer angesehen wird, sieht oft zurück
    angesehen(von) { if (!leer && !manualHead && !blickF.an && rnd() < 0.6) { schauZu(von); blickF.in = 1.2 + rnd() * 1.8; if (rnd() < 0.5) nicken = 0.8; freude = Math.max(freude, 0.6); } },
  };

  // Schauspiel: Hände entstehen erst, wenn jemand sie braucht
  let regie: Regung | null = null, regieT = 0.8, haende: ReturnType<typeof createHand>[] | null = null;
  const regieF = Array.from({ length: 7 }, () => new Feder()), rw = [0, 0, 0, 0, 0, 0, 0], blickWar = { art: '' };
  let regieRest = 0;
  const spielerOrt = new Vector3();

  // Rechenplatz
  const local = new Vector3(), headPos = new Vector3(), toHead = new Vector3(), ort = new Vector3(), becken = new Vector3();
  const auge = new Vector3();
  let belebt = 0;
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
  /** Wer sitzt, legt die Hände ab und rutscht ab und zu herum (sitzen.ts). */
  const sitz = sit && !sheet ? createSitz(wer, huelle(), rnd) : null;
  /** Wer wartend herumsteht, hält die Hände nicht bloß hängen (stehen.ts). */
  const steht = !sit && !sheet && GAESTE.includes(wer as Gast) ? createStand(wer, rnd, options.hat) : null;
  /** Füße, die beim Drehen und Umsteigen stehen bleiben. */
  const fuesse = steht ? createFuesse() : null, traegtF = new Feder(), vorausF = new Feder(), lageK = { x: 0, z: 0, gier: 0, ziel: 0, scale: 1 };
  let drehT = 1;
  let interesse: [number, number] | null = null;
  /** Zum Spieler gewandt: so weit steht der Körper anders als die Requisite. `ist` gilt für das laufende Bild, `ziel` ab dem nächsten. */
  const wende_ = { ziel: 0, ist: 0, bis: 0, pause: 0.5, nah: 0 };
  const weichtF = new Feder(), laune = { laecheln: 0, brauen: 0, in: 2 + rnd() * 4 };
  const zeigt = { L: null as Griff | null, R: null as Griff | null, rest: 0 };
  /** Haltung dieser Figur: Gäste stehen jeder auf seine Art, sonst sieht eine Reihe wie Schaufensterpuppen aus. */
  const eigene = new Map<string, GestaltPose>();
  const haltung = (name: string): GestaltPose => {
    const p = POSES[name] ?? POSES.schief;
    if (sitz && name === 'sitzen') return sitz.pose;
    if (!(options.eigen ?? GAESTE.includes(wer as Gast)) || !STEHEND.has(name)) return p;
    const lage = steht && !leer ? steht.lage : 0, key = `${name}${lage || ''}`;
    let q = eigene.get(key);
    if (!q) { if (eigene.size > 12) eigene.clear(); eigene.set(key, (q = eigenart(p, eigen, lage, ROCK.has(wer) ? 1 : 0.55))); }
    return q;
  };
  /** Ziele aus der aktuellen Haltung ableiten. */
  const zieleSetzen = (): void => {
    const p = haltung(pose);
    const h = standAus(p, figur.ruhe, zielL, zielR);
    zielHoehe = BODEN.has(pose) ? (hang !== null ? 0 : -messen(pose).min) : h;
  };
  const kopfZiel = (): void => { kopfF[0].setze(cur.yaw); kopfF[1].setze(cur.pitch); kopfF[2].setze(cur.roll); };
  /** Sofort in der Haltung stehen, ohne Übergang. */
  const einrasten = (): void => {
    const p = haltung(pose);
    TEILE.forEach((t, i) => { for (let k = 0; k < 3; k++) winkelF[i][k].setze(p[t]?.[k] ?? 0); });
    KNICKE.forEach((t, i) => knickF[i].setze(p[t] ?? 0));
    FUSSTEILE.forEach((t, i) => { fussF[0][i].setze(zielL[t]); fussF[1][i].setze(zielR[t]); });
    hoeheF.setze(zielHoehe); standF.setze(BODEN.has(pose) ? 0 : 1);
    if (!manualHead) kopfZiel();
  };
  const nimm = (name: string, zeit: number): void => { pose = name; dauer = zeit; zieleSetzen(); if (zeit <= 0) einrasten(); };

  // ---------------------------------------------------------------- Gesicht
  const gesicht = (dt: number, nah: number): void => {
    const f = face ?? (leer ? (eyesOpen ? 'offen' : null) : null), frei_ = f === null || f === 'offen';
    // Sprechen: Mundbild an dieser Stelle der Zeile, so weit offen, wie es gerade laut ist
    stille += dt;
    const redet = stille < 0.2;
    if (redet) { soll.auf *= 0.35 + 0.65 * wort; } else soll.auf = soll.rund = soll.breit = 0;
    // Lautlos nachsprechen, was der Spieler gerade sagt
    const nach = leer && sprichtNach && !redet && frei_ && nah > 0 ? gehoert[gehoert.length - 1] : 0;
    if (nach > 0.05) { mundBei(IRGENDWAS, (finger * 0.32 * eigenesTempo) % 1, soll); soll.auf *= Math.min(1, nach * 1.3); soll.rund *= nach; soll.breit *= nach; }
    const mT = 1 - Math.exp(-dt / 0.035);
    mund.auf += (soll.auf - mund.auf) * mT; mund.rund += (soll.rund - mund.rund) * mT * 0.8; mund.breit += (soll.breit - mund.breit) * mT * 0.8;
    betont += ((redet ? wort : 0) - betont) * (1 - Math.exp(-dt / 0.16));
    freude = Math.max(0, freude - dt / 5); staunen = Math.max(0, staunen - dt / 0.9);
    const spricht = Math.min(1, mund.auf * 3 + mund.rund + mund.breit), dauerblick = weich((angestarrt - 3.5) / 7), fremd = kopie && leer && !zubehoer?.ganz, grinst = weich((angestarrt - 1.2) / 3);
    const ziel: Record<(typeof MIENEN)[number], number> = {
      // Das obere Lid folgt dem Auge nach unten
      zu: f === 'zu' ? 1 : kopie && leer ? (f === 'schrei' && zubehoer?.lider !== 'blind' ? 0 : 1 - 1.28 * wach * (1 - (f === null && !fremd ? Math.max(lid, lidBlick) : 0))) : f === null && !leer ? Math.max(lid, lidBlick) : 0,
      offen: f === 'offen' ? 1 : 0,
      // Wer eine leere Figur lange ansieht, sieht ihr Grinsen wachsen
      laecheln: (f === 'laecheln' ? 1.4 : f === 'offen' ? 1 : f === null ? (leer ? (fremd ? 0.12 + 0.88 * grinst : kopie ? 0 : dauerblick * 0.85) : 0.2 + laune.laecheln + 0.28 * nah * (blickF.an ? 1 : 0.4) + 0.4 * freude) : 0) * (1 - 0.75 * spricht) + (frei_ ? 0.45 * mund.breit : 0),
      schrei: f === 'schrei' ? 1 : frei_ ? (leer ? 0.55 : 0.42) * mund.auf : 0,
      rund: frei_ ? 0.9 * mund.rund : 0,
      brauen: f === null || f === 'offen' ? 0.75 * weich(staunen) + 0.7 * weich((betont - 0.45) * 2) + (huelle() ? 0 : 0.25 * hinhoeren + (leer ? 0 : laune.brauen)) : 0,
      // Lächeln mit traurigen Brauen: bei den Leeren erst, wenn man sie anstarrt. Die Kopie zieht sie stattdessen zusammen (negativ), sonst sieht ihr Starren mitleidig aus. Den Gästen wird mulmig, je dunkler das Haus wird
      sorge: f === 'schrei' ? 0.9 : f === null || (kopie && f === 'offen') ? (kopie && leer ? (fremd ? -0.15 - 0.4 * grinst : 0.3) : leer ? dauerblick : weich((belebt - 0.05) / 0.3) * 0.7 * (1 - freude)) : 0,
    };
    const m = regie?.miene;
    if (m) {
      const zittert = (regie?.zittern ?? 0) * 0.1 * Math.max(0, Math.sin(finger * 23) * Math.sin(finger * 7.3));
      // Lider: Wer die Augen geschlossen hält, öffnet sie nur, wenn die Regung es sagt. Wer sie offen hat, blinzelt weiter
      if (m.zu !== undefined) ziel.zu = f === 'zu' ? m.zu - zittert : Math.max(ziel.zu, m.zu);
      ziel.laecheln = (m.laecheln ?? 0) * (1 - 0.45 * spricht) + (frei_ ? 0.35 * mund.breit : 0);
      ziel.sorge = m.sorge ?? 0;
      ziel.brauen = Math.max(m.brauen ?? 0, ziel.brauen * 0.6);
      if (m.offen !== undefined) ziel.offen = m.offen;
    }
    for (const g of MIENEN) {
      const T = dt <= 0 ? 0 : g === 'zu' ? 0.018 : g === 'schrei' ? (f === 'schrei' ? 0.07 : 0.03) : g === 'rund' ? 0.03 : g === 'offen' ? 0.06 : f === 'offen' || spricht > 0.1 ? 0.1 : m ? Math.max(0.12, regieT * 0.4) : g === 'brauen' ? 0.09 : 0.35;
      mimik[g] = T <= 0 ? ziel[g] : mimik[g] + (ziel[g] - mimik[g]) * (1 - Math.exp(-dt / T));
      figur.gesichtsform(g, mimik[g]);
    }
    // Der ausgerenkte Kiefer hält nicht still
    if (f === 'schrei') figur.gesichtsform('schrei', mimik.schrei * (0.93 + 0.07 * Math.sin(finger * 31)));
  };

  /** Augen auf ihr Ziel richten. Nur in der Nähe, von weitem sieht man sie nicht. */
  const augen = (dt: number, cam: Vector3): void => {
    if (figur.grob || !figur.form) return;
    const b = blick, n = b.nachbar;
    // Auch ein ruhiger Blick springt: vom einen Auge zum andern, zum Mund, zurück. Der Blick der Kopie nicht, er lässt den Spieler nicht los
    if ((b.zuckIn -= dt) <= 0) { const starr = b.spieler && kopie && leer && !zubehoer?.ganz; b.zuckIn = 0.25 + rnd() * (huelle() ? 3 : 1.1); const k = b.spieler ? 0.022 : 0.05; b.dx = huelle() || starr ? 0 : (rnd() - 0.5) * 2 * k; b.dy = huelle() || starr ? 0 : (rnd() - 0.6) * 1.6 * k; }
    if (b.spieler) auge.copy(cam);
    else if (n) auge.copy(n.ort);
    else { const w = gier + b.yaw, c = Math.cos(b.pitch); auge.set(headPos.x + Math.sin(w) * c * 4, headPos.y - Math.sin(b.pitch) * 4, headPos.z + Math.cos(w) * c * 4); }
    rig.head.updateWorldMatrix(true, false);
    rig.head.worldToLocal(auge);
    // Weiter als die Augen kommen: lieber geradeaus als schielend in den Winkel
    if (auge.z < 0.1) auge.set(0, figur.gesicht.position.y, 3);
    const yaw = Math.atan2(auge.x, auge.z), hoch = figur.gesicht.position.y, pitch = -Math.atan2(auge.y - hoch, Math.hypot(auge.x, auge.z)), weit = Math.max(0.3, auge.length());
    const sprung = Math.abs(yaw - augeX.x) + Math.abs(pitch - augeY.x) > 0.35, T = sprung ? 0.045 : 0.025;
    const y = augeX.zu(clamp(yaw, -0.9, 0.9) + b.dx, T, dt), p = augeY.zu(clamp(pitch, -0.6, 0.6) + b.dy, T, dt), c = Math.cos(p);
    auge.set(Math.sin(y) * c * weit, hoch - Math.sin(p) * weit, Math.cos(y) * c * weit);
    lidBlick = Math.max(0, figur.blicke(auge)) * 0.85;
  };
  /** Neues Ziel für die Augen. Bei weiten Wegen blinzelt man. */
  const schau = (yaw: number, pitch: number, spieler: boolean, n: Nachbar | null = null): void => {
    const weg = Math.abs(yaw - (blick.spieler ? want.yaw : blick.yaw));
    blick.spieler = spieler; blick.nachbar = n; blick.yaw = yaw; blick.pitch = pitch; blick.dx = blick.dy = 0;
    blick.kopfIn = 0.06 + rnd() * 0.16;
    if (weg > 0.55 && rnd() < 0.65) lidT = 0;
  };
  const schauZu = (n: Nachbar): void => {
    const w = wrap(Math.atan2(n.ort.x - headPos.x, n.ort.z - headPos.z) - gier), d = Math.hypot(n.ort.x - headPos.x, n.ort.z - headPos.z);
    if (Math.abs(w) < 1.35) { blickF.an = false; schau(w, clamp(Math.atan2(headPos.y - n.ort.y, d), -0.3, 0.3), false, n); }
  };

  // ---------------------------------------------------------------- Ein Bild rechnen
  const rechne = (dt: number, time: number, L: number, dist: number, seen: boolean): void => {
    if (sheet) return; // unter dem Laken bleibt der Körper gerade, nur das Gesicht im Stoff bewegt sich
    const p = haltung(pose);
    const T = dauer || (sitz && pose === 'sitzen' ? sitz.traege : steht && !leer ? steht.traege : 0.3), amBoden = BODEN.has(pose);
    rennt = tempo > (rennt ? 1.9 : 2.3);
    const grund: Gangart = gangWahl ?? (pose.startsWith('kriechen') ? 'kriechen' : huelle() ? 'schleppen' : 'gehen'), art: Gangart = rennt && grund !== 'kriechen' ? 'rennen' : grund;

    // Weg und Gang
    const vx = versatzX.x, vz = versatzZ.x;
    // Je schneller, desto dichter bleibt der Körper an seinem Ort, sonst hinge er einen Meter zurück
    const folgt = art === 'kriechen' ? 0.12 : pose === 'packen' ? 0.13 : clamp(0.3 - 0.05 * tempo, 0.14, 0.24);
    versatzX.zu(0, folgt, dt); versatzZ.zu(0, folgt, dt);
    // Eine halbe Drehung braucht Zeit und Schritte auf der Stelle
    const r0 = versatzR.x, ruhig = !!steht && !leer && !rennt;
    if (ruhig) versatzR.sanft(0, tempo > 0.5 ? 0.6 : drehT, dt);
    else versatzR.zu(0, art === 'rennen' || art === 'kriechen' || pose === 'packen' ? 0.16 : 0.16 + 0.2 * Math.min(1.5, Math.abs(r0)), dt);
    const wende = Math.abs(versatzR.x - r0) * 0.3 * (tempo > 0.5 || ruhig ? 0 : 1);
    const k = 1 / (root.scale.y || 1);
    // Richtung zählt mit: Rückwärts läuft auch der Schritt rückwärts
    const c = Math.cos(gier), si = Math.sin(gier), wx0 = (versatzX.x - vx) * k, wz0 = (versatzZ.x - vz) * k;
    const weg = Math.hypot(wx0, wz0) * (wx0 * si + wz0 * c < -0.35 * Math.abs(wx0 * c - wz0 * si) ? -1 : 1) + wende;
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
    const menschlich = (ruhig || (!!sitz && !leer)) && kr === 0 && g < 0.5 && !geste;
    TEILE.forEach((t, i) => {
      const a = p[t], b = kr > 0 ? kriech[t] : undefined, cg = geste?.arme[t];
      for (let n = 0; n < 3; n++) {
        let z = a?.[n] ?? 0;
        if (b) z += (b[n] - z) * kr;
        if (cg) z += (cg[n] - z) * gE;
        if (menschlich) winkelF[i][n].sanft(z, T * TRAEGE[i], dt);
        else winkelF[i][n].zu(z, kr > 0.5 ? 0.03 : T * TRAEGE[i], dt);
      }
    });
    KNICKE.forEach((t, i) => {
      let z = p[t] ?? 0;
      const b = kr > 0 ? kriech[t] : undefined, cg = geste?.arme[t];
      if (b !== undefined) z += (b - z) * kr;
      if (cg !== undefined) z += (cg - z) * gE;
      if (menschlich) knickF[i].sanft(z, T * KNICK_TRAEGE[i], dt);
      else knickF[i].zu(z, kr > 0.5 ? 0.03 : T * KNICK_TRAEGE[i], dt);
    });
    hoeheF.zu(zielHoehe, T, dt);
    const stand = weich(standF.zu(amBoden ? 0 : 1, T * 0.8, dt));

    // Atem: heil ruhig, leer mit langen Pausen, in der Nähe schneller
    const nah = clamp((4 - dist) / 3, 0, 1);
    atemP += dt * (kopie && leer ? 1.2 + 0.7 * nah : leer ? 0.9 + 1.6 * nah * L : 1.5);
    const a = Math.sin(atemP), atem = huelle() ? Math.sign(a) * Math.pow(Math.abs(a), 0.6) * (Math.sin(atemP * 0.31 + eigen) > -0.35 ? 1 : 0.15) : a;
    const hub = huelle() ? 0.03 : 0.016;
    // Wer kauert, weint stoßweise
    const schluchz = pose === 'kauern' && face === null ? Math.max(0, Math.sin(time * 0.9 + eigen)) * Math.pow(Math.max(0, Math.sin(time * 19)), 2) * 0.055 : 0;

    // Gewicht von einem Bein auf das andere, dazu ein leises Schwanken
    if (!huelle() && !amBoden && (gewichtIn -= dt) <= 0) { gewichtIn = 5 + rnd() * 9; gewicht = gewicht === 0 ? (rnd() < 0.5 ? -1 : 1) : rnd() < 0.4 ? 0 : -gewicht; }
    const seite = gewichtF.zu(huelle() ? 0 : gewicht * (pose === 'gerade' ? 0.4 : 1), 0.75, dt) * stand * (1 - g);
    const wank = (huelle() ? 0.35 + 0.65 * L : 0.7) * stand * (1 - g), t1 = time * 0.55 + eigen;
    const wx = (Math.sin(t1) + 0.6 * Math.sin(t1 * 1.73 + 1)) * 0.006 * wank, wz = (Math.sin(t1 * 0.8 + 2) + 0.5 * Math.sin(t1 * 1.9)) * 0.006 * wank;

    // Becken
    const ruhe = figur.ruhe[0];
    const gemischt = (i: number, n: number, dazu: number): number => winkelF[i][n].x * (1 - g) + dazu * g;
    becken.set(ruhe[0] + (seite * 0.05 + wx + 0.035 * traegtF.x) * (1 - g) + bild.bx * g, ruhe[1] + hoeheF.x * (1 - g) + bild.by * g - Math.abs(seite) * 0.006, ruhe[2] + wz + bild.bz * g);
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
    
    // Weit zur Seite sehen heißt auch die Schultern drehen
    const mit = schulterBlick.zu(!leer && !manualHead ? Math.sign(cur.yaw) * Math.max(0, Math.abs(cur.yaw) - 0.4) * (amBoden ? 0.25 : 0.42) * (1 - g) : 0, 0.7, dt);
    // Beim Umdrehen gehen die Schultern dem Becken voraus
    const spY = sp[1].x * rest + bild.spine[1] * g + mit + (steht ? vorausF.sanft(ruhig ? clamp(-versatzR.x * 0.25, -0.35, 0.35) * (1 - g) : 0, 0.45, dt) : 0);
    rig.spine.rotation.set(sp[0].x * rest + bild.spine[0] * g - atem * hub + schluchz, spY, sp[2].x * rest + bild.spine[2] * g + seite * 0.075 + zs * 0.12);
    // Schauspiel über der Haltung
    const re = regie;
    if (re) regieRest = 4;
    if (regieRest > 0) {
      regieRest -= dt;
      for (let i = 0; i < 7; i++) rw[i] = regieF[i].zu(i < 3 ? (re?.kopf?.[i] ?? 0) * GRAD : i < 6 ? (re?.rumpf?.[i - 3] ?? 0) * GRAD : re?.schultern ?? 0, regieT * 1.1, dt);
      rig.shoulderL.position.y = figur.ruhe[4][1] - figur.ruhe[1][1] + 0.022 * rw[6]; rig.shoulderR.position.y = figur.ruhe[5][1] - figur.ruhe[1][1] + 0.022 * rw[6];
    }
    const [rn, ry, rr, bv, bd, bn] = rw;
    // Kommt der Spieler zu dicht, lehnt man sich etwas zurück
    const weicht = weichtF.zu(steht && !leer && !manualHead ? ausweichen(dist) * (1 - g) : 0, 0.35, dt);
    rig.spine.rotation.x -= 0.1 * weicht;
    rig.spine.rotation.x += bv; rig.spine.rotation.y += bd; rig.spine.rotation.z += bn;

    // Arme: Haltung, Regie, Pendeln
    const frei_ = ARME_FEST.has(pose) ? 0 : g;
    const wink = geste?.schwung === 'winken' ? Math.sin(gesteT * 9.5) * 0.3 * gE : 0, rede = geste?.schwung === 'reden' ? (betont - 0.35) * 0.4 * gE : 0;
    // Hände zusammen genau zum Takt, kurz und hart, langsam wieder auseinander
    const auf = geste?.schwung === 'klatschen' ? Math.pow(Math.abs(Math.sin((gesteT / KLATSCH) * Math.PI)), 0.7) * 0.5 * gE : 0;
    const sl = winkelF[3], sr = winkelF[4], kl = kr > 0 ? 0 : 1;
    rig.shoulderL.rotation.set(sl[0].x * (1 - frei_) + bild.armL * frei_ - armLF.zu(armL, 0.14, dt) - zs * 0.7 * kl + atem * hub * 0.7, sl[1].x * (1 - frei_) - auf, sl[2].x - atem * hub * 0.7 - 0.02 * frei_);
    rig.shoulderR.rotation.set(sr[0].x * (1 - frei_) + bild.armR * frei_ - armRF.zu(armR, 0.17, dt) + zs * 0.4 * kl + atem * hub * 0.7, sr[1].x * (1 - frei_) + auf, sr[2].x + atem * hub * 0.7 + 0.02 * frei_ + wink);
    // Alle drei Winkel setzen: Die Hände mit Ziel (haende.ts) drehen danach auch um die anderen Achsen
    rig.elbowL.rotation.set(-Math.max(0.02, rede + knickF[0].x * (1 - frei_) + bild.ellbogenL * frei_ + Math.max(0, zs) * 0.9 * kl), 0, 0);
    rig.elbowR.rotation.set(-Math.max(0.02, rede + knickF[1].x * (1 - frei_) + bild.ellbogenR * frei_), 0, 0);

    // Hände: heil locker, leer gespreizt und gekrümmt. Die Finger kriechen, auch wenn sonst alles stillsteht.
    finger += dt;
    const greift = pose === 'packen' || pose === 'greifen';
    const fk = !huelle() && !greift ? 0.16 : greift ? -0.22 + 0.3 * Math.max(0, Math.sin(finger * 5.2)) : 0.34;
    for (const [seiteN, m, o] of [['L', 1, 0], ['R', -1, 1.9]] as const) {
      const kriecht = huelle() ? Math.sin(finger * 0.7 + o) * Math.sin(finger * 1.9 + o * 2) * 0.2 * L : Math.sin(finger * 0.4 + o) * 0.05;
      rig[`finger${seiteN}`].rotation.z = m * (fk + kriecht);
      rig[`tip${seiteN}`].rotation.z = m * ((huelle() ? 0.55 : fk * 1.4) + kriecht * 1.6);
      rig[`hand${seiteN}`].rotation.set(pose === 'verbergen' ? 0 : pose === 'versunken' ? -0.42 : pose.startsWith('kriechen') ? -1.15 : huelle() ? -0.18 + kriecht * 0.4 : 0, 0, 0);
    }

    // Kopf: Der Hals trägt einen Teil der Drehung, damit der Kopf weiter herumkommt, als ein Hals es sollte. Er gleicht aus, was der Rumpf im Gehen tut.
    const kT = manualHead ? (ruhig ? 0.35 : 0.05) : huelle() ? 0.09 : ruhig ? 0.65 : sitz && !leer ? 0.55 : 0.3;
    const gk = geste?.kopf, kopfZu = (i: number, z: number, t: number, d: number): number => (huelle() || kopie ? kopfF[i].zu(z, t, d) : kopfF[i].sanft(z, t, d));
    const ky = kopfZu(0, cur.yaw + (gk ? (gk[0] - cur.yaw) * gE : 0), kT, dt), kp = kopfZu(1, cur.pitch + (gk ? (gk[1] - cur.pitch) * gE : 0), kT, dt), kro = kopfZu(2, cur.roll, kT, dt);
    // Kein Mensch hält den Kopf still: ein leises Wandern, auch wenn er nirgends hinsieht. Leere im Sitzen tun es sehr langsam
    const lebt = kopie || regie ? 0 : huelle() ? (sitz ? 0.5 : 0) : manualHead ? 0.6 : 1, t2 = time * (huelle() ? 0.35 : 0.9) + eigen * 3;
    const lx = 0.03 * lebt * (Math.sin(t2) + 0.6 * Math.sin(t2 * 2.3 + 1)), ly = 0.035 * lebt * (Math.sin(t2 * 0.7 + 2) + 0.5 * Math.sin(t2 * 1.9)), lz = 0.028 * lebt * (Math.sin(t2 * 0.53 + 4) + 0.5 * Math.sin(t2 * 1.3 + 2));
    const n = winkelF[2], yaw = (steht && !leer ? clamp(ky - versatzR.x, -1.35, 1.35) : clamp(ky - versatzR.x, Math.min(-1.2, ky), Math.max(1.2, ky))) - spY - eul.y;
    nicken = Math.max(0, nicken - dt / 0.95);
    heben += ((leer && !amBoden && hang === null && pose !== 'verbergen' ? Math.max(hinhoeren, stille < 0.4 ? 1 : 0) : 0) - heben) * (1 - Math.exp(-dt / 0.7));
    // Wer redet, unterstreicht mit dem Kopf
    const nick = Math.sin((1 - nicken) * Math.PI * 3) * nicken * 0.16 + betont * (leer ? 0.05 : 0.085) - (stille < 0.3 ? 0.03 : 0);
    rig.neck.rotation.set(n[0].x * (1 - 0.5 * g) * (1 - 0.7 * heben) + atem * hub * 0.6 - schluchz * 0.6 + rn * 0.35 - bv * 0.5, yaw * 0.4 + ry * 0.4 - bd * 0.4, n[2].x * 0.5 - seite * 0.03 + rr * 0.35);
    rig.head.rotation.set(kp + zp + nick - 0.24 * heben - (bild.spine[0] - 0.03) * 0.6 * g + bild.kopf[0] * g, yaw * 0.6 + zy + ry * 0.6 - bd * 0.6, kro + zr + bild.kopf[2] * g + rr * 0.65);
    rig.head.rotation.x += rn * 0.65 - bv * 0.5 + lx; rig.head.rotation.y += ly; rig.head.rotation.z += lz;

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
    let traegt = 0;
    if (fuesse && ruhig && g < 0.02 && stand > 0.99) {
      lageK.x = ort.x + versatzX.x; lageK.z = ort.z + versatzZ.x; lageK.gier = gier + versatzR.x; lageK.ziel = gier; lageK.scale = root.scale.y || 1;
      traegt = fuesse.update(dt, [zielL, zielR], lageK, [iL, iR]);
    } else fuesse?.loese();
    traegtF.sanft(traegt, 0.3, dt);
    const hl = winkelF[5], hr = winkelF[6];
    if (stand > 0.001) {
      beinStellen(massL, becken, dreh, iL, beinL); beinStellen(massR, becken, dreh, iR, beinR);
      beinSetzen(beinL, rig.hipL, rig.kneeL, rig.footL); beinSetzen(beinR, rig.hipR, rig.kneeR, rig.footR);
    }
    if (stand < 0.999) {
      const bp = winkelF[0][0].x;
      const wippt = sitz ? sitz.wippen * 0.045 : 0;
      for (const [hf, knie, hip, kn, fu, auf] of [[hl, knickF[2].x, rig.hipL, rig.kneeL, rig.footL, 0], [hr, knickF[3].x, rig.hipR, rig.kneeR, rig.footR, wippt]] as const) {
        qa.setFromEuler(eul.set(hf[0].x - auf, hf[1].x, hf[2].x, 'XYZ')); hip.quaternion.slerp(qa, 1 - stand);
        qa.setFromEuler(eul.set(knie + auf, 0, 0)); kn.quaternion.slerp(qa, 1 - stand);
        qa.setFromEuler(eul.set(freierFuss(bp, hf[0].x, knie) + auf * 5, 0, 0)); fu.quaternion.slerp(qa, 1 - stand);
      }
    }

    // Hände, die ein Ziel haben
    greifen(dt);
    if (haende) for (const h of haende) h.update(dt, time, re?.zittern ?? 0, spielerOrt, figur.form);

    // Lage des ganzen Körpers im Raum der Requisite
    const cw = Math.cos(gier - wende_.ist), sw = Math.sin(gier - wende_.ist);
    body.position.set((versatzX.x * cw - versatzZ.x * sw) * k, 0, (versatzX.x * sw + versatzZ.x * cw) * k);
    body.rotation.set(0, versatzR.x + wende_.ist, hang !== null ? Math.PI : 0);
    if (hang !== null) body.position.y = hang * k + (amBoden ? messen(pose).min : 0); // kopfüber ist der tiefste Punkt der höchste
    if (dauer > 0 && !seen) dauer = Math.min(dauer, 0.12);
    gesicht(dt, nah);
  };

  /** Steht herum und wartet: Dann hat er Hände, die irgendwo hingehören. */
  const wartet = (): boolean => !!steht && !leer && STEHEND.has(pose) && hang === null;
  let lageWar = 0;
  /** Was die Hände gerade halten sollen: das Schauspiel, eine kleine Handlung oder die Auflage im Sitzen und Stehen. */
  const greifen = (dt: number): void => {
    const sitzt = sitz && pose === 'sitzen' ? sitz : null, stand = wartet() ? steht : null;
    if (!sitzt && !stand) {
      if (steht && haende) for (const h of haende) if (h.griff !== null && !regie) h.nimm(null, leer ? 0.05 : 0.4);
      return;
    }
    const geht = tempo > 0.35 && !!stand;
    const frei_ = !regie && !geste && stille > 0.6 && armL === 0 && armR === 0 && hang === null && !geht;
    if (stand) {
      const neues = stand.update(dt, !frei_ || face !== null || zeigt.rest > -0.8, blick.spieler);
      if (stand.lage !== lageWar) { lageWar = stand.lage; dauer = 0; zieleSetzen(); }
      if (neues) { zeigt.L = zeigt.R = null; zeigt[neues.links ?? rnd() < 0.3 ? 'L' : 'R'] = neues.griff; zeigt.rest = neues.dauer + 1.1; if (neues.griff === 'uhr') { blickF.an = false; blickF.in = 2.4; schau(0.15, 0.5, false); } }
    } else if (sitzt) {
      const neues = sitzt.update(dt, huelle(), !frei_ || face !== null || zeigt.rest > -0.8);
      if (neues) { zeigt.L = zeigt.R = null; zeigt[neues.links ?? rnd() < 0.3 ? 'L' : 'R'] = neues.griff; zeigt.rest = neues.dauer + 1.1; if (neues.griff === 'uhr') { blickF.an = false; blickF.in = 2.4; schau(0.15, 0.5, false); } }
    }
    if ((zeigt.rest -= dt) <= 0 || !frei_) zeigt.L = zeigt.R = null;
    const erste = !haende, ruhe = (sitzt ?? stand)!;
    haende ??= [createHand(rig, true), createHand(rig, false)];
    for (const [i, seite] of (['L', 'R'] as const).entries()) {
      const vonRegie = i ? regie?.rechts : regie?.links, bewegt = (i ? armR : armL) !== 0 || !!geste?.arme[i ? 'shoulderR' : 'shoulderL'];
      const liegt = i ? ruhe.rechts : ruhe.links, haelt = !i && !!options.hat; // die Tasse bleibt auch beim Winken und Gehen in der Hand
      const soll = vonRegie ?? (bewegt && !haelt ? null : zeigt[seite] ?? (geht && !haelt ? null : liegt)), h = haende[i];
      if (h.griff !== soll) h.nimm(soll, erste ? 0 : vonRegie ? regieT : huelle() ? 1.5 : bewegt ? 0.6 : 1.15);
      const meine = sitzt?.hand === seite && !zeigt[seite];
      h.tippen = meine ? sitzt.tippen : 0; h.reiben = meine ? sitzt.reiben : 0; h.lang = leer || kopie;
    }
  };
  /** Wechselt zwischen heilem Gast und leerer Hülle. */
  const kippe = (zu: boolean): void => {
    leer = zu;
    if (!sheet) (root.userData.schild as Mesh).visible = zu && !ohneSchild(wer);
    root.scale.setScalar(groesse * (huelle() ? GROESSER : 1));
    figur.setze(formName(wer, leer), root.userData.schildLage as () => void);
    massL = beinMass(figur.ruhe, true); massR = beinMass(figur.ruhe, false);
    if (!fixedPose) pose = frei()[Math.floor(rnd() * frei().length)];
    if (!manualHead) { cur.roll = huelle() ? 0.4 * (rnd() - 0.5) : 0; cur.pitch = huelle() ? 0.12 : 0; }
    geste = null; gewicht = 0; mimik.laecheln = 0; lid = lidBlick = 0; angestarrt = 0; gehF.setze(0);
    if (!sheet) nimm(pose, 0);
  };
  /** Hände gehen beim Reden mit, aber nur bei Menschen. Die Kopie lernt es, sobald sie ganz ist. */
  const reden = (dt: number): void => {
    if (stille > 0.2 || geste || sit || BODEN.has(pose) || ARME_FEST.has(pose) || tempo > 0.1 || (leer && !(kopie && kopieStand.prozent >= KOPIE_GANZ))) return;
    if ((redeIn -= dt) <= 0 && betont > 0.5) { redeIn = 0.8 + rnd() * 2.2; zeige(['rede1', 'rede2', 'rede3', 'rede1'][Math.floor(rnd() * 4)]); }
  };
  const zeige = (name: string, zeit?: number): void => { const g = GESTEN[name]; geste = g ? (zeit ? { ...g, dauer: zeit } : g) : null; gesteT = 0; };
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
    setGeste(name, zeit) { zeige(name, zeit); },
    setSpiel(r, sek = 0.8) {
      if (r && !haende && (r.links || r.rechts) && !sheet) haende = [createHand(rig, true), createHand(rig, false)];
      if (haende && !(sitz && pose === 'sitzen')) { if (haende[0].griff !== (r?.links ?? null)) haende[0].nimm(r?.links ?? null, sek); if (haende[1].griff !== (r?.rechts ?? null)) haende[1].nimm(r?.rechts ?? null, sek); }
      if (!r && regie?.blick) blickF.in = 0.4;
      regie = r; regieT = sek;
    },
    lippen(text, u, pegel) {
      if (text !== zeile || !folge.length) { zeile = text; folge = text === null ? IRGENDWAS : mundfolge(text); redeIn = 0.3 + rnd() * 0.6; }
      stille = 0; wort = clamp(pegel, 0, 1);
      mundBei(folge, u, soll);
    },
    get eyesOpen() { return eyesOpen; },
    get leer() { return leer; },
    setHead(yaw, pitch, roll) { manualHead = true; cur.yaw = yaw; cur.pitch = pitch; cur.roll = roll; },
    releaseHead() { manualHead = false; },
    setInteresse(b) { interesse = b; if (b && !manualHead && !blickF.an) { schau(b[0], b[1], false); cur.yaw = b[0]; cur.pitch = b[1]; if (neu) kopfZiel(); } },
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
      wende_.ist = wende_.ziel;
      gier = root.rotation.y + (eltern?.rotation.y ?? 0) + wende_.ist;
      headPos.copy(ort); headPos.x += versatzX.x; headPos.z += versatzZ.x; headPos.y += (sit ? 1.2 : 1.6) * root.scale.y;
      toHead.copy(headPos).sub(sense.camPos);
      const dist = toHead.length();
      figur.entfernung(dist);
      if (dist > 30 || !root.visible) { nachbarn.delete(ich); return; }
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
      const eye = (figur.form?.kopf.eye ?? 1.6) - (sit ? 0.4 : 0); // Kleine sehen auf
      const zurSeite = Math.atan2(local.x, local.z);
      wenden(dt, dist, zurSeite);
      want.yaw = clamp(wrap(zurSeite - wende_.ist), -2.0, 2.0);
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
        versatzX.x -= dx; versatzZ.x -= dz; versatzR.schiebe(wrap(versatzR.x - da) - versatzR.x);
        // Der Kopf bleibt, wo er hinsieht, auch wenn der Körper eine neue Richtung bekommt
        if (steht && !leer && da !== 0) { kopfF[0].schiebe(-da); if (!manualHead) cur.yaw -= da; }
        if (sprung > 0 && Math.hypot(versatzX.x, versatzZ.x) > SPRUNG) { versatzX.setze(0); versatzZ.setze(0); versatzR.setze(0); }
        if (Math.abs(da) > 0.02) drehT = 0.85 + 0.4 * Math.min(2.4, Math.abs(versatzR.x));
      } else if (neu || sprung > 0 || da !== 0) {
        for (const f of [versatzX, versatzZ, versatzR]) f.setze(0);
        fuesse?.loese();
        gehF.setze(0); bewF.setze(0); tempo = 0;
        if (Number.isFinite(sprung) && moved && !fixedPose) {
          const wahl = frei();
          nimm(dist < 2.2 && huelle() ? 'greifen' : wahl[Math.floor(rnd() * wahl.length)], 0);
        }
        if (!manualHead && moved && L > 0.05) { cur.yaw = want.yaw; cur.pitch = want.pitch; cur.roll = huelle() ? (rnd() - 0.5) * 0.9 : 0; kopfZiel(); }
      }

      if (seen) {
        unseen = 0;
        angestarrt = dist < 6 ? angestarrt + dt : 0;
        if (huelle() && !manualHead) {
          // Unmerklich langsam nachdrehen
          const rate = (0.012 + 0.05 * L) * dt;
          cur.yaw += clamp(want.yaw - cur.yaw, -rate, rate);
          cur.pitch += clamp(want.pitch - cur.pitch, -rate * 0.5, rate * 0.5);
          if (zuck.stufen <= 0 && dist < 9 && rnd() < L * L * 0.07 * dt) zucken();
        }
      } else {
        unseen += dt; angestarrt = 0;
        stepIn -= dt;
        if (huelle() && stepIn <= 0 && L > 0.05) {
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
      if (kopie && leer) { nachmachen(dt, sense, dist, seen); lidschlag(dt); }
      belebt = L;
      // Hört, wie der Spieler spricht: die Gäste sehen her, die Leeren drehen sich schneller nach und sprechen lautlos mit
      const laut = clamp(sense.stimme ?? 0, 0, 1);
      for (gehoertT += dt * 60; gehoertT >= 1; gehoertT--) { gehoert.copyWithin(1, 0); gehoert[0] = laut; }
      hinhoeren += ((laut > 0.1 && dist < 7 ? 1 : 0) - hinhoeren) * (1 - Math.exp(-dt / (laut > 0.1 ? 0.25 : 1.2)));
      if (huelle() && !manualHead && hinhoeren > 0.3 && dist < 7) { const rate = 0.55 * hinhoeren * L * dt; cur.yaw += clamp(want.yaw - cur.yaw, -rate, rate); cur.pitch += clamp(want.pitch - cur.pitch, -rate, rate); }
      ich.ort.copy(headPos); ich.t = time; ich.heil = !leer; nachbarn.add(ich);
      if (leer) { blick.spieler = true; blick.nachbar = null; } else gast(dt, dist, seen, time);
      reden(dt);
      sah = seen; neu = false;

      if (haende) { rig.spine.updateWorldMatrix(true, false); rig.spine.worldToLocal(spielerOrt.copy(sense.camPos)); }
      if (dt > 0) { rechne(Math.min(dt, 0.1), time, L, dist, seen); if (!sheet) augen(Math.min(dt, 0.1), sense.camPos); }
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

  /** Lidschlag: schnell zu, langsamer auf, manchmal zwei hintereinander. Wer redet, blinzelt öfter. */
  function lidschlag(dt: number): void {
    if ((lidIn -= dt) <= 0) { lidT = 0; lidIn = rnd() < 0.15 ? 0.34 : (1.8 + rnd() * 4.5) * (stille < 1 ? 0.6 : 1); }
    lidT += dt;
    lid = lidT < 0.07 ? weich(lidT / 0.07) : lidT < 0.1 ? 1 : 1 - weich((lidT - 0.1) / 0.17);
  }

  /**
   * Die Kopie lernt vom Blick des Spielers: Sieht er zur Seite oder zu Boden, tut sie es ihm nach wie ein Spiegel, der zu langsam ist.
   * Solange sie weiß wie Papier ist, steht sie mit geschlossenen Augen da. Erst wer sie ansieht, weckt sie: Die Lider zittern, dann reißt sie die Augen auf
   * und blinzelt nicht mehr. Je länger man sie ansieht, desto breiter lächelt sie und desto weiter kippt ihr Kopf.
   */
  function nachmachen(dt: number, sense: GestaltSense, dist: number, seen: boolean): void {
    const d = sense.camDir, zurSeite = wrap(Math.atan2(d.x, d.z) - Math.atan2(toHead.x, toHead.z)), hoch = Math.asin(clamp(d.y, -1, 1)) - Math.asin(clamp(toHead.y, -1, 1));
    for (macht.t += dt * 60; macht.t >= 1; macht.t--) { nachY.copyWithin(1, 0); nachP.copyWithin(1, 0); nachY[0] = clamp(-zurSeite, -0.75, 0.75); nachP[0] = clamp(-hoch, -0.45, 0.5); }
    const nah = dist < 9 ? 1 : 0, still = 0.09; // kleine Zuckungen der Maus macht sie nicht nach
    const y = nachY[NACH - 1], p = nachP[NACH - 1];
    macht.y = Math.sign(y) * Math.max(0, Math.abs(y) - still) * nah; macht.p = Math.sign(p) * Math.max(0, Math.abs(p) - still) * nah;
    if (!manualHead) { cur.yaw = clamp(want.yaw, -1.25, 1.25) + macht.y; cur.pitch = want.pitch * 0.8 + macht.p + (!leer || zubehoer?.ganz ? 0 : 0.11 * weich((angestarrt - 1.2) / 3)); // das Kinn sinkt, sie sieht unter den Brauen hervor
      cur.roll = -macht.y * 0.16 + (!leer || zubehoer?.ganz ? 0 : 0.42 * weich((angestarrt - 3) / 7)); }
    const lider = zubehoer?.lider;
    gesehen = clamp(gesehen + (seen && dist < 9 ? dt : -dt * 0.35), 0, 2.6);
    const auf = lider === 'blind' ? 0 : lider === 'auf' || eyesOpen || pose === 'packen' || pose === 'greifen' || stille < 0.3 ? 1 : gesehen > 1.9 ? 1 : gesehen > 0.9 ? 0.1 + 0.08 * Math.sin(finger * 23) * Math.sin(finger * 7) : 0;
    wach += (auf - wach) * (1 - Math.exp(-dt / (auf > 0.5 ? 0.05 : 0.12)));
  }

  /** Blick aus dem Schauspiel: Die Augen springen, der Kopf kommt nach, bei kleinen Wegen nur halb. */
  function fuehren(dt: number, ziel: NonNullable<Regung['blick']>): void {
    let y = want.yaw, p = want.pitch;
    if (ziel === 'hand') {
      rig.handR.getWorldPosition(local);
      y = clamp(wrap(Math.atan2(local.x - headPos.x, local.z - headPos.z) - gier), -0.8, 0.8); p = clamp(Math.atan2(headPos.y - 0.06 - local.y, Math.hypot(local.x - headPos.x, local.z - headPos.z)), -0.2, 0.75);
    } else if (ziel !== 'spieler') { y = ziel[0] * GRAD; p = ziel[1] * GRAD; }
    const art = String(ziel);
    if (art !== blickWar.art) { blickWar.art = art; schau(y, p, ziel === 'spieler'); blickF.an = ziel === 'spieler'; }
    if (ziel === 'hand') { blick.yaw = y; blick.pitch = p; }
    if (manualHead || (blick.kopfIn -= dt) > 0) return;
    const k = ziel === 'spieler' ? 0.92 : ziel === 'hand' ? 0.8 : 0.6;
    cur.yaw = clamp(y, -1.25, 1.25) * k; cur.pitch = p * k; cur.roll = 0;
  }

  /**
   * Steht der Spieler eine Weile dicht hinter oder neben einem Gast, dreht der sich zu ihm um, und nach ein paar Sekunden wieder weg.
   * Führt jemand den Kopf, gilt nur die Richtung der Requisite.
   */
  function wenden(dt: number, dist: number, zurSeite: number): void {
    const w = wende_;
    w.pause -= dt;
    if (!steht || leer || manualHead || fixedPose === 'hoeflich' && interesse === null) { w.ziel = 0; w.nah = 0; return; }
    w.nah = dist < 2.3 ? w.nah + dt : 0;
    if (w.ziel === 0) {
      if (w.pause <= 0 && w.nah > 0.5 && Math.abs(zurSeite) > 0.75 && tempo < 0.2) {
        w.ziel = Math.sign(zurSeite) * Math.max(0.3, Math.abs(zurSeite) - 0.7); w.bis = 4.5 + rnd() * 3; // halb umgedreht, den Rest macht der Kopf
        blickF.in = 0; gegruesst = false;
      }
    } else if ((w.bis -= dt) <= 0 || dist > 4) { w.ziel = 0; w.pause = 9 + rnd() * 9; blickF.an = true; blickF.in = 0; }
  }

  /** Was ein gewöhnlicher Gast tut, während er wartet. */
  function gast(dt: number, dist: number, seen: boolean, time: number): void {
    lidschlag(dt);
    // Auch wer an nichts Besonderes denkt, hat nicht immer dasselbe Gesicht
    if ((laune.in -= dt) <= 0) { laune.in = 1.5 + rnd() * 4.5; laune.laecheln = rnd() < 0.4 ? 0 : (rnd() - 0.55) * 0.4; laune.brauen = rnd() < 0.65 ? 0 : 0.15 + rnd() * 0.3; }
    if (regie?.blick) { fuehren(dt, regie.blick); return; }
    blickWar.art = '';
    // Blick: sieht den Spieler an, wenn er nah ist, und dann wieder woandershin, zu einem Nachbarn oder ins Leere
    const kann = dist < 5 && Math.abs(want.yaw) < 1.25;
    if (!blickF.an && kann && !manualHead && ((hinhoeren > 0.5 && dist < 5) || stille < 0.2)) { blickF.in = 0; staunen = Math.max(staunen, 0.7); }
    if ((blickF.in -= dt) <= 0) {
      blickF.an = kann && (!blickF.an || (hinhoeren > 0.4 && !manualHead) || (stille < 0.2 && rnd() < 0.7));
      // Wer etwas vorhat, blickt nur kurz auf
      blickF.in = blickF.an ? (interesse && wende_.ziel === 0 ? 1.4 + rnd() * 1.4 : 2 + rnd() * 3) : interesse ? 3 + rnd() * 5 : 1.2 + rnd() * 3;
      if (blickF.an) schau(want.yaw, want.pitch, true);
      else {
        let n: Nachbar | null = null;
        // Wer redet, sieht beim Nachdenken nur kurz weg
        if (stille > 0.5 && !steht?.liest && rnd() < (interesse ? 0.2 : 0.55)) { let best = 3.4; for (const x of nachbarn) if (x !== ich && x.heil && time - x.t < 0.5) { const d = x.ort.distanceTo(headPos); if (d < best && Math.abs(wrap(Math.atan2(x.ort.x - headPos.x, x.ort.z - headPos.z) - gier)) < 1.35) { best = d; n = x; } } }
        if (n) { schauZu(n); if (!manualHead) n.angesehen(ich); }
        else if (sit && stille > 0.5 && rnd() < 0.4) { const unten = rnd() < 0.7; blickF.in = 1.5 + rnd() * 2.5; schau((rnd() - 0.5) * (unten ? 0.3 : 0.9), unten ? 0.42 + rnd() * 0.14 : -0.28, false); } // auf die eigenen Hände oder an die Decke
        else if (interesse && stille > 0.5 && (steht?.liest || rnd() < 0.72)) { blickF.in = Math.min(blickF.in, 1.5 + rnd() * 2.5); schau(interesse[0] - wende_.ziel + (rnd() - 0.5) * (steht?.liest ? 0.12 : 0.34), interesse[1] + (rnd() - 0.5) * 0.16, false); }
        else { if (stille < 0.5) blickF.in = 0.5 + rnd() * 0.6; schau((rnd() - 0.5) * (stille < 0.5 ? 0.7 : 1.5), (rnd() - 0.35) * 0.26, false); }
      }
    }
    if (manualHead) { if (!kann) blick.spieler = false; return; }
    // Der Kopf kommt nach den Augen. Kleine Wege machen die Augen fast allein
    if ((blick.kopfIn -= dt) <= 0) {
      const y = blickF.an ? clamp(want.yaw, -1.25, 1.25) : blick.yaw, p = blickF.an ? want.pitch * 0.8 : blick.pitch, weg = y - cur.yaw;
      const k = blickF.an ? 0.92 : clamp(Math.abs(weg) * 1.6, 0.45, 0.85);
      if (blickF.an || blickF.yaw !== y) { cur.yaw += weg * k; cur.pitch += (p - cur.pitch) * k; cur.roll = blickF.an ? 0.05 * Math.sin(eigen) + 0.05 * hinhoeren * Math.sign(Math.sin(eigen)) : 0.03 * Math.sin(eigen + y * 5) + (sit ? (rnd() - 0.5) * 0.22 : 0); }
      blickF.yaw = y;
    }
    // Gruß, einmal, wenn man herankommt: Brauen hoch, Lächeln, Nicken oder Winken
    if (!gegruesst && seen && blickF.an && dist < 3.6) { gegruesst = true; staunen = 1; freude = 1; if (steht && zeigt.rest <= 0 && rnd() < 0.35) { zeigt.L = null; zeigt.R = 'winken'; zeigt.rest = 2.6; } else if (rnd() < 0.45 && !steht && !fixedPose) zeige('winken'); else nicken = 1; }
    if (!steht && !geste && !fixedPose && tempo < 0.1 && stille > 1 && (gesteIn -= dt) <= 0) {
      const wahl = ['uhr', 'kragen', 'kinn'];
      zeige(wahl[Math.floor(rnd() * wahl.length)]);
    }
  }
}
