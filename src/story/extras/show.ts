/**
 * act3.show: Sendesaal (docs/story.md, Abschnitt 20). „Sprich mir nach“ als Live-Sendung vor Rohlingen: gehorchen, wenn
 * Juna vorher summt; sonst nichts tun. Fehler kosten, und im Publikum rückt jemand auf.
 */
import type { PhaseDef } from '@core';
import { scene, type Script } from '../script';
import { HeadGesture } from './gesture';
import { flee } from './flucht';
import { hallFigures } from './scenes';
import { T } from './text';
import { aside, move, sfx, shock, shuffle, situation } from './util';

export const SEATS = 14;
/** Lächeln, Augen zu, wegsehen, Hallo sagen, nicken: Zeile A3_SHW_J<n> (echt) oder A3_SHW_F<n> (Falle). */
const ACTIONS = 5;
export interface Round { action: number; real: boolean }

/** 11 Runden: die ersten zwei echt, die dritte eine Falle, danach gemischt; keine Aktion zweimal hintereinander. */
export function makeRounds(rnd: () => number = Math.random): Round[] {
  const kinds = [true, true, false, ...shuffle([true, true, true, true, false, false, false, false], rnd)];
  let last = -1;
  return kinds.map((real) => {
    let action = Math.floor(rnd() * ACTIONS);
    if (action === last) action = (action + 1 + Math.floor(rnd() * (ACTIONS - 1))) % ACTIONS;
    last = action;
    return { action, real };
  });
}

/** Hat der Spieler die Aktion innerhalb von `seconds` gemacht? */
async function did(s: Script, action: number, seconds: number): Promise<boolean> {
  const cam = s.ctx.sensors.camera, mic = s.ctx.sensors.mic;
  const head = new HeadGesture(s.ctx.sensors.cameraLive ? 3 : 2);
  let held = 0, nodded = false;
  // Beim Kommando schon Gelächeltes zählt nicht sofort: Die Aktion muss einen Moment gehalten werden.
  const need = [0.35, 0.5, 0.4, 0.3, 0][action];
  const now = (): boolean => [cam.smiling, cam.eyesClosed, cam.lookingAway, mic.speaking || mic.voiceClass === 'speech' || mic.voiceClass === 'shout', false][action];
  const stop = s.every((dt) => {
    if (action === 4) { if (head.update(cam.head.yaw, cam.head.pitch, dt) === 'nod') nodded = true; } else held = now() ? held + dt : 0;
  });
  try { return await s.until(() => nodded || (action !== 4 && held >= need), seconds); } finally { stop(); }
}

export const show: PhaseDef = scene('act3.show', 'act3', { spawn: 'sendesaal', next: 'act3.blindwalk', checkpoint: true, decay: 0.79 }, async (s) => {
  const { ctx } = s;
  const cam = ctx.sensors.camera;
  const board = (id: string, vars: Record<string, string | number> = {}): void => s.cue('prop.text:show.board', { text: T(id, vars).replace(' · ', '\n') });
  await s.reach('zone.sendesaal', { fallbackWait: 1, goal: T('ZIEL_SHW_1') });
  for (let i = 0; i < SEATS; i++) s.cue(`prop.show:saal_r_${i}`, { on: true });
  s.cue('room.lights:sendesaal', { on: true });
  s.cue('prop.on:saal_kegel', { on: true });
  move(s, 'show.board', 'setChase', true);
  board('A3_SHW_T0');
  await s.say('A3_SHW_02');
  await s.reach('zone.sendesaal.stage', { fallbackWait: 1, goal: T('ZIEL_SHW_2') });
  await s.say('A3_SHW_03');
  ctx.player.movementLocked = true;
  let right = 0, wrong = 0;
  const up = new Set<number>();
  /** Jemand im Publikum steht auf. */
  const rise = (): void => {
    const left = Array.from({ length: SEATS }, (_, i) => i).filter((i) => !up.has(i));
    const i = left[Math.floor(Math.random() * left.length)];
    if (i === undefined) return;
    up.add(i);
    s.cue(`prop.change:saal_r_${i}`, { params: { pose: 'stehen' } });
    sfx(s, 'bed_creak', `saal_r_${i}`, 0.8);
  };
  const miss = async (line: string, points: number): Promise<void> => {
    wrong++;
    ctx.completeness.give('give.fakeJuna', points);
    sfx(s, 'ui_error');
    board('A3_SHW_T1', { n: right, f: wrong });
    rise();
    await s.say(line);
    if (wrong <= 2 || wrong % 3 === 0) await s.say('A3_SHW_X1');
  };
  try {
    s.brief('show');
    await s.say('A3_SHW_04');
    move(s, 'show.board', 'setChase', false);
    board('A3_SHW_T2');
    const rounds = makeRounds();
    const play = async (r: Round, i: number, window: number): Promise<void> => {
      s.count(i + 1, rounds.length);
      // Neutral anfangen, damit ein altes Lächeln nicht als Antwort zählt.
      await s.until(() => !cam.smiling && !cam.eyesClosed && !cam.lookingAway, 4);
      await s.say(`A3_SHW_${r.real ? 'J' : 'F'}${r.action + 1}`, { extraWait: 0 });
      const yes = await did(s, r.action, window);
      if (yes === r.real) {
        right++;
        board('A3_SHW_T1', { n: right, f: wrong });
        sfx(s, 'task_ok', undefined, 0.6);
        if (i % 5 === 1) await s.say(i % 2 ? 'A3_SHW_R1' : 'A3_SHW_R2');
      } else await miss(r.real ? 'A3_SHW_X3' : 'A3_SHW_X2', 3);
      await s.wait(0.6);
    };
    await situation(s, 'show', async () => {
      const g = s.goal(T('ZIEL_SHW_3'), { kind: 'do', rule: 'show' });
      for (let i = 0; i < 6; i++) await play(rounds[i], i, 4.5);
      s.clearGoal(g);

      // Publikumsrunde: Er hat nicht gesummt. Wer trotzdem spricht, hört sich gleich aus vierzehn Mündern.
      move(s, 'saal_fluegel', 'press', true);
      await s.say('A3_SHW_05');
      const spoke = await s.task(T('ZIEL_SHW_4'), () => s.takeVoice('SAAL', () => s.speech(0.4, 8, undefined, false)), { kind: 'do', rule: 'show' });
      if (spoke) {
        ctx.completeness.give('give.noise', 4);
        await s.say('A3_SHW_06');
        s.sub('SUB_72');
        await s.clip(ctx.services.get('clips').hasAudio('SAAL') ? 'SAAL' : 'S7', undefined, undefined, 'choir');
        rise(); rise();
      } else {
        await s.say('A3_SHW_07');
        s.sub('SUB_72');
        await s.clip('NAME', undefined, undefined, 'choir');
        await s.say('A3_SHW_08');
      }
      move(s, 'saal_fluegel', 'press', false);
      shock(s, 'saal_chor', 0.6);
      await s.say('A3_SHW_09');
      const g2 = s.goal(T('ZIEL_SHW_3'), { kind: 'do', rule: 'show' });
      for (let i = 6; i < rounds.length; i++) await play(rounds[i], i, i < 9 ? 3.2 : 2.6);
      s.clearGoal(g2);
    });
    board('A3_SHW_T3');
    await s.say('A3_SHW_10');
    await s.wait(2.5);
    sfx(s, 'clap', 'saal_r_13');
    s.sub('SUB_75');
    await s.wait(2);
    if (wrong === 0) ctx.completeness.erase(5);
    // Licht aus. Als es wiederkommt, ist kein Stuhl mehr besetzt.
    s.cue('sfx:power_down');
    s.cue('room.lights:sendesaal', { on: false }); s.cue('prop.on:saal_kegel', { on: false }); s.cue('prop.on:show.board', { on: false }); s.cue('torch:off');
    await s.wait(1.2);
    s.sub('SUB_70');
    sfx(s, 'barefoot_circle');
    await s.wait(3.5);
    await s.say('A3_SHW_11');
    for (let i = 0; i < SEATS; i++) s.cue(`prop.show:saal_r_${i}`, { on: false });
    await s.wait(3);
    s.cue('sfx:flicker'); s.cue('torch:on');
  } finally { ctx.player.movementLocked = false; }
  s.cue('door.unlock:tuer_empfang');
  hallFigures(s, false);
  // Sie sitzen nicht mehr. Das Publikum läuft dem Spieler nach, bis ans Ende des Sonnengangs.
  aside(s, 'A3_SHW_13');
  s.cue('door.lock:tuer_buehne'); // Der Weg durch die Maske ist zu, sonst wäre die Flucht nach zehn Schritten vorbei.
  await flee(s, {
    id: 'saal', start: { room: 'sendesaal', x: 0.7, z: 7.6 }, headStart: 2.4, crowd: 3,
    rooms: ['sendesaal', 'foyer', 'empfang', 'sonnengang'], doors: ['tuer_saal', 'tuer_foyer', 'tuer_empfang'],
    goal: T('ZIEL_FLU_1'), target: 'zone.hall.end', hint: T('ZIEL_FLU_H', { taste: s.ctx.input.label('run') }), lookLine: 'A3_FLU_01',
  });
  s.cue('door.unlock:tuer_buehne');
  s.next();
});
