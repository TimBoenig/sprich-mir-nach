/**
 * Fassung 4, der rote Faden „Für wen“: In Akt 1 nennt der Spieler den Menschen, für den sein Andenken ist (Clip FUER).
 * Der Name kommt in Akt 3 aus fremdem Mund zurück, und in Akt 4 ist klar, wozu: Dieser Mensch ist als Gast 0418 eingeladen,
 * mit der Stimme des Spielers. Wer am Ausgang an den Brief denkt, hält die Kette an. Daran erinnert dort niemand.
 *
 * Der Clip liegt wie alle Clips nur im Arbeitsspeicher. Fehlt er (nichts gesagt, geladener Spielstand), gibt es eigene Sätze.
 */
import type { Script } from '../script';
import { T } from './text';
import { film } from './film';
import { sfx, shock } from './util';

const CLIP = 'FUER';

export const recorded = (s: Script): boolean => !!s.ctx.flags.get('fuer_named') && s.ctx.services.get('clips').hasAudio(CLIP);
/** Den Namen abspielen, wenn es ihn gibt. */
export async function playFor(s: Script): Promise<void> { if (recorded(s)) await s.clip(CLIP); }

/** Akt 1, Kabine: „Und für wen ist es?“ */
export async function askForWhom(s: Script): Promise<void> {
  await s.say('A1_FUER_01');
  s.ui('A1_FUER_H');
  const named = await s.takeVoice(CLIP, () => s.speech(0.35, 12, undefined, T('A1_FUER_Z')));
  s.ctx.flags.set('fuer_named', named);
  await s.say(named ? 'A1_FUER_02' : 'A1_FUER_03');
}

/** Akt 3, Sendeschluss: Das Andenken weiß, für wen es ist. */
export async function forWhomOnTv(s: Script): Promise<void> {
  if (!s.ctx.flags.get('fuer_named')) { await s.say('A3_TV_11'); return; }
  await s.say('A3_TV_10');
  await playFor(s);
}

/** Akt 4, Archiv: die oberste Karteikarte und die Einladung für 0418, gesprochen vom Spieler. */
export async function invitation(s: Script): Promise<void> {
  const { ctx } = s;
  const mappe = ctx.services.tryGet('mappe');
  if (mappe?.hasFund('18')) return;
  await s.interact('archive.card', T('MAPPE_10'), { fallbackWait: 1, goal: T('A4_KOP_Z2') });
  s.sign('A4_ARC_09');
  // Erst die eigene Karte: So ist der Spieler hergekommen. Dann die nächste: So kommt der Nächste her.
  await mappe?.showDoc(T('FUND_23_T'), T('FUND_23_D'));
  mappe?.fund('23');
  await s.sayAll('A4_ARC_10', 'A4_ARC_12');
  await mappe?.showDoc(T('FUND_18_T'), T('FUND_18_D'));
  s.check();
  await s.wait(0.8);
  sfx(s, 'gong');
  await s.say('A4_EIN_0');
  await s.say('A4_EIN_1');
  if (recorded(s)) { await playFor(s); shock(s, 'einladung', 0.6); }
  await s.sayAll('A4_EIN_2', 'A4_EIN_3', 'A4_EIN_4');
  await s.wait(1);
  await s.say(ctx.flags.get('fuer_named') ? 'A4_KOP_05' : 'A4_KOP_05B');
  await s.say('A4_KOP_06');
  mappe?.fund('18');
}

/** Akt 4, Ausgang: Die Tür ist offen, im Drucker liegt der Brief. Absichtlich kein Hinweis darauf. */
export async function theLetter(s: Script): Promise<void> {
  const { ctx } = s;
  s.cue('door.open:exit');
  if (!s.obj('zone.forecourt.door')) return;
  sfx(s, 'printer', 'reception.printer');
  s.cue('prop.call:empfang_drucker', { fn: 'print', args: [T('FUND_18_T')] });
  let talk: Promise<void> | null = null;
  s.offer('reception.printer', T('A4_LET_P'), () => {
    ctx.flags.set('letter_taken', true);
    s.cue('prop.call:empfang_drucker', { fn: 'takeCard' });
    talk = (async () => { await s.say('A4_LET_02'); await s.say('A4_LET_01'); })().catch(() => { /* Abschnitt verlassen */ });
  });
  await s.reach('zone.forecourt.door', { timeout: 150, goal: T('A4_LET_Z') });
  if (talk) await talk;
}

/** Ende A: Was aus der Einladung geworden ist. */
export async function letterEpilogue(s: Script): Promise<void> {
  await s.wait(3);
  if (s.ctx.flags.get('letter_taken')) {
    await film(s, 'heimweg');
    s.ui('EA_12');
    s.ctx.bus.emit('story:achievement', { id: 'ERF_23' });
    return;
  }
  await film(s, 'brief');
  s.ui('EA_13');
  await s.wait(4);
  await playFor(s);
  await s.clip('S6', T('A4_EIN_2'));
}
