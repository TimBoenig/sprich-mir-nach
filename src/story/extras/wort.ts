/**
 * act3.cutting, „Ein Wort“ (docs/story.md, Abschnitt 27): Im Schneideraum fehlt dem Haus ein einziges Wort, „ich“. Der Spieler sagt es, bis es
 * nach nichts mehr klingt (semantische Sättigung, das geht jedem so), und die Schrift auf den Monitoren zerfällt mit. Nach ein paar
 * Malen fällt seine eigene Aufnahme mit ein, dann zählt das Haus ohne ihn weiter. Danach antwortet es auf seine Fragen selbst: „Ich.“
 *
 * Schweigen geht auch: Dann schneidet es das Wort aus einem alten Satz. Gezählt wird nur, dass eine Stimme einsetzt, nicht, was sie sagt.
 */
import * as THREE from 'three';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { focus } from './fokus';
import { forgeNotes } from './folder';
import { T } from './text';
import { around, sfx, shock, situation, SEAT } from './util';

/** So oft sagt es der Spieler, dann macht das Haus bis TOTAL allein weiter. */
export const NEED = 10, TOTAL = 20;
/** Ab diesem Wort spielt das Haus mit. */
const JOIN = 4;
/** So lange wartet es auf das erste Wort und, wenn einmal angefangen, auf das nächste. */
const WAIT_FIRST = 14, WAIT_NEXT = 7;
/** Spätestens so lange nach dem ersten Wort übernimmt das Haus, auch wenn das Mikrofon nur jedes dritte Wort mitbekommt. */
const WAIT_ALL = 20;
const SCREENS = 6;

/** Was der Zähler je Tonstück braucht (Auszug aus MicSignals). */
export interface Heard { dt: number; pauseFor: number; voicing: number; f0: number | null; vocal: boolean; buried?: boolean }

/**
 * Zählt einzelne kurze Wörter. `mic.speaking` reicht hier nicht: Es will eine bewegte Tonhöhe über mehrere Laute, ein einzelnes „ich“ hat das
 * nicht (gemessen: 0 bis 5 von 16 Malen). Hier zählt jeder kurze Laut mit Grundton und Pause davor. Klicks, Atem, Rauschen und das Spiel
 * selbst aus den Lautsprechern zählen nicht. Leise Wörter unter einem lauten Lüfter meldet das Mikrofon als `buried`. Ein Brummen mit Pausen (Handy auf dem Tisch) kann mitzählen, das ist nur hier hinnehmbar.
 */
export class WordCounter {
  n = 0;
  /** Sekunden seit dem letzten Wort. */
  since = 0;
  /** Sekunden seit dem ersten Wort. */
  total = 0;
  private voiced = 0;
  private counted = false;
  update(m: Heard): boolean {
    this.since += m.dt;
    if (this.n > 0) this.total += m.dt;
    if (m.pauseFor > 0.045) { this.voiced = 0; this.counted = false; return false; }
    if (m.vocal || m.buried || (m.voicing >= 0.5 && m.f0 !== null && m.f0 > 70 && m.f0 < 450)) this.voiced += m.dt;
    // Wer ohne Pause durchredet, kommt trotzdem weiter.
    if (this.counted && !(m.vocal && this.since >= 0.7)) return false;
    if (this.voiced < 0.055 || (this.n > 0 && this.since < 0.2)) return false;
    this.counted = true; this.since = 0; this.n++;
    return true;
  }
}

/** Futter für den Zähler: mit Mikro jedes Tonstück einzeln, ohne (Tastatur, Testspieler) zählt gehaltenes Sprechen. Gibt das Ende zurück. */
export function hoere(s: Script, fn: (m: Heard) => void): () => void {
  const { ctx } = s, mic = ctx.sensors.mic;
  const hear = (m: Heard): void => { if (s.alive && !ctx.time.paused) fn(m); };
  const sys = ctx.sensors.mode === 'live' ? ctx.services.tryGet('mic')?.live.sys : undefined;
  return sys?.onSignals(hear) ?? s.every((dt) => hear({ dt, pauseFor: mic.speaking || mic.voiceClass !== 'silent' ? 0 : 1, voicing: 1, f0: 120, vocal: true }));
}

/** Lautstärke je 10 ms. */
function frames(x: Float32Array, sr: number): { rms: number[]; size: number; floor: number } {
  const size = Math.max(1, Math.round(sr * 0.01)), rms: number[] = [];
  for (let i = 0; i < x.length; i += size) { let e = 0, k = 0; for (; k < size && i + k < x.length; k++) e += x[i + k] ** 2; rms.push(Math.sqrt(e / k)); }
  return { rms, size, floor: Math.max(...rms, 0) * 0.16 };
}
function cut(x: Float32Array, sr: number, from: number, to: number): Float32Array {
  const a = Math.max(0, Math.round(from)), out = x.slice(a, Math.min(x.length, Math.round(to))), fade = Math.min(out.length >> 1, Math.round(sr * 0.012));
  for (let i = 0; i < fade; i++) { out[i] *= i / fade; out[out.length - 1 - i] *= i / fade; }
  return out;
}

/** Eine Aufnahme mit vielen Wörtern in einzelne schneiden. */
export function splitWords(x: Float32Array, sr: number): Float32Array[] {
  const { rms, size, floor } = frames(x, sr);
  const parts: [number, number][] = [];
  rms.forEach((v, i) => {
    if (v <= floor || floor === 0) return;
    const last = parts[parts.length - 1];
    if (last && i - last[1] <= 6) last[1] = i; else parts.push([i, i]);
  });
  return parts.filter(([a, b]) => b - a >= 7 && b - a <= 80).map(([a, b]) => cut(x, sr, (a - 4) * size, (b + 9) * size));
}

/** Das Wort aus einem alten Satz schneiden: deutsch der Anfang von „Ich bin gleich bei dir“, englisch das Ende von “it's me”. */
export function snip(x: Float32Array, sr: number, where: 'start' | 'end'): Float32Array {
  const { rms, size, floor } = frames(x, sr);
  const first = rms.findIndex((v) => v > floor), last = rms.length - 1 - [...rms].reverse().findIndex((v) => v > floor);
  return where === 'start' ? cut(x, sr, (first - 2) * size, (first + 28) * size) : cut(x, sr, (last - 30) * size, (last + 6) * size);
}

const STROKES: Record<string, string> = { I: '|', C: '(', H: '|-|', M: '|V|', E: '|≡' };
/** Das Wort auf Monitor `i`, wenn es schon zum Anteil `k` (0 bis 1) keines mehr ist. */
export function decayWord(word: string, k: number, i: number): string {
  const l = [...word], turn = (n: number): string[] => l.map((_, j) => l[(j + n) % l.length]);
  if (k < 0.35) return word;
  if (k < 0.55) return i % 2 ? l.join(' ') : word;
  if (k < 0.75) return turn(1 + (i % Math.max(1, l.length - 1))).join(i % 3 ? '' : '  ');
  if (k < 0.92) return i % 2 ? turn(i).join('\n') : turn(i + 1).join('') + l[i % l.length];
  return turn(i).map((c) => STROKES[c] ?? c).join(' ');
}

export const wort = scene('act3.cutting', 'act3', { spawn: 'cutting', next: 'act3.mask', checkpoint: true, decay: 0.75 }, async (s) => {
  const { ctx } = s, clips = ctx.services.get('clips'), word = T('A3_ICH_W');
  const screen = (i: number, text: string, lit = false): void => {
    s.cue(`prop.call:schnitt_monitor_${i + 1}`, { fn: 'setColors', args: lit ? ['#d8f3e4', '#12201d'] : ['#1b2b2a', '#a8e6cf'] });
    s.cue(`prop.text:schnitt_monitor_${i + 1}`, { text });
  };
  const screensOn = (on: boolean): void => { for (let i = 1; i <= SCREENS; i++) s.cue(`prop.call:schnitt_monitor_${i}`, { fn: 'setOn', args: [on] }); };
  const all = (text: (i: number) => string): void => { for (let i = 0; i < SCREENS; i++) screen(i, text(i)); };
  const tally = (n: number): void => s.cue('prop.text:schnitt_liste', { text: T('A3_ICH_L', { n }).replace(/\\n/g, '\n') });
  s.sign('A3_SCH_01'); s.sign('A3_SCH_02');
  tally(0);
  s.cue('monitors.face:parts');
  forgeNotes(s); // solange der Spieler hier sitzt, schreibt das Haus in seine Mappe
  await s.interact('cutting.chair', tr('Hinsetzen'), { near: SEAT, fallbackWait: 0.5, goal: T('ZIEL_ICH_0') });

  /** Einzelne Aufnahmen des Worts, aus denen das Haus seine Stimme baut. */
  let words: Float32Array[] = [], rate = 48000;
  const keep = (list: Float32Array[], sr: number): void => {
    if (!list.length) return;
    words = list; rate = sr;
    // Die mittellange Fassung klingt am ehesten nach einem ganzen Wort. Mit Stille dahinter, damit auch ein sehr kurzes abgespielt wird.
    const best = [...list].sort((a, b) => a.length - b.length)[list.length >> 1], padded = new Float32Array(Math.max(best.length, Math.round(sr * 0.3)));
    padded.set(best);
    clips.put('ICH', padded, sr);
  };
  let turn = 0;
  const echo = (deg: number, dist: number, volume: number, effect = 'plain'): void => {
    if (!words.length) { sfx(s, 'whisper', around(s, deg, dist), volume); return; }
    const w = words[turn++ % words.length], b = new Float32Array(Math.max(w.length, Math.round(rate * 0.3)));
    b.set(w);
    clips.put('ICH_N', b, rate);
    clips.play('ICH_N', { effect, volume, position: around(s, deg, dist), fear: 0 });
  };

  const obj = s.obj('schnitt_monitor_2')?.getWorldPosition(new THREE.Vector3());
  const back = obj ? focus(s, new THREE.Vector3(obj.x + 1.2, 1.36, obj.z), new THREE.Vector3(obj.x, 1.27, obj.z + 0.08), 60) : null;
  const heard = clips.take('ICH_ROH', 14);
  let done = false;
  const collect = async (): Promise<void> => {
    if (done) return;
    done = true;
    const ok = await heard.stop(), raw = ok ? clips.getAudio('ICH_ROH') : null;
    if (raw) keep(splitWords(raw.getChannelData(0), raw.sampleRate), raw.sampleRate);
    clips.forget('ICH_ROH');
  };
  ctx.player.movementLocked = true;
  try {
    await situation(s, 'wort', async () => {
      s.brief('word');
      await s.say('A3_SCH_04');
      await s.say('A3_SCH_05');
      all(() => word);
      const counter = new WordCounter();
      const show = (n: number): void => {
        const k = n / NEED;
        for (let i = 0; i < SCREENS; i++) screen(i, decayWord(word, Math.min(1, k), i + (k > 0.5 ? n : 0)), i === (n - 1) % SCREENS);
        tally(n);
      };
      const onWord = (): void => {
        const n = counter.n;
        show(n);
        s.count(n, NEED);
        sfx(s, 'switch', 'schnitt_monitor_2', 0.35);
        if (n === JOIN) void collect();
        if (n % JOIN === 0) ctx.completeness.give('give.noise', 1);
        // Erst knapp dahinter und leise, dann gleichauf
        if (n > JOIN) ctx.timers.after(Math.max(0.05, 0.42 - (n - JOIN) * 0.035), () => { if (s.alive) echo(150 + (n % 3) * 30, 1.6, 0.25 + (n - JOIN) * 0.05); }, s.phaseId);
      };
      let ended = false;
      const off = hoere(s, (m) => { if (!ended && counter.n < NEED && counter.update(m)) onWord(); });
      const spoken = (): void => { ended = true; off(); };
      try {
        await s.task(T('ZIEL_ICH_1'), () => s.until(() => counter.n >= NEED || counter.since > (counter.n ? WAIT_NEXT : WAIT_FIRST) || counter.total > WAIT_ALL), { kind: 'do', sense: 'speak', noSign: true, rule: 'word', hint: T('ZIEL_ICH_1H') });
      } finally { spoken(); }
      const said = counter.n > 1; // ein einzelner Laut kann auch ein Räuspern sein
      ctx.flags.set('wort', said ? 'said' : 'none');
      await collect();
      s.check();
      if (!words.length) { // geschwiegen oder zu undeutlich: aus einem alten Satz schneiden
        const en = ctx.settings.language === 'en', old = clips.getAudio(en ? 'S1' : 'S3');
        if (!said) await s.say('A3_SCH_08');
        sfx(s, 'tape_garble', 'schnitt_monitor_2', 0.8);
        if (old) keep([snip(old.getChannelData(0), old.sampleRate, en ? 'end' : 'start')], old.sampleRate);
        await s.wait(0.8);
      }
      // Das Haus zählt ohne den Spieler weiter, immer schneller und von allen Seiten.
      all((i) => T(i % 2 ? 'A3_ICH_M2' : 'A3_ICH_M1').replace(/\\n/g, '\n'));
      const from = counter.n;
      for (let n = from + 1; n <= TOTAL; n++) {
        const k = (n - from) / (TOTAL - from);
        echo(n * 137, 3.2 - 2.2 * k, 0.45 + 0.4 * k);
        tally(n);
        if (n > from + 4) screen(n % SCREENS, decayWord(word, 1, n), true);
        await s.wait(0.62 - 0.48 * k);
      }
      sfx(s, 'tape_stop', 'schnitt_monitor_2', 1);
      screensOn(false);
      await s.wait(2.4);
      await s.say('A3_SCH_06');
      await s.wait(0.7);
      s.sub('SUB_87');
      if (clips.hasAudio('ICH')) clips.play('ICH', { effect: 'choir', volume: 1.1 }); else sfx(s, 'whisper', around(s, 180, 1), 1);
      await s.wait(2.6);
      await s.say('A3_SCH_07');
      await s.wait(1.1);
      echo(178, 0.45, 1, 'whisper');
      s.sub('SUB_87B');
      shock(s, 'wort_antwort', 0.5);
      await s.wait(1.8);
      if (!said) { ctx.completeness.erase(4); ctx.services.get('ui').notice(T('A3_ICH_U1'), 'info'); }
      ctx.services.tryGet('mappe')?.note(said ? 'ICH' : 'ICH_N');
      screensOn(true);
      all((i) => ['0', '4', '1', '7', '', ''][i]);
      if (ctx.completeness.value >= 50) s.sign('A3_SCH_14');
    });
  } finally {
    back?.();
    ctx.player.movementLocked = false;
    clips.forget('ICH_N');
    if (!done) { done = true; void heard.stop().then(() => clips.forget('ICH_ROH')); }
  }
  await s.say('A3_SCH_13');
  s.next();
});
