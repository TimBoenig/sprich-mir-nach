/**
 * Erstes Bild der Einleitung: der Beifahrersitz auf der Fahrt zum Studio. Die Einladung liegt lesbar oben, daneben spielt ein
 * Kassettenrekorder das Band aus dem Umschlag. Eigene kleine Szene mit eigenem Licht, vorbeiziehende Bäume werfen die Schatten.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { tr } from '../../i18n/lang';

export interface Beifahrersitz {
  readonly scene: THREE.Scene;
  /** t: Sekunde in der Einstellung, `play`: Sekunde, in der die Taste fällt. */
  update(t: number, play: number): void;
  dispose(): void;
}
type G = CanvasRenderingContext2D;
const CREME = '#e6d7b0', TINTE = '#33231a', ORANGE = '#c9672a', ROT = '#a63a24', SONNE = '#dfa23c', PETROL = '#2b6468';
const SCHILD = '"Helvetica Neue", Helvetica, Arial, sans-serif';

/** Aufgehende Sonne mit Ringen, das Zeichen des Studios. */
function sonne(g: G, x: number, y: number, r: number): void {
  [ROT, ORANGE, SONNE, CREME, ORANGE].forEach((f, i) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r * (1 - i * 0.19), Math.PI, 0); g.fill(); });
}
function schreib(g: G, s: string, x: number, y: number, px: number, breit: number, farbe = TINTE, font = `800 {px}px ${SCHILD}`): void {
  g.fillStyle = farbe; g.font = font.replace('{px}', String(px));
  const w = g.measureText(s).width;
  if (w > breit) g.font = font.replace('{px}', String(Math.floor((px * breit) / w)));
  g.fillText(s, x, y);
}
function papier(g: G, w: number, h: number): void {
  g.fillStyle = CREME; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(120,80,30,${0.02 + (i % 5) * 0.008})`; g.fillRect((i * 173) % w, (i * 97) % h, 40 + ((i * 31) % 160), 2); }
}

export function createBeifahrersitz(): Beifahrersitz {
  const scene = new THREE.Scene(), weg: { dispose(): void }[] = [];
  scene.background = new THREE.Color('#1a100a');
  const bild = (w: number, h: number, male: (g: G, w: number, h: number) => void): THREE.CanvasTexture => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); if (g) male(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; weg.push(t);
    return t;
  };
  const mat = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => { const m = new THREE.MeshStandardMaterial({ roughness: 0.7, ...o }); weg.push(m); return m; };
  const teil = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, wirft = true): THREE.Mesh => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = wirft; o.receiveShadow = true; weg.push(geo); parent.add(o);
    return o;
  };

  // Sitz: brauner Cord mit einem breiten Streifen, dahinter die Lehne
  const cord = bild(1024, 256, (g, w, h) => {
    g.fillStyle = '#6b3d20'; g.fillRect(0, 0, w, h);
    [['#8f4a22', 0.3, 0.42], [ORANGE, 0.42, 0.5], [SONNE, 0.5, 0.56], [ORANGE, 0.56, 0.64], ['#8f4a22', 0.64, 0.76]].forEach(([f, a, b]) => { g.fillStyle = f as string; g.fillRect(w * (a as number), 0, w * ((b as number) - (a as number)), h); });
    for (let x = 0; x < w; x += 10) { g.fillStyle = 'rgba(20,8,2,.34)'; g.fillRect(x, 0, 4, h); g.fillStyle = 'rgba(255,220,170,.10)'; g.fillRect(x + 5, 0, 2, h); }
  });
  const stoff = mat({ map: cord, roughness: 1 });
  const polster = (w: number, d: number): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(w, d, 40, 24).rotateX(-Math.PI / 2), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w, z = p.getZ(i) / d; p.setY(i, -0.34 * Math.abs(x) ** 3.2 - 0.3 * Math.max(0, Math.abs(z) - 0.3) ** 2 + 0.003 * Math.sin(z * 20)); }
    g.computeVertexNormals();
    return g;
  };
  teil(scene, polster(1.5, 0.95), stoff, 0, 0, 0.05, false);
  const lehne = teil(scene, polster(1.5, 1.0), stoff, 0, 0.44, -0.52, false); lehne.rotation.x = 1.25;

  // Umschlag, darauf die Einladung
  const umschlag = bild(640, 440, (g, w, h) => {
    papier(g, w, h); g.strokeStyle = 'rgba(70,40,15,.55)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w / 2, h * 0.56); g.lineTo(w, 0); g.moveTo(0, h); g.lineTo(w * 0.4, h * 0.46); g.moveTo(w, h); g.lineTo(w * 0.6, h * 0.46); g.stroke();
  });
  const karte = bild(1280, 900, (g, w, h) => {
    papier(g, w, h);
    g.strokeStyle = ORANGE; g.lineWidth = 10; g.strokeRect(34, 34, w - 68, h - 68);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    sonne(g, w / 2, 250, 170); g.fillStyle = PETROL; g.fillRect(w / 2 - 230, 250, 460, 12);
    schreib(g, 'STUDIO MORGENROT', w / 2, 360, 92, w - 180);
    schreib(g, tr('lädt Sie zum Aufnahmetag ein.'), w / 2, 440, 58, w - 180, PETROL);
    g.fillStyle = PETROL; g.fillRect(w / 2 - 330, 490, 660, 130);
    schreib(g, tr('Gast Nr. 0417'), w / 2, 588, 96, 600, CREME);
    schreib(g, tr('Jemand, der Sie vermisst, hat Sie empfohlen:'), w / 2, 706, 50, w - 180);
    schreib(g, 'M. S.', w / 2, 812, 104, 400, '#24365c', 'italic 700 {px}px "Segoe Print", "Bradley Hand", "Snell Roundhand", Georgia, serif');
  });
  const blatt = (w: number, d: number, map: THREE.Texture): [THREE.BufferGeometry, THREE.Material] => {
    const g = new THREE.PlaneGeometry(w, d, 10, 8).rotateX(-Math.PI / 2), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setY(i, 0.9 * p.getX(i) ** 2 * (0.4 + p.getZ(i) * 2));
    g.computeVertexNormals();
    return [g, mat({ map, roughness: 0.85, side: THREE.DoubleSide })];
  };
  teil(scene, ...blatt(0.26, 0.18, umschlag), -0.2, 0.004, -0.045).rotation.y = 0.32;
  teil(scene, ...blatt(0.25, 0.176, karte), -0.16, 0.012, 0.045).rotation.y = 0.07;

  // Kassettenrekorder zum Mitnehmen
  const geraet = new THREE.Group(); geraet.position.set(0.17, 0.001, 0.03); geraet.rotation.y = -0.16; scene.add(geraet);
  const creme = mat({ color: '#cdbb8f', roughness: 0.45 }), dunkel = mat({ color: '#1d1916', roughness: 0.5 }), chrom = mat({ color: '#b8b2a2', roughness: 0.25, metalness: 0.7 }), rotM = mat({ color: ROT, roughness: 0.4 });
  teil(geraet, new RoundedBoxGeometry(0.21, 0.05, 0.25, 3, 0.012), creme, 0, 0.026, 0);
  const deckel = bild(512, 610, (g, w, h) => {
    g.fillStyle = '#d5c497'; g.fillRect(0, 0, w, h);
    [ROT, ORANGE, SONNE].forEach((f, i) => { g.fillStyle = f; g.fillRect(0, h * 0.4 + i * 14, w, 14); });
    // Lautsprecher: Lochblech
    g.fillStyle = '#2a211a'; g.fillRect(34, 30, w - 68, h * 0.31);
    for (let y = 0; y < 13; y++) for (let x = 0; x < 31; x++) { g.fillStyle = '#6e604a'; g.beginPath(); g.arc(48 + x * 13.9 + (y % 2) * 7, 42 + y * 14, 4.2, 0, 7); g.fill(); }
    sonne(g, w * 0.86, h * 0.525, 30);
    g.textAlign = 'left'; schreib(g, 'MORGENROT  M 79', 30, h * 0.52, 25, 300, TINTE);
  });
  const oben = teil(geraet, new THREE.PlaneGeometry(0.19, 0.227).rotateX(-Math.PI / 2), mat({ map: deckel, roughness: 0.5 }), 0, 0.0514, 0, false); void oben;
  // Fach mit Kassette: Etikett, Fenster, zwei Spulen
  teil(geraet, new RoundedBoxGeometry(0.136, 0.004, 0.084, 2, 0.002), dunkel, 0, 0.0525, 0.056, false);
  const band = bild(512, 300, (g, w, h) => {
    g.fillStyle = '#26201c'; g.fillRect(0, 0, w, h); g.fillStyle = CREME; g.fillRect(28, 22, w - 56, h * 0.62);
    g.fillStyle = ORANGE; g.fillRect(28, 22, w - 56, 14); g.textAlign = 'center'; schreib(g, tr('Bitte unterwegs hören'), w / 2, 78, 36, w - 100);
    g.fillStyle = '#120e0c'; g.fillRect(w * 0.2, h * 0.36, w * 0.6, h * 0.3);
  });
  teil(geraet, new THREE.PlaneGeometry(0.122, 0.0715).rotateX(-Math.PI / 2), mat({ map: band, roughness: 0.4 }), 0, 0.0548, 0.056, false);
  const spule = bild(128, 128, (g, w) => { g.fillStyle = '#5a3826'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); g.fillStyle = '#ece3cb'; g.beginPath(); g.arc(0, 0, 38, 0, 7); g.fill(); g.fillStyle = '#1a1411'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); g.fillStyle = '#ece3cb'; for (let i = 0; i < 3; i++) { g.rotate((Math.PI * 2) / 3); g.fillRect(-5, -28, 10, 16); } });
  const spulen = [-0.021, 0.021].map((x) => teil(geraet, new THREE.CircleGeometry(0.0105, 28).rotateX(-Math.PI / 2), mat({ map: spule, roughness: 0.5 }), x, 0.0555, 0.0555, false));
  const tasten = [0, 1, 2, 3, 4].map((i) => teil(geraet, new RoundedBoxGeometry(0.03, 0.018, 0.026, 2, 0.003), i === 0 ? rotM : chrom, -0.07 + i * 0.035, 0.04, 0.133));
  const lampe = mat({ color: '#3a0d08', emissive: '#ff4a22', emissiveIntensity: 0 });
  teil(geraet, new THREE.SphereGeometry(0.0045, 12, 8), lampe, 0.084, 0.052, 0.106, false);

  // Morgensonne durchs Seitenfenster, davor ziehen Bäume vorbei
  const licht = new THREE.SpotLight('#ffd49a', 15, 6, 0.42, 0.7, 1.4);
  licht.position.set(1.3, 1.65, 0.55); licht.castShadow = true; licht.shadow.mapSize.set(1024, 1024); licht.shadow.bias = -0.0006; licht.shadow.camera.near = 0.3;
  scene.add(licht, licht.target, new THREE.HemisphereLight('#c3d0cf', '#5b3520', 1.5)); weg.push(licht);
  const laub = new THREE.IcosahedronGeometry(0.1, 1), schwarz = new THREE.MeshBasicMaterial({ color: '#000' }); weg.push(laub, schwarz);
  const baeume = Array.from({ length: 5 }, (_, i) => {
    const b = new THREE.Group();
    for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(laub, schwarz); m.castShadow = true; m.scale.setScalar(0.5 + ((i * 3 + k * 5) % 7) / 9); m.position.set(Math.sin(k * 2.4 + i) * 0.13, Math.cos(k * 1.7 + i * 2) * 0.13, Math.sin(k * 4.1) * 0.1); b.add(m); }
    scene.add(b);
    return b;
  });

  const update = (t: number, play: number): void => {
    const an = Math.max(0, t - play);
    for (const s of spulen) s.rotation.y = an * 2.1;
    tasten[1].position.y = 0.04 - 0.007 * Math.min(1, Math.max(0, t - play + 0.08) / 0.08);
    lampe.emissiveIntensity = an > 0 ? 2.6 : 0;
    // Der Wagen fährt: Schatten laufen von vorn nach hinten über den Sitz, alles zittert ein wenig
    baeume.forEach((b, i) => { b.position.set(0.86, 1.1 + (i % 2) * 0.05, -1.15 + ((t * 0.55 + i * 0.52) % 2.6)); });
    geraet.position.y = 0.001 + 0.0006 * Math.sin(t * 31) * Math.sin(t * 2.3);
  };
  update(0, 1);
  return { scene, update, dispose: () => { for (const x of weg) x.dispose(); } };
}
