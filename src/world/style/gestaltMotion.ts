import { Vector3, type Group, type Mesh } from 'three';
import { applyPose, groundGestalt, hangGestalt, HEILE_POSES, POSES, sheetGeometry, STANDING_POSES, type GestaltRig } from './gestalten';
import { GESICHTER, type Figur, type FigurName } from './figur';

/**
 * Wie sich die Figuren bewegen. Grundsatz: Man sieht sie nie gehen.
 *  - Solange der Spieler hinsieht, stehen sie still. Nur der Kopf dreht sich so langsam nach, dass man es erst merkt, wenn er einen ansieht.
 *  - Sieht der Spieler weg, wechseln sie ruckartig die Haltung und drehen den Kopf zu ihm. Schaut er zurück, stehen sie anders da.
 *  - Blinzelt er oder schließt die Augen, reißen sie die Augen auf und grinsen. Einen Moment nach dem Blinzeln sieht man es noch.
 *  - Vor dem Kippen sind sie `heil`: gewöhnliche Leute, die freundlich dastehen. Leer werden sie nur, wenn niemand hinsieht.
 *  - Selten ein kurzes Zucken des Kopfes, wie ein Bildfehler im Band.
 * Alles hängt an `liveliness` (0 Musterfigur am Anfang, 1 dunkles Haus), die Welt gibt dafür den Verfall herein.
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
  /** Feste Haltung setzen oder mit `null` wieder frei wechseln lassen. */
  setPose(name: string | null): void;
  /** Gesicht erzwingen: Augen zu, aufgerissene Augen mit Grinsen, aufgerissener Mund. `null` gibt es wieder frei. */
  setFace(face: GestaltFace | null): void;
  /** Kopfüber unter der Decke hängen (Höhe in Metern über dem Boden) oder mit `null` wieder auf dem Boden stehen. */
  setHang(height: number | null): void;
  readonly eyesOpen: boolean;
  /** Schon gekippt? */
  readonly leer: boolean;
}

const local = new Vector3();
const headPos = new Vector3();
const toHead = new Vector3();
const lastPos = new Vector3();
/** So viel größer sind sie, wenn sie leer sind. */
const GROESSER = 1.07;
const UNHEIMLICH = new Set(['packen', 'kauern', 'kriechen', 'kriechen2', 'spaehen', 'spaehen2', 'verbergen']);
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));

export function createGestaltMotion(root: Group, options: { seed?: number; sit?: boolean } = {}): GestaltMotion {
  const rig = root.userData.rig as GestaltRig;
  const figur = root.userData.figur as Figur;
  const wer = root.userData.wer as string;
  const sheet = root.userData.sheet as Mesh | undefined;
  const sit = options.sit ?? false;
  let s = Math.floor((options.seed ?? Math.random()) * 2147483000) + 1;
  const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };

  let manualHead = false;
  let fixedPose: string | null = sit ? 'sitzen' : null;
  let leer = figur.name.endsWith('_leer');
  const groesse = root.scale.y / (leer ? GROESSER : 1);
  const frei = (): readonly string[] => (leer ? STANDING_POSES : HEILE_POSES);
  let pose = sit ? 'sitzen' : leer ? 'schief' : HEILE_POSES[Math.floor(rnd() * HEILE_POSES.length)];
  let kippIn = 0, neu = true, zuletzt = 0;
  const mimik = { zu: 0, offen: 0, laecheln: 0, schrei: 0 };
  let armL = 0, armR = 0;
  let face: GestaltFace | null = null;
  let hang: number | null = null;
  // Kopf: Ziel und aktueller Stand (Gier, Nicken, Rollen)
  const cur = { yaw: 0, pitch: leer ? 0.15 : 0, roll: leer ? 0.3 * (rnd() - 0.5) : 0 };
  const want = { yaw: 0, pitch: 0, roll: cur.roll };
  let unseen = 0, stepIn = 0.4 + rnd() * 0.6;
  let openHold = 0, eyesOpen = false;
  let twitch = 0, twitchStep = 0;
  let sheetLook = 0.25, sheetStep = 0;
  const prev = new Vector3(NaN, 0, 0);

  const applyBody = (): void => {
    if (sheet) return; // unter dem Laken bleibt der Körper gerade, nur das Gesicht im Stoff bewegt sich
    const p = POSES[pose] ?? POSES.schief;
    applyPose(rig, p);
    rig.shoulderL.rotation.x += -armL;
    rig.shoulderR.rotation.x += -armR;
    if (hang !== null) hangGestalt(root, hang);
    else groundGestalt(root);
  };
  /** Finger: heil locker, leer gespreizt und gekrümmt, beim Greifen gestreckt. */
  const applyHands = (): void => {
    const k = !leer ? 0.16 : pose === 'packen' || pose === 'greifen' ? -0.22 : 0.34;
    for (const [side, m] of [['L', 1], ['R', -1]] as const) {
      rig[`finger${side}`].rotation.z = m * k;
      rig[`tip${side}`].rotation.z = m * (leer ? 0.55 : k * 1.4);
      rig[`hand${side}`].rotation.x = pose === 'verbergen' ? 0 : leer ? -0.18 : 0;
    }
  };
  const applyHead = (jx = 0, jy = 0, jz = 0): void => {
    if (sheet) return;
    // Der Hals trägt einen Teil der Drehung, damit der Kopf weiter herumkommt, als ein Hals es sollte.
    const neck = POSES[pose]?.neck ?? [0, 0, 0];
    const spineYaw = POSES[pose]?.spine?.[1] ?? 0;
    const yaw = cur.yaw - spineYaw;
    rig.neck.rotation.set(neck[0], yaw * 0.4, neck[2] * 0.5);
    rig.head.rotation.set(cur.pitch + jx, yaw * 0.6 + jy, cur.roll + jz);
  };
  const zeigeGesicht = (): void => {
    const f = face ?? (leer ? (eyesOpen ? 'offen' : null) : null);
    mimik.zu = f === 'zu' ? 1 : 0;
    mimik.offen = f === 'offen' ? 1 : 0;
    mimik.laecheln = f === 'offen' ? 1 : f === null && !leer ? 0.55 : 0;
    mimik.schrei = f === 'schrei' ? 1 : 0;
    for (const g of GESICHTER) figur.gesichtsform(g, mimik[g]);
  };
  /** Wechselt zwischen heilem Gast und leerer Hülle. */
  const kippe = (zu: boolean): void => {
    leer = zu;
    if (!sheet) (root.userData.schild as Mesh).visible = zu;
    root.scale.setScalar(groesse * (leer ? GROESSER : 1));
    if (!fixedPose) pose = leer ? STANDING_POSES[Math.floor(rnd() * STANDING_POSES.length)] : HEILE_POSES[Math.floor(rnd() * HEILE_POSES.length)];
    if (!manualHead) { cur.roll = leer ? 0.4 * (rnd() - 0.5) : 0; cur.pitch = leer ? 0.12 : 0; }
    figur.setze((leer ? `${wer}_leer` : wer) as FigurName);
    applyBody(); applyHands(); applyHead(); zeigeGesicht();
  };
  applyBody(); applyHands(); applyHead(); zeigeGesicht();

  return {
    setFace(f) { face = f; zeigeGesicht(); },
    setHang(h) { if (h === hang) return; hang = h; applyBody(); applyHead(); },
    get eyesOpen() { return eyesOpen; },
    get leer() { return leer; },
    setHead(yaw, pitch, roll) { manualHead = true; cur.yaw = yaw; cur.pitch = pitch; cur.roll = roll; applyHead(); },
    releaseHead() { manualHead = false; },
    setArms(left, right) { if (left === armL && right === armR) return; armL = left; armR = right; applyBody(); applyHead(); },
    setPose(name) { fixedPose = name; if (name && name !== pose) { pose = name; applyBody(); applyHands(); applyHead(); } },
    update(dt, time, sense) {
      const L = clamp(sense.liveliness, 0, 1);
      root.getWorldPosition(lastPos);
      headPos.copy(lastPos); headPos.y += (sit ? 1.2 : 1.6) * root.scale.y;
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
      const soll = UNHEIMLICH.has(pose) || hang !== null || face === 'schrei' || (leer ? L > 0.3 : L > 0.4);
      if (soll !== leer) {
        kippIn += dt;
        if (neu || !seen || dist > 14 || kippIn > 9) { kippe(soll); kippIn = 0; if (seen && !neu) twitch = 0.3; }
      } else kippIn = 0;
      neu = false;

      // Augen
      if (sense.eyesClosed) openHold = 0.16 + rnd() * 0.22;
      else openHold -= dt;
      const open = L > 0.3 && (sense.eyesClosed || openHold > 0);
      if (open !== eyesOpen) { eyesOpen = open; zeigeGesicht(); }

      // Wohin der Kopf will: zum Spieler
      local.copy(sense.camPos);
      root.worldToLocal(local);
      const eye = sit ? 1.2 : 1.6;
      want.yaw = clamp(Math.atan2(local.x, local.z), -2.0, 2.0);
      want.pitch = clamp(-Math.atan2(local.y - eye, Math.hypot(local.x, local.z)), -0.5, 0.6);

      // Wurde die Figur versetzt (Regie, Blinzel-Raum), steht sie sofort anders da.
      const moved = Number.isFinite(prev.x) && prev.distanceToSquared(lastPos) > 0.0025;
      prev.copy(lastPos);

      let changed = false;
      if (moved && !fixedPose) {
        const near = dist < 2.2;
        const wahl = frei();
        pose = near && leer ? 'greifen' : leer && rnd() < 0.55 ? 'schritt' : wahl[Math.floor(rnd() * wahl.length)];
        applyBody(); applyHands();
        if (!manualHead) { cur.yaw = want.yaw; cur.pitch = want.pitch; cur.roll = leer ? (rnd() - 0.5) * 0.9 : 0; }
        changed = true;
      }

      if (seen) {
        unseen = 0;
        if (!manualHead && L > 0.05) {
          // Unmerklich langsam nachdrehen
          const rate = (0.012 + 0.05 * L) * dt;
          cur.yaw += clamp(want.yaw - cur.yaw, -rate, rate);
          cur.pitch += clamp(want.pitch - cur.pitch, -rate * 0.5, rate * 0.5);
          changed = true;
          // Zucken: ein paar Bilder lang reißt der Kopf hin und her
          if (twitch <= 0 && dist < 9 && rnd() < L * L * 0.07 * dt) twitch = 0.1 + rnd() * 0.16;
        }
      } else {
        unseen += dt;
        stepIn -= dt;
        if (stepIn <= 0 && L > 0.05) {
          stepIn = 0.5 + rnd() * (2.2 - 1.4 * L);
          if (!manualHead) {
            // Kopf springt ein Stück weiter zum Spieler, nie fließend
            const k = 0.35 + rnd() * 0.65;
            cur.yaw += (want.yaw - cur.yaw) * k;
            cur.pitch += (want.pitch - cur.pitch) * k;
            if (leer && rnd() < 0.5) cur.roll = (rnd() - 0.5) * (0.3 + 0.7 * L);
            changed = true;
          }
          if (!fixedPose && unseen > 1.2 && rnd() < 0.2 + 0.4 * L) {
            const wahl = frei().filter((n) => n !== pose);
            pose = wahl[Math.floor(rnd() * wahl.length)];
            applyBody(); applyHands();
            changed = true;
          }
        }
      }

      if (twitch > 0 && !manualHead) {
        twitch -= dt;
        twitchStep -= dt;
        if (twitchStep <= 0) {
          twitchStep = 1 / 14;
          const a = twitch > 0 ? 1 : 0;
          applyHead((rnd() - 0.5) * 0.5 * a, (rnd() - 0.5) * 0.9 * a, (rnd() - 0.5) * 0.7 * a);
        }
      } else if (changed) applyHead();

      // Laken: Gesicht dreht sich unter dem Stoff nach, der Stoff atmet am Mund
      if (sheet) {
        sheetStep -= dt;
        if (sheetStep <= 0 && dist < 12) {
          sheetStep = 1 / 8;
          const target = clamp(want.yaw, -1.2, 1.2);
          sheetLook += seen ? clamp(target - sheetLook, -0.004, 0.004) : (target - sheetLook) * 0.5;
          sheetGeometry(sheetLook, 0.5 + 0.5 * Math.sin(time * 1.1), 0.55 * L, sheet.geometry);
        }
      }
    },
  };
}
