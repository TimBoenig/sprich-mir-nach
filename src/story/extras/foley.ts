/**
 * act2.foley: Geräuschkammer (docs/story.md, Abschnitt 20). Der Nachhall glaubt, was er hört. Erst drei Geräusche
 * nachmachen, dann die Reihenfolge aus dem Hörspiel lesen, ausatmen, still bleiben. Beim Abhören ist ein Geräusch zu viel.
 */
import type { PhaseDef } from '@core';
import { scene, type Script } from '../script';
import { horror } from '../horror';
import { T } from './text';
import { around, move, sfx, shock, shuffle, situation } from './util';

const SOUNDS = {
  KEYS: { obj: 'foley.keys', sfx: 'keys', sub: 'SUB_60', label: 'A2_FOL_L_KEYS' },
  STAIRS: { obj: 'foley.stairs', sfx: 'foley_stairs', sub: 'SUB_61', label: 'A2_FOL_L_STAIRS' },
  GRAVEL: { obj: 'foley.gravel', sfx: 'foley_gravel', sub: 'SUB_62', label: 'A2_FOL_L_GRAVEL' },
  THUNDER: { obj: 'foley.thunder', sfx: 'foley_thunder', sub: 'SUB_63', label: 'A2_FOL_L_THUNDER' },
  DOOR: { obj: 'foley.door', sfx: 'door_slam', sub: 'SUB_64', label: 'A2_FOL_L_DOOR' },
} as const;
type Sound = keyof typeof SOUNDS;
const ALL = Object.keys(SOUNDS) as Sound[];
/** Lösung des Hörspiels FUND_14_D. */
export const STORY_ORDER: readonly Sound[] = ['KEYS', 'STAIRS', 'GRAVEL', 'THUNDER', 'DOOR'];

/** Was sich dabei bewegt. */
const MOVES: Partial<Record<Sound, string>> = { KEYS: 'jingle', THUNDER: 'shake', DOOR: 'knock' };

const ring = (s: Script, k: Sound): void => {
  sfx(s, SOUNDS[k].sfx, SOUNDS[k].obj); s.sub(SOUNDS[k].sub);
  const fn = MOVES[k];
  if (fn) move(s, SOUNDS[k].obj, fn);
};

/** Der Spieler macht `order` nach. Beim ersten falschen Geräusch ruft es `onWrong` und beginnt von vorn. */
async function repeat(s: Script, order: readonly Sound[], pressed: Sound[], goal: (n: number) => string, hint: string | undefined, onWrong: (misses: number) => Promise<void>): Promise<void> {
  let n = 0, misses = 0;
  while (n < order.length) {
    pressed.length = 0;
    await s.task(goal(n), () => s.until(() => pressed.length > 0), { kind: 'do', hint });
    const k = pressed.shift()!;
    if (k === order[n]) {
      n++;
      s.ctx.services.get('ui').notice(T('A2_FOL_L_LIST', { liste: order.slice(0, n).map((x) => T(SOUNDS[x].label)).join(' · ') }), 'info');
      await s.wait(0.9);
    } else {
      await s.wait(0.9);
      n = 0;
      await onWrong(++misses);
    }
  }
}

export const foley: PhaseDef = scene('act2.foley', 'act2', { spawn: 'hall', next: 'act2.phone', checkpoint: true, decay: 0.66 }, async (s) => {
  const { ctx } = s;
  await s.say('A2_FOL_01');
  await s.reach('zone.geraeuschkammer', { fallbackWait: 1, goal: T('ZIEL_FOL_1') });
  await s.say('A2_FOL_02');
  const pressed: Sound[] = [];
  const world = ALL.every((k) => s.obj(SOUNDS[k].obj));
  for (const k of ALL) s.offer(SOUNDS[k].obj, T(SOUNDS[k].label), () => { ring(s, k); pressed.push(k); }, false);

  // Übung: drei Geräusche aus dem Gedächtnis.
  await s.say('A2_FOL_03');
  const practice = shuffle(ALL).slice(0, 3);
  const demo = async (): Promise<void> => { for (const k of practice) { await s.wait(0.7); ring(s, k); await s.wait(1.5); } };
  await demo();
  if (world) await repeat(s, practice, pressed, (n) => T('ZIEL_FOL_2', { n }), undefined, async () => { await s.say('A2_FOL_04'); await demo(); });

  // Das Hörspiel: Die Reihenfolge steht in der Geschichte, nicht in der Satzfolge.
  s.cue('lamp.on:geraeuschkammer');
  await s.say('A2_FOL_05');
  if (s.obj('foley.script')) {
    await s.task(T('ZIEL_FOL_3'), () => s.until(() => !!ctx.services.tryGet('mappe')?.hasFund('14')), { kind: 'use', target: 'foley.script' });
  }
  if (world) {
    await situation(s, 'foley', () => repeat(s, STORY_ORDER, pressed, (n) => T('ZIEL_FOL_4', { n }), T('ZIEL_FOL_4H'), async (misses) => {
      ctx.completeness.give('give.noise', 2);
      if (misses === 1 || misses % 3 === 0) { await s.say('A2_FOL_06'); await s.say('A2_FOL_07'); } else sfx(s, 'task_fail');
    }));
  }

  // Der Mensch fehlt noch: ausatmen. Jedes hörbare Geräusch zählt, Atem erkennt nicht jedes Mikrofon.
  await s.say('A2_FOL_08');
  await s.task(T('ZIEL_FOL_5'), () => s.hold(() => !ctx.sensors.mic.silent, 0.5, 14), { kind: 'do', sense: 'speak' });
  await s.say('A2_FOL_09');
  const r = await s.task(T('ZIEL_FOL_6'), () => horror(ctx).listen({ id: 'foley', duration: 22, provocations: ['A2_FOL_10', 'A2_FOL_11'], lamps: ['geraeuschkammer'] }), { kind: 'do', sense: 'silent' });
  s.check();
  s.cue('lamp.off:geraeuschkammer');
  if (r.ok) ctx.completeness.erase(5);
  await s.say('A2_FOL_12');
  await s.wait(0.8);

  // Das Band lief mit.
  await s.say('A2_FOL_13');
  s.cue('sfx:tape_play');
  await s.wait(1);
  for (const k of STORY_ORDER) { ring(s, k); await s.wait(1.5); }
  await s.wait(2.6);
  sfx(s, 'breath', around(s, 160, 0.9));
  s.sub('SUB_65');
  s.cue('room.lights:geraeuschkammer', { on: false });
  await s.wait(2.2);
  // Die Tür im Rahmen führt nirgendwohin. Sie geht trotzdem auf.
  sfx(s, 'knock', 'foley.door');
  move(s, 'foley.door', 'knock');
  await s.wait(1.4);
  sfx(s, 'door_creak', 'foley.door');
  move(s, 'foley.door', 'swing', 1);
  shock(s, 'foley_sechs', 0.6);
  await s.say('A2_FOL_14');
  await s.reach('zone.reception', { fallbackWait: 1, goal: T('ZIEL_FOL_7') });
  s.next();
});
