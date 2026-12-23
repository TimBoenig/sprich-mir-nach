/**
 * Figuren mit eigenem Verhalten: Sie gehen, kriechen, hängen und sehen um die Ecke.
 * Hier wird nur der Ort versetzt, den Gang dazu macht der Körper selbst (src/world/style/gestaltMotion.ts).
 *
 *  - follower: der Nachgänger geht einem auf der eigenen Spur nach, solange man ihn nicht ansieht (nachgaenger.ts)
 *  - peek:     jemand sieht um den Türrahmen und zieht sich zurück, sobald man ihn bemerkt
 *  - mimic:    der Nachahmer spiegelt jede Bewegung, bis er etwas tut, das man nicht getan hat
 *  - corner:   jemand kauert in der Ecke, mit dem Rücken zum Raum
 *  - skitter:  etwas läuft auf allen vieren durchs Licht, manchmal auf den Spieler zu
 *  - ceiling:  das Knarren kommt von oben
 *
 * Immer nur eines zugleich. Wann eines kommt, entscheidet planner.ts, index.ts ruft `start(id)`.
 */
import * as THREE from 'three';
import { rulesFor, type GameContext } from '@core';
import type { Door } from '../world/interact/Door';
import type { WorldStage } from './index';
import { clearLine } from './sicht';
import { eased, Nachgaenger, NACHGAENGER, Spur } from './nachgaenger';

export type WesenId = 'follower' | 'peek' | 'mimic' | 'corner' | 'skitter' | 'ceiling';
export const WESEN = 'dread_wesen';

type Vec = { x: number; z: number };
type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;

/** Was die Wesen von index.ts brauchen. */
export interface WesenEnv {
  ctx: GameContext;
  stage(): WorldStage | null;
  act(): number;
  soft(): boolean;
  isDark(): boolean;
  torchOn(): boolean;
  sound(id: string, at?: THREE.Vector3, volume?: number): void;
  duck(amount: number, seconds: number): void;
  shock(intensity: number): void;
  /** Für einen Moment ist alles schwarz. */
  dark(seconds: number): void;
  later(seconds: number, fn: () => void): void;
  spotFree(x: number, z: number, roomId?: string, margin?: number): boolean;
  spotOnScreen(x: number, z: number): boolean;
  /** Platz im Raum außerhalb des Blickfelds, mindestens `min` Meter weg. */
  findSpot(min: number): Vec | null;
  /** Türen hinter dem Rücken, durch die man in einen Nebenraum sieht. */
  doorways(): { door: Door; room: string }[];
}

/** Jede Erscheinung hat einen eigenen Körper (docs/figuren.md). Nur der Nachahmer ist ein gewöhnlicher Gast: Er soll wie ein Mensch dastehen, bis er sich bewegt. */
export const KOERPER: Record<WesenId, string | undefined> = { follower: 'pfoertner', peek: 'tapetenmann', mimic: undefined, corner: 'kauernde', skitter: 'kameramann', ceiling: 'kameramann' };

interface Run { id: WesenId; update(dt: number): void; stop?(): void }

/** Fester Takt, in dem der Ort einer Figur weitergestellt wird. */
class Takt {
  private t = 0;
  n = 0;
  constructor(private every: number) {}
  tick(dt: number): boolean { this.t += dt; if (this.t < this.every) return false; this.t = Math.min(this.t - this.every, this.every); this.n++; return true; }
}

export function createWesen(env: WesenEnv) {
  const { ctx } = env;
  const player = ctx.player;
  const trail = new Spur();
  let run: Run | null = null;
  let room: string | null = null;
  /** Wer gerade aufgestellt wird, und wer dort schon steht. */
  let wer: string | undefined, steht: string | undefined;
  let lastBlink = ctx.sensors.camera.blinkCount;
  let blinked = false;

  const world = () => env.stage()?.world ?? null;
  const here = () => { const w = world(); return w?.currentRoom ? w.room(w.currentRoom) ?? null : null; };
  const floor = (id: string): number => world()?.room(id)?.def.y ?? 0;
  const forward = (): Vec => ({ x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) });
  const dist = (x: number, z: number): number => Math.hypot(x - player.position.x, z - player.position.z);
  const deg = THREE.MathUtils.radToDeg;
  const facing = (x: number, z: number): number => deg(Math.atan2(player.position.x - x, player.position.z - z));
  const vec = (x: number, z: number, y: number): THREE.Vector3 => new THREE.Vector3(x, (room ? floor(room) : 0) + y, z);
  const api = (): Api | undefined => world()?.prop(WESEN)?.api as unknown as Api | undefined;
  const glitch = (s: number, d: number): void => env.stage()?.style?.fx?.glitch(env.soft() ? s * 0.4 : s, d);

  /** Aufstellen oder versetzen. Wechselt der Raum, wird die Figur dort neu gebaut. */
  const put = (roomId: string, x: number, z: number, rot: number, pose: string, gang: 'gehen' | 'schleppen' | 'kriechen' = 'schleppen'): boolean => {
    const w = world(), r = w?.room(roomId);
    if (!w || !r || r.def.stairs) return false;
    const at = { x: x - r.def.x, z: z - r.def.z, rot };
    if (room === roomId && steht === wer && r.extraProps.some((p) => p.id === WESEN)) w.changeProp(WESEN, { ...at, hidden: false }, 'now');
    else { w.removeProp(WESEN); w.spawnProp(roomId, { id: WESEN, type: 'rohling', ...at, params: { solid: false, ...(wer && { wer }) } }); steht = wer; }
    room = roomId;
    api()?.setGang?.(gang);
    api()?.setPose?.(pose);
    return true;
  };
  const hide = (when: 'now' | 'offscreen' = 'now'): void => { if (room) world()?.changeProp(WESEN, { hidden: true }, when); };
  const look = (limit = 85, pitch = 0, roll = 0): void => { api()?.lookAt?.(player.position.x, player.position.z, limit, pitch, roll); };
  const end = (when: 'now' | 'offscreen' = 'now'): void => { const r = run; run = null; r?.stop?.(); hide(when); };

  /** Sieht der Spieler diesen Punkt wirklich: Augen offen, im Bild, nichts davor? */
  const eye = new THREE.Vector3();
  const awake = (): boolean => { const c = ctx.sensors.camera; return !(c.faceVisible && (c.eyesClosed || c.lookingAway)); };
  const sees = (x: number, z: number, heights: readonly number[], cone = 0.7): boolean => {
    const w = world();
    if (!w || !room || !awake() || !w.isPropOnScreen(WESEN)) return false;
    const f = forward(), d = dist(x, z) || 1;
    if (((x - player.position.x) * f.x + (z - player.position.z) * f.z) / d < cone && d > 0.6) return false;
    player.eyePosition(eye);
    const y = floor(room);
    return heights.some((h) => clearLine(eye, { x, y: y + h, z }, w.colliders()));
  };
  const steps = (from: Vec, dir: Vec, n: number): void => {
    for (let i = 0; i < n; i++) env.later(0.12 + i * 0.2, () => env.sound('barefoot_step', vec(from.x + dir.x * i * 0.7, from.z + dir.z * i * 0.7, 0.1), 1.1 - i * 0.12));
  };
  const breathBehind = (gain = 1.1): void => { const f = forward(); env.sound('breath', new THREE.Vector3(player.position.x - f.x * 0.45, player.position.y + 1.5, player.position.z - f.z * 0.45), gain); };

  // ---------------------------------------------------------------- Der Nachgänger
  const passable = (id: string | null): boolean => {
    const r = id ? world()?.room(id) : null;
    return !!r && !r.def.stairs && !r.def.tags?.includes('sicher');
  };
  const flat = (x: number, z: number, id: string): boolean => Math.abs((ctx.services.tryGet('world')?.getFloorHeight?.(x, z) ?? floor(id)) - floor(id)) < 0.08;
  const doorBetween = (a: Vec, b: Vec): Door | null => {
    for (const d of world()?.doors() ?? []) {
      if (!d.enabled) continue;
      const x = d.place.axis === 'x', p0 = (x ? a.z : a.x) - d.place.plane, p1 = (x ? b.z : b.x) - d.place.plane;
      const u = x ? b.x : b.z;
      if (Math.sign(p0) !== Math.sign(p1) && Math.abs(u - d.place.at) < d.place.width / 2 + 0.2 && Math.abs(p0 - p1) < 1.5) return d;
    }
    return null;
  };
  const followerPath = (): Vec[] | null => {
    const path = trail.behind(env.act() >= 4 ? 6 : 7.5);
    if (!path) return null;
    const at = path[0], id = world()?.roomAt(at.x, at.z) ?? null;
    if (!id || !passable(id) || !flat(at.x, at.z, id) || dist(at.x, at.z) < 4 || env.spotOnScreen(at.x, at.z)) return null;
    return path;
  };
  const follower = (): boolean => {
    const path = followerPath(), rules = NACHGAENGER[env.act()];
    if (!path || !rules) return false;
    const n = new Nachgaenger(path, eased(rules, rulesFor(ctx.settings.difficulty)));
    const place = (pose: string): boolean => {
      const id = world()?.roomAt(n.pos.x, n.pos.z) ?? room;
      if (!id || !put(id, n.pos.x, n.pos.z, facing(n.pos.x, n.pos.z), pose)) return false;
      look(85, 0, n.steps % 2 ? 9 : -14);
      return true;
    };
    if (!place('schief')) return false;
    let noticed = false, lost = 0, stared = 0, door: Door | null = null;
    run = {
      id: 'follower',
      update(dt) {
        // Hält die Story den Spieler fest, verliert der Nachgänger ihn.
        lost = player.movementLocked || !passable(world()?.currentRoom ?? null) ? lost + dt : 0;
        if (lost > 1) { end('offscreen'); return; }
        const seen = sees(n.pos.x, n.pos.z, [1.7, 1.1]);
        if (seen && !noticed) { noticed = true; env.duck(0.7, 3); env.sound('sub_boom', undefined, 0.35); }
        stared += seen ? dt : 0;
        if (stared > 1.7 && breaksRule(n.pos)) return;
        const s = n.update(dt, {
          player: { x: player.position.x, z: player.position.z }, seen, blinked,
          way: (a, b) => {
            const w = world(), id = w?.roomAt(b.x, b.z) ?? room;
            if (!id || !passable(id) || !flat(b.x, b.z, id)) return 'stop';
            door = doorBetween(a, b);
            if (!door || door.openness > 0.5) return 'free';
            return door.locked ? 'stop' : 'door';
          },
        });
        const near = n.distance < 2.2;
        if (s === 'step') {
          place(near ? 'packen' : 'schief');
          env.sound('barefoot_step', vec(n.pos.x, n.pos.z, 0.1), near ? 0.7 : 1.1);
          if (seen) glitch(0.2, 0.07);
        } else if (s === 'breath') { place('packen'); breathBehind(1.2); }
        else if (s === 'knock') { if (door) env.sound('knock', door.center.clone(), 1); }
        else if (s === 'open') { door?.open('script'); if (door) env.sound('door_creak', door.center.clone(), 0.9); }
        else if (s === 'face') {
          // Umgedreht, und er steht da: ein Moment Gesicht, dann Schwarz. Kostet nichts.
          place('packen');
          // Er stürzt noch ein Stück auf einen zu
          const d = dist(n.pos.x, n.pos.z);
          if (!env.soft() && room && d > 0.95) { const k = Math.min(0.5, d - 0.75) / d; put(room, n.pos.x + (player.position.x - n.pos.x) * k, n.pos.z + (player.position.z - n.pos.z) * k, facing(n.pos.x, n.pos.z), 'packen'); }
          api()?.setFace?.(env.soft() ? 'offen' : 'schrei');
          env.shock(0.8);
          run = { id: 'follower', update: after(env.soft() ? 0.8 : 0.42, () => { env.dark(0.3); glitch(0.6, 0.2); end(); }) };
        } else if (s === 'touch') {
          end();
          env.dark(env.soft() ? 0.2 : 0.5);
          env.shock(0.95);
          player.shake(env.soft() ? 0.01 : 0.05, 0.4);
          glitch(0.8, 0.3);
          // In Akt 2 lernt man die Regel, danach kostet sie.
          if (env.act() >= 3) ctx.completeness.give('give.reached', 4);
        } else if (s === 'gone') {
          const watched = seen;
          if (watched) { env.dark(0.16); glitch(0.35, 0.12); env.sound('glitch', undefined, 0.35); }
          end(watched ? 'now' : 'offscreen');
          env.duck(0.5, 1.4);
        }
      },
    };
    return true;
  };
  /**
   * Einmal im Spiel, in Akt 4, gilt die gelernte Regel nicht mehr: Er lächelt, und dann rennt er los, obwohl man ihn ansieht.
   * Kostet nichts, der Schreck ist die verlorene Sicherheit. Mit `softShocks` bleibt es bei der Regel.
   */
  const breaksRule = (from: Vec): boolean => {
    const id = world()?.currentRoom, pos = { ...from };
    if (env.act() < 4 || env.soft() || !id || room !== id || ctx.flags.get('nachgaenger_rennt') || dist(pos.x, pos.z) < 3) return false;
    for (let k = 0.1; k < 0.85; k += 0.1) if (!env.spotFree(pos.x + (player.position.x - pos.x) * k, pos.z + (player.position.z - pos.z) * k, id, 0.35)) return false;
    ctx.flags.set('nachgaenger_rennt', true);
    api()?.setFace?.('offen'); look(85, 0, 26);
    env.duck(0.9, 1.4);
    let t = 0;
    const takt = new Takt(1 / 20);
    run = {
      id: 'follower',
      update(dt) {
        // Hält die Story den Spieler inzwischen fest, wäre er ihm wehrlos ausgeliefert.
        if (player.movementLocked) { end('offscreen'); return; }
        if ((t += dt) < 1.1 || !takt.tick(dt)) return;
        const d = dist(pos.x, pos.z), go = 4.4 / 20;
        if (d > 1.05 && t < 5 && world()?.currentRoom === id) {
          pos.x += ((player.position.x - pos.x) / d) * go; pos.z += ((player.position.z - pos.z) / d) * go;
          put(id, pos.x, pos.z, facing(pos.x, pos.z), 'packen', 'gehen');
          look(85, -8);
          api()?.setFace?.('schrei');
          if (takt.n % 5 === 0) env.sound('barefoot_step', vec(pos.x, pos.z, 0.1), 1.3);
          return;
        }
        end();
        if (d > 1.6) return; // entkommen, durch die Tür oder schneller
        env.dark(0.7); env.shock(0.95); player.shake(0.05, 0.4); glitch(0.8, 0.3);
        env.later(1.6, () => breathBehind(1.2));
      },
    };
    return true;
  };
  /** Kleiner Ablauf: nach `seconds` einmal `fn`. */
  const after = (seconds: number, fn: () => void): ((dt: number) => void) => { let t = 0; return (dt) => { if (t < seconds && (t += dt) >= seconds) fn(); }; };

  // ---------------------------------------------------------------- Um die Ecke
  const peekSpots = () => env.doorways().flatMap(({ door, room: other }) => {
    const p = door.place, x = p.axis === 'x';
    // Auf der Seite ohne Scharnier, sonst steht das Türblatt davor.
    const s = (door.opts.hinge ?? 'min') === 'min' ? 1 : -1;
    const beyond = (x ? player.position.z : player.position.x) < p.plane ? 1 : -1;
    const u = p.at + s * (p.width / 2 + 0.14), v = p.plane + beyond * 0.44;
    const at = x ? { x: u, z: v } : { x: v, z: u };
    const head = x ? { x: u - s * 0.55, z: v } : { x: v, z: u - s * 0.55 };
    // Der Türwinkel muss stimmen: Vom Platz des Spielers aus muss man den Kopf durch die offene Tür sehen können.
    const boxes = (world()?.colliders() ?? []).filter((b) => b.owner !== `door:${door.id}`);
    if (!clearLine(player.eyePosition(eye), { x: head.x, y: floor(other) + 1.5, z: head.z }, boxes)) return [];
    return env.spotFree(at.x, at.z, other, 0.2) ? [{ head, door, other, at, s, beyond, axisX: x }] : [];
  });
  const peek = (): boolean => {
    const list = peekSpots(), o = list[Math.floor(Math.random() * list.length)];
    if (!o) return false;
    // Blick zurück in den Raum des Spielers, Oberkörper in die Öffnung geneigt
    const rot = deg(o.axisX ? Math.atan2(0, -o.beyond) : Math.atan2(-o.beyond, 0)), a = THREE.MathUtils.degToRad(rot);
    const lean = (o.axisX ? Math.cos(a) : -Math.sin(a)) * -o.s;
    const pose = lean > 0 ? 'spaehen' : 'spaehen2';
    /** `d` Meter vom Rahmen weg, ganz verdeckt ab etwa 0,5. */
    const stand = (d: number, p: string): boolean => put(o.other, o.at.x + (o.axisX ? o.s * d : 0), o.at.z + (o.axisX ? 0 : o.s * d), rot, p, 'gehen');
    if (!stand(0, pose)) return false;
    o.door.open('script');
    const { head } = o;
    let age = 0, seen = 0, back = 0;
    const pull = new Takt(0.05);
    run = {
      id: 'peek',
      update(dt) {
        age += dt;
        if (back) {
          if (!pull.tick(dt)) return;
          // Erst der Kopf, dann der Körper
          stand(0.16 * Math.max(0, back - 1), 'gerade');
          if (++back > 8) { end(); steps(o.at, o.axisX ? { x: o.s, z: 0 } : { x: 0, z: o.s }, 6); }
          return;
        }
        look(60, 0, lean > 0 ? -18 : 18);
        const near = dist(o.door.center.x, o.door.center.z);
        if (sees(head.x, head.z, [1.45, 1.6], 0.8)) {
          if (!seen) { env.duck(0.6, 2.5); env.sound('sub_boom', undefined, 0.22); api()?.setFace?.('offen'); }
          seen += dt;
        }
        if (seen > (env.soft() ? 1.1 : 0.55) || (seen > 0.15 && blinked) || (seen && near < 2.6)) back = 1;
        else if (!seen && (age > 40 || near < 2)) end('offscreen');
      },
    };
    return true;
  };

  // ---------------------------------------------------------------- Der Nachahmer
  const mimic = (): boolean => {
    const spot = env.findSpot(4.5), r = here();
    if (!spot || !r || !put(r.id, spot.x, spot.z, facing(spot.x, spot.z), 'gerade', 'gehen')) return false;
    const pos = { ...spot };
    const past: { t: number; vx: number; vz: number; crouch: boolean; roll: number }[] = [];
    let t = 0, seen = 0, away = 0, still = 0, walked = 0, broken = 0;
    const takt = new Takt(1 / 15);
    let tritt = 0;
    // Der wirkliche Weg, nicht die Geschwindigkeit: Wer gegen die Wand läuft, bewegt sich nicht.
    let was: Vec = { x: player.position.x, z: player.position.z };
    let dx = 0, dz = 0;
    run = {
      id: 'mimic',
      update(dt) {
        t += dt;
        const visible = sees(pos.x, pos.z, [1.65, 1.1]);
        if (broken) {
          if ((broken += dt) > (env.soft() ? 0.9 : 0.55)) { env.dark(0.18); glitch(0.5, 0.15); end(); breathBehind(1.1); }
          return;
        }
        if (!seen && !visible) { if (t > 40) end('offscreen'); return; }
        if (!seen) { env.duck(0.6, 2.5); env.sound('sub_boom', undefined, 0.25); was = { x: player.position.x, z: player.position.z }; }
        seen += dt;
        away = visible ? 0 : away + dt;
        if (away > 1.4) { end('offscreen'); return; }
        const cam = ctx.sensors.camera;
        past.push({ t, vx: (player.position.x - was.x) / Math.max(dt, 1e-3), vz: (player.position.z - was.z) / Math.max(dt, 1e-3), crouch: player.isCrouching, roll: cam.faceVisible ? deg(cam.head.roll) : 0 });
        was = { x: player.position.x, z: player.position.z };
        while (past.length > 1 && past[1].t < t - 0.32) past.shift();
        const m = past[0], d = dist(pos.x, pos.z) || 1;
        // Wie im Spiegel: Wer auf ihn zugeht, dem kommt er entgegen.
        const nx = (pos.x - player.position.x) / d, nz = (pos.z - player.position.z) / d, k = 2 * (m.vx * nx + m.vz * nz);
        dx += (m.vx - k * nx) * dt; dz += (m.vz - k * nz) * dt;
        still = player.isMoving || m.crouch ? 0 : still + dt;
        if ((seen > 9 && walked > 1) || (still > 2.6 && walked > 0.8) || seen > 14 || d < 1.9) {
          // Das hast du nicht getan.
          broken = 0.001;
          api()?.setPose?.('packen'); look(85, 0, 24);
          api()?.setFace?.(d < 2.4 && !env.soft() ? 'schrei' : 'offen');
          env.sound('barefoot_step', vec(pos.x, pos.z, 0.1), 1.3);
          if (d < 2.4) env.shock(0.6);
          return;
        }
        if (!takt.tick(dt)) return;
        // An Möbeln und Wänden rutscht er entlang, statt stehen zu bleiben.
        const way = [[dx, dz], [dx, 0], [0, dz]].find(([a, b]) => Math.hypot(a, b) > 0.012 && env.spotFree(pos.x + a, pos.z + b, r.id, 0.4));
        [dx, dz] = way ?? [0, 0];
        const move = Math.hypot(dx, dz), go = move > 0;
        if (go) { pos.x += dx; pos.z += dz; walked += move; if ((tritt += move) > 0.6) { tritt = 0; env.sound('barefoot_step', vec(pos.x, pos.z, 0.1), 0.9); } }
        dx = dz = 0;
        put(r.id, pos.x, pos.z, facing(pos.x, pos.z), m.crouch ? 'kauern' : 'gerade', 'gehen');
        look(85, 0, -m.roll);
      },
    };
    return true;
  };

  // ---------------------------------------------------------------- Die Kauernde
  const corners = (): (Vec & { rot: number })[] => {
    const r = here(); if (!r || r.def.stairs || r.def.open) return [];
    const { x, z, w, d } = r.def, m = 0.62, boxes = world()?.colliders() ?? [];
    player.eyePosition(eye);
    return ([[x + m, z + m, -135], [x + w - m, z + m, 135], [x + m, z + d - m, -45], [x + w - m, z + d - m, 45]] as const)
      .map(([cx, cz, rot]) => ({ x: cx, z: cz, rot }))
      .filter((c) => dist(c.x, c.z) > 3.4 && env.spotFree(c.x, c.z, r.id, 0.5) && flat(c.x, c.z, r.id) && !env.spotOnScreen(c.x, c.z)
        // Hinter einer Theke sähe man nichts von ihr.
        && clearLine(eye, { x: c.x, y: floor(r.id) + 0.55, z: c.z }, boxes));
  };
  const corner = (): boolean => {
    const list = corners(), c = list[Math.floor(Math.random() * list.length)], r = here();
    if (!c || !r || !put(r.id, c.x, c.z, c.rot, 'kauern')) return false;
    api()?.setHead?.(0, 20, 0);
    let age = 0, seen = 0, sob = 1.5, turn = -1;
    const base = c.rot;
    run = {
      id: 'corner',
      update(dt) {
        age += dt;
        const visible = sees(c.x, c.z, [0.5, 0.9]);
        if (turn >= 0) {
          turn += dt;
          // Der Kopf dreht sich in Rucken nach hinten, der Körper bleibt.
          const k = Math.min(4, 1 + Math.floor(turn / 0.24));
          if (k !== shown) { shown = k; const w = ((facing(c.x, c.z) - base + 540) % 360) - 180; api()?.setHead?.((w * k) / 4, 20 - k * 8, k * 5); env.sound('creak', vec(c.x, c.z, 0.8), 0.5 + k * 0.15); }
          if (k === 4) api()?.setFace?.('offen');
          if (turn > (env.soft() ? 1.9 : 1.35)) { env.dark(0.45); glitch(0.5, 0.15); end(); if (!env.soft()) env.later(0.55, () => breathBehind(1.3)); }
          return;
        }
        if ((sob -= dt) <= 0) { sob = 2.6 + Math.random() * 2; env.sound('breath', vec(c.x, c.z, 0.7), 0.9); }
        if (visible) { if (!seen) env.duck(0.5, 2); seen += dt; }
        const d = dist(c.x, c.z);
        if (visible && (d < 2.7 || seen > 6)) turn = 0;
        else if (!visible && (age > 45 || (seen > 0 && age > 25))) end('offscreen');
      },
    };
    let shown = 0;
    return true;
  };

  // ---------------------------------------------------------------- Auf allen vieren
  const lane = (): { from: Vec; to: Vec; charge: boolean } | null => {
    const r = here(); if (!r || r.def.stairs) return null;
    const f = forward(), side = Math.random() < 0.5 ? 1 : -1, p = player.position;
    const ok = (a: Vec, b: Vec): boolean => { for (let i = 0; i <= 10; i++) { const x = a.x + ((b.x - a.x) * i) / 10, z = a.z + ((b.z - a.z) * i) / 10; if (!env.spotFree(x, z, r.id, 0.35) || !flat(x, z, r.id)) return false; } return true; };
    if (env.act() >= 3 && !env.soft() && Math.random() < 0.5) for (const k of [9, 8, 7, 6]) {
      const from = { x: p.x + f.x * k, z: p.z + f.z * k }, to = { x: p.x + f.x * 1.2, z: p.z + f.z * 1.2 };
      if (ok(from, to)) return { from, to, charge: true };
    }
    for (const k of [6, 5, 4, 3.2]) for (const w of [2.6, 1.8, 1.2]) {
      const at = (s: number): Vec => ({ x: p.x + f.x * k - f.z * s * w, z: p.z + f.z * k + f.x * s * w });
      if (ok(at(side), at(-side))) return { from: at(side), to: at(-side), charge: false };
    }
    return null;
  };
  const skitter = (): boolean => {
    const r = here(), l = env.isDark() && env.torchOn() ? lane() : null;
    if (!r || !l) return false;
    const len = Math.hypot(l.to.x - l.from.x, l.to.z - l.from.z), dir = { x: (l.to.x - l.from.x) / len, z: (l.to.z - l.from.z) / len };
    const rot = deg(Math.atan2(dir.x, dir.z)), speed = l.charge ? 4.6 : 3.6;
    let t = 0, way = 0;
    const takt = new Takt(1 / 22);
    // Das Licht setzt kurz aus, und dann ist es schon unterwegs.
    env.dark(0.28); env.sound('flicker', undefined, 0.7); env.duck(0.6, 2.5);
    run = {
      id: 'skitter',
      update(dt) {
        t += dt;
        if (t < 0.22) return;
        way += speed * dt;
        if (way >= len) {
          env.dark(l.charge ? 0.8 : 0.25); end();
          if (l.charge) { env.shock(0.8); player.shake(0.04, 0.3); env.later(0.95, () => breathBehind(1)); }
          else steps(l.to, dir, 5);
          return;
        }
        if (!takt.tick(dt) && takt.n) return;
        put(r.id, l.from.x + dir.x * way, l.from.z + dir.z * way, rot, 'kriechen', 'kriechen');
        if (l.charge) api()?.setFace?.('schrei');
        look(80, 0, 12 * Math.sin(t * 17));
        if (takt.n % 4 === 1) env.sound('barefoot_step', vec(l.from.x + dir.x * way, l.from.z + dir.z * way, 0.1), 1.2);
      },
    };
    return true;
  };

  // ---------------------------------------------------------------- Unter der Decke
  const ceilingSpot = (): Vec | null => {
    const r = here(); if (!r || r.def.stairs || r.def.open || (r.def.h ?? 2.8) > 3.4) return null;
    const f = forward(), p = player.position;
    for (const k of [2.2, 1.8, 2.8, 3.4]) for (const s of [0, 0.6, -0.6]) {
      const x = p.x - f.x * k - f.z * s, z = p.z - f.z * k + f.x * s;
      if (env.spotFree(x, z, r.id, 0.7) && flat(x, z, r.id) && !env.spotOnScreen(x, z)) return { x, z };
    }
    return null;
  };
  const ceiling = (): boolean => {
    const c = ceilingSpot(), r = here();
    if (!c || !r || !put(r.id, c.x, c.z, facing(c.x, c.z), 'kriechen', 'kriechen')) return false;
    const h = (r.def.h ?? 2.8) - 0.02;
    api()?.setHang?.(h);
    let age = 0, seen = 0, creak = 0.8, flee = 0;
    const takt = new Takt(0.045), pos = { ...c };
    run = {
      id: 'ceiling',
      update(dt) {
        age += dt;
        if (flee) {
          if (!takt.tick(dt)) return;
          const d = dist(pos.x, pos.z) || 1, x = pos.x + ((pos.x - player.position.x) / d) * 0.17, z = pos.z + ((pos.z - player.position.z) / d) * 0.17;
          if (++flee > 18 || !env.spotFree(x, z, r.id, 0.4)) { env.dark(0.3); end(); steps(pos, { x: 0, z: 0 }, 3); return; }
          pos.x = x; pos.z = z;
          put(r.id, x, z, facing(x, z), 'kriechen', 'kriechen');
          if (flee % 2) env.sound('barefoot_step', vec(x, z, h), 1.1);
          return;
        }
        if ((creak -= dt) <= 0) { creak = 1.8 + Math.random() * 1.6; env.sound(age < 3 ? 'creak' : 'breath', vec(pos.x, pos.z, h - 0.4), 0.9); }
        if (sees(pos.x, pos.z, [h - 0.7, h - 0.4], 0.75)) {
          if (!seen) { env.duck(0.7, 2.5); env.sound('sub_boom', undefined, 0.4); api()?.setFace?.('offen'); if (dist(pos.x, pos.z) < 2.6) env.shock(0.45); }
          seen += dt;
        } else { look(60); if (!seen && (age > 24 || dist(pos.x, pos.z) > 7)) end('offscreen'); }
        if (seen > (env.soft() ? 1.2 : 0.75)) flee = 1;
      },
    };
    return true;
  };

  const START: Record<WesenId, () => boolean> = { follower, peek, mimic, corner, skitter, ceiling };
  const big = (): boolean => { const r = here(); return !!r && !r.def.stairs && r.def.w * r.def.d > 20; };
  /** Geht das hier gerade, ohne etwas auszulösen? */
  const CAN: Record<WesenId, () => boolean> = {
    follower: () => !!followerPath(), peek: () => peekSpots().length > 0, mimic: big, corner: () => corners().length > 0,
    skitter: () => env.isDark() && env.torchOn() && big(), ceiling: () => !!ceilingSpot(),
  };

  return {
    get active(): WesenId | null { return run?.id ?? null; },
    can: (id: WesenId): boolean => !run && CAN[id](),
    start: (id: WesenId): boolean => {
      if (run) return false;
      wer = KOERPER[id];
      const ok = START[id]();
      if (ok) api()?.setFace?.(null);
      return ok;
    },
    stop(): void { if (run) end(); },
    /** Nach einem Abschnittswechsel: Spur vergessen. */
    reset(): void { if (run) end(); trail.clear(); },
    update(dt: number): void {
      trail.add(player.position.x, player.position.z);
      blinked = ctx.sensors.camera.blinkCount !== lastBlink;
      lastBlink = ctx.sensors.camera.blinkCount;
      run?.update(dt);
    },
    where: (): { room: string | null; x: number; z: number } | null => { const p = run ? world()?.prop(WESEN) : null; return p ? { room, x: p.group.position.x, z: p.group.position.z } : null; },
  };
}
