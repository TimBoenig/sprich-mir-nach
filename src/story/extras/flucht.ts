/**
 * Flucht (docs/story.md, Abschnitt 25): Etwas läuft dem Spieler auf seiner eigenen Spur nach, durch jede Tür. Wer rennt, entkommt.
 * Wer stehen bleibt oder geht, wird eingeholt. Wer sich umsieht, zeigt ihm, wo er ist, dann wird es schneller. Eine Tür, die der
 * Spieler hinter sich zumacht, hält es ein paar Sekunden auf. Hinter dem Spieler geht das Licht aus.
 */
import * as THREE from 'three';
import { rulesFor } from '@core';
import type { WorldStage } from '../../dread';
import type { Script, StoryGoal } from '../script';
import { aside, move, sfx, shock, situation } from './util';

interface Vec { x: number; z: number }
const len = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Meter je Sekunde nach Abstand auf der Spur. Der Spieler geht 1,9 und rennt 3,4. */
export const PACE = { far: 3.7, middle: 2.9, near: 2.4, look: 1.1 };
const CRUMB = 0.35, TOUCH = 0.85, REST = 2.4;
export type Step = 'move' | 'wait' | 'door' | 'open' | 'touch';

/** Reine Logik: Spur des Spielers, Ort des Verfolgers darauf. */
export class Verfolger {
  readonly pos: Vec;
  private ahead: Vec[];
  private walked: Vec[];
  private rest: number;
  /** Restzeit an der Tür. -1: keine im Weg, 0: gerade geöffnet, bis zum nächsten Punkt der Spur nicht noch einmal prüfen. */
  private doorFor = -1;
  constructor(start: Vec, player: Vec, headStart: number, private doorSeconds = 2.2, private pace = 1) {
    this.pos = { ...start };
    this.ahead = [{ ...player }];
    this.walked = [{ ...start }];
    this.rest = headStart;
  }
  /** Weg auf der Spur bis zum Spieler. */
  gap(player: Vec): number {
    let sum = 0, at: Vec = this.pos;
    for (const c of this.ahead) { sum += len(at, c); at = c; }
    return sum + len(at, player);
  }
  /** Ort `meters` hinter dem Verfolger, für alle, die ihm nachlaufen. */
  behind(meters: number): Vec {
    let at: Vec = this.pos, left = meters;
    for (let i = this.walked.length - 1; i >= 0; i--) {
      const d = len(at, this.walked[i]);
      if (d >= left) { const k = d ? left / d : 0; return { x: at.x + (this.walked[i].x - at.x) * k, z: at.z + (this.walked[i].z - at.z) * k }; }
      left -= d; at = this.walked[i];
    }
    return at;
  }
  update(dt: number, o: { player: Vec; looking: boolean; closed(a: Vec, b: Vec): boolean }): Step {
    const last = this.ahead[this.ahead.length - 1] ?? this.pos;
    if (len(last, o.player) > CRUMB) this.ahead.push({ ...o.player });
    if (this.rest > 0) { this.rest -= dt; return 'wait'; }
    if (this.doorFor > 0) {
      this.doorFor = Math.max(0, this.doorFor - dt);
      return this.doorFor > 0 ? 'wait' : 'open';
    }
    const gap = this.gap(o.player);
    let left = ((gap > 6 ? PACE.far : gap > 3 ? PACE.middle : PACE.near) + (o.looking ? PACE.look : 0)) * this.pace * dt;
    while (left > 0) {
      const next = this.ahead[0] ?? o.player, d = len(this.pos, next);
      if (this.doorFor < 0 && o.closed(this.pos, next)) { this.doorFor = this.doorSeconds; return 'door'; }
      const k = d > left ? left / d : 1;
      this.pos.x += (next.x - this.pos.x) * k; this.pos.z += (next.z - this.pos.z) * k;
      left -= Math.max(d * k, 1e-3);
      if (k < 1) break;
      this.doorFor = -1;
      if (!this.ahead.length) break;
      this.walked.push(this.ahead.shift()!);
      if (this.walked.length > 80) this.walked.shift();
    }
    if (len(this.pos, o.player) > TOUCH || gap > TOUCH * 2) return 'move';
    this.fallBack(5);
    return 'touch';
  }
  /** Nach einer Berührung lässt es kurz los und steht ein Stück weiter hinten auf der Spur. */
  private fallBack(meters: number): void {
    let left = meters;
    while (left > 0 && this.walked.length) {
      const c = this.walked.pop()!;
      left -= len(this.pos, c);
      this.ahead.unshift({ x: this.pos.x, z: this.pos.z });
      this.pos.x = c.x; this.pos.z = c.z;
    }
    this.rest = REST;
  }
}

export interface Flucht {
  id: string;
  /** Wo es losläuft, Raum und Ort darin. */
  start: { room: string; x: number; z: number };
  /** Vorsprung in Sekunden. */
  headStart: number;
  /** Wie viele mitlaufen. */
  crowd?: number;
  params?: Record<string, unknown>;
  /** Räume auf dem Weg: hell, bis der Spieler sie verlassen hat. */
  rooms: string[];
  /** Türen auf dem Weg, die offen stehen. */
  doors: string[];
  goal: string;
  target: string;
  hint?: string;
  /** Junas Satz, sobald sich der Spieler das erste Mal umsieht. */
  lookLine?: string;
  /** Wird alle paar Sekunden von hinten gesprochen. */
  call?: string;
  onTouch?: () => void;
}

/** Läuft, bis der Spieler `target` erreicht. Rückgabe: wie oft er berührt wurde. */
export async function flee(s: Script, o: Flucht): Promise<number> {
  const { ctx } = s, player = ctx.player;
  const world = (ctx.services.tryGet('worldStage') as WorldStage | undefined)?.world;
  const from = world?.room(o.start.room)?.def;
  const goal: Omit<StoryGoal, 'id' | 'text' | 'clear'> = { kind: 'go', target: o.target, rule: 'flee', hint: o.hint };
  if (!world || !from || !s.obj(o.target)) { await s.reach(o.target, { fallbackWait: 2, goal: o.goal }); return 0; }
  const names = Array.from({ length: o.crowd ?? 1 }, (_, i) => `flucht_${o.id}_${i}`);
  const v = new Verfolger({ x: from.x + o.start.x, z: from.z + o.start.z }, player.position, o.headStart, undefined, rulesFor(ctx.settings.difficulty).chase);
  const rooms = names.map(() => o.start.room);
  const f = new THREE.Vector3();
  let touches = 0, tick = 0, n = 0, here = world.roomAt(player.position.x, player.position.z), warned = false, call = 3, looked = 0;

  const place = (i: number, at: Vec, near: boolean): void => {
    const room = world.roomAt(at.x, at.z) ?? rooms[i];
    rooms[i] = room;
    s.cue(`actor.place:${names[i]}`, { room, wx: at.x, wz: at.z, face: true, params: { scale: 0.95 + (i % 3) * 0.04, ...o.params } });
    move(s, names[i], 'setPose', near ? 'packen' : (n + i) % 2 ? 'schritt' : 'schritt2');
    move(s, names[i], 'lookAt', player.position.x, player.position.z, 85, 0, (n + i) % 2 ? 12 : -12);
  };
  const doorBetween = (a: Vec, b: Vec) => world.doors().find((d) => {
    const x = d.place.axis === 'x', p0 = (x ? a.z : a.x) - d.place.plane, p1 = (x ? b.z : b.x) - d.place.plane;
    return d.enabled && Math.sign(p0) !== Math.sign(p1) && Math.abs(p0 - p1) < 1.5 && Math.abs((x ? b.x : b.z) - d.place.at) < d.place.width / 2 + 0.3;
  });
  let door: ReturnType<typeof doorBetween>;

  for (const r of o.rooms) s.cue(`room.lights:${r}`, { on: true });
  for (const d of o.doors) s.cue(`door.open:${d}`);
  ctx.bus.emit('horror:event' as never, { type: 'mechanic', id: 'flucht', state: 'started' } as never);
  names.forEach((_, i) => place(i, v.pos, false));

  const stop = s.every((dt) => {
    // Hinter dem Spieler wird es dunkel.
    const room = world.roomAt(player.position.x, player.position.z);
    if (room && room !== here) {
      if (here && o.rooms.includes(here)) { s.cue(`room.lights:${here}`, { on: false }); sfx(s, 'power_down', undefined, 0.35); }
      here = room;
    }
    player.forward(f);
    const dx = v.pos.x - player.position.x, dz = v.pos.z - player.position.z, d = Math.hypot(dx, dz) || 1;
    const looking = (f.x * dx + f.z * dz) / (Math.hypot(f.x, f.z) || 1) / d > 0.6 && !ctx.sensors.camera.eyesClosed;
    looked = looking ? looked + dt : 0;
    if (looked > 0.35 && !warned && o.lookLine) { warned = true; aside(s, o.lookLine); }
    const step = v.update(dt, { player: player.position, looking: looked > 0.35, closed: (a, b) => { door = doorBetween(a, b); return !!door && door.openness < 0.4; } });
    if (step === 'door') { sfx(s, 'door_slam', door?.center.clone(), 0.9); return; }
    if (step === 'open') { door?.unlock(); door?.open('script'); sfx(s, 'door_slam', door?.center.clone(), 1.1); return; }
    if (step === 'touch') {
      touches++;
      shock(s, `flucht_${o.id}`, 0.95);
      player.shake(ctx.settings.softShocks ? 0.01 : 0.05, 0.5);
      ctx.completeness.give('give.reached', 5);
      o.onTouch?.();
    }
    // Ruckende Bilder wie auf dem Band
    if ((tick += dt) < 0.11) return;
    tick = 0; n++;
    if (step === 'wait') return;
    names.forEach((_, i) => place(i, i ? v.behind(i * 0.95) : v.pos, i === 0 && d < 2.4));
    if (n % 3 === 0) sfx(s, 'barefoot_step', new THREE.Vector3(v.pos.x, player.position.y + 0.1, v.pos.z), 1.2);
    if (o.call && (call -= 0.33) < 0) { call = 9; aside(s, o.call); }
  });
  try {
    await situation(s, `flucht_${o.id}`, () => s.task(o.goal, () => s.until(() => s.near(o.target)), goal));
  } finally {
    stop();
    for (const name of names) s.cue(`actor.hide:${name}`);
    ctx.bus.emit('horror:event' as never, { type: 'mechanic', id: 'flucht', state: 'passed' } as never);
  }
  return touches;
}
