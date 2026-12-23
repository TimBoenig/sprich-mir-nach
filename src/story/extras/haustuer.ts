/**
 * Die Haustür des Menschen, zu dem der Spieler nach Hause kommt (Ende A) oder bei dem seine Kopie klingelt (Ende B).
 * Eigene kleine Szene mit eigenem Licht, kein Raum im Haus: So bleibt die Zahl der Lichter in der Spielwelt gleich.
 * Die Tür liegt in der Ebene z = 0, draußen ist +z, drinnen −z. Sie geht nach innen auf, die Angel sitzt bei x = −0,48.
 */
import * as THREE from 'three';
import type { GameContext } from '@core';
import { createGestalt } from '../../world/style/gestalten';
import { createGestaltMotion } from '../../world/style/gestaltMotion';
import type { Zubehoer } from '../../world/style/zubehoer';
import { MirrorFace } from '../../world/game/mirrorFace';

type Make = (spec: Record<string, unknown>) => THREE.Material;
interface Stage { style?: { materials?: { make?: Make } } }

const W = 0.96, H = 2.08, ANGEL = -0.48, DICK = 0.055, WAND = 0.2;
const GLIEDER = 15, KETTE = 0.36, LAMPE = 11, DECKE = 2.4;

export interface Haustuer {
  readonly scene: THREE.Scene;
  /** Türblatt, 0 zu, in Grad nach innen. */
  auf(grad: number): void;
  /** Kette vorgelegt oder ausgehängt (dann baumelt sie am Blatt). */
  kette(vor: boolean): void;
  /** Licht im Hausflur, 0 bis 1. */
  licht(k: number): void;
  /** Wer dasteht: vor der Tür die Kopie, drinnen jemand, von dem man nur den Schatten sieht. Wer es ist, weiß nur der Spieler. */
  stelle(x: number, z: number, grad: number): void;
  readonly figur: ReturnType<typeof createGestaltMotion>;
  /** Kopie: true sieht aus wie jeder andere, false zeigt, was sie ist. */
  ganz(an: boolean): void;
  frame(t: number, dt: number): void;
  /** Vor dem Schnitt einmal übersetzen, sonst steht das Bild beim ersten Zeigen. */
  warm(): void;
  dispose(): void;
}

export function createHaustuer(ctx: GameContext, wer: 'kopie' | 'jemand'): Haustuer | null {
  const stoffe = (ctx.services.tryGet('worldStage' as never) as Stage | null)?.style?.materials;
  if (!stoffe?.make) return null;
  const mat: Make = (spec) => stoffe.make!(spec);
  const scene = new THREE.Scene();
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T): T => { owned.push(x); return x; };
  const box = (parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const o = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, d)), m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o);
    return o;
  };
  const holz = mat({ color: 'black', pattern: 'panel', patternColor: 'wood', patternInObjectSpace: true, roughness: 0.55, grime: 0.5 }), leiste = mat({ color: 'ink', roughness: 0.5, grime: 0.6 });
  const messing = mat({ color: 'sun', roughness: 0.3, metalness: 0.8, grime: 0.5 }), dunkel = mat({ color: 'black', roughness: 0.6, grime: 0 });
  const putz = mat({ color: 'clay', roughness: 1, grime: 1 }), tapete = mat({ color: 'clay', pattern: 'stripes', patternColor: 'cream', patternScale: 0.24, grime: 0.4 });

  // Mauer mit Türöffnung: außen Putz, innen Tapete
  const innenZ = -WAND, oeffnung = W / 2 + 0.03;
  for (const [z, d, m] of [[-0.05, 0.1, putz], [innenZ + 0.05, 0.1, tapete]] as const) {
    for (const s of [-1, 1]) box(scene, 2.6, 3, d, m, s * (oeffnung + 1.3), 1.5, z);
    box(scene, oeffnung * 2, 3 - H - 0.04, d, m, 0, H + 0.04 + (3 - H - 0.04) / 2, z);
  }
  // Zarge innen und außen
  for (const z of [0.015, innenZ - 0.015]) {
    for (const s of [-1, 1]) box(scene, 0.09, H + 0.09, 0.04, leiste, s * (oeffnung + 0.03), (H + 0.09) / 2, z);
    box(scene, oeffnung * 2 + 0.15, 0.1, 0.04, leiste, 0, H + 0.08, z);
  }
  // Drinnen: Dielen, dunkle Fußleiste, Rückwand, Garderobe, Spiegel
  box(scene, 5.2, 0.1, 5, mat({ color: 'wood', pattern: 'planks', patternColor: 'black', roughness: 0.5, grime: 0.4 }), 0, -0.05, innenZ - 2.4);
  box(scene, 5.2, 0.1, 5, mat({ color: 'white', grime: 0.4 }), 0, 2.6, innenZ - 2.4);
  box(scene, 5.2, 3, 0.1, tapete, 0, 1.5, -3.4);
  for (const s of [-1, 1]) box(scene, 0.1, 3, 5, tapete, s * 1.35, 1.5, innenZ - 2.4);
  box(scene, 2.6, 0.17, 0.03, leiste, 0, 0.085, -3.34);
  for (const s of [-1, 1]) { box(scene, 0.03, 0.17, 3.2, leiste, s * 1.285, 0.085, innenZ - 1.6); box(scene, 0.75, 0.17, 0.03, leiste, s * 0.98, 0.085, innenZ - 0.015); }
  box(scene, 0.8, 0.12, 0.03, leiste, 0.1, 1.72, -3.33);
  for (const [i, farbe] of ['petrol', 'brown', 'coral'].entries()) {
    const x = -0.16 + i * 0.27;
    box(scene, 0.02, 0.02, 0.09, messing, x, 1.7, -3.28);
    const jacke = new THREE.Mesh(own(new THREE.CylinderGeometry(0.09, 0.135, 0.78 - i * 0.1, 10, 1)), mat({ color: farbe, roughness: 1, grime: 0.4 }));
    jacke.scale.z = 0.55; jacke.position.set(x, 1.32 + i * 0.05, -3.24); jacke.castShadow = true; scene.add(jacke);
  }
  for (const x of [-0.12, 0.02, 0.3, 0.42]) box(scene, 0.09, 0.07, 0.25, dunkel, x, 0.04, -3.15);
  // Draußen: Stufe, Briefkasten, Klingel, Hausnummer
  box(scene, 6, 0.1, 5, mat({ color: 'clay', pattern: 'tiles', patternColor: 'brown', patternScale: 0.5, grime: 1.2 }), 0, -0.17, 2.5);
  box(scene, 1.5, 0.12, 0.6, mat({ color: 'clay', grime: 1.2 }), 0, -0.06, 0.3);
  box(scene, 0.34, 0.26, 0.12, mat({ color: 'petrol', roughness: 0.5, grime: 0.8 }), -0.92, 1.12, 0.06); box(scene, 0.24, 0.02, 0.01, dunkel, -0.92, 1.18, 0.124);
  box(scene, 0.09, 0.16, 0.02, messing, 0.72, 1.24, 0.01); const knopf = new THREE.Mesh(own(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 14)), mat({ color: 'white', grime: 0 })); knopf.rotation.x = Math.PI / 2; knopf.position.set(0.72, 1.21, 0.028); scene.add(knopf);
  // Himmel hinter dem, der klingelt: Morgengrauen und eine ferne Laterne
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, '#0c1524'); v.addColorStop(0.55, '#26344a'); v.addColorStop(0.72, '#5a4a4c'); v.addColorStop(0.74, '#0b0d10'); v.addColorStop(1, '#08090b');
    g.fillStyle = v; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#0b0d11'; for (let i = 0; i < 9; i++) { const x = i * 31, h = 14 + ((i * 7) % 5) * 5; g.fillRect(x, 95 - h, 25, h); g.beginPath(); g.moveTo(x - 2, 95 - h); g.lineTo(x + 12, 85 - h); g.lineTo(x + 27, 95 - h); g.fill(); }
    for (const [x, y, r] of [[70, 62, 13], [176, 66, 10], [214, 70, 6]] as const) { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, 'rgba(255,205,130,.95)'); l.addColorStop(0.25, 'rgba(255,170,90,.45)'); l.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); }
  }
  const himmel = own(new THREE.CanvasTexture(c)); himmel.colorSpace = THREE.SRGBColorSpace;
  const fern = new THREE.Mesh(own(new THREE.PlaneGeometry(16, 8)), own(new THREE.MeshBasicMaterial({ map: himmel })));
  fern.rotation.y = Math.PI; fern.position.set(0, 1.4, 7); scene.add(fern);

  // Türblatt
  const blatt = new THREE.Group(); blatt.position.set(ANGEL, 0, innenZ + DICK / 2); scene.add(blatt);
  box(blatt, W, H, DICK, holz, W / 2, H / 2 + 0.005, 0);
  for (const s of [-1, 1]) {
    for (const [y, h] of [[0.5, 0.62], [1.52, 0.72]] as const) {
      // Kassetten: umlaufende Leisten
      for (const q of [-1, 1]) { box(blatt, 0.03, h, 0.012, leiste, W / 2 + q * 0.32, y, s * (DICK / 2 + 0.005)); box(blatt, 0.67, 0.03, 0.012, leiste, W / 2, y + (q * h) / 2, s * (DICK / 2 + 0.005)); }
    }
    box(blatt, 0.26, 0.07, 0.012, messing, W / 2, 0.98, s * (DICK / 2 + 0.006)); box(blatt, 0.21, 0.025, 0.014, dunkel, W / 2, 0.98, s * (DICK / 2 + 0.007));
    box(blatt, 0.045, 0.2, 0.01, messing, W - 0.075, 1.02, s * (DICK / 2 + 0.005)); box(blatt, 0.13, 0.022, 0.022, messing, W - 0.12, 1.06, s * (DICK / 2 + 0.045)); box(blatt, 0.02, 0.02, 0.05, messing, W - 0.07, 1.06, s * (DICK / 2 + 0.025));
  }
  // Spion
  const spion = new THREE.Mesh(own(new THREE.CylinderGeometry(0.014, 0.014, DICK + 0.02, 14)), messing); spion.rotation.x = Math.PI / 2; spion.position.set(W / 2, 1.58, 0); blatt.add(spion);

  // Kette: Schiene am Blatt, Platte an der Zarge
  box(blatt, 0.16, 0.035, 0.012, messing, W - 0.13, 1.3, -(DICK / 2 + 0.006));
  box(scene, 0.05, 0.05, 0.02, messing, oeffnung + 0.03, 1.32, innenZ - 0.045);
  const ring = own(new THREE.TorusGeometry(0.0115, 0.0031, 6, 14));
  const glieder = Array.from({ length: GLIEDER }, (_, i) => { const o = new THREE.Mesh(ring, messing); o.scale.x = 1.35; o.castShadow = true; o.userData.dreh = i % 2 ? Math.PI / 2 : 0; scene.add(o); return o; });
  let vor = false, winkel = 0, schwung = 0;
  const p = new THREE.Vector3(), q = new THREE.Vector3(oeffnung + 0.03, 1.32, innenZ - 0.06), a = new THREE.Vector3(), n = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), dreh = new THREE.Quaternion();
  const haengen = (time: number): void => {
    p.set(W - 0.19, 1.3, -(DICK / 2 + 0.015)); blatt.localToWorld(p);
    const ende = vor ? q : a.set(p.x + Math.sin(time * 7) * schwung * 0.08, p.y - KETTE, p.z);
    const weit = p.distanceTo(ende), sack = vor ? Math.sqrt(Math.max(0, KETTE * KETTE - weit * weit)) * 0.6 : 0;
    const stelle = (k: number, out: THREE.Vector3): THREE.Vector3 => { out.lerpVectors(p, ende, k); out.y -= sack * 4 * k * (1 - k); return out; };
    const p1 = new THREE.Vector3();
    glieder.forEach((o, i) => {
      const k = (i + 0.5) / GLIEDER;
      stelle(k, o.position); stelle(Math.min(1, k + 0.02), p1); n.subVectors(p1, o.position).normalize();
      o.quaternion.setFromUnitVectors(X, n).multiply(dreh.setFromAxisAngle(X, o.userData.dreh as number));
    });
  };

  // Licht: Flurlampe drinnen, ein Rest Morgen draußen
  const lampe = new THREE.SpotLight('#ffdcae', LAMPE, 9, 1.25, 0.7, 1.6);
  // Bei jemandem drinnen steht die Lampe neben der Tür und wirft den Schatten auf die Rückwand
  if (wer === 'kopie') { lampe.position.set(-0.55, 2.35, -3.0); lampe.target.position.set(0.1, 0.4, 0.6); } else { lampe.position.set(1.22, 1.35, -0.32); lampe.target.position.set(0.5, 1.15, -3.3); }
  lampe.castShadow = true; lampe.shadow.mapSize.set(1024, 1024); lampe.shadow.bias = -0.0006; lampe.shadow.camera.near = 0.2; lampe.shadow.radius = 4;
  const decke = new THREE.PointLight('#ffd9a6', DECKE, 6, 1.6); decke.position.set(0.3, 2.2, -1.3);
  const strasse = new THREE.PointLight('#8fb0e0', 7, 9, 1.4); strasse.position.set(-1.7, 2.7, 2.6);
  const rund = new THREE.HemisphereLight('#4a5f86', '#1a120c', 0.5);
  scene.add(lampe, lampe.target, decke, strasse, rund);

  const fig = createGestalt({ make: mat as never }, { wer: wer === 'kopie' ? 'kopie' : 'mutter', seed: 0.4, number: 417 });
  const halter = new THREE.Group(); halter.add(fig); scene.add(halter);
  const motion = createGestaltMotion(fig, { seed: 0.4, id: 'haustuer' }), zub = fig.userData.zubehoer as Zubehoer | undefined;
  const ganz = (an: boolean): void => { (zub?.api?.setGanz as unknown as ((an: boolean) => void) | undefined)?.(an); };
  ganz(true);
  const gesicht = wer === 'kopie' ? new MirrorFace(ctx, (map) => mat({ color: 'white', map, figur: true, opacity: 0.98, grime: 0, roughness: 0.82 })) : null;
  const sense = { camPos: new THREE.Vector3(), camDir: new THREE.Vector3(), eyesClosed: false, liveliness: wer === 'kopie' ? 0.28 : 0, stimme: 0 };

  const api: Haustuer = {
    scene, figur: motion, ganz,
    auf(grad) { schwung = Math.min(1, schwung + Math.abs(grad - winkel) * 0.05); winkel = grad; blatt.rotation.y = (grad * Math.PI) / 180; },
    kette(an) { vor = an; if (!an) schwung = 1; },
    licht(k) { lampe.intensity = LAMPE * k; decke.intensity = DECKE * k; },
    stelle(x, z, grad) { halter.position.set(x, 0, z); halter.rotation.y = (grad * Math.PI) / 180; },
    frame(t, dt) {
      schwung *= Math.exp(-dt * 1.4);
      blatt.updateMatrixWorld();
      haengen(t);
      const cam = ctx.render.camera;
      cam.getWorldPosition(sense.camPos); cam.getWorldDirection(sense.camDir);
      motion.update(dt, t, sense);
      zub?.update?.(dt, t, motion.leer, sense.camPos);
      gesicht?.update(dt, fig.userData.face as THREE.Object3D);
    },
    warm() {
      try { scene.updateMatrixWorld(true); void ctx.render.renderer.compileAsync(scene, ctx.render.camera).catch(() => { /* dann beim ersten Bild */ }); } catch (e) { console.warn('[story] Haustür', e); }
    },
    dispose() { gesicht?.detach(); lampe.dispose(); decke.dispose(); strasse.dispose(); for (const o of owned) o.dispose(); },
  };
  api.auf(0); api.kette(false); schwung = 0; haengen(0);
  return api;
}
