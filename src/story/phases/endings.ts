/** Endings (story.md §14). Jedes Ende: eigener Film, „Die Wand“ (finale), Abspann, Nachspiel (afterCredits), dann das Hauptmenü. */
import { rulesFor, type GameContext, type PhaseDef } from '@core';
import { scene, type Script } from '../script';
import { lowAtDoor } from '../extras/floor';
import { aufbruch, folgen, heimkehr, klingeln, taxi } from '../extras/folgen';
import { letterEpilogue, playFor } from '../extras/forWhom';
import { film } from '../extras/film';
import { afterCredits, finale, isSoft } from '../extras/finale';
import { abspann } from '../extras/abspann';
import { abschied, endingDrive, plates, prepareScores } from '../extras/enden';
import { move } from '../extras/util';

/** Zweite Hälften der langen Akte: Wiedereinstieg nach Ende B, mit dem Wert vom ersten Betreten (story/index.ts). */
export const HALVES = [{ act: 'act3', phase: 'act3.show' }, { act: 'act4', phase: 'act4.morning' }];

/** Wohin die Vollständigkeit nach 100 % zurückgeht: Wert vom ersten Betreten des Akts oder seiner zweiten Hälfte. */
export function backFromFull(ctx: GameContext, act: string): { half?: (typeof HALVES)[number]; value: number } {
  const { restartAtHalf, restartCap } = rulesFor(ctx.settings.difficulty);
  // Akt 3 und 4 sind lang: Wer schon in der zweiten Hälfte war, beginnt dort wieder (außer bei „Vollabgleich“).
  const half = !restartAtHalf ? undefined : HALVES.find((h) => h.act === act && ctx.flags.has(`completeness_at_${h.phase}`));
  const value = Number(ctx.flags.get(`completeness_at_${half ? half.phase : act}`, 10));
  return { half, value: Math.min(restartCap, value) };
}

async function credits(s: Script, id: 'a' | 'b' | 'c' | 'd'): Promise<void> {
  const { ctx } = s;
  const seen = String(ctx.flags.get('endings_seen', '')).split(',').filter(Boolean);
  if (!seen.includes(id)) seen.push(id);
  ctx.flags.set('endings_seen', seen.join(','));
  ctx.input.enabled = false;
  await abspann(s, id, isSoft(id, !!ctx.flags.get('letter_taken')));
  const holds: Promise<unknown>[] = [];
  ctx.bus.emit('story:ending', { id, holds });
  ctx.save.write();
  ctx.input.enabled = false;
  ctx.unlockPointer();
  // Album first (extras), then the stats protocol.
  await Promise.allSettled(holds);
  await ctx.services.get('ui').openMenu('credits', { ending: id, completeness: ctx.completeness.value, stats: ctx.services.tryGet('stats')?.snapshot(), protocol: ctx.completeness.protocol() });
  await afterCredits(s, id);
  ctx.input.enabled = true;
  ctx.director.goto('boot.title');
}

export const endings: PhaseDef[] = [
  scene('ending.a', 'ending', { decay: 0 }, async (s) => {
    const { ctx } = s;
    prepareScores(s, 'mus_ende_a', 'mus_ende_a_hell');
    s.cue('door.open:exit'); s.decay(0);
    await s.say('EA_01');
    // Mit dem Morgen ist die Klasse fort. Margit steht schon an der offenen Tür und lässt dem Spieler den Vortritt.
    for (let i = 0; i < 7; i++) s.cue(`actor.hide:menge_${i}`);
    if (ctx.flags.get('taxi')) taxi(s);
    if (ctx.flags.get('margit_free')) {
      s.cue('actor.place:margit_tuer', { room: 'empfang', x: 3.1, z: 4.9, rot: 60, params: { wer: 'margit' } });
      move(s, 'margit_tuer', 'setZustand', 'heil');
      await s.wait(1.2);
    }
    s.cue('actor.hide:margit_tuer');
    // Wer mit hinauskommt und wer draußen wartet: EA_08, EA_11, EA_10
    await aufbruch(s);
    const low = ctx.completeness.value < lowAtDoor(ctx.settings.difficulty);
    if (!ctx.flags.get('farewell_given')) await s.say(ctx.flags.get('echo_off') ? 'EA_02B' : 'EA_02');
    if (low) await s.say('EA_03', { hum: 'full' });
    const soft = isSoft('a', !!ctx.flags.get('letter_taken'));
    await endingDrive(s, 'a', soft);
    taxi(s, null);
    await folgen(s, { soft, low });
    if (low) ctx.bus.emit('story:achievement', { id: 'ERF_17' });
    // Mit der Einladung in der Tasche: erst die Fahrt, dann die eigene Tür. Ohne: Am nächsten Morgen klappert ein fremder Briefschlitz
    if (ctx.flags.get('letter_taken')) { await letterEpilogue(s); await heimkehr(s); } else { await heimkehr(s); await letterEpilogue(s); }
    if (ctx.completeness.value <= ctx.completeness.floor) ctx.bus.emit('story:achievement', { id: 'ERF_22' });
    await s.wait(4);
    await finale(s, 'a');
    await credits(s, 'a');
  }),

  scene('ending.b', 'ending', { decay: 1 }, async (s) => {
    const { ctx } = s;
    prepareScores(s, 'mus_ende_b');
    ctx.player.movementLocked = true;
    await s.say('EB_01');
    if (ctx.flags.get('ending_b_at_door')) await s.say('EB_02');
    await endingDrive(s, 'b');
    await plates(s, ['EB_05', 'EB_06', 'EB_07']);
    await klingeln(s);
    await playFor(s);
    ctx.bus.emit('story:achievement', { id: 'ERF_18' });
    ctx.player.movementLocked = false;
    // Hard rule (§12): restart at the beginning of the current act, with the value from first entering it.
    const act = String(ctx.flags.get('ending_b_act', 'act2'));
    const startOf: Record<string, string> = { act2: 'act2.blind1', act3: 'act3.lures', act4: 'act4.stairs' };
    const restart = startOf[act] ?? 'act2.blind1';
    const { half, value } = backFromFull(ctx, act);
    ctx.completeness.set(value);
    ctx.flags.set('ending_b_at_door', false);
    // Beide: „Weiterspielen“ nimmt zuerst `resume`, sonst ginge es mitten im verlorenen Abschnitt weiter, als wäre nichts gewesen.
    ctx.save.data.checkpoint = ctx.save.data.resume = half?.phase ?? restart;
    await finale(s, 'b');
    await credits(s, 'b');
  }),

  scene('ending.c', 'ending', { decay: 0.3 }, async (s) => {
    const { ctx } = s;
    prepareScores(s, 'mus_ende_c');
    s.cue('morgenroth.eyesOpen');
    // Sein erstes Wort seit 1987, diesmal mit Stimme
    const erSagt = async (id: string): Promise<void> => {
      s.cue('prop.call:morgenroth', { fn: 'mitsprechen', args: [true] });
      try { await s.say(id); } finally { s.cue('prop.call:morgenroth', { fn: 'mitsprechen', args: [false] }); }
    };
    await erSagt('EC_01');
    if (await s.reach('archive.chair', { radius: 2, timeout: 15, fallbackWait: 1 })) await erSagt('EC_02');
    s.sign('EC_03'); s.sign('EC_04');
    s.decay(0);
    await endingDrive(s, 'c');
    if (ctx.flags.get('farewell_given')) await abschied(s);
    await film(s, 'ankunft');
    await plates(s, ['EC_05', 'EC_06', 'EC_07']);
    ctx.bus.emit('story:achievement', { id: 'ERF_19' });
    await finale(s, 'c');
    // secret: hum the missing third tone during the credits
    const credit = credits(s, 'c');
    const hummed = await s.until(() => ctx.sensors.mic.humming, 30).catch(() => false);
    if (hummed) { s.ui('EC_08'); ctx.bus.emit('story:achievement', { id: 'ERF_21' }); }
    await credit;
  }),

  scene('ending.d', 'ending', {}, async (s) => {
    const { ctx } = s;
    prepareScores(s, 'mus_ende_d');
    ctx.player.movementLocked = true;
    s.cue('player.sitDown:archive.seat');
    const t0 = ctx.time.now;
    // Stop giving: completeness frozen while seated
    ctx.completeness.frozen = true;
    let stood = false;
    const off = ctx.bus.on('interact:use', () => { stood = true; });
    try {
      await s.until(() => stood || ctx.time.now - t0 >= 30);
      if (!stood) await s.say('ED_02');
      await s.until(() => stood || ctx.time.now - t0 >= 120);
      if (!stood) await s.say('ED_03');
      await s.until(() => stood || ctx.time.now - t0 >= 300);
    } finally { off(); ctx.completeness.frozen = false; ctx.player.movementLocked = false; }
    if (stood) { s.goto(ctx.save.data.checkpoint ?? 'act4.return'); return; }
    s.sign('ED_06');
    await endingDrive(s, 'd');
    await plates(s, ['ED_04', 'ED_05']);
    ctx.bus.emit('story:achievement', { id: 'ERF_20' });
    await s.wait(4);
    await finale(s, 'd');
    await credits(s, 'd');
  }),
];
