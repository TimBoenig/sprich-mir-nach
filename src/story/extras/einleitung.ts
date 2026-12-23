/**
 * Einleitung beim neuen Spiel: Vorspannfilm (Fahrt, Kassette), dann Kamerafahrten durch Straße und Haus, während das Band
 * erklärt, wer man ist, wo man ist und worum es geht. Danach das Formular und `arrival`: die Kamera landet im Spieler.
 * Die Musik ist auf diese Schnitte komponiert (`mus_einleitung`): Längen nur zusammen mit ihr ändern.
 */
import type { Shot } from '../../kino';
import type { Script } from '../script';
import type { AudioApi } from '@core/types';
import { tr } from '../../i18n/lang';
import { film } from './film';

/** Filmmusik des Audio-Moduls. scoreTime: laufende Sekunde, null ohne Musik. */
type Score = AudioApi & { prepareScore?(id: string): unknown; playScore?(id: string, o?: { fade?: number }): unknown; stopScore?(fade?: number): void; readonly scoreTime?: number | null };
type Stage = { warm?(rooms: readonly string[]): void; world?: { room(id: string): { props: Map<string, { api: Record<string, ((...a: number[]) => void) | undefined> }> } | undefined } };

/** Räume, durch die die Kamera fährt: Ihre Bilder werden während des Films geladen. */
const ROOMS = ['empfang', 'wartezimmer', 'sonnengang', 'lichtstudio', 'stimmkabine_1', 'regie', 'rohlingslager'];
/** Sekunde im dunklen Lager, in der das Licht angeht und alle zur Kamera sehen. */
const TURN = 3.2;
/** Sekunde, in der die Blende der Studiokamera zufällt */
const BLINZELN = 3.6;
const END: [number, number, number] = [7.1, 1.55, -12.1];

const kino = (s: Script) => s.ctx.services.tryGet('kino');
const voice = (s: Script, id: string): void => { void s.say(id, { wait: false, label: tr('Einladung auf Band') }).catch(() => { /* Abschnitt verlassen */ }); };

const sonne = (s: Script, an: boolean): void => { for (const id of ['empfang_sonne', 'bau_empfang_decke']) s.cue(`prop.call:${id}`, { fn: 'setTalk', args: [an] }); };

export function introShots(s: Script): Shot[] {
  const stage = s.ctx.services.tryGet('worldStage' as never) as Stage | null;
  const guests = () => [...(stage?.world?.room('rohlingslager')?.props ?? [])].filter(([id]) => id.startsWith('lager_r_')).map(([, p]) => p.api);
  let turned = false, geblinzelt = false;
  return [
    { // Straße aus der Luft, hinunter vor das Tor
      seconds: 10, path: [[16, 17, 46], [9, 12, 34], [5.5, 7, 26], [4, 2.1, 17.5]], look: [[4, 1, 0], [4, 1.5, 0]], fov: [42, 46], room: 'vorplatz', fadeIn: { seconds: 1.2 },
      card: { kicker: tr('Wo du bist'), title: 'Studio Morgenrot', text: tr('Stimmen, die bleiben.'), at: 2.2 },
      onStart: () => { s.cue('door.open:forecourt'); voice(s, 'A0_EIN_02'); },
    },
    { // durch das Tor und die offene Glastür an den Empfang
      seconds: 5.5, path: [[4, 1.7, 13], [4, 1.55, 7.2], [3.9, 1.5, 3.3]], look: [[4, 1.5, 0], [3.2, 1.5, 0.6], [0.5, 1.52, 2.45]], fov: [50, 45], ease: 'out', shake: 0.4,
      card: { kicker: tr('Wer du bist'), title: tr('Gast Nr. 0417'), at: 0.8 },
      // Die Sonne hinter dem Tresen steigt mit der Stimme
      onStart: () => { voice(s, 'A0_EIN_03'); sonne(s, true); },
      onEnd: () => { s.cue('door.lock:forecourt'); sonne(s, false); },
    },
    { // die Musterfigur sieht zurück
      seconds: 6, path: [[8.4, 1.5, -6.4], [7.6, 1.6, -5.9]], look: [[6.9, 1.45, -5.1], [6.9, 1.62, -5.1]], fov: [45, 30],
      card: { kicker: tr('Worum es geht'), title: tr('Dein Andenken'), text: tr('Eine Kopie von dir'), at: 0.8 },
      onStart: () => voice(s, 'A0_EIN_04'),
    },
    { // das Ohr
      seconds: 4.8, path: [[1.0, 1.45, -7.5], [0.72, 1.5, -7.05]], look: [[0.2, 1.45, -6.3], [0.2, 1.5, -6.3]], fov: [40, 28],
      onStart: () => { s.cue('lamp.on:booth1'); voice(s, 'A0_EIN_05'); },
      onEnd: () => { s.cue('lamp.off:booth1'); },
    },
    { // das Auge
      seconds: 4.8, path: [[11.2, 1.35, -7.5], [10.2, 1.33, -7.5]], look: [9.3, 1.32, -7.5], fov: [36, 24],
      onStart: () => voice(s, 'A0_EIN_06'),
      // Kurz vor dem Glas blinzelt es
      onFrame: (t) => { if (t < BLINZELN || geblinzelt) return; geblinzelt = true; s.cue('prop.call:light.camera', { fn: 'blitz' }); },
    },
    { // der lange Gang
      seconds: 8, path: [[4.3, 1.5, -0.9], [4.3, 1.5, -13.5]], look: [4.3, 1.5, -24], fov: [58, 44], shake: 0.3,
      card: { kicker: tr('Was du tust'), title: tr('Folge Juna'), text: tr('der Stimme aus den Lautsprechern'), at: 0.8 },
      onStart: () => voice(s, 'A0_EIN_07'),
    },
    { // an allen Gesichtern vorbei zum leeren Rahmen
      seconds: 5, path: [[9.6, 1.85, 1.7], [11.2, 1.6, 1.5], [12.3, 1.45, 1.05]], look: [[9.6, 1.85, 0], [11.4, 1.5, 0], [12.6, 1.4, 0]], fov: [42, 34],
      onStart: () => voice(s, 'A0_EIN_08'),
    },
    { // und hier sind sie
      seconds: 5, path: [[6.7, 1.55, -11.6], END], look: [[11, 1.5, -15], [11, 1.55, -15]], fov: [46, 38], ease: 'linear', shake: 0.5, fadeIn: { seconds: 0.5 },
      onStart: () => { s.cue('ambient:0.8'); voice(s, 'A0_EIN_09'); },
      onFrame: (t) => {
        if (t < TURN || turned) return;
        turned = true;
        for (const g of guests()) g.lookAt?.(END[0], END[2], 85);
        s.cue('room.lights:rohlingslager', { on: true });
        s.ctx.services.tryGet('audio')?.play('power_up', { volume: 0.7 });
      },
      onEnd: () => { for (const g of guests()) g.releaseHead?.(); s.cue('ambient:1'); s.cue('room.lights:rohlingslager', { on: false }); },
    },
    { // Titel auf Schwarz
      seconds: 4.5, path: END, look: [11, 1.55, -15], fadeOut: { seconds: 1e9 }, card: { title: tr('SPRICH MIR NACH'), place: 'title', at: 0.5, until: 4 },
    },
  ];
}

export async function introduction(s: Script): Promise<void> {
  const { ctx } = s, audio = ctx.services.tryGet('audio') as Score | null;
  (ctx.services.tryGet('worldStage' as never) as Stage | null)?.warm?.(ROOMS);
  audio?.prepareScore?.('mus_einleitung');
  let over = false;
  const tape = (async () => {
    if (await s.until(() => over || (ctx.services.tryGet('film')?.clock ?? 0) >= 5.3) && !over) voice(s, 'A0_EIN_01');
  })().catch(() => { /* Abschnitt verlassen */ });
  await film(s, 'vorspann');
  over = true;
  await tape;
  const hush = (): void => { audio?.stopVoice?.(); ctx.services.get('ui').subtitle(''); };
  hush();
  s.cue('situation.on:film'); // Ruhe im Haus, solange man nichts tun kann
  try {
    audio?.playScore?.('mus_einleitung', { fade: 0.3 });
    // Schwarz bleibt stehen, bis das Formular davor liegt.
    if (await kino(s)?.play(introShots(s), { hold: 'black', follow: () => audio?.scoreTime ?? 0 }) !== 'end') { audio?.stopScore?.(0.6); hush(); }
  } finally { s.cue('situation.off:film'); }
  s.check();
}

/** Nach der Unterschrift: Die Kamera kommt von der Straße herein und landet in den Augen des Spielers. */
export async function arrival(s: Script): Promise<void> {
  const { player, settings } = s.ctx, eye = player.eyePosition();
  await kino(s)?.play([{
    seconds: 4.5, path: [[eye.x + 1.6, 4.2, eye.z + 13], [eye.x + 0.4, 2.6, eye.z + 6], [eye.x, eye.y, eye.z]], look: [[eye.x, 1.4, 6], [eye.x, eye.y, eye.z - 6]],
    fov: [42, settings.fov], fadeIn: { seconds: 0.8 },
  }]);
  s.check();
}
