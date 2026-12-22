/**
 * act3.plan, „Der Plan“ (docs/story.md, Abschnitt 26): In der Regie hängt die zweite Seite des Aufnahmeplans. Jede Station der Nacht war
 * eine Aufnahme, und Juna hat den Gast hindurchgeführt. Der Plan schreibt mit, was der Spieler gerade tut. Danach fragt Juna, ob er ihr
 * noch glaubt. Jede Antwort steht schon im Plan, nur Schweigen nicht.
 */
import * as THREE from 'three';
import type { PhaseDef } from '@core';
import { scene, type Script } from '../script';
import { nodOrShake } from './gesture';
import { T } from './text';
import { clockText, lostMinutes, TIMES } from './uhr';
import { sfx, shock, situation } from './util';

export const BOARD = 'regie_plan';
export type Belief = 'nod' | 'shake' | 'none';
/** Was der Plan nach der Antwort vermerkt. */
export const ENTRY: Record<Belief, string> = { nod: 'A3_PLN_T4', shake: 'A3_PLN_T5', none: 'A3_PLN_T6' };

/** Eine neue Zeile auf dem Blatt, mit Uhrzeit und Druckergeräusch. */
function write(s: Script, id: string, minute: number): void {
  s.cue(`prop.text:${BOARD}`, { text: `${clockText(TIMES['act3.plan']! + lostMinutes(s.ctx) + minute)}\n${T(id).replace(/\\n/g, '\n')}` });
  sfx(s, 'printer', BOARD, 1.2);
}

export const plan: PhaseDef = scene('act3.plan', 'act3', { spawn: 'hall', next: 'act3.blackout', checkpoint: true, decay: 0.82 }, async (s) => {
  const { ctx } = s, mappe = ctx.services.tryGet('mappe');
  s.cue('door.unlock:tuer_regie');
  s.cue('room.lights:regie', { on: true });
  s.cue(`prop.text:${BOARD}`, { text: T('A3_PLN_T1').replace(/\\n/g, '\n') });
  await s.wait(1);
  sfx(s, 'item_drop', 'zone.control', 1.4);
  s.sub('SUB_84');
  await s.reach('zone.control', { fallbackWait: 1, goal: T('ZIEL_PLN_1') });
  void s.say('A3_PLN_01', { wait: false }).catch(() => { /* Abschnitt verlassen */ });
  await s.interact('control.plan', T('MAPPE_10'), { fallbackWait: 1, goal: T('ZIEL_PLN_2') });
  await mappe?.showDoc(T('FUND_21_T'), T('FUND_21_D'));
  s.check();
  mappe?.fund('21');

  let belief: Belief = 'none';
  await situation(s, 'plan', async () => {
    // Das Blatt schreibt weiter, während der Spieler davorsteht.
    ctx.player.movementLocked = true;
    try {
      const board = s.obj('control.plan')?.getWorldPosition(new THREE.Vector3());
      if (board) void ctx.player.lookAt(board, 0.8);
      await s.wait(1);
      write(s, 'A3_PLN_T2', 0);
      await s.wait(3.4);
      write(s, 'A3_PLN_T3', 1);
      shock(s, 'plan_schreibt', 0.5);
      await s.wait(3.2);
    } finally { ctx.player.movementLocked = false; }
    await s.say('A3_PLN_02');
    await s.say('A3_PLN_03');
    belief = await s.task(T('ZIEL_PLN_3'), () => nodOrShake(s, 10), { kind: 'do', sense: 'head', hint: T('ZIEL_PLN_3H') }) ?? 'none';
    ctx.flags.set('juna_glaube', belief);
    write(s, ENTRY[belief], 2);
    if (belief === 'none') { ctx.completeness.erase(4); ctx.services.get('ui').notice(T('A3_PLN_U1'), 'info'); }
    else { ctx.completeness.give('give.looked', 2); shock(s, 'plan_antwort', 0.35); }
    await s.wait(3.6);
  });
  await s.reach('zone.hall', { fallbackWait: 1, goal: T('ZIEL_KOE_6') });
  s.next();
});
