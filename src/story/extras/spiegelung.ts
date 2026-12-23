/**
 * Schluss von act3.tv: Der Fernseher ist aus, und im toten Glas sitzt man selbst (docs/spannungsbogen.md).
 *
 * Man sieht sich, wie man sich in jedem schwarzen Bildschirm sieht. Dann hängt das Spiegelbild etwas nach, immer mehr, und irgendwann
 * folgt es gar nicht mehr. Es hat die Augen zu, während man es ansieht. Es kommt näher und sagt mit der eigenen Stimme den Satz vom
 * Telefon. Hinter ihm sitzt jemand. Kein Knall: Danach ist es dunkel, und mit der Lampe sitzt der andere wirklich da.
 *
 * Mit Kamera ist es das echte Bild, sonst (und im Streamer-Modus) ein Schattenriss, der Maus oder Stick folgt.
 * Bilder liegen nur im Arbeitsspeicher und werden am Ende der Szene verworfen.
 */
import * as THREE from 'three';
import { framePose } from '../../world/props/screenView';
import type { Script } from '../script';
import { focus } from './fokus';
import { T } from './text';

/** Ablauf in Sekunden ab dem ersten Bild. */
export const ABLAUF = { da: 1.4, traege: 4.2, los: 8.6, auf: 10.6, nah: 13.2, ende: 14.6 } as const;
/** Größter Nachlauf, bevor es loslässt. Der Speicher reicht etwas weiter zurück, damit fast immer ein Lidschlag darin liegt. */
const NACHLAUF = 1.7, SPEICHER = 6;
const W = 416, H = 320, FW = 208, FH = 160, BILDER_JE_S = 12;

export interface Haltung { x: number; y: number }
export interface Bild<C = HTMLCanvasElement | null> { t: number; zu: boolean; haltung: Haltung; c: C }

/** Wie weit das Spiegelbild zurückhängt, Sekunden. Beginnt unmerklich. */
export function nachlauf(t: number): number {
  if (t < ABLAUF.traege) return 0;
  const k = Math.min(1, (t - ABLAUF.traege) / (ABLAUF.los - ABLAUF.traege));
  return NACHLAUF * k * k;
}

/** Die letzten Sekunden des Spielers. Reine Logik, tests/story.spiegelung.test.ts. */
export class Nachbild<C = HTMLCanvasElement | null> {
  bilder: Bild<C>[] = [];
  /** Gibt das älteste Bild zurück, wenn es ausgedient hat (seine Fläche lässt sich wieder benutzen). */
  add(b: Bild<C>): C | undefined {
    this.bilder.push(b);
    return this.bilder.length > SPEICHER * BILDER_JE_S ? this.bilder.shift()!.c : undefined;
  }
  /** Das neueste Bild, das mindestens `lag` alt ist. */
  vor(now: number, lag: number): Bild<C> | undefined {
    for (let i = this.bilder.length - 1; i >= 0; i--) if (now - this.bilder[i].t >= lag) return this.bilder[i];
    return this.bilder[0];
  }
  /** Ein Bild mit geschlossenen Augen, möglichst mitten aus einem Lidschlag. Ohne eines: das neueste. */
  schlafend(): Bild<C> | undefined {
    for (let i = this.bilder.length - 1; i >= 0; i--) if (this.bilder[i].zu) return this.bilder[i - 1]?.zu ? this.bilder[i - 1] : this.bilder[i];
    return this.bilder.at(-1);
  }
  /** Ein Bild mit offenen Augen von `vor` ab rückwärts. */
  wach(): Bild<C> | undefined { return [...this.bilder].reverse().find((b) => !b.zu) ?? this.bilder.at(-1); }
}

export const sanft = (a: number, b: number, t: number): number => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Kopf und Schultern als Schatten mit Randlicht. Gilt für den Spieler ohne Kamera und für den, der hinten sitzt. */
export function schatten(g: CanvasRenderingContext2D, x: number, y: number, s: number, rand: string, augen: number): void {
  g.save();
  g.translate(x, y); g.scale(s, s);
  const umriss = new Path2D();
  // Schultern, Hals und Kopf in einem Zug
  umriss.moveTo(-160, 460); umriss.lineTo(-150, 230);
  umriss.bezierCurveTo(-146, 128, -112, 104, -62, 90); umriss.bezierCurveTo(-34, 82, -25, 72, -25, 50);
  umriss.bezierCurveTo(-43, 30, -49, 2, -46, -22); umriss.bezierCurveTo(-42, -66, 42, -66, 46, -22);
  umriss.bezierCurveTo(49, 2, 43, 30, 25, 50); umriss.bezierCurveTo(25, 72, 34, 82, 62, 90);
  umriss.bezierCurveTo(112, 104, 146, 128, 150, 230); umriss.lineTo(160, 460); umriss.closePath();
  g.fillStyle = '#050706'; g.fill(umriss);
  g.clip(umriss);
  // Licht fällt von links oben auf Haar, Wange und Schulter und läuft nach rechts aus. Weich, sonst sieht es gezeichnet aus.
  const licht = g.createLinearGradient(-90, -60, 60, 60);
  licht.addColorStop(0, rand); licht.addColorStop(0.45, rand); licht.addColorStop(1, 'rgba(0,0,0,0)');
  g.strokeStyle = licht;
  const alt = g.globalAlpha;
  for (const [breite, deckung] of [[34, 0.22], [12, 0.4]] as const) { g.filter = `blur(${breite / 3}px)`; g.lineWidth = breite; g.globalAlpha = alt * deckung; g.stroke(umriss); }
  g.filter = 'none'; g.globalAlpha = alt;
  if (augen > 0) {
    g.fillStyle = `rgba(190,204,194,${0.5 * augen})`;
    for (const e of [-16, 17]) { g.beginPath(); g.ellipse(e, -4, 1.8, 1.4, 0, 0, Math.PI * 2); g.fill(); }
  }
  g.restore();
}

export async function spiegelung(s: Script): Promise<void> {
  const { ctx } = s;
  const stage = ctx.services.tryGet('worldStage')?.world;
  const prop = stage?.prop('warte_fernseher');
  const screen = prop?.anchors.screen as THREE.Mesh | undefined;
  const api = prop?.api as unknown as { setTexture?(t: THREE.Texture | null): void; setOn?(on: boolean): void } | undefined;
  if (!screen || !api?.setTexture || typeof document === 'undefined') { await s.wait(1.6); return; }

  const flaeche = (w: number, h: number): HTMLCanvasElement => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const out = flaeche(W, H), g = out.getContext('2d');
  if (!g) { await s.wait(1.6); return; }
  const tex = new THREE.CanvasTexture(out);
  tex.colorSpace = THREE.SRGBColorSpace;
  const video = (): HTMLVideoElement | null => {
    if (ctx.settings.streamerMode) return null;
    const v = ctx.sensors.cameraSource?.getVideo?.() ?? null;
    return v && v.videoWidth && v.readyState >= 2 ? v : null;
  };

  // Ohne Kamera folgt der Schatten Maus und Stick und kehrt langsam zur Mitte zurück.
  const kopf: Haltung = { x: 0, y: 0 };
  const maus = (e: MouseEvent): void => { kopf.x += e.movementX * 0.12; kopf.y += e.movementY * 0.08; };
  window.addEventListener('mousemove', maus);

  const nachbild = new Nachbild();
  let frei: HTMLCanvasElement | undefined;
  const aufnehmen = (now: number): void => {
    const cam = ctx.sensors.camera, v = video();
    let c: HTMLCanvasElement | null = null;
    if (v) {
      c = frei ?? flaeche(FW, FH); frei = undefined;
      const q = c.getContext('2d')!, k = Math.max(FW / v.videoWidth, FH / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
      q.save();
      q.filter = 'grayscale(0.9) contrast(1.3) brightness(0.62)';
      q.translate(FW, 0); q.scale(-1, 1);
      q.drawImage(v, (FW - w) / 2, (FH - h) / 2, w, h);
      q.restore();
    }
    frei = nachbild.add({ t: now, zu: cam.faceVisible && cam.eyesClosed, haltung: { ...kopf }, c }) ?? undefined;
  };

  const malen = (t: number, b: Bild | undefined, augenAuf: number): void => {
    const da = sanft(0, ABLAUF.da, t), nah = sanft(ABLAUF.auf, ABLAUF.nah, t), hinten = sanft(ABLAUF.auf + 0.6, ABLAUF.nah, t);
    // Links hinter einem, wo gleich wirklich jemand sitzt. Im Spiegel ist links links.
    const gast = (): void => { if (hinten > 0) { g.globalAlpha = hinten * 0.85; schatten(g, W * 0.12, H * 0.55, 0.5, '#a9b3a2', hinten); g.globalAlpha = da; } };
    g.globalAlpha = 1;
    g.fillStyle = '#060807'; g.fillRect(0, 0, W, H);
    g.globalAlpha = da;
    // Es beugt sich vor: Das Bild wächst um den Mund herum, nicht um die Mitte.
    const gross = 1 + nah * (b?.c ? 0.5 : 0.75);
    g.save();
    g.translate(W * (0.5 + nah * 0.07), H * 0.56); g.scale(gross, gross); g.translate(-W / 2, -H * 0.56);
    if (b?.c) {
      g.drawImage(b.c, 0, 0, W, H);
      // Nur das Gesicht hebt sich aus dem Schwarz, das Zimmer dahinter versinkt.
      const v = g.createRadialGradient(W / 2, H * 0.5, H * 0.2, W / 2, H * 0.5, H * 0.66);
      v.addColorStop(0, 'rgba(6,8,7,0)'); v.addColorStop(1, 'rgba(6,8,7,0.94)');
      g.fillStyle = v; g.fillRect(-W, -H, W * 3, H * 3);
    } else if (b) {
      // Das dunkle Zimmer dahinter, sonst höbe sich nichts ab
      const zimmer = g.createRadialGradient(W * 0.42, H * 0.36, 20, W * 0.45, H * 0.42, W * 0.52);
      zimmer.addColorStop(0, '#2c3a35'); zimmer.addColorStop(0.5, '#18211e'); zimmer.addColorStop(1, '#060807');
      g.fillStyle = zimmer; g.fillRect(-W, -H, W * 3, H * 3);
      g.save(); g.resetTransform(); gast(); g.restore();
      schatten(g, W / 2 + b.haltung.x, H * 0.44 + b.haltung.y, 1.15, '#8fa89c', augenAuf);
    }
    g.restore();
    if (b?.c) gast();
    // Glanz auf dem gewölbten Glas
    g.globalAlpha = 1;
    const glanz = g.createLinearGradient(0, 0, W * 0.7, H);
    glanz.addColorStop(0, 'rgba(150,175,165,0.10)'); glanz.addColorStop(0.35, 'rgba(150,175,165,0.02)'); glanz.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glanz; g.fillRect(0, 0, W, H);
    tex.needsUpdate = true;
  };

  let t = 0, acc = 1;
  let starr: Bild | undefined;
  const pose = framePose(screen, ctx.player.camera.aspect);
  const ziel = screen.getWorldPosition(new THREE.Vector3());
  const back = focus(s, pose.position.lerp(ziel, 0.12), ziel, 40, 1.6);
  s.cue('situation.on:spiegelung');
  api.setTexture(tex);
  malen(0, undefined, 0);
  api.setOn?.(true);
  const stop = s.every((dt) => {
    t += dt; acc += dt;
    const pad = ctx.input.padLook;
    kopf.x = THREE.MathUtils.clamp((kopf.x + pad.x * dt * 160) * (1 - dt * 0.7), -80, 80);
    kopf.y = THREE.MathUtils.clamp((kopf.y + pad.y * dt * 100) * (1 - dt * 0.7), -30, 40);
    if (t < ABLAUF.los) { if (acc >= 1 / BILDER_JE_S) { acc = 0; aufnehmen(t); } malen(t, nachbild.vor(t, nachlauf(t)), 0); return; }
    // Losgelassen: erst die geschlossenen Augen, dann schlägt es sie auf.
    if (t < ABLAUF.auf) starr ??= nachbild.schlafend();
    else if (starr) starr = nachbild.wach();
    malen(t, starr, sanft(ABLAUF.auf, ABLAUF.auf + 0.15, t));
  });
  try {
    await s.until(() => t >= ABLAUF.los);
    ctx.services.tryGet('audio')?.duck?.(0.9, ABLAUF.nah - ABLAUF.los);
    await s.until(() => t >= ABLAUF.auf + 0.9);
    // Der Satz, mit dem es am Telefon aufgelegt hat.
    await s.clip('S3', T('A2_TEL_10'));
    await s.until(() => t >= ABLAUF.ende);
  } finally {
    stop();
    window.removeEventListener('mousemove', maus);
    api.setOn?.(false);
    api.setTexture(null);
    tex.dispose();
    nachbild.bilder = [];
    s.cue('situation.off:spiegelung');
    back();
  }
}
