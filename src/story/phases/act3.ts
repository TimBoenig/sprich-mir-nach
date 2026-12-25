/** Akt 3: Abgleich (story.md §13, A3.1–A3.7). decay 0.7 → 0.9. It uses your recordings against you. */
import { DAUER, eigenesBild, PLAN } from '../extras/laecheln';
import type { PhaseDef } from '@core';
import { scene } from '../script';
import { horror } from '../horror';
import { eraseTape, reelRuns, safeRoom } from './act2';
import { erinnert } from '../extras/anlauf';
import { drueckt, falscheTueren } from '../extras/tuerzu';
import { T } from '../extras/text';
import { tr } from '../../i18n/lang';
import { auditFolder } from '../extras/folder';
import { gruppenbild } from '../extras/gruppenbild';

export const act3: PhaseDef[] = [
  // A3.1 lures: your voice calls from the wrong doors while you walk past them
  scene('act3.lures', 'act3', { spawn: 'hall', next: 'act3.cutting', checkpoint: true, decay: 0.72 }, async (s) => {
    const { ctx } = s;
    // Unangekündigt und im Gehen: Aus jeder Tür, an der er vorbeikommt, ruft der Spieler sich selbst. Wohin es geht, steht die ganze Zeit da.
    const inside = (): boolean => s.near('zone.cutting');
    const voices = async (): Promise<void> => {
      const calls = [['lure:wrong1', 'A3_LOC_01', 'lure.door1'], ['lure:right', 'A3_LOC_04', ''], ['lure:wrong2', 'A3_LOC_02', 'lure.door2'], ['lure:behind', 'A3_LOC_03', '']] as const;
      for (const [cue, id, door] of calls) {
        if (door) await s.until(() => inside() || s.near(door, 3.2), 9);
        await s.until(() => !drueckt());
        if (inside() || !s.alive) return;
        s.cue(cue); await s.say(id);
      }
    };
    // Gefangen: Beide Lügen kennt er schon, es bleibt nur das Summen.
    if (erinnert(s)) { s.cue('lure:right'); await s.say('A3_LOC_04'); await falscheTueren(s); }
    else await Promise.all([voices(), falscheTueren(s)]);
    if (!s.alive) return;
    await s.say('A3_LOC_06');
    s.next();
  }),

  // A3.2 cutting room: extras/wort.ts

  // A3.3 the false Juna: doesn't hum. Obey = +15 %. Stay silent 16 s = real Juna hums behind the wall.
  scene('act3.fakejuna', 'act3', { spawn: 'backhouse', next: 'act3.booth2', decay: 0.78 }, async (s) => {
    const { ctx } = s;
    await s.lead('fakejuna.lock', tr('Geh zur Tür von Stimmkabine 2'), () => s.sayAll('A3_FAL_01', 'A3_FAL_02'), { radius: 2 });
    await s.say('A3_FAL_03');
    const spoke = () => ctx.sensors.mic.voiceClass === 'speech' || ctx.sensors.mic.voiceClass === 'shout' || ctx.sensors.mic.speaking;
    const t0 = ctx.time.now;
    let said8 = false, said16 = false;
    const gFake = s.goal(tr('Die Stimme will deinen Namen. Sag ihn, oder schweig'), { kind: 'do', rule: 'fakeJuna', hint: tr('Die echte Juna summt immer, bevor sie spricht.') });
    const obeyed = await s.until(() => {
      const t = ctx.time.now - t0;
      if (t > 5.5 && !said8) { said8 = true; void s.say('A3_FAL_04', { wait: false }).catch(() => {}); }
      if (t > 11 && !said16) { said16 = true; void s.say('A3_FAL_05', { wait: false }).catch(() => {}); }
      return spoke();
    }, 16);
    s.clearGoal(gFake);
    if (obeyed) {
      ctx.flags.set('obeyed_fake_juna', true);
      await s.say('A3_FAL_06');
      await s.clip('NAME');
      ctx.completeness.give('give.fakeJuna', 15);
      await s.say('A2_SON_07');
      s.cue('door.open:fakejuna.lock');
      await s.say('A3_FAL_07');
    } else {
      ctx.bus.emit('story:achievement', { id: 'ERF_10' });
      s.cue('hatch.open:fakejuna');
      await s.say('A3_FAL_08');
    }
    await s.reach('zone.booth2', { fallbackWait: 1, goal: tr('Geh in Stimmkabine 2, dort bist du sicher') });
    s.next();
  }),

  scene('act3.booth2', 'act3', { spawn: 'booth2', next: 'act3.slides', checkpoint: true, decay: 0.74 }, async (s) => {
    safeRoom(s);
    s.sign('A3_FAL_11');
    await s.say('A3_FAL_09');
    await s.say('A3_FAL_10');
    const checked = await auditFolder(s);
    reelRuns(s, true);
    const weiter = tr('Geh zurück ins Hinterhaus');
    eraseTape(s, 'A2_KAB_08', 'A2_KAB_09', () => s.goal(weiter, { kind: 'go', target: 'zone.backhouse' }));
    await s.lead('zone.backhouse', weiter, async () => { if (checked) await s.sayAll('A3_BLK_01', 'A3_BLK_02'); }, { hint: tr('Vorher möglich: an der Bandmaschine „Band löschen“ (E). 8 Sekunden Augen zu und still, dann sinkt die Vollständigkeit.') });
    s.next();
  }),

  // A3.4 Gruppenbild: nur der Blitz macht Licht (src/story/extras/gruppenbild.ts)
  scene('act3.light', 'act3', { spawn: 'light', next: 'act3.decoy', decay: 0.8 }, async (s) => {
    await gruppenbild(s);
    await s.reach('zone.hall', { fallbackWait: 1, goal: tr('Geh in den Sonnengang') });
    s.next();
  }),

  // A3.5 don't look: physically turn away from the screen and keep walking
  scene('act3.dontlook', 'act3', { spawn: 'hall', next: 'act3.reverse', checkpoint: true, decay: 0.83 }, async (s) => {
    const { ctx } = s;
    s.cue('sfx:gong');
    await s.say('A3_UHR_03');
    s.brief('dontLook');
    await s.say('A3_SIE_01');
    await s.say('A3_SIE_02');
    s.ui('A3_SIE_03');
    const lines = ['A3_SIE_04', 'A3_SIE_05', 'A3_SIE_06', 'A3_SIE_07'];
    let i = 0;
    const loop = (async () => { try { while (i < lines.length) { await s.wait(4); if (i < lines.length) await s.say(lines[i++]); } } catch { /* */ } })();
    let tilesWarned = false;
    const tiles = s.every(() => { if (!tilesWarned && s.near('zone.hall.tiles')) { tilesWarned = true; void s.say('A3_SIE_09').catch(() => {}); } });
    try {
      await s.task(tr('Geh bis ans Ende des Sonnengangs. Sieh das offene Auge nicht an'), () => horror(ctx).dontLook({ id: 'hall', goal: () => s.near('zone.hall.end') }),
        { kind: 'go', target: 'zone.hall.end', rule: 'dontLook', hint: tr('Wenn das Auge offen ist: deinen echten Kopf von der Kamera wegdrehen und weitergehen.') });
    } finally { tiles(); i = lines.length; }
    void loop;
    await s.say('A3_SIE_10');
    s.next();
  }),

  // A3.6 smile gate: 30 s, lights out, blank at the lens, last 5 s eyes closed
  scene('act3.smilegate', 'act3', { spawn: 'gate', next: 'act3.meet', decay: 0.86 }, async (s) => {
    const { ctx } = s;
    s.sign('A3_LAE_01'); s.sign('A3_LAE_02');
    await s.reach('zone.gate', { fallbackWait: 1, goal: tr('Geh in die Schleuse zum Archiv') });
    ctx.player.movementLocked = true;
    // Schon während der Durchsage sieht man sich selbst: Da lächelt noch niemand, und genau diese Bilder braucht es gleich.
    const bild = eigenesBild(s);
    const before = ctx.completeness.value;
    try { // auch wer mitten in der Durchsage ins Hauptmenü geht, muss danach wieder laufen können
      await s.say('A3_LAE_03');
      await s.say('A3_LAE_04');
      await s.task(tr('Lächle 30 Sekunden, egal was passiert. Die letzten 5 Sekunden mit Augen zu'), () => horror(ctx).smileGate({ id: 'gate', duration: DAUER, eyesClosedLast: DAUER - PLAN.zu, distractions: !bild }),
        { kind: 'do', sense: 'smile', hint: T('ZIEL_SPM_H') });
      await bild?.weg();
    } finally { bild?.stop(); ctx.player.movementLocked = false; }
    if (ctx.completeness.value === before) ctx.bus.emit('story:achievement', { id: 'ERF_12' });
    s.cue('door.open:gate');
    await s.say('A3_LAE_12');
    await s.reach('zone.gate_out', { fallbackWait: 1, goal: tr('Geh durch die Schleuse') });
    s.next();
  }),

  // A3.7 your memento speaks for the first time
  scene('act3.meet', 'act3', { spawn: 'gate_out', next: 'act4.stairs', decay: 0.9 }, async (s) => {
    s.cue('memento.appear:stairs');
    await s.sayAll('A3_HIN_01', 'A3_HIN_02', 'A3_HIN_03', 'A3_HIN_04');
    s.cue('memento.walkBackDown');
    await s.say('A3_HIN_05');
    s.ui('A3_HIN_06');
    await s.wait(2);
    s.next();
  }),
];
