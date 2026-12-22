import * as THREE from 'three';
import { cyl, label, part, put, rbox } from '../build/shapes';
import { tr } from '../../i18n/lang';
import { bogenForm, eigen } from './architektur';
import { decal } from './kleinkram';
import { decayOf, registerProp, watched } from './registry';

/**
 * Das Haus selbst verändert sich: Tapete, die sich löst, und die Teile der sieben einmaligen Stellen (docs/haus.md).
 * Hier steht nur, wie etwas aussieht. Wann es geschieht, entscheidet src/haus.
 */
const PI = Math.PI;
/** Gitter in der Ebene x/y mit Tiefe z = f(x, y). */
export function relief(w: number, h: number, step: number, f: (x: number, y: number) => number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h, Math.round(w / step), Math.round(h / step)), p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, f(p.getX(i), p.getY(i)));
  geo.computeVertexNormals();
  return geo;
}
const g2 = (x: number, y: number, sx: number, sy: number): number => Math.exp(-((x / sx) ** 2) - (y / sy) ** 2);
/** Fällt zum Rand hin weich auf null, damit die Beule ohne Kante in die Wand übergeht. */
const rand = (t: number): number => { const k = THREE.MathUtils.clamp((1 - Math.abs(t)) / 0.35, 0, 1); return k * k * (3 - 2 * k); };

/** Gesicht hinter gespannter Tapete, Mund weit offen, darunter Hals und Schultern. Werte in Metern, y = 0 auf Höhe der Nase. */
export function gesicht(x: number, y: number): number {
  const kinn = y < 0 ? 1 + y * 1.1 : 1, r = (x / (0.12 * kinn)) ** 2 + ((y + 0.01) / 0.19) ** 2;
  let z = 0.13 * Math.exp(-(r ** 1.5)) + 0.05 * g2(x, y + 0.05, 0.26, 0.3) + 0.05 * Math.exp(-((x / 0.3) ** 4) - ((y + 0.36) / 0.12) ** 2);
  z += 0.03 * g2(x, y - 0.012, 0.017, 0.045) + 0.022 * g2(x, y - 0.075, 0.075, 0.02);
  for (const s of [-1, 1]) z += 0.012 * g2(x - s * 0.068, y + 0.02, 0.03, 0.03) - 0.034 * g2(x - s * 0.046, y - 0.04, 0.03, 0.02);
  return z - 0.075 * g2(x, y + 0.105, 0.032, 0.05);
}
/** Flache Hand mit gespreizten Fingern. seite: -1 oder 1, wohin der Daumen zeigt. */
export function hand(x: number, y: number, seite: number): number {
  let z = 0.034 * Math.exp(-(((x / 0.045) ** 2 + ((y + 0.03) / 0.05) ** 2) ** 1.8)) + 0.012 * g2(x, y, 0.11, 0.13);
  for (const [a, len, off] of [[-22, 0.075, -0.034], [-7, 0.092, -0.012], [6, 0.088, 0.012], [20, 0.066, 0.034], [62, 0.06, 0.036]] as const) {
    const w = THREE.MathUtils.degToRad(a) * seite, ox = off * seite, oy = a > 60 ? -0.045 : 0.008, dx = Math.sin(w), dy = Math.cos(w);
    const t = THREE.MathUtils.clamp((x - ox) * dx + (y - oy) * dy, 0, len), d = Math.hypot(x - ox - dx * t, y - oy - dy * t);
    z = Math.max(z, 0.036 * Math.exp(-((d / 0.0125) ** 2)));
  }
  return z;
}

// ---------------------------------------------------------------- Tapete, die sich löst

type Putz = (g: CanvasRenderingContext2D, W: number, H: number, u: number, r: () => number) => void;
const stift = (g: CanvasRenderingContext2D, px: number): void => { g.strokeStyle = g.fillStyle = 'rgba(12,7,5,.95)'; g.lineWidth = Math.max(2, px * 0.1); g.lineCap = 'round'; g.font = `700 ${px}px "Courier New", monospace`; g.textAlign = 'left'; g.textBaseline = 'middle'; };
const INHALT: Record<string, Putz> = {
  /** Größenmarken wie an einem Türrahmen, nur dass jede Marke eine Nummer ist und alle gleich groß waren. */
  masse(g, W, H, u, r) {
    stift(g, u * 0.06);
    for (let i = 0; i < 9; i++) { const y = H * (0.16 + i * 0.082) + r() * 4; g.beginPath(); g.moveTo(W * 0.2, y); g.lineTo(W * (0.42 + r() * 0.06), y + r() * 4 - 2); g.stroke(); g.fillText(`04${String(17 - i).padStart(2, '0')}`, W * 0.52, y); }
  },
  striche(g, W, H, u, r) {
    stift(g, u * 0.05);
    for (let row = 0; row < 9; row++) for (let k = 0; k < 3; k++) {
      const x = W * (0.2 + k * 0.23), y = H * (0.12 + row * 0.085), a = u * 0.045;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + i * a * 0.42 + r() * 2, y); g.lineTo(x + i * a * 0.42 + r() * 3, y + a); g.stroke(); }
      if (row * 3 + k < 25) { g.beginPath(); g.moveTo(x - a * 0.3, y + a * 0.8); g.lineTo(x + a * 1.6, y + a * 0.15); g.stroke(); }
    }
  },
  tuer(g, W, H, u) {
    stift(g, u * 0.05);
    g.textAlign = 'center';
    tr('Hier war\nmeine Tür.').split('\n').forEach((t, i) => g.fillText(t, W * 0.5, H * 0.3 + i * u * 0.07));
    g.lineWidth = u * 0.007; g.strokeRect(W * 0.24, H * 0.44, W * 0.52, H * 0.7);
    g.beginPath(); g.arc(W * 0.66, H * 0.76, u * 0.014, 0, PI * 2); g.fill();
  },
};

registerProp('tapetenbahn', (b) => {
  /**
   * Eine Bahn Tapete hat sich oben gelöst und hängt vornüber, dahinter der alte Putz. Ursprung auf der Wand am Boden.
   * params: w, oben (Oberkante), bis (so tief ist sie abgelöst), ab (Verfall, ab dem sie hängt), inhalt. Wechselt nie, während jemand hinsieht.
   */
  const w = b.p('w', 0.5), oben = b.p('oben', 2.78), bis = b.p('bis', 1.3), ab = b.p('ab', 0.6), h = oben - bis, inhalt = INHALT[b.p('inhalt', 'masse')];
  const g = put(b.group, part('bahn'));
  g.userData.keep = true;
  const flaeche = decal(b, w, h, (c, W, H, r) => {
    const u = W / w;
    // Rissige Ränder, darunter grauer Putz mit Leimspuren
    c.beginPath(); c.moveTo(W * 0.04, H);
    for (let i = 0; i <= 24; i++) c.lineTo(W * (0.015 + r() * 0.045), H * (1 - i / 24));
    for (let i = 0; i <= 24; i++) c.lineTo(W * (0.985 - r() * 0.045), (H * i) / 24);
    c.closePath(); c.fillStyle = '#a3977d'; c.fill(); c.save(); c.clip();
    c.fillStyle = '#5d5140'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '128,112,88' : '34,27,20'},${0.06 + r() * 0.12})`; c.fillRect(r() * W, r() * H, u * (0.01 + r() * 0.05), u * (0.04 + r() * 0.3)); }
    inhalt?.(c, W, H, u, r);
    const schatten = c.createLinearGradient(0, H * 0.72, 0, H);
    schatten.addColorStop(0, 'rgba(8,5,3,0)'); schatten.addColorStop(1, 'rgba(8,5,3,.85)');
    c.fillStyle = schatten; c.fillRect(0, 0, W, H);
    c.restore();
  });
  put(g, flaeche, 0, bis + h / 2, 0.005);
  // Das Papier: läuft an der Wand hoch, kippt nach vorn und hängt mit der Rückseite nach außen herunter
  const n = 22, lang = h * 0.62, radius = 0.075, reihen: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * (PI * radius + lang), a = Math.min(s / radius, PI), rest = Math.max(0, s - PI * radius), welle = rest / lang;
    reihen.push([radius * Math.sin(a) - rest, 0.006 + radius * (1 - Math.cos(a)) + Math.sin(welle * PI * 1.1) * 0.05 - welle * 0.03 + welle ** 3 * 0.16]);
  }
  const pos: number[] = [], idx: number[] = [], m = 6;
  for (const seite of [0, 1]) reihen.forEach(([y, z], i) => { for (let k = 0; k <= m; k++) { const x = (k / m - 0.5) * w * (0.97 - 0.05 * Math.sin(i * 1.7) ** 2), e = i > n - 3 ? (Math.sin(k * 2.3) * 0.05 + Math.cos(k * 4.1) * 0.03) * (i - n + 3) / 3 : 0; pos.push(x, y + e + (k / m - 0.5) * 0.05 * (i / n), z + seite * 0.0015); } });
  const per = (n + 1) * (m + 1);
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, c = a + m + 1; idx.push(a, a + 1, c, a + 1, c + 1, c, per + a, per + c, per + a + 1, per + a + 1, per + c, per + c + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const blatt = put(g, new THREE.Mesh(geo, b.m({ color: 'clay', grime: 2, roughness: 1, pattern: 'wallpaper', patternColor: 'brown' } as never)), 0, bis, 0);
  blatt.userData.ownGeometry = true; blatt.receiveShadow = true;
  g.visible = false;
  let weg = 1;
  b.onUpdate((dt, time) => {
    const soll = decayOf(b) >= ab;
    if (soll !== g.visible) { weg = watched(b) ? 0 : weg + dt; if (weg > 0.3) g.visible = soll; }
    if (g.visible) blatt.rotation.x = 0.012 * Math.sin(time * 0.7 + b.group.position.z) + 0.006 * Math.sin(time * 1.9);
  });
  b.api('haengt', (() => g.visible) as never);
});

// ---------------------------------------------------------------- Licht unter der Tür

registerProp('lichtspalt', (b) => {
  /** Unter einer Tür scheint Licht hervor, zwei Füße stehen davor. Ursprung auf der Wandfläche am Boden, Mitte der Tür. api: setze(licht 0..1, fuesse Versatz in m, da 0..1) */
  const w = b.p('w', 0.88), uniforms = { uLicht: { value: 0 }, uVersatz: { value: 0 }, uDa: { value: 1 } };
  const machen = (boden: boolean) => new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: boden ? { BODEN: 1 } : {},
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `uniform float uLicht, uVersatz, uDa; varying vec2 vUv;
      void main(){
        float x = (vUv.x - 0.5) * ${w.toFixed(3)}, d = 1.0 - vUv.y;
        #ifdef BODEN
          float l = exp(-d * 4.2) * 0.55 * smoothstep(0.0, 0.10 + 0.2 * d, 0.5 - abs(vUv.x - 0.5)), weich = 0.012 + 0.05 * d;
        #else
          float l = 2.4, weich = 0.008;
        #endif
        float s = min(abs(x - uVersatz - 0.085), abs(x - uVersatz + 0.085));
        l *= 1.0 - uDa * (1.0 - smoothstep(0.042 - weich, 0.042 + weich, s));
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.27) * l * uLicht, 1.0);
      }`,
  });
  const spalt = put(b.group, new THREE.Mesh(new THREE.PlaneGeometry(w, 0.02), machen(false)), 0, 0.013, -0.066);
  const boden = put(b.group, new THREE.Mesh(new THREE.PlaneGeometry(w, 0.85), machen(true)), 0, 0.008, 0.36, -PI / 2);
  for (const m of [spalt, boden]) { m.userData.ownGeometry = m.userData.keep = true; m.renderOrder = 3; }
  b.group.userData.dispose = () => { (spalt.material as THREE.Material).dispose(); (boden.material as THREE.Material).dispose(); };
  b.api('setze', ((licht: number, versatz: number, da: number) => { uniforms.uLicht.value = licht; uniforms.uVersatz.value = versatz; uniforms.uDa.value = da; b.group.visible = licht > 0.002; }) as never);
});

// ---------------------------------------------------------------- Tapete statt Straße

registerProp('tapetenwand', (b) => {
  /** Glatte Tapetenwand dicht hinter einer Scheibe. Ursprung am Boden, Mitte, Vorderseite +Z. params: w, h */
  const m = put(b.group, new THREE.Mesh(new THREE.BoxGeometry(b.p('w', 8), b.p('h', 2.8), 0.04), b.m('wall')), 0, b.p('h', 2.8) / 2, -0.02);
  m.userData.ownGeometry = true;
});

// ---------------------------------------------------------------- Augen in der Tapete

registerProp('tapetenaugen', (b) => {
  /** Augen in den Mustern der Tapete. params: plaetze [x, y, z, drehung in Grad][] in Raumkoordinaten. api: setze(i, offen 0..1, blick x, blick y), fertig() */
  const plaetze = b.p<[number, number, number, number][]>('plaetze', []), n = Math.max(1, plaetze.length);
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(0.19, 0.12) as never), daten = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aAuge', daten);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec3 aAuge; varying vec3 vAuge; varying vec2 vP; void main(){ vAuge = aAuge; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `varying vec3 vAuge; varying vec2 vP;
      void main(){
        float q = vP.x / 0.086, rund = 1.0 - q * q;
        if (vAuge.x < 0.02 || rund <= 0.0) discard;
        float hoch = 0.040 * rund * vAuge.x, tief = -0.027 * rund * vAuge.x, lid = min(hoch - vP.y, vP.y - tief);
        if (lid < -0.006) discard;
        vec2 p = vP - vec2(vAuge.y * 0.030, vAuge.z * 0.012);
        float r = length(p);
        vec3 c = mix(vec3(0.150, 0.118, 0.074), vec3(0.075, 0.040, 0.022), smoothstep(0.045, 0.086, abs(vP.x)));
        c = mix(c, vec3(0.105, 0.036, 0.008) * (0.6 + 0.5 * smoothstep(0.012, 0.028, r)), smoothstep(0.031, 0.028, r));
        c = mix(c, vec3(0.002), smoothstep(0.0145, 0.0125, r));
        c += vec3(0.22, 0.2, 0.16) * smoothstep(0.006, 0.003, length(p - vec2(-0.009, 0.011)));
        c *= 0.25 + 0.75 * smoothstep(0.0, 0.016, hoch - vP.y);
        c = mix(vec3(0.004, 0.002, 0.001), c, smoothstep(-0.001, 0.002, lid));
        gl_FragColor = vec4(c, smoothstep(-0.006, -0.002, lid));
      }`,
  });
  const mesh = put(b.group, new THREE.InstancedMesh(geo, mat, n)), o = new THREE.Object3D();
  plaetze.forEach(([x, y, z, grad], i) => { o.position.set(x, y, z); o.rotation.set(0, THREE.MathUtils.degToRad(grad), 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
  mesh.frustumCulled = false; mesh.userData.ownGeometry = mesh.userData.keep = true;
  b.group.userData.dispose = () => { mat.dispose(); mesh.dispose(); };
  b.api('setze', ((i: number, offen: number, x: number, y: number) => { daten.setXYZ(i, offen, x, y); }) as never);
  b.api('fertig', (() => { daten.needsUpdate = true; }) as never);
});

// ---------------------------------------------------------------- Schatten ohne Körper

const BILDER = 7, BW = 104, BH = 200;
/** Schattenriss von der Seite, Blick nach links. schritt 0 bis 1 ist ein Doppelschritt, null steht er und sieht heraus. */
function schattenriss(g: CanvasRenderingContext2D, ox: number, schritt: number | null): void {
  const cx = ox + BW / 2, boden = BH - 4, gross = BH - 18, y = (k: number): number => boden - gross * k;
  g.fillStyle = g.strokeStyle = '#000'; g.lineCap = g.lineJoin = 'round';
  const linie = (dicke: number, pts: [number, number][]): void => { g.lineWidth = dicke; g.beginPath(); pts.forEach(([a, c], i) => g[i ? 'lineTo' : 'moveTo'](a, c)); g.stroke(); };
  const steht = schritt === null, s = steht ? 0 : Math.sin(schritt * PI * 2), kopf = steht ? 0 : -5;
  for (const k of [-1, 1]) {
    const f = steht ? k * 9 : k * s * 25, knie = steht ? f * 0.8 : f * 0.45 - 5;
    linie(14, [[cx + (steht ? k * 6 : 0), y(0.5)], [cx + knie, y(0.27)], [cx + f, y(0.03)]]);
    linie(8, [[cx + f + 2, y(0.012)], [cx + f - (steht ? 0 : 11), y(0.01)]]);
    const arm = steht ? k * 22 : -k * s * 17;
    linie(8.5, [[cx + (steht ? k * 16 : 1), y(0.8)], [cx + (steht ? k * 21 : arm * 0.55 + 3), y(0.6)], [cx + arm, y(0.41)]]);
  }
  linie(steht ? 36 : 27, [[cx - (steht ? 0 : 2), y(0.755)], [cx + (steht ? 0 : 2), y(0.55)]]);
  linie(14, [[cx - (steht ? 0 : 2), y(0.8)], [cx + kopf * 0.7, y(0.89)]]);
  g.beginPath(); g.ellipse(cx + kopf, y(0.93), steht ? 10 : 11.5, 13.5, 0, 0, PI * 2); g.fill();
  if (!steht) { g.beginPath(); g.moveTo(cx + kopf - 10, y(0.94)); g.lineTo(cx + kopf - 14.5, y(0.915)); g.lineTo(cx + kopf - 9, y(0.9)); g.fill(); }
}

registerProp('wandschatten', (b) => {
  /** Der Schatten eines Menschen auf der Wand, zu dem es niemanden gibt. Läuft nach lokal -X. params: h (Größe). api: setze(bild 0..5 gehend, 6 schaut heraus, stärke 0..1) */
  const h = b.p('h', 2.0), w = (h * BW) / BH;
  let tex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = BW * BILDER; c.height = BH;
    const g = c.getContext('2d');
    if (g) for (let i = 0; i < BILDER; i++) schattenriss(g, i * BW, i < 6 ? i / 6 : null);
    tex = new THREE.CanvasTexture(c); tex.repeat.set(1 / BILDER, 1);
  }
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, map: tex, transparent: true, opacity: 0, depthWrite: false });
  const m = put(b.group, new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), 0, h / 2 + 0.01, 0);
  m.userData.ownGeometry = m.userData.keep = true; m.renderOrder = 2;
  b.group.userData.dispose = () => { tex?.dispose(); mat.dispose(); };
  b.api('setze', ((bild: number, staerke: number) => { if (tex) tex.offset.x = bild / BILDER; mat.opacity = staerke * 0.86; m.visible = staerke > 0.01; }) as never);
});

// ---------------------------------------------------------------- Etwas drückt gegen die Tapete

registerProp('wandrelief', (b) => {
  /** Gesicht und zwei Hände hinter der Tapete. Ursprung auf der Wand am Boden. api: setze(teil 0 Gesicht, 1 und 2 Hände, druck 0..1, x, y) */
  const mat = b.m('wall');
  // Im Licht der eigenen Taschenlampe wirft eine Beule kaum Schatten. Deshalb liegt auf Mulden und steilen Stellen eine dunkle Haut.
  const haut = new THREE.MeshBasicMaterial({ color: 0x120a05, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const teile = ([[0.86, 1.04, gesicht], ...[-1, 1].map((s) => [0.5, 0.56, (x: number, y: number) => 1.35 * hand(x / 1.35, y / 1.35, s)])] as [number, number, (x: number, y: number) => number][]).map(([w, h, f]) => {
    const geo = relief(w, h, 0.0085, (x, y) => f(x, y) * rand(x / (w / 2)) * rand(y / (h / 2))), pos = geo.attributes.position, nor = geo.attributes.normal, farbe = new Float32Array(pos.count * 4);
    const sp = Math.round(w / 0.0085) + 1, n = pos.count, z = (i: number, ersatz: number): number => (i < 0 || i >= n ? ersatz : pos.getZ(i));
    for (let i = 0; i < n; i++) {
      const hier = pos.getZ(i), mulde = (z(i - 4, hier) + z(i + 4, hier) + z(i - 4 * sp, hier) + z(i + 4 * sp, hier)) / 4 - hier;
      // Licht fällt von oben: Unterseiten sind dunkler als Oberseiten
      const dunkel = Math.max(0, mulde - 0.0008) * 95 + Math.max(0, 0.97 - nor.getZ(i)) * 1.7 + Math.max(0, -nor.getY(i)) * 0.55;
      farbe.set([1, 1, 1, Math.min(0.9, dunkel)], i * 4);
      // Ab 45 Grad legt das Material die Tapete von der Seite auf, das Muster zerspringt. Die Normalen bleiben deshalb flacher als die Form.
      const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i), k = Math.min(1, (0.85 * nz) / (Math.hypot(nx, ny) || 1)), l = Math.hypot(nx * k, ny * k, nz);
      nor.setXYZ(i, (nx * k) / l, (ny * k) / l, nz / l);
    }
    const m = put(b.group, new THREE.Mesh(geo, mat), 0, 1.5, 0.0015), dunkel = put(m, new THREE.Mesh(geo.clone().setAttribute('color', new THREE.BufferAttribute(farbe, 4)), haut));
    for (const o of [m, dunkel]) { o.userData.ownGeometry = o.userData.keep = true; }
    dunkel.renderOrder = 2; m.receiveShadow = true; m.visible = false;
    return m;
  });
  b.group.userData.dispose = () => haut.dispose();
  b.api('setze', ((teil: number, druck: number, x: number, y: number) => { const m = teile[teil]; m.visible = druck > 0.03; m.scale.z = Math.max(druck, 0.03); m.position.x = x; m.position.y = y; }) as never);
});

// ---------------------------------------------------------------- Der Gang geht weiter

registerProp('gangverlaengerung', (b) => {
  /** Der Sonnengang hinter seiner Nordwand noch einmal, länger, mit denselben Türen. Ursprung: Nordwestecke am Boden, läuft nach -Z. Nur zum Ansehen, keine Kollision. params: w, h, len */
  const w = b.p('w', 3), h = b.p('h', 2.8), len = b.p('len', 19), T = 0.2, mitte = -len / 2;
  const kasten = (x: number, y: number, z: number, bx: number, by: number, bz: number, mat: THREE.Material) => eigen(b.group, new THREE.BoxGeometry(bx, by, bz), mat, x, y, z);
  const wand = b.m('wall'), sockel = b.m('wainscot'), leiste = b.m('trim'), metall = b.m('metal');
  kasten(w / 2, -0.05, mitte, w, 0.1, len, b.m('lino'));
  kasten(w / 2, h + 0.05, mitte, w, 0.1, len, b.m({ color: 'cream', grime: 1.4 } as never));
  for (const s of [-1, 1]) {
    const x = s < 0 ? 0 : w;
    kasten(x + (s * T) / 2, h / 2, mitte, T, h, len, wand);
    kasten(x - s * 0.006, 0.5, mitte, 0.012, 0.8, len, sockel);
    kasten(x - s * 0.012, 0.925, mitte, 0.024, 0.05, len, leiste);
    kasten(x - s * 0.0125, 0.05, mitte, 0.025, 0.1, len, leiste);
  }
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
  for (let z = 1.2; z < len; z += 2.35) {
    for (const [t, dicke, farbe] of [[0, 0.16, 'wood'], [0.022, 0.072, 'orange']] as const) {
      const geo = new THREE.ExtrudeGeometry(bogenForm(w, h, 0.1 + t, 0.2 + t, 0.35), { depth: dicke, bevelEnabled: false, curveSegments: 8 });
      geo.translate(0, 0, -dicke / 2);
      eigen(b.group, geo, b.m({ color: farbe, pattern: farbe === 'wood' ? 'panel' : undefined, patternColor: 'black', roughness: 0.5, grime: 1 } as never), w / 2, 0, -z);
    }
  }
  for (let z = 1.5; z < len; z += 3) put(b.group, rbox(1.26, 0.05, 0.36, metall), w / 2, h - 0.025, -z);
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
