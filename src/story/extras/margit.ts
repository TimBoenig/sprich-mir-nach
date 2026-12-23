/**
 * act4.margit: Margit bekommt Gesicht und Namen zurück und hält das Haus in Schach (docs/story.md, Abschnitt 20).
 * Was sie bei jedem Satz tut (Hände, Blick, Tränen), steht in src/world/style/spiel.ts.
 * copyLines: Was die Kopie an der Tür sagt, hängt vom Heizungskeller und vom Schlafsaal ab.
 */
import type { PhaseDef } from '@core';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { Buehne } from './buehne';
import { heran, nahaufnahme } from './nahaufnahme';
import { T } from './text';
import { move, sfx, shock, situation } from './util';

/** Deckenlampe neben ihr. */
const LAMPE = 0, HELL = 1.05;
const CROWD: [number, number][] = [[2.7, 3.9], [3.2, 4.8], [5.2, 3.9], [5.9, 4.7], [3.1, 3.0], [5.4, 2.9], [6.4, 3.7]];

export async function copyLines(s: Script): Promise<void> {
  const burned = ({ NAME: 'A4_MAR_B1', LACHEN: 'A4_MAR_B2', FOTO_SCHLAF: 'A4_MAR_B3' } as Record<string, string>)[String(s.ctx.flags.get('burned', ''))];
  // Fehlt ihr Name oder Lachen, merkt sie es erst bei der Probe (duell.ts)
  if (burned && (burned === 'A4_MAR_B3' || s.ctx.flags.get('door_proben'))) await s.say(burned);
  const q5 = s.ctx.flags.get('dorm_q5');
  if (q5 === 'nod') await s.say('A4_MAR_Q1');
  else if (q5 === 'shake') await s.say('A4_MAR_Q2');
  if (s.ctx.flags.get('fixed') === 'du') await s.say('A4_TUE_F');
}

/** Der Gips springt, und darunter ist sie wieder. Von hier bis „Setzen!“ gehört das Bild ihr: keine Auftritte, kein Flackern. */
async function zurueck(s: Script): Promise<void> {
  const { ctx } = s, buehne = new Buehne(ctx), gesicht = buehne.gesicht('margit_tuer');
  sfx(s, 'glass_crack', 'margit_tuer', 0.9);
  shock(s, 'margit_gesicht', 0.3);
  s.cue('sfx:flicker');
  move(s, 'margit_tuer', 'maske', false);
  move(s, 'margit_tuer', 'setZustand', 'heil');
  move(s, 'margit_tuer', 'setPose', 'hoeflich', 1.4);
  move(s, 'margit_tuer', 'moment', 'erwacht');
  // Eine einzige Lampe geht über ihr an, der Raum bekommt Farbe zurück, und man kommt ihr so nah, dass man jedes Zögern sieht
  s.decay(0.5);
  buehne.lamp('empfang', LAMPE, true, { level: HELL, fade: 1.6 });
  const dabei = !!gesicht && gesicht.distanceTo(ctx.player.eyePosition()) < 4, bild = nahaufnahme(s, 'empfang', dabei);
  try {
    if (gesicht) {
      void ctx.player.lookAt(gesicht, 1);
      bild.zeige({ seconds: 11, path: heran(s, gesicht, 0.85), look: [gesicht.x, gesicht.y - 0.07, gesicht.z], fov: [60, 44] });
    }
    await s.wait(2.8);
    await s.say('A4_MAR_04');
  } finally { bild.ende(); }
  const nochmal = nahaufnahme(s, 'empfang', dabei);
  if (ctx.flags.get('fixed') === 'margit') await s.say('A4_MAR_F');
  await s.say('A4_MAR_05');
  // Warum der Spieler hier ist: Sie hat in der Kabine an ihn gedacht. Das sagt sie ihm ins Gesicht
  try {
    const da = buehne.gesicht('margit_tuer');
    if (da) nochmal.zeige({ seconds: 13, path: heran(s, da, 0.75), look: [da.x, da.y - 0.05, da.z], fov: [58, 40] });
    await s.say('A4_MAR_08');
    await s.wait(1.2);
  } finally { nochmal.ende(); }
  // „Setzen, alle miteinander!“: Sie dreht sich zur Klasse, hebt den Finger, und einer nach dem anderen geht in die Knie
  const lesson = s.say('A4_MAR_06');
  await s.wait(3.6);
  s.cue('prop.change:margit_tuer', { rot: 0 });
  move(s, 'margit_tuer', 'releaseHead');
  move(s, 'margit_tuer', 'setPose', 'locker', 0.8);
  await s.wait(0.9);
  move(s, 'margit_tuer', 'setGeste', 'mahnen');
  for (const [i] of CROWD.entries()) { s.cue(`actor.arms:menge_${i}`, { l: 0 }); move(s, `menge_${i}`, 'setPose', 'kauern', 0.7); await s.wait(0.22); }
  await lesson;
}

export const margit: PhaseDef = scene('act4.margit', 'act4', { spawn: 'hall', next: 'act4.door', checkpoint: true, decay: 0.98 }, async (s) => {
  const { ctx } = s;
  CROWD.forEach(([x, z], i) => { s.cue(`actor.place:menge_${i}`, { room: 'empfang', x, z, rot: 180, params: { scale: 0.94 + (i % 3) * 0.04 } }); s.cue(`actor.arms:menge_${i}`, { l: 45 }); });
  s.cue('actor.place:margit_tuer', { room: 'empfang', x: 4.1, z: 3.0, rot: 180, params: { wer: 'margit' } });
  // Bis man ihr Gesicht und Namen gibt, bleibt sie leer, auch wenn es heller wird
  move(s, 'margit_tuer', 'setZustand', 'leer');
  await s.reach('zone.reception', { fallbackWait: 1, goal: tr('Geh zum Empfang. Dort ist die Tür nach draußen.') });
  shock(s, 'margit_steht', 0.4);
  s.cue('sfx:gong');
  await s.say('A4_UHR_05');
  await s.lead('margit_tuer', T('ZIEL_MAR_1'), () => s.say('A4_MAR_01'), { kind: 'use', prompt: T('A4_MAR_02') });
  await s.interact('margit_tuer', T('A4_MAR_02'), { fallbackWait: 1, goal: T('ZIEL_MAR_1') });
  sfx(s, 'pickup');
  s.cue('actor.arms:margit_tuer', { l: 0 });
  move(s, 'margit_tuer', 'moment', 'haelt_still');
  move(s, 'margit_tuer', 'maske', true);
  move(s, 'margit_tuer', 'setPose', 'gerade', 1.2);
  await s.wait(0.8);
  await s.say('A4_MAR_03');
  await s.speech(0.6, 20, undefined, T('ZIEL_MAR_2'));
  await situation(s, 'margit', () => zurueck(s));
  sfx(s, 'bed_creak');
  ctx.flags.set('margit_free', true);
  ctx.completeness.erase(ctx.flags.get('fixed') === 'margit' ? 12 : 8);
  await s.wait(1);
  await s.say('A4_MAR_07');
  new Buehne(ctx).lamp('empfang', LAMPE, false, { level: HELL, fade: 4 });
  // Sie geht nicht weg, sondern hat Aufsicht, bis die Tür offen ist
  s.next();
});
