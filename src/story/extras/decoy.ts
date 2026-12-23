/**
 * act3.decoy, „Köder“: Im Sonnengang geht der Lauscher, blind, nur Ohren. Der Spieler spricht einen Satz auf Morgenroths
 * Diktiergerät und legt es aus. Wie laut er gesprochen hat, bestimmt, wie weit das Band lockt. Die Stimmkabine schluckt jeden Ton:
 * Steht der Lauscher darin und sind beide Türen zu, ist er gefangen. Alles, was der Spieler selbst tut, hört er auch.
 */
import * as THREE from 'three';
import { rulesFor } from '@core';
import type { WorldStage } from '../../dread';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { stepTowards } from './erase';
import { T } from './text';
import { aside, sfx, shock, situation } from './util';

export type Room = 'sonnengang' | 'regie' | 'stimmkabine_1';
export interface Spot { x: number; z: number }
/** Türen im Dreieck aus Gang, Regie und Kabine: Mitte der Öffnung und die Stelle eine Schrittlänge dahinter. */
export const WAYS: { door: string; rooms: [Room, Room]; at: Spot; into: Record<string, Spot> }[] = [
  { door: 'tuer_regie', rooms: ['sonnengang', 'regie'], at: { x: 2.7, z: -2.6 }, into: { sonnengang: { x: 3.4, z: -2.6 }, regie: { x: 2.0, z: -2.6 } } },
  { door: 'tuer_kabine_1', rooms: ['sonnengang', 'stimmkabine_1'], at: { x: 2.7, z: -7.0 }, into: { sonnengang: { x: 3.4, z: -7.0 }, stimmkabine_1: { x: 2.0, z: -7.0 } } },
  { door: 'tuer_kabine_regie', rooms: ['stimmkabine_1', 'regie'], at: { x: 2.0, z: -4.8 }, into: { stimmkabine_1: { x: 2.0, z: -5.5 }, regie: { x: 2.0, z: -4.1 } } },
];
export const TRAP: Room = 'stimmkabine_1';
const CELL_DOORS = ['tuer_kabine_1', 'tuer_kabine_regie'];

/** So viel weiter reicht das Band jedes Mal, wenn er es nicht gehört hat (m). Sonst käme er zu einem geflüsterten Satz nie. */
export const NEARER = 0.7;
/** Hörweite in Metern. `band` gilt je nachdem, wie laut der Satz war. */
export const REACH = { walk: 1.7, crouch: 0.8, run: 7, whisper: 3, speech: 8, shout: 16, door: 3.5, flash: 9 } as const;
export const BAND = { whisper: 5, speech: 9, shout: 15 } as const;
export type Loud = keyof typeof BAND;

const STEP = 0.55, EVERY = 0.65, WAIT_S = 9, TOUCH = 0.95;
/** Runde ohne Geräusch: im hinteren Teil des Gangs auf und ab. */
export const PATROL: Spot[] = [{ x: 4.3, z: -11.5 }, { x: 4.3, z: -15.5 }];

/** Horchen: ab welchem Abstand (m), Zeit zum Erstarren, wie lange er lauscht, ab wann er einen verloren hat, und Ruhe danach. */
export const PROBE = { near: 1.5, grace: 0.9, seconds: 3.4, lost: 2.6, calm: 6 } as const;

const dist = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Der Wendepunkt seiner Runde, der weiter weg liegt: Er dreht dem Spieler den Rücken zu. */
const farther = (at: Spot, leg: number): number => { const [a, b] = PATROL.map((p) => dist(p, at)); return Math.abs(a - b) < 0.5 ? 1 - leg : a > b ? 0 : 1; };

/** Der Weg durch offene Türen, als Liste der Türen. null: versperrt. */
export function route(from: Room, to: Room, open: (door: string) => boolean): string[] | null {
  if (from === to) return [];
  const queue: { room: Room; path: string[] }[] = [{ room: from, path: [] }], seen = new Set<Room>([from]);
  while (queue.length) {
    const { room, path } = queue.shift()!;
    for (const w of WAYS) {
      if (!w.rooms.includes(room) || !open(w.door)) continue;
      const next = w.rooms[0] === room ? w.rooms[1] : w.rooms[0];
      if (seen.has(next)) continue;
      if (next === to) return [...path, w.door];
      seen.add(next); queue.push({ room: next, path: [...path, w.door] });
    }
  }
  return null;
}

export class Listener {
  at: Spot = { ...PATROL[0] };
  room: Room = 'sonnengang';
  /** Nach jeder Berührung hört er den Spieler etwas schlechter, damit niemand hier festhängt. Das Band hört er so gut wie vorher. */
  deaf = 1;
  private goal: { room: Room; at: Spot } | null = null;
  private waiting = 0;
  private leg = 0;
  private acc = 0;
  private tape = false;
  /** Er steht vor jemandem, den er spürt, aber nicht hört: Sekunden seit Beginn, -1 sonst. */
  private probing = -1;
  private calm = 0;
  constructor(private open: (door: string) => boolean) {}

  get hunting(): boolean { return this.goal !== null; }

  /** Ein Geräusch. true, wenn er es gehört hat und einen Weg dorthin kennt. */
  hear(room: Room, at: Spot, reach: number, tape = false): boolean {
    const path = route(this.room, room, this.open);
    if (!path || dist(this.at, at) > reach * (tape ? 1 : this.deaf)) return false;
    this.goal = { room, at: { ...at } };
    this.waiting = WAIT_S;
    this.tape = tape;
    return true;
  }

  get listening(): boolean { return this.probing >= 0; }
  /**
   * Der Spieler ist im selben Raum, `d` Meter weit. Kommt der Lauscher ihm nah, fasst er nicht zu, sondern beugt sich vor und horcht.
   * Wer dann ein paar Sekunden keinen Laut macht (`loud`: gehen, rennen, reden, Türen), an dem geht er vorbei. Schleichen ist kein Laut.
   */
  sense(dt: number, d: number, loud: boolean, mercy = 1): 'start' | 'touch' | 'past' | null {
    this.calm = Math.max(0, this.calm - dt);
    if (this.probing < 0) {
      if (d < TOUCH && loud) return 'touch';
      if (this.calm > 0 || d > (this.tape && this.goal ? TOUCH : PROBE.near)) return null;
      this.probing = 0;
      return 'start';
    }
    this.probing += dt;
    if (d > PROBE.lost) { this.probing = -1; return null; }
    if (loud && this.probing > PROBE.grace * mercy) { this.probing = -1; return 'touch'; }
    if (this.probing < PROBE.seconds) return null;
    this.probing = -1; this.calm = PROBE.calm;
    if (!this.tape) { this.goal = null; this.leg = this.room === 'sonnengang' ? farther(this.at, this.leg) : this.leg; }
    return 'past';
  }

  home(): void { this.probing = -1; this.calm = 0; this.at = { ...PATROL[1] }; this.room = 'sonnengang'; this.goal = null; this.waiting = 0; }

  /** Ein Bild weiter. true, wenn er einen Schritt gemacht hat. */
  update(dt: number): boolean {
    if (this.listening) return false;
    if ((this.acc += dt) < (this.goal || this.calm > 0 ? EVERY : EVERY * 1.8)) return false;
    const passed = this.acc;
    this.acc = 0;
    if (this.goal && this.room === this.goal.room && dist(this.at, this.goal.at) < 0.75) {
      if ((this.waiting -= passed) <= 0) this.goal = null;
      return false;
    }
    const to = this.goal ?? { room: 'sonnengang' as Room, at: PATROL[this.leg] };
    const path = route(this.room, to.room, this.open);
    if (!path) { this.goal = null; return false; } // jemand hat die Tür zugemacht
    if (!path.length) {
      if (!this.goal && dist(this.at, to.at) < 0.3) { this.leg = 1 - this.leg; return false; }
      this.at = stepTowards(this.at, to.at, STEP, this.goal ? 0.6 : 0);
      return true;
    }
    const way = WAYS.find((w) => w.door === path[0])!;
    if (dist(this.at, way.at) < 0.75) {
      this.room = way.rooms[0] === this.room ? way.rooms[1] : way.rooms[0];
      this.at = { ...way.into[this.room] };
    } else this.at = stepTowards(this.at, way.into[this.room], STEP, 0);
    return true;
  }
}

const DEVICE = 'diktiergeraet', FIGURE = 'lauscher';
const START_S = 5, REPEAT_S = 6.5;

type Stage = WorldStage & { world: { spawnProp(room: string, def: unknown): unknown; removeProp(id: string): void } };

function putDevice(s: Script, room: string, x: number, z: number, y = 0): void {
  const w = (s.ctx.services.get('worldStage') as Stage).world, r = w.room(room)?.def;
  if (!r) return;
  w.removeProp(DEVICE);
  w.spawnProp(room, { id: DEVICE, type: 'diktiergeraet', x: x - r.x, z: z - r.z, y });
}

/** Beim Laden eines Spielstands startet der Abschnitt zweimal kurz hintereinander. Nur der letzte Lauf darf am Ende aufräumen, sonst fehlt das Diktiergerät. */
let runs = 0;

export const decoy = scene('act3.decoy', 'act3', { spawn: 'light', next: 'act3.plan', checkpoint: true, decay: 0.81 }, async (s) => {
  const { ctx } = s;
  const stage = ctx.services.tryGet('worldStage') as Stage | undefined;
  const mic = ctx.sensors.mic, clips = ctx.services.get('clips'), ui = ctx.services.get('ui');
  if (!stage || !s.obj('zone.control')) { await s.say('A3_KOE_01'); s.next(); return; }
  const world = stage.world, run = ++runs, mercy = rulesFor(ctx.settings.difficulty).mercy;
  const isOpen = (id: string): boolean => (world.door(id)?.openness ?? 1) > 0.15;
  const enemy = new Listener(isOpen);
  const me = (): Room | null => { const r = world.currentRoom; return r === 'sonnengang' || r === 'regie' || r === 'stimmkabine_1' ? r : null; };

  let active = true, talking = false, caught = 0, loud: Loud = 'speech';
  let device: { room: Room; at: Spot; next: number } | null = null, unheard = 0;
  let playing: { stop(): void; setVolume(v: number): void } | null = null, playUntil = 0;
  const last = { x: ctx.player.position.x, z: ctx.player.position.z, step: 0 };
  let loudAt = -9;
  const noise = (reach: number): void => { if (reach !== REACH.crouch) loudAt = ctx.time.now; const room = me(), p = ctx.player.position; if (active && room && enemy.hear(room, p, reach)) { ears(p); warn(); } };
  /** Die Trichter klappen dorthin, wo es herkam. */
  const ears = (at: Spot): void => s.cue(`prop.call:${FIGURE}`, { fn: 'horche', args: [at.x, at.z, 1.2] });
  let warned = -99;
  const warn = (): void => { if (ctx.time.now - warned > 12 && enemy.at && dist(enemy.at, ctx.player.position) < 9) { warned = ctx.time.now; s.sub('SUB_81'); } };
  /** Er sieht nichts, also dreht er sich auch nicht zum Spieler, sondern dorthin, wohin er geht. */
  let from: Spot = { ...enemy.at }, heading = 0;
  const show = (): void => {
    if (dist(from, enemy.at) > 0.05) heading = THREE.MathUtils.radToDeg(Math.atan2(enemy.at.x - from.x, enemy.at.z - from.z));
    from = { ...enemy.at };
    s.cue(`actor.place:${FIGURE}`, { room: enemy.room, wx: enemy.at.x, wz: enemy.at.z, rot: heading, params: { wer: 'lauscher' } });
  };

  /** Band abspielen: für den Spieler je nach Abstand und Türen lauter oder leiser. */
  const runTape = (): void => {
    if (!device) return;
    const p = ctx.player.position, path = route(me() ?? 'sonnengang', device.room, isOpen);
    const volume = Math.min(1, 1.4 / (1 + dist(p, device.at) / 2.5)) * (path ? 1 : 0.15);
    playing = clips.play('KOEDER', { effect: 'tape', volume });
    if (!playing) sfx(s, 'whisper', DEVICE, volume * 1.4);
    playUntil = ctx.time.now + (clips.getAudio('KOEDER')?.duration ?? 2) + 0.4;
    if (enemy.hear(device.room, device.at, BAND[loud] + unheard * NEARER, true)) { unheard = 0; ears(device.at); }
    else if (route(enemy.room, device.room, isOpen)) unheard++;
  };

  const offs = [
    ctx.bus.on('photo:shot', () => noise(REACH.flash)),
    ctx.bus.on('world:door', (e) => { if ((e as { by?: string }).by === 'player') noise(REACH.door); }),
  ];
  const stop = s.every((dt) => {
    if (!active) return;
    // Was der Spieler tut
    const p = ctx.player.position, moved = dist(p, last);
    if (moved > 1.5) { last.x = p.x; last.z = p.z; } // versetzt, nicht gegangen
    else if ((last.step += dt) > 0.4) {
      const speed = moved / last.step;
      if (speed > 0.25) noise(ctx.player.isCrouching ? REACH.crouch : speed > 2.7 ? REACH.run : REACH.walk);
      last.x = p.x; last.z = p.z; last.step = 0;
    }
    // Lautsprecher und Band sollen über die Boxen nicht als Stimme des Spielers zählen
    const own = ctx.services.get('audio').voiceBusy?.() !== true && ctx.time.now > playUntil;
    const v = mic.voiceClass;
    if (own && (v === 'whisper' || v === 'speech' || v === 'shout')) noise(REACH[v]);
    if (device && ctx.time.now >= device.next) { device.next = ctx.time.now + REPEAT_S; runTape(); }

    if (enemy.update(dt)) { show(); sfx(s, 'barefoot_step', FIGURE, 0.95); }
    if (talking) return;
    const felt = enemy.sense(dt, me() === enemy.room ? dist(p, enemy.at) : Infinity, ctx.time.now - loudAt < 0.2, mercy);
    if (felt === 'start') {
      // Kein Schlag: Alles wird still, und er ist ganz nah.
      ears(p);
      s.cue(`prop.call:${FIGURE}`, { fn: 'lookAt', args: [p.x, p.z, 85, 0, 16] });
      ctx.services.get('audio').duck?.(0.85, PROBE.seconds);
      sfx(s, 'breath', FIGURE, 1.4);
      s.sub('SUB_81');
    } else if (felt === 'past') { s.cue(`prop.call:${FIGURE}`, { fn: 'setHead', args: [0, 0, 0] }); sfx(s, 'creak', FIGURE, 0.6); }
    if (felt === 'touch') {
      caught++;
      ctx.completeness.give('give.reached', 5);
      shock(s, 'lauscher', 0.9);
      enemy.deaf = Math.max(0.4, enemy.deaf * 0.75);
      enemy.home();
      show();
      if (caught === 1) aside(s, 'A3_KOE_K1');
    }
  });

  try {
    for (const d of ['tuer_regie', ...CELL_DOORS]) s.cue(`door.unlock:${d}`);
    s.cue('room.lights:regie', { on: true });
    putDevice(s, 'regie', 0.2, -2.95, 0.5);
    show();
    await situation(s, 'koeder', async () => {
      active = false; // solange Juna erklärt, bleibt er stehen
      s.brief('decoy');
      await s.say('A3_KOE_01');
      await s.say('A3_KOE_02');
      active = true;
      await s.interact(DEVICE, tr('Mitnehmen'), { goal: T('ZIEL_KOE_1'), rule: 'decoy', hint: T('ZIEL_KOE_1H') });
      sfx(s, 'pickup');
      world.removeProp(DEVICE);
      active = false; talking = true;
      await s.say('A3_KOE_03');

      // Der Satz. Die lauteste Stelle zählt.
      let peak = 0;
      const rank: Record<string, number> = { whisper: 1, speech: 2, shout: 3 };
      const listen = s.every(() => { peak = Math.max(peak, rank[mic.voiceClass] ?? 0); });
      try { await s.takeVoice('KOEDER', () => s.speech(1.2, 25, undefined, T('ZIEL_KOE_2')), 'A3_KOE_03R'); } finally { listen(); }
      loud = peak === 1 ? 'whisper' : peak === 3 ? 'shout' : 'speech';
      sfx(s, 'tape_stop');
      ui.notice(T(loud === 'whisper' ? 'A3_KOE_L1' : loud === 'speech' ? 'A3_KOE_L2' : 'A3_KOE_L3'), 'info');
      await s.say('A3_KOE_04');
      active = true; talking = false;

      const key = ctx.input.label('drop');
      let goal = 0, state = '';
      const say = (id: string, vars: Record<string, string | number>, o: { target?: string; kind: 'go' | 'do' }): void => {
        const now = `${id}${JSON.stringify(vars)}`; // jedes Ziel hat seinen eigenen Text, also auch seinen eigenen Wegweiser
        if (now === state) return;
        state = now;
        goal = s.goal(T(id, vars), { ...o, rule: 'decoy', hint: T(`${id}H`) });
      };
      let pick: (() => void) | null = null, inside = false;
      const lay = (): void => {
        const p = ctx.player.position, f = ctx.player.forward(), room = me();
        if (!room) { ui.notice(T('A3_KOE_L4'), 'warn'); return; }
        const r = world.room(room)!.def, m = 0.35;
        const at = { x: THREE.MathUtils.clamp(p.x + f.x * 0.5, r.x + m, r.x + r.w - m), z: THREE.MathUtils.clamp(p.z + f.z * 0.5, r.z + m, r.z + r.d - m) };
        putDevice(s, room, at.x, at.z);
        s.cue(`prop.call:${DEVICE}`, { fn: 'run', args: [true] });
        sfx(s, 'tape_play', DEVICE);
        device = { room, at, next: ctx.time.now + START_S };
        const object = s.obj(DEVICE);
        if (object) pick = ctx.interaction.add({ id: `${s.phaseId}:band`, object, prompt: tr('Mitnehmen'), onInteract: take });
      };
      const take = (): void => { pick?.(); pick = null; device = null; playing?.stop(); playUntil = 0; world.removeProp(DEVICE); sfx(s, 'pickup'); };
      const shut = (): number => CELL_DOORS.filter((d) => !isOpen(d) && world.door(d)?.getState().angle === 0).length;
      try {
        await s.until(() => {
          if (!device) {
            say('ZIEL_KOE_3', { taste: key }, { kind: 'do', target: 'zone.booth1' });
            if (ctx.input.wasPressed('drop')) lay();
            return false;
          }
          const there = enemy.room === TRAP;
          if (there && !inside && device.room === TRAP) aside(s, 'A3_KOE_05');
          inside = there;
          const n = shut();
          if (there && me() !== TRAP && n === 2) return true;
          if (device.room !== TRAP) say('ZIEL_KOE_7', {}, { kind: 'do', target: DEVICE });
          else if (!there) say('ZIEL_KOE_4', {}, { kind: 'do' });
          else say('ZIEL_KOE_5', { n }, { kind: 'do' });
          return false;
        });
      } finally { (pick as (() => void) | null)?.(); s.clearGoal(goal); }
      active = false;
      for (const d of CELL_DOORS) s.cue(`door.lock:${d}`);
      sfx(s, 'door_slam', 'tuer_kabine_1', 0.8);
      await s.wait(1);
      await s.say('A3_KOE_06');

      // Erst das Band. Dann dieselbe Stimme noch einmal, und das Band steht.
      runTape();
      await s.wait(3.4);
      s.cue(`prop.call:${DEVICE}`, { fn: 'run', args: [false] });
      sfx(s, 'tape_stop', DEVICE);
      await s.wait(1.6);
      enemy.at = { x: 0.4, z: -5.6 };
      show();
      if (!clips.play('KOEDER', { effect: 'echo', volume: 0.55 })) sfx(s, 'whisper', FIGURE, 1);
      s.sub('SUB_82');
      shock(s, 'lauscher_spricht', 0.45);
      await s.wait(2.4);
      await s.say('A3_KOE_07');
    });
    if (!caught) { ctx.completeness.erase(4); ui.notice(T('A3_KOE_L5'), 'info'); }
    await s.reach('zone.hall', { fallbackWait: 1, goal: T('ZIEL_KOE_6') });
  } finally {
    active = false;
    stop();
    for (const off of offs) off();
    (playing as { stop(): void } | null)?.stop();
    if (run === runs) {
      s.cue(`actor.hide:${FIGURE}`);
      world.removeProp(DEVICE);
    }
  }
  s.next();
});
