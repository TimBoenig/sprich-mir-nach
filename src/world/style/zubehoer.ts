/**
 * Was eine Figur unverwechselbar macht und nicht zum Körper gehört (docs/figuren.md, „Einmalige Figuren“):
 * Margits Brille und Gipsmaske, die Hörtrichter des Lauschers.
 */
import { Group, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3, type BufferGeometry, type Material, type Object3D } from 'three';
import { capsule, put } from '../build/shapes';
import { Streifen } from '../build/streifen';
import { CatmullRomCurve3 } from 'three';
import type { Figur, FigurForm, Stufe } from './figur';
import { gipsmaske, type GestaltMaterials, type GestaltRig, type Wer } from './gestalten';

import { wesenteile } from './wesenteile';

export interface Zubehoer {
  /** Nur die Kopie: `zu` öffnet sie erst, wenn man sie ansieht, `blind` gar nicht. */
  lider?: 'auf' | 'zu' | 'blind';
  /** Nur die Kopie: sieht gerade aus wie der Spieler selbst und benimmt sich auch so. */
  ganz?: boolean;
  /** cam: Ort des Spielers in der Welt. */ update?(dt: number, time: number, leer: boolean, cam?: Vector3): void; api?: Record<string, (...a: never[]) => void> }

/** Wie fertig die Kopie ist (Prozent). Die Welt schreibt es, alle Kopien lesen es (src/world/game/GameWorld.ts). */
export const kopieStand = { prozent: 0 };
/** Weiß wie Fotopapier, dann halb entwickelt, ab hier ganz und mit dem Gesicht des Spielers (docs/story.md, Abschnitt 12: ab 50 %). */
export const KOPIE_HALB = 30, KOPIE_GANZ = 50;
export const kopieStufe = (prozent: number): Stufe => (prozent >= KOPIE_GANZ ? '_voll' : prozent >= KOPIE_HALB ? '_halb' : '_blass');

const formen = new Map<string, BufferGeometry>();
const form = (key: string, bau: () => BufferGeometry): BufferGeometry => { let g = formen.get(key); if (!g) formen.set(key, (g = bau())); return g; };
const teil = (eltern: Object3D, g: BufferGeometry, m: Material): Mesh => { const t = new Mesh(g, m); t.castShadow = true; eltern.add(t); return t; };
const zu = (x: number, ziel: number, tempo: number, dt: number): number => x + (ziel - x) * (1 - Math.exp(-dt * tempo));

export function zubehoer(wer: Wer, rig: GestaltRig, figur: Figur, materials: GestaltMaterials): Zubehoer | undefined {
  const mat = (spec: Record<string, unknown>): Material => materials.make(spec as never);
  if (wer === 'margit') return margit(rig, figur, materials, mat);
  if (wer === 'kopie') return kopie(rig, figur);
  if (wer === 'lauscher') return lauscher(rig, figur, mat);
  return wesenteile(wer, rig, figur, materials);
}

function margit(rig: GestaltRig, figur: Figur, materials: GestaltMaterials, mat: (s: Record<string, unknown>) => Material): Zubehoer {
  const horn = mat({ color: 'brown', roughness: 0.3, grime: 0 }), gold = mat({ color: 'sun', roughness: 0.35, metalness: 0.6, grime: 0.3 });
  const brille = new Group(), kette = new Group();
  for (const s of [-1, 1]) {
    const glas = teil(brille, form('glas', () => new TorusGeometry(0.0225, 0.0021, 6, 26)), horn); glas.position.set(s * 0.032, 0, 0); glas.scale.set(1.12, 0.92, 1);
    put(brille, capsule(0.0016, 0.085, horn), s * 0.066, 0.004, -0.045, Math.PI / 2, 0, 0);
  }
  put(brille, capsule(0.0018, 0.014, horn), 0, 0.004, 0.001, 0, 0, Math.PI / 2);
  // Ohne Gesicht hängt die Brille an der Kette auf der Brust
  const strang = new Streifen();
  for (const s of [-1, 1]) strang.band(new CatmullRomCurve3([[0.055, 0.32, 0.02], [0.075, 0.27, 0.1], [0.06, 0.17, 0.155], [0.034, 0.075, 0.172]].map(([x, y, z]) => new Vector3(s * x, y, z))), 24, 0.0035, 0.4, 0);
  kette.add(strang.netz(gold)); rig.spine.add(kette);
  let maske: Mesh | null = null, sitzt: FigurForm | undefined, zustand: boolean | null = null;
  const setzen = (leer: boolean): void => {
    const k = figur.form?.kopf;
    if (!k) return;
    sitzt = figur.form; zustand = leer;
    if (leer) { rig.spine.add(brille); brille.position.set(0, 0.062, 0.178); brille.rotation.set(-0.12, 0.1, 0.09); }
    else { rig.head.add(brille); brille.position.set(0, k.eye - k.joints[3][1] - 0.002, k.face[2] - k.joints[3][2] + 0.012); brille.rotation.set(0, 0, 0); }
    kette.visible = leer;
  };
  return {
    update(_dt, _t, leer) { if (figur.form !== sitzt || leer !== zustand) setzen(leer); },
    api: {
      maske: ((an: boolean) => {
        if (maske) { maske.removeFromParent(); maske = null; }
        const k = figur.form?.kopf;
        if (!an || !k) return;
        const g = gipsmaske(materials, false);
        maske = teil(rig.head, g.geo, g.mat);
        maske.position.set(0, k.eye - k.joints[3][1] - 0.012, k.face[2] - k.joints[3][2] - 0.092);
      }) as never,
    },
  };
}

const schein = new MeshBasicMaterial({ color: '#f2f7dc', fog: false, toneMapped: false });

/** Die Kopie trägt nichts Fremdes an sich, sie entwickelt sich nur: Hier wechselt ihre Oberfläche, und hier steht, ob sie gerade sehen kann. */
function kopie(rig: GestaltRig, figur: Figur): Zubehoer {
  let ganz = false, stand: number | null = null, punkte: Mesh[] = [];
  /**
   * Augen, die das Licht zurückwerfen wie bei einem Tier. Von weitem ist das Gesicht zu klein, um offene Augen zu erkennen, dies sind die
   * zwei Punkte im Dunkeln. Winzige Kugeln an den Augen, keine Lichter. Aus der Nähe ausschalten, dort hat sie ihren eigenen Blick.
   */
  const leuchten = (an: boolean): void => {
    if (an && !punkte.length) {
      const augen: Object3D[] = [];
      rig.head.traverse((o) => { if (/^auge[LR]$/.test(o.name)) augen.push(o); });
      punkte = augen.map((o) => { const m = new Mesh(form('punkt', () => new SphereGeometry(0.02, 8, 6)), schein); m.position.z = 0.012; o.add(m); return m; });
    }
    for (const m of punkte) m.visible = an;
  };
  const z: Zubehoer = {
    lider: 'zu',
    api: {
      // Im Spiegel sieht sie schon aus wie der Spieler, egal wie viel ihr noch fehlt
      setGanz: ((an: boolean) => { ganz = z.ganz = an; }) as never,
      // Ende C: Diese eine Kopie verblasst wieder, egal wie weit der Spieler gekommen ist. null: wieder der echte Stand
      setStand: ((prozent: number | null) => { stand = prozent; }) as never,
      // Sie sieht durch die Kamera des Spielers. Hand davor: Ihre Augen fallen zu
      setBlind: ((an: boolean) => { blind = an; }) as never,
      setLeuchten: leuchten as never,
    },
    update(_dt, _time, leer) {
      const stufe = stand !== null ? kopieStufe(stand) : leer && !ganz ? kopieStufe(kopieStand.prozent) : '';
      figur.setzeStufe(stufe);
      z.lider = blind ? 'blind' : stufe === '_blass' ? 'zu' : 'auf';
    },
  };
  let blind = false;
  return z;
}

function lauscher(rig: GestaltRig, figur: Figur, mat: (s: Record<string, unknown>) => Material): Zubehoer {
  const blech = mat({ color: 'sun', roughness: 0.38, metalness: 0.75, grime: 1.4, doubleSided: true }), leder = mat({ color: 'brown', roughness: 0.6, grime: 1 }), schwarz = mat({ color: 'black', roughness: 1, grime: 0, doubleSided: true });
  /** Trichter mit gerolltem Rand, Öffnung nach +Z. */
  const trichter = (r: number, l: number): BufferGeometry => form(`trichter:${r}`, () => {
    const p: Vector2[] = []; const k = Math.log(r / 0.011);
    for (let i = 0; i <= 26; i++) { const t = i / 26; p.push(new Vector2(0.011 * Math.exp(k * t ** 1.35), l * t)); }
    p.push(new Vector2(r + 0.006, l + 0.002), new Vector2(r + 0.007, l - 0.005), new Vector2(r + 0.001, l - 0.007));
    return new LatheGeometry(p, 30).rotateX(Math.PI / 2);
  });
  const geschirr = put(rig.head, new Group()), hoerner: { dreh: Group; s: number; hoch: number; gier: number; nick: number; p: number }[] = [];
  for (const s of [-1, 1]) for (const [r, l, hoch] of [[0.155, 0.4, 0], [0.075, 0.24, 1]] as const) {
    const dreh = put(geschirr, new Group(), s * (0.088 - 0.03 * hoch), 0.01 + 0.105 * hoch, -0.01);
    teil(dreh, trichter(r, l), blech);
    const schlund = teil(dreh, form('schlund', () => new LatheGeometry([new Vector2(0, 0.1), new Vector2(0.034, 0.1)], 18).rotateX(Math.PI / 2)), schwarz); schlund.scale.setScalar(r / 0.155); schlund.scale.z = l / 0.4;
    put(dreh, capsule(0.017, 0.012, leder), 0, 0, 0, 0, 0, Math.PI / 2);
    hoerner.push({ dreh, s, hoch, gier: s, nick: 0, p: s * 2 + hoch * 5 });
  }
  // Riemen um Schädel und Kinn
  for (const [y, rx, a, b] of [[0.075, 1.45, 0.083, 0.104], [0.02, 0, 0.083, 0.118]] as const) { const t = teil(geschirr, form('riemen', () => new TorusGeometry(1, 0.055, 5, 40)), leder); t.position.set(0, y, 0.004); t.rotation.x = rx; t.scale.set(a, b, 0.09); }
  let sitzt: FigurForm | undefined, ziel: Vector3 | null = null, rest = 0, spannung = 0;
  const v = new Vector3();
  return {
    update(dt, time) {
      if (figur.form && figur.form !== sitzt) { sitzt = figur.form; const k = sitzt.kopf; geschirr.position.set(0, k.eye - k.joints[3][1], 0.012); }
      rest -= dt; spannung = zu(spannung, rest > 0 ? 1 : 0, rest > 0 ? 14 : 1.2, dt);
      let gier = 0, nick = 0;
      if (ziel) { rig.head.updateWorldMatrix(true, false); rig.head.worldToLocal(v.copy(ziel)); gier = Math.atan2(v.x, v.z); nick = -Math.atan2(v.y, Math.hypot(v.x, v.z)); }
      for (const h of hoerner) {
        // Ohne Ziel tastet jeder Trichter für sich den Raum ab, mit Ziel klappen alle vier dorthin
        const such = h.s * (0.95 + 0.45 * Math.sin(time * 0.7 + h.p) + 0.25 * Math.sin(time * 1.9 + h.p * 2)), offen = h.s * (0.1 + 0.2 * h.hoch);
        const g = MathUtils.clamp(gier, -0.75, 0.75) + offen, a = such * (1 - spannung) + (h.s > 0 ? Math.max(0.06, g + 0.12) : Math.min(-0.06, g - 0.12)) * spannung;
        h.gier = zu(h.gier, a, rest > 0 ? 22 : 5, dt); h.nick = zu(h.nick, (MathUtils.clamp(nick, -0.6, 0.6) + 0.012 * Math.sin(time * 41)) * spannung - (0.15 + 0.35 * h.hoch) * (1 - 0.6 * spannung) + 0.18 * Math.sin(time * 0.9 + h.p * 3) * (1 - spannung), rest > 0 ? 22 : 5, dt);
        h.dreh.rotation.set(h.nick, h.gier, 0, 'YXZ');
      }
    },
    api: { horche: ((x: number, z: number, y = 0) => { ziel = (ziel ?? new Vector3()).set(x, y, z); rest = 3.2; }) as never },
  };
}
