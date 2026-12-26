/**
 * Einleitung beim neuen Spiel: das Werbeband des Studios, ganz in der Spielwelt und im hellen Ton des ersten Akts. Einladung und
 * Rekorder auf dem Beifahrersitz, dann Haus, Empfang, Gast und Kopie, Junas Rundgang, Porträtwand (43 s). Danach das Formular und
 * `arrival`: die Kamera landet im Spieler. Kein Kinotrailer: keine Balken, keine düsteren Bilder. Erst der letzte Satz stimmt nicht.
 * Die Musik ist auf diese Schnitte komponiert (`mus_einleitung`): Längen nur zusammen mit ihr ändern.
 */
import type { Shot } from '../../kino';
import type { Script } from '../script';
import type { AudioApi } from '@core/types';
import { tr } from '../../i18n/lang';
import { createBeifahrersitz } from './beifahrersitz';
import { Buehne, cues } from './buehne';

/** Filmmusik des Audio-Moduls. scoreTime: laufende Sekunde, null ohne Musik. */
type Score = AudioApi & { prepareScore?(id: string): unknown; playScore?(id: string, o?: { fade?: number }): unknown; stopScore?(fade?: number): void; readonly scoreTime?: number | null };
type Stage = { warm?(rooms: readonly string[]): void };

/** Räume, durch die die Kamera fährt: Ihre Bilder werden während der ersten Einstellung geladen. */
const ROOMS = ['empfang', 'sonnengang', 'wartezimmer'];
/** Sekunde, in der die Taste am Rekorder fällt. */
const PLAY = 2.4;
/** Derselbe Mensch zweimal: links der Gast, rechts seine Kopie. */
const GAST = 'ein_gast', KOPIE = 'ein_kopie', NACH = 0.7;

const kino = (s: Script) => s.ctx.services.tryGet('kino');
const voice = (s: Script, id: string): void => { void s.say(id, { wait: false, label: tr('Einladung auf Band') }).catch(() => { /* Abschnitt verlassen */ }); };

const sonne = (s: Script, an: boolean): void => { for (const id of ['empfang_sonne', 'bau_empfang_decke']) s.cue(`prop.call:${id}`, { fn: 'setTalk', args: [an] }); };

/** Was der Gast tut, tut die Kopie einen Augenblick später. Am Schluss hört er auf zu lächeln, sie nicht. */
function nachmachen(b: Buehne): (t: number) => void {
  const beide = (at: number, fn: string, ...args: unknown[]): [number, () => void][] => [[at, () => b.call(GAST, fn, ...args)], [at + NACH, () => b.call(KOPIE, fn, ...args)]];
  return cues([
    ...beide(0.6, 'setHead', 0, 0, 14), ...beide(1.9, 'setHead', 0, 0, -12), ...beide(3.1, 'setHead', 0, 0, 0), ...beide(3.2, 'setFace', 'laecheln'),
    [4.9, () => { b.call(GAST, 'setFace', null); b.call(GAST, 'setHead', 40, 4, 0); }],
  ]);
}

export function introShots(s: Script): Shot[] {
  const b = new Buehne(s.ctx), sitz = createBeifahrersitz();
  return [
    { // Unterwegs: erst die Einladung, dann der Rekorder mit dem Band
      seconds: 8, scene: sitz.scene, path: [[-0.17, 0.34, 0.27], [-0.13, 0.36, 0.3], [0.13, 0.31, 0.32]], look: [[-0.16, 0, 0.04], [-0.14, 0, 0.04], [0.15, 0.02, 0.045]], fov: [38, 42], shake: 0.7,
      ease: (u) => { const x = Math.min(1, Math.max(0, (u - 0.3) / 0.5)); return 0.12 * u + 0.88 * x * x * (3 - 2 * x); }, fadeIn: { seconds: 0.9 },
      onFrame: ((once) => (t: number) => { sitz.update(t, PLAY); once(t); })(cues([[PLAY, () => b.sfx('tape_play', 0.6)], [PLAY + 0.4, () => voice(s, 'A0_EIN_01')]])),
      onEnd: () => sitz.dispose(),
    },
    { // Straße aus der Luft, hinunter vor das Tor
      seconds: 7.2, path: [[16, 17, 46], [9, 12, 34], [5.5, 7, 26], [4, 2.1, 17.5]], look: [[4, 1, 0], [4, 1.5, 0]], fov: [42, 46], room: 'vorplatz',
      card: { title: 'Studio Morgenrot', text: tr('Stimmen, die bleiben.'), place: 'tafel', at: 0.6 },
      onStart: () => { s.cue('door.open:forecourt'); voice(s, 'A0_EIN_02'); },
    },
    { // durch das Tor und die offene Glastür an den Empfang
      seconds: 3.8, path: [[4, 1.7, 13], [4, 1.55, 7.2], [3.9, 1.5, 3.3]], look: [[4, 1.5, 0], [3.2, 1.5, 0.6], [0.5, 1.52, 2.45]], fov: [50, 45], ease: 'out', shake: 0.4,
      card: { title: tr('Sie sind Gast 0417'), text: tr('Herzlich willkommen!'), place: 'tafel', at: 0.5 },
      // Die Sonne hinter dem Tresen steigt mit der Stimme
      onStart: () => { voice(s, 'A0_EIN_03'); sonne(s, true); },
      onEnd: () => { s.cue('door.lock:forecourt'); sonne(s, false); },
    },
    { // Worum es geht, ohne ein Wort zu verstehen: ein Gast und seine Kopie
      seconds: 6, path: [[5.75, 1.5, 3.3], [5.75, 1.55, 2.75]], look: [[5.7, 1.36, 0.9], [5.7, 1.42, 0.9]], fov: [42, 36],
      card: { title: tr('Sie und Ihr Andenken'), text: tr('Ihre Kopie lernt, was Sie ihr geben.'), place: 'tafel', at: 0.6 },
      onStart: () => {
        for (const [id, x] of [[GAST, 5.3], [KOPIE, 6.12]] as const) b.put(id, 'empfang', x, 0.95, 0, { wer: 'lehrer', pose: 'gerade', zustand: 'heil' });
        voice(s, 'A0_EIN_04');
      },
      onFrame: nachmachen(b),
      onEnd: () => b.strike(),
    },
    { // Junas Stimme kommt aus dem Lautsprecher, dann den Gang entlang
      seconds: 6, path: [[4.1, 1.55, -1.3], [4.2, 1.5, -2.6], [4.3, 1.5, -6.2]], look: [[5.75, 2.1, -3.6], [5.4, 1.9, -5.4], [4.3, 1.45, -14]], fov: [40, 50], shake: 0.3,
      card: { title: tr('Stimme, Gesicht, Abgleich'), text: tr('Mittags sind Sie wieder daheim.'), place: 'tafel', at: 0.6 },
      onStart: () => voice(s, 'A0_EIN_07'),
    },
    { // an allen Gesichtern vorbei
      seconds: 4.5, path: [[9.6, 1.85, 1.7], [11.2, 1.6, 1.5], [12.3, 1.45, 1.05]], look: [[9.6, 1.85, 0], [11.4, 1.5, 0], [12.6, 1.4, 0]], fov: [42, 34], ease: 'linear',
      onStart: () => voice(s, 'A0_EIN_08'),
    },
    { // der leere Rahmen: Das Band leiert, das Licht geht aus
      seconds: 4, path: [[12.3, 1.45, 1.05], [12.55, 1.42, 0.85]], look: [12.6, 1.35, 0], fov: [36, 29], ease: 'out', roll: [0, -1.5],
      onFrame: cues([[0.5, () => voice(s, 'A0_EIN_09')], [2.0, () => { s.ctx.bus.emit('horror:event', { type: 'glitch', strength: 0.5, duration: 0.5 } as never); }], [2.9, () => { b.light('wartezimmer', false); b.sfx('power_down', 0.5); }]]),
      onEnd: () => b.light('wartezimmer', true),
    },
    { // Titel auf Schwarz
      seconds: 3.5, path: [12.55, 1.42, 0.85], look: [12.6, 1.35, 0], fadeOut: { seconds: 1e9 }, card: { title: tr('SPRICH MIR NACH'), place: 'title', at: 0.3, until: 3.2 },
    },
  ];
}

export async function introduction(s: Script): Promise<void> {
  const { ctx } = s, audio = ctx.services.tryGet('audio') as Score | null;
  (ctx.services.tryGet('worldStage' as never) as Stage | null)?.warm?.(ROOMS);
  audio?.prepareScore?.('mus_einleitung');
  const hush = (): void => { audio?.stopVoice?.(); ctx.services.get('ui').subtitle(''); };
  s.cue('situation.on:film'); // Ruhe im Haus, solange man nichts tun kann
  try {
    audio?.playScore?.('mus_einleitung', { fade: 0.3 });
    // Schwarz bleibt stehen, bis das Formular davor liegt.
    if (await kino(s)?.play(introShots(s), { hold: 'black', bars: false, follow: () => audio?.scoreTime ?? 0 }) !== 'end') { audio?.stopScore?.(0.6); hush(); }
  } finally { s.cue('situation.off:film'); }
  s.check();
}

/** Nach der Unterschrift: Die Kamera kommt von der Straße herein und landet in den Augen des Spielers. */
export async function arrival(s: Script): Promise<void> {
  const { player, settings } = s.ctx, eye = player.eyePosition();
  await kino(s)?.play([{
    seconds: 3.5, path: [[eye.x + 1.6, 4.2, eye.z + 13], [eye.x + 0.4, 2.6, eye.z + 6], [eye.x, eye.y, eye.z]], look: [[eye.x, 1.4, 6], [eye.x, eye.y, eye.z - 6]],
    fov: [42, settings.fov], fadeIn: { seconds: 0.8 },
  }], { bars: false });
  s.check();
}
