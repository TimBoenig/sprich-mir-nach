/**
 * act3.reverse, „Nachabgleich“ (Fassung 5): zurück auf den Stuhl vor dem Spiegel, diesmal andersherum. Erst macht das Spiegelbild vor
 * und der Spieler nach. Dann sagt Juna, was daran falsch ist: Wer alles nachmacht, ist das Spiegelbild. Stillhalten, selbst führen,
 * und zum Schluss die Augen schließen, denn das muss es dann auch.
 *
 * Ohne Kamera: Komma und Punkt neigen den Kopf, H nickt, K dreht weg.
 */
import { faceLabel } from '@core/gamepad';
import { MOCK_KEYS } from '@core/sensors';
import { scene, type Script } from '../script';
import { REIHE_FIGUREN } from '../../world/levels/abgleich';
import { HeadGesture } from './gesture';
import { T } from './text';
import { move, sfx, shock, shuffle, situation } from './util';

export type Pose = 'left' | 'right' | 'turn' | 'nod';
/** So viele Haltungen macht es vor. Mehr zieht sich. */
const SHOWN = 5;
export const POSES: Pose[] = ['left', 'right', 'turn', 'nod'];
const COPY = 'spiegelbild';
/** Wer am Ende hinter ihm am Glas steht: Id, Versatz zur Seite und nach hinten. */
const DICHT = [['spiegel_nah_2', -0.72, 0.35], ['spiegel_nah_3', 0.68, 0.45], ['spiegel_nah_4', -1.3, 0.95], ['spiegel_nah_5', 1.25, 1.05]] as const;
const deg = (rad: number): number => (rad * 180) / Math.PI;

/** Acht Haltungen, jede zweimal, nie dieselbe zweimal hintereinander. */
export function makePoses(rnd: () => number = Math.random): Pose[] {
  const first = shuffle(POSES, rnd);
  let second = shuffle(POSES, rnd);
  if (second[0] === first[3]) second = [...second.slice(1), second[0]];
  return [...first, ...second];
}

/** Kopfhaltung des Spielers erkennen. `held`: so lange muss sie stehen (Nicken zählt sofort). */
export class PoseReader {
  private head = new HeadGesture(3);
  private since: Partial<Record<Pose, number>> = {};
  constructor(private base = { yaw: 0, roll: 0 }, private held = 0.25) {}
  update(h: { yaw: number; pitch: number; roll: number }, away: boolean, dt: number): Pose | null {
    if (this.head.update(h.yaw, h.pitch, dt) === 'nod') return 'nod';
    const roll = h.roll - this.base.roll, yaw = Math.abs(h.yaw - this.base.yaw);
    const now: Record<string, boolean> = { left: roll < -0.2 && yaw < 0.45, right: roll > 0.2 && yaw < 0.45, turn: away || yaw > 0.4 };
    for (const p of ['left', 'right', 'turn'] as const) {
      this.since[p] = now[p] ? (this.since[p] ?? 0) + dt : 0;
      if (this.since[p]! >= this.held) return p;
    }
    return null;
  }
}

/** Das Spiegelbild macht eine Haltung vor. Rückgabe hält an und geht in die Ruhe zurück. */
function perform(s: Script, pose: Pose): () => void {
  let t = 0;
  const set = (yaw: number, pitch: number, roll: number): void => move(s, COPY, 'setHead', yaw, pitch, roll);
  const stop = s.every((dt) => {
    t += dt;
    const k = Math.min(1, t / 0.7), e = k * k * (3 - 2 * k);
    // Gegenüber sitzend: gleiche Bildschirmseite wie der Spieler, also Neigung mit umgekehrtem Vorzeichen
    if (pose === 'left') set(0, 0, 26 * e);
    else if (pose === 'right') set(0, 0, -26 * e);
    else if (pose === 'turn') set(52 * e, 0, 0);
    else set(0, 12 - 12 * Math.cos(t * 4.2), 0);
  });
  return () => { stop(); set(0, 0, 0); };
}

export const reverse = scene('act3.reverse', 'act3', { spawn: 'hall_north', next: 'act3.smilegate', checkpoint: true, decay: 0.85 }, async (s) => {
  const { ctx } = s;
  const cam = ctx.sensors.camera;
  const seen = (): boolean => cam.faceVisible || !ctx.sensors.cameraLive;
  const k = (code: string): string => faceLabel(code, ctx.input.device);
  const keys = ctx.sensors.cameraLive ? '' : ` ${T('A3_UMK_T', { neigen: `${k(MOCK_KEYS.tiltLeft)} / ${k(MOCK_KEYS.tiltRight)}`, nicken: k(MOCK_KEYS.nod), weg: k(MOCK_KEYS.lookAway) })}`;
  const base = (): { yaw: number; roll: number } => ({ yaw: cam.head.yaw, roll: cam.head.roll });
  s.cue('room.lights:abgleich', { on: true });
  s.cue('room.lights:abgleich_spiegel', { on: true });
  await s.say('A3_UMK_01');
  await s.lead('mirror.chair', T('ZIEL_UMK_1'), () => s.say('A3_UMK_02'), { kind: 'use', prompt: T('ZIEL_UMK_1P') });
  await s.interact('mirror.chair', T('ZIEL_UMK_1P'), { fallbackWait: 0.5, goal: T('ZIEL_UMK_1') });
  ctx.player.movementLocked = true;
  s.cue('torch:off');
  const mirror = s.obj('mirror.glass');
  if (mirror) void ctx.player.lookAt(mirror.getWorldPosition(mirror.position.clone()), 1.2);
  try {
    s.brief('mirrorCopy');
    await s.say('A3_UMK_03');
    await situation(s, 'nachabgleich', async () => {
      // 1. Es macht vor, der Spieler macht nach
      let wrong = 0;
      const goal = s.goal(T('ZIEL_UMK_2') + keys, { kind: 'do', sense: 'head', rule: 'mirrorCopy' });
      const poses = makePoses().slice(0, SHOWN);
      for (const [i, pose] of poses.entries()) {
        s.count(i + 1, poses.length);
        const stop = perform(s, pose);
        sfx(s, 'creak', 'mirror.glass', 0.5);
        const reader = new PoseReader();
        let ok = false;
        const watch = s.every((dt) => { if (seen() && reader.update(cam.head, cam.lookingAway, dt) === pose) ok = true; });
        await s.until(() => ok, i < 4 ? 6 : 4);
        watch();
        if (ok) sfx(s, 'task_ok', undefined, 0.5);
        else { wrong++; ctx.completeness.give('give.looked', 2); sfx(s, 'ui_error', undefined, 0.6); }
        if (i === 1 || (i === SHOWN - 1 && ok)) await s.say(wrong ? 'A3_UMK_05' : 'A3_UMK_04');
        stop();
        await s.wait(0.9);
      }
      s.clearGoal(goal);

      // 2. Nicht mehr mitmachen: Es versucht es weiter, der Spieler bleibt still
      s.brief('mirrorStill');
      await s.say('A3_UMK_06');
      let broke = 0;
      await s.task(T('ZIEL_UMK_3'), async () => {
        for (const pose of ['left', 'nod', 'turn'] as Pose[]) {
          const stop = perform(s, pose);
          const reader = new PoseReader(base(), 0.35);
          let moved = false;
          const watch = s.every((dt) => { if (seen() && reader.update(cam.head, cam.lookingAway, dt)) moved = true; });
          await s.until(() => moved, 3.4);
          watch(); stop();
          if (moved) { broke++; ctx.completeness.give('give.looked', 3); sfx(s, 'ui_error', undefined, 0.6); }
          await s.wait(0.8);
        }
      }, { kind: 'do', rule: 'mirrorStill' });
      if (broke) await s.say('A3_UMK_07');

      // 3. Andersherum: Es muss dem Spieler folgen, mit Verspätung
      s.brief('mirrorLead');
      await s.say('A3_UMK_08');
      s.cue('mirror.copy:on', { delay: 1.3 });
      const led = new Set<Pose>();
      let reader = new PoseReader();
      const watch = s.every((dt) => {
        const p = seen() ? reader.update(cam.head, cam.lookingAway, dt) : null;
        if (!p) return;
        reader = new PoseReader();
        if (!led.has(p)) { led.add(p); s.count(led.size, 3); sfx(s, 'task_ok', undefined, 0.5); }
      });
      await s.task(T('ZIEL_UMK_4') + keys, () => s.until(() => led.size >= 3, 30), { kind: 'do', sense: 'head', rule: 'mirrorLead' });
      watch();
      await s.wait(1.5);

      // 4. Augen zu: Dann ist es auch blind
      await s.say('A3_UMK_09');
      await s.task(T('ZIEL_UMK_5'), () => s.until(() => cam.eyesClosed, 25), { kind: 'do', sense: 'eyes' });
      s.cue('mirror.copy:keepSmiling');
      sfx(s, 'creak', 'mirror.glass', 1);
      const p = ctx.player.position;
      s.cue(`prop.show:${COPY}`, { on: false });
      // Es ist aufgestanden und steht jetzt direkt hinter dem Glas
      s.cue('actor.place:spiegel_nah', { room: 'abgleich_spiegel', wx: p.x, wz: -23.95, rot: 0, params: { color: 'paper' } });
      s.cue('actor.arms:spiegel_nah', { l: 70 });
      // … und mit ihm die ganze Reihe
      for (let i = 1; i <= REIHE_FIGUREN; i++) s.cue(`prop.show:${COPY}_${i}`, { on: false });
      for (const [id, dx, dz] of DICHT) s.cue(`actor.place:${id}`, { room: 'abgleich_spiegel', wx: p.x + dx, wz: -23.95 - dz, face: true, params: { color: 'paper', eigen: true } });
      for (const t of [0.6, 0.6, 0.6]) { sfx(s, 'barefoot_step', 'mirror.glass', 1); await s.wait(t); }
      await s.task(T('ZIEL_UMK_6'), () => s.hold(() => cam.eyesClosed, 2.5, 8), { kind: 'do', sense: 'eyes' });
      await s.say('A3_UMK_10');
      await s.until(() => !cam.eyesClosed, 6);
      shock(s, 'spiegel_glas', 0.9);
      sfx(s, 'knock', 'mirror.glass', 1.2);
      await s.wait(1.3);
      s.cue('sfx:power_down');
      s.cue('room.lights:abgleich_spiegel', { on: false });
      s.cue('actor.hide:spiegel_nah');
      for (const [id] of DICHT) s.cue(`actor.hide:${id}`);
      s.cue('mirror.broken:verlassen');
      await s.wait(1.2);
    });
    await s.say('A3_UMK_11');
    await s.say('A3_UMK_12');
  } finally {
    ctx.player.movementLocked = false;
    s.cue('torch:on');
    s.cue('player.standUp');
  }
  s.next();
});

/** Für Tests: Grad der Neigung, ab der eine Haltung zählt. */
export const TILT_DEG = Math.round(deg(0.2));
