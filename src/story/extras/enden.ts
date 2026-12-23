/**
 * Die vier Enden als Kamerafahrten durch das echte Haus (src/kino). Bild und Musik sind auf dieselben Sekunden gebaut:
 * Die Schläge stehen in docs/enden.md, die Stücke in tools/sound/musik.py (mus_ende_*). Beides nur zusammen ändern.
 */
import { MIKRO, REIHEN, SCHWELLWERKE, SITZE, sendesaal } from '../../world/levels/sendesaal';
import * as THREE from 'three';
import type { Script } from '../script';
import type { P3, Shot } from '../../kino';
import type { EndingKey } from '../../film/wand';
import { fill, line } from '../lines';
import { Buehne, cues } from './buehne';

type Score = {
  prepareScore?(name: string): unknown;
  playScore?(name: string, o?: { fade?: number; volume?: number; room?: number }): Promise<boolean>;
  stopScore?(fade?: number): void;
  readonly scoreTime?: number | null;
};
const score = (s: Script): Score => s.ctx.services.get('audio') as unknown as Score;

/** Musik schon laden, solange noch gespielt wird. */
export function prepareScores(s: Script, ...names: string[]): void { for (const n of names) void score(s).prepareScore?.(n); }

/** Eine Folge mit ihrer Musik spielen, danach Schwarz (`hold: null`: gleich zurück zum Spieler). Kehrt immer zurück, auch übersprungen oder ohne Kamera-Dienst. */
export async function drive(s: Script, music: string | null, shots: readonly Shot[], o: { hold?: 'black' | 'white' | 'last' | null } = {}): Promise<void> {
  const kino = s.ctx.services.tryGet('kino'), audio = score(s);
  if (!kino) return;
  const total = shots.reduce((n, x) => n + x.seconds, 0);
  let over = false;
  s.cue('situation.on:film');
  try {
    if (music) void audio.playScore?.(music, { fade: 0.05, room: 0.15 })?.catch?.(() => false);
    void kino.play(shots, { hold: o.hold === null ? undefined : o.hold ?? 'black', follow: () => (music ? audio.scoreTime ?? 0 : 0) }).then((how) => {
      over = true;
      if (music && how !== 'end') audio.stopScore?.(0.5);
    });
    await s.until(() => over, total * 2 + 15);
  } finally {
    if (!over) { kino.stop(); audio.stopScore?.(0.3); }
    s.cue('situation.off:film');
  }
}

/** Tafeln auf Schwarz: die Sätze der Enden. Das erste Blatt ist die Überschrift, wenn es mit „Ende“ beginnt. */
export async function plates(s: Script, ids: readonly string[], seconds = 4.6): Promise<void> {
  const text = (id: string): string => fill(line(id).text, { prozent: Math.round(s.ctx.completeness.value) });
  const black = new THREE.Scene();
  await drive(s, null, ids.map((id): Shot => {
    const head = /^E[A-D]_/.test(id) && /^(Ende|Ending) [A-D]/.test(text(id));
    return {
      seconds: head ? 3.4 : Math.max(seconds, text(id).length / 15 + 1.8), path: [0, 0, 1], look: [0, 0, 0], scene: black,
      card: { title: head ? text(id) : '', text: head ? undefined : text(id), place: 'title', at: 0.3 },
    };
  }));
}

const SOUTH = 0;
const decay = (s: Script, value: number): void => s.ctx.bus.emit('decay:set', { value, instant: true });
/** Fahrt mit Anlauf: langsam los, dann immer schneller. */
const rush = (u: number): number => 0.12 * u + 0.88 * u ** 2.6;

// ---------------------------------------------------------------- Ende A: Es sieht dir nach
/** `soft`: mit der Einladung in der Tasche. Niemand winkt, das Haus geht einfach schlafen. */
function endingA(s: Script, b: Buehne, soft: boolean): Shot[] {
  // Wer mit hinausgegangen ist (folgen.ts, aufbruch), geht vor uns die Straße hinunter
  const margit = !!s.ctx.flags?.get('margit_free'), helga = margit && !!s.ctx.flags?.get('helga'), taxi = !!s.ctx.flags?.get('taxi');
  const gehen = (t: number): void => {
    if (margit) b.walk('ende_margit', helga ? [[3.75, 12.6], [-14, 12.75]] : [[4, 12.2], [4.3, 12.7], [22, 12.75]], t - (helga ? 0.5 : 3), helga ? 0.62 : 0.8);
    if (helga) b.walk('ende_helga', [[3.6, 13.2], [-14, 13.3]], t - 0.5, 0.62);
  };
  const fahren = (t: number): void => { if (taxi) b.cue('outside.taxi', t < 22 ? { x: 7.2 - 0.5 * 1.9 * Math.max(0, t - 5) ** 2 } : {}); };
  const windows: [string, string, number, number, number][] = [
    ['ende_f1', 'empfang', 1.5, 5.45, 17], ['ende_f2', 'empfang', 6.5, 5.45, 18.5],
    ['ende_f3', 'wartezimmer', 10.4, 5.3, 20], ['ende_f4', 'wartezimmer', 11.3, 5.35, 21.5],
  ];
  const lights = (on: boolean): void => { b.light('empfang', on); b.light('wartezimmer', on); };
  return [
    {
      // Mit eigenen Augen: hinaus in den Morgen
      seconds: 7, path: [[4, 1.62, 3.4], [4, 1.6, 6.4], [4, 1.62, 10.6]], look: [[4, 1.5, 24], [4.4, 1.9, 34], [5.4, 3.4, 44]], fov: [72, 60], shake: 1.1, ease: 'linear', fadeIn: { seconds: 1.4 },
      onStart: () => {
        s.cue('dawn.outside'); decay(s, 0); lights(true); b.door('glastuer', true); b.door('tuer_empfang', false);
        fahren(0);
        if (margit) { b.put('ende_margit', 'vorplatz', 4, 12, SOUTH, { wer: 'margit' }); b.call('ende_margit', 'setZustand', 'heil'); b.call('ende_margit', 'setGang', 'gehen'); }
        if (helga) { b.put('ende_helga', 'vorplatz', 3.6, 12, SOUTH, { wer: 'oma' }); b.call('ende_helga', 'setZustand', 'heil'); b.call('ende_helga', 'setGang', 'gehen'); }
      },
      onFrame: ((once) => (t: number) => { gehen(t); once(t); })(cues([[4.6, () => { b.door('glastuer', false); b.sfx('door_close', 0.8, [4, 1.2, 6]); }]])),
    },
    {
      // Der Blick zurück, vor dem Juna gewarnt hat
      seconds: 6, path: [[4, 1.62, 11], [4, 1.56, 8.1]], look: [[4, 1.5, 6], [4, 1.6, 6]], fov: [42, 24], shake: 0.7, ease: 'inOut', room: 'vorplatz',
      onStart: () => {
        b.doorLabel('glastuer', false);
        if (soft) return;
        decay(s, 0.45);
        b.put('ende_glas', 'empfang', 4, 3.6, SOUTH, { color: 'paper' });
        b.call('ende_glas', 'setPose', 'gerade');
      },
      onFrame: (t) => {
        if (soft) return;
        b.walk('ende_glas', [[4, 3.6], [4, 5.5]], t - 0.5, 0.75);
        if (t > 3.6) b.call('ende_glas', 'setArms', 0, 105 * Math.min(1, (t - 3.6) / 1.2));
        if (t > 4.6) b.call('ende_glas', 'setFace', 'offen');
      },
    },
    {
      // Hoch über Zaun und Straße, und in jedem Fenster steht jemand
      seconds: 16, path: [[4, 1.6, 11.5], [4.1, 1.9, 14], [3.6, 3.2, 18.5], [2.4, 6.2, 24]], look: [[4, 1.5, 6], [5.6, 1.6, 6], [6.6, 2.0, 5]], fov: [42, 62], ease: 'inOut', room: 'vorplatz',
      fadeOut: soft ? { color: 'white', seconds: 3 } : undefined,
      onFrame: ((once) => (t: number) => { gehen(t + 13); fahren(t); once(t); })(cues(soft ? [
        [6, () => b.light('wartezimmer', false)], [10, () => b.light('empfang', false)],
      ] : [
        ...windows.map(([id, room, x, z, at]): [number, () => void] => [at - 13, () => b.put(id, room, x, z, SOUTH)]),
        // Alle winken im selben Takt
        [10, () => { for (const id of ['ende_glas', ...windows.map((w) => w[0])]) { b.call(id, 'setArms', 0, 0); b.call(id, 'setGeste', 'winken'); } }],
        [12.4, () => { for (const id of ['ende_glas', ...windows.map((w) => w[0])]) b.call(id, 'setGeste', 'winken'); }],
        [15, () => { lights(false); b.sfx('power_down', 0.8); }],
      ])),
      onEnd: () => { b.doorLabel('glastuer', true); lights(true); b.strike(); b.cue('outside.taxi', {}); decay(s, 0); },
    },
    { seconds: 3, path: [0, 0, 1], look: [0, 0, 0], scene: new THREE.Scene(), fadeOut: soft ? { color: 'white', seconds: 3 } : undefined, fadeIn: soft ? { color: 'white', seconds: 3 } : undefined },
  ];
}

// ---------------------------------------------------------------- Ende B: Es geht statt dir
/** Der ganze Weg vom Ausgang zurück in den Keller, rückwärts. */
const BACK: P3[] = [[4, 1.6, 5.2], [4.2, 1.6, 1.5], [4.3, 1.55, -1.2], [4.3, 1.5, -8], [4.3, 1.5, -14.6], [3.4, 1.5, -15.9], [0.6, 1.5, -16], [-1.6, 1.5, -16], [-2.9, 1.4, -16.4], [-3.1, 0.7, -17.8], [-3.1, -1.4, -22], [-3.1, -1.5, -24.2], [-4.6, -1.55, -25.6]];
function endingB(s: Script, b: Buehne): Shot[] {
  const rows = Array.from({ length: 10 }, (_, i) => ({ id: `ende_g${i}`, x: i % 2 ? 5.35 : 3.25, z: -14.4 + i * 1.25, rot: i % 2 ? -90 : 90 }));
  const start = -15.4, speed = 1.12;
  const zAt = (t: number): number => start + t * speed;
  const lampZ = [-16.7, -13.7, -10.7, -7.7, -4.7, -1.7];
  const bowed = new Set<string>();
  return [
    {
      // Auge in Auge
      seconds: 4, path: [[4.05, 1.62, 5.4], [4, 1.62, 4.35]], look: [4, 1.6, 3], fov: [44, 34], shake: 0.6, ease: 'in', room: 'empfang', fadeIn: { seconds: 0.8 },
      onStart: () => {
        decay(s, 0.5); b.light('empfang', true);
        b.door('glastuer', false); b.door('tuer_empfang', false);
        b.put('ende_ich', 'empfang', 4, 3, SOUTH, { color: 'paper' });
        b.call('ende_ich', 'setPose', 'gerade');
      },
      onFrame: (t) => {
        b.call('ende_ich', 'setHead', 0, 0, t < 1.6 ? 0 : 24 * Math.min(1, (t - 1.6) / 1.4));
        if (t > 2.6) b.call('ende_ich', 'setFace', 'offen');
      },
    },
    {
      // Der Gang steht Spalier
      seconds: 12, path: [[4.3, 1.95, start - 2.5], [4.3, 1.6, start + 12 * speed - 2.6]], look: [[4.3, 1.2, start + 1.5], [4.3, 1.4, start + 12 * speed + 1.5]], fov: [68, 60], ease: 'linear', shake: 0.35, room: 'sonnengang',
      onStart: () => {
        b.variant('sonnengang', null); b.light('sonnengang', true);
        for (let i = 0; i < 6; i++) b.lamp('sonnengang', i, false);
        b.hide('ende_ich');
        b.put('ende_ich', 'sonnengang', 4.3, start, SOUTH, { color: 'paper' });
        b.call('ende_ich', 'releaseHead'); b.call('ende_ich', 'setFace', null); b.call('ende_ich', 'setGang', 'gehen');
        for (const r of rows) { b.put(r.id, 'sonnengang', r.x, r.z, r.rot); b.call(r.id, 'setPose', 'gerade'); }
      },
      onFrame: (t) => {
        const z = zAt(t);
        b.move('ende_ich', 4.3, z, SOUTH);
        lampZ.forEach((lz, i) => b.lamp('sonnengang', i, z > lz - 1.6));
        for (const r of rows) if (!bowed.has(r.id) && z > r.z - 0.9) { bowed.add(r.id); b.call(r.id, 'setPose', 'haengend', 0.5); }
        if (t > 9.5) b.door('tuer_empfang', true);
      },
      onEnd: () => { for (const r of rows) b.hide(r.id); },
    },
    {
      // Draußen, in der Sonne, zum ersten Mal
      seconds: 7, path: [[5.3, 0.6, 10.9], [4.8, 1.2, 10.7], [4.25, 1.6, 10.2]], look: [[4, 1.5, 6], [4, 1.6, 8], [4, 1.66, 8.7]], fov: [50, 20], room: 'vorplatz',
      onStart: () => {
        s.cue('ending.b:outside'); decay(s, 0.1);
        b.door('glastuer', true);
        b.put('ende_ich', 'empfang', 4, 3.4, SOUTH, { color: 'paper' });
        b.call('ende_ich', 'setGanz', true); // fertig entwickelt: Niemand hält sie mehr für die Kopie
        b.call('ende_ich', 'setGang', 'gehen');
      },
      onFrame: ((once) => (t: number) => { b.walk('ende_ich', [[4, 3.4], [4, 8.9]], t, 1.35); once(t); })(cues([
        [2.6, () => void s.say('EB_03').catch(() => { /* Abschnitt verlassen */ })],
        [4.9, () => { b.call('ende_ich', 'setHead', 0, -14, 0); }],
      ])),
    },
    {
      // Die Tür fällt zu, und das Haus holt sich zurück, was noch darin ist
      seconds: 12, path: BACK, look: [[4, 1.55, 12], [4, 1.6, 5.2], [4.2, 1.6, 1.5], [4.3, 1.5, -5], [4.3, 1.5, -11.5], [4.3, 1.5, -15.6], [2.6, 1.5, -16], [0.4, 1.5, -16], [-1.4, 1.5, -16], [-3, 1.2, -16.4], [-3.1, -0.2, -19.4], [-3.1, -1.3, -22.4], [-3.1, -1.5, -24]],
      fov: [58, 96], ease: rush, shake: 1.2,
      onStart: () => {
        decay(s, 0.55);
        for (const d of ['tuer_empfang', 'schleuse_ein', 'schleuse_aus', 'tuer_archiv']) b.door(d, true);
        b.door('glastuer', false); b.sfx('door_slam', 1); b.doorLabel('glastuer', false);
        b.light('sonnengang', true); b.light('schleuse', true); b.light('treppenhaus', true); b.light('archiv', true);
        for (let i = 0; i < 6; i++) b.lamp('sonnengang', i, true);
      },
      onFrame: (t) => {
        b.walk('ende_ich', [[4, 8.7], [4, 13], [12, 14.5]], t, 1.2);
        // Hinter der Kamera geht das Licht aus
        if (t > 7) b.light('empfang', false);
        lampZ.forEach((_, i) => { if (t > 9.9 - i * 0.32) b.lamp('sonnengang', i, false); });
      },
    },
    {
      // Der zweite Sessel ist nicht mehr frei
      seconds: 5, path: [[-6.9, -1.35, -28.3], [-7.45, -1.62, -27.35]], look: [[-7.6, -1.95, -26.3], [-7.62, -1.76, -26.3]], fov: [60, 27], ease: 'in', shake: 0.3, room: 'archiv',
      onStart: () => {
        s.sign('EB_04'); decay(s, 0.29); // Du bist noch der alte. Das Haus nicht.
        b.hide('ende_ich');
        b.put('ende_du', 'archiv', -7.65, -26.28, 165, { pose: 'sitzen', color: 'paper' });
        b.call('ende_du', 'setGanz', true);
        b.call('ende_du', 'setFace', 'zu'); b.call('ende_du', 'setHead', 0, 26, 0);
      },
      onFrame: (t) => {
        if (t > 3) b.call('ende_du', 'setHead', 0, 26 - 26 * Math.min(1, (t - 3) / 1.2), 0);
        if (t > 4.55) b.call('ende_du', 'setFace', 'schrei');
      },
    },
    {
      seconds: 4, path: [0, 0, 1], look: [0, 0, 0], scene: new THREE.Scene(),
      onEnd: () => { b.strike(); b.light('empfang', true); b.doorLabel('glastuer', true); },
    },
  ];
}

// ---------------------------------------------------------------- Ende C: Alle gehen nach Hause
function endingC(s: Script, b: Buehne): Shot[] {
  const pairs = Array.from({ length: 9 }, (_, i) => ({ id: `ende_h${i}`, x: 3.75 + (i % 2) * 1.05 + (i % 3) * 0.08, z: -8.6 - i * 0.95 }));
  const homes: (readonly (readonly [number, number])[])[] = [
    [[4, 3.6], [4, 12.4], [-9, 13]], [[4, 3.6], [4.2, 12.6], [17, 13]], [[4, 3.6], [3.7, 11.9], [2.4, 19], [-8, 21.8]], [[4, 3.6], [4.3, 12], [9, 21.8], [20, 21.9]],
  ];
  return [
    {
      // Er macht die Augen auf und steht auf, zum ersten Mal seit 1987
      seconds: 9, path: [[-4.4, -1.5, -27.2], [-4.9, -1.6, -28.3], [-6.3, -1.7, -28.8]], look: [[-6.2, -2.0, -26.6], [-6.2, -1.9, -26.6], [-6.4, -1.5, -26.9]], fov: [60, 48], shake: 0.4, room: 'archiv', fadeIn: { seconds: 1.2 },
      onStart: () => {
        decay(s, 0); b.light('archiv', true);
        b.cue('actor.hide:morgenroth'); b.cue('prop.show:morgenroth', { on: false });
        // Das Band ist von ihm abgefallen, der Blick und das Wort sind da
        b.cue('prop.show:archiv_gespinst', { on: false });
        b.cue('prop.on:archiv_monitor', { on: true }); b.cue('prop.text:archiv_monitor', { text: '0001\n100 %' });
        b.put('ende_vater', 'archiv', -6.2, -26.58, 200, { pose: 'sitzen', wer: 'morgenroth' });
        b.call('ende_vater', 'setHead', 0, 24, 0);
      },
      onFrame: (t) => {
        if (t > 2.4 && t < 4.6) b.call('ende_vater', 'setHead', 0, 24 - 30 * Math.min(1, (t - 2.4) / 1.8), 0);
        if (t > 5) { b.call('ende_vater', 'setPose', 'locker', 1.6); b.walk('ende_vater', [[-6.2, -26.58], [-6.42, -27.2]], t - 5, 0.4); }
      },
    },
    {
      // Vierhundertsechzehn, und jeder erkennt den Weg
      seconds: 11, path: [[4.3, 1.5, -6.2], [4.3, 1.65, -1.6]], look: [[4.3, 1.45, -12], [4.3, 1.4, -8]], fov: [54, 66], ease: 'linear', shake: 0.3, room: 'sonnengang',
      onStart: () => {
        b.variant('sonnengang', null); b.light('sonnengang', true); b.light('empfang', true);
        for (let i = 0; i < 6; i++) b.lamp('sonnengang', i, true);
        b.door('tuer_empfang', true);
        for (const p of pairs) { b.put(p.id, 'sonnengang', p.x, p.z, SOUTH); b.call(p.id, 'setGang', 'gehen'); }
      },
      onFrame: (t) => { for (const [i, p] of pairs.entries()) b.move(p.id, p.x, p.z + Math.max(0, t - i * 0.12) * 0.52, SOUTH); },
      onEnd: () => { for (const p of pairs) b.hide(p.id); },
    },
    {
      // Hinaus, die Straße hinauf und hinunter
      seconds: 14, path: [[4.6, 1.3, 13.4], [4.5, 1.9, 17], [3.4, 3.8, 21], [2.2, 6.6, 25]], look: [[4, 1.45, 6], [4.2, 1.5, 7], [5.4, 1.6, 8]], fov: [48, 62], room: 'vorplatz',
      onStart: () => {
        s.cue('day.outside'); b.door('glastuer', true);
        for (let i = 0; i < 8; i++) { b.put(`ende_w${i}`, 'empfang', 4, 2.2, SOUTH); b.call(`ende_w${i}`, 'setGang', 'gehen'); }
      },
      onFrame: (t) => { for (let i = 0; i < 8; i++) b.walk(`ende_w${i}`, [[4 + (i % 2 ? 0.2 : -0.2), 2.2], ...homes[i % 4].slice(1)], t + 2.6 - i * 1.35, 1.2 + (i % 3) * 0.08); },
    },
    {
      seconds: 6, path: [[2.2, 6.6, 25], [1.8, 9, 26.5]], look: [[5.4, 1.6, 8], [6, 9, 0]], fov: [62, 66], ease: 'in', room: 'vorplatz', fadeOut: { color: 'white', seconds: 5 },
      onFrame: (t) => { for (let i = 0; i < 8; i++) b.walk(`ende_w${i}`, [[4 + (i % 2 ? 0.2 : -0.2), 2.2], ...homes[i % 4].slice(1)], t + 16.6 - i * 1.35, 1.2 + (i % 3) * 0.08); },
      onEnd: () => { b.strike(); b.cue('prop.show:morgenroth', { on: true }); },
    },
  ];
}

/** Alle sind fort, nur deine Kopie steht noch hinter der Scheibe. Sie gibt dir zurück, was du ihr zuletzt gegeben hast, und verblasst. */
export function abschiedShots(s: Script, b: Buehne): Shot[] {
  const winken = (t: number): number => 78 * THREE.MathUtils.smoothstep(t, 2.2, 3.4);
  return [
    {
      seconds: 8.5, path: [[4.6, 1.55, 7.4], [4.2, 1.58, 6.5]], look: [[4, 1.42, 4.5], [4, 1.55, 4.5]], fov: [38, 30], shake: 0.4, ease: 'inOut', room: 'vorplatz', fadeIn: { color: 'white', seconds: 1.6 },
      onStart: () => {
        s.cue('day.outside'); decay(s, 0.32); b.light('empfang', true);
        b.door('glastuer', true); b.doorLabel('glastuer', false);
        b.put('ende_letzte', 'empfang', 4, 4.5, SOUTH, { color: 'paper' });
        b.call('ende_letzte', 'setPose', 'gerade'); b.call('ende_letzte', 'setGanz', true);
      },
      onFrame: ((once) => (t: number) => {
        b.call('ende_letzte', 'setArms', 0, winken(t));
        if (t > 3.2 && t < 4.7) b.call('ende_letzte', 'lippen', null, (t - 3.2) / 1.5, 0.7);
        once(t);
      })(cues([
        [3.2, () => void s.clip('LEBWOHL', line('EC_05').text.replace(/^[^:]*: */, '')).catch(() => { /* Abschnitt verlassen */ })],
        [6.4, () => b.call('ende_letzte', 'setHead', 0, 10, 0)],
      ])),
    },
    {
      // Von drinnen gegen das Licht: Das Bild von dir geht zurück ins Papier
      seconds: 9, path: [[3.2, 1.5, 2.4], [3.5, 1.5, 3.1]], look: [[4, 1.35, 5.4], [4, 1.4, 5.4]], fov: [42, 34], shake: 0.3, ease: 'inOut', room: 'empfang', fadeOut: { color: 'white', seconds: 2.6 },
      card: { title: '', text: line('EC_09').text, at: 0.8 },
      onStart: () => { b.call('ende_letzte', 'releaseHead'); b.move('ende_letzte', 4, 5, 215); b.call('ende_letzte', 'setStand', 40); },
      onFrame: ((once) => (t: number) => { b.call('ende_letzte', 'setArms', 0, 78 * (1 - THREE.MathUtils.smoothstep(t, 2.4, 4.6))); once(t); })(cues([
        [3, () => b.sfx('tape_stop', 0.35)], [3.2, () => { b.call('ende_letzte', 'setStand', 0); b.call('ende_letzte', 'setPose', 'haengend', 1.8); }],
      ])),
      onEnd: () => { b.strike(); b.doorLabel('glastuer', true); decay(s, 0); },
    },
  ];
}
export async function abschied(s: Script): Promise<void> {
  const b = new Buehne(s.ctx);
  try { await drive(s, null, abschiedShots(s, b), { hold: 'white' }); } finally { b.strike(); }
}

// ---------------------------------------------------------------- Ende D: Bleiben
/** Plätze, auf denen noch niemand sitzt (PUBLIKUM in levels/sendesaal.ts). */
const FREE: [number, number][] = [[0, 0], [0, 2], [0, 4], [0, 6], [0, 7], [1, 1], [1, 3], [1, 5], [2, 0], [2, 2], [2, 4], [2, 6], [3, 0], [3, 1], [3, 3], [3, 4], [3, 5], [3, 7]];
function endingD(s: Script, b: Buehne): Shot[] {
  const calm = s.ctx.settings.reduceFlashes;
  const seat: P3 = [-7.65, -1.95, -26.28];
  const around = (deg: number, r: number, y: number): P3 => [seat[0] + Math.sin((deg * Math.PI) / 180) * r, y, seat[2] + Math.cos((deg * Math.PI) / 180) * r];
  // Winkel um den Sessel: 180 ist vorn. Je Schlag kommen welche dazu, und alle rücken näher.
  const crowd = [180, 150, 212, 128, 235, 166, 196, 112, 250, 141, 222, 158, 204].map((deg, i) => ({ id: `ende_k${i}`, deg, from: Math.floor(i / 2) }));
  const gather = (step: number): void => {
    for (const [i, c] of crowd.entries()) {
      if (c.from > step) continue;
      const r = Math.max(0.95 + (i % 3) * 0.32, 2.6 - (step - c.from * 0.5) * 0.55 + (i % 4) * 0.2), p = around(c.deg, r, 0);
      b.put(c.id, 'archiv', Math.max(-9.1, p[0]), Math.max(-28.8, p[2]), c.deg + 180);
    }
  };
  const hit = (seconds: number, step: number, path: P3 | P3[], look: P3, fov: [number, number], face = false): Shot => ({
    seconds, path, look, fov, shake: 0.5, ease: 'linear', room: 'archiv',
    onStart: () => { gather(step); b.light('archiv', calm); b.sfx('hit', 0.5); if (face) for (const c of crowd) b.call(c.id, 'setFace', 'offen'); },
    onFrame: calm ? undefined : cues([[0.16, () => b.light('archiv', true)], [0.3, () => b.light('archiv', false)], [0.42, () => b.light('archiv', true)]]),
  });
  return [
    {
      // Von deinem Platz aus: erst er neben dir, dann der Gang, durch den gleich jemand kommt.
      seconds: 6, path: [-8, -1.9, seat[2]], look: [[-4.6, -1.85, -27.6], [-6.1, -1.7, -29.5]], fov: [56, 62], shake: 0.6, room: 'archiv', fadeIn: { seconds: 1.5 },
      onStart: () => { decay(s, 0.42); b.light('archiv', true); },
    },
    { ...hit(4, 0, [around(20, 1.5, -1.2), around(26, 1.4, -1.25)], around(180, 2, -1.6), [66, 60]), onStart: () => { b.put('ende_du', 'archiv', seat[0], seat[2], 165, { pose: 'sitzen', color: 'paper' }); b.call('ende_du', 'setGanz', true); gather(0); b.sfx('hit', 0.5); } },
    hit(3.5, 1, [around(105, 3.1, -0.5), around(115, 3, -0.55)], [seat[0], -1.9, seat[2]], [60, 56]),
    hit(3, 2, [around(-30, 1.7, -0.7), around(-24, 1.6, -0.8)], around(180, 1.2, -1.8), [70, 64]),
    hit(2.5, 3, [around(66, 2.6, -1.0), around(72, 2.4, -1.05)], around(165, 0.7, -1.7), [66, 60]),
    hit(2, 4, [around(10, 1.5, -0.3), around(8, 1.4, -0.35)], around(180, 1, -1.9), [74, 70]),
    hit(1.5, 5, [seat[0], -1.95, seat[2] - 0.1], around(182, 2, -1.45), [80, 74]),
    { ...hit(1.5, 6, [seat[0], -1.95, seat[2] - 0.1], around(180, 1.6, -1.2), [74, 50], true) },
    {
      // Der Saal ist ausverkauft. Heute und morgen. Auf der Bühne steht deine Kopie und sagt deinen Satz
      seconds: 10, path: [[-6.9, 1.5, -4.7], [-6.2, 1.9, -4.7], [-3.4, 3.2, -4.7]], look: [[-14, 1.3, -4.7], [-12, 1.2, -4.7], [-10, 0.7, -4.7]], fov: [24, 66], ease: 'inOut', room: 'sendesaal',
      card: { title: '', text: line('ED_07').text, at: 4, until: 9.2 },
      onStart: () => {
        for (const c of crowd) b.hide(c.id);
        b.light('archiv', true); b.light('sendesaal', true); b.variant('sendesaal', null);
        // Die freien Plätze füllen sich und die Wände gehen auf: Dahinter stehen noch mehr.
        for (const w of SCHWELLWERKE) { b.call(w.id, 'setSeite', -1); b.call(w.id, 'setBesetzt', true); b.call(w.id, 'setNah', 1); b.call(w.id, 'setZwang', 1); }
        b.call('saal_bogen', 'setWert', 1); b.call('saal_pfeifen', 'alle', true);
        for (const [i, [row, place]] of FREE.entries()) b.put(`ende_p${i}`, 'sendesaal', sendesaal.x + REIHEN[row] - 0.06, sendesaal.z + SITZE[place], -90, { pose: 'sitzen' });
        b.put('ende_saal', 'sendesaal', sendesaal.x + MIKRO.x - 0.5, sendesaal.z + MIKRO.z, 90, { color: 'paper' });
        b.call('ende_saal', 'setGanz', true); b.call('ende_saal', 'setPose', 'gerade');
      },
      onFrame: ((once) => (t: number) => { if (t > 0.9 && t < 2.6) b.call('ende_saal', 'lippen', null, (t - 0.9) / 1.7, 0.75); once(t); })(cues([
        [0.9, () => void s.say('EB_03', { wait: false }).catch(() => { /* Abschnitt verlassen */ })], [3.2, () => b.call('ende_saal', 'setFace', 'offen')], [4.4, () => b.sfx('clap', 0.8)],
      ])),
    },
    {
      seconds: 4, path: [0, 0, 1], look: [0, 0, 0], scene: new THREE.Scene(),
      onEnd: () => { b.strike(); },
    },
  ];
}

const MUSIC: Record<EndingKey, string> = { a: 'mus_ende_a', b: 'mus_ende_b', c: 'mus_ende_c', d: 'mus_ende_d' };
export const endingShots = (s: Script, b: Buehne, id: EndingKey, soft: boolean): Shot[] =>
  id === 'a' ? endingA(s, b, soft) : id === 'b' ? endingB(s, b) : id === 'c' ? endingC(s, b) : endingD(s, b);

/** Kamerafahrt eines Endes. Danach bleibt das Bild schwarz (Ende C: weiß), bis Tafeln, Film oder „Die Wand“ kommen. */
export async function endingDrive(s: Script, id: EndingKey, soft = false): Promise<void> {
  const b = new Buehne(s.ctx);
  prepareScores(s, soft || id === 'c' ? 'mus_abspann_hell' : 'mus_abspann');
  try { await drive(s, id === 'a' && soft ? 'mus_ende_a_hell' : MUSIC[id], endingShots(s, b, id, soft), { hold: id === 'c' || soft ? 'white' : 'black' }); } finally { b.strike(); }
}
