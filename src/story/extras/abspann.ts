/**
 * Der Abspann (72 s, 120 Schläge je Minute): Der Spielname geht auf dem Dach des Studios an, Wort für Wort auf die Schläge der
 * Musik, dann „gemacht von Tim Bönig“, eine Runde durch das leere Haus und am Ende bleiben nur zwei Wörter hell.
 * Musik: mus_abspann, versöhnlich mus_abspann_hell (gleiche Zeiten). Zeitplan: docs/enden.md.
 */
import type { Script } from '../script';
import type { Shot } from '../../kino';
import type { EndingKey } from '../../film/wand';
import { getLang, tr } from '../../i18n/lang';
import { line } from '../lines';
import { Buehne, cues } from './buehne';
import { drive } from './enden';
import { createSign, type Sign } from './leuchtschrift';

/** Sekunden der Schläge. */
export const HITS = { words: [4, 5, 6], name: 8, out: 64, last: 70 } as const;
const AUTHOR = 'Tim Bönig';

const CSS = `
.abspann { position: fixed; inset: 0; pointer-events: none; color: #f6e8c6; text-align: center; font-family: 'VT323', 'Courier New', ui-monospace, monospace;
  text-shadow: 2px 0 rgba(255,60,50,.5), -2px 0 rgba(70,190,255,.4), 0 0 18px rgba(0,0,0,.95), 0 0 6px rgba(0,0,0,.9); }
.abspann::before, .abspann::after { content: ''; position: absolute; inset: 0; opacity: 0; transition: opacity .7s linear; background: linear-gradient(to top, rgba(4,2,2,.94) 12%, rgba(4,2,2,.78) 30%, transparent 58%); }
.abspann::after { background: radial-gradient(ellipse at center, rgba(4,2,2,.88), rgba(4,2,2,.6) 45%, transparent 75%); }
.abspann.unten::before, .abspann.zentral::after { opacity: 1; }
.abspann > div { z-index: 1; position: absolute; left: 8vw; right: 8vw; bottom: calc(max(0px, (100vh - 100vw / 2.353) / 2) + 6vh); opacity: 0; transition: opacity .7s linear; }
.abspann > div.on { opacity: 1; }
.abspann > div.hart { transition-duration: .06s; }
.abspann > div.mitte { bottom: auto; top: 50%; transform: translateY(-50%); }
.abspann small { display: block; font-size: clamp(18px, 2vw, 38px); letter-spacing: .22em; opacity: .85; }
.abspann b { display: block; font-weight: 400; font-size: clamp(30px, 4.2vw, 80px); line-height: 1.05; letter-spacing: .08em; }
.abspann .wer b { font-size: clamp(48px, 8.4vw, 160px); letter-spacing: .1em; text-shadow: 3px 0 rgba(255,60,50,.6), -3px 0 rgba(70,190,255,.5), 0 0 40px rgba(255,150,70,.45), 0 0 10px rgba(0,0,0,.9); }
.abspann p { margin: .5em auto 0; max-width: 34em; font-size: clamp(18px, 2vw, 38px); line-height: 1.2; letter-spacing: .03em; }
.abspann dl { display: grid; grid-template-columns: 1fr 1fr; gap: .15em 1.4em; margin: .3em 0 0; font-size: clamp(20px, 2.5vw, 48px); line-height: 1.15; }
.abspann dt { text-align: right; opacity: .75; } .abspann dd { margin: 0; text-align: left; letter-spacing: .06em; }
`;

interface Sheet { from: number; to: number; className?: string; build(d: HTMLElement): void }
const add = (d: HTMLElement, tag: string, text: string): HTMLElement => { const e = document.createElement(tag); e.textContent = text; d.append(e); return e; };
const roll = (d: HTMLElement, head: string, rows: readonly (readonly [string, string])[]): void => {
  add(d, 'small', head);
  const list = add(d, 'dl', '');
  for (const [who, what] of rows) { add(list, 'dt', who); add(list, 'dd', what); }
};

const ENDING: Record<EndingKey, string> = { a: 'EA_04', b: 'EB_05', c: 'EC_05', d: 'ED_04' };

/** Wer nach Hause gekommen ist und wer nicht, je nach Ende und Entscheidungen. */
export function verbleib(s: Script, id: EndingKey): [string, string][] {
  const an = (name: string): boolean => !!s.ctx.flags.get(name);
  const heim = tr('nach Hause gegangen'), sessel = tr('im zweiten Sessel');
  const margit = id === 'c' ? heim : !an('margit_free') ? tr('auf Band') : id !== 'a' ? tr('hat Aufsicht') : an('helga') ? tr('mit Helga nach Hause') : tr('allein nach Hause');
  const juna = id === 'c' ? tr('hat aufgelegt') : an('farewell_given') ? tr('wartet auf ihren Vater') : an('echo_off') ? tr('still') : tr('wartet auf ein Wort');
  return [
    [tr('Margit'), margit], [tr('Juna'), juna], [tr('Dr. Morgenroth'), id === 'c' ? heim : tr('im ersten Sessel')],
    [tr('Deine Kopie'), { a: sessel, b: tr('bei dir zu Hause'), c: tr('ein leeres Blatt'), d: tr('auf der Bühne') }[id]],
    [tr('Du'), id === 'a' || id === 'c' ? heim : sessel],
  ];
}

function sheets(s: Script, id: EndingKey): Sheet[] {
  // In Ende B ist der Wert schon für den nächsten Versuch zurückgesetzt
  const percent = id === 'b' ? 100 : Math.round(s.ctx.completeness.value);
  return [
    { from: HITS.name, to: 13.6, className: 'wer hart', build: (d) => { add(d, 'small', tr('gemacht von')); add(d, 'b', AUTHOR); } },
    { from: 14.6, to: 20.6, build: (d) => roll(d, tr('Es sprachen'), [[tr('Juna'), tr('die Stimme aus den Lautsprechern')], [tr('Dr. Morgenroth'), tr('auf Band')], [tr('Margit'), '0416'], [tr('Der Nachhall'), tr('mit geliehenen Stimmen')]]) },
    { from: 21.6, to: 26.6, build: (d) => roll(d, tr('Wer ging und wer blieb'), verbleib(s, id)) },
    { from: 27.6, to: 33, className: 'wer', build: (d) => { add(d, 'small', tr('Andenken 0417, zu {n} %', { n: percent })); add(d, 'b', tr('DU')); } },
    { from: 34, to: 39.6, build: (d) => roll(d, tr('Technik'), [[tr('Stimmen und Geräusche'), 'ElevenLabs'], [tr('Figuren'), 'MakeHuman'], [tr('Gesichtserkennung'), 'MediaPipe'], ['3D', 'three.js']]) },
    { from: 40.6, to: 47.4, className: 'mitte', build: (d) => { add(d, 'p', line('ABS_02').text); add(d, 'p', line('ABS_03').text); } },
    { from: 50, to: 55.6, build: (d) => { add(d, 'b', line('ABS_04').text); } },
    { from: 57, to: 62.6, build: (d) => { add(d, 'b', line(ENDING[id]).text); } },
  ];
}

class Titles {
  private readonly root = document.createElement('div');
  private readonly style = document.createElement('style');
  private readonly items: { el: HTMLElement; from: number; to: number }[];
  constructor(list: readonly Sheet[]) {
    this.style.textContent = CSS;
    document.head.append(this.style);
    this.root.className = 'abspann';
    this.root.lang = getLang();
    this.items = list.map((x) => {
      const el = document.createElement('div');
      if (x.className) el.className = x.className;
      x.build(el);
      this.root.append(el);
      return { el, from: x.from, to: x.to };
    });
    // Unter Pausenmenü und Untertiteln, über dem Kinobild
    const ui = document.getElementById('ui-root');
    if (ui?.parentElement) ui.before(this.root); else document.body.append(this.root);
  }
  at(t: number): void {
    let on: HTMLElement | null = null;
    for (const i of this.items) { const here = t >= i.from && t < i.to; i.el.classList.toggle('on', here); if (here) on = i.el; }
    const middle = !!on?.classList.contains('mitte');
    this.root.classList.toggle('zentral', middle);
    this.root.classList.toggle('unten', !!on && !middle);
  }
  remove(): void { this.root.remove(); this.style.remove(); }
}

const smooth = (v: number): number => { const x = Math.min(1, Math.max(0, v)); return x * x * (3 - 2 * x); };

/** Helligkeit eines Worts der Leuchtschrift zur Sekunde t. Weniger Lichtblitze: ohne Flackern. */
export function glow(word: number, words: number, t: number, bright: boolean, calm: boolean): number {
  const on = HITS.words[Math.min(word, HITS.words.length - 1)] ?? 4;
  if (t < on) return 0;
  const age = t - on;
  if (!calm && age < 0.34) return [1.6, 0.1, 1.3, 0.25, 1.5][Math.floor(age / 0.07)] ?? 1;
  let k = 1 + 0.5 * Math.exp(-Math.max(0, age - 0.3) * 3) + (calm ? 0 : 0.05 * Math.sin(t * 31 + word * 2));
  if (bright) return k * (1 - smooth((t - HITS.out - 2) / 5));
  // Letzter Schlag: Das erste Wort fällt aus. Übrig bleibt „MIR NACH“.
  if (word === 0 && t >= HITS.out) k = !calm && t < HITS.out + 0.25 ? 0.5 : 0;
  if (t >= HITS.last) k = 0;
  return k;
}

function shots(b: Buehne, sign: Sign, titles: Titles, bright: boolean, calm: boolean): Shot[] {
  const list: (Shot & { inside?: boolean })[] = [
    { seconds: 8, path: [[8.6, 1.1, 18.6], [6.9, 2.7, 15.6]], look: [[6.4, 4.0, 5.3], [6.4, 4.3, 5.3]], fov: [48, 42], ease: 'out', room: 'vorplatz', fadeIn: { seconds: 1.5 }, onStart: () => { b.cue('night.outside'); } },
    { seconds: 6, path: [[6.4, 2.9, 15.4], [6.4, 3.1, 14.6]], look: [[6.4, 3.0, 5.3], [6.4, 3.2, 5.3]], fov: 46, ease: 'linear', room: 'vorplatz' },
    { seconds: 7, inside: true, path: [[4.3, 1.35, -1.4], [4.3, 1.35, -8.4]], look: [[4.3, 1.3, -14], [4.3, 1.3, -20]], fov: 60, ease: 'linear', room: 'sonnengang' },
    { seconds: 6, inside: true, path: [[-11.1, 1.45, -6], [-11.1, 1.45, -3.2]], look: [[-5, 0.9, -5], [-5, 0.9, -4.2]], fov: 60, ease: 'linear', room: 'sendesaal' },
    { seconds: 6, inside: true, path: [[-5.2, -1.2, -28.7], [-6.3, -1.45, -28.5]], look: [[-7.6, -2.1, -26.3], [-7.7, -2.0, -26.3]], fov: [42, 34], ease: 'linear', room: 'archiv' },
    { seconds: 7, inside: true, path: [[4.3, 1.35, -16.6], [4.3, 1.35, -9.8]], look: [[4.3, 1.3, -4], [4.3, 1.3, 2]], fov: 60, ease: 'linear', room: 'sonnengang' },
    { seconds: 8, path: [[0.6, 1.1, 17.6], [1.8, 1.1, 17.8]], look: [[6.6, 5.4, 5], [7, 6.2, 5]], fov: 46, ease: 'linear', room: 'vorplatz' },
    { seconds: 16, path: [[6.2, 2.4, 13.6], [4.6, 3.4, 19], [2, 7, 25.4]], look: [[6.4, 4.0, 5.3], [6.4, 3.4, 5.3]], fov: [50, 34], ease: 'inOut', room: 'vorplatz', onStart: () => { if (bright) b.cue('dawn.outside'); } },
    { seconds: 8, path: [[2, 7, 25.4], [1.9, 7.1, 25.7]], look: [6.4, 3.4, 5.3], fov: [34, 31], ease: 'linear', room: 'vorplatz', fadeOut: { seconds: bright ? 2.5 : 0.3 } },
  ];
  let at = 0;
  const sfx = bright ? null : cues([[HITS.out, () => b.sfx('power_down', 0.5)]]);
  return list.map(({ inside, ...shot }): Shot => {
    const from = at, start = shot.onStart;
    at += shot.seconds;
    return {
      ...shot,
      onStart() { start?.(); sign.group.visible = !inside; },
      onFrame(t) {
        const now = from + t;
        for (let w = 0; w < sign.words; w++) sign.set(w, glow(w, sign.words, now, bright, calm));
        titles.at(now);
        sfx?.(now);
      },
    };
  });
}

/** Ganzer Abspann. `bright`: Ende C und Ende A mit der Einladung in der Tasche. */
export async function abspann(s: Script, id: EndingKey, bright: boolean): Promise<void> {
  if (!s.ctx.services.tryGet('kino')) return;
  const { ctx } = s, b = new Buehne(ctx), sign = createSign(tr('SPRICH MIR NACH')), titles = new Titles(sheets(s, id));
  const dress = (): void => {
    b.cue('prop.show:bau_dachschrift', { on: false }); // Der Spielname ersetzt den Schriftzug des Studios (Map, PR 64)
    ctx.bus.emit('decay:set', { value: bright ? 0 : 0.4, instant: true });
    for (const r of ['sonnengang', 'sendesaal', 'archiv', 'empfang', 'wartezimmer']) b.light(r, true);
    b.variant('sonnengang', null);
    b.variant('sendesaal', bright ? 'leer' : null);
    for (const d of ['tuer_empfang', 'glastuer']) b.door(d, false);
    b.cue('prop.show:morgenroth', { on: id !== 'c' }); // im guten Ende ist er nach Hause gegangen
    if (bright) return;
    for (let i = 0; i < 8; i++) b.put(`abspann_${i}`, 'sonnengang', i % 2 ? 5.35 : 3.25, -3.5 - i * 1.6, i % 2 ? -90 : 90);
    b.put('abspann_du', 'archiv', -7.65, -26.28, 165, { pose: 'sitzen', color: 'paper' });
    // In Ende A sitzt dort die Kopie, unfertig. Sonst der Spieler
    if (id !== 'a') b.call('abspann_du', 'setGanz', true);
  };
  ctx.render.scene.add(sign.group);
  try {
    dress();
    await drive(s, bright ? 'mus_abspann_hell' : 'mus_abspann', shots(b, sign, titles, bright, ctx.settings.reduceFlashes));
  } finally { titles.remove(); sign.dispose(); b.strike(); b.cue('prop.show:morgenroth', { on: true }); b.cue('prop.show:bau_dachschrift', { on: true }); }
}
