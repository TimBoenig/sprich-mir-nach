/**
 * act3.dorm: Schlafsaal (docs/story.md, Abschnitt 20). Aufwachende Andenken wieder in den Schlaf flüstern, Margits
 * Namensschild holen, an Bett 0417 Fragen der eigenen Kopie mit Nicken oder Kopfschütteln beantworten. Ausgang über den Innenhof
 * durch eine Tür, die es am Morgen nicht gab.
 */
import * as THREE from 'three';
import type { PhaseDef } from '@core';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { HeadGesture } from './gesture';
import { T } from './text';
import { shock, sfx, situation } from './util';

const SLEEPERS = 8;
const DREAMS = ['A3_SCL_03', 'A3_SCL_04', 'A3_SCL_05', 'A3_SCL_06'];
const QUESTIONS = 5;

/** „Schlaf gut“: true, wenn geflüstert wurde; false bei lauter Stimme oder wenn nichts kommt. */
async function lullaby(s: Script): Promise<boolean> {
  const mic = s.ctx.sensors.mic;
  let soft = 0, loud = 0;
  const stop = s.every((dt) => {
    const c = mic.voiceClass;
    if (c === 'whisper' || c === 'breath') soft += dt;
    else if (c === 'speech' || c === 'shout') loud += dt;
  });
  try {
    await s.task(T('ZIEL_SCL_2'), () => s.until(() => soft >= 0.45 || loud >= 0.35, 11), { kind: 'do', sense: 'whisper' });
    return soft >= 0.45 && loud < 0.35;
  } finally { stop(); }
}

async function wake(s: Script, dream: string, awake: Set<number>): Promise<void> {
  const p = s.ctx.player.position;
  let best = -1, bd = Infinity;
  for (let i = 0; i < SLEEPERS; i++) {
    const at = awake.has(i) ? null : s.obj(`schlaf_r_${i}`)?.getWorldPosition(new THREE.Vector3());
    const d = at ? Math.hypot(at.x - p.x, at.z - p.z) : Infinity;
    if (d < bd) { bd = d; best = i; }
  }
  const id = `schlaf_r_${best}`;
  if (best >= 0) { awake.add(best); s.cue(`prop.change:${id}`, { params: { pose: 'sitzen' } }); sfx(s, 'bed_creak', id); }
  s.sub('SUB_69');
  shock(s, 'schlafsaal_auf', 0.45);
  await s.say(dream);
  for (let i = 0; i < 2; i++) {
    if (await lullaby(s)) break;
    s.ctx.completeness.give('give.noise', 3);
    await s.say('A3_SCL_07');
  }
  if (best >= 0) { s.cue(`prop.reset:${id}`); sfx(s, 'bed_creak', undefined, 0.5); }
}

async function answer(s: Script, seconds: number): Promise<'nod' | 'shake' | null> {
  const cam = s.ctx.sensors.camera;
  const head = new HeadGesture(s.ctx.sensors.mode === 'live' ? 3 : 2);
  let got: 'nod' | 'shake' | null = null;
  const stop = s.every((dt) => { if (cam.faceVisible || s.ctx.sensors.mode !== 'live') got ??= head.update(cam.head.yaw, cam.head.pitch, dt); });
  try { await s.until(() => got !== null, seconds); return got; } finally { stop(); }
}

export const dorm: PhaseDef = scene('act3.dorm', 'act3', { spawn: 'schlafsaal', next: 'act3.dontlook', checkpoint: true, decay: 0.84 }, async (s) => {
  const { ctx } = s;
  await s.say('A3_SCL_01');
  await s.say('A3_SCL_02');
  const g = s.goal(T('ZIEL_SCL_1'), { kind: 'go', target: 'dorm.bed0416' });
  const awake = new Set<number>();
  await situation(s, 'schlafsaal', async () => {
    for (const dream of DREAMS) {
      const from = ctx.player.position.clone();
      await s.until(() => ctx.player.position.distanceTo(from) > 1.5, 9);
      await s.wait(1.2);
      await wake(s, dream, awake);
      s.goal(T('ZIEL_SCL_1'), { kind: 'go', target: 'dorm.bed0416' });
    }
  });
  s.clearGoal(g);
  await s.reach('dorm.bed0416', { radius: 2.2, fallbackWait: 1, goal: T('ZIEL_SCL_1') });
  await s.say('A3_SCL_08');
  await s.interact('dorm.bed0416', tr('Namensschild nehmen'), { fallbackWait: 1, goal: T('ZIEL_SCL_3') });
  sfx(s, 'pickup');
  ctx.flags.set('has_badge', true);

  // Bett 0417
  await s.wait(1.2);
  await s.say('A3_SCL_09');
  await s.interact('dorm.chair', tr('Hinsetzen'), { fallbackWait: 1, goal: T('ZIEL_SCL_4') });
  ctx.player.movementLocked = true;
  s.cue('player.sitDown:dorm.chair');
  const bed = s.obj('dorm.bed0417')?.getWorldPosition(new THREE.Vector3());
  if (bed) {
    s.cue('actor.place:bett_0417', { room: 'schlafsaal', wx: bed.x, wz: bed.z, face: true, params: { color: 'paper', pose: 'sitzen' } });
    void ctx.player.lookAt(bed.setY(bed.y + 1.2), 1.2);
  }
  await s.say('A3_SCL_10');
  try {
    let silent = 0;
    await situation(s, 'fragen', async () => {
      for (let q = 1; q <= QUESTIONS; q++) {
        await s.say(`A3_SCL_Q${q}`);
        const a = await s.task(T('ZIEL_SCL_5'), () => answer(s, q === 4 ? 11 : 8), { kind: 'do', sense: 'head' });
        ctx.flags.set(`dorm_q${q}`, a ?? 'none');
        if (a) {
          ctx.completeness.give('give.looked', 1);
          await s.say(`A3_SCL_Q${q}${a === 'nod' ? 'Y' : 'N'}`);
        } else if (++silent === 1) await s.say('A3_SCL_QS');
        await s.wait(q === 4 ? 3 : 1);
      }
      if (silent === QUESTIONS) ctx.completeness.erase(4);
    });
    await s.say('A3_SCL_11');
    s.cue('torch:off'); s.cue('room.lights:schlafsaal', { on: false }); s.cue('sfx:power_down');
    await s.wait(2.4);
    s.cue('actor.hide:bett_0417');
    s.cue('sfx:flicker'); s.cue('torch:on');
    shock(s, 'bett_leer', 0.5);
  } finally { ctx.player.movementLocked = false; s.cue('player.standUp'); }
  await s.say('A3_SCL_12');
  await s.say('A3_SCL_13');

  // Hinauf in den Innenhof: Die Tür zur Teeküche gab es heute Morgen nicht.
  await s.reach('zone.innenhof', { fallbackWait: 1, goal: T('ZIEL_SCL_6') });
  if (s.obj('zone.hoftreppe')) await s.say('A3_SCL_14');
  await s.reach('zone.hall', { fallbackWait: 1, goal: T('ZIEL_SCL_7') });
  s.next();
});
