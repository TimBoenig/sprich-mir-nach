/**
 * Im Gleichschritt (act4.return, nach der Inventur). Das Lager wird geräumt: Unter der Deckenschiene ziehen die Andenken in einer Reihe
 * hinaus, und unter dem Haken mit der 0417 ist ein Platz frei. Hinaus kommt der Spieler nur als einer von ihnen.
 *
 * Die Regel steht auf einen Blick da: Gehen sie, geh. Stehen sie, steh. Jeder Halt kommt mitten im Schritt, dann drehen sich alle Köpfe.
 * Wer weitergeht, fällt auf. Wer zurückbleibt, auf den wartet die ganze Reihe: Niemand kann hier hängen bleiben.
 */
import * as THREE from 'three';
import { rulesFor } from '../../core/difficulty';
import { tr } from '../../i18n/lang';
import type { Script } from '../script';
import { Buehne } from './buehne';
import { sfx, shock, situation } from './util';

const RAUM = 'rohlingslager', RX = 6, RZ = -18.2, HAKEN = 'marsch_haken', SEITEN = ['tuer_lager', 'tuer_hinterhaus_lager'];
type P2 = readonly [number, number];
/** Weg in Raumkoordinaten: unter der Schiene (levels/architektur.ts, lager_bahn) bis durch die Tür ins Lichtstudio. */
export const WEG: readonly P2[] = [[0.9, 1.15], [8.1, 1.15], [8.1, 2.95], [0.9, 2.95], [0.9, 4.65], [6.3, 4.65], [6.3, 9.2]];
/** Der Platz des Spielers: Start neben der Raummitte, Ende kurz vor der Tür. Dazwischen die Stellen, an denen alle stehen bleiben. */
export const START = 11.9, ZIEL = 25.4, HALTE: readonly number[] = [14.6, 18.4, 22.4];
const TEMPO = 0.85, ABSTAND = 1.1, VORN = 3, HINTEN = 7, SCHRITT = 0.56;

/** Punkt und Blickrichtung (Grad) nach d Metern auf dem Weg. */
export function aufWeg(weg: readonly P2[], d: number): { x: number; z: number; rot: number } {
  let rest = Math.max(0, d);
  for (let i = 1; ; i++) {
    const [ax, az] = weg[i - 1], [bx, bz] = weg[i], l = Math.hypot(bx - ax, bz - az);
    if (rest <= l || i === weg.length - 1) {
      const k = Math.min(1, rest / l);
      return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, rot: (Math.atan2(bx - ax, bz - az) * 180) / Math.PI };
    }
    rest -= l;
  }
}

/** Alle Andenken im Lager zeigen oder verstecken. Nach dem Stromausfall und nach dem Marsch ist es leer, dafür sind alle Gesichter aus der Wand getreten. */
export function lager(s: Script, voll: boolean): void {
  const ids = s.ctx.services.tryGet('worldStage')?.world.room(RAUM)?.def.props?.flatMap((p) => (p.id?.startsWith('lager_r_') ? [p.id] : [])) ?? [];
  for (const id of ids) s.cue(`prop.show:${id}`, { on: voll });
  s.cue('prop.call:lager_gesichter', { fn: 'setOut', args: [voll ? 0 : 1] });
  if (voll) s.cue('prop.on:lager_form_0417');
}

export async function marsch(s: Script): Promise<void> {
  const { ctx } = s, { player } = ctx, world = ctx.services.tryGet('worldStage')?.world, b = new Buehne(ctx);
  if (!world?.room(RAUM)) { await s.wait(1); return; }
  const mercy = rulesFor(ctx.settings.difficulty).mercy;
  const reihe = Array.from({ length: VORN + HINTEN }, (_, i) => ({ id: `marsch_${i}`, versatz: (i < VORN ? VORN - i : VORN - 1 - i) * ABSTAND }));
  let d = START;
  const stelle = (): void => {
    for (const r of reihe) {
      const w = d + r.versatz, q = aufWeg(WEG, w), o = s.obj(r.id);
      if (o) o.visible = w < ZIEL + 3.4; // hindurch und fort
      b.move(r.id, RX + q.x, RZ + q.z, q.rot);
    }
    const h = s.obj(HAKEN), q = aufWeg(WEG, d + 0.6);
    if (h) { h.position.x = RX + q.x; h.position.z = RZ + q.z; h.rotation.y = ((q.rot + 180) * Math.PI) / 180; }
  };
  const abstand = (): number => { const q = aufWeg(WEG, d); return Math.hypot(player.position.x - RX - q.x, player.position.z - RZ - q.z); };
  /** Alle Köpfe zum Spieler, oder wieder nach vorn. */
  const koepfe = (her: boolean): void => {
    for (const r of reihe) if (her) b.call(r.id, 'lookAt', player.position.x, player.position.z, 115); else b.call(r.id, 'setHead', 0, 4, 0);
  };
  const ertappt = (punkte: number): void => {
    ctx.completeness.give('give.moved', punkte);
    shock(s, 'marsch_ertappt', 0.6);
    for (const r of reihe) b.call(r.id, 'setFace', 'offen');
    ctx.timers.after(1.4, () => { for (const r of reihe) b.call(r.id, 'setFace', null); }, s.phaseId);
  };
  /** Die Hände an der Schiene ziehen mit der Reihe. */
  const bahn = (an: boolean): void => { s.cue('prop.call:bau_lager_bahn', { fn: 'setRun', args: [an ? TEMPO : 0] }); };
  const lampe = (an: boolean): void => b.lamp(RAUM, 3, an, { level: an ? 0.4 : 1, fade: 1 });

  try {
    // Dunkel, ein Ruck in der Schiene, und die Reihe steht
    s.cue('torch:off'); s.cue('sfx:power_down');
    lager(s, false);
    await s.wait(0.6);
    for (const [i, r] of reihe.entries()) {
      const q = aufWeg(WEG, d + r.versatz);
      b.put(r.id, RAUM, RX + q.x, RZ + q.z, q.rot, { pose: 'gerade', zustand: 'leer', wer: i % 3 === 1 ? 'dame' : 'herr', scale: 0.94 + (i % 4) * 0.03 });
      b.call(r.id, 'setGang', 'gehen');
    }
    world.removeProp(HAKEN);
    world.spawnProp(RAUM, { id: HAKEN, type: 'bahnhaken', x: aufWeg(WEG, d).x, z: aufWeg(WEG, d).z, params: { text: '0417', h: 2.66 } });
    stelle(); koepfe(false);
    s.cue('door.unlock:tuer_lager_studio'); s.cue('door.open:tuer_lager_studio');
    lampe(true);
    sfx(s, 'drag', HAKEN, 1.2); sfx(s, 'pipe_hit', HAKEN, 0.8);
    s.brief('march');
    s.cue('torch:on');
    await situation(s, 'marsch', async () => {
      await s.reach(HAKEN, { radius: 0.85, fallbackWait: 1, rule: 'march', goal: tr('Stell dich in die Reihe, unter das Schild 0417') });
      // Er steht im Raum: Ab jetzt geht es nur noch mit der Reihe hinaus, sonst wartet sie auf jemanden, der im Gang spazieren geht
      for (const t of SEITEN) { s.cue(`door.close:${t}`); s.cue(`door.lock:${t}`); }
      await s.wait(3);
      await ziehen();
      // Ein Flackern, und hinter ihm geht niemand mehr
      sfx(s, 'flicker'); s.cue('torch:off');
      await s.wait(0.35);
      b.strike(); world.removeProp(HAKEN);
      s.cue('torch:on'); s.cue('sfx:breath_headphones');
    });
  } finally {
    b.strike(); world.removeProp(HAKEN); bahn(false);
    for (const t of SEITEN) s.cue(`door.unlock:${t}`);
    lampe(false);
    s.cue('torch:on');
  }

  async function ziehen(): Promise<void> {
    const zeile = (still: boolean): number => s.goal(still ? tr('Sie stehen. Bleib stehen') : tr('Sie gehen. Geh mit, bleib unter deinem Schild'), { kind: still ? 'do' : 'go', target: HAKEN, rule: 'march' });
    let takt = 0, steht = false, gewartet = false;
    let g = zeile(false);
    bahn(true); s.cue('marsch:geh');
    const schritt = s.every((dt) => {
      if (steht) return;
      d = Math.min(ZIEL, d + TEMPO * dt);
      stelle();
      if ((takt += dt) < SCHRITT) return;
      // Ein Tritt für alle, von vorn und von hinten
      takt -= SCHRITT;
      sfx(s, 'footstep', reihe[0].id, 1.3); sfx(s, 'footstep', reihe[VORN].id, 1.3); sfx(s, 'footstep', reihe[VORN + 2].id, 1.1);
    });
    /** Die Reihe steht. Der Spieler hat kurz Zeit, es zu merken. */
    const anhalten = async (): Promise<void> => {
      steht = true; bahn(false);
      s.cue('marsch:halt');
      s.clearGoal(g); g = zeile(true);
      ctx.services.get('audio').duck?.(0.85, 3);
      const vor = player.position.clone();
      let bewegt = 0, gemerkt = false, t = 0;
      const seh = s.every((dt) => {
        t += dt;
        const v = Math.hypot(player.position.x - vor.x, player.position.z - vor.z) / Math.max(dt, 0.001);
        vor.copy(player.position);
        if (t > 0.75 * mercy && v > 0.3) bewegt += dt;
        if (bewegt > 0.15 && !gemerkt) { gemerkt = true; ertappt(4); }
      });
      try {
        await s.wait(1);
        koepfe(true); sfx(s, 'creak', reihe[VORN].id, 0.8);
        await s.wait(1.9);
        // Wer ertappt wurde, bekommt keine zweite Strafe, aber sie sehen länger hin
        if (gemerkt) await s.wait(1);
      } finally { seh(); }
      koepfe(false);
      await s.wait(0.3);
      s.clearGoal(g); g = zeile(false);
      steht = false; takt = SCHRITT;
      bahn(true); s.cue('marsch:geh');
    };
    try {
      for (let i = 0; d < ZIEL;) {
        await s.until(() => (i < HALTE.length && d >= HALTE[i]) || d >= ZIEL || abstand() > 1.7);
        if (d >= ZIEL) break;
        if (i < HALTE.length && d >= HALTE[i]) { i++; await anhalten(); continue; }
        // Der Platz ist leer: Die ganze Reihe bleibt stehen und wartet
        steht = true; bahn(false);
        s.cue('marsch:warten');
        koepfe(true);
        if (gewartet) ertappt(3); else shock(s, 'marsch_warten', 0.4);
        gewartet = true;
        s.clearGoal(g);
        g = s.goal(tr('Sie warten auf dich. Geh zurück unter dein Schild'), { kind: 'go', target: HAKEN, rule: 'march' });
        await s.until(() => abstand() < 0.9);
        s.clearGoal(g); g = zeile(false);
        koepfe(false);
        await s.wait(0.5);
        steht = false;
        bahn(true); s.cue('marsch:geh');
      }
    } finally { schritt(); s.clearGoal(g); }
  }
}
