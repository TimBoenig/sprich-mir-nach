/**
 * Sofortbildkamera (ab act2.darkroom). Das Haus versteckt sich vor Augen; ein Foto schaut niemand an, darum steht auf dem
 * Bild, was man sonst nicht sieht. Taste „photo“ halten: Sucher, die Nadel rechts schlägt bei verborgenen Motiven aus.
 * Loslassen: auslösen. Die Bilder zeigen nur die Spielwelt, nie die Webcam, und liegen nur im Arbeitsspeicher.
 *
 * Motive meldet an, wer sie braucht (src/story/extras/darkroom.ts, shadows.ts): ctx.services.get('photo').add(…).
 * Doku: docs/photo.md.
 */
import * as THREE from 'three';
import { defineModule, type GameContext } from '@core';
import { tr } from '../i18n/lang';
import type { WorldStage } from '../dread';
import { framed, needle } from './frame';
import { createShooter, type Extra } from './shot';
import { createFinder, dropPrint, runLock, showPrint } from './view';

export interface Motif {
  id: string;
  /** Name in der Welt (names.ts), an dem es hängt. */
  obj: string;
  /** Kreideschrift, die nur auf dem Foto steht. */
  text: string;
  /** Höhe der Schrift über dem Ursprung des Objekts, Größe in Metern, weiteste Entfernung. */
  y?: number; size?: number; maxDist?: number;
  /** Gestalt auf dem Bild: Anteil des Wegs vom Motiv (1) zum Spieler (0), seitlicher Versatz in Metern. */
  figure?: { at: number; side: number; arms?: number; pose?: 'sitzen' };
  /** Bildunterschrift. */
  caption?: string;
  onPhoto?(): void;
}

export interface Photo {
  readonly owned: boolean;
  /** Der Spieler nimmt die Kamera an sich. */
  give(): void;
  add(m: Motif): () => void;
  /** Letztes gelungenes Bild eines Motivs. */
  picture(id: string): HTMLCanvasElement | null;
  /** Die Kamera löst von selbst aus: der Spieler von hinten, jemand dicht hinter ihm. */
  self(): void;
  /** Zahlenschloss öffnen. true = richtige Zahl. */
  lock(code: string, ids: string[], wrong: () => void): Promise<boolean>;
}

declare module '@core/types' { interface Services { photo: Photo } }
declare module '@core/events' {
  interface GameEvents {
    /** Ein Foto wurde gemacht. `motifs`: Ids der Motive darauf. */
    'photo:shot': { motifs: string[] };
  }
}

const COOLDOWN = 2.2;
const SHOW_S = 7;
const DIST = 4.5;

/** Kreideschrift, die sich beim Auslösen zur Kamera dreht. */
function chalk(text: string, size: number): THREE.Mesh {
  const lines = text.split('\n'), c = document.createElement('canvas');
  c.width = 512; c.height = lines.length > 1 ? 512 : 256;
  const g = c.getContext('2d')!;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const row = c.height / lines.length;
  lines.forEach((l, i) => {
    let px = Math.min(row * 0.85, 300);
    g.font = `bold ${px}px "Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive`;
    px *= Math.min(1, 480 / g.measureText(l).width);
    g.font = `bold ${px}px "Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive`;
    // dunkler Rand und volle Deckung: Im Blitz ist Papier so hell, dass jede Durchsicht die Kreide verschluckt.
    g.lineWidth = Math.max(8, px * 0.09); g.strokeStyle = '#1c1612';
    g.strokeText(l, 256, (i + 0.5) * row);
    g.fillStyle = '#f4f0e2';
    g.fillText(l, 256, (i + 0.5) * row);
  });
  // Kreide: Körnung aus der Schrift herauskratzen
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) g.fillRect(Math.random() * 512, Math.random() * c.height, 1 + Math.random() * 4, 1 + Math.random() * 2);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, (size * c.height) / 512), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  mesh.renderOrder = 999;
  mesh.visible = false;
  return mesh;
}

let tick: ((dt: number) => void) | null = null;

export default defineModule({
  id: 'photo',
  priority: 59, // vor der Story, die Motive anmeldet
  init(ctx: GameContext) {
    const stage = (): WorldStage | null => ctx.services.tryGet('worldStage');
    const shooter = createShooter(ctx, stage), finder = createFinder();
    const motifs = new Map<string, { m: Motif; mesh: THREE.Mesh | null }>();
    const pictures = new Map<string, HTMLCanvasElement>();
    let aiming = false, wait = 0;

    const eye = (): THREE.Vector3 => ctx.player.eyePosition();
    const sound = (id: string, volume = 1): void => { ctx.services.tryGet('audio')?.play(id, { bus: 'sfx', volume }); };
    const place = (m: Motif): { at: THREE.Vector3; room: string | null } | null => {
      const o = ctx.services.tryGet('world')?.getObject?.(m.obj);
      if (!o) return null;
      const at = o.getWorldPosition(new THREE.Vector3());
      const room = stage()?.world.roomAt(at.x, at.z) ?? null;
      at.y += m.y ?? 0;
      return { at, room };
    };
    /** Motive im selben Raum wie der Spieler. Türen liegen zwischen zwei Räumen und zählen von beiden Seiten. */
    const here = (): { m: Motif; at: THREE.Vector3; entry: { m: Motif; mesh: THREE.Mesh | null } }[] => {
      const room = stage()?.world.currentRoom;
      return [...motifs.values()].flatMap((entry) => { const p = place(entry.m); return p && (p.room === null || p.room === room) ? [{ m: entry.m, at: p.at, entry }] : []; });
    };
    const flash = (): void => { (stage()?.style?.fx as { flash?(c?: string, d?: number, s?: number): void } | undefined)?.flash?.('white', 0.35, ctx.settings.softShocks ? 0.25 : 0.7); sound('camera_flash', 0.9); };

    const shoot = (): void => {
      const e = eye(), { yaw, pitch } = ctx.player;
      // Die Schrift schwebt über dem Gegenstand. Wer nah steht und auf den Gegenstand zielt, bekommt sie weiter unten ins Bild.
      const hit = here().flatMap((h) => {
        const y = [1, 0.75, 0.5, 0.25, 0].map((t) => h.at.y - (h.m.y ?? 0) * (1 - t)).find((v) => framed(e, yaw, pitch, { x: h.at.x, y: v, z: h.at.z }, h.m.maxDist ?? DIST));
        return y === undefined ? [] : [{ ...h, at: h.at.clone().setY(y) }];
      });
      const figures: Extra[] = [], objects: THREE.Object3D[] = [];
      for (const h of hit) {
        const mesh = (h.entry.mesh ??= chalk(h.m.text, h.m.size ?? 0.5));
        if (!mesh.parent) ctx.render.scene.add(mesh);
        // knapp vor dem Gegenstand, der Kamera zugewandt, etwas schief
        mesh.position.copy(h.at).lerp(e, 0.12);
        mesh.lookAt(e);
        mesh.scale.setScalar(Math.min(1, (0.62 * h.at.distanceTo(e)) / (h.m.size ?? 0.5))); // aus der Nähe kleiner, sonst ist sie abgeschnitten
        mesh.rotateZ(0.08);
        objects.push(mesh);
        const f = h.m.figure;
        if (f) {
          const dx = h.at.x - e.x, dz = h.at.z - e.z, l = Math.hypot(dx, dz) || 1;
          const x = e.x + dx * f.at - (dz / l) * f.side, z = e.z + dz * f.at + (dx / l) * f.side;
          figures.push({ x, z, rot: Math.atan2(e.x - x, e.z - z), arms: f.arms, pose: f.pose });
        }
      }
      const picture = shooter.take({ eye: e, yaw, pitch, objects, figures });
      flash();
      showPrint(picture, hit[0]?.m.caption ?? '', SHOW_S);
      for (const h of hit) { pictures.set(h.m.id, picture); }
      ctx.bus.emit('photo:shot', { motifs: hit.map((h) => h.m.id) });
      for (const h of hit) h.m.onPhoto?.();
      wait = COOLDOWN;
    };

    const api: Photo = {
      get owned() { return ctx.flags.get('photo_camera') === true; },
      give() { ctx.flags.set('photo_camera', true); },
      add(m) {
        const entry = { m, mesh: null as THREE.Mesh | null };
        motifs.set(m.id, entry);
        return () => {
          if (motifs.get(m.id) === entry) motifs.delete(m.id);
          const mesh = entry.mesh;
          if (!mesh) return;
          mesh.removeFromParent(); mesh.geometry.dispose();
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.map?.dispose(); mat.dispose();
          entry.mesh = null;
        };
      },
      picture: (id) => pictures.get(id) ?? null,
      self() {
        const p = ctx.player.position, { yaw } = ctx.player, sin = Math.sin(yaw), cos = Math.cos(yaw);
        const r = stage()?.world.currentRoom ? stage()!.world.room(stage()!.world.currentRoom!)?.def : null;
        // Kamera hinter dem Spieler, aber im Raum
        const cx = r ? THREE.MathUtils.clamp(p.x + sin * 2.3 + cos * 0.35, r.x + 0.25, r.x + r.w - 0.25) : p.x + sin * 2.3;
        const cz = r ? THREE.MathUtils.clamp(p.z + cos * 2.3 - sin * 0.35, r.z + 0.6, r.z + r.d - 0.6) : p.z + cos * 2.3;
        const cam = new THREE.Vector3(cx, p.y + 1.75, cz), dx = p.x - cx, dz = p.z - cz;
        const picture = shooter.take({
          eye: cam, yaw: Math.atan2(-dx, -dz), pitch: -0.18,
          figures: [{ x: p.x, z: p.z, rot: yaw + Math.PI, you: true }, { x: p.x + sin * 0.62 + cos * 0.34, z: p.z + cos * 0.62 - sin * 0.34, rot: yaw + Math.PI, arms: 55 }],
        });
        flash();
        showPrint(picture, '', SHOW_S + 2);
        wait = COOLDOWN;
      },
      async lock(code, ids, wrong) {
        const pad = ctx.input.device === 'pad';
        const was = ctx.input.enabled;
        ctx.input.enabled = false;
        const paused = !ctx.time.paused;
        if (paused) ctx.pause('schloss');
        try {
          return await runLock({
            code, pictures: ids.map(api.picture), openLabel: tr('Öffnen'),
            footer: pad ? tr('Steuerkreuz: Zahlen einstellen · A: öffnen · B: weggehen') : tr('Zahlentasten oder Pfeile: einstellen · Enter: öffnen · Esc: weggehen'),
            tick: () => sound('keys', 0.35), wrong,
          });
        } finally {
          ctx.input.enabled = was;
          if (paused) ctx.resume();
          ctx.lockPointer();
        }
      },
    };
    ctx.services.provide('photo', api);
    ctx.bus.on('game:start', ({ newGame }) => { if (newGame) pictures.clear(); });
    ctx.bus.on('phase:change', ({ act }) => { if (act === 'ending' || act === 'boot') dropPrint(); });

    const allowed = (): boolean => api.owned && ['act2', 'act3', 'act4'].includes(ctx.director.act) && ctx.input.enabled && !ctx.player.movementLocked && !ctx.sensors.camera.eyesClosed;
    tick = (dt) => {
      if (wait > 0) wait -= dt;
      if (!allowed()) { if (aiming) { aiming = false; finder.set(null); } return; }
      if (!aiming && wait <= 0 && ctx.input.wasPressed('photo')) { aiming = true; dropPrint(); }
      if (!aiming) return;
      if (ctx.input.wasReleased('photo') || !ctx.input.isDown('photo')) { aiming = false; finder.set(null); shoot(); return; }
      const e = eye(), { yaw, pitch } = ctx.player;
      const v = here().reduce((a, h) => Math.max(a, needle(e, yaw, pitch, h.at, h.m.maxDist ?? DIST)), 0);
      finder.set(Math.min(1, v + Math.random() * 0.04));
    };
  },
  update(dt) { tick?.(dt); },
});
