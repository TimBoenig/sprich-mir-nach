import * as THREE from 'three';
import { bake, cyl, label, part, put, rbox } from '../build/shapes';
import { lazyTexture } from '../build/lazyTexture';
import { bogenForm, eigen } from './architektur';
import { decal } from './kleinkram';
import { decayOf, registerProp, type PropBuild } from './registry';
import { rng, rod } from './rooms2';
import { tr } from '../../i18n/lang';

/**
 * Flure und Treppen (docs/world.md, „Flure und Treppen“). Jeder Weg hat eine eigene Idee und erklärt, was im Haus mit Stimmen geschieht:
 * Der Sonnengang schluckt sie, die Treppe zum Archiv leitet sie hinunter, die Kellertreppe bringt sie ins Feuer,
 * das Hinterhaus zeigt die Rückseite der Kulisse, auf der Hoftreppe haben die Schläfer gemalt, was sie vermissen.
 * Nichts hier hat eine Lampe oder steht im Weg.
 */
const PI = Math.PI;
type P2 = [number, number];

/** Wohin sieht der Spieler? Punkt in Weltkoordinaten. */
const sieht = (b: PropBuild, x: number, z: number, grenze = 0.4): boolean => {
  if (b.ctx.eyesClosed) return false;
  const c = b.ctx.camera.matrixWorld.elements, dx = x - c[12], dz = z - c[14];
  return (-c[8] * dx - c[10] * dz) / ((Math.hypot(dx, dz) || 1) * (Math.hypot(c[8], c[10]) || 1)) > grenze;
};

/** Material aus der Fabrik des Stils, in das eigene Zeilen kommen. `teile` ersetzt Stellen im Shader, `kopf` steht darüber. */
function erweitert(b: PropBuild, spec: Record<string, unknown>, schluessel: string, uniforms: Record<string, THREE.IUniform>, kopf: string, vertex: Record<string, string>, fragment: Record<string, string>): THREE.Material {
  const m = b.ctx.style.materials.make(spec as never) as THREE.MeshStandardMaterial, vorher = m.onBeforeCompile?.bind(m), key = m.customProgramCacheKey?.bind(m);
  if (!vorher || !m.isMeshStandardMaterial) return m;
  m.onBeforeCompile = (s, r) => {
    vorher(s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${kopf}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${kopf}`);
    for (const [a, z] of Object.entries(vertex)) s.vertexShader = s.vertexShader.replace(a, z);
    for (const [a, z] of Object.entries(fragment)) s.fragmentShader = s.fragmentShader.replace(a, z);
  };
  m.customProgramCacheKey = () => `${key?.() ?? ''}:${schluessel}`;
  return m;
}

// ---------------------------------------------------------------- Sonnengang

/** Farben der Ringe von Nord nach Süd: hinten Nacht, am Empfang Morgen. Man sieht an der Farbe, wie tief man im Haus ist. */
export const RINGFARBEN = ['tinte', 'petrol', 'lilac', 'coral', 'orange', 'sun', 'cream'] as const;
const RING = { post: 0.1, top: 0.2, r: 0.46, tiefe: 0.18 } as const;

function band(parent: THREE.Object3D, w: number, h: number, post: number, top: number, r: number, tiefe: number, mat: THREE.Material, z: number): void {
  const geo = new THREE.ExtrudeGeometry(bogenForm(w, h, post, top, r), { depth: tiefe, bevelEnabled: false, curveSegments: 9 });
  geo.translate(0, 0, -tiefe / 2);
  eigen(parent, geo, mat, 0, 0, z);
}
/** Feststehender Holzring mit farbigem Streifen. Den beweglichen inneren Teil baut `innen`. */
function ringAussen(b: PropBuild, parent: THREE.Object3D, w: number, h: number, farbe: string, z: number): void {
  band(parent, w, h, RING.post - 0.055, RING.top - 0.08, RING.r + 0.05, RING.tiefe + 0.08, b.m({ color: 'wood', pattern: 'panel', patternColor: 'black', roughness: 0.5, grime: 1 } as never), z);
  band(parent, w, h, RING.post + 0.012, RING.top + 0.012, RING.r, RING.tiefe, b.m({ color: farbe, roughness: 0.45, grime: 1 } as never), z);
}
function ringInnen(b: PropBuild, parent: THREE.Object3D, w: number, h: number, farbe: string): void {
  band(parent, w, h, RING.post + 0.034, RING.top + 0.034, RING.r, RING.tiefe * 0.5, b.m({ color: farbe, roughness: 0.4, grime: 1 } as never), 0);
}

registerProp('gangschlund', (b) => {
  /**
   * Die Ringe des Sonnengangs. Bei Tag ein Farbverlauf von Morgen nach Nacht, bei Nacht eine Speiseröhre: Die inneren Ringe atmen kaum merklich,
   * und wer etwas gesagt hat und verstummt, dessen Stimme schluckt der Gang: Eine Enge läuft vom Spieler weg nach Norden, zum Archiv.
   * Der Durchgang bleibt immer weit genug. Ursprung: Nordwestecke am Boden. params: w, h, zs. api: setLevel (Mikro), enge() (stärkste Enge, 0 bis 1)
   */
  const w = b.p('w', 3), h = b.p('h', 2.8), zs = b.p<number[]>('zs', []), fest = put(b.group, new THREE.Group(), w / 2);
  const innen = zs.map((z, k) => {
    ringAussen(b, fest, w, h, RINGFARBEN[k % 7], z);
    const g = put(b.group, part('schlund'), w / 2, 0, z);
    ringInnen(b, g, w, h, RINGFARBEN[Math.min(k + 1, 6)]);
    return { g, z };
  });
  let level = 0, rede = 0, still = 0, welle = 1e3, groesste = 0;
  b.api('setLevel', ((v: number) => { level = v; }) as never);
  b.api('enge', (() => groesste) as never);
  b.onUpdate((dt, t) => {
    const nacht = !b.ctx.roomLightsOn(b.roomId) && decayOf(b) > 0.1;
    if (level > 0.16) { rede = Math.min(3, rede + dt); still = 0; } else still += dt;
    if (still > 0.35) {
      if (nacht && rede > 0.35) welle = b.ctx.playerPosition.z - b.group.position.z - 0.4;
      rede = 0;
    }
    welle -= dt * 4.2;
    groesste = 0;
    innen.forEach(({ g, z }, k) => {
      const nah = (z - welle) / 1.3, schluck = welle > -4 && welle < 40 ? Math.exp(-nah * nah) : 0;
      const e = nacht ? Math.min(1, schluck + 0.13 * (0.5 + 0.5 * Math.sin(t * 1.15 - k * 0.7))) : 0;
      groesste = Math.max(groesste, e);
      g.scale.set(1 - 0.06 * e, 1 - 0.05 * e, 1 + 0.25 * e);
    });
  });
});

const BAHN = 0.075;
/** Flacher Streifen am Boden entlang einer Linie. Jeder Abschnitt hat zwei Dreiecke, `drawRange` lässt ihn wachsen. */
export function streifen(weg: readonly P2[], breite: number, y: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  let lang = 0;
  weg.forEach(([x, z], i) => {
    const [ax, az] = weg[Math.max(0, i - 1)], [cx, cz] = weg[Math.min(weg.length - 1, i + 1)], l = Math.hypot(cx - ax, cz - az) || 1, nx = -(cz - az) / l, nz = (cx - ax) / l;
    if (i) lang += Math.hypot(x - ax, z - az);
    for (const s of [-1, 1]) { pos.push(x + (nx * s * breite) / 2, y, z + (nz * s * breite) / 2); nor.push(0, 1, 0); uv.push(lang, s); }
    if (i) { const q = i * 2; idx.push(q - 2, q, q - 1, q - 1, q, q + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // Nach oben gewandt, egal in welche Richtung die Linie läuft
  const e = (i: number): THREE.Vector3 => new THREE.Vector3(pos[idx[i] * 3], 0, pos[idx[i] * 3 + 2]);
  if (idx.length && e(1).sub(e(0)).cross(e(2).sub(e(0))).y < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  g.setIndex(idx);
  return g;
}
/** Gerade nach Norden, dann ein Bogen zur Tür. ziel: x am Türrand, z der Tür. */
export function abbiegen(x: number, von: number, ziel: P2, r = 0.32): P2[] {
  const [tx, tz] = ziel, s = Math.sign(tx - x), out: P2[] = [[x, von]];
  if (Math.abs(tx - x) < 0.05) { out.push([x, tz]); return out; }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * (PI / 2); out.push([x + s * r * (1 - Math.cos(a)), tz + r - r * Math.sin(a)]); }
  out.push([tx, tz]);
  return out;
}

export interface Leitlinie { farbe: string; x: number; ziel: P2 }
registerProp('leitlinien', (b) => {
  /**
   * Farbige Linien am Boden, wie in einem Krankenhaus von 1979: Jede läuft vom Empfang bis vor eine Tür und hat deren Farbe.
   * Nachts klebt dazwischen ein Tonband, das niemand hingelegt hat. Es ist jedes Mal länger, wächst nie im Blick und endet zuletzt an der Tür zum Archiv.
   * Ursprung: Nordwestecke. params: von (Süden), linien: Leitlinie[], tape: {x, ziel}, laeufer: [x, w, d]. api: bandlaenge()
   */
  const von = b.p('von', 18), tape = b.p<{ x: number; ziel: P2 } | null>('tape', null), [lx, lw, ld] = b.p<[number, number, number]>('laeufer', [1.5, 1.3, 18]);
  b.group.userData.flach = true;
  const flach = (w: number, y: number, farbe: string): void => { const g = new THREE.PlaneGeometry(w, ld); g.rotateX(-PI / 2); eigen(b.group, g, b.m({ color: farbe, roughness: 0.34, grime: 1.5 } as never), lx, y, von - ld / 2); };
  flach(lw + 0.09, 0.003, 'cream'); flach(lw, 0.0045, 'tinte');
  for (const l of b.p<Leitlinie[]>('linien', [])) {
    const m = b.m({ color: l.farbe, roughness: 0.4, grime: 1.3 } as never);
    eigen(b.group, streifen(abbiegen(l.x, von, l.ziel), BAHN, 0.006), m);
    if (Math.abs(l.ziel[0] - l.x) < 0.05) continue;
    // Vor der Tür ein Punkt mit Ring: hier ist es
    const s = Math.sign(l.ziel[0] - l.x), px = l.ziel[0] - s * 0.34;
    const punkt = (r: number, y: number, mat: THREE.Material): void => { const g = new THREE.CircleGeometry(r, 24); g.rotateX(-PI / 2); eigen(b.group, g, mat, px, y, l.ziel[1]); };
    punkt(0.2, 0.0065, m); punkt(0.145, 0.0075, b.m({ color: 'cream', roughness: 0.4, grime: 1.3 } as never)); punkt(0.09, 0.0085, m);
  }
  if (!tape) return;
  const glatt = abbiegen(tape.x, von, tape.ziel, 0.5), weg: P2[] = [];
  for (let i = 0; i + 1 < glatt.length; i++) { const [a, c] = [glatt[i], glatt[i + 1]], n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.12)); for (let k = 0; k < n; k++) { const u = k / n, z = a[1] + (c[1] - a[1]) * u; weg.push([a[0] + (c[0] - a[0]) * u + Math.sin(z * 2.1) * 0.022 + Math.sin(z * 5.3) * 0.009, z]); } }
  weg.push(tape.ziel);
  const geo = streifen(weg, 0.03, 0.011), halter = put(b.group, part('tonband'));
  const mesh = eigen(halter, geo, b.m({ color: 'brown', roughness: 0.22, metalness: 0.45, grime: 0.3 } as never));
  mesh.userData.baked = false; mesh.castShadow = false;
  let da = 0; geo.setDrawRange(0, 0);
  b.api('bandlaenge', (() => da / (weg.length - 1)) as never);
  b.onUpdate(() => {
    const v = decayOf(b), soll = v < 0.16 ? 0 : Math.round(THREE.MathUtils.clamp(0.12 + (v - 0.16) * 1.35, 0, 1) * (weg.length - 1));
    if (soll === da) return;
    const [x, z] = weg[Math.min(soll, da)], [x2, z2] = weg[Math.max(soll, da)], o = b.group.position;
    if (sieht(b, o.x + x, o.z + z, 0.2) || sieht(b, o.x + x2, o.z + z2, 0.2)) return;
    da = soll; geo.setDrawRange(0, da * 6);
  });
});

registerProp('gangverlaengerung', (b) => {
  /** Der Sonnengang hinter seiner Nordwand noch einmal, länger, mit denselben Türen. Ursprung: Nordwestecke am Boden, läuft nach -Z. Nur zum Ansehen, keine Kollision (docs/haus.md). params: w, h, len */
  const w = b.p('w', 3), h = b.p('h', 2.8), len = b.p('len', 19), T = 0.2, mitte = -len / 2;
  const kasten = (x: number, y: number, z: number, bx: number, by: number, bz: number, mat: THREE.Material) => eigen(b.group, new THREE.BoxGeometry(bx, by, bz), mat, x, y, z);
  const wand = b.m('wall'), sockel = b.m('wainscot'), leiste = b.m('trim');
  kasten(w / 2, -0.05, mitte, w, 0.1, len, b.m('lino'));
  kasten(w / 2, h + 0.05, mitte, w, 0.1, len, b.m({ color: 'cream', grime: 1.4 } as never));
  for (const s of [-1, 1]) {
    const x = s < 0 ? 0 : w;
    kasten(x + (s * T) / 2, h / 2, mitte, T, h, len, wand);
    kasten(x - s * 0.006, 0.5, mitte, 0.012, 0.8, len, sockel);
    kasten(x - s * 0.012, 0.925, mitte, 0.024, 0.05, len, leiste);
    kasten(x - s * 0.0125, 0.05, mitte, 0.025, 0.1, len, leiste);
  }
  // Alle Linien sind abgebogen, nur die eine läuft weiter
  for (const [bw, y, farbe] of [[1.39, 0.003, 'cream'], [1.3, 0.0045, 'tinte'], [BAHN, 0.006, 'orange']] as const) { const g = new THREE.PlaneGeometry(bw, len); g.rotateX(-PI / 2); eigen(b.group, g, b.m({ color: farbe, roughness: 0.36, grime: 1.5 } as never), w / 2, y, mitte); }
  const tuer = (parent: THREE.Object3D, farbe: string): void => {
    put(parent, rbox(0.95, 2.07, 0.05, b.m({ color: farbe } as never), 0.02), 0, 1.04, 0.012);
    for (const s of [-1, 1]) put(parent, rbox(0.07, 2.15, 0.06, leiste, 0), s * 0.51, 1.075, 0.015);
    put(parent, rbox(1.09, 0.07, 0.06, leiste, 0), 0, 2.11, 0.015);
    put(parent, cyl(0.03, 0.03, 0.07, b.m({ color: 'sun' } as never), 8), 0.38, 1.02, 0.06, PI / 2);
  };
  const farben = ['petrol', 'sun', 'lilac', 'mint', 'cream', 'sky'];
  for (let k = 0; k * 4.4 + 2.4 < len - 1; k++) for (const s of [-1, 1]) {
    const g = put(b.group, new THREE.Group(), s < 0 ? 0 : w, 0, -(k * 4.4 + (s < 0 ? 2.4 : 3.1)), 0, (-s * PI) / 2);
    tuer(g, farben[(k * 2 + (s < 0 ? 0 : 1)) % farben.length]);
  }
  const ringe = put(b.group, new THREE.Group(), w / 2);
  for (let z = 1.2; z < len; z += 2.35) { ringAussen(b, ringe, w, h, 'tinte', -z); ringInnen(b, put(ringe, new THREE.Group(), 0, 0, -z), w, h, 'coral'); }
  for (let z = 1.5; z < len; z += 3) put(b.group, rbox(0.44, 0.05, 1.5, b.m('metal'), 0), w / 2, h - 0.025, -z);
  // Ganz hinten dieselbe orange Tür. Darunter brennt Licht.
  kasten(w / 2, h / 2, -len - T / 2, w, h, T, wand);
  const ende = put(b.group, new THREE.Group(), w / 2, 0, -len);
  tuer(ende, 'orange');
  put(ende, label(tr('Abgleich'), { width: 0.62, aspect: 3.6 }), 0, 1.6, 0.042);
  const licht = put(ende, new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.045), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.9, 0.75) })), 0, 0.025, 0.05);
  const schein = put(ende, new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.16, 0.06), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })), 0, 0.012, 0.5, -PI / 2);
  for (const m of [licht, schein]) m.userData.ownGeometry = m.userData.keep = true;
  b.group.userData.dispose = () => { (licht.material as THREE.Material).dispose(); (schein.material as THREE.Material).dispose(); };
});

// ---------------------------------------------------------------- Lächel-Schleuse

registerProp('laechelskala', (b) => {
  /** Eine Messlatte fürs Lächeln an der Wand: Münder vom hängenden bis zu einem, der breiter ist als ein Gesicht. Ursprung auf der Wand in der Mitte. params: w, h, links (true: das volle Lächeln steht links) */
  const w = b.p('w', 4), h = b.p('h', 0.7), n = 6, links = b.p('links', true);
  put(b.group, decal(b, w, h, (g, W, H, r) => {
    const u = H, dunkel = 'rgba(38,16,8,.93)', rot = 'rgba(190,52,30,.95)', y0 = H * 0.36;
    g.lineCap = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeStyle = rot; g.lineWidth = u * 0.022; g.beginPath(); g.moveTo(W * 0.015, H * 0.84); g.lineTo(W * 0.985, H * 0.84); g.stroke();
    for (let i = 0; i <= n * 5; i++) { const x = W * (0.03 + (0.94 * i) / (n * 5)); g.beginPath(); g.moveTo(x, H * 0.84); g.lineTo(x, H * (i % 5 ? 0.79 : 0.74)); g.stroke(); }
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = W * (0.03 + 0.94 * ((links ? n - 1 - i : i) + 0.5) / n), halb = u * (0.24 + 0.1 * t + (i === n - 1 ? 0.09 : 0)), hub = u * (-0.2 + 0.62 * t);
      const punkt = (k: number): [number, number] => { const s = k / 12 - 1; return [x + s * halb, y0 + hub * (0.5 - s * s)]; };
      g.strokeStyle = g.fillStyle = dunkel; g.lineWidth = u * 0.06;
      if (t > 0.55) {
        // Ab hier sieht man Zähne, und jedes Mal sind es mehr
        const auf = u * (t - 0.5) * 0.42;
        g.beginPath(); for (let k = 0; k <= 24; k++) g[k ? 'lineTo' : 'moveTo'](...punkt(k)); for (let k = 24; k >= 0; k--) { const [px, py] = punkt(k), s = k / 12 - 1; g.lineTo(px, py - auf * (1 - s * s)); } g.closePath();
        g.fillStyle = '#eadfbd'; g.fill(); g.stroke(); g.lineWidth = u * 0.009;
        const z = Math.round(6 + (t - 0.6) * 34);
        for (let k = 1; k < z; k++) { const s = (k / z) * 2 - 1, y = y0 + hub * (0.5 - s * s); g.beginPath(); g.moveTo(x + s * halb, y); g.lineTo(x + s * halb, y - auf * (1 - s * s)); g.stroke(); }
      } else { g.beginPath(); for (let k = 0; k <= 24; k++) g[k ? 'lineTo' : 'moveTo'](...punkt(k)); g.stroke(); }
      g.fillStyle = dunkel; g.font = `700 ${u * 0.13}px Helvetica, Arial, sans-serif`; g.fillText(i === n - 1 ? '417 %' : `${Math.round(t * 114)} %`, x, H * 0.93);
    }
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 180; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.5})`; g.fillRect(r() * W, r() * H, 1 + r() * 5, 1 + r() * 3); }
  }, 2048), 0, 0, 0.004);
});

// ---------------------------------------------------------------- Hinterhaus: hinter der Kulisse

/** Umriss einer stehenden Person, Fuß bei y = 0, rund 1,7 m hoch. */
function figurForm(winkt: boolean, s = 1): THREE.Shape {
  const f = new THREE.Shape(), k = (x: number, y: number): void => { f.lineTo(x * s, y * s); };
  f.moveTo(-0.17 * s, 0); k(-0.19, 0.75); k(-0.27, 0.8); k(-0.29, 1.28); k(-0.2, 1.4); k(-0.07, 1.45);
  f.absarc(0, 1.585 * s, 0.125 * s, PI * 1.33, PI * 1.67, true);
  k(0.2, 1.4); if (winkt) { k(0.42, 1.72); k(0.52, 1.7); k(0.5, 1.62); k(0.3, 1.24); } else k(0.29, 1.28);
  k(0.26, 0.8); k(0.19, 0.75); k(0.17, 0);
  f.closePath();
  return f;
}

registerProp('kulissenwand', (b) => {
  /**
   * Die Rückseite des freundlichen Hauses: bespannte Rahmen auf Latten, mit Schablone beschriftet, dahinter abgestellte Gäste aus Sperrholz.
   * Ursprung auf der Wand am Boden, linkes Ende. params: w, h, felder: { text, art? ('fenster' | 'tuer' | 'gaeste' | 'mutter'), y? (Höhe der Schrift) }[]
   */
  const w = b.p('w', 4), h = b.p('h', 2.28), felder = b.p<{ text: string; art?: string; y?: number }[]>('felder', []), n = felder.length, fw = w / n, rnd = rng(b.id);
  const latte = b.m({ color: 'wood', pattern: 'furnierquer', grime: 1.4, roughness: 0.8 } as never), hell = b.m({ color: 'clay', pattern: 'furnier', patternColor: 'brown', grime: 1.7, roughness: 0.9 } as never), stoff = b.m({ color: 'cream', pattern: 'stoff', patternColor: 'brown', grime: 2, roughness: 1 } as never), eisen = b.m({ color: 'black', roughness: 0.5 } as never);
  const holz = (x: number, y: number, bx: number, by: number, dreh = 0, z = 0.052, m = latte): void => { put(b.group, rbox(bx, by, 0.045, m, 0), x, y, z, 0, 0, dreh); };
  put(b.group, rbox(w, h, 0.02, stoff, 0), w / 2, h / 2 + 0.01, 0.018);
  felder.forEach((f, i) => {
    const x0 = i * fw, m = x0 + fw / 2, i0 = x0 + 0.03, i1 = x0 + fw - 0.03;
    for (const x of [i0 + 0.02, i1 - 0.02]) holz(x, h / 2, 0.055, h);
    for (const y of [0.05, h - 0.03]) holz(m, y, fw - 0.1, 0.055);
    // Winkel in den Ecken und Flügelschrauben zum nächsten Rahmen
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) holz(m + sx * (fw / 2 - 0.17), h / 2 + sy * (h / 2 - 0.17), 0.05, 0.3, -sx * sy * (PI / 4), 0.054, hell);
    for (const y of [0.55, 1.75]) put(b.group, cyl(0.014, 0.014, 0.05, eisen, 6), x0 + fw, y, 0.09, PI / 2);
    if (f.art === 'fenster') {
      // Das Loch für das Fenster, dahinter die bemalte Scheibe von hinten
      const fh = 0.8, y = 1.42, b2 = fw * 0.5;
      put(b.group, rbox(b2, fh, 0.012, b.m({ color: 'sky', grime: 2, roughness: 0.9 } as never), 0), m, y, 0.032);
      for (const s of [-1, 1]) { holz(m + s * b2 / 2, y, 0.045, fh + 0.09); holz(m, y + (s * fh) / 2, b2 + 0.045, 0.045); }
      holz(m, y, 0.03, fh, 0, 0.046);
    } else if (f.art === 'tuer') {
      for (const s of [-1, 1]) holz(m + s * 0.4, 1.0, 0.055, 2.0); holz(m, 2.02, 0.86, 0.055); holz(m, 1.0, 0.055, 2.0, 0.36, 0.05, hell);
      for (const y of [0.4, 1.6]) put(b.group, rbox(0.14, 0.04, 0.012, eisen, 0), m - 0.38, y, 0.08);
    } else holz(m, 1.12, fw - 0.1, 0.055);
    // Schablonenschrift auf dem Stoff
    const zeilen = f.text.split('\n'), sw = Math.min(fw - 0.2, 1.0);
    put(b.group, decal({ ...b, id: `${b.id}:${i}` } as PropBuild, sw, 0.36, (g, W, H, r) => {
      g.fillStyle = 'rgba(30,18,12,.88)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let s = H * (zeilen.length > 1 ? 0.4 : 0.5); g.font = `700 ${s}px "Courier New", monospace`;
      const breit = Math.max(...zeilen.map((z) => g.measureText(z).width)); if (breit > W * 0.94) { s *= (W * 0.94) / breit; g.font = `700 ${s}px "Courier New", monospace`; }
      zeilen.forEach((z, k) => g.fillText(z, W / 2, H / 2 + (k - (zeilen.length - 1) / 2) * s * 1.1));
      g.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.6})`; g.fillRect(r() * W, r() * H, 2 + r() * 9, 1 + r() * 3); }
      for (let k = 1; k < 14; k++) g.fillRect((k * W) / 14, 0, 1.5, H);
    }), m, f.y ?? (f.art === 'fenster' ? 0.72 : f.art === 'tuer' ? 1.45 : f.art ? 1.82 : 1.42), 0.031);
    if (f.art === 'gaeste' || f.art === 'mutter') (f.art === 'mutter' ? [0] : [-0.42, 0.05, 0.46]).forEach((dx, k) => {
      // Ausgesägte Leute, mit dem Gesicht zur Wand abgestellt. Man sieht nur Sperrholz, Leiste und Stütze.
      const s = f.art === 'mutter' ? 1.0 : 0.88 + rnd() * 0.12, g = put(b.group, new THREE.Group(), m + dx * Math.min(1, fw / 1.35), 0.01, 0.13 + k * 0.022, -0.028, 0, (rnd() - 0.5) * 0.07);
      eigen(g, new THREE.ExtrudeGeometry(figurForm(f.art === 'mutter', s), { depth: 0.014, bevelEnabled: false, curveSegments: 8 }), hell);
      // Zwei Leisten und eine Schräge. Nie eine senkrechte Mitte: Das sähe aus wie ein Kreuz.
      for (const y of [0.42, 1.08]) put(g, rbox(0.36, 0.06, 0.03, latte, 0), 0, y * s, 0.03);
      put(g, rbox(0.05, 0.68 * s, 0.025, latte, 0), 0, 0.75 * s, 0.028, 0, 0, 0.42);
    });
  });
});

registerProp('standmarken', (b) => {
  /** Klebeband am Boden: Hier soll wer stehen. params: orte: [x, z, Nummer][] */
  const weiss = b.m({ color: 'cream', grime: 1.6, roughness: 0.8 } as never);
  b.group.userData.flach = true;
  b.p<[number, number, string][]>('orte', []).forEach(([x, z, nr], i) => {
    const g = put(b.group, new THREE.Group(), x, 0.004, z, 0, ((i * 37) % 20 - 10) * 0.02);
    put(g, rbox(0.34, 0.002, 0.04, weiss, 0)); put(g, rbox(0.04, 0.002, 0.2, weiss, 0), 0, 0, 0.1);
    put(g, label(nr, { width: 0.2, aspect: 2.4 }), 0.13, 0.004, 0.12, -PI / 2);
  });
});

// ---------------------------------------------------------------- Treppe zum Archiv: die Bänder

registerProp('bandharfe', (b) => {
  /**
   * Alle Bänder des Hauses laufen über die Treppe hinunter ins Archiv, gespannt über Rollen wie die Saiten einer Harfe.
   * Auf ihnen wandern Aufnahmen als Lichtpunkte nach unten. Spricht der Spieler, schwingen sie, und seine Stimme läuft als heller Schub mit.
   * Ursprung: Raumecke am Boden. params: weg: [y, z][] von oben nach unten, x0, x1, n. api: setLevel
   */
  const weg = b.p<P2[]>('weg', []), x0 = b.p('x0', 0.4), x1 = b.p('x1', 2.2), n = b.p('n', 26), rnd = rng(b.id);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], art: number[] = [], idx: number[] = [];
  const u = { uBandT: { value: 0 }, uBandS: { value: 0 }, uBandLauf: { value: 0 }, uBandPuls: { value: new THREE.Vector4(-9, -9, -9, -9) } };
  let lang = 0; const stuecke: { a: P2; c: P2; l: number; s: number }[] = [];
  for (let i = 0; i + 1 < weg.length; i++) { const l = Math.hypot(weg[i + 1][0] - weg[i][0], weg[i + 1][1] - weg[i][1]); stuecke.push({ a: weg[i], c: weg[i + 1], l, s: lang }); lang += l; }
  for (let k = 0; k < n; k++) {
    const x = x0 + ((x1 - x0) * k) / (n - 1), saat = rnd(), hoch = (rnd() - 0.5) * 0.05, br = 0.017 + rnd() * 0.012;
    for (const st of stuecke) {
      const teile = st.l > 2 ? 18 : 3, dy = (st.c[0] - st.a[0]) / st.l, dz = (st.c[1] - st.a[1]) / st.l;
      for (let i = 0; i <= teile; i++) {
        const t = i / teile, q = pos.length / 3;
        for (const s of [-1, 1]) { pos.push(x + s * br, st.a[0] + (st.c[0] - st.a[0]) * t + hoch * Math.sin(PI * t), st.a[1] + (st.c[1] - st.a[1]) * t); nor.push(0, dz, -dy); uv.push((st.s + st.l * t) / lang, saat); art.push(Math.sin(PI * t) * Math.min(1, st.l / 3)); }
        if (i) idx.push(q - 2, q - 1, q, q - 1, q + 1, q);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('aBauch', new THREE.Float32BufferAttribute(art, 1)); geo.setIndex(idx);
  const kopf = 'varying vec2 vBand; uniform float uBandT, uBandS, uBandLauf; uniform vec4 uBandPuls;';
  const mat = erweitert(b, { color: 'brown', roughness: 0.24, metalness: 0.4, grime: 0.3, doubleSided: true, bump: 0 }, 'bandharfe', u, kopf,
    { '#include <common>': '#include <common>\nattribute float aBauch;', '#include <begin_vertex>': `#include <begin_vertex>
      vBand = uv;
      transformed.y += aBauch * (0.012 * sin(uBandT * 1.1 + uv.y * 40.0) + uBandS * 0.075 * sin(uBandT * (31.0 + uv.y * 23.0) + uv.y * 60.0));` },
    { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      float bandS = vBand.x * 9.0 - uBandLauf * (0.6 + vBand.y * 0.8) + vBand.y * 57.0, bandP = fract(bandS);
      float bandH = step(0.72, fract(sin(floor(bandS) * 12.9 + vBand.y * 78.2) * 437.5)) * smoothstep(0.86, 0.98, bandP) * (0.5 + 0.5 * sin(bandS * 160.0));
      vec4 bandD = (vec4(vBand.x) - uBandPuls) * 8.0; bandD = exp(-bandD * bandD);
      float bandR = max(max(bandD.x, bandD.y), max(bandD.z, bandD.w)) * (0.55 + 0.45 * sin(vBand.x * 420.0 + vBand.y * 50.0));
      totalEmissiveRadiance += vec3(1.0, 0.42, 0.12) * bandH * 0.85 + vec3(1.0, 0.7, 0.36) * bandR * 0.9;` });
  const saiten = put(b.group, part('baender')), mesh = put(saiten, new THREE.Mesh(geo, mat)); mesh.userData.ownGeometry = true; mesh.frustumCulled = false;
  saiten.userData.dispose = () => mat.dispose();
  // Rollen und Böcke, wo die Bänder die Richtung wechseln
  const stahl = b.m({ color: 'clay', roughness: 0.3, metalness: 0.62, grime: 0.8 } as never), eisen = b.m({ color: 'black', roughness: 0.55, metalness: 0.3, grime: 1 } as never), rot = b.m({ color: 'coral', roughness: 0.5, grime: 1.2 } as never), mitte = (x0 + x1) / 2, breit = x1 - x0 + 0.2;
  weg.slice(1, -1).forEach(([y, z]) => {
    put(b.group, cyl(0.045, 0.045, breit, stahl, 12), mitte, y - 0.05, z, 0, 0, PI / 2);
    for (let k = 0; k <= 6; k++) put(b.group, cyl(0.062, 0.062, 0.012, rot, 12), mitte + (k / 6 - 0.5) * breit, y - 0.05, z, 0, 0, PI / 2);
    for (const s of [-1, 1]) { put(b.group, rbox(0.03, 0.16, 0.1, eisen, 0), mitte + s * (breit / 2 + 0.02), y - 0.05, z); rod(b.group, [mitte + s * (breit / 2 + 0.02), y - 0.05, z], [s < 0 ? 0 : b.p('w', 2.6), y - 0.05, z], 0.018, eisen, 6); }
  });
  // Schlitze in der Wand: oben kommen sie aus dem Haus, unten verschwinden sie im Archiv
  for (const [[y, z], s] of [[weg[0], -1], [weg[weg.length - 1], 1]] as const) { put(b.group, rbox(breit, 0.17, 0.02, eisen, 0), mitte, y, z); for (const t of [-1, 1]) put(b.group, rbox(breit + 0.08, 0.035, 0.05, stahl, 0), mitte, y + t * 0.095, z + s * 0.012); }
  let level = 0, puls = 0, sperre = 0;
  b.api('setLevel', ((v: number) => { level = v; }) as never);
  b.onUpdate((dt) => {
    const l = Math.min(1, Math.max(0, level - 0.08) * 1.8);
    u.uBandT.value = (u.uBandT.value + dt) % 1000; u.uBandLauf.value += dt * (0.45 + l * 1.6);
    u.uBandS.value += (l - u.uBandS.value) * (1 - Math.exp(-dt * (l > u.uBandS.value ? 14 : 1.6)));
    const p = u.uBandPuls.value;
    for (const c of ['x', 'y', 'z', 'w'] as const) p[c] += p[c] > -1 ? dt * 0.42 : 0;
    if ((sperre -= dt) <= 0 && l > 0.15) { sperre = 0.55; p.setComponent(puls++ % 4, 0); }
  });
});

registerProp('stufenzahlen', (b) => {
  /** Zahlen an der Wand neben jeder Stufe, von oben gezählt. Nach der Zwölf kommt die Zwölf. Ursprung: Fuß der Treppe auf der Wand (Wand bei x = 0), läuft nach +Z hinauf. params: run, rise, stufen */
  const run = b.p('run', 5), rise = b.p('rise', 3), n = b.p('stufen', 17), L = Math.hypot(run, rise), a = Math.atan2(rise, run), hoch = 0.3;
  const tafel = decal(b, L, hoch, (g, W, H, r) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      // Links im Bild ist oben: Die Wand wird von +X aus gesehen
      const x = W * ((i + 0.5) / n), z = Math.min(12, i + 1);
      g.save(); g.translate(x, H / 2); g.rotate(-a); g.font = `700 ${H * 0.62}px "Courier New", monospace`;
      g.fillStyle = i < 12 ? 'rgba(235,222,190,.86)' : 'rgba(196,48,28,.92)'; g.fillText(String(z), 0, 0);
      if (i >= 12) for (let k = 0; k < i - 11; k++) g.fillText(String(z), (r() - 0.5) * 5, (r() - 0.5) * 6);
      g.restore();
    }
  }, 2048);
  const halter = put(b.group, new THREE.Group(), 0.006, rise / 2 + 0.46, run / 2, 0, PI / 2);
  tafel.rotation.z = -a; halter.add(tafel);
});

// ---------------------------------------------------------------- Kellertreppe: die Rutsche

registerProp('bandrutsche', (b) => {
  /**
   * Blechrinne an der Treppenwand. Von oben fallen Spulen herein, rollen an einem vorbei und verschwinden in der Klappe zum Ofen, dahinter schlägt kurz das Feuer hoch.
   * Ursprung: Raumecke am Boden. params: x (Wand), oben: [y, z], unten: [y, z], h (Decke). api: rollt() (Zahl der Spulen unterwegs)
   */
  const x = b.p('x', 2.2), [y0, z0] = b.p<P2>('oben', [4.2, 1.7]), [y1, z1] = b.p<P2>('unten', [1.2, 8]), h = b.p('h', 5.7), L = Math.hypot(y1 - y0, z1 - z0), a = Math.atan2(y0 - y1, z1 - z0), R = 0.135;
  const blech = b.m({ color: 'clay', roughness: 0.42, metalness: 0.5, grime: 2, doubleSided: true } as never), eisen = b.m({ color: 'black', roughness: 0.5, metalness: 0.3, grime: 1.4 } as never), rot = b.m({ color: 'coral', roughness: 0.6, grime: 1.6 } as never);
  const rinne = put(b.group, new THREE.Group(), x - 0.07, (y0 + y1) / 2, (z0 + z1) / 2, a);
  put(rinne, rbox(0.12, 0.012, L, blech, 0)); put(rinne, rbox(0.012, 0.34, L, blech, 0), 0.055, 0.17); put(rinne, rbox(0.012, 0.075, L, blech, 0), -0.06, 0.03); put(rinne, rbox(0.022, 0.018, L, rot, 0), -0.06, 0.072); put(rinne, rbox(0.022, 0.018, L, eisen, 0), 0.05, 0.345);
  const n = Math.round(L / 0.95);
  for (let i = 0; i <= n; i++) { const z = (i / n - 0.5) * (L - 0.1); put(rinne, rbox(0.15, 0.03, 0.035, eisen, 0), 0, -0.02, z); rod(b.group, [x, (y0 + y1) / 2 - Math.sin(a) * z - 0.24, (z0 + z1) / 2 + Math.cos(a) * z], [x - 0.12, (y0 + y1) / 2 - Math.sin(a) * z - 0.03, (z0 + z1) / 2 + Math.cos(a) * z], 0.011, eisen, 5); }
  // Fallrohr von oben
  put(b.group, rbox(0.17, h - y0 - 0.42, 0.36, blech, 0), x - 0.085, (h + y0 + 0.42) / 2, z0 - 0.02); for (const y of [y0 + 0.44, (h + y0 + 0.4) / 2, h - 0.03]) put(b.group, rbox(0.2, 0.05, 0.4, eisen, 0), x - 0.09, y, z0 - 0.02);
  // Klappe in der Stirnwand, darüber das Schild
  const kl = put(b.group, new THREE.Group(), x - 0.17, y1 + 0.17, z1), rnd = rng(b.id);
  put(kl, rbox(0.32, 0.46, 0.05, eisen, 0)); put(kl, rbox(0.36, 0.05, 0.1, rot, 0), 0, 0.25, -0.02); for (const s of [-1, 1]) put(kl, rbox(0.03, 0.46, 0.07, blech, 0), s * 0.16, 0, -0.02);
  const glut = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.12, 0.02) }), loch = put(put(b.group, part('glut'), x - 0.17, y1 + 0.17, z1 - 0.028), new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.36), glut), 0, 0, 0, 0, PI);
  const schein = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: weich() });
  const hof = put(loch.parent!, new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), schein), -0.2, 0, -0.012, 0, PI);
  for (const m of [loch, hof]) m.userData.ownGeometry = true;
  loch.parent!.userData.dispose = () => { glut.dispose(); schein.map?.dispose(); schein.dispose(); };
  const lap = put(b.group, part('klappe'), x - 0.17, y1 + 0.36, z1 - 0.04); put(lap, rbox(0.27, 0.37, 0.012, blech, 0), 0, -0.185, 0); put(lap, rbox(0.12, 0.02, 0.03, eisen, 0), 0, -0.31, -0.015); bake(lap);
  // Drei Spulen, die immer wieder benutzt werden
  const spulen = [0, 1, 2].map((i) => {
    const g = put(b.group, part('spule')), flansch = b.m({ color: ['cream', 'sun', 'mint'][i], roughness: 0.4, grime: 0.8, patternInObjectSpace: true } as never), band = b.m({ color: 'brown', roughness: 0.3, grime: 0.3, patternInObjectSpace: true } as never);
    const scheibe = new THREE.Shape().absarc(0, 0, R, 0, PI * 2, false); for (let k = 0; k < 3; k++) { const w = (k / 3) * PI * 2; scheibe.holes.push(new THREE.Path().absarc(Math.cos(w) * R * 0.58, Math.sin(w) * R * 0.58, R * 0.27, 0, PI * 2, true)); }
    for (const s of [-1, 1]) { const geo = new THREE.ShapeGeometry(scheibe, 7); geo.rotateY((s * PI) / 2); eigen(g, geo, flansch, s * 0.032); }
    put(g, cyl(R * 0.8, R * 0.8, 0.05, band, 18), 0, 0, 0, 0, 0, PI / 2);
    bake(g); g.visible = false;
    return { g, s: -1, v: 0 };
  });
  let naechste = 1.5, feuer = 0, auf = 0;
  b.api('rollt', (() => spulen.filter((q) => q.s >= 0).length) as never);
  b.onUpdate((dt, t) => {
    if ((naechste -= dt) <= 0) { const frei = spulen.find((q) => q.s < 0); if (frei) { frei.s = 0; frei.v = 0.4; } naechste = rnd() < 0.3 ? 0.9 : 4 + rnd() * 8; }
    let nah = 0;
    for (const q of spulen) {
      q.g.visible = q.s >= 0; if (q.s < 0) continue;
      q.v = Math.min(2.6, q.v + dt * 1.3); q.s += q.v * dt;
      if (q.s > L) { q.s = -1; q.g.visible = false; feuer = 1; continue; }
      nah = Math.max(nah, q.s > L - 0.5 ? 1 : 0);
      // An jedem Blechstoß ein kleiner Hüpfer
      const stoss = (q.s / 0.95) % 1, hub = stoss < 0.16 ? Math.sin((stoss / 0.16) * PI) * 0.012 : 0, k = q.s - L / 2, r = R + 0.008 + hub;
      q.g.position.set(x - 0.068, (y0 + y1) / 2 - Math.sin(a) * k + Math.cos(a) * r, (z0 + z1) / 2 + Math.cos(a) * k + Math.sin(a) * r); q.g.rotation.x = q.s / R;
    }
    auf += ((nah || feuer > 0.55 ? 1 : 0.06) - auf) * (1 - Math.exp(-dt * 12)); lap.rotation.x = auf * 1.25;
    feuer = Math.max(0, feuer - dt * 0.9);
    const f = 0.35 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + feuer * 1.6;
    glut.color.setRGB(1.5 * f, 0.42 * f, 0.07 * f); schein.color.setRGB(0.42 * f, 0.13 * f, 0.02 * f);
  });
});
/** Runder weicher Fleck für Lichtschein. */
function weich(): THREE.Texture {
  const n = 32, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const r = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 15.5, v = Math.max(0, 1 - r) ** 2 * 255; d.set([v, v, v, 255], i * 4); }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

registerProp('steigrohre', (b) => {
  /** Dicke Heizrohre entlang der Treppenwand, mit Bandagen, Schellen und Flanschen. Ursprung: Raumecke am Boden. params: wege: [y, z][][] je Rohr (Wand bei x = 0), r */
  const rohr = b.m({ color: 'clay', grime: 2, roughness: 0.75 } as never), kupfer = b.m({ color: 'orange', roughness: 0.35, metalness: 0.5, grime: 1.6 } as never), eisen = b.m({ color: 'black', roughness: 0.5, metalness: 0.3 } as never), schelle = b.m({ color: 'coral', roughness: 0.6, grime: 1.4 } as never);
  b.p<P2[][]>('wege', []).forEach((weg, i) => {
    const r = b.p('r', 0.1) * (i % 2 ? 0.62 : 1), m = i % 2 ? kupfer : rohr, x = r + 0.05;
    for (let k = 0; k + 1 < weg.length; k++) {
      const [ya, za] = weg[k], [yb, zb] = weg[k + 1], l = Math.hypot(yb - ya, zb - za);
      rod(b.group, [x, ya, za], [x, yb, zb], r, m, 12);
      if (k) put(b.group, new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 12, 8), m), x, ya, za).userData.ownGeometry = false;
      for (let s = 0.4; s < l; s += 1.25) { const u = s / l, v = (s + 0.05) / l; rod(b.group, [x, ya + (yb - ya) * u, za + (zb - za) * u], [x, ya + (yb - ya) * v, za + (zb - za) * v], r * 1.12, i % 2 ? eisen : schelle, 12); rod(b.group, [0, ya + (yb - ya) * u, za + (zb - za) * u], [x, ya + (yb - ya) * u, za + (zb - za) * u], 0.014, eisen, 5); }
    }
  });
});

// ---------------------------------------------------------------- Hoftreppe: Kreide, die nachleuchtet

/** Nachleuchten: Zellen der Wand laden sich im Lichtkegel auf und verlieren das Licht langsam wieder. Rein, ohne Browser testbar. */
export class Leuchtspeicher {
  readonly werte: Float32Array;
  constructor(readonly w: number, readonly h: number, readonly nx: number, readonly ny: number) { this.werte = new Float32Array(nx * ny); }
  /** Auge und Blick in den Achsen der Wand: x entlang, y hoch, z Abstand. `blick` ist normiert. */
  schritt(dt: number, auge: { x: number; y: number; z: number }, blick: { x: number; y: number; z: number }, an: boolean): void {
    const fall = Math.exp(-dt / 6.5);
    for (let j = 0, i = 0; j < this.ny; j++) for (let k = 0; k < this.nx; k++, i++) {
      let v = this.werte[i] * fall;
      if (an) {
        const x = ((k + 0.5) / this.nx) * this.w - auge.x, y = ((j + 0.5) / this.ny) * this.h - auge.y, z = -auge.z, d = Math.hypot(x, y, z) || 1, c = (x * blick.x + y * blick.y + z * blick.z) / d;
        if (c > 0.86) v += dt * 1.9 * Math.min(1, (c - 0.86) / 0.08) * Math.min(1, 3 / d);
      }
      this.werte[i] = Math.min(1, v);
    }
  }
}

/** Was die Schläfer von draußen noch wissen. `kreide` im Licht, `geheim` nur im Nachleuchten. Alles folgt der Treppe: y(x) ist der gemalte Boden. */
function maleDraussen(g: CanvasRenderingContext2D, W: number, H: number, w: number, h: number, boden: (x: number) => number, frei: P2[], r: () => number, teil: 'kreide' | 'geheim'): void {
  const S = W / w, X = (x: number): number => x * S, Y = (y: number): number => H - y * (H / h), geht = (x: number, breit = 0.5): boolean => frei.every(([a, c]) => x + breit < a || x - breit > c);
  g.lineCap = g.lineJoin = 'round';
  const zug = (p: P2[], dick = 0.028, zu = false): void => {
    for (let k = 0; k < 2; k++) { g.lineWidth = dick * S * (k ? 0.55 : 1); g.globalAlpha = k ? 0.9 : 0.6; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x + (r() - 0.5) * 0.018), Y(y + (r() - 0.5) * 0.018))); if (zu) g.closePath(); g.stroke(); }
    g.globalAlpha = 1;
  };
  const kreis = (x: number, y: number, rx: number, ry = rx, n = 16): P2[] => Array.from({ length: n + 2 }, (_, i): P2 => { const a = (i / n) * PI * 2 + 0.4; return [x + Math.cos(a) * rx * (0.94 + r() * 0.12), y + Math.sin(a) * ry * (0.94 + r() * 0.12)]; });
  if (teil === 'kreide') {
    const linie: P2[] = []; for (let x = 0.1; x < w; x += 0.2) linie.push([x, boden(x)]);
    zug(linie, 0.035);
    for (let x = 0.2; x < w - 0.1; x += 0.13 + r() * 0.12) if (geht(x, 0.1)) zug([[x, boden(x)], [x + (r() - 0.5) * 0.06, boden(x) + 0.05 + r() * 0.08]], 0.014);
    const baum = (x: number, s: number): void => { const y = boden(x); zug([[x - 0.05 * s, y], [x - 0.035 * s, y + 0.62 * s]]); zug([[x + 0.05 * s, y], [x + 0.035 * s, y + 0.62 * s]]); for (let k = 0; k < 4; k++) zug(kreis(x + (r() - 0.5) * 0.34 * s, y + (0.82 + r() * 0.28) * s, 0.24 * s, 0.2 * s), 0.022); };
    const haus = (x: number, s: number): void => { const y = boden(x) + 0.06; zug([[x - 0.4 * s, y], [x - 0.4 * s, y + 0.6 * s], [x, y + 1.0 * s], [x + 0.4 * s, y + 0.6 * s], [x + 0.4 * s, y]], 0.03, true); zug([[x - 0.1 * s, y], [x - 0.1 * s, y + 0.34 * s], [x + 0.1 * s, y + 0.34 * s], [x + 0.1 * s, y]]); for (const q of [-1, 1]) zug([[x + q * 0.25 * s - 0.07 * s, y + 0.36 * s], [x + q * 0.25 * s + 0.07 * s, y + 0.36 * s], [x + q * 0.25 * s + 0.07 * s, y + 0.52 * s], [x + q * 0.25 * s - 0.07 * s, y + 0.52 * s]], 0.02, true); };
    let k = 0; for (let x = 0.6; x < w - 0.4; x += 1.05 + r() * 0.35, k++) if (geht(x)) (k % 3 === 1 ? haus : baum)(x, 0.85 + r() * 0.3);
    for (let i = 0; i < 9; i++) { const x = r() * w, y = boden(x) + 1.55 + r() * 0.75; if (!geht(x)) continue; if (i % 3) zug([[x - 0.12, y + 0.05], [x - 0.05, y + 0.08], [x, y], [x + 0.05, y + 0.08], [x + 0.12, y + 0.05]], 0.02); else for (const [dx, dr] of [[-0.18, 0.12], [0, 0.17], [0.19, 0.12]]) zug(kreis(x + dx, y + 0.1, dr, dr * 0.75), 0.02); }
    return;
  }
  // Eine Kette aus Leuten, Hand in Hand, die Treppe hinauf. Alle sehen heraus. Oben ist die letzte Hand leer.
  const leute: P2[] = []; for (let x = w - 0.35; x > 0.95; x -= 0.52) leute.push([x, boden(x)]);
  leute.forEach(([x, y], i) => {
    const s = 0.92 + r() * 0.2, kopf = y + 1.3 * s;
    g.globalAlpha = 0.85; g.beginPath(); g.ellipse(X(x), Y(kopf), 0.095 * s * S, 0.125 * s * S, 0, 0, PI * 2); g.fill();
    g.beginPath(); ([[-0.13, 1.14], [0.13, 1.14], [0.12, 0.55], [0.1, 0.02], [0.02, 0.02], [0, 0.5], [-0.02, 0.02], [-0.1, 0.02], [-0.12, 0.55]] as P2[]).forEach(([a, c], q) => g[q ? 'lineTo' : 'moveTo'](X(x + a * s), Y(y + c * s))); g.closePath(); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const q of [-1, 1]) { g.beginPath(); g.arc(X(x + q * 0.036 * s), Y(kopf + 0.02), 0.021 * s * S, 0, PI * 2); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    const [nx, ny] = leute[i + 1] ?? [x - 0.46, y + 0.42];
    zug([[x - 0.12, y + 1.08 * s], [(x + nx) / 2, (y + ny) / 2 + 0.62], ...(leute[i + 1] ? [[nx + 0.12, ny + 1.08] as P2] : [])], 0.05);
  });
}

registerProp('leuchtkreide', (b) => {
  /**
   * Kreidezeichnung über die ganze Treppenwand. Die Kreide leuchtet nach: Wo die Taschenlampe war, bleibt das Bild stehen und verblasst.
   * Im Nachleuchten sieht man mehr als im Licht. Ursprung: linke untere Ecke auf der Wand. params: w, h, boden: [x, y][], frei: [von, bis][] (dort hängt etwas anderes), saat. api: setTorch(an), geladen()
   */
  const w = b.p('w', 10), h = b.p('h', 5.7), knick = b.p<P2[]>('boden', [[0, 1], [10, 1]]), frei = b.p<P2[]>('frei', []), saat = b.p('saat', b.id);
  const boden = (x: number): number => { for (let i = 0; i + 1 < knick.length; i++) { const [xa, ya] = knick[i], [xc, yc] = knick[i + 1]; if (x <= xc) return ya + ((yc - ya) * (x - xa)) / (xc - xa); } return knick[knick.length - 1][1]; };
  put(b.group, decal(b, w, h, (g, W, H) => { g.strokeStyle = g.fillStyle = 'rgb(214,206,184)'; maleDraussen(g, W, H, w, h, boden, frei, rng(saat), 'kreide'); }, 2048), w / 2, h / 2, 0.005);
  const nx = 60, ny = 34, speicher = new Leuchtspeicher(w, h, nx, ny), bytes = new Uint8Array(nx * ny * 4), ladung = new THREE.DataTexture(bytes, nx, ny);
  ladung.magFilter = ladung.minFilter = THREE.LinearFilter; ladung.needsUpdate = true;
  const halter = put(b.group, part('nachleuchten'), w / 2, h / 2, 0.009);
  let an = false, takt = 0, summe = 0;
  b.api('setTorch', ((v: boolean) => { an = v; }) as never);
  b.api('geladen', (() => summe) as never);
  if (typeof document === 'undefined') return;
  const malen = (teil: 'kreide' | 'geheim') => lazyTexture(1536, Math.round((1536 * h) / w), (g, W, H) => { g.strokeStyle = g.fillStyle = '#fff'; maleDraussen(g, W, H, w, h, boden, frei, rng(saat), teil); }).texture;
  const bild = malen('kreide'), geheim = malen('geheim');
  const u = { tBild: { value: bild }, tGeheim: { value: geheim }, tLadung: { value: ladung }, uAuge: { value: new THREE.Vector3() }, uBlick: { value: new THREE.Vector3(0, 0, -1) }, uAn: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vOrt; void main() { vUv = uv; vOrt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vOrt; uniform sampler2D tBild, tGeheim, tLadung; uniform vec3 uAuge, uBlick; uniform float uAn;
      void main() {
        float ladung = texture2D(tLadung, vUv).r, kegel = uAn * smoothstep(0.85, 0.95, dot(normalize(vOrt - uAuge), uBlick));
        float an = ladung * (1.0 - kegel);
        // Die Gestalten kommen später als die Zeichnung und gehen zuletzt
        float leute = texture2D(tGeheim, vUv).a * smoothstep(0.08, 0.4, ladung) * (1.0 - kegel);
        gl_FragColor = vec4(vec3(0.36, 0.85, 0.42) * texture2D(tBild, vUv).a * an * 0.5 + vec3(0.5, 0.95, 0.5) * leute * 0.34, 1.0);
      }`,
  });
  const mesh = put(halter, new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)); mesh.userData.ownGeometry = true;
  halter.userData.dispose = () => { mat.dispose(); bild.dispose(); geheim.dispose(); ladung.dispose(); };
  const inv = new THREE.Matrix4(), auge = new THREE.Vector3(), blick = new THREE.Vector3();
  b.onUpdate((dt) => {
    takt += dt;
    inv.copy(halter.matrixWorld).invert(); auge.setFromMatrixPosition(b.ctx.camera.matrixWorld).applyMatrix4(inv); blick.set(0, 0, -1).transformDirection(b.ctx.camera.matrixWorld).transformDirection(inv);
    u.uAuge.value.copy(auge); u.uBlick.value.copy(blick); u.uAn.value += ((an ? 1 : 0) - u.uAn.value) * (1 - Math.exp(-dt * 14));
    if (takt < 0.05) return;
    if (!an && summe < 0.002) { takt = 0; return; }
    speicher.schritt(Math.min(takt, 0.2), auge.set(auge.x + w / 2, auge.y + h / 2, auge.z), blick, an); takt = 0; summe = 0;
    speicher.werte.forEach((v, i) => { bytes[i * 4] = v * 255; summe += v; }); summe /= nx * ny;
    ladung.needsUpdate = true;
  });
});
