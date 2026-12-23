/**
 * act4.memory, „Zeugenprobe“: Am Monitor im Archiv legt das Haus Sätze über diesen Durchlauf vor. Stimmt einer, sagt der Spieler etwas
 * (was, ist egal). Stimmt er nicht, schweigt er. Wer sich falsch erinnert, überlässt dem Andenken die Erinnerung.
 */
import type { MicState } from '@core';
import { tr } from '../../i18n/lang';
import { scene } from '../script';
import { T } from './text';
import { sfx, shock, shuffle, situation } from './util';

export interface Statement { id: string; truth: boolean; vars?: Record<string, string | number> }
export const ROUNDS = 6;

/** Sätze über das Haus, die jeder wissen kann. */
const FACTS: Statement[] = [
  { id: 'A4_ZEU_W1', truth: true }, { id: 'A4_ZEU_W2', truth: true }, { id: 'A4_ZEU_W3', truth: false }, { id: 'A4_ZEU_W4', truth: true },
  { id: 'A4_ZEU_W5', truth: false }, { id: 'A4_ZEU_W6', truth: true }, { id: 'A4_ZEU_W7', truth: false }, { id: 'A4_ZEU_W8', truth: false }, { id: 'A4_ZEU_W9', truth: true },
];

/** Sätze über das, was der Spieler selbst getan hat. Fehlt ein Flag (Abschnitt übersprungen), fehlt auch der Satz. */
export function personal(flag: (id: string) => unknown, rnd: () => number = Math.random): Statement[] {
  const out: Statement[] = [];
  if (flag('burned')) out.push({ id: 'A4_ZEU_P1', truth: flag('burned') === 'NAME' });
  if (flag('fixed')) {
    out.push({ id: 'A4_ZEU_P2', truth: flag('fixed') === 'margit' });
    out.push({ id: 'A4_ZEU_P3', truth: flag('phone_answered') === true });
  }
  const belief = flag('juna_glaube');
  if (belief) out.push({ id: 'A4_ZEU_P5', truth: belief === 'nod' });
  const code = String(flag('dark_code') ?? '');
  if (/^\d{4}$/.test(code)) {
    const truth = rnd() < 0.5, last = Number(code[3]);
    out.push({ id: 'A4_ZEU_P4', truth, vars: { n: truth ? last : (last % 9) + 1 } });
  }
  return out;
}

/** Sechs Sätze: höchstens drei eigene, zusammen drei wahre und drei falsche, gemischt. */
export function pick(flag: (id: string) => unknown, rnd: () => number = Math.random): Statement[] {
  const half = ROUNDS / 2, out: Statement[] = [];
  const room = (s: Statement): boolean => out.filter((o) => o.truth === s.truth).length < half;
  for (const s of shuffle(personal(flag, rnd), rnd)) if (out.length < half && room(s)) out.push(s);
  for (const s of shuffle(FACTS, rnd)) if (out.length < ROUNDS && room(s)) out.push(s);
  return shuffle(out, rnd);
}

/** Zeit zum Lesen, dann zum Antworten. Schweigen bis zum Ende gilt als „stimmt nicht“. */
const ANSWER_S = 7, SPOKEN_S = 0.35;
export const speaks = (m: Pick<MicState, 'voiceClass' | 'speaking'>): boolean => m.speaking || m.voiceClass === 'speech' || m.voiceClass === 'whisper' || m.voiceClass === 'shout';

/** Der Bildschirm bricht nicht selbst um: ein langer Satz in einer Zeile wäre unlesbar klein. */
export function wrap(text: string, width = 15): string {
  const lines: string[] = [''];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && last.length + 1 + word.length > width) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines.join('\n');
}

export const memory = scene('act4.memory', 'act4', { spawn: 'archive', next: 'act4.archive', checkpoint: true, decay: 0.92 }, async (s) => {
  const { ctx } = s, ui = ctx.services.get('ui');
  const show = (text: string): void => { s.cue('prop.on:archiv_monitor', { on: true }); s.cue('prop.text:archiv_monitor', { text: wrap(text) }); };
  show('0417\n?');
  await s.reach('zone.archive.screen', { fallbackWait: 1, goal: T('ZIEL_ZEU_1') });
  s.brief('witness');
  await s.say('A4_ZEU_01');
  await s.say('A4_ZEU_02');

  /** true: der Spieler hat gesprochen. */
  const ask = async (text: string, n: string, seconds: number): Promise<boolean> => {
    let voiced = 0, left = seconds;
    show(text);
    ui.subtitle(text, { speaker: `${tr('Zeugenprobe')} ${n}`, duration: seconds + 1 });
    const stop = s.every((dt) => {
      left -= dt;
      // Stimmen aus den Boxen zählen nicht als Antwort
      if (ctx.services.get('audio').voiceBusy?.() !== true && speaks(ctx.sensors.mic)) voiced += dt;
      ctx.bus.emit('coach:progress', { value: Math.max(0, left / seconds) });
    });
    try { return await s.until(() => voiced >= SPOKEN_S, seconds); }
    finally { stop(); ctx.bus.emit('coach:progress', { value: null }); ui.subtitle('', { duration: 0 }); }
  };

  let wrong = 0;
  await situation(s, 'zeugenprobe', async () => {
    const list = pick((id) => ctx.flags.get(id));
    for (const [i, st] of list.entries()) {
      const said = await s.task(T('ZIEL_ZEU_2'), () => ask(T(st.id, st.vars), `${i + 1}/${list.length}`, ANSWER_S), { kind: 'do', rule: 'witness', hint: T('ZIEL_ZEU_2H') });
      const right = said === st.truth;
      if (right) sfx(s, 'task_ok', 'archiv_monitor');
      else {
        wrong++;
        ctx.completeness.give('give.noise', 3);
        shock(s, 'zeugenprobe', 0.3);
      }
      show(T(right ? 'A4_ZEU_R' : 'A4_ZEU_F'));
      await s.wait(1.8);
      if (wrong === 1 && !right) await s.say('A4_ZEU_03');
    }
    // Der letzte Satz hat keine richtige Antwort. Jemand anderes sagt ja, bevor der Spieler fertig ist.
    const own = ['S1', 'S3', 'NAME'].find((n) => ctx.services.get('clips').hasAudio(n));
    const claimed = await s.task(T('ZIEL_ZEU_2'), () => ask(T('A4_ZEU_L'), '', 5), { kind: 'do' });
    if (!own || !ctx.services.get('clips').play(own, { effect: 'echo', volume: 0.8 })) sfx(s, 'whisper', 'archiv_monitor', 1);
    s.sub('SUB_83');
    show(T(claimed ? 'A4_ZEU_L1' : 'A4_ZEU_L2'));
    shock(s, 'zeugenprobe_ende', 0.55);
    await s.wait(3);
  });
  ctx.flags.set('witness', ROUNDS - wrong);
  if (!wrong) ctx.completeness.erase(5);
  await s.say(wrong ? 'A4_ZEU_05' : 'A4_ZEU_04');
  s.next();
});
