/**
 * act3.home, „Anruf zu Hause“ (docs/story.md, Abschnitt 26): Nach dem Schlafsaal steht in der Teeküche der Hörer neben dem Telefon. Die
 * Kopie spricht mit dem Menschen, für den das Andenken ist, mit den Sätzen aus Akt 1. In den Pausen kann der Spieler dazwischenrufen.
 * Das warnt den Menschen, aber das Haus hört mit. Flag `zuhause_gewarnt` wirkt in den Enden A und B.
 */
import type { PhaseDef } from '@core';
import { scene, type Script } from '../script';
import { playFor } from './forWhom';
import { speaks } from './memory';
import { T } from './text';
import { sfx, shock, situation } from './util';

const PHONE = 'kitchen.phone';
/** So oft muss der Mensch am anderen Ende den Spieler gehört haben, damit er Verdacht schöpft. */
export const WARN_AT = 2;
const GAP_S = 6, HEARD_S = 0.5;

/** Je Runde: Satz der Kopie, was man danach vom anderen Ende hört (`yes`: der Spieler hat gerufen) und womit die Kopie den Ruf überspielt. */
export const ROUNDS: { line: string; yes: string; no: string; cover: string }[] = [
  { line: 'A3_HEI_C1', yes: 'A3_HEI_H1', no: 'A3_HEI_N1', cover: 'A3_HEI_C2' },
  { line: 'A3_HEI_C3', yes: 'A3_HEI_H2', no: 'A3_HEI_N2', cover: 'A3_HEI_C4' },
  { line: 'A3_HEI_C1B', yes: 'A3_HEI_H3', no: 'A3_HEI_N3', cover: 'A3_HEI_C2B' },
];

/** Die Pause zwischen zwei Sätzen: true, wenn der Spieler gerufen hat. */
async function gap(s: Script, n: number): Promise<boolean> {
  const { ctx } = s;
  let voiced = 0;
  const stop = s.every((dt) => {
    // Stimmen aus den Boxen zählen nicht
    if (ctx.services.get('audio').voiceBusy?.() !== true && speaks(ctx.sensors.mic)) voiced += dt;
    ctx.bus.emit('coach:progress', { value: Math.min(1, voiced / HEARD_S) });
  });
  try {
    return await s.task(T('ZIEL_HEI_2', { n, max: ROUNDS.length }), () => s.until(() => voiced >= HEARD_S, GAP_S), { kind: 'do', sense: 'speak', hint: T('ZIEL_HEI_2H') });
  } finally { stop(); ctx.bus.emit('coach:progress', { value: null }); }
}

export const home: PhaseDef = scene('act3.home', 'act3', { spawn: 'kitchen', next: 'act3.dontlook', checkpoint: true, decay: 0.84 }, async (s) => {
  const { ctx } = s, ui = ctx.services.get('ui');
  /** Das andere Ende der Leitung: nur zu hören, dass jemand da ist, die Worte stehen im Untertitel. */
  const other = async (id: string): Promise<void> => {
    sfx(s, 'tape_garble', PHONE, 0.5);
    const text = T(id);
    ui.subtitle(text, { speaker: T('A3_HEI_W'), duration: 4 });
    await s.wait(Math.max(2.6, text.split(' ').length * 0.33));
  };
  s.cue('door.unlock:tuer_tee');
  s.cue('prop.call:tee_telefon', { fn: 'layHandset', args: [true] });
  s.sub('SUB_85');
  sfx(s, 'whisper', PHONE, 1.2);
  await s.wait(1);
  await s.interact(PHONE, T('ZIEL_HEI_1P'), { fallbackWait: 1, goal: T('ZIEL_HEI_1') });
  sfx(s, 'item_pickup', PHONE);
  s.cue('prop.call:tee_telefon', { fn: 'setHandset', args: [false] });
  let heard = 0;
  ctx.player.movementLocked = true;
  try {
    await situation(s, 'anruf_zuhause', async () => {
      await s.say('A3_HEI_01');
      await playFor(s);
      await other('A3_HEI_N0');
      await s.say('A3_HEI_J1');
      await s.say('A3_HEI_J2');
      for (const [i, r] of ROUNDS.entries()) {
        await s.say(r.line);
        const said = await gap(s, i + 1);
        if (said) { heard++; ctx.completeness.give('give.noise', 2); }
        await other(said ? r.yes : r.no);
        if (said && i < ROUNDS.length - 1) await s.say(r.cover);
      }
      const warned = heard >= WARN_AT;
      ctx.flags.set('zuhause_gewarnt', warned);
      sfx(s, warned ? 'door_lock' : 'switch', PHONE, 1);
      await other(warned ? 'A3_HEI_E1' : 'A3_HEI_E2');
      s.cue('sfx:dial_tone');
      s.cue('room.lights:teekueche', { on: false });
      shock(s, 'anruf_ende', 0.5);
      await s.wait(0.8);
      // Jetzt nicht mehr aus dem Hörer, sondern aus dem Raum.
      await s.say(warned ? 'A3_HEI_A1' : 'A3_HEI_A2');
      ctx.services.tryGet('mappe')?.note(warned ? 'ZUHAUSE_J' : 'ZUHAUSE_N');
    });
  } finally {
    ctx.player.movementLocked = false;
    s.cue('prop.call:tee_telefon', { fn: 'layHandset', args: [false] });
  }
  await s.reach('zone.hall', { fallbackWait: 1, goal: T('ZIEL_SCL_7') });
  s.next();
});
