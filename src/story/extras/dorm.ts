/**
 * act3.dorm: Schlafsaal (docs/story.md, Abschnitt 20). Aufwachende Andenken wieder in den Schlaf flüstern, Margits
 * Namensschild holen, an Bett 0417 Fragen der eigenen Kopie mit Nicken oder Kopfschütteln beantworten. Ausgang über den Innenhof
 * durch eine Tür, die es am Morgen nicht gab.
 */
import * as THREE from 'three';
import type { PhaseDef } from '@core';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { nodOrShake } from './gesture';
import { T } from './text';
import { shock, sfx, situation, SEAT } from './util';

const SLEEPERS = 8;
const DREAMS = ['A3_SCL_03', 'A3_SCL_04'];
/** Drei der fünf aufgenommenen Fragen: wer wartet, wie kamst du her, lässt du mich gehen. Die letzte entscheidet bei Margit mit (Flag dorm_q5). */
const QUESTIONS = [2, 4, 5];

const call = (s: Script, id: string, fn: string, ...args: unknown[]): void => s.cue(`prop.call:${id}`, { fn, args });
/** Große Decke und Nachtlicht (src/world/props/nachtsaal.ts). */
const saal = (s: Script, fn: string, ...args: unknown[]): void => call(s, 'dorm.saal', fn, ...args);

/** „Schlaf gut“: true, wenn geflüstert wurde; false bei lauter Stimme oder wenn nichts kommt. */
async function lullaby(s: Script): Promise<boolean> {
  const mic = s.ctx.sensors.mic;
  let soft = 0, loud = 0;
  const stop = s.every((dt) => {
    const c = mic.voiceClass;
    if (c === 'whisper') soft += dt;
    else if (c === 'speech' || c === 'shout') loud += dt;
  });
  try {
    return await s.task(T('ZIEL_SCL_2'), async () => { await s.until(() => soft >= 0.45 || loud >= 0.35, 11); return soft >= 0.45 && loud < 0.35; }, { kind: 'do', sense: 'whisper', rule: 'dorm' });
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
  if (best >= 0) { awake.add(best); call(s, id, 'setUp', 1); saal(s, 'auf', best, true); sfx(s, 'bed_creak', id); }
  saal(s, 'setState', 'wach'); // Das Nachtlicht bleibt stehen, die Schatten sehen her
  s.sub('SUB_69');
  shock(s, 'schlafsaal_auf', 0.45);
  await s.say(dream, { label: tr('Schlafende Kopie') }); // nicht die eigene
  for (let i = 0; i < 2; i++) {
    if (await lullaby(s)) break;
    s.ctx.completeness.give('give.noise', 3);
    await s.say('A3_SCL_07');
  }
  saal(s, 'setState', 'schlaf');
  if (best >= 0) { call(s, id, 'setUp', 0); saal(s, 'auf', best, false); sfx(s, 'bed_creak', undefined, 0.5); }
}

export const dorm: PhaseDef = scene('act3.dorm', 'act3', { spawn: 'schlafsaal', next: 'act3.home', checkpoint: true, decay: 0.84 }, async (s) => {
  const { ctx } = s;
  // Auch nach einem Neustart mitten im Abschnitt schlafen alle
  for (let i = 0; i < SLEEPERS; i++) { call(s, `schlaf_r_${i}`, 'setUp', 0); saal(s, 'auf', i, false); }
  saal(s, 'setState', 'schlaf'); saal(s, 'beule', false); saal(s, 'bettLeer'); saal(s, 'geist', null); s.cue('prop.on:dorm.bed0416', { on: true });
  s.brief('dorm');
  await s.say('A3_SCL_01');
  await s.say('A3_SCL_02');
  const g = s.goal(T('ZIEL_SCL_1'), { kind: 'go', target: 'dorm.bed0416', rule: 'dorm' });
  const awake = new Set<number>();
  await situation(s, 'schlafsaal', async () => {
    for (const dream of DREAMS) {
      const from = ctx.player.position.clone();
      await s.until(() => ctx.player.position.distanceTo(from) > 1.5, 9);
      await s.wait(1.2);
      await wake(s, dream, awake);
      saal(s, 'beule', true); // ab jetzt kriecht etwas unter der Decke mit
      s.goal(T('ZIEL_SCL_1'), { kind: 'go', target: 'dorm.bed0416', rule: 'dorm' });
    }
  });
  s.clearGoal(g);
  await s.reach('dorm.bed0416', { radius: 2.2, fallbackWait: 1, goal: T('ZIEL_SCL_1') });
  await s.say('A3_SCL_08');
  await s.interact('dorm.bed0416', tr('Namensschild nehmen'), { fallbackWait: 1, goal: T('ZIEL_SCL_3') });
  sfx(s, 'pickup');
  ctx.flags.set('has_badge', true);
  ctx.services.tryGet('mappe')?.note('SCHILDCHEN');
  s.cue('prop.on:dorm.bed0416', { on: false });
  saal(s, 'insBett');

  // Bett 0417
  await s.wait(2.4);
  await s.say('A3_SCL_09');
  await s.interact('dorm.chair', tr('Hinsetzen'), { near: SEAT, fallbackWait: 1, goal: T('ZIEL_SCL_4') });
  ctx.player.movementLocked = true;
  s.cue('player.sitDown:dorm.chair');
  const bed = s.obj('dorm.bed0417')?.getWorldPosition(new THREE.Vector3());
  if (bed) {
    s.cue('actor.place:bett_0417', { room: 'schlafsaal', wx: bed.x, wz: bed.z, face: true, params: { color: 'paper', pose: 'sitzen' } });
    saal(s, 'bettLeer');
    void ctx.player.lookAt(bed.setY(bed.y + 1.2), 1.2);
  }
  s.brief('questions');
  await s.say('A3_SCL_10');
  try {
    let silent = 0;
    await situation(s, 'fragen', async () => {
      for (const q of QUESTIONS) {
        await s.say(`A3_SCL_Q${q}`);
        const a = await s.task(T('ZIEL_SCL_5'), () => nodOrShake(s, q === 4 ? 9 : 8), { kind: 'do', sense: 'head', rule: 'questions' });
        ctx.flags.set(`dorm_q${q}`, a ?? 'none');
        if (a) {
          ctx.completeness.give('give.looked', 1);
          await s.say(`A3_SCL_Q${q}${a === 'nod' ? 'Y' : 'N'}`);
        } else if (++silent === 1) await s.say('A3_SCL_QS');
        await s.wait(q === 4 ? 2 : 0.6);
      }
      if (silent === QUESTIONS.length) ctx.completeness.erase(4);
    });
    await s.say('A3_SCL_11');
    s.cue('torch:off'); s.cue('room.lights:schlafsaal', { on: false }); saal(s, 'setState', 'aus'); s.cue('sfx:power_down');
    await s.wait(2.4);
    s.cue('actor.hide:bett_0417');
    s.cue('sfx:flicker'); s.cue('torch:on');
    // Das Bett ist leer, sein Schatten sitzt noch an der Wand
    saal(s, 'geist', 'sitzt'); saal(s, 'setState', 'leer');
    if (bed) void ctx.player.lookAt(new THREE.Vector3(bed.x, bed.y + 0.1, bed.z + 1), 1.4);
    shock(s, 'bett_leer', 0.5);
  } finally { ctx.player.movementLocked = false; s.cue('player.standUp'); }
  await s.say('A3_SCL_12');
  saal(s, 'geist', 'geht');

  // Hinauf in den Innenhof: Die Tür zur Teeküche gab es heute Morgen nicht.
  await s.lead('zone.innenhof', T('ZIEL_SCL_6'), () => s.say('A3_SCL_13'));
  if (s.obj('zone.hoftreppe')) await s.say('A3_SCL_14');
  await s.reach('zone.kitchen', { fallbackWait: 1, goal: T('ZIEL_SCL_8') });
  s.next();
});
