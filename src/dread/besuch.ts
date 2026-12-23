/**
 * Besuch: Erscheinungen, die auf etwas antworten, das der Spieler schon kennt oder gerade tut.
 *
 *  - gast:         Akt 1. Ein gewöhnlicher Gast steht hinten im Raum und winkt. Sieht man weg, ist er gegangen.
 *  - gast_leer:    derselbe Mann ab Akt 2, mit demselben Winken. Jedes Mal steht er näher.
 *  - nachsprecher: wiederholt mit der eigenen Stimme, was man sagt, und kommt mit jedem Satz näher (nachsprecher.ts)
 *  - versammlung:  Die Lampe setzt aus. Danach stehen sie im Halbkreis im Licht. Noch einmal, und sie sind näher.
 *  - lockvogel:    Vorn geht langsam eine Tür auf, dahinter ist niemand. Hinter dem Spieler schon.
 *
 * Immer nur eines zugleich, Regeln und Aufruf wie bei wesen.ts.
 */
import * as THREE from 'three';
import type { Door } from '../world/interact/Door';
import { clearLine } from './sicht';
import { bogen, Nachsprecher, NACHSPRECHER } from './nachsprecher';
import type { WesenEnv } from './wesen';

export type BesuchId = 'gast' | 'gast_leer' | 'nachsprecher' | 'versammlung' | 'lockvogel';
const ID = 'dread_besuch';
const KREIS = 5;

type Vec = { x: number; z: number };
type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;
interface Run { id: BesuchId; update(dt: number): void }

export interface BesuchEnv extends WesenEnv {
  /** Türen vor dem Spieler, die er sieht und die sich öffnen lassen. */
  doorsAhead(): Door[];
  /** Spielt das eben Gesagte (`fresh`) oder etwas Älteres aus dem Arbeitsspeicher ab. Liefert die Dauer, 0 ohne Aufnahme. */
  ownVoice(at: THREE.Vector3, fresh: boolean): number;
}

export function createBesuch(env: BesuchEnv) {
  const { ctx } = env, player = ctx.player;
  let run: Run | null = null;
  let room: string | null = null;
  const placed = new Set<string>();

  const world = () => env.stage()?.world ?? null;
  const here = () => { const w = world(); return w?.currentRoom ? w.room(w.currentRoom) ?? null : null; };
  const forward = (): Vec => ({ x: -Math.sin(player.yaw), z: -Math.cos(player.yaw) });
  const dist = (p: Vec): number => Math.hypot(p.x - player.position.x, p.z - player.position.z);
  const facing = (p: Vec): number => THREE.MathUtils.radToDeg(Math.atan2(player.position.x - p.x, player.position.z - p.z));
  const vec = (p: Vec, y: number): THREE.Vector3 => new THREE.Vector3(p.x, (room ? world()?.room(room)?.def.y ?? 0 : 0) + y, p.z);
  const api = (id = ID): Api | undefined => world()?.prop(id)?.api as unknown as Api | undefined;
  const glitch = (s: number, d: number): void => env.stage()?.style?.fx?.glitch(env.soft() ? s * 0.4 : s, d);
  const breathBehind = (gain = 1.1): void => { const f = forward(); env.sound('breath', new THREE.Vector3(player.position.x - f.x * 0.45, player.position.y + 1.5, player.position.z - f.z * 0.45), gain); };

  const put = (p: Vec, pose: string, id = ID, params: Record<string, unknown> = {}): boolean => {
    const w = world(), r = here();
    if (!w || !r || r.def.stairs) return false;
    const at = { x: p.x - r.def.x, z: p.z - r.def.z, rot: facing(p) };
    if (placed.has(id) && r.extraProps.some((q) => q.id === id)) w.changeProp(id, { ...at, hidden: false }, 'now');
    else { w.removeProp(id); w.spawnProp(r.id, { id, type: 'rohling', ...at, params: { solid: false, ...params } }); placed.add(id); }
    room = r.id;
    api(id)?.setPose?.(pose);
    return true;
  };
  /** Anders als bei wesen.ts wird immer ganz abgebaut: Jeder Besuch sieht anders aus, und fünf Körper sollen nicht liegen bleiben. */
  const end = (): void => { run = null; for (const id of placed) world()?.removeProp(id); placed.clear(); };

  const eye = new THREE.Vector3();
  const clear = (p: Vec, y = here()?.def.y ?? 0): boolean => {
    const boxes = world()?.colliders() ?? [];
    player.eyePosition(eye);
    return clearLine(eye, { x: p.x, y: y + 1.65, z: p.z }, boxes) || clearLine(eye, { x: p.x, y: y + 1.1, z: p.z }, boxes);
  };
  const sees = (p: Vec, cone = 0.75): boolean => {
    const c = ctx.sensors.camera, f = forward(), d = dist(p) || 1;
    if (c.faceVisible && (c.eyesClosed || c.lookingAway)) return false;
    return !!world()?.isPropOnScreen(ID) && ((p.x - player.position.x) * f.x + (p.z - player.position.z) * f.z) / d > cone && clear(p);
  };
  const big = (): boolean => { const r = here(); return !!r && !r.def.stairs && !r.def.open && r.def.w * r.def.d > 20; };

  // ---------------------------------------------------------------- Der Gast
  /** Akt 1: nichts daran ist unheimlich, außer dass er danach fort ist. */
  const gast = (): boolean => {
    const p = nearest(5.5);
    if (!p || !put(p, 'locker', ID, { wer: 'herr' })) return false;
    let age = 0, seen = 0, away = 0;
    run = {
      id: 'gast',
      update(dt) {
        age += dt;
        if (sees(p)) {
          if (seen < 0.4 && seen + dt >= 0.4) { api()?.setGeste?.('gruss'); ctx.flags.set('gast_gesehen', true); }
          seen += dt; away = 0;
        } else away += dt;
        // Niemand steht ihm je gegenüber: Das Licht zuckt, und der Platz ist leer.
        if (dist(p) < 2) { env.dark(0.12); end(); return; }
        if (!world()?.isPropOnScreen(ID) && ((seen > 0.4 && away > 1.2) || age > 60)) end();
      },
    };
    return true;
  };

  const gastLeer = (): boolean => {
    // In Akt 4 steht er immer nah, auch wenn er sich in Akt 2 nicht zeigen konnte.
    const times = Math.max(Number(ctx.flags.get('gast_mal', 0)), env.act() >= 4 ? 1 : 0);
    const p = nearest(env.soft() ? 5 : [7, 5, 3.6][times] ?? 3);
    if (!p || !put(p, 'gerade', ID, { wer: 'herr' })) return false;
    let at = p, age = 0, seen = 0, stage = 0;
    run = {
      id: 'gast_leer',
      update(dt) {
        age += dt;
        if (!seen && !sees(at)) { if (age > 45) end(); return; }
        if (!seen) { env.duck(0.7, 3.5); env.sound('sub_boom', undefined, 0.3); ctx.flags.inc('gast_mal'); }
        const before = seen;
        seen += dt;
        // Er wartet einen Moment, dann hebt er die Hand. Genau wie damals.
        if (before < 0.6 && seen >= 0.6) { api()?.setGeste?.('gruss'); api()?.setFace?.('offen'); }
        if (stage === 0 && seen > 2.6) {
          stage = 1; seen = 1;
          const f = { x: (at.x - player.position.x) / (dist(at) || 1), z: (at.z - player.position.z) / (dist(at) || 1) };
          const near = { x: player.position.x + f.x * 1.7, z: player.position.z + f.z * 1.7 };
          env.dark(0.35);
          // Ab dem zweiten Mal ist er nach dem Dunkel nicht fort.
          if (times < 1 || env.soft() || dist(at) < 2.4 || !env.spotFree(near.x, near.z) || !clear(near)) { glitch(0.35, 0.12); end(); env.later(1.5, () => breathBehind(0.9)); return; }
          at = near;
          put(at, 'gerade');
          api()?.setGeste?.('gruss');
          env.later(0.35, () => env.shock(0.6));
        } else if (stage === 1 && seen > 2.1) { env.dark(0.4); glitch(0.5, 0.15); end(); }
      },
    };
    return true;
  };
  /** Freier Platz außer Sicht, möglichst nah an der gewünschten Entfernung. */
  const nearest = (want: number): Vec | null => {
    const r = here(); if (!r || r.def.stairs) return null;
    let best: Vec | null = null, off = 3;
    for (let x = r.def.x + 0.7; x <= r.def.x + r.def.w - 0.7; x += 0.7) for (let z = r.def.z + 0.7; z <= r.def.z + r.def.d - 0.7; z += 0.7) {
      const o = Math.abs(dist({ x, z }) - want);
      if (o < off && dist({ x, z }) > 2.6 && !env.spotOnScreen(x, z) && env.spotFree(x, z) && clear({ x, z })) { off = o; best = { x, z }; }
    }
    return best;
  };

  // ---------------------------------------------------------------- Der Nachsprecher
  const nachsprecher = (): boolean => {
    const p = nearest(5.5);
    if (!p || !put(p, 'schief')) return false;
    const pos = { ...p }, rules = new Nachsprecher();
    let age = 0, seen = false, unseen = 0, mouth = false;
    const talk = (fresh: boolean): void => {
      const length = env.ownVoice(vec(pos, 1.6), fresh);
      if (!length) env.sound('whisper', vec(pos, 1.6), 1.2);
      rules.talks(length || 1.6);
    };
    run = {
      id: 'nachsprecher',
      update(dt) {
        age += dt;
        const visible = sees(pos);
        if (!seen) {
          if (!visible) { if (age > 45) end(); return; }
          seen = true; env.duck(0.7, 3); env.sound('sub_boom', undefined, 0.3);
        }
        unseen = visible ? 0 : unseen + dt;
        if (unseen > 8 || dist(pos) > 12) { end(); return; }
        // Die Lippen gehen nur, solange die Stimme läuft. Es ist die des Spielers.
        if (rules.talking && !mouth) { mouth = true; api()?.setFace?.('offen'); }
        const l = ctx.services.tryGet('audio')?.echoLips?.();
        if (rules.talking) api()?.lippen?.(null, l ? l.u : (age * 0.35) % 1, l ? l.pegel : 0.75);
        const s = rules.update(dt, { speaking: ctx.sensors.mic.speaking || ctx.sensors.mic.screaming, distance: dist(pos) });
        if (s === 'prompt') talk(false);
        else if (s === 'repeat') {
          const d = dist(pos) || 1, k = NACHSPRECHER.step / d;
          pos.x += (player.position.x - pos.x) * k; pos.z += (player.position.z - pos.z) * k;
          put(pos, dist(pos) < 2.8 ? 'greifen' : 'schief');
          api()?.lookAt?.(player.position.x, player.position.z, 85, 0, 16);
          env.sound('barefoot_step', vec(pos, 0.1), 1.2);
          talk(true);
        } else if (s === 'reach') { env.shock(0.8); env.dark(0.6); player.shake(env.soft() ? 0.01 : 0.04, 0.3); glitch(0.6, 0.2); end(); }
        else if (s === 'gone') { env.dark(0.2); glitch(0.3, 0.12); env.duck(0.6, 1.6); end(); }
      },
    };
    return true;
  };

  // ---------------------------------------------------------------- Die Versammlung
  /** Freie Plätze im Bogen vor dem Spieler, die er auch wirklich sieht. */
  const seats = (): Vec[] => {
    for (const radius of env.soft() ? [5.5, 4.6] : [4.6, 5.4, 3.8, 3.2]) {
      const list = bogen(player.position, player.yaw, radius, KREIS + 4, 13).filter((q) => env.spotFree(q.x, q.z) && clear(q))
        .filter((q, i, all) => all.slice(0, i).every((o) => Math.hypot(o.x - q.x, o.z - q.z) > 0.9)).slice(0, KREIS);
      if (list.length >= 3) return list;
    }
    return [];
  };
  const versammlung = (): boolean => {
    if (!env.isDark() || !env.torchOn() || seats().length < 3) return false;
    const poses = ['gerade', 'schief', 'haengend', 'gerade', 'blick'];
    let t = 0, step = 0, next = 0, list: Vec[] = [];
    const show = (i: number, pose: string): void => { put(list[i], pose, `${ID}_${i}`); api(`${ID}_${i}`)?.lookAt?.(player.position.x, player.position.z, 85, 0, i % 2 ? 14 : -10); };
    env.sound('flicker', undefined, 0.8);
    env.dark(1.7);
    env.duck(0.85, 5);
    env.later(0.3, () => env.sound('power_down', undefined, 0.6));
    run = {
      id: 'versammlung',
      update(dt) {
        t += dt;
        if (step === 0 && t > 0.4) {
          // Einer je Bild und erst im Dunkeln, damit nichts ruckelt.
          if (!list.length) list = seats();
          if (next < list.length) { show(next, poses[next]); if (next % 2) env.sound('barefoot_step', vec(list[next], 0.1), 0.9); next++; }
          else if (!list.length) { end(); return; }
        }
        if (step === 0 && t > 1.7) { step = 1; env.sound('sub_boom', undefined, 0.6); }
        else if (step === 1 && t > 3.1) {
          step = 2; env.dark(0.7); env.sound('flicker', undefined, 0.8);
          if (env.soft()) { end(); return; }
          // Alle zugleich ein Stück nach vorn. Wer keinen Platz hat, bleibt stehen.
          const f = player.position;
          list = list.map((q) => { const d = dist(q) || 1, n = { x: f.x + ((q.x - f.x) / d) * 2.1, z: f.z + ((q.z - f.z) / d) * 2.1 }; return env.spotFree(n.x, n.z) && clear(n) ? n : q; });
          list.forEach((q, i) => { show(i, i % 2 ? 'greifen' : 'packen'); api(`${ID}_${i}`)?.setFace?.('offen'); env.later(0.1 * i, () => env.sound('barefoot_step', vec(q, 0.1), 1.2)); });
        } else if (step === 2 && t > 3.78) { step = 3; env.shock(0.75); }
        else if (step === 3 && t > 4.5) { env.dark(0.9); env.sound('power_down', undefined, 0.5); end(); env.later(0.9, () => env.sound('power_up', undefined, 0.5)); env.later(2.2, () => breathBehind(1)); }
      },
    };
    return true;
  };

  // ---------------------------------------------------------------- Der Lockvogel
  const behind = (): Vec | null => {
    const f = forward();
    for (const k of env.soft() ? [3, 2.6] : [1.5, 1.8, 2.2]) { const p = { x: player.position.x - f.x * k, z: player.position.z - f.z * k }; if (env.spotFree(p.x, p.z)) return p; }
    return null;
  };
  const lockvogel = (): boolean => {
    const doors = env.doorsAhead(), door = doors[Math.floor(Math.random() * doors.length)];
    if (!door) return false;
    let t = 0, p: Vec | null = null, stood = 0;
    room = here()?.id ?? null;
    env.duck(0.6, 5);
    door.open('script', 0.4);
    env.sound('door_creak', door.center.clone(), 1);
    run = {
      id: 'lockvogel',
      update(dt) {
        t += dt;
        if (!p) {
          if (t > 2.4 && (p = behind()) && put(p, 'packen')) { api()?.setFace?.(env.soft() ? 'offen' : 'schrei'); breathBehind(1.25); }
          else if (t > 5) { door.close(); end(); }
          return;
        }
        stood += dt;
        if (sees(p, 0.6)) {
          if (dist(p) < 4) env.shock(0.8);
          const done = env.soft() ? 0.8 : 0.4;
          let left = done;
          run = { id: 'lockvogel', update: (d) => { if ((left -= d) > 0) return; env.dark(0.35); glitch(0.6, 0.2); door.close(); end(); } };
        } else if (stood > 7 || dist(p) > 5) {
          // Nicht umgedreht: Die Tür vorn schlägt zu. Mehr erfährt er nie.
          end(); door.close(); env.sound('door_slam', door.center.clone(), 0.9);
        }
      },
    };
    return true;
  };

  const START: Record<BesuchId, () => boolean> = { gast, gast_leer: gastLeer, nachsprecher, versammlung, lockvogel };
  const CAN: Record<BesuchId, () => boolean> = {
    gast: () => big() && !ctx.flags.get('gast_gesehen') && !!nearest(5.5),
    gast_leer: () => big() && Number(ctx.flags.get('gast_mal', 0)) < 4 && !!nearest(5),
    nachsprecher: () => big() && !!nearest(5.5),
    versammlung: () => env.isDark() && env.torchOn() && big() && seats().length >= 3,
    lockvogel: () => env.doorsAhead().length > 0 && !!behind(),
  };

  return {
    get active(): BesuchId | null { return run?.id ?? null; },
    can: (id: BesuchId): boolean => !run && CAN[id](),
    start: (id: BesuchId): boolean => !run && START[id](),
    stop(): void { if (run || placed.size) end(); },
    where: (): { room: string | null; x: number; z: number } | null => { const p = run ? [...placed][0] && world()?.prop([...placed][0]) : null; return p ? { room, x: p.group.position.x, z: p.group.position.z } : null; },
    update(dt: number): void {
      // Aus dem Raum gegangen: Sie bleiben nicht zurück.
      if (run && room && here()?.id !== room) end();
      run?.update(dt);
    },
  };
}
