/**
 * act3.boiler: Heizungskeller (docs/story.md, Abschnitt 20). Drei Ventile, nur im Dröhnen des Kessels drehen. Danach
 * verbrennt der Spieler eine seiner Aufnahmen; sie ist für den Rest des Spiels weg und fehlt der Kopie an der Tür.
 */
import type { PhaseDef } from '@core';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { horror } from '../horror';
import { T } from './text';
import { aside, move, sfx, shock, situation } from './util';

const QUIET_S = 8, LOUD_S = 7, TURNS = 3;
/** Aufnahme je Spule; Flag `burned` nennt die verbrannte. */
const REELS = [
  { obj: 'boiler.reel1', clip: 'NAME', label: 'A3_KEL_L1', tag: '0417 A' },
  { obj: 'boiler.reel2', clip: 'LACHEN', label: 'A3_KEL_L2', tag: '0417 B' },
  { obj: 'boiler.reel3', clip: 'FOTO_SCHLAF', label: 'A3_KEL_L3', tag: '0417 C' },
] as const;

async function valves(s: Script): Promise<void> {
  const { ctx } = s;
  const objs = ['boiler.valve1', 'boiler.valve2', 'boiler.valve3'];
  if (!objs.every((o) => s.obj(o))) { await s.wait(2); return; }
  const turns = [0, 0, 0];
  const closed = (): number => turns.filter((t) => t >= TURNS).length;
  let loud = false, left = QUIET_S / 2, cycles = 0, block = 0, misses = 0;
  const gauge = (): void => {
    const rest = 9 - turns.reduce((a, b) => a + b, 0);
    s.cue('prop.text:boiler.gauge', { text: `${T('A3_KEL_T1', { n: rest })}\n${T(loud ? 'A3_KEL_T3' : 'A3_KEL_T2')}` });
    move(s, 'boiler.gauge', 'setLevel', 0.12 + rest * 0.085);
    move(s, 'boiler.furnace', 'setGlow', loud ? 0.75 : 0.25);
  };
  gauge();
  const stop = s.every((dt) => {
    block -= dt;
    if ((left -= dt) > 0) return;
    loud = !loud;
    left = loud ? LOUD_S : QUIET_S;
    if (loud) sfx(s, 'boiler_roar', 'boiler.furnace');
    if (cycles++ < 6) s.sub(loud ? 'SUB_66' : 'SUB_67');
    gauge();
  });
  let goal = s.goal(T('ZIEL_KEL_2', { n: 0 }), { kind: 'do', hint: T('ZIEL_KEL_2H', { taste: ctx.input.label('interact') }) });
  const offs = objs.map((name, i) => ctx.interaction.add({
    id: `act3.boiler:${name}`, object: s.obj(name)!, prompt: tr('Ventil drehen'), enabled: () => turns[i] < TURNS,
    onInteract: () => {
      if (block > 0) return;
      block = 0.8;
      sfx(s, 'valve', name);
      s.cue(`prop.play:${name}`);
      if (!loud) {
        s.sub('SUB_73');
        ctx.completeness.give('give.noise', 4);
        if (++misses === 1) { void (async () => { await s.say('A3_KEL_04'); await s.say('A3_KEL_05'); })().catch(() => {}); } else if (misses % 3 === 0) aside(s, 'A3_KEL_04');
        return;
      }
      turns[i]++;
      gauge();
      if (turns[i] < TURNS) return;
      sfx(s, 'door_close', name, 0.6);
      s.clearGoal(goal);
      if (closed() < 3) goal = s.goal(T('ZIEL_KEL_2', { n: closed() }), { kind: 'do', hint: T('ZIEL_KEL_2H', { taste: ctx.input.label('interact') }) });
      if (closed() === 1) aside(s, 'A3_KEL_06');
      if (closed() === 2) aside(s, 'A3_KEL_07');
    },
  }));
  try { await s.until(() => closed() === 3); } finally { stop(); for (const off of offs) off(); s.clearGoal(goal); }
}

async function burn(s: Script): Promise<void> {
  const { ctx } = s;
  move(s, 'boiler.furnace', 'openDoor', true);
  move(s, 'boiler.furnace', 'setGlow', 0.6);
  let pick: (typeof REELS)[number] | null = null;
  const offs = REELS.flatMap((r) => {
    const object = s.obj(r.obj);
    return object ? [ctx.interaction.add({ id: `act3.boiler:${r.obj}`, object, prompt: T(r.label), onInteract: () => { pick ??= r; } })] : [];
  });
  if (!offs.length) { await s.wait(1); return; }
  try {
    await s.task(T('ZIEL_KEL_3'), async () => {
      if (!await s.until(() => !!pick, 15)) { await s.say('A3_KEL_09'); await s.until(() => !!pick); }
    }, { kind: 'use', target: 'boiler.furnace' });
  } finally { for (const off of offs) off(); }
  const r = pick as (typeof REELS)[number] | null;
  if (!r) return;
  ctx.flags.set('burned', r.clip);
  ctx.services.get('clips').forget(r.clip);
  s.cue(`prop.show:${r.obj}`, { on: false });
  move(s, 'boiler.furnace', 'setGlow', 1);
  sfx(s, 'boiler_roar', 'boiler.furnace');
  ctx.completeness.erase(8);
}

export const boiler: PhaseDef = scene('act3.boiler', 'act3', { spawn: 'heizungskeller', next: 'act3.dorm', checkpoint: true, decay: 0.83 }, async (s) => {
  const { ctx } = s;
  await s.reach('zone.heizungskeller', { fallbackWait: 1, goal: T('ZIEL_KEL_1') });
  for (const r of REELS) s.cue(`prop.change:${r.obj}`, { params: { text: r.tag }, hidden: ctx.flags.get('burned') === r.clip });
  s.offer('boiler.tape6', tr('Diktatband 6 anhören'), () => { s.cue('sfx:tape_play'); void s.say('BAND_6').catch(() => {}); }, false);
  await s.say('A3_KEL_01');
  if (!ctx.flags.get('burned')) {
    await s.say('A3_KEL_02');
    await s.say('A3_KEL_03');
    await situation(s, 'kessel', () => valves(s));
    await s.wait(1.5);
    await s.say('A3_KEL_08');
    await burn(s);
  }
  // Alle Rohre schreien mit. Dann kommt es nachsehen.
  sfx(s, 'pipes_scream');
  s.sub('SUB_68');
  shock(s, 'kessel_schrei', 0.9);
  await s.wait(2);
  await s.say('A3_KEL_11');
  await s.say('A3_KEL_10');
  s.cue('room.lights:heizungskeller', { on: false });
  ctx.player.movementLocked = true;
  try {
    const r = await s.task(tr('Augen zu und zu lassen. Erst öffnen, wenn Juna summt und „Jetzt“ sagt.'),
      () => horror(ctx).blindPhase({ id: 'act3.boiler', duration: 26, fakes: ['whisper', 'playervoice'], lines: ['A3_KEL_12', 'A3_KEL_13'] }), { kind: 'do', sense: 'eyes' });
    s.check();
    if (r.ok) await s.say('A3_KEL_14');
  } finally { ctx.player.movementLocked = false; }
  s.cue('room.lights:heizungskeller', { on: true });
  s.cue('door.unlock:tuer_schlafsaal');
  await s.reach('zone.schlafsaal', { fallbackWait: 1, goal: T('ZIEL_KEL_4') });
  s.next();
});
