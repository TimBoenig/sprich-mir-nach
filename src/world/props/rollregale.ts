/**
 * Rollregale im Archiv: drei fahrbare Regale zwischen zwei festen. Nur eine Seite kann offen sein, schiebt man den einen Gang auf,
 * geht der andere zu. Dazu ein Rollgitter, das den Umweg außen herum versperrt (src/story/extras/rollregale.ts).
 */
import * as THREE from 'three';
import { bake, cyl, part, put, rbox, torus } from '../build/shapes';
import { registerProp, type PropBuild } from './registry';

/** Maße in Raumkoordinaten des Archivs. `frei`: Breite des Gangs, der gerade offen ist. */
export const ROLL = {
  x0: 6.25, x1: 12.8, tiefe: 0.6, h: 2.3,
  /** Feste Regale: Ein- und Ausgang liegen im Westen, zwischen `x0` und `fest0`. */
  fest0: 7.4, fest1: 14, nord: 2.0, sued: 5.7, festTiefe: 0.5,
  frei: 1.7, gitter: { x: 6, z0: 9.6, z1: 12 },
} as const;

/** Mitte des fahrbaren Regals k (0 bis 2). p = 1: alle nach Norden geschoben, der südliche Gang ist offen. p = 0: umgekehrt. */
export const regalZ = (k: number, p: number): number => {
  const schritt = (ROLL.sued - ROLL.nord - ROLL.frei - ROLL.tiefe) / 2;
  return ROLL.nord + ROLL.tiefe / 2 + k * schritt + (1 - p) * ROLL.frei;
};

const ETIKETT = new THREE.PlaneGeometry(0.036, 0.1), GRIFF = new THREE.CircleGeometry(0.012, 5), SPULE = [0.15, 0.115, 0.045].map((r) => new THREE.CircleGeometry(r, 14));
/** Karton ohne Rückwand und Boden: Von den Kartons stehen hier Tausende, und beides sieht nie jemand. */
const KARTON = (() => { const g = new THREE.BoxGeometry(1, 1, 1), i = Array.from(g.index!.array); g.setIndex([...i.slice(0, 18), ...i.slice(24, 30)]); return g; })();

/** Doppelseitiges Blechregal mit Bandschachteln, Ursprung am Boden in der Mitte, längs X. */
function regal(b: PropBuild, w: number, d: number, seed: number, rollen: boolean): THREE.Group {
  const g = part('regal'), blech = b.m({ color: 'petrol', roughness: 0.5, grime: 1.5 } as never), eisen = b.m({ color: 'black', roughness: 0.5, metalness: 0.4 } as never);
  const farben = ['cloth', 'petrol', 'brown', 'wood', 'cloth', 'clay'].map((c) => b.m({ color: c, grime: 1.7 } as never)), papier = b.m({ color: 'cream', grime: 1.6 } as never), loch = b.m({ color: 'black', grime: 0 } as never), braun = b.m({ color: 'brown', roughness: 0.35 } as never), hell = b.m({ color: 'clay', roughness: 0.55, metalness: 0.25, grime: 1.4 } as never);
  /** Flache Auflage auf dem Rücken einer Schachtel, nur zwei Dreiecke. */
  const auf = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, e: number): void => { const f = put(g, new THREE.Mesh(geo, m), x, y, z, 0, e > 0 ? 0 : Math.PI, 0); f.castShadow = false; };
  let s = seed;
  const rnd = (): number => { s = (s * 16807 + 11) % 2147483647; return (s % 1000) / 1000; };
  const y0 = rollen ? 0.12 : 0.03, h = ROLL.h;
  put(g, rbox(w, h - y0, 0.02, blech, 0), 0, y0 + (h - y0) / 2, 0);
  for (const e of [-1, 1]) put(g, rbox(0.03, h - y0, d, blech, 0.006), e * (w / 2 - 0.015), y0 + (h - y0) / 2, 0);
  const felder = Math.round(w / 1.1), facher = 5;
  for (let i = 1; i < felder; i++) for (const e of [-1, 1]) put(g, rbox(0.03, h - y0, 0.03, eisen, 0), -w / 2 + (i * w) / felder, y0 + (h - y0) / 2, e * (d / 2 - 0.02));
  for (let f = 0; f <= facher; f++) {
    const y = y0 + (f * (h - y0 - 0.03)) / facher + 0.015;
    put(g, rbox(w - 0.04, 0.025, d, eisen, 0), 0, y, 0);
    if (f === facher) continue;
    for (const e of [-1, 1]) for (let x = -w / 2 + 0.08; x < w / 2 - 0.2;) {
      // Bandkartons mit Etikett und Griffloch, dazwischen Lücken und einzelne offene Spulen
      const was = rnd(), bw = was > 0.9 ? 0.36 : 0.075 + rnd() * 0.08, bh = 0.3 + (Math.floor(rnd() * 3) - 1) * 0.022, cx = x + bw / 2, cz = e * d * (0.25 + rnd() * 0.03);
      if (x + bw > w / 2 - 0.05) break;
      if (was > 0.9) SPULE.forEach((geo, i) => auf(geo, i === 1 ? braun : hell, cx, y + 0.165, cz + e * (0.03 + i * 0.012), e)); else if (was > 0.07) {
        const k = put(g, new THREE.Mesh(KARTON, farben[Math.floor(rnd() * farben.length)]), cx, y + 0.013 + bh / 2, cz, 0, e > 0 ? 0 : Math.PI, 0); k.scale.set(bw - 0.005, bh, d * 0.36); k.castShadow = false;
        const vorn = cz + e * (d * 0.18 + 0.0015);
        auf(ETIKETT, papier, cx, y + 0.02 + bh * 0.68, vorn, e); auf(GRIFF, loch, cx, y + 0.02 + bh * 0.2, vorn, e);
      }
      x += bw;
    }
  }
  if (rollen) for (let i = 0; i < 4; i++) for (const e of [-1, 1]) put(g, cyl(0.06, 0.06, 0.04, eisen, 12), -w / 2 + 0.3 + (i * (w - 0.6)) / 3, 0.06, e * (d / 2 - 0.05), 0, 0, Math.PI / 2);
  bake(g);
  return g;
}

registerProp('rollregale', (b) => {
  /** Ursprung in der Raumecke. api: roll(p, Sekunden), gitter(unten, sofort). group.userData.rollP: Stand, 0 bis 1. */
  const { x0, x1, tiefe, h, fest0, fest1, nord, sued, festTiefe, gitter } = ROLL, eisen = b.m({ color: 'black', roughness: 0.4, metalness: 0.6 } as never);
  for (const [z, seed] of [[nord - festTiefe / 2, 311], [sued + festTiefe / 2, 977]] as const) {
    put(b.group, regal(b, fest1 - fest0, festTiefe, seed, false), (fest0 + fest1) / 2, 0, z);
    b.collide(fest1 - fest0, festTiefe, h, { cx: (fest0 + fest1) / 2, cz: z });
  }
  // Schienen im Boden
  for (const x of [x0 + 0.3, (x0 + x1) / 2, x1 - 0.3]) put(b.group, rbox(0.05, 0.012, sued - nord, eisen, 0), x, 0.006, (nord + sued) / 2);

  let p = b.p('p', 0.5), ziel = p, tempo = 0;
  const wagen = [0, 1, 2].map((k) => put(b.group, regal(b, x1 - x0, tiefe, 41 + k * 137, true), (x0 + x1) / 2, 0, regalZ(k, p)));
  wagen.forEach((_, k) => b.collide(x1 - x0, tiefe, h, { cx: (x0 + x1) / 2, cz: regalZ(k, p) }));
  const boxen = b.inst.colliders.slice(-3), versatz = b.group.position.z;
  const stelle = (): void => {
    b.group.userData.rollP = p;
    wagen.forEach((w, k) => { const z = regalZ(k, p); w.position.z = z; boxen[k].minZ = versatz + z - tiefe / 2; boxen[k].maxZ = versatz + z + tiefe / 2; });
  };
  stelle();

  // Rollgitter: hängt an der Decke und fällt
  const gw = gitter.z1 - gitter.z0, gh = 2.95, tor = put(b.group, part('gitter'), gitter.x, gh, (gitter.z0 + gitter.z1) / 2);
  for (let y = 0.05; y < gh; y += 0.14) put(tor, rbox(0.025, 0.03, gw, eisen, 0), 0, -y, 0);
  for (let z = -gw / 2 + 0.05; z < gw / 2; z += 0.2) put(tor, rbox(0.018, gh, 0.018, eisen, 0), 0, -gh / 2, z);
  bake(tor);
  put(b.group, rbox(0.24, 0.2, gw, b.m({ color: 'petrol', grime: 1.5 } as never), 0.02), gitter.x, gh - 0.05, (gitter.z0 + gitter.z1) / 2);
  b.collide(0.12, gw, gh, { cx: gitter.x, cz: (gitter.z0 + gitter.z1) / 2 });
  const sperre = b.inst.colliders[b.inst.colliders.length - 1];
  let unten = b.p('zu', false) ? 1 : 0, sollUnten = unten;
  const falle = (): void => { tor.scale.y = Math.max(0.03, unten); sperre.enabled = unten > 0.4; };
  falle();

  b.onUpdate((dt) => {
    if (p !== ziel) {
      const d = tempo * dt;
      p = Math.abs(ziel - p) <= d ? ziel : p + Math.sign(ziel - p) * d;
      stelle();
    }
    if (unten !== sollUnten) { unten = THREE.MathUtils.clamp(unten + (sollUnten > unten ? dt * 2.6 : -dt * 0.7), 0, 1); falle(); }
  });
  b.api('roll', ((to: number, seconds = 0) => {
    ziel = THREE.MathUtils.clamp(to, 0, 1);
    if (seconds <= 0) { p = ziel; stelle(); } else tempo = Math.abs(ziel - p) / seconds;
  }) as never);
  b.api('gitter', ((zu: boolean, sofort = false) => { sollUnten = zu ? 1 : 0; if (sofort) { unten = sollUnten; falle(); } }) as never);
});

registerProp('regalrad', (b) => {
  /** Dreispeichiges Handrad an der Stirnseite eines Rollregals. Vorn ist +Z. api: drehen(Umdrehungen je Sekunde), Schild: params.text */
  const eisen = b.m({ color: 'black', roughness: 0.3, metalness: 0.7 } as never), rot = b.m({ color: 'coral', roughness: 0.45, grime: 1 } as never);
  put(b.group, rbox(0.3, 0.42, 0.03, b.m({ color: 'petrol', roughness: 0.5, grime: 1.2 } as never), 0.01), 0, 1.15, 0);
  put(b.group, cyl(0.03, 0.03, 0.12, eisen, 10), 0, 1.15, 0.06, Math.PI / 2);
  const rad = put(b.group, part('rad'), 0, 1.15, 0.12);
  put(rad, torus(0.2, 0.018, rot));
  put(rad, cyl(0.045, 0.045, 0.05, eisen, 12), 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; put(rad, rbox(0.02, 0.2, 0.016, eisen, 0), -Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0, 0, 0, a); }
  // ein Griff, damit man die Drehung sieht
  put(rad, cyl(0.022, 0.022, 0.09, eisen, 8), 0, 0.2, 0.05, Math.PI / 2);
  put(b.group, b.sign(b.p('text', ''), { width: 0.3, aspect: 2.2 }), 0, 1.62, 0.02);
  let v = 0, soll = 0;
  b.onUpdate((dt) => { v += (soll - v) * Math.min(1, dt * 3); if (Math.abs(v) > 0.005) rad.rotation.z += v * Math.PI * 2 * dt; });
  b.api('drehen', ((n: number) => { soll = n; }) as never);
});
