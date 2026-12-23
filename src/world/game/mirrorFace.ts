/**
 * Live-Gesicht im Spiegel (Skript A1_ABG_03: „Im Spiegel: Rohling mit Live-Gesicht“).
 *
 * Das Andenken im Spiegel trägt das eigene Webcam-Gesicht, blass und leicht verzögert. Es liegt als dünne Haut
 * auf dem Gesicht der Kopie: gewölbt wie ihr Kopf, mit auslaufendem Rand. So versteht man sofort: das da bin ich. Bei `freezeSmile()` bleibt das letzte Bild
 * stehen, auf dem man gelächelt hat; das Andenken lächelt weiter, obwohl man selbst aufgehört hat.
 *
 * Bild bleibt im Browser (Canvas-Textur), nie im Streamer-Modus, ohne Kamera passiert nichts.
 */
import * as THREE from 'three';
import type { GameContext } from '@core/context';
import { figurForm, type FigurForm } from '../style/figur';

const W = 96, H = 120, FPS = 15, KEEP_S = 2.2;

/** Größe der Gesichtshaut in Metern, Mitte unter der Augenhöhe, Abstand zur Haut darunter. */
const BREIT = 0.17, HOCH = 0.212, MITTE = -0.012, LUFT = 0.0025;
const NX = 20, NY = 24;

/** Eine Haut über dem Gesicht der Kopie: je Rasterpunkt die vorderste Stelle des Kopfs, geglättet, damit Lider und Lippen darunter nicht durchdrücken. */
export function gesichtshaut(form: FigurForm | undefined): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(BREIT, HOCH, NX, NY).translate(0, MITTE, 0.012);
  if (!form) return g;
  const pos = form.nah.getAttribute('position'), idx = form.nah.getIndex()!, teile = ['kopf', 'augeL', 'augeR', 'haar_wL', 'haar_wR'].flatMap((n) => (form.kopf.parts[n] ? [form.kopf.parts[n]] : [])), face = form.kopf.face;
  const spalten = NX + 1, zeilen = NY + 1, tief = new Float32Array(spalten * zeilen).fill(-1);
  const gx = (i: number): number => ((pos.getX(i) - face[0]) / BREIT + 0.5) * NX, gy = (i: number): number => (0.5 - (pos.getY(i) - face[1] - MITTE) / HOCH) * NY;
  // Dreiecke des Kopfs samt Augen und Wimpern von vorn auf das Raster legen
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (!teile.some(([von, zahl]) => a >= von && a < von + zahl) || pos.getZ(a) < face[2] - 0.14) continue;
    const ax = gx(a), ay = gy(a), bx = gx(b), by = gy(b), cx = gx(c), cy = gy(c), det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(det) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(NY, Math.max(ay, by, cy)); y++) {
      for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(NX, Math.max(ax, bx, cx)); x++) {
        const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det;
        if (u < -0.01 || v < -0.01 || u + v > 1.01) continue;
        const z = u * pos.getZ(a) + v * pos.getZ(b) + (1 - u - v) * pos.getZ(c) - face[2], k = y * spalten + x;
        if (z > tief[k]) tief[k] = z;
      }
    }
  }
  // Neben dem Kopf ist nichts: dort fällt die Haut weiter nach hinten ab. Der Rand ist ohnehin durchsichtig
  const nachbarn = (k: number, f: (n: number) => void): void => { const x = k % spalten, y = (k - x) / spalten; if (x) f(k - 1); if (x < NX) f(k + 1); if (y) f(k - spalten); if (y < NY) f(k + spalten); };
  for (let i = 0; i < NX && tief.includes(-1); i++) tief.slice().forEach((z, k, alt) => { if (z === -1) nachbarn(k, (n) => { if (alt[n] > -1) tief[k] = Math.max(tief[k], alt[n] - 0.008); }); });
  let glatt = tief.slice();
  for (let i = 0; i < 2; i++) glatt = glatt.map((z, k, alt) => { let s = z * 2, n = 2; nachbarn(k, (m) => { s += alt[m]; n++; }); return Math.max(s / n, tief[k]); });
  const p = g.getAttribute('position');
  for (let k = 0; k < p.count; k++) p.setZ(k, glatt[k] + LUFT);
  g.computeVertexNormals();
  return g;
}

/** Der Entwickler läuft der Kopie aus den Augen nach oben, auch über das Kamerabild. Einmal gemalt, in Bildpunkten des Gesichts. */
function malSpuren(): HTMLCanvasElement {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d')!;
  g.lineCap = 'round';
  for (const [hof, farbe] of [[2.6, 'rgba(60,46,42,0.32)'], [0, 'rgba(12,10,10,0.92)']] as const) {
    g.strokeStyle = g.fillStyle = farbe;
    for (const [x0, y0, lang, breit, seed] of SPUREN) {
      let x: number = x0, y: number = y0;
      for (let i = 0; i < lang; i++) {
        const nx = x0 + Math.sin(i * 0.19 + seed) * 1.7 + Math.sin(i * 0.47 + seed * 3) * 0.8;
        g.lineWidth = hof + breit * (1 - 0.55 * (i / lang)) * (1 + 0.3 * Math.sin(i * 0.7 + seed));
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, y - 1); g.stroke();
        x = nx; y--;
      }
      g.beginPath(); g.arc(x, y, (hof + breit) * 0.55, 0, 7); g.fill();
    }
  }
  return c;
}
/** Beginn, Länge und Breite der Spuren: beide Augen, beide Mundwinkel. */
const SPUREN = [[34, 48, 40, 3, 1], [30, 48, 20, 2, 2], [62, 48, 30, 2.8, 3], [67, 49, 42, 2.2, 4], [36, 86, 14, 2.2, 5], [61, 86, 10, 2, 6]] as const;

interface Frame { t: number; c: HTMLCanvasElement; smiling: boolean }

export class MirrorFace {
  private mesh: THREE.Mesh | null = null;
  /** Dasselbe Bild auf weiteren Gesichtern (die Reihe im Spiegel). */
  private more = new Map<THREE.Object3D, THREE.Mesh>();
  private tex: THREE.CanvasTexture | null = null;
  private out: HTMLCanvasElement | null = null;
  private frames: Frame[] = [];
  private pool: HTMLCanvasElement[] = [];
  private acc = 0;
  private frozen: HTMLCanvasElement | null = null;
  delay = 0.5;
  /** Schwarze Entwicklerspuren über dem Bild. Nur bei der Kopie, nie beim Spieler selbst. */
  spuren = false;
  private spurBild: HTMLCanvasElement | null = null;
  /** Belichtung: gleicht helle und dunkle Webcams an die blasse Haut der Kopie an. Gemessen wird nur ein Mittelwert. */
  private hell = 1.08;
  private messer: CanvasRenderingContext2D | null = null;
  private messIn = 0;

  /** `stoff`: Fläche, die vom Licht im Raum beschienen wird. Ohne leuchtet das Gesicht von selbst, wie im beleuchteten Spiegel. */
  constructor(private ctx: GameContext, private stoff?: (map: THREE.Texture) => THREE.Material) {}

  private video(): HTMLVideoElement | null {
    if (this.ctx.settings.streamerMode) return null;
    const v = this.ctx.sensors.cameraSource?.getVideo?.() ?? null;
    return v && v.videoWidth ? v : null;
  }

  /** Call every frame while the mirror is on, with the copy's face anchor. */
  update(dt: number, anchor: THREE.Object3D | undefined, others: THREE.Object3D[] = []): void {
    const v = this.video();
    if (!anchor || !v) { this.detach(); return; }
    if (!this.mesh) this.attach(anchor);
    else if (this.mesh.parent !== anchor) anchor.add(this.mesh);
    for (const [a, m] of this.more) if (!others.includes(a)) { m.removeFromParent(); this.more.delete(a); }
    for (const a of others) if (!this.more.has(a)) { const m = this.mesh!.clone(); a.add(m); this.more.set(a, m); }
    this.acc += dt;
    if (this.acc >= 1 / FPS) { this.acc = 0; this.grab(v); }
    const now = this.ctx.time.now;
    let show: HTMLCanvasElement | null = this.frozen;
    if (!show) {
      // newest frame that is at least `delay` old
      for (let i = this.frames.length - 1; i >= 0; i--) if (now - this.frames[i].t >= this.delay) { show = this.frames[i].c; break; }
      show ??= this.frames[0]?.c ?? null;
    }
    if (show && this.out) {
      const g = this.out.getContext('2d')!;
      g.clearRect(0, 0, W, H);
      g.drawImage(show, 0, 0);
      if (this.spuren) g.drawImage((this.spurBild ??= malSpuren()), 0, 0);
      // Rand auslaufen lassen, sonst klebt das Gesicht wie ein Foto auf dem Kopf
      g.save(); g.globalCompositeOperation = 'destination-in'; g.scale(W / H, 1);
      const m = g.createRadialGradient(H / 2, H / 2, H * 0.3, H / 2, H / 2, H * 0.49);
      m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = m; g.fillRect(0, 0, H, H); g.restore();
      this.tex!.needsUpdate = true;
    }
  }

  /** Keep the last smiling frame (the copy keeps smiling). */
  freezeSmile(): void {
    const f = [...this.frames].reverse().find((x) => x.smiling) ?? this.frames[this.frames.length - 1];
    if (!f) return;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d')!.drawImage(f.c, 0, 0);
    this.frozen = c;
  }

  detach(): void {
    for (const m of this.more.values()) m.removeFromParent();
    this.more.clear();
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
    this.tex?.dispose();
    this.mesh = null; this.tex = null; this.out = null; this.frozen = null;
    this.pool.push(...this.frames.map((f) => f.c)); this.frames = [];
  }

  private attach(anchor: THREE.Object3D): void {
    this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H;
    this.tex = new THREE.CanvasTexture(this.out);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const mat = this.stoff?.(this.tex) ?? new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.Mesh(gesichtshaut(figurForm('kopie')), mat);
    this.mesh.receiveShadow = !!this.stoff;
    this.mesh.renderOrder = 2;
    anchor.add(this.mesh);
  }

  private grab(v: HTMLVideoElement): void {
    const cam = this.ctx.services.tryGet('camera')?.signals;
    const now = this.ctx.time.now;
    while (this.frames.length && now - this.frames[0].t > KEEP_S) this.pool.push(this.frames.shift()!.c);
    const c = this.pool.pop() ?? Object.assign(document.createElement('canvas'), { width: W, height: H });
    const g = c.getContext('2d')!;
    // crop around the face (signals are in the mirrored frame), keep the 4:5 face shape
    const vw = v.videoWidth, vh = v.videoHeight;
    const fx = cam?.face.present ? 1 - cam.face.x : 0.5, fy = cam?.face.present ? cam.face.y : 0.45;
    const fw = Math.min(vw, Math.max(0.18, (cam?.face.present ? cam.face.size : 0.3) * 1.25) * vw);
    const fh = Math.min(vh, fw * (H / W));
    const sx = Math.min(vw - fw, Math.max(0, fx * vw - fw / 2)), sy = Math.min(vh - fh, Math.max(0, fy * vh - fh * 0.48));
    g.save();
    if (this.stoff && (this.messIn -= 1 / FPS) <= 0) { this.messIn = 0.5; this.belichten(v, sx, sy, fw, fh); }
    g.filter = `grayscale(0.55) sepia(0.25) contrast(1.15) brightness(${this.hell.toFixed(2)})`;
    g.translate(W, 0); g.scale(-1, 1); // a mirror
    g.drawImage(v, sx, sy, fw, fh, 0, 0, W, H);
    g.restore();
    this.frames.push({ t: now, c, smiling: !!this.ctx.sensors.camera.smiling });
  }

  private belichten(v: HTMLVideoElement, x: number, y: number, w: number, h: number): void {
    const m = (this.messer ??= Object.assign(document.createElement('canvas'), { width: 4, height: 4 }).getContext('2d', { willReadFrequently: true }));
    if (!m) return;
    m.drawImage(v, x + w * 0.25, y + h * 0.25, w * 0.5, h * 0.5, 0, 0, 4, 4); // nur die Mitte des Gesichts
    const d = m.getImageData(0, 0, 4, 4).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    const ziel = THREE.MathUtils.clamp(178 / Math.max(20, s / 16), 0.8, 2.2);
    this.hell += (ziel - this.hell) * (this.frames.length < 2 ? 1 : 0.3);
  }
}
