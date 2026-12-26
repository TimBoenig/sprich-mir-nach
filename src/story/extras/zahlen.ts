/**
 * act3.blindwalk, „Eins, zwei, drei“ (docs/story.md, Abschnitt 30): Verstecken spielen, gegen die eigene Stimme.
 *
 * Am Ende des Sonnengangs hängt ein Zettel: Zähl laut bis fünf, dann bin ich dran. Mit jeder Zahl, die der Spieler sagt, geht im Gang eine
 * Lampe aus, zuletzt die über ihm. Dann ist es still. Und dann zählt es, vom anderen Ende, mit seiner Stimme und in seinem Tonfall: „Eins.“
 * Eine Lampe geht an, darunter steht jemand und hält sich die Augen zu. Mit jeder Zahl eine Lampe näher. Bei fünf muss er hinter der Tür
 * des Schneideraums sein. Die fünfte Zahl spricht es durch das Türblatt. Es fragt, wer da ist (mit den Sätzen aus der Vertonung), und geht.
 * Und dann, im Raum, dicht hinter ihm: „Eins.“
 *
 * Ersetzt den „Blick“ (dreimal Augen zu bei Licht aus). Wer nicht zählt, gibt keine Zahlen her: Dann klopft es, und die Kopie wird leerer.
 */
import * as THREE from 'three';
import { rulesFor, type PhaseDef } from '@core';
import { scene, type Script } from '../script';
import { T } from './text';
import { around, freeSpot, move, sfx, shock, situation } from './util';
import { hoere, splitWords, WordCounter } from './wort';

export const BIS = 5;
/** Lampen im Sonnengang von Süd nach Nord (levels/studioMorgenrot.ts). Unter der Eins steht es am weitesten weg. */
const LAMPEN = [5, 4, 3, 2, 1, 0] as const;
/** Wo es bei eins bis vier steht: z im Gang, je unter einer Lampe. Die Tür zum Schneideraum liegt bei 6,7. */
const STAND = [16.5, 13.5, 10.5, 7.7] as const;
/** Sekunden je Zahl auf „Spende“. Fünf Zahlen dauern gut doppelt so lang wie der Weg im Gehen. */
const TAKT = 1.55;
/** So lange wartet es auf die erste Zahl und auf jede weitere. */
const WARTEN = 14, WEITER = 6;
/** Türen im Gang, hinter denen man sich nicht verstecken kann. */
const ANDERE = ['tuer_abgleich', 'tuer_lager', 'tuer_lichtstudio', 'tuer_kabine_1', 'tuer_regie', 'tuer_tee', 'tuer_empfang'];
/** Wer sucht: die Blinde Kuh. Fremde Hände halten ihr die Augen zu, bis sie fertig gezählt hat (docs/figuren.md). */
const WER = { wer: 'blindekuh' };

/** Aus den Wortstücken einer Aufnahme die fünf Zahlen auswählen: die längsten, in ihrer Reihenfolge. Zu wenige: die letzten wiederholen sich nicht, sie fehlen. */
export function zahlenAus<T extends { length: number }>(stuecke: readonly T[]): (T | undefined)[] {
  const best = [...stuecke].sort((a, b) => b.length - a.length).slice(0, BIS);
  const out: (T | undefined)[] = stuecke.filter((x) => best.includes(x)).slice(0, BIS);
  while (out.length < BIS) out.push(undefined);
  return out;
}

export const zahlen: PhaseDef = scene('act3.blindwalk', 'act3', { spawn: 'hall_north', next: 'act3.light', checkpoint: true, decay: 0.79 }, async (s) => {
  const { ctx } = s, clips = ctx.services.get('clips'), welt = ctx.services.tryGet('worldStage')?.world, gang = welt?.room('sonnengang')?.def;
  const lampe = (i: number, on: boolean, level = 0.9): void => { welt?.setLamp('sonnengang', i, on, { level, fade: on ? 0.05 : 0.12 }); };
  const ort = (z: number, y = 1.5): THREE.Vector3 => new THREE.Vector3((gang?.x ?? 0) + 1.5, y, (gang?.z ?? 0) + z);
  const zu = ANDERE.filter((t) => welt?.door(t) && !welt.door(t)!.locked);
  const drin = (): boolean => s.near('zone.cutting.inside');
  let gezaehlt = 0, erwischt = false;

  /** Die Zahl `n`, wie der Spieler sie gesagt hat. Wer nicht gezählt hat, hört es so oft klopfen. */
  const sagt = (n: number, at: THREE.Vector3 | undefined, sub: string, volume = 1): void => {
    const zahl = T(`A3_VST_N${n}`);
    if (gezaehlt > 1) {
      if (!clips.play(`ZAHL_${n}`, { effect: 'plain', volume, position: at, fear: 0 })) sfx(s, 'whisper', at, volume);
      if (ctx.settings.subtitles) ctx.services.get('ui').subtitle(T(sub, { zahl }), { duration: 1.4 });
      return;
    }
    for (let k = 0; k < n; k++) ctx.timers.after(0.05 + k * 0.2, () => { if (s.alive) sfx(s, 'knock', at, volume * 1.3); }, s.phaseId);
    if (ctx.settings.subtitles) ctx.services.get('ui').subtitle(T('SUB_100', { zahl }), { duration: 1.4 });
  };

  for (let n = 1; n <= BIS; n++) clips.forget(`ZAHL_${n}`);
  try {
    for (const t of zu) s.cue(`door.lock:${t}`);
    s.cue('door.lock:tuer_schnitt');
    s.cue('room.lights:sonnengang', { on: true });
    s.cue('torch:off');
    LAMPEN.forEach((i) => lampe(i, true));
    s.cue('actor.place:zahlen_zettel', { room: 'sonnengang', x: 2.6, z: 1.35, rot: -90, params: { type: 'schild', art: 'zettel', w: 0.62, aspect: 1.55, text: T('A3_VST_Z').replace(/\\n/g, '\n') } });
    move(s, 'schnitt_monitor_2', 'setOn', true);

    await situation(s, 'zahlen', async () => {
      // ---------------------------------------------------------- Du zählst
      sfx(s, 'child_laugh', ort(16.5), 0.8);
      await s.wait(2.2);
      ctx.player.movementLocked = true;
      void ctx.player.lookAt(ort(12, 1.5), 1.1);
      const roh = clips.take('ZAHLEN_ROH', 40), zaehler = new WordCounter();
      const off = hoere(s, (m) => {
        if (zaehler.n >= BIS || !zaehler.update(m)) return;
        const n = zaehler.n;
        gezaehlt = n;
        lampe(LAMPEN[n - 1], false);
        sfx(s, 'switch', ort([16.5, 13.5, 10.5, 7.5, 4.5][n - 1], 2.4), 1);
        s.count(n, BIS);
      });
      try {
        await s.task(T('ZIEL_VST_1'), () => s.until(() => zaehler.n >= BIS || zaehler.since > (zaehler.n ? WEITER : WARTEN)), { kind: 'do', sense: 'speak', noSign: true, hint: T('ZIEL_VST_1H') });
      } finally { off(); }
      await s.wait(0.45); // das letzte Wort ausklingen lassen
      const ok = await roh.stop(), aufnahme = ok ? clips.getAudio('ZAHLEN_ROH') : null;
      s.check();
      if (aufnahme) {
        zahlenAus(splitWords(aufnahme.getChannelData(0), aufnahme.sampleRate)).forEach((x, i) => {
          if (!x) return;
          // Mit etwas Stille dahinter, damit auch eine sehr kurze Zahl abgespielt wird
          const b = new Float32Array(Math.max(x.length, Math.round(aufnahme.sampleRate * 0.35)));
          b.set(x); clips.put(`ZAHL_${i + 1}`, b, aufnahme.sampleRate);
        });
        clips.forget('ZAHLEN_ROH');
      }
      const verweigert = gezaehlt < 2;
      if (verweigert) { ctx.completeness.erase(4); ctx.services.get('ui').notice(T('A3_VST_U1'), 'info'); }
      // Den Rest macht das Haus selbst, bis nur noch die Lampe über ihm brennt
      for (let n = gezaehlt; n < BIS; n++) { lampe(LAMPEN[n], false); sfx(s, 'switch', ort(16.5 - n * 3, 2.4)); await s.wait(0.35); }
      await s.wait(1.3);
      lampe(0, false);
      s.cue('sfx:power_down');
      await s.wait(2.6); // nichts

      // ---------------------------------------------------------- Es zählt
      const takt = TAKT / rulesFor(ctx.settings.difficulty).chase;
      s.cue('door.unlock:tuer_schnitt'); s.cue('door.open:tuer_schnitt');
      const ziel = s.goal(T('ZIEL_VST_2'), { kind: 'go', target: 'zone.cutting.inside' });
      let hinein = false;
      const tuer = s.every(() => {
        if (hinein || !drin()) return;
        hinein = true;
        s.clearGoal(ziel);
        s.cue('door.lock:tuer_schnitt');
      });
      try {
        for (let n = 1; n < BIS; n++) {
          const z = STAND[n - 1];
          if (n > 1) lampe(LAMPEN[n - 2], false);
          s.cue('actor.place:zahlen_kuh', { room: 'sonnengang', x: 1.5, z, rot: 180, params: WER });
          lampe(LAMPEN[n - 1], true, 1.1);
          sfx(s, 'flicker', ort(z, 2.4), 0.7);
          sagt(n, ort(z), n === 1 ? 'SUB_95' : 'SUB_96', 0.85 + n * 0.12);
          if (n === 1) { ctx.player.movementLocked = false; s.cue('torch:on'); }
          await s.wait(takt);
        }
      } finally { tuer(); s.clearGoal(ziel); }
      LAMPEN.forEach((i) => lampe(i, false));

      if (!hinein) {
        // ------------------------------------------------------ Erwischt
        erwischt = true;
        s.cue('torch:off');
        await s.wait(0.45);
        const f = ctx.player.forward().setY(0).normalize(), p = ctx.player.position;
        s.cue('actor.place:zahlen_kuh', { room: 'sonnengang', wx: p.x + f.x * 0.85, wz: p.z + f.z * 0.85, face: true, params: WER });
        move(s, 'zahlen_kuh', 'setFace', 'schrei'); move(s, 'zahlen_kuh', 'setPose', 'packen');
        sagt(5, undefined, 'SUB_97', 1.3);
        s.cue('torch:on');
        shock(s, 'versteck_gefunden', 1);
        ctx.completeness.give('give.reached', 6);
        await s.wait(1.1);
        s.cue('torch:off');
        await s.wait(0.5);
        s.cue('actor.hide:zahlen_kuh'); s.cue('torch:on');
        await s.wait(0.6);
        return;
      }

      // ---------------------------------------------------------- Hinter der Tür
      s.cue('actor.hide:zahlen_kuh');
      const vorTuer = new THREE.Vector3((gang?.x ?? 0) + 0.45, 1.5, (gang?.z ?? 0) + 6.7), mic = ctx.sensors.mic;
      sfx(s, 'barefoot_step', vorTuer, 1.4);
      await s.wait(0.6);
      sagt(5, vorTuer, 'SUB_97', 1.1);
      let laut = 0, gehoert = false;
      const horch = s.every((dt) => {
        laut = mic.speaking || mic.voiceClass === 'speech' || mic.voiceClass === 'shout' ? laut + dt : Math.max(0, laut - dt * 0.5);
        if (gehoert || laut < 0.4) return;
        gehoert = true;
        ctx.completeness.give('give.noise', 3);
        sfx(s, 'door_slam', vorTuer, 1.3); shock(s, 'zahl_tuer', 0.6);
      });
      const g = s.goal(T('ZIEL_VST_3'), { kind: 'do', sense: 'silent' });
      try {
        await s.wait(2.4);
        if (clips.hasAudio('FILM_1') || clips.hasAudio('FILM_2')) {
          s.sub('SUB_99');
          clips.play('FILM_1', { effect: 'plain', volume: 0.9, position: vorTuer, fear: 0 });
          await s.wait(1.9);
          clips.play('FILM_2', { effect: 'plain', volume: 0.9, position: vorTuer, fear: 0 });
        } else sfx(s, 'scratch', vorTuer, 1.2);
        await s.wait(2.6);
        for (let k = 0; k < 4; k++) { sfx(s, 'barefoot_step', vorTuer, 1 - k * 0.24); await s.wait(0.55); }
        await s.wait(2.4); // Es ist weg.
      } finally { horch(); s.clearGoal(g); }

      // ---------------------------------------------------------- Es war nie draußen
      const hinten = ctx.player.forward().setY(0).normalize().negate(), stelle = freeSpot(s, hinten, 1.5);
      s.cue('actor.place:zahlen_innen', { room: 'schneideraum', wx: stelle.x, wz: stelle.z, face: true, params: WER });
      sagt(1, around(s, 180, 0.7), 'SUB_98', 1.25);
      shock(s, 'zahl_hier', 1);
      await s.wait(1.2);
    });

    // -------------------------------------------------------------- Hinaus
    s.cue('door.unlock:tuer_lichtstudio');
    lampe(3, true, 0.8); // genau vor der Tür zum Lichtstudio
    if (!erwischt) {
      s.cue('door.unlock:tuer_schnitt'); s.cue('door.open:tuer_schnitt');
      // Es zählt weiter, bis er draußen ist.
      let n = 1, naechste = 1.6;
      const weiter = s.every((dt) => {
        if (n >= BIS || s.near('zone.light') || (naechste -= dt) > 0) return;
        n++; naechste = 2.1;
        const da = s.obj('zahlen_innen')?.getWorldPosition(new THREE.Vector3()).setY(1.5);
        sagt(n, s.near('zone.cutting') ? da : ort(6.7), 'SUB_96', 1.1);
      });
      try { await s.reach('zone.light', { fallbackWait: 1, goal: T('ZIEL_VST_4') }); } finally { weiter(); }
    } else await s.reach('zone.light', { fallbackWait: 1, goal: T('ZIEL_BLG_2') });
    sfx(s, 'door_slam', ort(6.7), 0.9);
    if (!erwischt) { await s.say('A3_BLG_09'); await s.say('A3_BLG_10'); }
    s.next();
  } finally {
    ctx.player.movementLocked = false;
    for (const t of zu) s.cue(`door.unlock:${t}`);
    s.cue('door.unlock:tuer_schnitt');
    for (const a of ['zahlen_kuh', 'zahlen_innen', 'zahlen_zettel']) s.cue(`actor.hide:${a}`);
    LAMPEN.forEach((i) => lampe(i, false, 0.7));
    s.cue('room.lights:sonnengang', { on: false });
    s.cue('torch:on');
    clips.forget('ZAHLEN_ROH');
  }
});
