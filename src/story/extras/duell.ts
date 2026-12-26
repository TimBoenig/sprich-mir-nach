/**
 * act4.door, der Abschlussabgleich: Spieler und Kopie stehen nebeneinander vor der Tür, das Haus prüft beide.
 * Drei Proben (Lächeln, Name, Summen) kann die Kopie auch, weil sie alles davon hat. Hat der Spieler Name oder Lachen im
 * Heizungskeller verbrannt, bleibt sie dort stecken: Dann genügt der Tür danach ein neues Gesicht statt zwei.
 * Wer nach Ende B wiederkommt, steigt gleich bei den Gesichtern ein (Flag `door_proben`).
 */
import type { Script } from '../script';
import { tr } from '../../i18n/lang';
import { horror } from '../horror';
import { aside, move, sfx } from './util';

const KOPIE = 'andenken_tuer';

/** Eine Probe: Das Haus verlangt etwas, der Spieler tut es (oder nicht), dann ist die Kopie dran. Gibt true zurück, wenn sie es nicht kann. */
async function probe(s: Script, frage: string, spieler: () => Promise<unknown>, kopie: () => Promise<void>, fehlt?: string): Promise<boolean> {
  await s.say(frage);
  await spieler();
  await s.wait(0.6);
  move(s, KOPIE, 'setHead', 0, 0, 0);
  if (!fehlt) { await kopie(); await s.wait(0.5); return false; }
  // Es holt Luft, und es kommt nichts
  move(s, KOPIE, 'setFace', 'offen');
  await s.wait(1.4);
  await s.say(fehlt);
  move(s, KOPIE, 'setFace', null);
  sfx(s, 'keys', KOPIE);
  await s.wait(0.6);
  return true;
}

export async function duell(s: Script): Promise<'passed' | 'failed'> {
  const { ctx } = s, burned = ctx.flags.get('burned');
  let need = 2;
  await s.lead(KOPIE, tr('Tritt neben deine Kopie vor die Tür'), () => s.say('A4_TUE_01'), { radius: 2.4 });
  s.cue('room.lights:empfang', { on: true });
  sfx(s, 'switch');
  s.decay(0.45); // Beide Gesichter müssen zu erkennen sein
  move(s, KOPIE, 'setPose', 'gerade');
  if (!ctx.flags.get('door_proben')) {
    const stockt = [
      await probe(s, 'A4_TUE_02', () => s.task(tr('Lächle, oder lass es'), () => s.until(() => s.smiles(), 7), { kind: 'do', sense: 'smile', noSign: true }), async () => {
        move(s, KOPIE, 'setFace', 'offen'); await s.wait(1.8); move(s, KOPIE, 'setFace', null);
      }, burned === 'LACHEN' ? 'A4_MAR_B2' : undefined),
      await probe(s, 'A4_TUE_03', () => s.speech(0.4, 9, undefined, tr('Sag deinen Namen'), 'speak', { noSign: true }), () => s.clip('NAME'), burned === 'NAME' ? 'A4_MAR_B1' : undefined),
      await probe(s, 'A4_TUE_04', () => s.task(tr('Summ einen Ton'), () => s.until(() => ctx.sensors.mic.humming, 9), { kind: 'do', sense: 'hum', noSign: true }), () => s.clip('SUMMEN')),
    ].some(Boolean);
    ctx.flags.set('door_proben', stockt ? 'stockt' : 'gleich');
    if (!stockt) await s.say('A4_TUE_05');
    await s.say('A4_TUE_12');
  }
  if (ctx.flags.get('door_proben') === 'stockt') need = 1;
  await s.say('A4_TUE_06');
  s.brief('door');

  let shown = 0, bitten = false;
  const offen: (() => void)[] = [];
  offen.push(ctx.bus.on('horror:event', (e) => {
    if (e.type === 'line' && e.id === 'door.copied') { move(s, KOPIE, 'setFace', 'offen'); ctx.timers.after(2, () => aside(s, 'A4_TUE_10'), s.phaseId); }
    if (e.type !== 'sound' || e.cue !== 'door_lock_click') return;
    s.count(++shown, need);
    move(s, KOPIE, 'setFace', 'schrei');
    if (shown < need) { bitten = true; aside(s, 'A4_TUE_15'); }
  }));
  // Je länger es dauert, desto mehr bettelt sie. Juna hilft einmal
  const t0 = ctx.time.now, rest: [number, string][] = [[9, 'A4_TUE_13'], [20, 'A4_TUE_08'], [30, 'A4_TUE_14']];
  offen.push(s.every(() => { if (rest.length && ctx.time.now - t0 > rest[0][0]) { const id = rest.shift()![1]; if (!bitten || id === 'A4_TUE_08') aside(s, id); } }));
  try {
    const r = await s.task(need === 1 ? tr('Zeig der Tür eine Grimasse, die das Haus noch nie gesehen hat') : tr('Zeig der Tür zwei Grimassen, die das Haus noch nie gesehen hat'), () => horror(ctx).exitDoor({ id: 'door', need }),
      { kind: 'do', sense: 'grimace', rule: 'door', hint: tr('Zwinkern, Backen aufblasen, Kussmund oder Augenbrauen hoch. Jede kurz halten. Nicht lächeln, das kennt es schon.') });
    s.check();
    if (r === 'passed') { move(s, KOPIE, 'setPose', 'haengend', 1.2); await s.say('A4_TUE_09'); }
    return r;
  } finally { for (const o of offen) o(); }
}
