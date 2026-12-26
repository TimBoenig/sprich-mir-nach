/**
 * act3.boiler: Heizungskeller (docs/story.md, Abschnitt 20). Drei Ventile, nur im Dröhnen des Kessels drehen. Danach
 * verbrennt der Spieler eine seiner Aufnahmen; sie ist für den Rest des Spiels weg und fehlt der Kopie an der Tür. Zum Schluss das Versteck im Spind.
 */
import type { PhaseDef } from '@core';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { erinnert } from './anlauf';
import { T } from './text';
import { hide } from './versteck';
import { aside, move, sfx, shock, situation } from './util';

const QUIET_S = 5, LOUD_S = 8, TURNS = 2;

/**
 * Der Kessel kocht auf. Die Aufnahme allein ist tief und leiser als der Raumton, aus dem Ofen ist sie zwei Schritte weiter weg.
 * Deshalb auch direkt am Ohr, und darüber pfeift der Dampf: den hört man auch auf kleinen Lautsprechern.
 */
function roar(s: Script): void {
  sfx(s, 'boiler_roar', 'boiler.furnace', 1.5);
  sfx(s, 'boiler_roar', undefined, 2.2);
  sfx(s, 'kettle', 'boiler.furnace', 1.5);
  sfx(s, 'kettle', undefined, 0.9);
}
/**
 * Der ganze Raum zeigt, ob es taub ist: Dröhnt der Kessel, pumpen seine Ledersäcke und über den Ventilen brennt die Lampe. Ist er still,
 * hält er die Luft an, und alle Hörrohre drehen sich zum Spieler (src/world/props/kessel.ts).
 */
const VALVES = ['boiler.valve1', 'boiler.valve2', 'boiler.valve3'];
function mood(s: Script, state: 'idle' | 'loud' | 'still' | 'scream'): void {
  for (const o of ['boiler.furnace', 'boiler.horns', 'boiler.rack']) move(s, o, 'setState', state);
  for (const v of VALVES) move(s, v, 'setLoud', state === 'loud');
}
/** Aufnahme je Spule; Flag `burned` nennt die verbrannte. */
const REELS = [
  { obj: 'boiler.reel1', clip: 'NAME', label: 'A3_KEL_L1', tag: 'A3_KEL_S1' },
  { obj: 'boiler.reel2', clip: 'LACHEN', label: 'A3_KEL_L2', tag: 'A3_KEL_S2' },
  { obj: 'boiler.reel3', clip: 'FOTO_SCHLAF', label: 'A3_KEL_L3', tag: 'A3_KEL_S3' },
] as const;

async function valves(s: Script): Promise<void> {
  const { ctx } = s;
  const objs = VALVES;
  if (!objs.every((o) => s.obj(o))) { await s.wait(2); return; }
  const turns = [0, 0, 0];
  const closed = (): number => turns.filter((t) => t >= TURNS).length;
  let loud = false, left = QUIET_S / 2, cycles = 0, block = 0, misses = 0;
  /** Gedrückt, während sich das Rad noch dreht: zählt gleich danach, statt zu verfallen. */
  let naechste: (() => void) | null = null;
  const gauge = (): void => {
    const rest = 3 * TURNS - turns.reduce((a, b) => a + b, 0);
    s.cue('prop.text:boiler.gauge', { text: `${T('A3_KEL_T1', { n: rest })}\n${T(loud ? 'A3_KEL_T3' : 'A3_KEL_T2')}` });
    for (const o of ['boiler.gauge', 'boiler.furnace']) move(s, o, 'setLevel', 0.12 + (rest / (3 * TURNS)) * 0.765);
    move(s, 'boiler.furnace', 'setGlow', loud ? 0.75 : 0.25);
    mood(s, loud ? 'loud' : 'still');
  };
  gauge();
  s.cue('boiler:quiet');
  const stop = s.every((dt) => {
    block -= dt;
    if (naechste && block <= 0) { const tu = naechste; naechste = null; if (loud) tu(); }
    if ((left -= dt) > 0) return;
    loud = !loud;
    left = loud ? LOUD_S : QUIET_S;
    if (loud) roar(s);
    else { sfx(s, 'boiler_hush', undefined, 1); sfx(s, 'creak', 'boiler.valve2', 0.5); } // Die Hörrohre drehen sich
    s.cue(loud ? 'boiler:loud' : 'boiler:quiet');
    s.sub(loud ? 'SUB_66' : 'SUB_67');
    gauge();
  });
  let goal = s.goal(T('ZIEL_KEL_2', { n: 0 }), { kind: 'do', rule: 'valves', hint: T('ZIEL_KEL_2H', { taste: ctx.input.label('interact') }) });
  const offs = objs.map((name, i) => ctx.interaction.add({
    id: `act3.boiler:${name}`, object: s.obj(name)!, prompt: () => (loud ? tr('Ventil drehen ({n} von {max})', { n: turns[i], max: TURNS }) : tr('Ventil: warten, bis der Kessel dröhnt')), enabled: () => turns[i] < TURNS,
    onInteract: function drehen() {
      if (block > 0) { naechste = drehen; return; }
      if (turns[i] >= TURNS) return;
      block = 0.8;
      sfx(s, 'valve', name);
      if (!loud) {
        move(s, name, 'turn', 0.08); // ruckt nur: Diese Drehung zählt nicht
        s.sub('SUB_73');
        ctx.completeness.give('give.noise', 4);
        if (++misses === 1) { void (async () => { await s.say('A3_KEL_04'); await s.say('A3_KEL_05'); })().catch(() => {}); } else if (misses % 3 === 0) aside(s, 'A3_KEL_04');
        return;
      }
      s.cue(`prop.play:${name}`);
      turns[i]++;
      gauge();
      if (turns[i] < TURNS) return;
      sfx(s, 'door_close', name, 0.6);
      move(s, name, 'setClosed', true);
      s.clearGoal(goal);
      if (closed() < 3) goal = s.goal(T('ZIEL_KEL_2', { n: closed() }), { kind: 'do', rule: 'valves', hint: T('ZIEL_KEL_2H', { taste: ctx.input.label('interact') }) });
      if (closed() === 1) aside(s, 'A3_KEL_06');
      if (closed() === 2) aside(s, 'A3_KEL_07');
    },
  }));
  try { await s.until(() => closed() === 3); } finally { stop(); s.cue('boiler:off'); mood(s, 'idle'); for (const off of offs) off(); s.clearGoal(goal); }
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
  // Wer zuerst am Ofen selbst sucht, bekommt gesagt, wo die Spulen stehen.
  const oven = s.obj('boiler.furnace');
  if (oven) offs.push(ctx.interaction.add({ id: 'act3.boiler:furnace', object: oven, prompt: tr('Erst eine Spule vom Tisch daneben aussuchen'), onInteract: () => {} }));
  try {
    await s.task(T('ZIEL_KEL_3'), async () => {
      if (!await s.until(() => !!pick, 15)) { await s.say('A3_KEL_09'); await s.until(() => !!pick); }
    }, { kind: 'use', target: 'boiler.reel2' });
  } finally { for (const off of offs) off(); }
  const r = pick as (typeof REELS)[number] | null;
  if (!r) return;
  ctx.flags.set('burned', r.clip);
  s.cue(`prop.show:${r.obj}`, { on: false });
  move(s, 'boiler.furnace', 'setGlow', 1);
  // Die Aufnahme spielt ein letztes Mal, im Feuer verzerrt. Dann ist sie weg.
  const clips = ctx.services.get('clips');
  clips.play(r.clip, { effect: 'demon', volume: 0.9 });
  clips.forget(r.clip);
  mood(s, 'scream');
  roar(s);
  ctx.completeness.erase(8);
}

export const boiler: PhaseDef = scene('act3.boiler', 'act3', { spawn: 'heizungskeller', next: 'act3.dorm', checkpoint: true, decay: 0.83 }, async (s) => {
  const { ctx } = s;
  await s.reach('zone.heizungskeller', { fallbackWait: 1, goal: T('ZIEL_KEL_1') });
  for (const r of REELS) s.cue(`prop.change:${r.obj}`, { params: { text: T(r.tag), size: 1.35 }, hidden: ctx.flags.get('burned') === r.clip });
  // Im Spind gefunden: Es sucht noch, also gleich wieder hinein.
  const gesucht = erinnert(s) !== null;
  mood(s, 'idle');
  for (const v of VALVES) move(s, v, 'setClosed', !!ctx.flags.get('burned'));
  s.offer('boiler.tape6', tr('Diktatband 6 anhören'), () => { s.cue('sfx:tape_play'); void s.say('BAND_6').catch(() => {}); }, false);
  if (!ctx.flags.get('burned')) {
    s.brief('valves');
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
  if (!gesucht) {
    shock(s, 'kessel_schrei', 0.9);
    await s.wait(2);
    await s.say('A3_KEL_11');
  }
  // Danach lauschen alle Rohre: Auch im Spind zeigen sie auf den Spieler.
  move(s, 'boiler.furnace', 'openDoor', false);
  move(s, 'boiler.furnace', 'setGlow', 0.45);
  mood(s, 'still');
  if (!gesucht) await s.say('A3_KEL_10');
  aside(s, 'A3_KEL_15');
  if (!await hide(s)) return;
  mood(s, 'idle');
  s.cue('door.unlock:tuer_schlafsaal');
  await s.lead('zone.schlafsaal', T('ZIEL_KEL_4'), () => s.say('A3_KEL_14'));
  s.next();
});
