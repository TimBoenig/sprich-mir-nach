/**
 * Was nach jedem Ende kommt (docs/story.md, Abschnitt 14 „Finale“): „Die Wand“ vor dem Abspann, das Nachspiel danach.
 * Bilder und Stimme des Spielers liegen nur im Arbeitsspeicher. Ohne Kamera zeigt sein Monitor einen Umriss.
 */
import type { SoundHandle } from '@core';
import type { Script } from '../script';
import type { EndingKey, WallScene } from '../../film/wand';
import type {} from '../../extras'; // Dienst andenken
import { tr } from '../../i18n/lang';
import { film } from './film';

/** Ende C und Ende A mit der Einladung in der Tasche: Es hört wirklich auf. */
export const isSoft = (id: EndingKey, letterTaken: boolean): boolean => id === 'c' || (id === 'a' && letterTaken);

function sceneFor(s: Script, ending: EndingKey): WallScene {
  const { ctx } = s;
  return {
    ending,
    soft: isSoft(ending, !!ctx.flags.get('letter_taken')),
    percent: ctx.completeness.value,
    shots: ctx.services.tryGet('andenken')?.shots(8) ?? [],
    noPicture: tr('KEIN BILD'),
  };
}

/** Wartet auf eine Sekunde im laufenden Film; false, wenn er vorher endet. */
async function atSecond(s: Script, at: number, over: () => boolean): Promise<boolean> {
  await s.until(() => over() || (s.ctx.services.tryGet('film')?.clock ?? 0) >= at, 60);
  return !over();
}

/** Eigene Aufnahmen über dem Film: [Sekunde, Clip, Lautstärke, Klang]. Verstummt, wenn der Film endet oder übersprungen wird. */
type Cue = readonly [at: number, clip: string, volume: number, effect: string];
async function withVoice(s: Script, cues: readonly Cue[], run: Promise<void>): Promise<void> {
  const clips = s.ctx.services.get('clips');
  const running: SoundHandle[] = [];
  let over = false;
  void (async () => {
    for (const [at, clip, volume, effect] of cues) {
      if (!await atSecond(s, at, () => over)) return;
      const h = clips.hasAudio(clip) ? clips.play(clip, { effect, volume }) : null;
      if (h) running.push(h);
    }
  })().catch(() => { /* Abschnitt verlassen */ });
  try { await run; } finally { over = true; for (const h of running) h.stop(); }
}

/** Dein Band, dann alle 417 Monitore. Zeitpunkte passend zu CUT in src/film/wand.ts. */
export async function finale(s: Script, ending: EndingKey): Promise<void> {
  const scene = sceneFor(s, ending);
  const cues: Cue[] = [[2, 'S1', 0.8, 'tape'], [4.6, 'S3', 0.8, 'tape'], [7.2, 'S6', 0.8, 'tape']];
  // Ende B: Wenn alle dein Gesicht haben, haben auch alle deine Stimme.
  if (ending === 'b') cues.push([22.6, 'S1', 0.7, 'tape'], [22.9, 'S1', 0.6, 'whisper'], [23.3, 'S1', 0.7, 'choir'], [23.8, 'S1', 0.6, 'tape'], [24.2, 'S1', 0.7, 'choir']);
  if (scene.soft) await withVoice(s, cues.slice(0, 3), film(s, 'wand_still', scene));
  else await withVoice(s, cues, film(s, 'wand', scene));
}

/** Nach dem Abspann, bevor das Hauptmenü kommt. */
export async function afterCredits(s: Script, ending: EndingKey): Promise<void> {
  const scene = sceneFor(s, ending);
  let over = false;
  const talk = async (): Promise<void> => {
    if (!await atSecond(s, 2.6, () => over)) return;
    if (ending === 'c') { await s.say('A4_LIED_09'); return; }
    if (ending === 'd') { if (await atSecond(s, 4.5, () => over)) await s.say('A4_TUE_02'); return; }
    if (ending === 'b') { await s.say('EB_08'); return; }
    if (scene.soft) { await s.hum('full'); return; }
    // Es sitzt schon der Nächste in der Kabine.
    await s.say('A1_FUER_01');
    // Nicht der Name: Den hat der Spieler am Ofen verbrannt oder im Lichtstudio gelöscht. Hier antwortet der Clip auf genau diese Frage.
    const answer = ['FUER', 'S1'].find((n) => s.ctx.services.get('clips').hasAudio(n));
    if (!over && answer) await s.clip(answer);
  };
  void talk().catch(() => { /* Abschnitt verlassen */ });
  // Nicht auf die Stimmen warten: Nach dem Film kommt sofort das Hauptmenü, sonst stünde man noch einmal im Haus.
  try { await film(s, 'nachspiel', scene); } finally { over = true; }
}
