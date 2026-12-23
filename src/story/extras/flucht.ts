/**
 * Flucht (docs/story.md, Abschnitt 25): zwei Verfolgungen mit zwei verschiedenen Regeln.
 *
 *  - `Publikum` (act3.show): Die Leute aus dem Saal laufen dem Spieler auf seiner Spur nach, schneller als er geht. Aber sie sind
 *    Publikum: Sagt er laut etwas, bleiben sie stehen und müssen es nachsprechen. Jedes Mal hält das kürzer. Türen drücken sie schnell auf.
 *  - `Aufnahme` (act4.corridor): Die Kopie läuft nicht hinterher, sie spielt ihn ab. Sie ist immer dort, wo er vor ein paar Sekunden war,
 *    rennt, wo er gerannt ist, und steht, wo er gestanden hat. Das Band läuft etwas schneller als er, noch schneller, solange er nur
 *    geht, und am schnellsten, wenn er sich umsieht. Geschlossene Türen halten es an.
 *
 * Eine Berührung kostet und wirft den Verfolger zurück. Wer zu oft berührt wird, ist gefangen: Das Band spult an den Anfang der Flucht
 * zurück, ohne Menü und ohne dass jemand etwas noch einmal erklärt. Hinter dem Spieler geht das Licht aus.
 */
import * as THREE from 'three';
import { rulesFor } from '@core';
import type { WorldStage } from '../../dread';
import { tr } from '../../i18n/lang';
import type { Script, StoryGoal } from '../script';
import { aside, move, sfx, shock, situation } from './util';

export interface Vec { x: number; z: number }
const len = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Publikum: Meter je Sekunde nach Abstand auf der Spur. Der Spieler geht 1,9 bis 2,1 und rennt 3,4. */
export const PACE = { far: 3.7, middle: 2.9, near: 2.4 };
/** Nachsprechen: Sekunden beim ersten Mal, Faktor je weiterem Mal, Mindestdauer und Pause, bis sie wieder zuhören. */
export const CHOR = { first: 3, less: 0.75, least: 1, pause: 3.5 };
/** Aufnahme: So viel schneller als der Spieler läuft das Band, Zuschläge, solange er nicht rennt (unter 2,6 m/s) und beim Umsehen, und ab welchem Rückstand (s) es aufholt. */
export const BAND = { extra: 0.15, walk: 0.2, look: 0.5, far: 6.5, catchUp: 1.6 };
/** So oft muss man gegen eine klemmende Tür stoßen, und von wie weit weg (m). */
export const JAM = { hits: 3, reach: 1.7 };
const CRUMB = 0.35, TOUCH = 0.85, REST = 2.4;
export type Step = 'move' | 'wait' | 'door' | 'open' | 'touch';
export interface Lage { player: Vec; looking: boolean; closed(a: Vec, b: Vec): boolean }

export interface Jaeger {
  readonly pos: Vec;
  /** Weg auf der Spur bis zum Spieler. */
  gap(player: Vec): number;
  /** Ort `meters` hinter dem Verfolger, für alle, die ihm nachlaufen. */
  behind(meters: number): Vec;
  update(dt: number, o: Lage): Step;
}

/** Reine Logik: Spur des Spielers, Ort des Publikums darauf. */
export class Publikum implements Jaeger {
  readonly pos: Vec;
  private ahead: Vec[];
  private walked: Vec[];
  private rest: number;
  /** Restzeit an der Tür. -1: keine im Weg, 0: gerade geöffnet, bis zum nächsten Punkt der Spur nicht noch einmal prüfen. */
  private doorFor = -1;
  private talk = 0;
  private deaf = 0;
  private times = 0;
  constructor(start: Vec, player: Vec, headStart: number, private doorSeconds = 1.2, private pace = 1) {
    this.pos = { ...start };
    this.ahead = [{ ...player }];
    this.walked = [{ ...start }];
    this.rest = headStart;
  }
  gap(player: Vec): number {
    let sum = 0, at: Vec = this.pos;
    for (const c of this.ahead) { sum += len(at, c); at = c; }
    return sum + len(at, player);
  }
  behind(meters: number): Vec {
    let at: Vec = this.pos, left = meters;
    for (let i = this.walked.length - 1; i >= 0; i--) {
      const d = len(at, this.walked[i]);
      if (d >= left) { const k = d ? left / d : 0; return { x: at.x + (this.walked[i].x - at.x) * k, z: at.z + (this.walked[i].z - at.z) * k }; }
      left -= d; at = this.walked[i];
    }
    return at;
  }
  get speaking(): boolean { return this.talk > 0; }
  /** Der Spieler hat laut etwas gesagt. Rückgabe: wie lange sie es nachsprechen, 0: Sie hören gerade nicht zu. */
  repeat(mercy = 1): number {
    if (this.talk > 0 || this.deaf > 0) return 0;
    this.talk = Math.max(CHOR.least, CHOR.first * CHOR.less ** this.times++) * mercy;
    this.deaf = this.talk + CHOR.pause;
    return this.talk;
  }
  update(dt: number, o: Lage): Step {
    const last = this.ahead[this.ahead.length - 1] ?? this.pos;
    if (len(last, o.player) > CRUMB) this.ahead.push({ ...o.player });
    this.deaf = Math.max(0, this.deaf - dt);
    if (this.talk > 0) { this.talk -= dt; return 'wait'; }
    if (this.rest > 0) { this.rest -= dt; return 'wait'; }
    if (this.doorFor > 0) {
      this.doorFor = Math.max(0, this.doorFor - dt);
      return this.doorFor > 0 ? 'wait' : 'open';
    }
    const gap = this.gap(o.player);
    let left = (gap > 6 ? PACE.far : gap > 3 ? PACE.middle : PACE.near) * this.pace * dt;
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
  /** Nach einer Berührung lassen sie kurz los und stehen ein Stück weiter hinten auf der Spur. */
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

interface Bild extends Vec { t: number }

/** Reine Logik: ein Band vom Weg des Spielers, das mit Rückstand abläuft. */
export class Aufnahme implements Jaeger {
  readonly pos: Vec;
  private band: Bild[];
  private now = 0;
  private head: number;
  private rest = 0;
  private doorFor = -1;
  /** Tempo des Spielers (m/s), geglättet. */
  private speed = 3;
  /** `lead`: Vorsprung in Sekunden. Davor liegt auf dem Band noch der Weg von `start` zum Spieler. */
  constructor(start: Vec, player: Vec, lead: number, private doorSeconds = 2.4, private pace = 1) {
    this.pos = { ...start };
    const way = len(start, player) / 2.1;
    this.band = [{ ...start, t: -way }, { ...player, t: 0 }];
    this.head = -way - Math.max(0, lead);
  }
  /** Rückstand des Bands in Sekunden. */
  get lag(): number { return this.now - this.head; }
  gap(player: Vec): number {
    let sum = 0, at: Vec = this.pos;
    for (const b of this.band) if (b.t > this.head) { sum += len(at, b); at = b; }
    return sum + len(at, player);
  }
  behind(meters: number): Vec {
    let at: Vec = this.pos, left = meters;
    for (let i = this.band.length - 1; i >= 0; i--) {
      const b = this.band[i];
      if (b.t > this.head) continue;
      const d = len(at, b);
      if (d >= left) return { x: at.x + ((b.x - at.x) * left) / (d || 1), z: at.z + ((b.z - at.z) * left) / (d || 1) };
      left -= d; at = b;
    }
    return { x: at.x, z: at.z };
  }
  private at(t: number): Vec {
    const b = this.band;
    if (t <= b[0].t) return { x: b[0].x, z: b[0].z };
    for (let i = 1; i < b.length; i++) if (b[i].t >= t) {
      const k = (t - b[i - 1].t) / (b[i].t - b[i - 1].t || 1);
      return { x: b[i - 1].x + (b[i].x - b[i - 1].x) * k, z: b[i - 1].z + (b[i].z - b[i - 1].z) * k };
    }
    const l = b[b.length - 1];
    return { x: l.x, z: l.z };
  }
  update(dt: number, o: Lage): Step {
    this.now += dt;
    const from = this.band[this.band.length - 1];
    if (dt > 0) this.speed += (Math.min(4, len(from, o.player) / dt) - this.speed) * Math.min(1, dt * 3);
    this.band.push({ x: o.player.x, z: o.player.z, t: this.now });
    while (this.band.length > 2 && this.band[1].t < this.head - 12) this.band.shift();
    if (this.rest > 0) { this.rest -= dt; return 'wait'; }
    if (this.doorFor > 0) {
      this.doorFor = Math.max(0, this.doorFor - dt);
      return this.doorFor > 0 ? 'wait' : 'open';
    }
    const speed = this.lag > BAND.far ? BAND.catchUp : 1 + (BAND.extra + (this.speed < 2.6 ? BAND.walk : 0)) * this.pace * this.pace + (o.looking ? BAND.look : 0);
    const next = Math.min(this.now, this.head + speed * dt), to = this.at(next);
    if (this.doorFor < 0 && o.closed(this.pos, to)) { this.doorFor = this.doorSeconds; return 'door'; }
    if (this.doorFor === 0 && !o.closed(this.pos, to)) this.doorFor = -1;
    const still = len(this.pos, to) < 1e-4;
    this.head = next;
    this.pos.x = to.x; this.pos.z = to.z;
    if (len(this.pos, o.player) <= TOUCH && this.gap(o.player) <= TOUCH * 2) { this.spool(3); return 'touch'; }
    return still ? 'wait' : 'move';
  }
  /** Das Band springt zurück: Danach ist sie wieder `seconds` hinter dem Spieler. */
  private spool(seconds: number): void {
    // Wo der Spieler nur stand, wird das Band gekürzt. Sonst wäre der Verfolger nach dem Zurückspulen immer noch am selben Ort.
    const here = this.band[this.band.length - 1];
    while (this.band.length > 2 && len(this.band[this.band.length - 2], here) < 0.3) here.t = this.band.splice(-2, 1)[0].t;
    this.now = here.t;
    this.head = Math.max(this.band[0].t, this.now - seconds);
    const p = this.at(this.head);
    this.pos.x = p.x; this.pos.z = p.z;
    this.rest = 1.8;
  }
}

export interface Flucht {
  id: string;
  art: 'publikum' | 'aufnahme';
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
  /** Türen auf dem Weg, die zu sind, aber nicht abgeschlossen: Der Spieler muss sie im Laufen öffnen. */
  shut?: string[];
  /** Eine Tür auf dem Weg, die klemmt: Erst nach `JAM` Stößen (E) geht sie auf. Der Verfolger kommt währenddessen näher. */
  jam?: string;
  goal: string;
  target: string;
  hint?: string;
  /** Junas Satz, sobald sich der Spieler das erste Mal umsieht. */
  lookLine?: string;
  /** Wird alle paar Sekunden von hinten gesprochen. */
  call?: string;
  onTouch?: () => void;
}

/** So viel kostet eine Berührung. Nach der vierten nur noch wenig: Üben soll nicht direkt in Ende B führen. */
export const touchCost = (n: number): number => (n <= 4 ? 5 : 1);

/** Läuft, bis der Spieler `target` erreicht. Rückgabe: wie oft er berührt wurde. */
export async function flee(s: Script, o: Flucht): Promise<number> {
  const { ctx } = s, player = ctx.player;
  const world = (ctx.services.tryGet('worldStage') as WorldStage | undefined)?.world;
  const from = world?.room(o.start.room)?.def;
  const goal: Omit<StoryGoal, 'id' | 'text' | 'clear'> = { kind: 'go', target: o.target, hint: o.hint, ...(o.art === 'publikum' ? { rule: 'crowd' } : { rule: 'flee' }) };
  if (!world || !from || !s.obj(o.target)) { await s.reach(o.target, { fallbackWait: 2, goal: o.goal }); return 0; }
  const rules = rulesFor(ctx.settings.difficulty);
  const names = Array.from({ length: o.crowd ?? 1 }, (_, i) => `flucht_${o.id}_${i}`);
  const home = { at: player.position.clone(), yaw: player.yaw };
  const rooms = names.map(() => o.start.room);
  const f = new THREE.Vector3();
  let round = 0, touches = 0, held = 0, tick = 0, n = 0, warned = false, call = 3, looked = 0, voiced = 0, done = false, spooling = false;
  let here: string | null = null, hits = 0;
  let offJam: (() => void) | null = null;
  let v: Jaeger;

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

  /** Auf Anfang: alle Türen offen, alle Lampen an, der Verfolger am Start. Nach jedem Zurückspulen etwas milder. */
  const begin = (): void => {
    const pace = rules.chase * Math.max(0.8, 1 - round * 0.06), at = { x: from.x + o.start.x, z: from.z + o.start.z };
    v = o.art === 'publikum' ? new Publikum(at, player.position, o.headStart, undefined, pace) : new Aufnahme(at, player.position, o.headStart, undefined, pace);
    held = 0; tick = 0; looked = 0; voiced = 0;
    here = world.roomAt(player.position.x, player.position.z);
    names.forEach((_, i) => { rooms[i] = o.start.room; });
    for (const r of o.rooms) s.cue(`room.lights:${r}`, { on: true });
    for (const d of o.doors) s.cue(`door.open:${d}`);
    for (const d of o.shut ?? []) { world.door(d)?.close({ force: true }); s.cue(`door.unlock:${d}`); }
    const jam = o.jam ? world.door(o.jam) : undefined;
    offJam?.(); offJam = null; hits = 0;
    if (jam) {
      jam.close({ force: true }); jam.lock();
      offJam = ctx.interaction.add({ id: `${s.phaseId}:klemmt`, object: jam.object, prompt: tr('Sie klemmt! Aufstoßen'), onInteract: () => { /* zählt in chase: auch wer nur davorsteht, stößt */ } });
    }
    // Nebeneinander, nicht ineinander: Erst unterwegs laufen sie hintereinander.
    names.forEach((_, i) => place(i, { x: v.pos.x, z: v.pos.z + (i % 2 ? 0.75 : -0.75) * Math.ceil(i / 2) }, false));
  };

  /** Der jüngste Schnipsel aus dem Mikrofon, nur im Arbeitsspeicher. */
  const lastTake = () => (ctx.sensors.mode === 'live' ? ctx.services.tryGet('mic')?.live.sys.recorder.clips.at(-1) : undefined);
  /** Sie müssen nachsprechen, was der Spieler eben gerufen hat, alle zugleich und mit seiner Stimme. */
  const repeat = (): void => {
    if (!(v instanceof Publikum)) return;
    const seconds = v.repeat(Math.sqrt(rules.mercy));
    if (!seconds) return;
    const at = new THREE.Vector3(v.pos.x, player.position.y + 1.5, v.pos.z);
    s.cue('publikum:nachsprechen');
    for (const name of names) { move(s, name, 'setPose', 'gerade'); move(s, name, 'setFace', 'offen'); }
    const marke = lastTake()?.id ?? -1, until = ctx.time.now + Math.min(1.1, seconds * 0.6);
    void (async () => {
      // Am liebsten genau das, was er eben gerufen hat. Der Schnipsel liegt vor, sobald er Luft holt.
      await s.until(() => (lastTake()?.id ?? -1) > marke || ctx.time.now >= until);
      if (done) return;
      const fresh = lastTake(), clips = ctx.services.get('clips'), audio = ctx.services.get('audio');
      const name = ['SAAL', 'S7', 'NAME'].find((c) => clips.hasAudio(c));
      if (fresh && fresh.id > marke && audio.playBuffer) {
        const b = new AudioBuffer({ length: fresh.data.length, sampleRate: fresh.sampleRate, numberOfChannels: 1 });
        b.copyToChannel(fresh.data as Float32Array<ArrayBuffer>, 0);
        audio.playBuffer(b, { effect: 'choir', volume: 1, position: at });
      } else if (!name || !clips.play(name, { effect: 'choir', volume: 0.9, position: at })) sfx(s, 'whisper', at, 1.6);
      s.sub('SUB_72');
    })().catch(() => { /* Abschnitt verlassen */ });
    ctx.timers.after(seconds, () => { if (s.alive && !done) for (const name of names) move(s, name, 'setFace', null); }, s.phaseId);
  };

  /** Gefangen: Schwarz, das Band spult, und die Flucht beginnt von vorn. */
  const rewind = async (): Promise<void> => {
    const ui = ctx.services.get('ui');
    spooling = true;
    player.movementLocked = true;
    try {
      await ui.fade?.(1, 0.25);
      s.check();
      sfx(s, 'tape_garble');
      for (const name of names) s.cue(`actor.hide:${name}`);
      await s.wait(1);
      round++;
      player.teleport(home.at.clone(), home.yaw);
      begin();
      sfx(s, 'tape_stop');
      ui.notice(o.art === 'publikum' ? tr('Sie haben dich zurück auf deinen Platz gebracht. Lauf noch einmal.') : tr('Das Band spult zurück. Lauf noch einmal.'), 'info');
    } finally {
      void ui.fade?.(0, 0.35);
      if (s.alive) { player.movementLocked = false; spooling = false; }
    }
  };

  const chase = (dt: number): void => {
    if (done || spooling) return;
    // Hinter dem Spieler wird es dunkel.
    const room = world.roomAt(player.position.x, player.position.z);
    if (room && room !== here) {
      if (here && o.rooms.includes(here)) { s.cue(`room.lights:${here}`, { on: false }); sfx(s, 'power_down', undefined, 0.35); }
      here = room;
    }
    if (offJam && ctx.input.wasPressed('interact')) {
      const jam = world.door(o.jam!)!;
      if (Math.hypot(jam.center.x - player.position.x, jam.center.z - player.position.z) < JAM.reach) {
        if (++hits < JAM.hits) { jam.rattle(0.5); sfx(s, 'knock', jam.center.clone(), 1.4); player.shake(0.015, 0.2); } else {
          offJam(); offJam = null;
          jam.unlock(); jam.open('script'); sfx(s, 'door_slam', jam.center.clone(), 1.1);
        }
      }
    }
    player.forward(f);
    const dx = v.pos.x - player.position.x, dz = v.pos.z - player.position.z, d = Math.hypot(dx, dz) || 1;
    const looking = (f.x * dx + f.z * dz) / (Math.hypot(f.x, f.z) || 1) / d > 0.6 && !ctx.sensors.camera.eyesClosed;
    looked = looking ? looked + dt : 0;
    if (looked > 0.35 && !warned && o.lookLine) { warned = true; aside(s, o.lookLine); }
    if (o.art === 'publikum') {
      // Stimmen aus den Boxen (Juna, der Chor selbst) sind nicht der Spieler.
      const mic = ctx.sensors.mic, own = ctx.services.get('audio').voiceBusy?.() !== true && !(v as Publikum).speaking;
      voiced = own && (mic.voiceClass === 'speech' || mic.voiceClass === 'shout' || mic.screaming) ? voiced + dt : 0;
      if (voiced > 0.2) { voiced = 0; repeat(); }
    }
    const step = v.update(dt, { player: player.position, looking: looked > 0.35, closed: (a, b) => { door = doorBetween(a, b); return !!door && door.openness < 0.4; } });
    if (step === 'door') { sfx(s, 'door_slam', door?.center.clone(), 0.9); return; }
    if (step === 'open') { door?.unlock(); door?.open('script'); sfx(s, 'door_slam', door?.center.clone(), 1.1); return; }
    if (step === 'touch') {
      touches++; held++;
      shock(s, `flucht_${o.id}`, 0.95);
      player.shake(ctx.settings.softShocks ? 0.01 : 0.05, 0.5);
      ctx.completeness.give('give.reached', touchCost(touches));
      if (!s.alive) return; // 100 %: Ende B hat schon begonnen
      o.onTouch?.();
      if (held >= rules.touches) { void rewind().catch(() => { /* Abschnitt verlassen */ }); return; }
    }
    // Ruckende Bilder wie auf dem Band
    if ((tick += dt) < 0.11) return;
    tick = 0; n++;
    if (step === 'wait') return;
    names.forEach((_, i) => { const at = i ? v.behind(i * 0.95) : v.pos; if (!i || len(at, v.pos) > 0.5) place(i, at, i === 0 && d < 2.4); });
    if (n % 3 === 0) sfx(s, 'barefoot_step', new THREE.Vector3(v.pos.x, player.position.y + 0.1, v.pos.z), d < 3 ? 1.5 : 1.2);
    if (o.call && (call -= 0.33) < 0) { call = 9; aside(s, o.call); }
  };

  begin();
  ctx.bus.emit('horror:event' as never, { type: 'mechanic', id: 'flucht', state: 'started' } as never);
  // Hier soll man schreien dürfen: Beim Publikum ist es die Rettung.
  if (o.art === 'publikum') ctx.services.tryGet('horror')?.screamFree?.(true);
  const stop = s.every(chase);
  try {
    await situation(s, `flucht_${o.id}`, () => s.task(o.goal, () => s.until(() => !spooling && s.near(o.target)), goal));
  } finally {
    done = true;
    stop();
    (offJam as (() => void) | null)?.();
    ctx.services.tryGet('horror')?.screamFree?.(false);
    for (const name of names) s.cue(`actor.hide:${name}`);
    ctx.bus.emit('horror:event' as never, { type: 'mechanic', id: 'flucht', state: 'passed' } as never);
  }
  return touches;
}
