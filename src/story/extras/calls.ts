/**
 * act3.calls: Vermittlung (docs/story.md, Abschnitt 20). Menschen und Bänder rufen an. Nachfragen: Wer andere Worte findet,
 * ist ein Mensch; wer sich Wort für Wort wiederholt, ist ein Band. Nicken hält die Leitung, Kopfschütteln legt auf.
 */
import type { PhaseDef } from '@core';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { nodOrShake } from './gesture';
import { T } from './text';
import { sfx, shock, shuffle, situation } from './util';

export interface Caller {
  id: string;
  /** Erste Zeile und Antwort auf „Wie bitte?“. Bei einem Band ist beides dieselbe Zeile. */
  first: string;
  again: string;
  /** Nur Menschen: Zeile nach dem Verbinden und Flag für das Ende. */
  thanks?: string;
  flag?: string;
}

const FIRST: Caller = { id: 'schluessel', first: 'A3_ANR_T1', again: 'A3_ANR_T1' };
const CALLERS: Caller[] = [
  { id: 'helga', first: 'A3_ANR_H1A', again: 'A3_ANR_H1B', thanks: 'A3_ANR_H1Y', flag: 'helga' },
  { id: 'taxi', first: 'A3_ANR_H2A', again: 'A3_ANR_H2B', thanks: 'A3_ANR_H2Y', flag: 'taxi' },
  { id: 'margit', first: 'A3_ANR_T2', again: 'A3_ANR_T2' },
  { id: 'zeitansage', first: 'A3_ANR_T3', again: 'A3_ANR_T3' },
];
export const isTape = (c: Caller): boolean => c.first === c.again;

/** Vier Anrufer und zum Schluss die eigene Stimme. */
const CALLS = 5;

/** Reihenfolge der Anrufe: zuerst ein Band zum Lernen, dann ein Mensch, danach gemischt der andere Mensch und eins der beiden übrigen Bänder. */
export function callOrder(rnd: () => number = Math.random): Caller[] {
  const all = shuffle(CALLERS, rnd), people = all.filter((c) => !isTape(c)), tape = all.find(isTape)!;
  return [FIRST, people[0], ...shuffle([people[1], tape], rnd)];
}

/** Gestalt am Fenster des Empfangs, die dem Taxi winkt. Nimmt den Arm in immer gleichem Takt hoch. */
function waver(s: Script): () => void {
  s.cue('actor.place:winker', { room: 'empfang', x: 0.7, z: 4.7, rot: -90, params: { pose: 'gerade' } });
  let t = 0, up = false;
  const stop = s.every((dt) => { if ((t += dt) > 0.55) { t = 0; up = !up; s.cue('actor.arms:winker', { l: 0, r: up ? 150 : 115 }); } });
  return () => { stop(); s.cue('actor.hide:winker'); };
}

export const calls: PhaseDef = scene('act3.calls', 'act3', { spawn: 'reception', next: 'act3.tv', checkpoint: true, decay: 0.7 }, async (s) => {
  const { ctx } = s;
  const label = tr('Anruf');
  const call = (id: string): Promise<void> => s.say(id, { label });
  let nth = 0;
  const ring = async (): Promise<void> => {
    nth++;
    const bell = (): void => { s.cue('phone.ring'); s.sub('SUB_11'); };
    bell();
    let t = 0;
    const stop = s.every((dt) => { if ((t += dt) > 4.5) { t = 0; bell(); } });
    const picked = s.interact('reception.phone', tr('Hörer abnehmen'), { fallbackWait: 1, goal: T('ZIEL_ANR_1') });
    s.count(nth, CALLS, tr('Anruf {n} von {max}', { n: nth, max: CALLS }));
    try { await picked; } finally { stop(); }
    s.cue('phone.pickup');
    await s.wait(0.6);
  };
  /** „Wie bitte?“: aufnehmen, damit der letzte Anrufer damit antworten kann. Schweigen zählt nach einer Weile auch als Nachfrage. */
  const pardon = async (): Promise<void> => {
    const said = await s.takeVoice('WIE_BITTE', () => s.speech(0.35, 12, undefined, T('ZIEL_ANR_2')));
    if (said) ctx.flags.set('pardon', true);
    await s.wait(0.5);
  };
  const hangUp = (): void => { sfx(s, 'ui_click', 'reception.phone'); s.cue('sfx:dial_tone'); };

  await s.wait(1);
  s.brief('calls');
  await s.say('A3_ANR_01');
  await s.say('A3_ANR_02');
  await s.say('A3_ANR_03');

  let tapes = 0, unwave: (() => void) | null = null;
  await situation(s, 'vermittlung', async () => {
    for (const c of callOrder()) {
      await s.wait(1.2);
      await ring();
      unwave?.(); unwave = null;
      if (c.flag === 'taxi') unwave = waver(s);
      await call(c.first);
      await pardon();
      await call(c.again);
      const a = await s.task(T('ZIEL_ANR_3'), () => nodOrShake(s, 14), { kind: 'do', sense: 'head', rule: 'calls', hint: T('ZIEL_ANR_3H') });
      const held = a === 'nod';
      if (!held) hangUp();
      if (isTape(c)) {
        if (held) { ctx.completeness.give('give.fakeJuna', 5); shock(s, 'band_verbunden', 0.35); await call('A3_ANR_08'); hangUp(); }
        else if (c === FIRST) await s.say('A3_ANR_04');
        else await s.say(tapes++ === 0 ? 'A3_ANR_05' : 'A3_ANR_06');
      } else if (held) {
        ctx.flags.set(c.flag!, true);
        await call(c.thanks!);
        if (c.flag === 'taxi') { s.cue('prop.change:winker', { rot: 90 }); shock(s, 'winker', 0.45); }
      } else await s.say('A3_ANR_07');
    }

    // Der letzte Anrufer hat nur eine Aufnahme: die Nachfrage des Spielers.
    await s.wait(1.5);
    await ring();
    unwave?.(); unwave = null;
    s.cue('lights.out:reception');
    s.sub('SUB_78');
    await s.say('A3_ANR_09');
    await pardon();
    const mine = async (): Promise<void> => { await s.clip(ctx.services.get('clips').hasAudio('WIE_BITTE') ? 'WIE_BITTE' : 'NAME', undefined, undefined, 'tape'); };
    await mine();
    await s.wait(0.9);
    await mine();
    shock(s, 'eigene_nachfrage', 0.5);
    await s.say('A3_ANR_10');
    let a: 'nod' | 'shake' | null = null;
    const g = s.goal(T('ZIEL_ANR_4'), { kind: 'do', sense: 'head', hint: T('ZIEL_ANR_4H') });
    for (let i = 0; i < 4 && a !== 'shake'; i++) {
      if (i) { ctx.completeness.give('give.noise', 1); await mine(); }
      a = await nodOrShake(s, 4);
    }
    s.clearGoal(g);
    hangUp();
  });
  await s.wait(1.4);
  await s.say('A3_ANR_11');
  await s.say('A3_ANR_12');
  s.next();
});
