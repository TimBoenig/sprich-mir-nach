/**
 * Versteck (docs/story.md, Abschnitt 25): Der Spieler steht im Blechspind und sieht durch die Schlitze zu, wie es ihn sucht. Solange
 * es weit weg ist, darf er hinsehen. Steht es vor der Tür, muss er die Augen schließen, sonst sieht es ihn durch ihn. Reden darf er nie.
 * Es kommt zweimal: beim zweiten Mal ohne Schritte.
 */
import * as THREE from 'three';
import { rulesFor } from '@core';
import type { Script } from '../script';
import { horror } from '../horror';
import { erinnert, merke } from './anlauf';
import { T } from './text';
import { aside, move, sfx, shock, situation } from './util';

const LOCKER = 'boiler.locker', PROP = 'heizung_spind', GUEST = 'spind_gast', ROOM = 'heizungskeller';
interface Vec { x: number; z: number }
/** Orte im Heizungskeller, Raumkoordinaten. */
const SPOTS = { stairs: { x: 2.9, z: 0.6 }, furnace: { x: 5.2, z: 4.2 }, front: { x: 1.42, z: 1.3 }, far: { x: 8.3, z: 3.9 } };

/** Wie lange offene Augen vor der Tür verziehen werden und wie lange Reden, Sekunden. */
export const NOTICE = { eyes: 0.9, voice: 0.45 };

/** Reine Regel: Wann hat es den Spieler bemerkt? */
export class Hiding {
  private eyes = 0;
  private voice = 0;
  /** Faktor auf beide Fristen (Schwierigkeit). */
  constructor(private mercy = 1) {}
  update(dt: number, o: { close: boolean; open: boolean; loud: boolean }): boolean {
    this.eyes = o.close && o.open ? this.eyes + dt : Math.max(0, this.eyes - dt * 0.5);
    this.voice = o.loud ? this.voice + dt : Math.max(0, this.voice - dt * 0.5);
    return this.eyes >= NOTICE.eyes * this.mercy || this.voice >= NOTICE.voice * this.mercy;
  }
}

/** true: unentdeckt geblieben. false: gefunden, der Abschnitt beginnt von vorn und der Aufrufer muss aufhören. */
export async function hide(s: Script): Promise<boolean> {
  const { ctx } = s, player = ctx.player, cam = ctx.sensors.camera, mic = ctx.sensors.mic;
  const box = s.obj(LOCKER);
  if (!box) { await s.wait(1); return true; }
  await s.interact(LOCKER, T('ZIEL_VER_1P'), { goal: T('ZIEL_VER_1'), hint: T('ZIEL_VER_H') });

  const inside = box.getWorldPosition(new THREE.Vector3()), out = -Math.PI / 2; // Tür zeigt nach Osten
  const speaking = (): boolean => ctx.services.get('audio').voiceBusy?.() !== true && (mic.voiceClass === 'speech' || mic.voiceClass === 'shout');
  const open = (): boolean => !cam.eyesClosed && !(ctx.sensors.cameraLive && (cam.lookingAway || !cam.faceVisible));
  const rule = new Hiding(rulesFor(ctx.settings.difficulty).mercy);
  /** Wer den ersten Besuch schon überstanden hat, fängt nach einem Fund beim zweiten an. */
  let visit = erinnert<{ visit: 1 | 2 }>(s)?.visit ?? 1;
  merke(s, { visit });
  const at: Vec = { ...(visit === 1 ? SPOTS.stairs : SPOTS.far) };
  let close = false, found = false, steps = 0;

  player.movementLocked = true;
  player.noclip = true;
  player.teleport(new THREE.Vector3(inside.x - 0.06, player.position.y, inside.z), out);
  player.pitch = 0.02;
  sfx(s, 'door_close', LOCKER, 0.8);
  move(s, PROP, 'setOpen', false);
  s.cue('torch:off');
  s.cue(`room.lights:${ROOM}`, { on: false });
  ctx.bus.emit('horror:event' as never, { type: 'mechanic', id: 'versteck', state: 'started' } as never);
  const lid = (amount: number): void => { ctx.bus.emit('horror:event' as never, { type: 'eyelid', amount } as never); };

  const stop = s.every((dt) => {
    // Im Spind kann man den Kopf nur ein wenig drehen.
    player.yaw = THREE.MathUtils.clamp(player.yaw, out - 0.6, out + 0.6);
    player.pitch = THREE.MathUtils.clamp(player.pitch, -0.35, 0.3);
    if (!ctx.sensors.cameraLive) lid(cam.eyesClosed ? 1 : 0);
    if (!found && rule.update(dt, { close, open: open(), loud: speaking() })) found = true;
  });
  const put = (pose: string): void => {
    s.cue(`actor.place:${GUEST}`, { room: ROOM, x: at.x, z: at.z, face: true, params: { color: 'paper' } });
    move(s, GUEST, 'setPose', pose);
  };
  /** Geht hin, in ruckenden Schritten. Bricht ab, sobald der Spieler bemerkt ist. */
  const walk = async (to: Vec, o: { quiet?: boolean; every?: number } = {}): Promise<void> => {
    while (!found && Math.hypot(to.x - at.x, to.z - at.z) > 0.05) {
      const d = Math.hypot(to.x - at.x, to.z - at.z), k = Math.min(1, 0.42 / d);
      at.x += (to.x - at.x) * k; at.z += (to.z - at.z) * k;
      put(steps++ % 2 ? 'schritt' : 'schritt2');
      if (!o.quiet) sfx(s, 'barefoot_step', GUEST, 1.3);
      await s.until(() => found, o.every ?? 0.5);
    }
  };
  const stand = async (seconds: number): Promise<void> => { await s.until(() => found, seconds); };
  const goalFar = (): number => s.goal(T('ZIEL_VER_2'), { kind: 'do', sense: 'silent', hint: T('ZIEL_VER_H') });
  /** Steht vor der Tür. Erst jetzt zählen offene Augen, und erst nach einer kurzen Schonfrist. */
  const atDoor = async (seconds: number): Promise<void> => {
    if (found) return;
    put('packen');
    move(s, GUEST, 'lookAt', inside.x, inside.z, 85, 0, 14);
    sfx(s, 'breath', GUEST, 1.3);
    s.goal(T('ZIEL_VER_3'), { kind: 'do', sense: 'eyes', hint: T('ZIEL_VER_H') });
    await s.until(() => found || !open(), 1.6);
    close = true;
    await stand(seconds);
    close = false;
  };

  try {
    await situation(s, 'versteck', async () => {
      goalFar();
      if (visit === 1) {
        await stand(2.2);
        sfx(s, 'door_creak', 'boiler.gauge');
        put('schief');
        await stand(1.6);
        await walk(SPOTS.furnace);
        await stand(1.2);
        if (!found) aside(s, 'A3_KEL_12');
        await stand(2.2);
        await walk({ x: 3.0, z: 1.5 }, { every: 0.42 });
        await walk(SPOTS.front, { every: 0.7 });
        await atDoor(3.8);
        if (!found) {
          goalFar();
          sfx(s, 'knock', LOCKER, 0.7);
          // Mit geschlossenen Augen liest niemand das neue Ziel: Juna sagt, wann sie wieder auf dürfen.
          await s.hum('two');
          await s.say('A4_RUE_02', { hum: false });
        }
        await walk({ x: 3.0, z: 1.5 });
        if (!found) { visit = 2; merke(s, { visit }); }
      }
      await walk(SPOTS.far, { every: 0.42 });
      if (visit === 2) put('schief');
      // Es ruft mit der Stimme des Spielers und lauscht, ob jemand antwortet.
      if (!found) { await s.say('A3_KEL_13'); }
      await stand(1.6);
      // Kurz ganz dunkel. Danach steht es wieder da, ohne einen Schritt.
      if (!found) {
        s.cue('ambient:0');
        s.cue(`actor.hide:${GUEST}`);
        await stand(2);
        at.x = SPOTS.front.x - 0.08; at.z = SPOTS.front.z;
        s.cue('ambient:1');
        shock(s, 'versteck_nah', 0.45);
        await atDoor(5);
      }
      if (!found) { s.cue(`actor.hide:${GUEST}`); goalFar(); for (const v of [1.1, 0.8, 0.5, 0.3]) { sfx(s, 'barefoot_step', 'boiler.gauge', v); await stand(0.55); } sfx(s, 'door_close', 'boiler.gauge', 0.5); }
      // Wer die Augen noch zu hat, liest das neue Ziel nicht.
      if (!found && ctx.sensors.camera.eyesClosed) { await s.hum('two'); await s.say('A4_RUE_02', { hum: false }); }
      await stand(1.6);
    });
    s.clearGoal();
    if (found) {
      // Die Tür fliegt auf.
      move(s, PROP, 'setOpen', true, true);
      sfx(s, 'door_slam', LOCKER, 1.2);
      at.x = SPOTS.front.x - 0.25; at.z = SPOTS.front.z;
      put('greifen');
      move(s, GUEST, 'setFace', ctx.settings.softShocks ? 'offen' : 'schrei');
      shock(s, 'versteck_gefunden', 1);
      await s.wait(0.9);
    }
  } finally {
    stop();
    lid(0);
    s.cue('ambient:1');
    s.cue(`actor.hide:${GUEST}`);
    move(s, PROP, 'setOpen', true);
    ctx.bus.emit('horror:event' as never, { type: 'mechanic', id: 'versteck', state: found ? 'failed' : 'passed' } as never);
    player.noclip = false;
    if (s.alive) {
      player.teleport(new THREE.Vector3(inside.x + 0.95, player.position.y, inside.z), out);
      player.movementLocked = false;
    }
    s.cue('torch:on');
    s.cue(`room.lights:${ROOM}`, { on: true });
  }
  if (!found) return true;
  const h = horror(ctx);
  if (h.blankReached) h.blankReached('versteck'); else { ctx.completeness.give('give.reached', 12); ctx.respawn(); }
  return false;
}
