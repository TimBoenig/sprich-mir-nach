/**
 * Sofortbildkamera (ab act2.darkroom). Das Haus versteckt sich vor Augen; ein Foto schaut niemand an, darum steht auf dem
 * Bild, was man sonst nicht sieht. Taste „photo“ hebt und senkt die Kamera, „interact“ (E, Klick) löst aus. Wer die Taste
 * hält, löst beim Loslassen aus. Antippen ist der Normalfall: Viele Touchpads sind gesperrt, solange eine Taste gedrückt ist. Die Bilder zeigen nur die Spielwelt, nie die Webcam, und liegen nur im Arbeitsspeicher.
 *
 * Motive meldet an, wer sie braucht (src/story/extras/darkroom.ts, shadows.ts): ctx.services.get('photo').add(…).
 * Doku: docs/photo.md.
 */
import * as THREE from 'three';
import { defineModule, type GameContext } from '@core';
import { greifStrahl } from '@core/layers';
import { tr } from '../i18n/lang';
import type { WorldStage } from '../dread';
import { aimAt, FOV, framed, needle, project, turnTo } from './frame';
import { createShooter, smear, type Extra, type ShotOptions } from './shot';
import { createFinder, dockPrint, dropPrint, printIsBig, runLock, showPrint, tickPrint } from './view';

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
  /** Platz im Streifen unter dem Sucher (ab 0): zeigt, welche Bilder einer Reihe noch fehlen. */
  slot?: number;
  onPhoto?(): void;
}

export interface Photo {
  readonly owned: boolean;
  /** Der Spieler nimmt die Kamera an sich. */
  give(): void;
  add(m: Motif): () => void;
  /** Letztes gelungenes Bild eines Motivs. */
  picture(id: string): HTMLCanvasElement | null;
  /** Bild aus einer fremden Kamera, als großer Abzug gezeigt (src/story/extras/gruppenbild.ts). `smear`: Stelle, die auf dem Bild verwischt ist. */
  group(o: ShotOptions & { caption: string; smear?: { at: THREE.Vector3; size: number } }): HTMLCanvasElement;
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

const COOLDOWN = 1;
/** So lange liegt der Abzug groß vor dem Spieler, danach noch SHOW_S klein am Rand. */
const BIG_S = 4.5, SHOW_S = 8;
const DIST = 6;
/** Ab so vielen Sekunden gilt die Taste als gehalten: Loslassen löst aus. */
const HOLD_S = 0.45;
/** Das Foto entsteht mindestens so weit vom Motiv entfernt, sonst ist von Ort und Gestalt nichts zu erkennen. */
const STAND_BACK = 2.3;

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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, (size * c.height) / 512), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(8, 8, 8) /* überlebt die Belichtung, der Rand bleibt dunkel */, transparent: true, depthTest: false, depthWrite: false, fog: false }));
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
    let aiming = false, wait = 0, held = -1, blocked = false;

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

    /** Höhe, in der ein Motiv getroffen ist. Die Schrift schwebt über dem Gegenstand; wer auf den Gegenstand selbst zielt, trifft auch. */
    const aimedAt = (h: { m: Motif; at: THREE.Vector3 }, dist = h.m.maxDist ?? DIST): number | undefined =>
      [1, 0.75, 0.5, 0.25, 0].map((t) => h.at.y - (h.m.y ?? 0) * (1 - t)).find((v) => framed(eye(), ctx.player.yaw, ctx.player.pitch, { x: h.at.x, y: v, z: h.at.z }, dist));

    /** Vom Spieler aus rückwärts, bis das Motiv STAND_BACK entfernt ist oder etwas im Weg steht. */
    const stepBack = (e: THREE.Vector3, at: THREE.Vector3): THREE.Vector3 => {
      const w = stage()?.world, out = e.clone(), dir = new THREE.Vector3(e.x - at.x, 0, e.z - at.z);
      if (!w || dir.length() < 0.05) return out;
      const room = w.currentRoom, step = dir.clone().normalize().multiplyScalar(0.1), r = 0.2;
      for (let d = dir.length(); d < STAND_BACK; d += 0.1) {
        const x = out.x + step.x, z = out.z + step.z;
        if (w.roomAt(x + Math.sign(step.x) * r, z + Math.sign(step.z) * r) !== room) break;
        if (w.colliders().some((b) => b.enabled !== false && b.minY < e.y + 0.1 && b.maxY > e.y - 0.3 && x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r)) break;
        out.x = x; out.z = z;
      }
      return out;
    };

    const spotFor = (e: THREE.Vector3, at: THREE.Vector3, f: { at: number; side: number }, flip: number): { x: number; z: number } => {
      const dx = at.x - e.x, dz = at.z - e.z, l = Math.hypot(dx, dz) || 1, side = f.side * flip;
      return { x: e.x + dx * f.at - (dz / l) * side, z: e.z + dz * f.at + (dx / l) * side };
    };
    /** Steht zwischen Kamera und Gestalt etwas, etwa eine offene Tür? */
    const hidden = (e: THREE.Vector3, p: { x: number; z: number }): boolean => {
      const to = new THREE.Vector3(p.x - e.x, -0.1, p.z - e.z), far = to.length() - 0.1;
      const seen = (o: THREE.Object3D | null): boolean => !o || (o.visible && seen(o.parent));
      const ray = greifStrahl(e, to.normalize(), 0.1, Math.max(0.2, far));
      ray.camera = ctx.render.camera; // ohne sie werfen Sprites einen Fehler
      return ray.intersectObject(ctx.render.scene, true).some((h) => h.object instanceof THREE.Mesh && seen(h.object));
    };

    const shoot = (): void => {
      let e = eye(), { yaw, pitch } = ctx.player, flip = 1;
      const hit = here().flatMap((h) => { const y = aimedAt(h); return y === undefined ? [] : [h]; });
      if (hit[0]) {
        // Getroffen ist getroffen: Das Foto rückt das Motiv ins Bild, etwas zur Seite und nach oben, damit daneben Platz für die Gestalt ist.
        e = stepBack(e, hit[0].at);
        const f = hit[0].m.figure;
        if (f && hidden(e, spotFor(e, hit[0].at, f, 1)) && !hidden(e, spotFor(e, hit[0].at, f, -1))) flip = -1;
        ({ yaw, pitch } = aimAt(e, hit[0].at, f ? -0.3 * flip : 0, 0.2));
        // Liegt das Motiv tief, bleibt die Kamera möglichst waagerecht, sonst hat die Gestalt keinen Kopf
        if (f) pitch = Math.max(pitch, Math.min(-0.04, aimAt(e, hit[0].at, 0, -0.55).pitch));
      }
      const figures: Extra[] = [], objects: THREE.Object3D[] = [];
      for (const h of hit) {
        const size = h.m.size ?? 0.5, mesh = (h.entry.mesh ??= chalk(h.m.text, size));
        if (!mesh.parent) ctx.render.scene.add(mesh);
        // knapp vor dem Gegenstand, der Kamera zugewandt, etwas schief, immer gleich groß im Bild
        mesh.position.copy(h.at).lerp(e, 0.12);
        mesh.lookAt(e);
        mesh.scale.setScalar(((h.m.text.includes('\n') ? 0.55 : 0.8) * mesh.position.distanceTo(e)) / size);
        mesh.rotateZ(0.06);
        objects.push(mesh);
        const f = h.m.figure;
        if (f) {
          const { x, z } = spotFor(e, h.at, f, flip);
          figures.push({ x, z, rot: Math.atan2(e.x - x, e.z - z), arms: f.arms, pose: f.pose });
        }
      }
      const near = hit.length ? undefined : here().find((h) => !pictures.has(h.m.id) && aimedAt(h, Infinity) !== undefined);
      const picture = shooter.take({ eye: e, yaw, pitch, objects, figures });
      flash();
      if (hit.length) showPrint(picture, hit[0].m.caption ?? '', { big: BIG_S, small: SHOW_S });
      else showPrint(picture, near ? tr('Zu weit weg') : tr('Nichts Verborgenes'), { big: 0, small: 4 });
      for (const h of hit) { pictures.set(h.m.id, picture); }
      ctx.bus.emit('photo:shot', { motifs: hit.map((h) => h.m.id) });
      for (const h of hit) h.m.onPhoto?.();
      wait = COOLDOWN;
    };

    /** Was der Sucher sagt. Schon fotografierte Motive lenken nicht mehr ab. */
    const look = (): void => {
      const e = eye(), { yaw, pitch } = ctx.player, all = here(), open = all.filter((h) => !pictures.has(h.m.id));
      const rate = (h: { m: Motif; at: THREE.Vector3 }): number => needle(e, yaw, pitch, h.at, h.m.maxDist ?? DIST);
      const best = open.reduce<(typeof open)[number] | null>((a, h) => (!a || rate(h) > rate(a) ? h : a), null);
      const ready = !!best && aimedAt(best) !== undefined;
      const inView = !!best && aimedAt(best, Infinity) !== undefined;
      const slots = [...motifs.values()].filter((v) => v.m.slot !== undefined).sort((a, b) => a.m.slot! - b.m.slot!).map((v) => pictures.get(v.m.id) ?? null);
      finder.set({
        level: Math.min(1, (best ? rate(best) : 0) + Math.random() * 0.04), ready, slots,
        turn: best && !inView ? turnTo(e, yaw, pitch, best.at) : null,
        text: ready ? tr('Jetzt auslösen') : inView ? tr('Näher heran') : best ? tr('Etwas ist hier') : all.length ? tr('Schon fotografiert') : tr('Hier ist nichts'),
        keys: tr('{foto} auslösen · {taste} Kamera senken', { foto: ctx.input.label('interact'), taste: ctx.input.label('photo') }),
      });
      if (ready !== wasReady) { wasReady = ready; if (ready) sound('keys', 0.4); }
    };
    let wasReady = false;
    const lower = (): void => { aiming = false; wasReady = false; finder.set(null); };

    const api: Photo = {
      get owned() { return ctx.flags.get('photo_camera') === true; },
      give() { ctx.flags.set('photo_camera', true); },
      add(m) {
        pictures.delete(m.id); // ein neuer Anlauf hat neue Zahlen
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
      group(o) {
        const picture = shooter.take(o);
        const at = o.smear && project(o.eye, o.yaw, o.pitch, o.smear.at);
        if (o.smear && at) smear(picture, at, o.smear.size / (Math.hypot(o.smear.at.x - o.eye.x, o.smear.at.z - o.eye.z) * Math.tan((FOV * Math.PI) / 360)));
        showPrint(picture, o.caption, { big: BIG_S, small: 0.1 });
        return picture;
      },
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
        showPrint(picture, '', { big: BIG_S + 1, small: SHOW_S });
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
      tickPrint(dt);
      // Im Sucher und vor dem großen Abzug gehört „interact“ der Kamera, nicht dem Gegenstand dahinter.
      const mine = aiming || printIsBig();
      if (mine !== blocked) { blocked = mine; ctx.interaction.enabled = !mine; }
      if (!allowed()) { if (aiming) lower(); return; }
      if (printIsBig() && ctx.input.wasPressed('interact')) { dockPrint(); return; }
      if (!aiming) {
        if (wait <= 0 && ctx.input.wasPressed('photo')) { aiming = true; held = 0; dropPrint(); look(); }
        return;
      }
      if (held >= 0) {
        if (ctx.input.isDown('photo')) held += dt;
        else { const long = held >= HOLD_S; held = -1; if (long) { lower(); shoot(); return; } }
      } else if (ctx.input.wasPressed('photo')) { lower(); return; }
      if (ctx.input.wasPressed('interact')) { lower(); shoot(); return; }
      look();
    };
  },
  update(dt) { tick?.(dt); },
});
