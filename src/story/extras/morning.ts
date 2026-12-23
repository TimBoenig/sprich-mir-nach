/**
 * act4.morning: der Morgen, der nicht aufhört (docs/story.md, Abschnitt 20). Falsches Ende, dann derselbe helle Sonnengang immer
 * wieder. Stimmt alles, bis ans Ende gehen; ist etwas falsch, umkehren. Juna rechnet mit sieben
 * richtigen Durchgängen, aber so lange hält der Morgen nicht: Nach dem vierten reißt er, mitten im Zählen.
 */
import * as THREE from 'three';
import type { PhaseDef } from '@core';
import type {} from '../../extras'; // Dienst andenken
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { T } from './text';
import { around, aside, move, sfx, shock, shuffle } from './util';

export const NEEDED = 7;
/** Hier reißt er wirklich. */
export const REISST = 4;
/** Bei diesem Stand hängen einmal die eigenen Schreckbilder im Gang. */
const EIGENE_BEI = 2;
const RAHMEN = ['gang_bild1', 'gang_bild2', 'gang_bild3'] as const;

interface Change { x?: number; z?: number; rot?: number; hidden?: boolean; params?: Record<string, unknown> }
export interface Anomaly {
  id: string;
  /** Requisite, die es dafür in der Welt geben muss. */
  prop?: string;
  change?: Change;
  on?: (s: Script) => void;
  off?: (s: Script) => void;
  /** Unauffällig (kommt nicht als erster Fehler). */
  subtle?: boolean;
}

/** Fehler im Gang. Alles liegt vor dem Spieler und ist beim Durchgehen zu sehen oder zu hören. */
export const ANOMALIES: Anomaly[] = [
  { id: 'wegweiser', prop: 'gang_wegweiser', change: { params: { text: tr('← Stimmkabine 0417\nBleib · Bleib →\nKein Ausgang ↑') } } },
  { id: 'portrait', prop: 'gang_bild1', change: { params: { motif: 'portrait' } } },
  { id: 'portrait2', prop: 'gang_bild2', change: { params: { motif: 'portrait' } } },
  { id: 'bild_weg', prop: 'gang_bild2', change: { hidden: true }, subtle: true },
  { id: 'bild_gross', prop: 'gang_bild3', change: { params: { w: 1.5, h: 1.2 } } },
  { id: 'palme_riesig', prop: 'gang_pflanze2', change: { x: 1.9, z: 1.0, params: { size: 1.7 } } },
  { id: 'palme_weg', prop: 'gang_pflanze2', change: { hidden: true }, subtle: true },
  { id: 'schild_licht', prop: 'gang_schild_licht', change: { params: { text: tr('Dunkelstudio') } }, subtle: true },
  { id: 'schild_regie', prop: 'gang_schild_schnitt', change: { params: { text: tr('Schrei') } }, subtle: true },
  { id: 'schild_abgleich', prop: 'gang_schild_abgleich', change: { params: { text: tr('Für immer') } }, subtle: true },
  { id: 'lampe', prop: 'gang_aufnahme_3', on: (s) => s.cue('prop.on:gang_aufnahme_3', { on: true }), off: (s) => s.cue('prop.on:gang_aufnahme_3', { on: false }) },
  { id: 'gast', prop: 'gang_bild1', on: (s) => s.cue('actor.place:morgen_gast', { room: 'sonnengang', x: 0.5, z: 7.2, rot: -90, params: { color: 'paper' } }), off: (s) => s.cue('actor.hide:morgen_gast') },
  { id: 'wand', prop: 'gang_bild1', on: (s) => s.cue('actor.place:morgen_wand', { room: 'sonnengang', x: 2.5, z: 3.2, rot: 90, params: { scale: 0.7 } }), off: (s) => s.cue('actor.hide:morgen_wand') },
  { id: 'summen' },
  { id: 'eigene_stimme' },
];

/**
 * Der eine Fehler, der nicht gewürfelt wird: In allen drei Rahmen hängt der Spieler selbst. Vorn, wie er am ersten Tag gelächelt hat,
 * dahinter zwei der Bilder, die das Haus beim Erschrecken heimlich gemacht hat, mit der echten Uhrzeit. Kein Ton, kein Wort dazu.
 * Nur mit Kamera und außerhalb des Streamer-Modus, die Bilder gibt es allein im Arbeitsspeicher (src/extras/keepsake.ts).
 */
function eigeneBilder(s: Script): Anomaly | null {
  const shots = s.ctx.services.tryGet('andenken')?.shots(RAHMEN.length) ?? [];
  if (s.ctx.settings.streamerMode || shots.length < RAHMEN.length || !RAHMEN.every((r) => s.obj(r))) return null;
  let tex: THREE.Texture[] = [];
  return {
    id: 'eigene_bilder',
    on: () => {
      tex = shots.map(({ canvas, label }, i) => {
        const c = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
        const g = c.getContext('2d')!;
        g.drawImage(canvas, 0, 0);
        g.font = 'bold 15px monospace'; g.fillStyle = 'rgba(12,11,10,0.7)'; g.fillRect(0, c.height - 26, c.width, 26);
        g.fillStyle = '#e9e1cf'; g.fillText(label, 10, c.height - 8, c.width - 20);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        move(s, RAHMEN[i], 'setTexture', t);
        return t;
      });
    },
    off: () => { for (const r of RAHMEN) move(s, r, 'setTexture', null); for (const t of tex) t.dispose(); tex = []; },
  };
}

/** Plan der Durchgänge: nie mehr als zwei fehlerfreie hintereinander, kein Fehler doppelt, der erste ist deutlich. */
export function nextPass(o: { seen: Set<string>; clean: number; firstDone: boolean; pool: readonly Anomaly[]; rnd?: () => number }): Anomaly | null {
  const rnd = o.rnd ?? Math.random;
  if (o.firstDone && o.clean < 2 && rnd() < 0.34) return null;
  const fresh = o.pool.filter((a) => !o.seen.has(a.id));
  const from = o.firstDone ? fresh : fresh.filter((a) => !a.subtle && a.prop);
  const list = from.length ? from : o.pool;
  return shuffle(list, rnd)[0] ?? null;
}

async function falseEnding(s: Script): Promise<void> {
  const { ctx } = s;
  const ui = ctx.services.get('ui');
  s.cue('door.open:exit');
  sfx(s, 'bird'); s.sub('SUB_71');
  await s.say('A4_MOR_01');
  await s.say('A4_MOR_02');
  await s.reach('zone.reception.door', { fallbackWait: 1, goal: T('ZIEL_MOR_1') });
  await ui.fade?.(1, 2.4, '#fff6dc');
  s.check();
  await s.say('EA_04');
  await s.wait(1.2);
  await s.say('EA_05');
  await s.wait(3.5);
  s.cue('sfx:glitch');
  await s.wait(1.2);
}

export const morning: PhaseDef = scene('act4.morning', 'act4', { spawn: 'reception', next: 'act4.margit', checkpoint: true, decay: 0 }, async (s) => {
  const { ctx } = s;
  const ui = ctx.services.get('ui');
  const clips = ctx.services.get('clips');
  const fade = async (to: number, sec: number): Promise<void> => { await ui.fade?.(to, sec, '#fff6dc'); s.check(); };
  s.decay(0, true); // sofort hell, sonst dämmert es 20 Sekunden lang aus dem Dunkel der Flucht herauf
  if (!ctx.flags.get('morning_seen')) await falseEnding(s);
  ctx.flags.set('morning_seen', true);
  if (!s.obj('zone.hall.back') || !s.obj('zone.hall.end')) { await fade(0, 0.5); await s.say('A4_MOR_15'); s.next(); return; }

  // Startpunkt ein Stück im Gang: vorn liegt alles, was falsch sein kann, hinten der Rückweg.
  const start = ctx.services.get('world').getSpawn('hall');
  const from = start.position.clone();
  from.z -= 1.5;
  let current: Anomaly | null = null;
  const clear = (): void => {
    if (current?.change && current.prop) s.cue(`prop.reset:${current.prop}`);
    current?.off?.(s);
    current = null;
  };
  const place = (a: Anomaly | null): void => {
    clear();
    current = a;
    if (a?.change && a.prop) s.cue(`prop.change:${a.prop}`, a.change);
    a?.on?.(s);
    ctx.player.teleport(from.clone(), start.yaw);
  };
  /** Ein Durchgang. true = Spieler ging bis ans Ende, false = umgekehrt. */
  const walk = async (goal: string, rule?: 'morning'): Promise<boolean> => {
    let hummed = false;
    const stop = s.every(() => {
      // Auf halber Strecke summt es aus dem Lautsprecher: richtig, falsch oder mit der Stimme des Spielers.
      if (hummed || ctx.player.position.z > from.z - 5) return;
      hummed = true;
      if (current?.id === 'eigene_stimme') { s.sub('SUB_74'); clips.play(clips.hasAudio('S1') ? 'S1' : 'NAME', { effect: 'tape' }); return; }
      const wrong = current?.id === 'summen';
      s.sub(wrong ? 'SUB_02' : 'SUB_01');
      sfx(s, wrong ? 'hum.wrong' : 'hum.full', around(s, 0, 4, 2));
    });
    try {
      await s.task(goal, () => s.until(() => s.near('zone.hall.end') || s.near('zone.hall.back')), { kind: 'go', rule });
      return s.near('zone.hall.end');
    } finally { stop(); }
  };
  const pool = ANOMALIES.filter((a) => (a.prop ? !!s.obj(a.prop) : a.id !== 'eigene_stimme' || clips.hasAudio('S1') || clips.hasAudio('NAME')));

  try {
    place(null);
    s.cue('sfx:bird');
    await fade(0, 1.5);
    await s.say('A4_MOR_03');
    await s.wait(1);
    await s.say('A4_MOR_04');
    // Vom Umsehen erzählt sie, während er sich schon umsieht.
    await s.task(T('ZIEL_MOR_2'), () => s.say('A4_MOR_05'), { kind: 'go' });
    // Erster Durchgang: so sieht der richtige Gang aus.
    while (!await walk(T('ZIEL_MOR_2'))) { await fade(1, 0.35); place(null); await fade(0, 0.35); }
    await fade(1, 0.35);

    const seen = new Set<string>();
    let score = 0, clean = 0, missed = 0, firstDone = false, told = 0, eigene = false;
    const count = (): void => ui.notice(T('A4_MOR_T1', { n: score, max: NEEDED }), 'info');
    while (score < REISST) {
      const selbst = score >= EIGENE_BEI && !eigene ? eigeneBilder(s) : null;
      if (selbst) eigene = true;
      const a = selbst ?? nextPass({ seen, clean, firstDone, pool });
      place(a);
      s.decay(Math.min(0.4, score * 0.1));
      await fade(0, 0.35);
      if (told === 0) { told = 1; s.brief('morning'); await s.say('A4_MOR_06'); }
      const ahead = await walk(T('ZIEL_MOR_3', { n: score, max: NEEDED }), 'morning');
      const right = ahead === (a === null);
      await fade(1, 0.35);
      if (a) { seen.add(a.id); firstDone = true; clean = 0; } else clean++;
      if (right) {
        score++;
        count();
        if (score === 1) await s.say('A4_MOR_07');
        else if (score === 2) await s.say('A4_MOR_08');
        else if (score === 3) await s.say('A4_MOR_12');
        else if (score === REISST) await s.say('A4_MOR_13');
      } else {
        score = Math.max(0, score - 1);
        count();
        ctx.completeness.give('give.looked', 2);
        await s.say(a ? 'A4_MOR_10' : 'A4_MOR_09');
        if (a) { seen.delete(a.id); if (missed++ % 2 === 0) await s.say('A4_MOR_11'); }
      }
    }
  } finally { clear(); }

  // Der Morgen reißt. Erst hören nur die Vögel auf.
  s.cue('stille:5');
  await s.wait(1.9);
  place(null);
  s.decay(1);
  s.cue('lights.out:all');
  s.cue('sfx:power_down');
  shock(s, 'morgen_reisst', 0.9);
  await fade(0, 0.2);
  aside(s, 'A4_MOR_14');
  await s.wait(6);
  s.cue('torch:on');
  await s.lead('zone.reception', tr('Geh zum Empfang. Dort ist die Tür nach draußen.'), () => s.say('A4_MOR_15'), { soft: true });
  s.next();
});
