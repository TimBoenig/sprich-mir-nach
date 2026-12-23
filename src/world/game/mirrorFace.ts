/**
 * Live-Gesicht im Spiegel (Skript A1_ABG_03: „Im Spiegel: Rohling mit Live-Gesicht“).
 *
 * Das Andenken im Spiegel trägt das eigene Webcam-Gesicht, oval ausgeschnitten, blass und leicht
 * verzögert. So versteht man sofort: das da bin ich. Bei `freezeSmile()` bleibt das letzte Bild
 * stehen, auf dem man gelächelt hat; das Andenken lächelt weiter, obwohl man selbst aufgehört hat.
 *
 * Bild bleibt im Browser (Canvas-Textur), nie im Streamer-Modus, ohne Kamera passiert nichts.
 */
import * as THREE from 'three';
import type { GameContext } from '@core/context';

const W = 96, H = 120, FPS = 15, KEEP_S = 2.2;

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

  /** `hell`: 1 im beleuchteten Spiegel, weniger, wo es dunkel ist und das Gesicht nicht leuchten soll. `weich`: ohne harten Rand. */
  constructor(private ctx: GameContext, private hell = 1, private weich = false) {}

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
      g.save();
      g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 2, H / 2 - 2, 0, 0, Math.PI * 2); g.clip();
      g.drawImage(show, 0, 0);
      g.restore();
      if (this.weich) {
        // Rand auslaufen lassen, sonst klebt das Gesicht wie ein Foto in der Kapuze
        g.save(); g.globalCompositeOperation = 'destination-in'; g.scale(W / H, 1);
        const m = g.createRadialGradient(H / 2, H / 2, H * 0.3, H / 2, H / 2, H * 0.49);
        m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = m; g.fillRect(0, 0, H, H); g.restore();
      }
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
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false });
    mat.color.setScalar(this.hell);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.212), mat);
    this.mesh.position.set(0, 0.004, 0.012);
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
    g.filter = 'grayscale(0.55) sepia(0.25) contrast(1.15) brightness(1.08)';
    g.translate(W, 0); g.scale(-1, 1); // a mirror
    g.drawImage(v, sx, sy, fw, fh, 0, 0, W, H);
    g.restore();
    this.frames.push({ t: now, c, smiling: !!this.ctx.sensors.camera.smiling });
  }
}
