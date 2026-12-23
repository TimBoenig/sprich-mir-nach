import * as THREE from 'three';
import { ball, put, rbox } from '../build/shapes';
import { registerProp, type PropBuild } from './registry';
import { bein, cord, dreh, geflecht, glatt, grad, gummi, keder, kissen, leder, messing, nuss, nussQuer, PI, rohr, rund, schale, sitzkissen, stab, stahl, stoff, type Station } from './moebelbau';

/** Sitzmöbel des Hauses um 1979 (Baukasten: moebelbau.ts). Sitzhöhen sind fest, weil Figuren und Story darauf sitzen. */

/** Rückenkissen mit Keder und zwei Knopfreihen, lehnt nach hinten. */
function ruecken(b: PropBuild, g: THREE.Object3D, w: number, h: number, d: number, stoffe: THREE.Material, x: number, y: number, z: number, kipp: number, knoepfe: [number, number][]): THREE.Group {
  const r = put(g, new THREE.Group(), x, y, z, grad(kipp)), naht = b.m({ color: 'brown', roughness: 0.9 } as never);
  // Dünnste Achse ist Z, dort laufen die Achsen als (X, Y)
  put(r, kissen(w, h, d, stoffe, { r: d * 0.34, bauch: d * 0.16, knoepfe, fein: knoepfe.length ? Math.max(6, Math.round(w / 0.095)) : 3 }));
  const k = put(r, keder(w - d * 0.2, h - d * 0.2, d * 0.36, 0.006, naht), 0, 0, d * 0.4); k.rotation.x = PI / 2;
  for (const [u, v] of knoepfe) { const m = put(r, ball(0.02, naht, 8), (u * w) / 2, (v * h) / 2, d * 0.5 + d * 0.16 * (1 - u ** 4) * (1 - v ** 4) - d * 0.19); m.scale.z = 0.6; }
  return r;
}

registerProp('sofa', (b) => {
  const w = b.p('w', 1.8), col = cord(b, b.p('color', 'sun')), sitz = cord(b, b.p('cushion', b.p('color', 'sun'))), naht = b.m({ color: 'brown', roughness: 0.9 } as never), g = b.group;
  // Gestell: umlaufende Zarge aus Nussbaum, Messingleiste, schräge Beine
  put(g, rbox(w, 0.1, 0.8, nussQuer(b), 0.02), 0, 0.21, 0);
  put(g, rbox(w + 0.004, 0.008, 0.804, messing(b), 0), 0, 0.235, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) bein(b, g, [s * (w / 2 - 0.16), 0.17, t * 0.28], [s * (w / 2 - 0.09), 0, t * 0.35], 0.026);
  put(g, rbox(w - 0.3, 0.14, 0.72, col, 0), 0, 0.33, -0.01);
  // Armlehnen: Polster, darauf eine geschwungene Holzauflage
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.1);
    put(g, kissen(0.17, 0.36, 0.78, col, { r: 0.05, bauch: 0.012, fein: 2, grob: true }), x, 0.43, 0);
    const k = put(g, keder(0.32, 0.74, 0.05, 0.006, naht), x + s * 0.078, 0.43, 0); k.rotation.z = PI / 2;
    put(g, kissen(0.15, 0.03, 0.74, nuss(b), { r: 0.012, bauch: 0.004, fein: 1, grob: true }), x, 0.633, 0.01);
  }
  put(g, kissen(w - 0.34, 0.5, 0.12, col, { r: 0.05, bauch: 0, fein: 1, grob: true }), 0, 0.56, -0.34, grad(-8));
  const n = Math.max(1, Math.round((w - 0.4) / 0.7)), cw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.2 + cw * (i + 0.5);
    sitzkissen(g, cw - 0.012, 0.16, 0.62, sitz, naht, { mulde: 0.014, bauch: 0.018 }).position.set(x, 0.47, 0.07);
    ruecken(b, g, cw - 0.014, 0.42, 0.17, col, x, 0.73, -0.245, -11, [[-0.45, 0.3], [0.45, 0.3], [-0.45, -0.3], [0.45, -0.3]]);
  }
  // Zwei Zierkissen, eins gemustert
  put(g, kissen(0.38, 0.36, 0.13, stoff(b, 'coral', 'sun'), { r: 0.045, bauch: 0.035 }), w / 2 - 0.4, 0.71, -0.03, grad(-24), 0, 0.2);
  put(g, kissen(0.32, 0.3, 0.11, b.m({ color: 'cream', pattern: 'stripes', patternColor: 'brown', patternScale: 0.16, patternInObjectSpace: true, roughness: 1 } as never), { r: 0.04, bauch: 0.03 }), w / 2 - 0.62, 0.67, 0.05, grad(-30), 0.2, -0.12);
  b.collide(w, 0.8, 0.85);
});

registerProp('sessel', (b) => {
  // Ohrensessel: geknöpfter Rücken, gebogene Ohren, Holz auf den Lehnen
  const farbe = b.p<string>('color', 'mint'), col = stoff(b, farbe, farbe === 'wood' ? 'orange' : 'black'), naht = b.m({ color: farbe === 'wood' ? 'sun' : 'brown', roughness: 0.9 } as never), g = b.group;
  put(g, rbox(0.72, 0.08, 0.72, nussQuer(b), 0.02), 0, 0.21, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) bein(b, g, [s * 0.27, 0.18, t * 0.26], [s * 0.33, 0, t * 0.33], 0.026);
  put(g, rbox(0.52, 0.15, 0.68, col, 0), 0, 0.32, 0);
  ruecken(b, g, 0.56, 0.72, 0.17, col, 0, 0.76, -0.27, -9, [[-0.42, 0.55], [0.42, 0.55], [0, 0.28], [-0.42, 0], [0.42, 0], [0, -0.28]]);
  for (const s of [-1, 1]) {
    put(g, kissen(0.15, 0.36, 0.72, col, { r: 0.055, bauch: 0.014, fein: 2, grob: true }), s * 0.315, 0.43, 0.01);
    put(g, kissen(0.12, 0.028, 0.56, nuss(b), { r: 0.012, bauch: 0.005, fein: 1, grob: true }), s * 0.32, 0.628, 0.06);
    // Ohr: folgt der Lehne und zieht oben nach vorn
    const ohr = put(g, kissen(0.1, 0.44, 0.26, col, { r: 0.045, bauch: 0.012, fein: 2, grob: true }), s * 0.3, 0.87, -0.2, grad(-9), s * -0.2, 0);
    const k = put(ohr, keder(0.4, 0.22, 0.05, 0.005, naht), s * 0.045, 0, 0); k.rotation.z = PI / 2;
  }
  sitzkissen(g, 0.49, 0.16, 0.6, col, naht, { mulde: 0.02, bauch: 0.02 }).position.set(0, 0.475, 0.08);
  put(g, kissen(0.34, 0.16, 0.07, col, { r: 0.03, bauch: 0.012 }), 0, 1.0, -0.2, grad(-9)); // Nackenrolle
  b.collide(0.8, 0.78, 0.85);
});

/** Sitzschale: vorn heruntergezogen, hinten in einem Schwung zur Lehne. */
const STUHL: Station[] = [[0.425, 0.245, 0.36, 0.004], [0.458, 0.205, 0.43, 0.012], [0.46, 0.08, 0.45, 0.024], [0.45, -0.07, 0.45, 0.03], [0.475, -0.175, 0.43, 0.034], [0.58, -0.215, 0.4, 0.03], [0.72, -0.232, 0.42, 0.03], [0.86, -0.258, 0.41, 0.026], [0.925, -0.275, 0.33, 0.016]];
registerProp('stuhl', (b) => {
  // Stapelstuhl: eine Schale aus einem Guss auf gebogenem Stahlrohr
  const g = b.group, rohrm = stahl(b);
  put(g, schale(STUHL, 0.012, glatt(b, b.p('color', 'sun'), 0.4), 16, 6));
  for (const s of [-1, 1]) {
    rohr(g, [[s * 0.225, 0.012, 0.215], [s * 0.19, 0.428, 0.15], [s * 0.19, 0.425, -0.13], [s * 0.225, 0.012, -0.24]], 0.0115, rohrm, 0.05);
    for (const z of [0.215, -0.24]) rund(g, 0.016, 0.022, gummi(b), s * 0.225, 0.011, z);
  }
  for (const z of [0.11, -0.1]) stab(g, [-0.19, 0.427, z], [0.19, 0.427, z], 0.009, rohrm, 0.009, 6);
  for (const x of [-0.1, 0.1]) for (const z of [0.11, -0.1]) rund(g, 0.012, 0.004, rohrm, x, 0.4645, z, false, 8);
  b.collide(0.46, 0.46, 0.95);
});

registerProp('hocker', (b) => {
  const h = b.p('h', 0.55), g = b.group, m = stahl(b), dunkel = gummi(b);
  // Trompetenfuß, Hubsäule, rundes Polster mit Stahlring und Knopf
  dreh(g, [[0.205, 0], [0.205, 0.012], [0.17, 0.022], [0.08, 0.036], [0.034, 0.075], [0.026, 0.13], [0.026, h * 0.55]], m, 0, 0, 0, 28);
  rund(g, 0.017, h * 0.45, dunkel, 0, h * 0.72, 0);
  dreh(g, [[0.026, h * 0.5], [0.034, h * 0.5 + 0.004], [0.034, h * 0.5 + 0.03], [0.02, h * 0.5 + 0.036]], m, 0, 0, 0, 14);
  dreh(g, [[0.03, h - 0.075], [0.12, h - 0.06], [0.186, h - 0.04], [0.194, h - 0.034], [0.194, h - 0.016], [0.184, h - 0.012]], m, 0, 0, 0, 28);
  dreh(g, [[0.184, h - 0.014], [0.193, h + 0.004], [0.186, h + 0.022], [0.16, h + 0.033], [0.1, h + 0.037], [0.03, h + 0.034], [0, h + 0.028]], leder(b, b.p('color', 'orange')), 0, 0, 0, 28);
  put(g, ball(0.012, dunkel, 8), 0, h + 0.031, 0).scale.y = 0.5;
  b.collide(0.4, 0.4, h + 0.05);
});

registerProp('sitzbank', (b) => {
  // Foyerbank: abgesteppte Lederfelder auf Nussbaum, Kufen aus Vierkantstahl
  const w = b.p('w', 1.6), g = b.group, col = leder(b, b.p('color', 'orange')), m = stahl(b), n = Math.max(2, Math.round(w / 0.3)), f = (w - 0.02) / n;
  put(g, rbox(w, 0.055, 0.46, nussQuer(b), 0.01), 0, 0.352, 0);
  for (let i = 0; i < n; i++) put(g, kissen(f - 0.002, 0.095, 0.45, col, { r: 0.03, bauch: 0.012, fein: 2 }), -w / 2 + 0.01 + f * (i + 0.5), 0.425, 0);
  for (let i = 0; i < n; i++) for (const z of [-0.09, 0.09]) put(g, ball(0.01, gummi(b), 6), -w / 2 + 0.01 + f * (i + 0.5), 0.479, z).scale.y = 0.5;
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.22);
    for (const z of [-0.19, 0.19]) put(g, rbox(0.045, 0.31, 0.018, m, 0), x, 0.17, z);
    put(g, rbox(0.045, 0.016, 0.44, m, 0), x, 0.008, 0); put(g, rbox(0.045, 0.012, 0.4, m, 0), x, 0.32, 0);
  }
  put(g, rbox(w - 0.44, 0.022, 0.03, m, 0), 0, 0.14, 0);
  b.collide(w, 0.46, 0.48);
});

registerProp('stuhlreihe', (b) => {
  /** Klappstühle des Saals, schauen nach +Z. params: n, pitch, up (Liste hochgeklappter Sitze) */
  const n = b.p('n', 4), pitch = b.p('pitch', 0.65), up = new Set(b.p<number[]>('up', [])), g = b.group;
  const samt = stoff(b, 'coral', 'black'), holz = nuss(b), eisen = glatt(b, 'black', 0.5), ms = messing(b);
  for (let i = 0; i <= n; i++) {
    const x = (i - n / 2) * pitch;
    // Gusswange mit Sockel, Armlehne aus Nussbaum mit runder Nase
    put(g, rbox(0.035, 0.52, 0.2, eisen, 0), x, 0.31, -0.03); put(g, rbox(0.06, 0.03, 0.36, eisen, 0), x, 0.015, 0); put(g, rbox(0.04, 0.06, 0.34, eisen, 0), x, 0.59, 0.02);
    put(g, kissen(0.062, 0.034, 0.4, holz, { r: 0.015, bauch: 0.003, fein: 1, grob: true }), x, 0.636, 0.04);
    if (i === 0 || i === n) { put(g, rbox(0.008, 0.36, 0.13, holz, 0), x + (i ? 0.02 : -0.02), 0.34, -0.03); rund(g, 0.03, 0.006, ms, x + (i ? 0.026 : -0.026), 0.42, -0.03).rotation.z = PI / 2; }
  }
  for (let i = 0; i < n; i++) {
    const x = (i - n / 2 + 0.5) * pitch;
    put(g, kissen(pitch - 0.075, 0.54, 0.085, samt, { r: 0.034, bauch: 0.016, fein: 2, grob: true }), x, 0.73, -0.195, grad(-9));
    put(g, kissen(pitch - 0.06, 0.6, 0.02, holz, { r: 0.009, bauch: 0, fein: 1, grob: true }), x, 0.715, -0.252, grad(-9));
    rund(g, 0.019, 0.004, ms, x, 0.93, -0.302, true).rotation.x = PI / 2 - grad(9);
    const s = put(g, new THREE.Group(), x, up.has(i) ? 0.6 : 0.425, up.has(i) ? -0.07 : 0.045, up.has(i) ? grad(-102) : 0);
    put(s, kissen(pitch - 0.08, 0.08, 0.42, samt, { r: 0.034, bauch: 0.014, fein: 2, grob: true })); put(s, rbox(pitch - 0.09, 0.02, 0.4, holz, 0), 0, -0.052, 0);
  }
  b.collide(n * pitch + 0.05, 0.42, 0.95);
});

registerProp('frisierstuhl', (b) => {
  // Friseurstuhl: Hydraulikfuß, gestepptes Leder, verchromte Bügel
  const col = leder(b, b.p('color', 'petrol')), m = stahl(b), dunkel = gummi(b), weiss = glatt(b, 'clay', 0.35), g = b.group;
  dreh(g, [[0.31, 0], [0.31, 0.02], [0.28, 0.04], [0.14, 0.062], [0.085, 0.09], [0.075, 0.24], [0.06, 0.25]], weiss, 0, 0, 0, 28);
  dreh(g, [[0.312, 0.004], [0.318, 0.012], [0.312, 0.022]], m, 0, 0, 0, 28);
  rund(g, 0.042, 0.18, m, 0, 0.34, 0, false, 16); rohr(g, [[0.06, 0.1, 0], [0.2, 0.13, 0.02], [0.3, 0.2, 0.05]], 0.009, m); put(g, ball(0.02, dunkel, 8), 0.3, 0.2, 0.05);
  put(g, rbox(0.4, 0.03, 0.4, m, 0), 0, 0.425, 0);
  // Sitz und Lehne aus Streifen
  for (let i = 0; i < 4; i++) put(g, kissen(0.137, 0.115, 0.5, col, { r: 0.04, bauch: 0.012, fein: 2 }), -0.2055 + i * 0.137, 0.505, 0.02);
  const l = put(g, new THREE.Group(), 0, 0.88, -0.25, grad(-10));
  for (let i = 0; i < 4; i++) put(l, kissen(0.13, 0.62, 0.1, col, { r: 0.04, bauch: 0.012, fein: 2 }), -0.195 + i * 0.13, 0, 0);
  put(l, rbox(0.5, 0.58, 0.02, dunkel, 0), 0, 0, -0.055); put(l, keder(0.54, 0.64, 0.05, 0.008, m), 0, 0, -0.04).rotation.x = PI / 2;
  for (const s of [-1, 1]) stab(l, [s * 0.07, 0.3, -0.03], [s * 0.07, 0.42, -0.02], 0.008, m); put(l, kissen(0.3, 0.14, 0.09, col, { r: 0.035, bauch: 0.01 }), 0, 0.43, 0.0);
  for (const s of [-1, 1]) {
    rohr(g, [[s * 0.29, 0.44, -0.16], [s * 0.315, 0.735, -0.18], [s * 0.315, 0.735, 0.22], [s * 0.29, 0.44, 0.16]], 0.013, m, 0.07);
    put(g, kissen(0.075, 0.04, 0.32, col, { r: 0.018, bauch: 0.006, fein: 2 }), s * 0.315, 0.765, 0.02); put(g, rbox(0.066, 0.01, 0.04, m, 0), s * 0.315, 0.79, 0.13);
  }
  // Fußstütze mit Riffelung
  for (const s of [-1, 1]) rohr(g, [[s * 0.13, 0.42, 0.18], [s * 0.13, 0.3, 0.34], [s * 0.13, 0.18, 0.4]], 0.011, m, 0.06);
  const f = put(g, new THREE.Group(), 0, 0.19, 0.46, grad(16)); put(f, rbox(0.38, 0.02, 0.18, m, 0)); for (let i = 0; i < 6; i++) put(f, rbox(0.34, 0.006, 0.012, dunkel, 0), 0, 0.012, -0.07 + i * 0.028);
  b.collide(0.62, 0.7, 1.35);
});

registerProp('bett', (b) => {
  // Holzbett mit Geflecht im Kopfteil, Steppdecke, aufgeschlagenes Laken
  const g = b.group, holz = nussQuer(b), decke = stoff(b, b.p('color', 'lilac'), 'cream'), laken = b.m({ color: 'paper', roughness: 1, grime: 1.2 } as never);
  for (const s of [-1, 1]) put(g, rbox(0.03, 0.16, 1.94, nuss(b), 0), s * 0.46, 0.26, 0);
  put(g, rbox(0.95, 0.3, 0.035, holz, 0.01), 0, 0.3, 0.985); put(g, rbox(0.88, 0.04, 1.9, holz, 0), 0, 0.29, 0);
  for (const s of [-1, 1]) { put(g, rbox(0.055, 0.88, 0.05, nuss(b), 0), s * 0.448, 0.44, -1.0); put(g, ball(0.03, messing(b), 10), s * 0.448, 0.9, -1.0); stab(g, [s * 0.43, 0, 0.93], [s * 0.43, 0.2, 0.95], 0.016, nuss(b), 0.026); }
  for (const y of [0.52, 0.83]) put(g, rbox(0.85, 0.06, 0.035, holz, 0), 0, y, -1.0);
  put(g, rbox(0.84, 0.26, 0.012, geflecht(b), 0), 0, 0.675, -1.0); put(g, rbox(0.03, 0.26, 0.03, nuss(b), 0), 0, 0.675, -1.0);
  put(g, kissen(0.89, 0.17, 1.9, laken, { r: 0.05, bauch: 0.008 }), 0, 0.4, 0);
  for (let i = 0; i < 4; i++) put(g, kissen(0.95, 0.075, 0.325, decke, { r: 0.03, bauch: 0.014, fein: 4 }), 0, 0.505, -0.13 + i * 0.32);
  for (const s of [-1, 1]) put(g, kissen(0.03, 0.2, 1.27, decke, { r: 0.012, bauch: 0.004 }), s * 0.468, 0.42, 0.35);
  put(g, kissen(0.94, 0.05, 0.2, laken, { r: 0.022, bauch: 0.008 }), 0, 0.525, -0.35);
  put(g, kissen(0.62, 0.13, 0.38, laken, { r: 0.05, bauch: 0.025, mulde: 0.03, fein: 5 }), 0, 0.545, -0.72, grad(6));
  b.collide(0.95, 2.05, 0.6);
});

registerProp('krankenbett', (b) => {
  /** Eisernes Bett, Kopfende bei -Z. params: nr, color, state ('gemacht' | 'offen' | 'belegt'). api: setText (Schild) */
  const g = b.group, eisen = b.m({ color: 'clay', grime: 1.9, roughness: 0.5 } as never), laken = b.m({ color: 'white', grime: 1.5, roughness: 1 } as never), drell = b.m({ color: 'clay', pattern: 'stripes', patternColor: 'petrol', patternScale: 0.14, patternInObjectSpace: true, roughness: 1, grime: 1.5 } as never), wolle = stoff(b, b.p('color', 'petrol'), 'cream'), rand = laken, ms = eisen, state = b.p<string>('state', 'gemacht');
  for (const [z, h] of [[-1.0, 1.05], [1.0, 0.8]] as const) {
    // Ein Rohr in einem Zug, dazwischen Stäbe mit Kugel, unten Rollen
    rohr(g, [[-0.44, 0.07, z], [-0.44, h, z], [0.44, h, z], [0.44, 0.07, z]], 0.019, eisen, 0.16, 8);
    stab(g, [-0.44, 0.45, z], [0.44, 0.45, z], 0.014, eisen); stab(g, [-0.43, h - 0.16, z], [0.43, h - 0.16, z], 0.011, eisen, 0.011, 6);
    for (let i = 1; i < 6; i++) { const x = -0.44 + i * 0.147; stab(g, [x, 0.45, z], [x, h - 0.02, z], 0.007, eisen, 0.007, 5); put(g, ball(0.013, i === 3 ? ms : eisen, 6), x, h - 0.16, z); }
    for (const s of [-1, 1]) { rund(g, 0.04, 0.022, gummi(b), s * 0.44, 0.04, z).rotation.z = PI / 2; rund(g, 0.024, 0.03, eisen, s * 0.44, 0.45, z, false, 10); }
  }
  for (const s of [-1, 1]) stab(g, [s * 0.42, 0.36, -1], [s * 0.42, 0.36, 1], 0.018, eisen, 0.018, 6);
  put(g, kissen(0.85, 0.15, 1.93, drell, { r: 0.045, bauch: 0.004, fein: 1, grob: true }), 0, 0.455, 0); put(g, kissen(0.865, 0.06, 1.94, laken, { r: 0.028, bauch: 0.004, fein: 1, grob: true }), 0, 0.523, 0);
  put(g, kissen(0.64, 0.12, 0.37, laken, { r: 0.045, bauch: 0.02, mulde: state === 'gemacht' ? 0 : 0.035, fein: 4, grob: true }), 0, 0.605, -0.74, grad(8));
  if (state === 'gemacht') {
    put(g, kissen(0.91, 0.04, 1.32, wolle, { r: 0.018, bauch: 0.006, grob: true }), 0, 0.567, 0.3); put(g, kissen(0.915, 0.044, 0.2, laken, { r: 0.02, bauch: 0.004, fein: 1, grob: true }), 0, 0.57, -0.4);
    for (const s of [-1, 1]) { put(g, kissen(0.022, 0.27, 1.31, wolle, { r: 0.01, bauch: 0.006, grob: true }), s * 0.45, 0.44, 0.3); put(g, rbox(0.024, 0.02, 1.31, rand, 0), s * 0.451, 0.33, 0.3); }
    put(g, rbox(0.915, 0.006, 0.05, rand, 0), 0, 0.592, 0.8);
  } else if (state === 'offen') {
    put(g, kissen(0.91, 0.045, 0.76, wolle, { r: 0.02, bauch: 0.008, grob: true }), 0, 0.567, 0.58);
    const f = put(g, new THREE.Group(), 0.16, 0.6, 0.14, 0, 0.35, 0); put(f, kissen(0.76, 0.09, 0.3, wolle, { r: 0.042, bauch: 0.02 })); put(f, kissen(0.72, 0.055, 0.17, laken, { r: 0.025, bauch: 0.012 }), 0, 0.03, -0.15, 0.2); put(f, kissen(0.4, 0.06, 0.24, wolle, { r: 0.028, bauch: 0.015 }), -0.2, 0.05, 0.06, 0.1, 0.6);
    for (const s of [-1, 1]) put(g, kissen(0.022, 0.2, 0.7, wolle, { r: 0.01, bauch: 0.008, grob: true }), s * 0.45, 0.47, 0.6);
  }
  const plate = put(g, b.sign(b.p('nr', '0000'), { width: 0.3, aspect: 2.6 }), 0, 0.6, 1.036); put(g, rbox(0.335, 0.15, 0.012, gummi(b), 0), 0, 0.6, 1.027);
  for (const s of [-1, 1]) rund(g, 0.007, 0.006, ms, s * 0.156, 0.6, 1.035, true, 8);
  b.api('setText', ((t: string) => plate.userData.setText(t)) as never);
  b.collide(0.92, 2.05, 0.75);
  const prompt = b.p('prompt', null as string | null);
  if (prompt) { let text: string | null = prompt; b.interact({ id: b.id, kind: 'bett', object: g, enabled: true, prompt: () => text, use: () => {} }); b.api('setPrompt', ((t: string | null) => { text = t; }) as never); }
});
