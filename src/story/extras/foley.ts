/**
 * act2.foley: Geräuschkammer (docs/story.md, Abschnitt 20). Der Nachhall glaubt, was er hört. Die Reihenfolge aus dem Hörspiel lesen, ausatmen, und dann läuft zu dem Band ein Film (vertonung.ts). Beim Abhören ist ein Geräusch zu viel.
 */
import type { PhaseDef } from '@core';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { T } from './text';
import { move, sfx, situation } from './util';
import { vertonung } from './vertonung';

const SOUNDS = {
  KEYS: { obj: 'foley.keys', lampe: 'geraeusch_marke_schluessel', sfx: 'keys', sub: 'SUB_60', label: 'A2_FOL_L_KEYS' },
  STAIRS: { obj: 'foley.stairs', lampe: 'geraeusch_marke_treppe', sfx: 'foley_stairs', sub: 'SUB_61', label: 'A2_FOL_L_STAIRS' },
  GRAVEL: { obj: 'foley.gravel', lampe: 'geraeusch_marke_kies', sfx: 'foley_gravel', sub: 'SUB_62', label: 'A2_FOL_L_GRAVEL' },
  THUNDER: { obj: 'foley.thunder', lampe: 'geraeusch_marke_donner', sfx: 'foley_thunder', sub: 'SUB_63', label: 'A2_FOL_L_THUNDER' },
  DOOR: { obj: 'foley.door', lampe: 'geraeusch_marke_tuer', sfx: 'door_slam', sub: 'SUB_64', label: 'A2_FOL_L_DOOR' },
} as const;
type Sound = keyof typeof SOUNDS;
const ALL = Object.keys(SOUNDS) as Sound[];
/** Lösung des Hörspiels FUND_14_D. */
export const STORY_ORDER: readonly Sound[] = ['KEYS', 'STAIRS', 'GRAVEL', 'THUNDER', 'DOOR'];

const ring = (s: Script, k: Sound): void => { s.cue(`prop.play:${SOUNDS[k].obj}`); sfx(s, SOUNDS[k].sfx, SOUNDS[k].obj); s.sub(SOUNDS[k].sub); };

/** Die Lampe am Schild neben dem Gerät: 'bereit', 'gruen' (ist auf Band) oder 'rot' (blinkt und geht von selbst zurück). */
const lampe = (s: Script, k: Sound, an: 'aus' | 'bereit' | 'gruen' | 'rot'): void => move(s, SOUNDS[k].lampe, 'lampe', an);

/** Was ein Druck auf ein Gerät bedeutet. `order.slice(0, n)` ist schon auf Band; noch einmal dasselbe kostet nichts. */
export function judge(order: readonly Sound[], n: number, k: Sound): 'richtig' | 'schon' | 'falsch' {
  return order[n] === k ? 'richtig' : order.slice(0, n).includes(k) ? 'schon' : 'falsch';
}

/**
 * Der Spieler macht `order` nach. Jeder Druck zählt sofort, auch während jemand spricht, und das Gerät antwortet gleich: grüne oder
 * rote Lampe, Ton, Zeile im Bild. Was richtig war, bleibt auf Band. Nur auf dem schwersten Grad fängt man nach einem Fehler von vorn an.
 */
export async function repeat(s: Script, order: readonly Sound[], pressed: Sound[], goal: (n: number) => string, hint: string | undefined, onWrong: (misses: number) => void): Promise<void> {
  const streng = s.ctx.settings.difficulty === 'full', name = (k: Sound): string => T(SOUNDS[k].label);
  const say = (text: string): void => s.ctx.services.get('ui').notice(text, 'info');
  let n = 0, misses = 0;
  pressed.length = 0; // Ausprobiert, bevor es darauf ankam
  for (const k of order) lampe(s, k, 'bereit');
  while (n < order.length) {
    await s.task(goal(n), () => s.until(() => pressed.length > 0), { kind: 'do', rule: 'foley', hint });
    const k = pressed.shift()!, was = judge(order, n, k);
    if (was === 'schon') { say(T('A2_FOL_L_SCHON', { klang: name(k) })); continue; }
    if (was === 'richtig') {
      n++;
      lampe(s, k, 'gruen');
      sfx(s, 'signal_ok', undefined, 0.8);
      say(T('A2_FOL_L_LIST', { liste: order.slice(0, n).map(name).join(' · ') }));
      continue;
    }
    lampe(s, k, 'rot');
    sfx(s, 'task_fail');
    if (streng) { n = 0; for (const x of order) if (x !== k) lampe(s, x, 'bereit'); }
    say(T(streng ? 'A2_FOL_L_NEU' : 'A2_FOL_L_NEIN', { klang: name(k) }));
    onWrong(++misses);
  }
  await s.wait(0.9);
}

export const foley: PhaseDef = scene('act2.foley', 'act2', { spawn: 'hall', next: 'act2.darkroom', checkpoint: true, decay: 0.66 }, async (s) => {
  const { ctx } = s;
  await s.lead('zone.geraeuschkammer', T('ZIEL_FOL_1'), () => s.say('A2_FOL_01'));
  const pressed: Sound[] = [];
  const world = ALL.every((k) => s.obj(SOUNDS[k].obj));
  for (const k of ALL) {
    lampe(s, k, 'aus');
    s.offer(SOUNDS[k].obj, tr('Geräusch machen: {q}', { q: T(SOUNDS[k].label) }), () => { ring(s, k); pressed.push(k); }, false, { radius: 1.5, deg: 35 });
  }

  // Das Hörspiel: Die Reihenfolge steht in der Geschichte, nicht in der Satzfolge.
  s.cue('lamp.on:geraeuschkammer');
  await s.lead('foley.script', T('ZIEL_FOL_3'), () => s.sayAll('A2_FOL_02', 'A2_FOL_05'), { kind: 'use' });
  if (s.obj('foley.script')) {
    await s.task(T('ZIEL_FOL_3'), () => s.until(() => !!ctx.services.tryGet('mappe')?.hasFund('14')), { kind: 'use', target: 'foley.script' });
  }
  if (world) {
    await situation(s, 'foley', () => repeat(s, STORY_ORDER, pressed, (n) => T('ZIEL_FOL_4', { n }), T('ZIEL_FOL_4H'), (misses) => {
      ctx.completeness.give('give.noise', 2);
      if (misses > 1) return;
      // Nebenher: Wer es schon besser weiß, macht gleich weiter. „Noch mal von vorn“ stimmt nur auf dem schwersten Grad.
      void s.say('A2_FOL_06').then(() => (ctx.settings.difficulty === 'full' ? s.say('A2_FOL_07') : undefined)).catch(() => { /* Abschnitt verlassen */ });
    }));
  }

  // Der Mensch fehlt noch: ausatmen. Jedes hörbare Geräusch zählt, Atem erkennt nicht jedes Mikrofon.
  await s.lead('foley.mark', T('ZIEL_FIL_1'), () => s.say('A2_FOL_08'), { radius: 0.75 });
  await s.task(T('ZIEL_FOL_5'), () => s.hold(() => !ctx.sensors.mic.silent, 0.5, 14), { kind: 'do', sense: 'speak' });
  ctx.completeness.erase(5);
  await s.say('A2_FOL_12');
  await s.wait(0.8);

  // Das Band lief mit, und zu dem Band gibt es einen Film.
  const { gesagt } = await vertonung(s, STORY_ORDER.map((k) => ({ play: () => ring(s, k), wort: T(SOUNDS[k].label) })));
  if (!gesagt) { ctx.completeness.erase(3); ctx.services.get('ui').notice(T('A2_VER_U1'), 'info'); }
  await s.say('A2_FOL_14');
  s.next();
});
