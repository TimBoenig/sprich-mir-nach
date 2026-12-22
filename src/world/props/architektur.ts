import * as THREE from 'three';
import { blende, gestanzt, lack, maleZeiger, rahmen, skala, stahl, tafel } from './geraet';
import { ball, cyl, label, part, picture, put, rbox } from '../build/shapes';
import { landschaft } from '../build/gemalt';
import { registerProp, decayOf } from './registry';
import { rng, rod, roomGlow } from './rooms2';

/**
 * Fest Eingebautes: Decken, Bögen, Wandbilder, Geländer, Bühnenrahmen. Gibt den Räumen Gestalt und steht nie im Weg:
 * Alles hier ist flach an Wand oder Decke und hat keine Kollision (Ausnahme: Stützen des Vordachs).
 * Welcher Raum was bekommt, steht in levels/architektur.ts.
 */
const PI = Math.PI;

/** Eigene Geometrie so anhängen, dass bake() sie mit dem Rest zusammenfasst. */
function eigen(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = put(parent, new THREE.Mesh(geo, mat), x, y, z);
  m.userData.ownGeometry = m.userData.baked = true;
  return m;
}

registerProp('deckenraster', (b) => {
  /** Balken unter der Decke. Ursprung: Raumecke auf Deckenhöhe. params: w, d, xs (Balken längs Z), zs (Balken längs X), t (Breite), h (Höhe), tief (Abstand zur Decke), color, pattern */
  const w = b.p('w', 4), d = b.p('d', 4), t = b.p('t', 0.1), h = b.p('h', 0.12), tief = b.p('tief', 0), pattern = b.p<string | undefined>('pattern', undefined);
  const m = b.m({ color: b.p('color', 'wood'), pattern, patternColor: 'black', grime: b.p('grime', 1), roughness: 0.6 } as never);
  for (const x of b.p<number[]>('xs', [])) put(b.group, rbox(t, h, d, m, 0), x, -tief - h / 2, d / 2);
  // Etwas flacher, damit sich die Unterseiten an den Kreuzungen nicht überlagern
  for (const z of b.p<number[]>('zs', [])) put(b.group, rbox(w, h - 0.008, t, m, 0), w / 2, -tief - (h - 0.008) / 2, z);
  if (tief > 0) for (const x of b.p<number[]>('xs', [])) for (const z of b.p<number[]>('zs', [])) rod(b.group, [x, -tief, z], [x, 0, z], 0.008, m, 5);
});

/** Rahmen mit runden Ecken: außen eckig bis an Wand und Decke, innen gerundet, unten offen. */
function bogenForm(w: number, h: number, post: number, top: number, r: number): THREE.Shape {
  const a = w / 2, i = a - post, y = h - top, s = new THREE.Shape();
  s.moveTo(-a, 0); s.lineTo(-a, h); s.lineTo(a, h); s.lineTo(a, 0); s.lineTo(i, 0); s.lineTo(i, y - r);
  s.absarc(i - r, y - r, r, 0, PI / 2, false); s.lineTo(-i + r, y); s.absarc(-i + r, y - r, r, PI / 2, PI, false); s.lineTo(-i, 0); s.closePath();
  return s;
}

registerProp('rundbogen', (b) => {
  /** Rahmen quer durch den Raum. Ursprung am Boden in der Mitte, Durchgang längs Z. params: w, h, post, top, r, tiefe, color, kante (Farbe der Innenkante), stufen, birnen */
  const w = b.p('w', 3), h = b.p('h', 2.8), post = b.p('post', 0.1), top = b.p('top', 0.2), r = b.p('r', 0.35), tiefe = b.p('tiefe', 0.16), stufen = b.p('stufen', 1);
  const farben = [b.p('color', 'wood'), b.p('kante', 'orange')];
  for (let k = 0; k < stufen + 1; k++) {
    // Innen eine schmale farbige Kante, die etwas weiter vorsteht; bei mehreren Stufen abwechselnd
    const p = post * (k < stufen ? (k + 1) / stufen : 1) + (k === stufen ? 0.022 : 0), q = top * (k < stufen ? (k + 1) / stufen : 1) + (k === stufen ? 0.022 : 0), t = k === stufen ? tiefe * 0.45 : tiefe * (1 - (k * 0.55) / stufen);
    const geo = new THREE.ExtrudeGeometry(bogenForm(w, h, p, q, r), { depth: t, bevelEnabled: false, curveSegments: 10 });
    geo.translate(0, 0, -t / 2);
    eigen(b.group, geo, b.m({ color: farben[k === stufen ? 1 : 0], pattern: farben[0] === 'wood' && k < stufen ? 'panel' : undefined, patternColor: 'black', roughness: 0.5, grime: 1 } as never));
  }
  const n = b.p('birnen', 0);
  if (!n) return;
  const a = w / 2 - post / 2, y = h - top / 2, weg = 2 * y + 2 * a;
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * weg, x = u < y ? -a : u < y + 2 * a ? -a + u - y : a, hy = u < y ? u : u < y + 2 * a ? y : weg - u;
    if (hy > 0.45) roomGlow(b, b.group, (m) => put(new THREE.Group(), ball(0.035, m, 8), x, hy, tiefe / 2 + 0.02));
  }
});

registerProp('wandsonne', (b) => {
  /** Aufgehende Sonne als Wandbild oder Einlage im Teppich: halbe Ringe, dazu Strahlen. Ursprung in der Mitte der Grundlinie. params: r, farben (außen nach innen), strahlen, liegend, ganz */
  const r = b.p('r', 1.8), farben = b.p('farben', ['brown', 'orange', 'sun', 'cream']), strahlen = b.p('strahlen', 0), ganz = b.p('ganz', false);
  const g = put(b.group, new THREE.Group(), 0, 0, 0, b.p('liegend', false) ? -PI / 2 : 0), arc = ganz ? PI * 2 : PI;
  const textil = b.p('liegend', false) ? 'carpet' : undefined;
  farben.forEach((c, i) => eigen(g, new THREE.CircleGeometry(r * (1 - i / (farben.length + 0.4)), 48, 0, arc), b.m({ color: c, pattern: textil, grime: 1.3, roughness: 1 } as never), 0, 0, 0.004 + i * 0.002));
  for (let i = 0; i < strahlen; i++) {
    const a = ((i + 0.5) / strahlen) * arc, s = new THREE.Shape(), br = (arc / strahlen) * 0.24;
    for (const [k, rr, aa] of [[0, r * 1.07, a - br], [1, r * 1.45, a - br * 0.6], [2, r * 1.45, a + br * 0.6], [3, r * 1.07, a + br]] as const) s[k ? 'lineTo' : 'moveTo'](Math.cos(aa) * rr, Math.sin(aa) * rr);
    eigen(g, new THREE.ShapeGeometry(s), b.m({ color: farben[i % 2], pattern: textil, grime: 1.3, roughness: 1 } as never), 0, 0, 0.004);
  }
});

registerProp('handlauf', (b) => {
  /** Handlauf an der Treppenwand, darunter wahlweise Farbstreifen. Ursprung am Fuß der Treppe auf der Wand (Wand bei lokal x = 0), läuft nach +Z hinauf. params: run, rise, unten, oben (ebene Enden), seite (1: Raum liegt bei +X), streifen */
  const run = b.p('run', 5), rise = b.p('rise', 3), unten = b.p('unten', 0.6), oben = b.p('oben', 0.5), s = b.p('seite', 1), holz = b.m({ color: 'wood', roughness: 0.4, grime: 0.8 } as never), eisen = b.m({ color: 'black', roughness: 0.4 } as never);
  const pts: [number, number, number][] = [[s * 0.075, 0.92, -unten], [s * 0.075, 0.92, 0], [s * 0.075, 0.92 + rise, run], [s * 0.075, 0.92 + rise, run + oben]];
  for (let i = 0; i < 3; i++) if (Math.hypot(pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]) > 0.01) rod(b.group, pts[i], pts[i + 1], 0.024, holz, 8);
  for (const p of pts) put(b.group, ball(0.026, holz, 8), ...p);
  const n = Math.ceil(run / 1.1);
  for (let i = 0; i <= n; i++) { const z = (i / n) * run, y = 0.92 + (rise * z) / run; rod(b.group, [0, y - 0.07, z], [s * 0.075, y - 0.07, z], 0.008, eisen, 5); rod(b.group, [s * 0.075, y - 0.07, z], [s * 0.075, y, z], 0.008, eisen, 5); }
  b.p<string[]>('streifen', []).forEach((c, i) => {
    const y = 1.2 + i * 0.17, f = new THREE.Shape();
    f.moveTo(-unten - 0.8, y); f.lineTo(0, y); f.lineTo(run, y + rise); f.lineTo(run + oben, y + rise); f.lineTo(run + oben, y + rise + 0.15); f.lineTo(run, y + rise + 0.15); f.lineTo(0, y + 0.15); f.lineTo(-unten - 0.8, y + 0.15); f.closePath();
    const g = new THREE.ShapeGeometry(f); // liegt in XY, Vorderseite +Z: auf die Wand drehen
    if (s > 0) { g.rotateY(-PI / 2); const p = g.getAttribute('position'), nn = g.getAttribute('normal'), ix = g.index!; for (let k = 0; k < p.count; k++) nn.setXYZ(k, 1, 0, 0); for (let k = 0; k < ix.count; k += 3) { const q = ix.getX(k); ix.setX(k, ix.getX(k + 1)); ix.setX(k + 1, q); } } else g.rotateY(-PI / 2);
    eigen(b.group, g, b.m({ color: c, grime: 1.8 } as never), s * 0.006);
  });
});

registerProp('scheinfenster', (b) => {
  /** Leuchtkasten mit gemalter Landschaft: ein Fenster, wo keines sein kann. params: w, h. Glimmt weiter, wenn das Hauslicht aus ist, und flackert. */
  const w = b.p('w', 1.2), h = b.p('h', 1.05), holz = b.m({ color: 'cream', grime: 1.8, roughness: 0.6 } as never);
  const bild = put(put(b.group, part('bild'), 0, 0, 0.035), picture(w, h, (g, W, H) => { landschaft(g, W, H, 7); g.fillStyle = 'rgba(255,150,70,0.28)'; g.fillRect(0, 0, W, H); }));
  const lack = bild.material as THREE.MeshStandardMaterial;
  const licht = new THREE.MeshBasicMaterial({ map: lack.map ?? null });
  bild.material = licht;
  const alt = bild.userData.dispose as (() => void) | undefined;
  bild.userData.dispose = () => { lack.dispose(); alt?.(); };
  for (const s of [-1, 1]) { put(b.group, rbox(0.07, h + 0.14, 0.07, holz, 0), s * (w / 2 + 0.035), 0, 0.035); put(b.group, rbox(w + 0.14, 0.07, 0.07, holz, 0), 0, s * (h / 2 + 0.035), 0.035); }
  put(b.group, rbox(0.04, h, 0.03, holz, 0), 0, 0, 0.05); put(b.group, rbox(w, 0.04, 0.03, holz, 0), 0, h * 0.18, 0.05);
  put(b.group, rbox(w + 0.24, 0.03, 0.13, holz, 0), 0, -h / 2 - 0.085, 0.065);
  const rnd = rng(b.id); let naechst = 2, aus = 0;
  b.onUpdate((dt, t) => {
    naechst -= dt; aus -= dt;
    if (naechst < 0) { aus = 0.05 + rnd() * 0.12; naechst = 0.2 + rnd() * rnd() * 14; }
    const hell = b.ctx.roomLightsOn(b.roomId) ? 0.85 : 0.3;
    licht.color.setScalar(hell * (aus > 0 ? 0.35 : 1) * (1 + Math.sin(t * 47) * 0.02));
  });
});

registerProp('loge', (b) => {
  /** Kleine Loge hoch an der Saalwand: Brüstung mit Samt, dahinter Schwärze, darin ein reglos Sitzender. Ursprung an der Wand, Unterkante. params: w, h, gast */
  const w = b.p('w', 1.7), h = b.p('h', 1.35), t = 0.5, holz = b.m({ color: 'wood', roughness: 0.4 } as never), samt = b.m({ color: 'coral', grime: 1.5, roughness: 1 } as never), gold = b.m({ color: 'sun', roughness: 0.35, grime: 1 } as never), nacht = b.m({ color: 'black', grime: 0, roughness: 1 } as never);
  put(b.group, rbox(w - 0.1, h, 0.02, nacht, 0), 0, h / 2, 0.012);
  put(b.group, rbox(w + 0.1, 0.12, t + 0.04, holz, 0), 0, 0, t / 2);
  put(b.group, rbox(w, 0.52, 0.06, samt, 0), 0, 0.3, t - 0.03);
  for (let i = 0; i < 7; i++) put(b.group, rbox(0.02, 0.5, 0.02, gold, 0), -w / 2 + 0.1 + (i * (w - 0.2)) / 6, 0.3, t + 0.005);
  put(b.group, rbox(w + 0.06, 0.05, 0.13, gold, 0), 0, 0.58, t - 0.03);
  for (const s of [-1, 1]) { put(b.group, rbox(0.08, h + 0.1, t, holz, 0), s * (w / 2), h / 2, t / 2); put(b.group, rbox(0.28, h - 0.55, 0.04, samt, 0), s * (w / 2 - 0.18), 0.55 + (h - 0.55) / 2, t - 0.12); }
  put(b.group, rbox(w + 0.12, 0.1, t + 0.04, holz, 0), 0, h + 0.05, t / 2); put(b.group, rbox(w + 0.14, 0.03, 0.02, gold, 0), 0, h + 0.03, t + 0.03);
  if (!b.p('gast', true)) return;
  const x = (rng(b.id)() - 0.5) * w * 0.4;
  const kopf = put(b.group, ball(0.1, nacht, 12), x, 0.98, 0.2); kopf.scale.y = 1.25;
  put(b.group, cyl(0.045, 0.06, 0.12, nacht, 8), x, 0.83, 0.2); put(b.group, cyl(0.13, 0.22, 0.34, nacht, 10), x, 0.63, 0.2).scale.z = 0.7;
});

registerProp('deckensegel', (b) => {
  /** Geschwungenes Holzsegel für den Klang, von der Decke abgehängt. Ursprung an der Decke, Mitte. params: w (längs X), d, tief, neig (Grad) */
  const w = b.p('w', 6), d = b.p('d', 1.1), tief = b.p('tief', 0.45), n = 10, holz = b.m({ color: 'wood', pattern: 'panel', patternColor: 'black', roughness: 0.4 } as never), seil = b.m({ color: 'black' } as never);
  const g = put(b.group, new THREE.Group(), 0, -tief, 0, THREE.MathUtils.degToRad(b.p('neig', 8)));
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5, y = -0.32 * (0.25 - u * u) * d; const l = put(g, rbox(w, 0.025, d / n + 0.012, holz, 0), 0, y, u * d); l.rotation.x = -0.64 * u; }
  for (const x of [-w * 0.42, w * 0.42]) for (const z of [-d * 0.4, d * 0.4]) rod(b.group, [x, 0, z], [x, -tief, z], 0.006, seil, 4);
});

registerProp('foerderbahn', (b) => {
  /** Laufschiene unter der Lagerdecke mit Haken und Nummern, dazwischen vergessene Mäntel. Ursprung: Raumecke auf Deckenhöhe. params: punkte ([x, z][]), tief, maentel (jeder wievielte Haken), nr */
  const pts = b.p<[number, number][]>('punkte', []), tief = b.p('tief', 0.32), jeder = b.p('maentel', 4), eisen = b.m({ color: 'black', roughness: 0.35, metalness: 0.6 } as never), blech = b.m({ color: 'sun', roughness: 0.5, grime: 1.6 } as never), rnd = rng(b.id);
  const stoffe = ['cloth', 'brown', 'petrol', 'clay'].map((c) => b.m({ color: c, pattern: 'carpet', roughness: 1, grime: 1.6 } as never));
  let k = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [cx, cz] = pts[i + 1], len = Math.hypot(cx - ax, cz - az), rot = Math.atan2(cx - ax, cz - az);
    put(b.group, rbox(0.045, 0.07, len + 0.045, eisen, 0), (ax + cx) / 2, -tief, (az + cz) / 2, 0, rot);
    for (let u = 0.3; u < len - 0.1; u += 0.46) {
      const x = ax + ((cx - ax) * u) / len, z = az + ((cz - az) * u) / len, g = put(b.group, new THREE.Group(), x, -tief, z, 0, rot + (rnd() - 0.5) * 0.7);
      rod(g, [0, 0, 0], [0, -0.16, 0], 0.006, eisen, 4);
      put(g, rbox(0.075, 0.05, 0.004, blech, 0), 0, -0.19, 0);
      if (k++ % jeder === 1) {
        // Mantel auf dem Bügel: hängt über Kopfhöhe, unten offen
        const m = stoffe[Math.floor(rnd() * stoffe.length)], h = 0.42 + rnd() * 0.12;
        const c = put(g, cyl(0.08, 0.2, h, m, 9), 0, -0.24 - h / 2, 0); c.scale.z = 0.45;
        for (const s of [-1, 1]) put(g, cyl(0.045, 0.05, h * 0.85, m, 7), s * 0.17, -0.28 - h * 0.42, 0, 0, 0, s * 0.14);
      }
      if (u < 0.5) rod(b.group, [x, 0, z], [x, -tief, z], 0.012, eisen, 5);
    }
  }
});

registerProp('bahnhaken', (b) => {
  /** Einzelner Bügel an der Laufschiene mit leuchtendem Nummernschild auf Augenhöhe: ein freier Platz in der Reihe. Vorn ist +Z. params: text, h (Höhe der Schiene) */
  const h = b.p('h', 2.66), eisen = b.m({ color: 'black', roughness: 0.35, metalness: 0.6 } as never), halter = put(b.group, part('haken'));
  rod(halter, [0, h, 0], [0, 2.32, 0], 0.012, eisen, 6);
  for (const s of [-1, 1]) rod(halter, [0, 2.32, 0], [s * 0.21, 2.18, 0], 0.012, eisen, 6);
  rod(halter, [-0.21, 2.18, 0], [0.21, 2.18, 0], 0.012, eisen, 6);
  for (const s of [-1, 1]) rod(halter, [s * 0.15, 2.18, 0], [s * 0.15, 2.05, 0], 0.005, eisen, 4);
  put(halter, rbox(0.42, 0.2, 0.012, eisen, 0.004), 0, 1.95, 0);
  for (const s of [0, 1]) put(halter, b.screen(b.p('text', ''), { width: 0.4, aspect: 2.2 }), 0, 1.95, s ? -0.008 : 0.008, 0, s * PI);
});

registerProp('geraeteschrank', (b) => {
  /** Technikschrank bis über Kopfhöhe: Einschübe, Zeiger, Lämpchen, die laufen, solange das Haus Strom hat. params: w, h */
  const w = b.p('w', 0.6), h = b.p('h', 2.0), d = 0.42, rnd = rng(b.id), g = b.group, blech = lack(b), hell = b.m({ color: 'clay', roughness: 0.6, grime: 1.1 } as never), dunkel = blende(b), m = stahl(b);
  // Gehäuse mit Sockel, Lüftungsgitter und gelochten Schienen, dazwischen geschraubte Einschübe
  put(g, rbox(w, h - 0.08, d - 0.03, blech, 0.012), 0, h / 2 + 0.04, -0.015); put(g, rbox(w - 0.05, 0.08, d - 0.08, dunkel, 0), 0, 0.04, -0.01);
  for (const s of [-1, 1]) { put(g, rbox(0.024, h - 0.08, 0.034, blech, 0), s * (w / 2 - 0.012), h / 2 + 0.04, d / 2 - 0.014); for (let y = 0.2; y < h - 0.1; y += 0.2) put(g, rbox(0.002, 0.012, d - 0.14, dunkel, 0), s * (w / 2 + 0.0005), y, 0); }
  put(g, rbox(w, 0.024, 0.034, blech, 0), 0, h - 0.012, d / 2 - 0.014); put(g, rbox(w, 0.024, 0.034, blech, 0), 0, 0.092, d / 2 - 0.014);
  const lampen: { x: number; y: number }[] = [], iw = w - 0.056;
  let y = 0.108;
  while (y < h - 0.13) {
    const e = Math.min(0.13 + Math.floor(rnd() * 3) * 0.07, h - 0.028 - y), art = Math.floor(rnd() * 4), z = d / 2 - 0.008, mitte = y + e / 2;
    put(g, gestanzt(tafel(iw, e - 0.008, 0.006), 0.012, art === 3 ? dunkel : hell, 0.002, 4), 0, mitte, z - 0.012);
    for (const s of [-1, 1]) for (const t of e > 0.18 ? [-1, 1] : [0]) put(g, cyl(0.0055, 0.0055, 0.003, m, 8), s * (iw / 2 - 0.014), mitte + t * (e / 2 - 0.028), z + 0.002, PI / 2);
    if (art === 0) for (let i = 0; i < 5; i++) { const x = -w * 0.32 + i * w * 0.16; const k = put(g, new THREE.Group(), x, mitte - 0.008, z, 0, 0, rnd() * 4 - 2); put(k, cyl(0.016, 0.021, 0.022, dunkel, 12), 0, 0, 0.011, PI / 2); put(k, cyl(0.011, 0.011, 0.002, m, 10), 0, 0, 0.023, PI / 2); put(k, rbox(0.003, 0.012, 0.002, hell, 0), 0, 0.011, 0.0235); lampen.push({ x, y: mitte + 0.034 }); }
    if (art === 1) for (const s of [-1, 1]) {
      // Zeigerinstrument im Rahmen
      const iB = w * 0.31, iH = Math.min(0.11, e * 0.66); put(g, rahmen(iB + 0.016, iH + 0.016, iB, iH, 0.008, dunkel, 0.008), s * w * 0.19, mitte, z);
      put(g, skala(iB, iH, (c, cw, ch) => maleZeiger(c, cw, ch, s < 0 ? 'dB' : 'mA'), 0.35), s * w * 0.19, mitte, z + 0.002); put(g, rbox(0.003, iH * 0.62, 0.002, dunkel, 0), s * w * 0.19 + 0.012 * s, mitte - iH * 0.06, z + 0.005, 0, 0, s * 0.5);
    }
    if (art === 2) { for (let i = 0; i < 12; i++) put(g, rbox(0.014, e * 0.5, 0.004, dunkel, 0), -w * 0.33 + i * w * 0.06, mitte, z + 0.001); for (const s of [-1, 1]) for (const t of [-1, 1]) put(g, cyl(0.004, 0.004, 0.02, m, 5), s * w * 0.4, mitte + t * 0.028, z + 0.01, PI / 2); for (const s of [-1, 1]) put(g, cyl(0.004, 0.004, 0.064, m, 6), s * w * 0.4, mitte, z + 0.021); }
    if (art === 3) { put(g, rbox(iw - 0.07, 0.003, 0.003, m, 0), 0, mitte - 0.026, z + 0.001); for (let i = 0; i < 9; i++) { const x = -w * 0.34 + i * w * 0.085; lampen.push({ x, y: mitte + 0.014 }); put(g, cyl(0.007, 0.007, 0.005, m, 8), x, mitte - 0.014, z + 0.002, PI / 2); } }
    y += e;
  }
  const halter = put(b.group, part('laempchen')), geo = new THREE.SphereGeometry(0.007, 8, 5), mat = new THREE.MeshBasicMaterial();
  const feld = put(halter, new THREE.InstancedMesh(geo, mat, Math.max(1, lampen.length)), 0, 0, d / 2 - 0.006), mm = new THREE.Matrix4(), c = new THREE.Color();
  lampen.forEach((l, i) => { feld.setMatrixAt(i, mm.setPosition(l.x, l.y, 0)); feld.setColorAt(i, c.setRGB(0.1, 0.02, 0.01)); });
  halter.userData.dispose = () => { geo.dispose(); mat.dispose(); feld.dispose(); };
  let warte = 0;
  b.onUpdate((dt) => {
    if ((warte -= dt) > 0 || !lampen.length) return;
    warte = 0.22;
    const an = b.ctx.roomLightsOn(b.roomId) ? 0.55 : 0.12;
    for (let i = 0; i < lampen.length; i++) { const e = rnd() < an ? 1 : 0.08; feld.setColorAt(i, i % 4 ? c.setRGB(0.95 * e, 0.32 * e, 0.08 * e) : c.setRGB(0.3 * e, 0.85 * e, 0.4 * e)); }
    feld.instanceColor!.needsUpdate = true;
  });
  b.collide(w, d, h);
});

// ---------------------------------------------------------------- Vor dem Haus

registerProp('vordach', (b) => {
  /** Betonplatte über dem Eingang auf zwei schlanken Stützen, unten Leuchtstreifen. Ursprung an der Fassade am Boden. params: w, d, y */
  const w = b.p('w', 2.8), d = b.p('d', 1.7), y = b.p('y', 2.42), beton = b.m({ color: 'cream', pattern: 'schalung', grime: 1.6 } as never), kante = b.m({ color: 'orange', roughness: 0.5, grime: 1.2 } as never), stahl = b.m({ color: 'brown', roughness: 0.4 } as never);
  put(b.group, rbox(w, 0.16, d, beton, 0), 0, y + 0.08, d / 2);
  put(b.group, rbox(w + 0.03, 0.09, 0.02, kante, 0), 0, y + 0.08, d + 0.005); for (const s of [-1, 1]) put(b.group, rbox(0.02, 0.09, d, kante, 0), s * (w / 2 + 0.005), y + 0.08, d / 2);
  for (const s of [-1, 1]) { put(b.group, cyl(0.035, 0.035, y, stahl, 10), s * (w / 2 - 0.12), y / 2, d - 0.14); put(b.group, cyl(0.08, 0.08, 0.02, stahl, 12), s * (w / 2 - 0.12), 0.01, d - 0.14); b.collide(0.08, 0.08, y, { cx: s * (w / 2 - 0.12), cz: d - 0.14 }); }
  for (const s of [-1, 1]) put(b.group, rbox(0.05, 0.012, d - 0.5, b.m('glow'), 0), s * (w / 2 - 0.45), y - 0.004, d / 2);
});

registerProp('dachschrift', (b) => {
  /** Leuchtbuchstaben auf dem Dach, jeder ein eigener Kasten. Tags leuchten alle; mit dem Verfall fallen sie aus, bis nur noch drei brennen. params: gross */
  const wort = 'MORGENROT', s = b.p('gross', 0.5), luecke = 0.06, n = wort.length, holz = b.m({ color: 'brown', grime: 1, roughness: 0.6 } as never), stahl = b.m({ color: 'black', roughness: 0.5 } as never);
  const breite = n * (s + luecke);
  const kasten: { m: THREE.MeshBasicMaterial; rest: boolean; saat: number }[] = [];
  const buchstabe = (t: string, x: number, y: number, g: number, bg: string, rest: boolean): void => {
    put(b.group, rbox(g, g, 0.16, holz, 0), x, y, 0);
    const tafel = put(put(b.group, part('schrift'), x, y, 0.082), label(t, { width: g * 0.94, aspect: 1, glow: true, bg, fg: '#fff1cf', font: '"Arial Black", Helvetica, Arial, sans-serif' }));
    kasten.push({ m: tafel.material as THREE.MeshBasicMaterial, rest, saat: kasten.length * 1.7 });
  };
  [...wort].forEach((t, i) => buchstabe(t, -breite / 2 + (i + 0.5) * (s + luecke), 0.24 + s / 2, s, i % 2 ? '#b8501c' : '#9c3a16', i >= 6));
  [...'STUDIO'].forEach((t, i) => buchstabe(t, -breite / 2 + (i + 0.5) * 0.31, 0.24 + s + 0.2, 0.27, '#2f6f74', false));
  for (const y of [0.14, 0.24 + s * 0.5]) put(b.group, rbox(breite, 0.04, 0.04, stahl, 0), 0, y, -0.11);
  for (let i = 0; i <= 5; i++) { const x = (i / 5 - 0.5) * (breite - 0.2); rod(b.group, [x, 0, -0.1], [x, 0.3 + s, -0.1], 0.018, stahl, 6); rod(b.group, [x, 0, -0.6], [x, 0.2 + s * 0.6, -0.1], 0.014, stahl, 6); }
  b.onUpdate((_dt, t) => {
    const v = decayOf(b);
    for (const k of kasten) {
      const zuckt = Math.sin(t * 23 + k.saat * 9) * Math.sin(t * 3.1 + k.saat) > 0.86;
      const an = k.rest ? (v > 0.5 && zuckt ? 0.45 : 1) : v < 0.12 ? 1 : v < 0.45 ? ((k.saat * 0.37) % 1 < v * 1.6 ? (zuckt ? 0.9 : 0.14) : 1) : 0.05;
      k.m.color.setScalar(an * 0.92);
    }
  });
});

// ---------------------------------------------------------------- Tiefenarchiv

const FACH = 1.5;

registerProp('tiefenregale', (b) => {
  /** Zwei Regalwände, die sich in der Ferne verlieren, mit Laufstegen dazwischen. Ursprung: Raumecke am Boden. params: w, d, h */
  const w = b.p('w', 4.3), d = b.p('d', 30), h = b.p('h', 8.6), t = 0.55, reihen = Math.floor((h - 0.3) / 0.78), felder = Math.floor(d / FACH), rnd = rng(b.id);
  const eisen = b.m({ color: 'black', roughness: 0.5, metalness: 0.4, grime: 1 } as never), farben = ['clay', 'cream', 'petrol', 'brown', 'sun'].map((c) => b.m({ color: c, grime: 2, roughness: 0.8 } as never));
  for (const s of [0, 1]) {
    const x = s ? w - t / 2 : t / 2, vorn = s ? -1 : 1;
    for (let r = 0; r <= reihen; r++) put(b.group, rbox(t, 0.05, d, eisen, 0), x, 0.12 + r * 0.78, d / 2);
    for (let f = 0; f <= felder; f++) put(b.group, rbox(t + 0.03, h - 0.1, 0.06, eisen, 0), x, h / 2, Math.min(d - 0.04, f * FACH + 0.03));
    for (let f = 0; f < felder; f++) for (let r = 0; r < reihen; r++) {
      // Bänder stehen in Blöcken: vorn feiner, in der Ferne reicht ein Klotz
      let z = f * FACH + 0.09; const ende = (f + 1) * FACH - 0.06, nah = f > felder - 7;
      while (z < ende - 0.05) { const l = Math.min(ende - z, nah ? 0.06 + rnd() * 0.16 : 0.3 + rnd() * 0.5), hh = 0.4 + rnd() * 0.22; if (rnd() > 0.09) put(b.group, rbox(t * 0.72, hh, l - 0.012, farben[Math.floor(rnd() * farben.length)], 0), x + vorn * (0.05 + rnd() * 0.05), 0.145 + r * 0.78 + hh / 2, z + l / 2); z += l; }
    }
  }
  // Stege quer über den Schacht
  for (const [z, y] of b.p<[number, number][]>('stege', [])) {
    put(b.group, rbox(w - 2 * t, 0.06, 0.8, eisen, 0), w / 2, y, z);
    for (const s of [-1, 1]) for (const hy of [0.5, 1.0]) rod(b.group, [t, y + hy, z + s * 0.38], [w - t, y + hy, z + s * 0.38], 0.015, eisen, 5);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = t + 0.05 + (i * (w - 2 * t - 0.1)) / 4; rod(b.group, [x, y, z + s * 0.38], [x, y + 1, z + s * 0.38], 0.012, eisen, 5); }
  }
});

registerProp('tiefenlichter', (b) => {
  /**
   * Aufnahmelämpchen an jedem Fach des Tiefenarchivs. Hängt am Fenster im Archiv, weil die Welt dort den Mikro-Pegel verteilt (setLevel).
   * Wer spricht, sieht seine Stimme als Lichtwelle nach hinten laufen. Nach einer Pause kommt sie leiser zurück.
   * Ursprung: Bodenecke des Tiefenarchivs an der Fensterseite (Südwest), lokal -Z in die Tiefe. params: w, d, h
   */
  const w = b.p('w', 4.3), d = b.p('d', 30), h = b.p('h', 8.6), felder = Math.floor(d / FACH), reihen = Math.floor((h - 0.3) / 0.78), rnd = rng(b.id);
  const n = felder * reihen * 2, geo = new THREE.BoxGeometry(0.03, 0.08, 0.1), mat = new THREE.MeshBasicMaterial({ fog: false }), halter = put(b.group, part('lampen'));
  const feld = put(halter, new THREE.InstancedMesh(geo, mat, n)), mm = new THREE.Matrix4(), c = new THREE.Color(), weit = new Float32Array(n), eigenes = new Float32Array(n);
  let i = 0;
  for (const s of [0, 1]) for (let f = 0; f < felder; f++) for (let r = 0; r < reihen; r++) { const z = (f + 0.5) * FACH; const gr = 1 + z / 9; feld.setMatrixAt(i, mm.makeScale(gr, gr, gr).setPosition(s ? w - 0.58 : 0.58, 0.12 + r * 0.78, -z - 0.2)); weit[i] = z; eigenes[i] = rnd(); feld.setColorAt(i++, c.setRGB(0.06, 0.01, 0.005)); }
  // Ferne Lämpchen sind größer, sonst gehen sie im Bandrauschen unter
  feld.computeBoundingSphere();
  halter.userData.dispose = () => { geo.dispose(); mat.dispose(); feld.dispose(); };
  // Birnen über dem Schacht, immer kleiner
  const birnen = put(b.group, part('birnen'));
  const warm = new THREE.MeshBasicMaterial({ color: 0xcf9a55, fog: false }), kugel = new THREE.SphereGeometry(0.06, 8, 6);
  for (let z = 3; z < d; z += 4.5) put(birnen, new THREE.Mesh(kugel, warm), w / 2, h - 1.1, -z);
  birnen.userData.dispose = () => { warm.dispose(); kugel.dispose(); };
  const TAKT = 1 / 20, TEMPO = 9, spur = new Float32Array(200); // zehn Sekunden Pegel
  let kopf = 0, rest = 0, pegel = 0;
  b.api('setLevel', ((v: number) => { pegel = v; }) as never);
  const vor = (sek: number): number => { const k = Math.round(sek / TAKT); return k >= spur.length ? 0 : spur[(kopf - k + spur.length * 2) % spur.length]; };
  b.onUpdate((dt, t) => {
    if ((rest += dt) < TAKT) return;
    rest = Math.min(rest - TAKT, TAKT);
    kopf = (kopf + 1) % spur.length; spur[kopf] = Math.min(1, Math.max(0, pegel - 0.06) * 2.2);
    for (let k = 0; k < n; k++) {
      const ruhe = eigenes[k] > 0.93 ? 0.55 + 0.3 * Math.sin(t * 0.7 + k) : 0.07;
      const welle = Math.max(vor(weit[k] / TEMPO), 0.55 * vor((2 * d - weit[k]) / TEMPO + 1.4)) * (0.55 + eigenes[k] * 0.45);
      const e = Math.min(1, ruhe + welle);
      feld.setColorAt(k, c.setRGB(e, e * e * 0.22, e * e * 0.1));
    }
    feld.instanceColor!.needsUpdate = true;
  });
});
