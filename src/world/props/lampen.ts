import * as THREE from 'three';
import { bake, ball, cyl, part, put, rbox } from '../build/shapes';
import { decayOf, registerProp } from './registry';
import { rahmen, tafel, gestanzt } from './geraet';
import { drape, rng } from './rooms2';
import { bein, dreh, glatt, grad, gummi, messing, nussQuer, PI, rohr, rund, schein, schirmPaar, stab, stahl } from './moebelbau';

/** Lampen, Vorhang und Teppiche (Baukasten: moebelbau.ts). Das Licht selbst steht als Lampe in der Raumbeschreibung, hier leuchten nur Schirme und Birnen. */

/** Umriss einer Glühbirne, Sockel unten bei 0, Länge 1. */
const BIRNE: [number, number][] = [[0.17, 0], [0.18, 0.12], [0.3, 0.34], [0.4, 0.56], [0.4, 0.72], [0.28, 0.91], [0, 1]];
const birneIn = (g: THREE.Object3D, m: THREE.Material, l: number, x: number, y: number, z: number, kopf = true): THREE.Mesh => { const b = dreh(g, BIRNE.map(([r, h]) => [r * l, h * l] as [number, number]), m, x, y, z, 14); if (kopf) b.rotation.x = PI; return b; };
const GLAS_AN = { color: 'sun', emissive: 'sun', emissiveIntensity: 1.9, grime: 0 } as never, GLAS_AUS = { color: 'cream', grime: 0.4, roughness: 0.3 } as never;

registerProp('stehlampe', (b) => {
  // Dreibein aus Nussbaum, Messingschaft, plissierter Schirm mit Borte, der von innen glimmt
  const g = b.group, ms = messing(b), farbe = b.p<string>('color', 'sun'), kontrast = glatt(b, farbe === 'orange' ? 'brown' : 'orange', 0.8);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.4, c = Math.cos(a), s = Math.sin(a); bein(b, g, [c * 0.022, 1.12, s * 0.022], [c * 0.21, 0, s * 0.21], 0.017); stab(g, [0, 0.42, 0], [c * 0.137, 0.42, s * 0.137], 0.005, ms, 0.005, 6); }
  dreh(g, [[0, 1.06], [0.034, 1.07], [0.045, 1.1], [0.045, 1.13], [0.028, 1.16], [0.012, 1.18], [0.01, 1.56], [0, 1.57]], ms, 0, 0, 0, 16); put(g, ball(0.018, ms, 10), 0, 0.42, 0);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; stab(g, [0, 1.68, 0], [Math.cos(a) * 0.17, 1.68, Math.sin(a) * 0.17], 0.003, ms, 0.003, 4); }
  dreh(g, [[0, 1.67], [0.012, 1.68], [0.016, 1.7], [0, 1.724]], ms, 0, 0, 0, 10);
  const [an, aus] = schirmPaar(farbe, 0.75);
  schein(b, g, an, aus, (m, h) => { dreh(h, [[0.235, 1.36], [0.176, 1.69]], m, 0, 0, 0, 0, 26); });
  for (const [r, y] of [[0.235, 1.365], [0.177, 1.686]] as const) dreh(g, [[r - 0.002, -0.012], [r + 0.005, -0.012], [r + 0.004, 0.012], [r - 0.003, 0.012]], kontrast, 0, y, 0, 28);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2; put(g, rbox(0.006, 0.028, 0.003, kontrast, 0), Math.sin(a) * 0.236, 1.342, Math.cos(a) * 0.236, 0, a, 0); }
  // Zugkette
  stab(g, [0.06, 1.42, 0.05], [0.06, 1.24, 0.05], 0.0018, ms, 0.0018, 4); put(g, ball(0.009, ms, 8), 0.06, 1.235, 0.05);
  const bulb = put(g, part('bulb'), 0, 1.5, 0); schein(b, g, GLAS_AN, GLAS_AUS, (m, h) => { birneIn(h, m, 0.11, 0, 1.46, 0, false); });
  b.anchor('bulb', bulb);
  b.collide(0.3, 0.3, 1.7);
});

registerProp('wandlampe', (b) => {
  // Zwei Glastulpen an geschwungenen Messingarmen. Leuchtet mit dem Raumlicht. params: color
  const g = b.group, ms = messing(b), farbe = b.p<string>('color', 'sun');
  const pl = put(g, new THREE.Group(), 0, 0, 0, PI / 2); dreh(pl, [[0.062, 0], [0.066, 0.006], [0.05, 0.012], [0.046, 0.02], [0.024, 0.026], [0.018, 0.045], [0, 0.048]], ms, 0, 0, 0, 20).scale.z = 1.5;
  for (const s of [-1, 1]) {
    rohr(g, [[0, -0.02, 0.03], [s * 0.05, -0.075, 0.075], [s * 0.115, -0.07, 0.09], [s * 0.115, 0.0, 0.09]], 0.007, ms, 0.05);
    dreh(g, [[0.008, -0.012], [0.03, -0.004], [0.034, 0.008], [0.022, 0.016], [0.022, 0.034]], ms, s * 0.115, 0.004, 0.09, 14);
    const [an, aus] = schirmPaar(farbe, 1.5, { roughness: 0.4 });
    schein(b, g, an, aus, (m, h) => { dreh(h, [[0.02, 0.03], [0.044, 0.045], [0.054, 0.075], [0.05, 0.11], [0.058, 0.145], [0.072, 0.168]], m, s * 0.115, 0.004, 0.09, 18); });
  }
  put(g, ball(0.011, ms, 8), 0, -0.085, 0.03); stab(g, [0, -0.04, 0.03], [0, -0.08, 0.03], 0.002, ms, 0.002, 4);
});

registerProp('kugellampen', (b) => {
  // Traube aus Opalglaskugeln in Messingkappen. Ursprung an der Decke. params: n, r (Streuung), drop
  const n = b.p('n', 5), r = b.p('r', 0.5), drop = b.p('drop', 1.1), rnd = rng(b.id), g = b.group, ms = messing(b), kabel = gummi(b);
  dreh(g, [[0, -0.055], [r * 0.4, -0.05], [r * 0.5, -0.035], [r * 0.5, -0.006], [r * 0.46, 0]], nussQuer(b), 0, 0, 0, 28); dreh(g, [[r * 0.5, -0.03], [r * 0.507, -0.03], [r * 0.507, -0.018], [r * 0.5, -0.018]], ms, 0, 0, 0, 28);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + 0.4, q = r * (i % 2 ? 1 : 0.55), x = Math.cos(a) * q, z = Math.sin(a) * q, len = drop * (0.65 + 0.5 * rnd()), R = i % 3 === 2 ? 0.105 : 0.13;
    dreh(g, [[0.004, -0.085], [0.02, -0.075], [0.024, -0.05]], ms, x * 0.5, 0, z * 0.5, 10); stab(g, [x * 0.5, -0.07, z * 0.5], [x, -len, z], 0.0045, kabel, 0.0045, 4);
    dreh(g, [[0.006, 0.06], [0.014, 0.045], [0.018, 0.012], [0.05, 0], [0.056, -0.012], [0.05, -0.022]], ms, x, -len, z, 14);
    schein(b, g, GLAS_AN, GLAS_AUS, (m, h) => { put(h, ball(R, m, 18), x, -len - 0.018 - R * 0.93, z); });
    dreh(g, [[R * 1.0, -0.004], [R * 1.035, 0], [R * 1.0, 0.004]], ms, x, -len - 0.018 - R * 0.93, z, 24);
  }
});

registerProp('birne', (b) => {
  // Nackte Glühbirne an Bakelitfassung und Textilkabel. Ursprung an der Decke. Schwingt leicht.
  const g = put(b.group, part('pendel')), len = b.p('len', 0.7), dunkel = gummi(b);
  dreh(g, [[0.045, 0], [0.045, -0.012], [0.02, -0.03], [0.005, -0.034]], dunkel, 0, 0, 0, 14); stab(g, [0, 0, 0], [0, -len, 0], 0.004, dunkel, 0.004, 4);
  dreh(g, [[0.005, 0.03], [0.014, 0.022], [0.02, 0], [0.021, -0.024], [0.024, -0.026], [0.024, -0.034], [0.018, -0.036]], dunkel, 0, -len, 0, 14); dreh(g, [[0.017, -0.034], [0.019, -0.04], [0.017, -0.046], [0.019, -0.052], [0.016, -0.058]], messing(b), 0, -len, 0, 12);
  schein(b, g, GLAS_AN, GLAS_AUS, (m, h) => { birneIn(h, m, 0.11, 0, -len - 0.055, 0); });
  bake(g);
  b.onUpdate((_d, t) => { g.rotation.x = Math.sin(t * 1.3 + b.id.length) * 0.04; g.rotation.z = Math.cos(t * 1.05) * 0.03; });
});

registerProp('haengelampe', (b) => {
  // Pendelleuchte aus drei gestuften Blechschirmen, innen hell. Ursprung an der Decke. Pendelt, wenn das Haus verfällt. params: len, color
  const len = b.p('len', 1.1), g = put(b.group, part('pendel')), farbe = b.p<string>('color', 'coral'), ms = messing(b), dunkel = gummi(b);
  const c = b.m({ color: farbe, roughness: 0.4, grime: 0.9, doubleSided: true } as never);
  dreh(g, [[0.055, 0], [0.055, -0.01], [0.03, -0.035], [0.006, -0.045]], ms, 0, 0, 0, 16); stab(g, [0, -0.04, 0], [0, -len + 0.06, 0], 0.004, dunkel, 0.004, 4);
  dreh(g, [[0.004, 0.09], [0.014, 0.075], [0.022, 0.05], [0.03, 0.045], [0.03, 0.03]], ms, 0, -len, 0, 14);
  dreh(g, [[0.03, 0.04], [0.06, 0.034], [0.1, 0.012], [0.112, -0.012]], c, 0, -len, 0, 28); dreh(g, [[0.09, -0.006], [0.15, -0.026], [0.178, -0.056]], c, 0, -len, 0, 32); dreh(g, [[0.15, -0.048], [0.215, -0.078], [0.25, -0.122], [0.254, -0.132]], c, 0, -len, 0, 36);
  for (const [r, y] of [[0.112, -0.012], [0.178, -0.056], [0.254, -0.132]] as const) dreh(g, [[r - 0.002, -0.004], [r + 0.004, -0.003], [r + 0.004, 0.004]], ms, 0, -len + y, 0, 36);
  schein(b, g, { color: 'cream', emissive: 'cream', emissiveIntensity: 0.9, grime: 0, doubleSided: true, dimWithLamps: true } as never, { color: 'cream', grime: 0.8, doubleSided: true } as never, (m, h) => { dreh(h, [[0.03, 0.026], [0.095, 0.0], [0.15, -0.05], [0.21, -0.085], [0.246, -0.126]], m, 0, -len, 0, 30); });
  schein(b, g, GLAS_AN, GLAS_AUS, (m, h) => { birneIn(h, m, 0.12, 0, -len + 0.01, 0); });
  bake(g);
  const seed = b.id.length;
  b.onUpdate((_dt, t) => { const d = decayOf(b), a = d > 0.3 ? (d - 0.3) * 0.16 : 0; g.rotation.z = Math.sin(t * 1.7 + seed) * a; g.rotation.x = Math.cos(t * 1.55 + seed) * a * 0.5; });
});

registerProp('schreibtischlampe', (b) => {
  // Gelenklampe mit Federn, geripptem Kopf und Kippschalter
  const g = b.group, c = b.m({ color: b.p('color', 'orange'), roughness: 0.4, grime: 0.9, doubleSided: true } as never), m = stahl(b), ms = messing(b), dunkel = gummi(b);
  dreh(g, [[0.092, 0], [0.095, 0.008], [0.088, 0.02], [0.03, 0.03], [0.022, 0.045], [0, 0.047]], c, 0, 0, 0, 24); rund(g, 0.008, 0.01, dunkel, 0.05, 0.029, 0.03, false, 8);
  for (const s of [-1, 1]) { stab(g, [s * 0.009, 0.04, 0], [s * 0.009, 0.26, -0.09], 0.0035, m, 0.0035, 6); stab(g, [s * 0.009, 0.26, -0.09], [s * 0.009, 0.42, 0.07], 0.0035, m, 0.0035, 6); }
  for (const [y, z] of [[0.042, 0], [0.26, -0.09], [0.42, 0.07]] as const) { rund(g, 0.013, 0.03, dunkel, 0, y, z, false, 12).rotation.z = PI / 2; rund(g, 0.006, 0.036, ms, 0, y, z, false, 8).rotation.z = PI / 2; }
  for (let i = 0; i < 9; i++) { const t = i / 8; put(g, new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.0014, 4, 8), m), 0, 0.07 + t * 0.09, -0.005 - t * 0.037, PI / 2 + 0.38); }
  const k = put(g, new THREE.Group(), 0, 0.42, 0.085, grad(-38));
  dreh(k, [[0, 0.075], [0.022, 0.072], [0.03, 0.06], [0.032, 0.02], [0.05, -0.005], [0.078, -0.05], [0.084, -0.075]], c, 0, 0, 0, 24); for (const y of [0.03, 0.04, 0.05]) dreh(k, [[0.031, -0.002], [0.035, 0], [0.031, 0.002]], dunkel, 0, y, 0, 18); dreh(k, [[0.082, -0.078], [0.088, -0.075], [0.084, -0.07]], ms, 0, 0, 0, 24);
  birneIn(k, b.glow('cream', 1.4), 0.085, 0, 0.02, 0);
});

registerProp('vorhang', (b) => {
  // Schwere Bahn mit Kräuselband an Messingringen
  const w = b.p('w', 1.6), h = b.p('h', 2.3), g = b.group, ms = messing(b), col = b.m({ color: b.p('color', 'orange'), pattern: 'stoff', patternColor: 'brown', patternScale: 0.24, roughness: 1, doubleSided: true, patternInObjectSpace: true, grime: 1.3 } as never), n = Math.round(w / 0.16);
  stab(g, [-w / 2 - 0.1, h, 0.07], [w / 2 + 0.1, h, 0.07], 0.012, ms); for (const s of [-1, 1]) { put(g, ball(0.024, ms, 10), s * (w / 2 + 0.11), h, 0.07); stab(g, [s * (w / 2 + 0.04), h, 0], [s * (w / 2 + 0.04), h, 0.07], 0.007, ms); }
  for (let i = 0; i <= n; i++) put(g, new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.003, 5, 12), ms), -w / 2 + (i * w) / n, h - 0.006, 0.07, 0, PI / 2, 0);
  const s = drape(w, h - 0.05, n * 0.75, 0.05, col, b.id.length); s.userData.ownGeometry = undefined; put(g, s, 0, 0.02, 0.07);
  put(g, rbox(w, 0.05, 0.03, col, 0), 0, h - 0.055, 0.07);
  if (b.p('solid', false)) b.collide(w, 0.2, h);
});

registerProp('teppich', (b) => {
  /** params: w, d, color, round, inner (Innenfarbe, gibt einen schlichten Läufer mit Borte) */
  const w = b.p('w', 2.4), d = b.p('d', 1.6), color = b.p<string>('color', 'orange'), g = b.group, flor = (c: string): THREE.Material => b.m({ color: c, pattern: 'carpet', roughness: 1 } as never);
  if (b.p('round', false)) {
    // Runder Hochflor aus Ringen, außen Fransen
    const R = w / 2, farben = ['brown', color, 'sun', color, 'coral', 'cream', color];
    farben.forEach((c, i) => { const r = R * (1 - i * 0.145); put(g, cyl(r - 0.01, r, 0.014 + i * 0.002, flor(c), 40), 0, 0.007 + i * 0.001, 0); });
    for (let i = 0; i < 90; i++) { const a = (i / 90) * PI * 2; put(g, rbox(0.012, 0.004, 0.05, flor('sun'), 0), Math.sin(a) * (R + 0.018), 0.003, Math.cos(a) * (R + 0.018), 0, a + Math.sin(i * 7.3) * 0.2, 0); }
    return;
  }
  const inner = b.p<string>('inner', ''), s = Math.min(w, d);
  if (inner && inner === color && color === 'cream') { put(g, rbox(w, 0.015, d, b.m({ color }), 0), 0, 0.008, 0); put(g, rbox(w - 0.3, 0.017, d - 0.3, b.m({ color: inner }), 0), 0, 0.009, 0); return; } // Gehweg vor dem Haus
  /** Flacher Rahmen mit runden Ecken auf Höhe y. */
  const rand = (c: string, e: number, breit: number, y: number): void => { put(g, rahmen(w - e * 2, d - e * 2, w - (e + breit) * 2, d - (e + breit) * 2, 0.004, flor(c), Math.max(0.02, 0.12 * s - e * 0.2), Math.max(0.02, 0.14 * s - e * 0.2)), 0, y, 0, -PI / 2); };
  put(g, rbox(w, 0.013, d, flor(color), 0), 0, 0.0065, 0);
  if (inner) {
    if (inner !== color) put(g, rbox(w - 0.3, 0.015, d - 0.3, flor(inner), 0), 0, 0.0085, 0);
    const dunkel = flor(color === 'wood' ? 'black' : 'brown'), hell = flor('sun'), laengs = d > w;
    for (const q of [-1, 1]) for (const [ab, br, m] of [[0.07, 0.05, dunkel], [0.125, 0.018, hell], [0.16, 0.018, dunkel]] as const) put(g, laengs ? rbox(br, 0.003, d - 0.02, m, 0) : rbox(w - 0.02, 0.003, br, m, 0), laengs ? q * (w / 2 - ab) : 0, 0.0145, laengs ? 0 : q * (d / 2 - ab));
  } else {
    // Webteppich im Muster der Zeit: Borten und eine Reihe ineinander liegender Felder
    rand('brown', 0.0, 0.05, 0.012); rand('sun', 0.08, 0.035, 0.012); rand('brown', 0.145, 0.018, 0.012);
    const quer = w >= d, lang = Math.max(w, d) - 0.44, kurz = s - 0.44, n = Math.max(1, Math.round(lang / kurz / 0.72)), f = lang / n;
    for (let i = 0; i < n; i++) ['brown', 'sun', 'coral', 'cream'].forEach((c, k) => {
      const a = f * 0.92 * (1 - k * 0.235), e = kurz * (1 - k * 0.235); if (a < 0.05 || e < 0.05) return;
      const p = -lang / 2 + f * (i + 0.5); put(g, gestanzt(tafel(quer ? a : e, quer ? e : a, Math.min(a, e) * 0.3), 0.003, flor(i % 2 && k === 2 ? 'petrol' : c), 0, 5), quer ? p : 0, 0.0125 + k * 0.0012, quer ? 0 : p, -PI / 2);
    });
  }
  // Fransen an den schmalen Seiten
  const entlangZ = d >= w, br = Math.min(w, d), m = flor(inner ? (color === 'wood' ? 'black' : 'brown') : 'cream');
  if (color !== 'wood') for (let i = 0, n = Math.round(br / 0.045); i < n; i++) for (const q of [-1, 1]) { const u = -br / 2 + (i + 0.5) * (br / n), v = q * (Math.max(w, d) / 2 + 0.025), sch = Math.sin(i * 5.1 + q) * 0.22; put(g, rbox(0.014, 0.004, 0.06, m, 0), entlangZ ? u : v, 0.003, entlangZ ? v : u, 0, (entlangZ ? 0 : PI / 2) + sch, 0); }
});
