import * as THREE from 'three';
import { bake, ball, cyl, part, put, rbox } from '../build/shapes';
import { blende, gestanzt, lack, ring, stahl } from './geraet';
import { decayOf, registerProp, watched, type PropBuild } from './registry';
import { rng, rod, roomGlow } from './rooms2';

/**
 * Der Empfang (docs/world.md, „Empfang“): Hinter dem runden Tresen geht eine Sonne auf, ihre Strahlen laufen über Decke und Teppich
 * durch den ganzen Raum. Wer spricht, lässt sie steigen, und seine Stimme läuft als Licht in den Raum hinaus.
 * Nachts hängt die Sonne kopfüber unter dem Horizont. Dann ist sie ein Mund, der stumm nachspricht, und das Licht läuft in ihn hinein.
 */
const PI = Math.PI, deg = THREE.MathUtils.degToRad;
const mat = (b: PropBuild, color: string, o: Record<string, unknown> = {}): THREE.Material => b.m({ color, ...o } as never);

function eigen(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = put(parent, new THREE.Mesh(geo, m), x, y, z);
  mesh.userData.ownGeometry = mesh.userData.baked = true;
  return mesh;
}

// ---------------------------------------------------------------- Stimme als Licht

const TAKT = 1 / 20;
/** So schnell läuft die Stimme an den Birnen entlang (Meter je Sekunde). */
const TEMPO = 7;
/** Pegel der letzten vier Sekunden. */
class Spur {
  private readonly werte = new Float32Array(80);
  private kopf = 0;
  private rest = 0;
  schritt(dt: number, pegel: number): boolean {
    if ((this.rest += dt) < TAKT) return false;
    this.rest = Math.min(this.rest - TAKT, TAKT);
    this.kopf = (this.kopf + 1) % this.werte.length;
    this.werte[this.kopf] = pegel;
    return true;
  }
  vor(sek: number): number { const n = this.werte.length, k = Math.round(sek / TAKT); return k < 0 || k >= n ? 0 : this.werte[(this.kopf - k + n) % n]; }
}

/** Was die Welt meldet: Mikro-Pegel (setLevel) und ob gerade eine Stimme aus einem Lautsprecher kommt (setTalk). */
function stimme(b: PropBuild): { pegel(t: number): number } {
  let mikro = 0, redet = false;
  b.api('setLevel', ((v: number) => { mikro = v; }) as never);
  b.api('setTalk', ((v: boolean) => { redet = v; }) as never);
  return { pegel: (t) => Math.max(Math.min(1, Math.max(0, mikro - 0.06) * 2.2), redet ? 0.25 + 0.45 * Math.abs(Math.sin(t * 8.7)) * (0.55 + 0.45 * Math.sin(t * 2.3)) : 0) };
}

/** `weg`: Abstand von der Sonne in Metern. Am Tag läuft das Licht von ihr weg, nachts auf sie zu. */
interface Birne { x: number; y: number; z: number; weg: number }
const WEIT = 7.6;
function birnen(b: PropBuild, liste: Birne[], r: number): (spur: Spur, t: number, tag: boolean) => void {
  const halter = put(b.group, part('birnen')), geo = new THREE.SphereGeometry(r, 9, 7), m = new THREE.MeshBasicMaterial();
  const netz = put(halter, new THREE.InstancedMesh(geo, m, liste.length)), mm = new THREE.Matrix4(), c = new THREE.Color(), rnd = rng(b.id);
  const matt = liste.map(() => rnd());
  liste.forEach((q, i) => { netz.setMatrixAt(i, mm.setPosition(q.x, q.y, q.z)); netz.setColorAt(i, c.setRGB(0.1, 0.08, 0.06)); });
  netz.computeBoundingSphere();
  halter.userData.dispose = () => { geo.dispose(); m.dispose(); netz.dispose(); };
  return (spur, t, tag) => {
    const verfall = decayOf(b);
    liste.forEach((q, i) => {
      const l = spur.vor((tag ? q.weg : WEIT - q.weg) / TEMPO);
      if (tag) { const an = 0.34 + 0.07 * Math.sin(t * 1.3 - q.weg * 1.6) + l * 0.75; c.setRGB(an, an * 0.62, an * 0.24); }
      // Nachts fehlen Birnen, der Rest glimmt nur, wenn jemand spricht
      else { const an = matt[i] < verfall * 0.3 ? 0.012 : 0.03 + l * 0.9; c.setRGB(an, an * 0.2, an * 0.09); }
      netz.setColorAt(i, c);
    });
    netz.instanceColor!.needsUpdate = true;
  };
}

// ---------------------------------------------------------------- Die Sonne

/** Höhe des Horizonts, Radius der Nische und der Sonne. */
const schlund = new THREE.MeshBasicMaterial({ color: 0x050202 });
const H = 1.72, NISCHE = 0.74, R = 0.66;

registerProp('morgensonne', (b) => {
  /**
   * Holzwand hinter dem Tresen mit runder Nische. Ursprung am Boden an der Wand unter der Mitte, +Z in den Raum.
   * params: links, rechts (Breite der Wand neben der Mitte), h (Raumhöhe), mund (gleich kopfüber), fest (bleibt so, auch bei Licht)
   * api: setLevel(0..1), setTalk(an), setMund(true | false | null): kopfüber erzwingen oder dem Haus überlassen, isMund()
   */
  const links = b.p('links', 1.41), rechts = b.p('rechts', 1.12), hoch = b.p('h', 2.8), g = b.group;
  const holz = mat(b, 'wood', { roughness: 0.5, grime: 0.8 }), nacht = mat(b, 'black', { roughness: 0.9, grime: 0 });
  // Lamellen, ausgespart um die Nische
  put(g, rbox(links + rechts, hoch, 0.012, mat(b, 'black', { roughness: 0.95 }), 0), (rechts - links) / 2, hoch / 2, 0.006);
  for (let x = -links + 0.03; x < rechts; x += 0.074) {
    const halb = Math.abs(x) < NISCHE + 0.06 ? Math.sqrt((NISCHE + 0.06) ** 2 - x * x) : 0;
    for (const [y0, y1] of halb ? [[0, H - halb], [H + halb, hoch]] : [[0, hoch]]) if (y1 - y0 > 0.02) put(g, rbox(0.044, y1 - y0, 0.036, holz, 0), x, (y0 + y1) / 2, 0.03);
  }
  // Nische mit Rahmen
  put(g, cyl(NISCHE + 0.02, NISCHE + 0.02, 0.01, mat(b, 'cloth', { roughness: 0.95 }), 56), 0, H, 0.014, PI / 2);
  const reif = new THREE.Shape(); reif.absarc(0, 0, NISCHE + 0.07, 0, PI * 2, false); reif.holes.push(new THREE.Path().absarc(0, 0, NISCHE, 0, PI * 2, true));
  put(g, gestanzt(reif, 0.16, holz, 0.006, 56), 0, H, 0); ring(g, NISCHE + 0.012, 0.012, stahl(b), 0, H, 0.16, 0, 0, 72);
  // Strahlen an der Wand, sie gehen an der Decke weiter
  const lampen: Birne[] = [], r0 = NISCHE + 0.11, grenze = (a: number): number => Math.min(2.4, (hoch - 0.1 - H) / Math.max(0.01, Math.sin(a)), (Math.cos(a) > 0 ? rechts - 0.02 : links - 0.02) / Math.max(0.01, Math.abs(Math.cos(a))));
  for (let i = 0; i < 13; i++) {
    const a = deg(6 + i * 14), r1 = grenze(a), br = 0.05;
    if (r1 - r0 < 0.06) continue;
    const s = new THREE.Shape(); s.moveTo(Math.cos(a - br) * r0, Math.sin(a - br) * r0); s.lineTo(Math.cos(a - br) * r1, Math.sin(a - br) * r1); s.lineTo(Math.cos(a + br) * r1, Math.sin(a + br) * r1); s.lineTo(Math.cos(a + br) * r0, Math.sin(a + br) * r0); s.closePath();
    put(g, gestanzt(s, 0.02, mat(b, i % 2 ? 'orange' : 'sun', { roughness: 0.6 }), 0.003), 0, H, 0.048);
    for (let r = r0 + 0.07; r < r1 - 0.03; r += 0.13) lampen.push({ x: Math.cos(a) * r, y: H + Math.sin(a) * r, z: 0.085, weg: r - r0 });
  }
  const setzeLampen = birnen(b, lampen, 0.021);

  // Am Tag: volle Scheiben, die hinter dem Horizont auf und ab steigen
  const tagTeile = put(g, part('tag')), sonne = put(tagTeile, part('sonne'), 0, H, 0);
  const FARBEN = ['coral', 'orange', 'sun', 'cream'], RADIEN = [R, 0.53, 0.4, 0.26];
  const hell = FARBEN.map((c, i) => b.glow(c, [0.42, 0.5, 0.62, 0.8][i])), dunkel = FARBEN.map((c) => mat(b, c, { roughness: 0.7 }));
  const scheiben = RADIEN.map((r, i) => put(sonne, cyl(r, r, 0.02, hell[i], 56), 0, 0, 0.032 + i * 0.02, PI / 2));
  // Davor das Wasser: untere Hälfte mit dem Spiegelbild aus Holzleisten
  const wasser = put(tagTeile, part('wasser'), 0, H, 0), bogen = new THREE.Shape(); bogen.absarc(0, 0, NISCHE - 0.004, PI, PI * 2, false); bogen.closePath();
  put(wasser, gestanzt(bogen, 0.02, mat(b, 'tinte', { roughness: 0.6 }), 0, 40), 0, 0, 0.106);
  [['sun', 0.44], ['orange', 0.52], ['orange', 0.4], ['coral', 0.42], ['coral', 0.24], ['brown', 0.2]].forEach(([c, w], i) => { const y = -0.1 - i * 0.092; put(wasser, rbox((w as number) * 2, 0.034, 0.016, mat(b, c as string, { roughness: 0.6 }), 0), i % 2 ? 0.05 : -0.03, y, 0.133); });
  bake(wasser);

  // Nachts: dieselben Farben hängen als Lippen unter dem Horizont, dahinter ist es schwarz
  const mund = put(g, part('mund'), 0, H, 0);
  const halb = (aussen: number, innen: number): THREE.Shape => { const s = new THREE.Shape(); s.absarc(0, 0, aussen, PI, PI * 2, false); if (innen) s.absarc(0, 0, innen, PI * 2, PI, true); s.closePath(); return s; };
  eigen(mund, new THREE.ShapeGeometry(halb(0.52, 0), 40), schlund, 0, 0, 0.026).userData.keep = true;
  for (const [c, a, i, z, t] of [['coral', R, 0.55, 0.03, 0.07], ['orange', 0.56, 0.49, 0.03, 0.1], ['brown', 0.5, 0.46, 0.03, 0.06]] as const) put(mund, gestanzt(halb(a, i), t, mat(b, c, { roughness: 0.42, grime: 1.4 }), 0.004, 40), 0, 0, z);

  // Der Horizont: Kante mit einer Reihe Birnen. Am Tag Zierde, nachts stehen sie im Mund wie Zähne.
  put(g, rbox(NISCHE * 2 + 0.1, 0.05, 0.19, holz, 0), 0, H + 0.012, 0.095); put(g, rbox(NISCHE * 2 + 0.1, 0.008, 0.196, stahl(b), 0), 0, H + 0.04, 0.098);
  const reihe = put(g, part('reihe')), zahnTag = b.glow('sun', 1.1), zahnNacht = mat(b, 'clay', { roughness: 0.5, grime: 2 });
  const zaehne = new THREE.Group(); reihe.add(zaehne);
  for (let i = 0; i < 11; i++) { const x = (i - 5) * 0.088; put(zaehne, cyl(0.018, 0.018, 0.02, nacht, 10), x, H - 0.022, 0.14); const z = put(zaehne, ball(0.031, zahnTag, 12), x, H - 0.05, 0.14); z.scale.y = 1.15; z.name = i === 3 || i === 8 ? 'luecke' : 'zahn'; }

  // Schein: eine additive Scheibe, keine Lampe
  const kraft = { value: 0 }, farbe = { value: new THREE.Color(1, 0.55, 0.2) };
  const schein = new THREE.ShaderMaterial({ uniforms: { uP: kraft, uC: farbe }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v; void main() { v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uP; uniform vec3 uC; varying vec2 v; void main() { float r = length(v); float f = smoothstep(1.0, 0.0, r); gl_FragColor = vec4(uC * f * f * uP, 1.0); }' });
  const hof = eigen(put(g, part('schein')), new THREE.CircleGeometry(1.05, 40), schein, 0, H, 0.2); hof.renderOrder = 3; hof.userData.baked = false; hof.userData.dispose = () => schein.dispose();

  const spur = new Spur(), st = stimme(b);
  let kopfueber = b.p('mund', false), zwang: boolean | null = b.p('fest', false) ? kopfueber : null, dunkelZeit = 0, gesehen = 0, hoehe = 0.56, auf = 0.24, warAn: boolean | null = null;
  const zeige = (): void => { mund.visible = kopfueber; tagTeile.visible = !kopfueber; };
  zeige();
  b.api('setMund', ((v: boolean | null) => { zwang = v; }) as never);
  b.api('isMund', (() => kopfueber) as never);
  b.api('getAuf', (() => (kopfueber ? auf : hoehe)) as never);
  b.onUpdate((dt, t) => {
    const an = b.ctx.roomLightsOn(b.roomId), schaut = watched(b), verfallen = decayOf(b) > 0.3;
    if (an !== warAn) {
      warAn = an; scheiben.forEach((s, i) => { s.material = an ? hell[i] : dunkel[i]; });
      zaehne.traverse((o) => { if (o.name === 'zahn' || o.name === 'luecke') { (o as THREE.Mesh).material = an ? zahnTag : zahnNacht; o.visible = an || o.name === 'zahn'; } }); // zwei Birnen sind nachts fort
    }
    // Im Dunkeln sieht man sie erst noch richtig herum. Dreht man sich weg, hängt sie danach kopfüber.
    if (!an && verfallen) { dunkelZeit += dt; if (schaut) gesehen += dt; } else dunkelZeit = gesehen = 0;
    const soll = zwang ?? (!an && (kopfueber || gesehen > 0.8 || dunkelZeit > 12));
    if (soll !== kopfueber && !schaut) { kopfueber = soll; zeige(); }
    const pegel = st.pegel(t);
    if (spur.schritt(dt, pegel)) setzeLampen(spur, t, an);
    // Am Tag folgt sie der Stimme sofort, nachts spricht der Mund erst nach, wenn das Licht bei ihm angekommen ist
    const echo = spur.vor(WEIT / TEMPO);
    hoehe += (0.56 + 0.04 * Math.sin(t * 0.5) + pegel * 0.5 - hoehe) * Math.min(1, dt * (pegel > 0.1 ? 5 : 0.9));
    sonne.position.y = H - R + R * Math.min(1.06, hoehe);
    auf += (0.24 + 0.012 * Math.sin(t * 0.9) + echo * 0.9 - auf) * Math.min(1, dt * 11);
    mund.scale.y = Math.min(1.05, auf);
    const ziel = kopfueber && !an ? echo * 0.16 : an ? 0.13 + pegel * 0.22 : 0;
    kraft.value += (ziel - kraft.value) * Math.min(1, dt * 7); hof.visible = kraft.value > 0.004;
    farbe.value.setRGB(1, kopfueber ? 0.14 : 0.55, kopfueber ? 0.06 : 0.2);
  });
});

// ---------------------------------------------------------------- Decke und Teppich

/** Abstand vom Strahlenpunkt (x 0, z `mitte`) bis zur Wand in Richtung `a` (0 zeigt nach Osten). */
const bisWand = (w: number, d: number, mitte: number, a: number, rand = 0): number => {
  const c = Math.cos(a), s = Math.sin(a);
  return Math.min(c > 1e-4 ? (w - rand) / c : 99, s > 1e-4 ? (d - mitte - rand) / s : s < -1e-4 ? (mitte - rand) / -s : 99);
};
/** Winkel der Deckenbalken in Grad. Auf der Mittelachse bleibt Platz für die Leuchten. */
export const BALKEN = [-81, -63, -45, -27, -9, 9, 27, 45, 63, 81];

registerProp('strahlendecke', (b) => {
  /** Balken, die von der Sonne aus über die Decke laufen, darunter Birnen, dazwischen runde Leuchten. Ursprung: Raumecke auf Deckenhöhe. params: w, d, mitte, leuchten (x[]). api: setLevel, setTalk */
  const w = b.p('w', 8), d = b.p('d', 6), mitte = b.p('mitte', 2.45), holz = mat(b, 'wood', { roughness: 0.55 }), liste: Birne[] = [];
  for (const grad of BALKEN) {
    const a = deg(grad), lang = bisWand(w, d, mitte, a, 0.03), v = 0.3, dx = Math.cos(a), dz = Math.sin(a);
    put(b.group, rbox(lang - v, 0.13, 0.085, holz, 0), dx * (v + lang) / 2, -0.066 - (Math.abs(grad) % 2) * 0.001, mitte + dz * (v + lang) / 2, 0, -a);
    for (let r = 0.62; r < lang - 0.15; r += 0.36) liste.push({ x: dx * r, y: -0.146, z: mitte + dz * r, weg: 0.5 + r });
  }
  for (const x of b.p<number[]>('leuchten', [2.6, 5.9])) {
    const r = 0.16 + x * 0.028;
    put(b.group, cyl(r + 0.05, r + 0.07, 0.07, stahl(b), 36), x, -0.035, mitte); ring(b.group, r + 0.035, 0.016, blende(b), x, -0.075, mitte, PI / 2);
    roomGlow(b, b.group, (m) => put(new THREE.Group(), cyl(r, r, 0.03, m, 32), x, -0.075, mitte), 'cream');
  }
  const setze = birnen(b, liste, 0.024), spur = new Spur(), st = stimme(b);
  b.onUpdate((dt, t) => { if (spur.schritt(dt, st.pegel(t))) setze(spur, t, b.ctx.roomLightsOn(b.roomId)); });
});

registerProp('strahlenteppich', (b) => {
  /** Das Spiegelbild der Sonne im Teppich: Halbringe um den Tresen, dahinter Strahlen bis an die Wände. Ursprung: Raumecke. params: w, d, mitte, ringe ([Farbe, innen, außen][]), strahlen ([Farbe, innen][]) */
  const w = b.p('w', 8), d = b.p('d', 6), mitte = b.p('mitte', 2.45);
  const flaeche = (farbe: string, innen: number, aussen: number, a0: number, a1: number, y: number): void => {
    const n = Math.max(2, Math.ceil((a1 - a0) / 0.05)), pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n, grenze = bisWand(w, d, mitte, a, 0.02), p = Math.min(innen, grenze), q = Math.min(aussen, grenze);
      pos.push(Math.cos(a) * p, 0, mitte + Math.sin(a) * p, Math.cos(a) * q, 0, mitte + Math.sin(a) * q);
      if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx);
    eigen(b.group, g, mat(b, farbe, { pattern: 'carpet', roughness: 1, grime: 1.2 }), 0, y, 0).castShadow = false;
  };
  b.p<[string, number, number][]>('ringe', []).forEach(([c, i, a], k) => flaeche(c, i, a, -PI / 2, PI / 2, 0.004 + k * 0.0005));
  const strahlen = b.p<[string, number][]>('strahlen', []), n = 10;
  for (let i = 0; i < n; i++) { const a = deg(-81 + i * 18), br = deg(2.2); strahlen.forEach(([c, r], k) => flaeche(c, r, 20, a - br * (1 - k * 0.45), a + br * (1 - k * 0.45), 0.007 + k * 0.0005)); }
});

// ---------------------------------------------------------------- Tresen

const TR = { innen: 1.1, aussen: 1.66, winkel: 48 };
const segment = (innen: number, aussen: number, winkel: number): THREE.Shape => {
  const s = new THREE.Shape(), a = deg(winkel);
  s.absarc(0, 0, aussen, -PI / 2 - a, -PI / 2 + a, false); s.absarc(0, 0, innen, -PI / 2 + a, -PI / 2 - a, true); s.closePath();
  return s;
};

registerProp('rundtresen', (b) => {
  /** Runder Empfangstresen. Ursprung am Boden im Mittelpunkt des Bogens, der Bauch zeigt nach +Z. Platte auf 1,06 m. params: text. api: setText */
  const g = b.group, holz = mat(b, 'wood', { roughness: 0.42, grime: 0.7 }), vorn = lack(b), dunkel = blende(b), w = deg(TR.winkel);
  const stufe = (innen: number, aussen: number, y0: number, y1: number, m: THREE.Material, extra = 0, fase = 0.004): void => { put(g, gestanzt(segment(innen, aussen, TR.winkel + extra), y1 - y0, m, fase, 40), 0, y0, 0, -PI / 2); };
  stufe(TR.innen + 0.05, TR.aussen - 0.09, 0, 0.1, dunkel);
  stufe(TR.innen + 0.03, TR.aussen - 0.045, 0.1, 0.74, vorn);
  stufe(TR.innen + 0.03, TR.aussen, 0.76, 0.96, vorn);
  stufe(TR.innen - 0.05, TR.aussen + 0.1, 0.975, 0.995, stahl(b), 1.6, 0.002);
  stufe(TR.innen - 0.05, TR.aussen + 0.09, 0.995, 1.06, holz, 1.4, 0.008);
  // Rundstäbe vor dem Korpus, darüber eine Lichtfuge
  const n = 46;
  for (let i = 0; i < n; i++) { const a = -w + ((i + 0.5) / n) * 2 * w; put(g, cyl(0.026, 0.026, 0.64, holz, 8), Math.sin(a) * (TR.aussen - 0.04), 0.42, Math.cos(a) * (TR.aussen - 0.04)); }
  roomGlow(b, g, (m) => { const f = gestanzt(segment(TR.aussen - 0.06, TR.aussen - 0.02, TR.winkel - 0.5), 0.018, m, 0, 40); f.rotation.x = -PI / 2; f.position.y = 0.741; const h = new THREE.Group(); h.add(f); return h as never; });
  // Schubladen und ein Fach auf der Seite der Dame am Empfang
  for (let i = 0; i < 6; i++) { const a = -w + ((i + 0.5) / 6) * 2 * w; for (const y of [0.28, 0.55, 0.82]) { const q = put(g, new THREE.Group(), Math.sin(a) * (TR.innen + 0.03), y, Math.cos(a) * (TR.innen + 0.03), 0, a); put(q, rbox(0.26, 0.22, 0.012, holz, 0)); put(q, rbox(0.09, 0.014, 0.02, stahl(b), 0), 0, 0.05, -0.014); } }
  // Schriftzug, der sich um den Bauch legt
  const lang = 1.7, hoch = 0.15, r = TR.aussen + 0.006, schrift = put(g, b.sign(b.p('text', 'STUDIO MORGENROT'), { width: lang, aspect: lang / hoch, bg: '#1f4a4e', fg: '#f0d9a0' }), 0, 0.86, 0);
  schrift.geometry = new THREE.CylinderGeometry(r, r, hoch, 30, 1, true, -lang / 2 / r, lang / r); schrift.userData.ownGeometry = true;
  b.api('setText', ((t: string) => schrift.userData.setText(t)) as never);
  b.anchor('text', schrift); b.anchor('top', put(g, new THREE.Object3D(), 0, 1.06, (TR.innen + TR.aussen) / 2));
  for (let i = 0; i < 9; i++) for (const rr of [TR.innen + 0.13, TR.aussen - 0.1]) { const a = -w + 0.09 + (i / 8) * (2 * w - 0.18); b.collide(0.32, 0.32, 1.1, { cx: Math.sin(a) * rr, cz: Math.cos(a) * rr }); }
});

registerProp('fotomarke', (b) => {
  /** Runde Marke mit Schuhsohlen am Boden: hier stellt man sich für das Foto hin. +Z zeigt zur Kamera. */
  const g = b.group;
  for (const [r, c, y] of [[0.42, 'cream', 0.006], [0.37, 'coral', 0.008], [0.29, 'cream', 0.01]] as const) put(g, cyl(r, r, 0.002, mat(b, c, { grime: 1.4, roughness: 0.9 }), 36), 0, y, 0).castShadow = false;
  for (const s of [-1, 1]) { const f = put(g, new THREE.Group(), s * 0.085, 0.012, 0, 0, s * 0.14); for (const [z, l, w] of [[0.045, 0.1, 0.044], [-0.1, 0.045, 0.034]] as const) { const m = put(f, cyl(w, w, 0.002, mat(b, 'brown', { grime: 1.2 }), 16), 0, 0, z); m.scale.z = l / w; } }
});

registerProp('bogenrahmen', (b) => {
  /** Gestufter Rahmen um einen Durchgang, flach an der Wand. Ursprung am Boden in der Mitte. params: w, h (lichte Maße), farben (innen nach außen) */
  const w = b.p('w', 2.2), h = b.p('h', 2.3), t = 0.09;
  b.p('farben', ['wood', 'orange', 'sun']).forEach((c, i) => {
    const m = mat(b, c, { roughness: 0.6 }), q = i * t + t / 2, tief = 0.07 - i * 0.02;
    for (const s of [-1, 1]) put(b.group, rbox(t, h + (i + 1) * t, tief, m, 0), s * (w / 2 + q), (h + (i + 1) * t) / 2, tief / 2);
    put(b.group, rbox(w + i * 2 * t, t, tief, m, 0), 0, h + q, tief / 2);
  });
});

registerProp('leuchtkasten', (b) => {
  /** Schild, das mit dem Raumlicht leuchtet, an zwei Stangen von der Decke. Ursprung in der Mitte. params: text, w, aspect, stange. api: setText */
  const w = b.p('w', 1.4), h = w / b.p('aspect', 7), s = b.p('stange', 0.2);
  put(b.group, rbox(w + 0.06, h + 0.06, 0.1, lack(b), 0.01), 0, 0, 0.09);
  for (const x of [-w * 0.38, w * 0.38]) rod(b.group, [x, h / 2, 0.09], [x, h / 2 + s, 0.09], 0.009, stahl(b), 6);
  const an = put(b.group, b.sign(b.p('text', ''), { width: w, aspect: w / h, glow: true, bg: '#e9c98a', fg: '#4a1c0c' }), 0, 0, 0.142), aus = put(b.group, b.sign(b.p('text', ''), { width: w, aspect: w / h, bg: '#a88f62', fg: '#2a120a' }), 0, 0, 0.142);
  b.onUpdate(() => { an.visible = b.ctx.roomLightsOn(b.roomId); aus.visible = !an.visible; });
  b.api('setText', ((t: string) => { an.userData.setText(t); aus.userData.setText(t); }) as never);
});
