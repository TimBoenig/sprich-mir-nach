/**
 * act3.mask: Maskenraum (docs/story.md, Abschnitt 20). Fünf Masken behaupten, Margit zu sein; das Buch der Maskenbildnerin
 * und ihre Sprachnotizen verraten die echte. Danach bleibt der Spieler bei vier Witzen ernst.
 */
import type { PhaseDef } from '@core';
import { tr } from '../../i18n/lang';
import { playTape } from '../phases/act1';
import { scene, type Script } from '../script';
import { T } from './text';
import { move, shock, sfx, situation } from './util';

const MASKS: { obj: string; line: string; real?: boolean }[] = [
  { obj: 'mask.0388', line: 'A3_MAS_M1' }, { obj: 'mask.0402', line: 'A3_MAS_M2' }, { obj: 'mask.0411', line: 'A3_MAS_M3' },
  { obj: 'mask.0415', line: 'A3_MAS_M4', real: true }, { obj: 'mask.0416', line: 'A3_MAS_M5' },
];
const JOKES = ['A3_MAS_W1', 'A3_MAS_W2', 'A3_MAS_W3', 'A3_MAS_W4'];

/** Erst anhören, dann abnehmen. Fertig, wenn die echte Maske genommen ist. */
async function findMargit(s: Script): Promise<void> {
  const { ctx } = s;
  const heard = new Set<string>();
  let busy = false, done = false, misses = 0;
  const tell = (): void => s.count(heard.size, MASKS.length, tr('{n} von {max} angehört', { n: heard.size, max: MASKS.length }));
  const use = async (m: (typeof MASKS)[number]): Promise<void> => {
    if (busy || done) return;
    busy = true;
    try {
      if (!heard.has(m.obj)) {
        // Solange sie spricht, sind die Augen offen.
        move(s, m.obj, 'setOpen', true);
        try { await s.say(m.line); } finally { move(s, m.obj, 'setOpen', null); }
        heard.add(m.obj);
        tell();
        return;
      }
      if (m.real) { done = true; s.cue('prop.show:mask.0415', { on: false }); sfx(s, 'pickup'); return; }
      misses++;
      ctx.completeness.give('give.looked', 4);
      sfx(s, 'glass_crack', m.obj);
      s.cue(`prop.show:${m.obj}`, { on: false });
      shock(s, 'maske_falsch', 0.6);
      if (misses === 1) await s.say('A3_MAS_04');
    } catch { /* Abschnitt verlassen */ } finally { busy = false; }
  };
  const offs = MASKS.flatMap((m) => {
    const object = s.obj(m.obj);
    return object ? [ctx.interaction.add({ id: `act3.mask:${m.obj}`, object, prompt: () => (busy ? null : heard.has(m.obj) ? tr('Maske abnehmen') : tr('Maske anhören')), onInteract: () => { void use(m); } })] : [];
  });
  try {
    await s.task(T('ZIEL_MAS_2'), () => s.until(() => done), { kind: 'use', hiddenWay: true, rule: 'masks', target: 'mask.book', hint: T('ZIEL_MAS_2H') });
  } finally { for (const off of offs) off(); }
}

export const mask: PhaseDef = scene('act3.mask', 'act3', { spawn: 'cutting', next: 'act3.fakejuna', checkpoint: true, decay: 0.77 }, async (s) => {
  const { ctx } = s;
  const cam = ctx.sensors.camera;
  // Das Band liegt nebenan im Schneideraum. Angeboten wird es hier, denn act3.cutting endet, sobald Juna davon erzählt hat.
  s.offer('cutting.tape3', tr('Diktatband 3 anhören'), () => void playTape(s, 3));
  await s.lead('zone.maske', T('ZIEL_MAS_1'), () => s.say('A3_MAS_01'));
  await s.say('A3_MAS_02');
  await s.say('A3_MAS_03');
  if (s.obj('mask.0415')) await findMargit(s);
  await s.say('A3_MAS_05', { hum: false });
  ctx.flags.set('has_mask', true);
  await s.lead('mask.0417', T('ZIEL_MAS_3'), () => s.say('A3_MAS_06'), { kind: 'use', prompt: tr('Maske abnehmen') });

  // Die eigene Maske. Der Abdruck läuft: nicht lächeln.
  await s.interact('mask.0417', tr('Maske abnehmen'), { fallbackWait: 1, goal: T('ZIEL_MAS_3') });
  await s.clip('S7');
  s.cue('door.lock:tuer_maske');
  s.cue('lamp.on:maske');
  ctx.player.movementLocked = true;
  let smiles = 0;
  try {
    s.brief('stoneface');
    await s.say('A3_MAS_07');
    await s.say('A3_MAS_08');
    await situation(s, 'maske', () => s.task(T('ZIEL_MAS_4'), async () => {
      let held = 0, broke = false;
      const stop = s.every((dt) => { held = cam.smiling ? held + dt : 0; if (held > 0.45) broke = true; });
      try {
        for (const joke of JOKES) for (let round = 0; round < 3; round++) {
          broke = false;
          const nth = JOKES.indexOf(joke) + 1;
          s.count(nth, JOKES.length, tr('Witz {n} von {max}', { n: nth, max: JOKES.length }));
          await s.say(joke);
          if (joke === 'A3_MAS_W3' && round === 0) sfx(s, 'knock', 'mask.0417');
          if (joke === 'A3_MAS_W4') sfx(s, 'child_laugh', 'mask.0388', 0.8);
          await s.until(() => broke, 3.5);
          if (!broke) break;
          smiles++;
          ctx.completeness.give('give.smile', 3);
          shock(s, 'maske_gelaechelt', 0.4);
          await s.say('A3_MAS_09');
          await s.until(() => !cam.smiling, 6);
        }
      } finally { stop(); }
    }, { kind: 'do', sense: 'stopSmile', rule: 'stoneface' }));
  } finally { ctx.player.movementLocked = false; s.cue('door.unlock:tuer_maske'); }
  s.cue('lamp.off:maske');
  for (const i of [1, 2]) s.cue(`prop.text:maske_platz_${i}`, { text: tr('Lach doch') });
  await s.lead('zone.backhouse', tr('Geh zurück ins Hinterhaus'), async () => {
    await s.say('A3_MAS_10');
    if (smiles <= 1) { ctx.completeness.erase(smiles ? 3 : 5); await s.say('A3_MAS_11'); }
  });
  s.next();
});
