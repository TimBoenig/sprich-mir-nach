/**
 * act3.smilegate, „Es lächelt nicht mehr“ (docs/story.md, Abschnitt 30): Der Monitor der Schleuse zeigt den Spieler live. Er muss 30 Sekunden
 * lächeln. Nach einem Drittel hört das Bild damit auf. Er lächelt, sein Bild nicht. Dann steht im Bild jemand hinter ihm, und das Bild
 * weiß es. Das Licht bleibt dabei an. In den letzten fünf Sekunden, mit geschlossenen Augen, kommt es dicht an das Glas. Macht er sie auf, ist der Schirm leer.
 *
 * Das ernste Bild ist echt: Es sind die Sekunden, in denen er der Durchsage zugehört und noch nicht gelächelt hat, vor und zurück gespielt.
 * Ohne Kamera (und im Streamer-Modus) zeigt der Monitor die Spielfigur, wie die Kamera daneben sie sieht (src/dread/cctv.ts). Alles hängt am Balken der Situation (`meter smile`):
 * Fällt er zurück, fällt auch das Bild zurück. Bilder liegen nur im Arbeitsspeicher und werden am Ende der Szene verworfen.
 */
import * as THREE from 'three';
import { framePose } from '../../world/props/screenView';
import type { Script } from '../script';
import { focus } from './fokus';
import { sanft, schatten } from './spiegelung';
import { T } from './text';
import { around, sfx, shock } from './util';

export const DAUER = 30;
/** Ablauf in gehaltenen Sekunden. */
export const PLAN = { ernst: 9.5, hinten: 14.5, naeher: 18.5, schrei: 21, zu: 25 } as const;
const W = 416, H = 320, FW = 260, FH = 200, FPS = 12;
/** So viele ernste Bilder werden aufgehoben (3 s) und so wenige reichen. */
const VORRAT = 36, GENUG = 8;

/** Was im Bild zu sehen ist, wenn `t` Sekunden gelächelt wurden. Reine Rechnung, tests/story.momente.test.ts. */
export function szene(t: number): { ernst: number; hinten: number; nah: number } {
  return { ernst: sanft(PLAN.ernst, PLAN.ernst + 1.1, t), hinten: 0.55 * sanft(PLAN.hinten, PLAN.hinten + 2.5, t) + 0.45 * sanft(PLAN.naeher, PLAN.naeher + 1.2, t), nah: sanft(PLAN.zu + 0.8, DAUER, t) };
}
/** Bild `i` einer Reihe von `n`, vor und zurück, damit es nie springt. */
export const pendel = (i: number, n: number): number => { if (n < 2) return 0; const k = i % (2 * n - 2); return k < n ? k : 2 * n - 2 - k; };

function zeile(g: CanvasRenderingContext2D, w: number, h: number, id: string, farbe: string): void {
  const px = Math.round(h * 0.106), y = h * 0.9, text = T(id);
  g.font = `${px}px VT323, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const b = Math.min(w * 0.94, g.measureText(text).width + px * 0.8);
  g.fillStyle = 'rgba(6,8,7,0.78)'; g.fillRect((w - b) / 2, y - px * 0.56, b, px * 1.12);
  g.fillStyle = farbe; g.fillText(text, w / 2, y + 1, b - 10);
}

export interface EigenesBild { /** Der Schirm ist leer. */ weg(): Promise<void>; stop(): void }

/** Blendet das eigene Gesicht auf den Monitor der Schleuse. null: Es gibt keinen (dann lenkt die Situation selbst ab). */
export function eigenesBild(s: Script): EigenesBild | null {
  const { ctx } = s;
  const prop = ctx.services.tryGet('worldStage')?.world.prop('schleuse_monitor');
  const screen = prop?.anchors.screen as THREE.Mesh | undefined;
  const api = prop?.api as unknown as { setTexture?(t: THREE.Texture | null): void } | undefined;
  if (!screen || !api?.setTexture || typeof document === 'undefined') return null;
  const flaeche = (w: number, h: number): HTMLCanvasElement => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const out = flaeche(W, H), g = out.getContext('2d');
  if (!g) return null;
  const tex = new THREE.CanvasTexture(out);
  tex.colorSpace = THREE.SRGBColorSpace;

  const cam = ctx.sensors.camera, clips = ctx.services.get('clips');
  const video = (): HTMLVideoElement | null => {
    if (ctx.settings.streamerMode) return null;
    const v = ctx.sensors.cameraSource?.getVideo?.() ?? null;
    return v && v.videoWidth && v.readyState >= 2 ? v : null;
  };
  let live: HTMLCanvasElement | null = null, starr: HTMLCanvasElement | null = null;
  const ernste: HTMLCanvasElement[] = [];
  /** Ausschnitt um das Gesicht, ruhig nachgeführt: Das Lächeln soll groß im Bild sein. */
  const mitte = { x: 0.5, y: 0.45, b: 0.6 };
  const aufnehmen = (v: HTMLVideoElement): void => {
    const f = ctx.services.tryGet('camera')?.signals?.face, da = f?.present === true;
    const ziel = { x: da ? 1 - f.x : 0.5, y: da ? f.y : 0.45, b: Math.min(1, Math.max(0.34, (da ? f.size : 0.3) * 2.1)) };
    for (const k of ['x', 'y', 'b'] as const) mitte[k] += (ziel[k] - mitte[k]) * 0.12;
    const vw = v.videoWidth, vh = v.videoHeight, b = Math.min(vw, mitte.b * vw, (vh * FW) / FH), h = (b * FH) / FW;
    const x = Math.min(vw - b, Math.max(0, mitte.x * vw - b / 2)), y = Math.min(vh - h, Math.max(0, mitte.y * vh - h * 0.48));
    const merken = begonnen === false && da && !cam.smiling && !cam.eyesClosed;
    const c = merken && ernste.length >= VORRAT ? ernste.shift()! : merken ? flaeche(FW, FH) : (live && !ernste.includes(live) ? live : flaeche(FW, FH));
    const q = c.getContext('2d')!;
    q.save();
    q.filter = 'saturate(0.45) contrast(1.2) brightness(0.92)';
    q.translate(FW, 0); q.scale(-1, 1);
    q.drawImage(v, x, y, b, h, 0, 0, FW, FH);
    q.restore();
    if (merken) ernste.push(c);
    live = c;
  };

  let hinten = 0;
  /** Wer hinter ihm steht: über seiner linken Schulter, erst halb, dann ganz. */
  const hintenMalen = (): void => {
    if (hinten <= 0.01) return;
    const alt = g.globalAlpha;
    g.globalAlpha = alt * Math.min(1, hinten * 1.6);
    schatten(g, W * (0.02 + 0.11 * hinten), H * (0.62 - 0.32 * hinten), 0.75 + 0.35 * hinten, '#93a38c', hinten);
    g.globalAlpha = alt;
  };

  let gehalten = 0, begonnen = false, leer = false, uhr = 0, acc = 1, ernstNow = 0;
  const getan = new Set<string>();
  const einmal = (id: string, ab: number, fn: () => void): void => { if (gehalten >= ab && !getan.has(id)) { getan.add(id); fn(); } };

  const malen = (dt: number): void => {
    const z = szene(gehalten);
    ernstNow += (z.ernst - ernstNow) * Math.min(1, dt * 5);
    hinten += (z.hinten - hinten) * Math.min(1, dt * 3);
    if (figur) { // die Spielfigur im Bild: Miene, und wer hinter ihr steht
      cctv!.miene(gehalten >= PLAN.schrei && gehalten < PLAN.schrei + 1.8 ? 'schrei' : ernstNow > 0.5 ? 'zu' : cam.smiling ? 'offen' : null);
      const soll = hinten > 0.45 ? 2 : hinten > 0.12 ? 1 : 0;
      if (soll !== stufe) { stufe = soll; cctv!.gast(soll ? { wer: 'tapetenmann', ...hinterIhm(soll === 2 ? 0.55 : 0.8), pose: soll === 2 ? 'packen' : undefined } : null); }
      return;
    }
    g.globalAlpha = 1; g.fillStyle = '#080b0a'; g.fillRect(0, 0, W, H);
    if (live) {
      // Zum Schluss kommt es an das Glas. Das sieht nur, wer die Augen offen hat oder zuschaut.
      const gross = 1 + z.nah * 1.1, zittern = hinten > 0.3 ? Math.sin(uhr * 31) * 1.3 * hinten : 0;
      g.save();
      g.translate(W / 2 + zittern, H * 0.5); g.scale(gross, gross); g.translate(-W / 2, -H * 0.5);
      g.drawImage(live, 0, 0, W, H);
      if (ernstNow > 0.01) {
        // Wer von Anfang an gelächelt hat, dessen Bild bleibt wenigstens stehen
        if (!starr) { starr = flaeche(FW, FH); starr.getContext('2d')!.drawImage(live, 0, 0); }
        const n = ernste.length, b = n >= GENUG ? ernste[pendel(Math.floor(uhr * FPS * 0.8), n)] : starr;
        g.globalAlpha = ernstNow; g.drawImage(b, 0, 0, W, H); g.globalAlpha = 1;
        // Angst zieht das Blut aus dem Bild
        g.fillStyle = `rgba(20,34,30,${0.34 * ernstNow})`; g.fillRect(0, 0, W, H);
      }
      hintenMalen();
      g.restore();
      const v = g.createRadialGradient(W / 2, H * 0.5, H * 0.35, W / 2, H * 0.5, H * 0.85);
      v.addColorStop(0, 'rgba(6,8,7,0)'); v.addColorStop(1, 'rgba(6,8,7,0.9)');
      g.fillStyle = v; g.fillRect(0, 0, W, H);
      unten(g, W, H);
    }
    tex.needsUpdate = true;
  };

  /** Die Zeile unten im Bild. */
  const unten = (q: CanvasRenderingContext2D, w: number, h: number): void => {
    if (leer) zeile(q, w, h, 'A3_SPM_4', '#a8e6cf');
    else if (gehalten >= PLAN.zu) zeile(q, w, h, 'A3_SPM_3', '#f0d9a8');
    else if (ernstNow <= 0.5) zeile(q, w, h, 'A3_SPM_1', '#a8e6cf');
    else if (uhr % 1.1 < 0.75) zeile(q, w, h, 'A3_SPM_2', '#ff6a4d');
  };

  const off = ctx.bus.on('horror:event' as never, ((e: { type: string; id?: string; value?: number; visible?: boolean }) => {
    if (e.type !== 'meter' || e.id !== 'smile' || e.visible === false) return;
    gehalten = (e.value ?? 0) * DAUER;
    if (gehalten > 0) begonnen = true;
  }) as never);

  const pose = framePose(screen, ctx.player.camera.aspect), ziel = screen.getWorldPosition(new THREE.Vector3());
  const back = focus(s, pose.position.lerp(ziel, -0.12), ziel, 42, 1.6);
  s.cue('situation.on:laecheln');
  // Die Kamera der Schleuse: Sie filmt die Spielfigur (ohne Webcam) und am Ende den leeren Raum.
  const cctv = ctx.services.tryGet('cctv'), kopf = (): THREE.Vector3 => ctx.player.position.clone().add(new THREE.Vector3(0, 1.5, 0));
  const filmen = (ohne: boolean): boolean => cctv?.start({
    monitor: 'schleuse_monitor', corner: [0.5, 0.5], label: '',
    film: { hoehe: 1.7, roehre: true, leer: ohne, ziel: kopf, fov: () => (ohne ? 34 : 24 - 11 * szene(gehalten).nah), male: unten },
  }) ?? false;
  /** Stelle hinter dem Spieler, von der Kamera aus über seiner Schulter. */
  const hinterIhm = (d: number): { x: number; z: number } => {
    const p = ctx.player.position, v = p.clone().sub(ziel).setY(0).normalize();
    return { x: p.x + v.x * d - v.z * 0.3, z: p.z + v.z * d + v.x * 0.3 };
  };
  let figur = !video() && filmen(false), stufe = 0;
  if (!figur) api.setTexture(tex);
  const stop = s.every((dt) => {
    uhr += dt; acc += dt;
    const v = video();
    if (v && figur && !leer) { figur = false; cctv!.stop(); api.setTexture!(tex); } // Kamera kam erst jetzt
    if (v && acc >= 1 / FPS) { acc = 0; aufnehmen(v); }
    if (leer) { if (!figur) malen(dt); return; }
    einmal('ernst', PLAN.ernst + 0.4, () => { shock(s, 'bild_ernst', 0.7); });
    einmal('hinten', PLAN.hinten + 0.8, () => { sfx(s, 'breath', around(s, 165, 0.9), 1.1); shock(s, 'bild_hinten', 0.9); });
    einmal('naeher', PLAN.naeher, () => { sfx(s, 'footstep', around(s, 175, 0.8), 1.4); });
    einmal('schrei', PLAN.schrei, () => { // Das Bild schreit. Der Spieler lächelt.
      const name = clips.hasAudio('FILM_3') ? 'FILM_3' : clips.hasAudio('SCHREI_1') ? 'SCHREI_1' : 'LAUT';
      if (!clips.play(name, { effect: 'tape', volume: 0.9, position: ziel, fear: 0 })) sfx(s, 'gasp', ziel, 1.4);
      s.sub('SUB_101');
    });
    einmal('glas', PLAN.zu + 2.4, () => { sfx(s, 'knock', ziel, 1.2); });
    einmal('glas2', PLAN.zu + 3.8, () => { sfx(s, 'breath_headphones', ziel, 1.1); });
    malen(dt);
  });

  let zu = false;
  return {
    async weg() {
      leer = true;
      cctv?.stop();
      figur = filmen(true); // der Raum, in dem er gerade steht. Ohne ihn.
      sfx(s, 'tape_stop', ziel, 1);
      await s.wait(2.6);
    },
    stop() {
      if (zu) return;
      zu = true;
      stop(); (off as unknown as () => void)();
      cctv?.stop();
      api.setTexture!(null);
      tex.dispose();
      ernste.length = 0; live = starr = null;
      s.cue('situation.off:laecheln');
      back();
    },
  };
}
