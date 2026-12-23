import * as THREE from 'three';
import type { DoorOptions, MaterialRef } from '../core/defs';
import { gedreht, gestanzt, rahmen, ring, schlauch, tafel } from '../props/geraet';
import { bilderrahmen, rundrahmen, steg, type Profil } from './profile';
import { bake, cyl, part, put, rbox } from './shapes';
import { schildplatte } from './schild';

/**
 * Türblätter mit Beschlägen (docs/art.md, „Hülle der Räume“). Lokale Achsen: x von der Angel zur Klinke, y nach oben, z quer zum Blatt.
 * Farbe und Beschriftung kommen aus den Türdaten, die Bauart aus dem, was die Tür ist.
 */
export type Bauart = 'studio' | 'schall' | 'blech' | 'holz' | 'glas';

/** Hinten und unten im Haus sind die Türen aus Stahlblech. */
const ROHBAU = new Set(['hinterhaus', 'rohlingslager', 'kellertreppe', 'heizungskeller', 'schlafsaal', 'hoftreppe', 'innenhof']);

export function bauartVon(rooms: readonly string[], o: DoorOptions): Bauart {
  if (o.glass) return 'glas';
  if (o.color === 'wood') return 'holz';
  if (rooms.includes('heizungskeller')) return 'blech';
  if (o.heavy) return 'schall';
  return rooms.some((r) => ROHBAU.has(r)) ? 'blech' : 'studio';
}

/** Querschnitt der aufgesetzten Zierleiste. */
const ZIER: Profil = [[0, 0], [0.004, 0.008], [0.014, 0.01], [0.02, 0.004], [0.026, 0.004], [0.028, 0]];
const HELL = new Set(['cream', 'sun', 'mint', 'sky', 'white', 'lilac', 'clay']);

/** Gepolsterte Fläche mit Rautensteppung, Vorderseite +Z, Mitte im Ursprung. */
function polster(w: number, h: number, nx: number, ny: number, tief: number): THREE.BufferGeometry {
  const fein = 4, g = new THREE.PlaneGeometry(w, h, nx * fein, ny * fein), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const a = ((p.getX(i) / w + 0.5) * nx), b = ((p.getY(i) / h + 0.5) * ny), u = Math.abs(Math.sin(Math.PI * (a + b) / 2)), v = Math.abs(Math.sin(Math.PI * (a - b) / 2));
    const rand = Math.min(1, 6 * Math.min(a / nx, 1 - a / nx), 14 * Math.min(b / ny, 1 - b / ny));
    p.setZ(i, tief * (0.08 + 0.92 * Math.pow(Math.min(u, v), 0.6)) * Math.sqrt(Math.max(0, rand)));
  }
  g.computeVertexNormals();
  return g;
}

export interface Tuerblatt {
  /** Klinken: drehen sich beim Öffnen und Rütteln. `userData.hub` ist der Winkel ganz unten. */
  griffe: THREE.Group[];
  /** Vorder- und Rückseite, je mit userData.setText. */
  schilder: THREE.Mesh[];
  /** Die beiden Seiten [z > 0, z < 0]. Wer von der einen Seite schaut, braucht die andere nicht zu zeichnen. */
  seiten: THREE.Group[];
}

export function baueTuerblatt(pivot: THREE.Group, mat: (ref: MaterialRef) => THREE.Material, pw: number, ph: number, thick: number, bauart: Bauart, o: DoorOptions): Tuerblatt {
  const m = (color: string, mehr: Record<string, unknown> = {}): THREE.Material => mat({ color, ...mehr } as never);
  const farbe = o.color ?? 'mint', hell = HELL.has(farbe);
  const lack = m(farbe, { roughness: 0.55 }), messing = m('sun', { roughness: 0.4, metalness: 0.55, grime: 1.2 }), dunkel = m('black', { roughness: 0.5, grime: 0.6 });
  const eisen = m('clay', { roughness: 0.42, metalness: 0.55, grime: 1.3 }), beschlag = bauart === 'blech' ? eisen : messing;
  const seiten: THREE.Group[] = [], griffe: THREE.Group[] = [], schilder: THREE.Mesh[] = [], y0 = 0.02, cx = pw / 2, z0 = thick / 2;
  const nah = bauart === 'glas' ? 0.045 : 0.068, gx = pw - nah;

  // ---- Blatt
  if (bauart === 'glas') {
    put(pivot, rbox(pw - 0.14, ph - 0.2, 0.012, mat('glass'), 0), cx, y0 + ph / 2 + 0.05, 0);
    for (const x of [0.045, pw - 0.045]) put(pivot, rbox(0.09, ph, thick, lack, 0.02), x, y0 + ph / 2, 0);
    put(pivot, rbox(pw - 0.18, 0.2, thick, lack, 0.02), cx, y0 + 0.1, 0); put(pivot, rbox(pw - 0.18, 0.09, thick, lack, 0.02), cx, y0 + ph - 0.045, 0);
  } else {
    const blatt = put(pivot, rbox(pw, ph, thick, bauart === 'holz' ? m('wood', { pattern: 'panel', patternColor: 'black', patternInObjectSpace: true, roughness: 0.5 }) : lack, 0.02), cx, y0 + ph / 2, 0);
    blatt.castShadow = true;
  }
  // Drei Bänder an der Angel
  for (const y of bauart === 'glas' ? [0.3, 1.85] : [0.25, 1.05, 1.85]) for (const [h, dy] of [[0.045, -0.025], [0.045, 0.025]] as const) put(pivot, cyl(0.011, 0.011, h, beschlag, 8), 0, y + dy, z0 + 0.004);

  // ---- Beide Seiten
  for (const s of [1, -1]) {
    // Seitengruppe schaut nach +Z, x läuft gespiegelt: seite(x) rechnet um
    const g = put(pivot, part(s > 0 ? 'vorn' : 'hinten'), cx, 0, s * z0, 0, s > 0 ? 0 : Math.PI), sx = (x: number): number => (x - cx) * s;
    /** Kleinteile und Klinke: ab ein paar Metern nicht mehr zu sehen (interact/Door.ts). */
    const klein = put(g, part('klein'));
    const schraube = (x: number, y: number, z: number, r = 0.005): void => { put(klein, cyl(r, r * 1.2, 0.003, beschlag, 6), x, y, z, Math.PI / 2); };
    const platte = (w: number, h: number, y: number, mat: THREE.Material, t = 0.003, r = 0.01): void => {
      put(g, gestanzt(tafel(w, h, r), t, mat, 0.001, 3), 0, y, 0);
      for (const a of [-1, 1]) for (const b of [-1, 1]) schraube(a * (w / 2 - 0.018), y + b * (h / 2 - 0.018), t);
    };

    if (bauart === 'studio') {
      // Unten das Tapetenmotiv als aufgesetztes Relief, oben ein Feld für das Schild
      const w = Math.min(0.62, pw - 0.24), zier = m(hell ? 'brown' : 'cream', { roughness: 0.55, grime: 1.2 });
      rundrahmen(g, w - 0.075, 0.545, 0.075, steg(0.0375, 0.012, 0, 0.004), lack, 0, 0.62, 0, 5);
      rundrahmen(g, w - 0.19, 0.43, 0.06, steg(0.02, 0.006), zier, 0, 0.62, 0, 5);
      put(g, gestanzt(tafel(w - 0.3, 0.32, 0.055), 0.012, lack, 0.004, 5), 0, 0.62, 0);
      bilderrahmen(g, w - 0.056, 0.36, ZIER, lack, 0, 1.6, 0);
      platte(pw - 0.04, 0.17, y0 + 0.1, messing);
    } else if (bauart === 'schall') {
      const w = pw - 0.2, h = ph - 0.34, my = y0 + 0.23 + h / 2, nx = 6, ny = Math.round((h / w) * nx / 2) * 2, leder = m(farbe, { roughness: 0.42, grime: 1.3 });
      const kissen = put(g, new THREE.Mesh(polster(w, h, nx, ny, 0.024), leder), 0, my, 0); kissen.userData.ownGeometry = kissen.userData.baked = true;
      // Ziernägel in den Tiefen der Steppung und rundum
      const nagel = (x: number, y: number, z: number): void => { put(klein, new THREE.Mesh(NAGEL, messing), x, y, z); };
      for (let i = 1; i < nx; i++) for (let k = 1; k < ny; k++) if ((i + k) % 2 === 0) { const x = (i / nx - 0.5) * w, y = my + (k / ny - 0.5) * h; if (!o.porthole || Math.hypot(x, y - 1.55) > 0.24) nagel(x, y, 0.0035); }
      for (let y = my - h / 2; y <= my + h / 2 + 0.01; y += h / 18) for (const a of [-1, 1]) nagel(a * (w / 2 + 0.012), y, 0);
      for (let i = 1; i < 8; i++) for (const b of [-1, 1]) nagel((i / 8 - 0.5) * w, my + b * (h / 2 + 0.012), 0);
      platte(pw - 0.04, 0.17, y0 + 0.1, messing);
      // Dichtung aus Gummi rund ums Blatt
      for (const x of [0.008, pw - 0.008]) put(g, rbox(0.012, ph - 0.01, 0.008, dunkel, 0), sx(x), y0 + ph / 2, 0.003);
      put(g, rbox(pw, 0.012, 0.008, dunkel, 0), 0, y0 + ph - 0.01, 0.003);
    } else if (bauart === 'blech') {
      // Zwei gekantete Felder, Nietenreihen, unten Lüftungsschlitze, in der Mitte ein Warnstreifen
      const w = pw - 0.27;
      put(g, gestanzt(tafel(w, 0.52, 0.02), 0.009, lack, 0.004, 3), 0, 0.93 - 0.02, 0);
      put(g, gestanzt(tafel(w, 0.5, 0.02), 0.009, lack, 0.004, 3), 0, 1.68, 0);
      put(g, rahmen(w, 0.3, w - 0.05, 0.25, 0.01, lack, 0.006, 0.012), 0, 0.42, 0);
      put(g, rbox(w - 0.05, 0.25, 0.002, dunkel, 0), 0, 0.42, 0.002);
      for (let i = 0; i < 6; i++) put(g, rbox(w - 0.05, 0.026, 0.003, lack, 0), 0, 0.315 + i * 0.042, 0.007, -0.7);
      put(g, rbox(pw - 0.012, 0.045, 0.002, m('coral', { roughness: 0.6, grime: 2 }), 0), 0, 1.3, 0.0012);
      for (const x of [0.035, pw - 0.022]) for (let y = 0.14; y < ph; y += 0.155) if (x < 0.1 || Math.abs(y - 1.0) > 0.16) schraube(sx(x), y, 0.001, 0.007);
      platte(pw - 0.04, 0.16, y0 + 0.09, eisen);
    } else if (bauart === 'holz') {
      // Sechs Kassetten, zwei lange Schmiedebänder
      const holz = m('wood', { roughness: 0.42, grime: 0.8 }), fw = (pw - 0.3) / 2;
      for (const a of [-1, 1]) for (const [y, h] of [[0.42, 0.38], [0.95, 0.46], [1.74, 0.44]] as const) {
        const x = a * (fw / 2 + 0.035) + sx(cx - 0.02);
        if (y > 1.5 && o.label) continue;
        bilderrahmen(g, fw - 0.056, h - 0.056, ZIER, holz, x, y, 0); put(g, gestanzt(tafel(fw - 0.13, h - 0.13, 0.004), 0.012, holz, 0.008, 2), x, y, 0);
      }
      if (o.label) bilderrahmen(g, pw - 0.32, 0.36, ZIER, holz, 0, 1.66, 0);
      for (const y of [0.17, 1.27]) {
        put(g, gestanzt(tafel(0.5, 0.045, 0.012), 0.005, dunkel, 0.001, 3), sx(0.25), y, 0);
        const spitze = new THREE.Shape(); spitze.moveTo(0, -0.045); spitze.lineTo(0.09, 0); spitze.lineTo(0, 0.045); spitze.lineTo(0.02, 0); spitze.closePath();
        put(g, gestanzt(spitze, 0.005, dunkel, 0.001, 2), sx(0.49), y, 0, 0, 0, s > 0 ? 0 : Math.PI);
        for (const x of [0.08, 0.22, 0.36, 0.48]) put(g, new THREE.Mesh(NAGEL, beschlag), sx(x), y, 0.005);
      }
    } else {
      // Glastür: Griffstange quer, Trittblech unten
      put(g, cyl(0.014, 0.014, pw - 0.1, messing, 10), 0, 1.0, 0.055, 0, 0, Math.PI / 2);
      for (const a of [-1, 1]) { put(g, cyl(0.009, 0.009, 0.055, messing, 8), a * (cx - 0.06), 1.0, 0.028, Math.PI / 2); gedreht(g, [[0.024, 0], [0.024, 0.003], [0.015, 0.008], [0, 0.008]], messing, a * (cx - 0.06), 1.0, 0, 12); }
      platte(pw - 0.04, 0.15, y0 + 0.095, messing);
    }

    // ---- Bullauge: Stahlring mit Bolzen, dahinter gewölbtes dunkles Drahtglas
    if (o.porthole) {
      const auge = put(g, new THREE.Group(), 0, 1.55, bauart === 'schall' ? 0.016 : 0);
      gedreht(auge, [[0.212, 0], [0.212, 0.024], [0.206, 0.03], [0.176, 0.032], [0.168, 0.026], [0.156, 0.026], [0.15, 0.014], [0.15, 0]], beschlag, 0, 0, 0, 32);
      gedreht(auge, [[0.152, 0.01], [0.12, 0.0155], [0.07, 0.019], [0, 0.0205]], m('black', { roughness: 0.12, grime: 0.5 }), 0, 0, 0, 24);
      for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; put(auge, cyl(0.009, 0.009, 0.01, beschlag, 6), Math.cos(a) * 0.191, Math.sin(a) * 0.191, 0.034, Math.PI / 2); }
    }

    // ---- Schild
    if (o.label) {
      const y = o.porthole ? 1.2 : bauart === 'blech' ? 1.68 : bauart === 'holz' ? 1.66 : 1.6, w = Math.min(0.56, pw - 0.26);
      const auf = bauart === 'schall' ? 0.024 : bauart === 'blech' ? 0.009 : bauart === 'glas' ? -(z0 - 0.008) : 0;
      const t = schildplatte(g, o.label, w, 3.6, { x: 0, y, z: auf, rahmen: beschlag });
      if (s > 0) schilder.unshift(t); else schilder.push(t);
    }

    // ---- Klinke
    if (bauart === 'glas') { put(g, cyl(0.013, 0.013, 0.006, dunkel, 12), sx(gx), 0.86, 0.003, Math.PI / 2); ring(g, 0.014, 0.003, messing, sx(gx), 0.86, 0.004); }
    else {
    const zur = -s; // Klinke zeigt zur Angel
    const lang = bauart === 'schall';
    put(g, gestanzt(tafel(0.044, lang ? 0.3 : 0.235, 0.012), 0.006, beschlag, 0.002, 4), sx(gx), 0.99, 0);
    for (const y of [0.99 + (lang ? 0.13 : 0.1), 0.99 - (lang ? 0.13 : 0.1)]) schraube(sx(gx), y, 0.006, 0.005);
    // Schlüsselloch
    put(klein, cyl(0.0055, 0.0055, 0.002, dunkel, 10), sx(gx), 0.945, 0.0065, Math.PI / 2); put(klein, rbox(0.005, 0.018, 0.002, dunkel, 0), sx(gx), 0.935, 0.0065);
    const griff = put(klein, part('griff'), sx(gx), 1.04, 0.006);
    gedreht(griff, [[0.017, 0], [0.017, 0.006], [0.011, 0.01], [0.011, 0.04]], beschlag, 0, 0, 0, 12);
    if (lang) {
      // Hebel der Schallschutztür: kräftiger Arm mit schwarzem Griffstück
      schlauch(griff, [[0, 0, 0.036], [zur * 0.03, 0, 0.044], [zur * 0.08, 0.004, 0.044], [zur * 0.12, 0.004, 0.044]], 0.012, beschlag, 8);
      put(griff, cyl(0.017, 0.015, 0.13, dunkel, 12), zur * 0.175, 0.004, 0.044, 0, 0, Math.PI / 2);
      gedreht(griff, [[0.02, 0], [0.02, 0.008], [0.012, 0.014], [0, 0.015]], beschlag, 0, 0, 0.034, 12);
    } else {
      schlauch(griff, [[0, 0, 0.034], [zur * 0.02, 0, 0.044], [zur * 0.07, 0.003, 0.044], [zur * 0.115, -0.003, 0.043], [zur * 0.125, -0.008, 0.036]], 0.0105, beschlag, 12);
      for (const [x, y, z] of [[0, 0, 0.034], [zur * 0.125, -0.008, 0.036]]) put(griff, new THREE.Mesh(KNAUF, beschlag), x, y, z);
    }
    griff.userData.flach = true; bake(griff);
    griff.userData.hub = -zur * (lang ? 0.7 : 0.55);
    griffe.push(griff);
    }
    seiten.push(g); g.userData.flach = true; bake(g); klein.userData.flach = true; bake(klein); g.userData.klein = klein;
  }
  // Schatten wirft nur das Blatt selbst
  bake(pivot);
  return { griffe, schilder, seiten };
}
/** Geteilte Kleinteile. */
const NAGEL = new THREE.ConeGeometry(0.0085, 0.006, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.003);
const KNAUF = new THREE.SphereGeometry(0.0108, 8, 6);
