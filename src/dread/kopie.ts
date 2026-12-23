/**
 * Die Kopie des Spielers, zwischen den Szenen der Story. Kein Wesen des Hauses, sondern der rote Faden des Spiels: Sie lernt, er zu sein.
 * Jeder Auftritt kommt höchstens einmal, und jeder zeigt, was sie seit dem letzten dazugelernt hat (docs/dread.md, „Die Kopie“):
 *
 *  - kopie_augen: Sie sieht. Zwei Punkte weit hinten im Taschenlicht, dann gehen die Augen zu. Kein Ton, kein Schreck.
 *  - kopie_gang:  Sie geht wie du. Ein Spiegel, der gut eine Drittelsekunde nachhängt. Dann dreht sie sich um und geht von allein.
 *  - pale:        Sie holt sich deinen Blick (index.ts). Das einzige Mal, dass Hinsehen kostet.
 *  - kopie_worte: Sie spricht wie du. Deine eigenen Sätze, und mit jedem kommt sie näher (nachsprecher.ts).
 *  - kopie_tuer:  Sie hält dir die Tür auf. Jetzt ist sie hier zu Hause und du der Gast.
 *
 * Kein Atem und kein Schlag von hier: Wie sie klingt, regelt die Klangebene der Figuren (docs/audio.md). Hier kommen nur ihre Schritte.
 * Immer nur einer zugleich, Regeln und Aufruf wie bei wesen.ts. Wegsehen wird sie jedes Mal los.
 */
import * as THREE from 'three';
import type { Door } from '../world/interact/Door';
import { clearLine } from './sicht';
import { Nachsprecher, NACHSPRECHER } from './nachsprecher';
import type { WesenEnv } from './wesen';

export type KopieId = 'kopie_augen' | 'kopie_gang' | 'kopie_worte' | 'kopie_tuer';
/** Unter diesem Namen trägt sie ab 50 % das Webcam-Gesicht (GameWorld.ts, updateKopie). */
export const KOPIE = 'dread_kopie';

export interface KopieEnv extends WesenEnv {
  /** Türen vor dem Spieler, die er sieht und die sich öffnen lassen. */
  doorsAhead(): Door[];
  /** Nächste Öffnung auf dem Weg zum laufenden Ziel. */
  wegpunkt(): Vec | null;
  /** Spielt das eben Gesagte (`fresh`) oder etwas Älteres aus dem Arbeitsspeicher ab. Liefert die Dauer, 0 ohne Aufnahme. */
  ownVoice(at: THREE.Vector3, fresh: boolean): number;
}

type Vec = { x: number; z: number };
type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;
interface Run { id: KopieId; update(dt: number): void }

export interface Platz extends Vec { rot: number; /** +1: Die Tür liegt links von ihr, -1: rechts. */ seite: 1 | -1 }
/**
 * Wo sie steht, wenn sie jemandem die Tür aufhält: auf seiner Seite der Wand, neben der Öffnung, mit dem Rücken zur Wand.
 * Zuerst die Seite der Klinke, denn das Blatt schwingt von ihm weg. Reine Rechnung, tests/dread.kopie.test.ts.
 */
export function tuerPlaetze(t: { axis: 'x' | 'z'; at: number; plane: number; width: number }, hinge: 'min' | 'max', von: Vec): Platz[] {
  const x = t.axis === 'x', hier = (x ? von.z : von.x) > t.plane ? 1 : -1, klinke = hinge === 'min' ? 1 : -1;
  return [klinke, -klinke].map((s) => {
    const u = t.at + s * (t.width / 2 + 0.42), v = t.plane + hier * 0.5;
    // Sie steht mit dem Gesicht in den Raum: Ihre linke Hand zeigt entlang der Wand, je nach Achse und Seite nach + oder -.
    const links = x ? hier : -hier;
    return { ...(x ? { x: u, z: v } : { x: v, z: u }), rot: x ? (hier > 0 ? 0 : 180) : hier * 90, seite: (-s === links ? 1 : -1) as 1 | -1 };
  });
}

/** Werte der Auftritte in Metern und Sekunden. */
export const KOPIE_REGEL = {
  augen: { weit: 6, offen: 1.7, nah: 4.6, zu: 0.5 },
  gang: { verzug: 0.32, dreh: 0.9, tempo: 1.05, weg: 3.4 },
  tuer: { dunkel: 0.55, geduld: 40, folgt: 1.3 },
};

export function createKopie(env: KopieEnv) {
  const { ctx } = env, player = ctx.player;
  let run: Run | null = null;
  let room: string | null = null;
  let built = false;
  let blinks = ctx.sensors.camera.blinkCount, blinked = false;

  const world = () => env.stage()?.world ?? null;
  const here = () => { const w = world(); return w?.currentRoom ? w.room(w.currentRoom) ?? null : null; };
  const forward = (): Vec => ({ x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) });
  const dist = (p: Vec): number => Math.hypot(p.x - player.position.x, p.z - player.position.z);
  const deg = THREE.MathUtils.radToDeg;
  const facing = (p: Vec): number => deg(Math.atan2(player.position.x - p.x, player.position.z - p.z));
  const vec = (p: Vec, y: number): THREE.Vector3 => new THREE.Vector3(p.x, (room ? world()?.room(room)?.def.y ?? 0 : 0) + y, p.z);
  const api = (): Api | undefined => world()?.prop(KOPIE)?.api as unknown as Api | undefined;
  const glitch = (s: number, d: number): void => env.stage()?.style?.fx?.glitch(env.soft() ? s * 0.4 : s, d);
  const steps = (from: Vec, dir: Vec, n: number): void => { for (let i = 0; i < n; i++) env.later(0.12 + i * 0.36, () => env.sound('barefoot_step', vec({ x: from.x + dir.x * i * 0.6, z: from.z + dir.z * i * 0.6 }, 0.1), 0.9 - i * 0.12)); };

  const put = (p: Vec, rot: number, pose: string): boolean => {
    const w = world(), r = here();
    if (!w || !r || r.def.stairs) return false;
    const at = { x: p.x - r.def.x, z: p.z - r.def.z, rot };
    if (built && room === r.id && r.extraProps.some((q) => q.id === KOPIE)) w.changeProp(KOPIE, { ...at, hidden: false }, 'now');
    else { w.removeProp(KOPIE); w.spawnProp(r.id, { id: KOPIE, type: 'rohling', ...at, params: { solid: false, color: 'paper' } }); built = true; }
    room = r.id;
    api()?.setGang?.('gehen');
    api()?.setPose?.(pose);
    return true;
  };
  const end = (): void => { run = null; if (built) world()?.removeProp(KOPIE); built = false; };

  const eye = new THREE.Vector3();
  const clear = (p: Vec, y = here()?.def.y ?? 0): boolean => {
    const boxes = world()?.colliders() ?? [];
    player.eyePosition(eye);
    return clearLine(eye, { x: p.x, y: y + 1.65, z: p.z }, boxes) || clearLine(eye, { x: p.x, y: y + 1.1, z: p.z }, boxes);
  };
  const sees = (p: Vec, cone = 0.72): boolean => {
    const c = ctx.sensors.camera, f = forward(), d = dist(p) || 1;
    if (c.faceVisible && (c.eyesClosed || c.lookingAway)) return false;
    return !!world()?.isPropOnScreen(KOPIE) && ((p.x - player.position.x) * f.x + (p.z - player.position.z) * f.z) / d > cone && clear(p);
  };
  const big = (): boolean => { const r = here(); return !!r && !r.def.stairs && !r.def.open && r.def.w * r.def.d > 20; };
  /** Freier Platz außer Sicht, von dem aus nichts im Weg steht, möglichst nah an der gewünschten Entfernung. */
  const spot = (want: number, min: number): Vec | null => {
    const r = here(); if (!r || r.def.stairs || r.def.open) return null;
    let best: Vec | null = null, off = Infinity;
    for (let x = r.def.x + 0.7; x <= r.def.x + r.def.w - 0.7; x += 0.7) for (let z = r.def.z + 0.7; z <= r.def.z + r.def.d - 0.7; z += 0.7) {
      const p = { x, z }, o = Math.abs(dist(p) - want);
      if (o < off && dist(p) > min && !env.spotOnScreen(x, z) && env.spotFree(x, z) && clear(p)) { off = o; best = p; }
    }
    return best;
  };

  // ---------------------------------------------------------------- Sie sieht
  const fern = (): Vec | null => (env.isDark() && env.torchOn() ? spot(8, KOPIE_REGEL.augen.weit) : null);
  const augen = (): boolean => {
    const p = fern(), R = KOPIE_REGEL.augen;
    if (!p || !put(p, facing(p), 'gerade')) return false;
    let age = 0, seen = 0, away = 0, zu = 0;
    run = {
      id: 'kopie_augen',
      update(dt) {
        age += dt;
        const visible = sees(p, 0.8);
        if (visible) { seen += dt; away = 0; } else away += dt;
        // Offen und ganz ruhig, solange niemand sie bemerkt. Der Aufruf ohne Lautstärke hält nur die Lider oben.
        if (!zu) api()?.lippen?.(null, 0, 0);
        api()?.setLeuchten?.(!zu && env.torchOn());
        if (!seen) { if (age > 45) end(); return; }
        if (!zu && (seen > R.offen || dist(p) < R.nah || (seen > 0.4 && blinked))) { zu = 0.001; api()?.setFace?.('zu'); }
        if (zu) zu += dt;
        if (zu > R.zu && (away > 0.25 || dist(p) < R.nah || zu > 5)) {
          if (visible) { env.dark(0.2); env.sound('flicker', undefined, 0.35); }
          end(); steps(p, { x: 0, z: 0 }, 2);
        } else if (away > 6) end();
      },
    };
    return true;
  };

  // ---------------------------------------------------------------- Sie geht wie du
  const gang = (): boolean => {
    const p = spot(5.5, 4.2), r = here(), R = KOPIE_REGEL.gang;
    if (!p || !r || !put(p, facing(p), 'gerade')) return false;
    const pos = { ...p }, past: { t: number; vx: number; vz: number; crouch: boolean; roll: number }[] = [];
    let t = 0, seen = 0, away = 0, still = 0, walked = 0, tritt = 0, acc = 0, dx = 0, dz = 0;
    // Der wirkliche Weg, nicht die Geschwindigkeit: Wer gegen die Wand läuft, bewegt sich nicht.
    let was: Vec = { x: player.position.x, z: player.position.z };
    /** Losgelöst: Zeit seitdem, und wohin sie geht. */
    let los = 0, weg = 0, rot = 0, dir: Vec = { x: 0, z: 0 }, blickt = 0;
    /** Die freie Richtung, die am weitesten vom Spieler wegführt. */
    const fort = (): Vec => {
      const d = dist(pos) || 1, a = Math.atan2(pos.x - player.position.x, pos.z - player.position.z);
      let best = { x: (pos.x - player.position.x) / d, z: (pos.z - player.position.z) / d }, weit = -1;
      for (const k of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
        const v = { x: Math.sin(a + k), z: Math.cos(a + k) };
        let n = 0; while (n < R.weg && env.spotFree(pos.x + v.x * (n + 0.3), pos.z + v.z * (n + 0.3), r.id, 0.35)) n += 0.3;
        if (n - Math.abs(k) * 0.8 > weit) { weit = n - Math.abs(k) * 0.8; best = v; }
      }
      return best;
    };
    run = {
      id: 'kopie_gang',
      update(dt) {
        t += dt;
        const visible = sees(pos);
        if (!seen && !visible) { if (t > 40) end(); return; }
        if (!seen) { env.duck(0.6, 2.5); was = { x: player.position.x, z: player.position.z }; }
        seen += dt;
        away = visible ? 0 : away + dt;
        if (away > 1.4) { end(); return; }
        if (los) {
          los += dt;
          if (blickt) {
            // Über die Schulter zurück. Das hat sie nicht von dir.
            if ((blickt += dt) > (env.soft() ? 1.8 : 1.25)) { env.dark(0.3); glitch(0.35, 0.12); end(); }
            return;
          }
          if ((acc += dt) < 1 / 20) return;
          const h = acc; acc = 0;
          rot += (((deg(Math.atan2(dir.x, dir.z)) - rot + 540) % 360) - 180) * Math.min(1, h * 5);
          if (los < R.dreh) { put(pos, rot, 'gerade'); return; }
          const go = R.tempo * h, frei = env.spotFree(pos.x + dir.x * (go + 0.3), pos.z + dir.z * (go + 0.3), r.id, 0.35);
          if (frei && weg < R.weg) {
            pos.x += dir.x * go; pos.z += dir.z * go; weg += go;
            if ((tritt += go) > 0.6) { tritt = 0; env.sound('barefoot_step', vec(pos, 0.1), 1); }
            put(pos, rot, 'gerade');
            return;
          }
          blickt = 0.001;
          api()?.setPose?.('gerade'); api()?.lookAt?.(player.position.x, player.position.z, 95, 0, 12); api()?.setFace?.('offen');
          return;
        }
        const cam = ctx.sensors.camera;
        past.push({ t, vx: (player.position.x - was.x) / Math.max(dt, 1e-3), vz: (player.position.z - was.z) / Math.max(dt, 1e-3), crouch: player.isCrouching, roll: cam.faceVisible ? deg(cam.head.roll) : 0 });
        was = { x: player.position.x, z: player.position.z };
        while (past.length > 1 && past[1].t < t - R.verzug) past.shift();
        const m = past[0], d = dist(pos) || 1;
        // Wie im Spiegel: Wer auf sie zugeht, dem kommt sie entgegen.
        const nx = (pos.x - player.position.x) / d, nz = (pos.z - player.position.z) / d, k = 2 * (m.vx * nx + m.vz * nz);
        dx += (m.vx - k * nx) * dt; dz += (m.vz - k * nz) * dt;
        still = player.isMoving || m.crouch ? 0 : still + dt;
        if ((seen > 9 && walked > 1) || (still > 2.6 && walked > 0.8) || seen > 14 || d < 2.1) {
          // Das hast du nicht getan.
          los = 0.001; acc = 0; tritt = 0; dir = fort(); rot = facing(pos);
          api()?.releaseHead?.();
          env.sound('barefoot_step', vec(pos, 0.1), 1.1); env.duck(0.5, 2.5);
          return;
        }
        if ((acc += dt) < 1 / 15) return;
        acc = 0;
        // An Möbeln und Wänden rutscht sie entlang, statt stehen zu bleiben.
        [dx, dz] = [[dx, dz], [dx, 0], [0, dz]].find(([a, b]) => Math.hypot(a, b) > 0.012 && env.spotFree(pos.x + a, pos.z + b, r.id, 0.4)) ?? [0, 0];
        const move = Math.hypot(dx, dz);
        if (move > 0) { pos.x += dx; pos.z += dz; walked += move; if ((tritt += move) > 0.6) { tritt = 0; env.sound('barefoot_step', vec(pos, 0.1), 0.9); } }
        dx = dz = 0;
        put(pos, facing(pos), m.crouch ? 'kauern' : 'gerade');
        if (Math.abs(m.roll) > 4) api()?.lookAt?.(player.position.x, player.position.z, 85, 0, -m.roll); else api()?.releaseHead?.();
      },
    };
    return true;
  };

  // ---------------------------------------------------------------- Sie spricht wie du
  const worte = (): boolean => {
    const p = spot(5.5, 3);
    if (!p || !put(p, facing(p), 'gerade')) return false;
    const pos = { ...p }, rules = new Nachsprecher();
    let age = 0, seen = false, unseen = 0;
    const talk = (fresh: boolean): void => {
      const length = env.ownVoice(vec(pos, 1.6), fresh);
      if (!length) env.sound('whisper', vec(pos, 1.6), 1.2);
      rules.talks(length || 1.6);
    };
    run = {
      id: 'kopie_worte',
      update(dt) {
        age += dt;
        const visible = sees(pos);
        if (!seen) {
          if (!visible) { if (age > 45) end(); return; }
          seen = true; env.duck(0.7, 3);
        }
        unseen = visible ? 0 : unseen + dt;
        if (unseen > 8 || dist(pos) > 12) { end(); return; }
        // Die Lippen gehen nur, solange die Stimme läuft. Es ist die des Spielers.
        const l = ctx.services.tryGet('audio')?.echoLips?.();
        if (rules.talking) api()?.lippen?.(null, l ? l.u : (age * 0.35) % 1, l ? l.pegel : 0.75);
        const s = rules.update(dt, { speaking: ctx.sensors.mic.speaking || ctx.sensors.mic.screaming, distance: dist(pos) });
        if (s === 'prompt') talk(false);
        else if (s === 'repeat') {
          const d = dist(pos) || 1, k = NACHSPRECHER.step / d;
          pos.x += (player.position.x - pos.x) * k; pos.z += (player.position.z - pos.z) * k;
          put(pos, facing(pos), dist(pos) < 2.8 ? 'greifen' : 'gerade');
          env.sound('barefoot_step', vec(pos, 0.1), 1.2);
          talk(true);
        } else if (s === 'reach') { env.shock(0.8); env.dark(0.6); player.shake(env.soft() ? 0.01 : 0.04, 0.3); glitch(0.6, 0.2); end(); }
        else if (s === 'gone') { env.dark(0.2); glitch(0.3, 0.12); env.duck(0.6, 1.6); end(); }
      },
    };
    return true;
  };

  // ---------------------------------------------------------------- Sie hält dir die Tür auf
  const portal = (): { door: Door; p: Platz } | null => {
    // Nur die Tür, durch die man ohnehin muss: Sie schickt niemanden in die Irre, sie weiß, wohin man will.
    const w = env.wegpunkt();
    if (!w) return null;
    for (const door of env.doorsAhead()) if (Math.hypot(door.center.x - w.x, door.center.z - w.z) < 1) for (const p of tuerPlaetze(door.place, door.opts.hinge ?? 'min', player.position)) {
      if (dist(p) > 2.4 && env.spotFree(p.x, p.z, undefined, 0.3) && clear(p)) return { door, p };
    }
    return null;
  };
  const tuer = (): boolean => {
    const o = portal(), R = KOPIE_REGEL.tuer;
    if (!o || !env.isDark() || !env.torchOn()) return false;
    const { door, p } = o, von = here()?.id ?? null;
    let t = 0, da = false, seen = 0, away = 0;
    room = von;
    env.sound('flicker', undefined, 0.5); env.dark(R.dunkel); env.duck(0.75, 5);
    env.later(0.15, () => { door.open('script'); env.sound('door_creak', door.center.clone(), 0.9); });
    run = {
      id: 'kopie_tuer',
      update(dt) {
        t += dt;
        if (!da) {
          if (t < 0.2) return;
          // Halb dem Spieler zugewandt, halb der Tür
          const zu = ((facing(p) - p.rot + 540) % 360) - 180;
          da = put(p, p.rot + THREE.MathUtils.clamp(zu * 0.35, -25, 25), 'gerade');
          if (!da) { end(); return; }
          // Der Arm an der Türseite zeigt hinaus.
          api()?.setGeste?.(p.seite > 0 ? 'bitte2' : 'bitte');
        }
        const now = here()?.id ?? null;
        if (now !== von) {
          // Durch: Sie schließt hinter einem ab, wie man es zu Hause tut. Und dann geht sie nach.
          const durch = door.rooms.includes(now ?? ''), c = door.center.clone();
          end();
          if (!durch) return;
          door.close(); env.sound('door_creak', c, 0.7);
          const f = { x: player.position.x - c.x, z: player.position.z - c.z }, l = Math.hypot(f.x, f.z) || 1;
          room = now;
          env.later(R.folgt, () => steps({ x: c.x, z: c.z }, { x: f.x / l, z: f.z / l }, 4));
          return;
        }
        if (sees(p, 0.6)) { seen += dt; away = 0; } else away += dt;
        if (away > 4 && seen > 0) { end(); door.close(); env.sound('door_creak', door.center.clone(), 0.8); } else if (t > R.geduld || dist(p) > 12) end();
      },
    };
    return true;
  };

  const START: Record<KopieId, () => boolean> = { kopie_augen: augen, kopie_gang: gang, kopie_worte: worte, kopie_tuer: tuer };
  const CAN: Record<KopieId, () => boolean> = {
    kopie_augen: () => !!fern(), kopie_gang: () => big() && !!spot(5.5, 4.2), kopie_worte: () => big() && !!spot(5.5, 3),
    kopie_tuer: () => env.isDark() && env.torchOn() && !!portal(),
  };

  return {
    get active(): KopieId | null { return run?.id ?? null; },
    can: (id: KopieId): boolean => !run && CAN[id](),
    start: (id: KopieId): boolean => !run && START[id](),
    stop(): void { if (run || built) end(); },
    where: (): { room: string | null; x: number; z: number } | null => { const p = run && built ? world()?.prop(KOPIE) : null; return p ? { room, x: p.group.position.x, z: p.group.position.z } : null; },
    update(dt: number): void {
      blinked = ctx.sensors.camera.blinkCount !== blinks; blinks = ctx.sensors.camera.blinkCount;
      // Aus dem Raum gegangen: Sie bleibt nicht zurück. Nur wer durch ihre Tür geht, hört noch etwas von ihr.
      if (run && run.id !== 'kopie_tuer' && room && here()?.id !== room) end();
      run?.update(dt);
    },
  };
}
