/** Akt 3: Abgleich (story.md §13, A3.1–A3.7). decay 0.7 → 0.9. It uses your recordings against you. */
import type { PhaseDef } from '@core';
import { scene } from '../script';
import { horror } from '../horror';
import { eraseTape, safeRoom } from './act2';
import { playTape } from './act1';
import { T } from '../extras/text';
import { tr } from '../../i18n/lang';
import { auditFolder, forgeNotes } from '../extras/folder';

export const act3: PhaseDef[] = [
  // A3.1 lures: your voice calls from the wrong doors, the right way is where the hum comes from
  scene('act3.lures', 'act3', { spawn: 'hall', next: 'act3.cutting', checkpoint: true, decay: 0.72 }, async (s) => {
    const { ctx } = s;
    await s.say('A3_LOC_06');
    s.cue('lure:wrong1'); await s.say('A3_LOC_01');
    s.cue('lure:wrong2'); await s.say('A3_LOC_02');
    s.cue('lure:behind'); await s.say('A3_LOC_03');
    s.cue('lure:right'); await s.say('A3_LOC_04');
    let wrong = 0;
    const offers = ['lure.door1', 'lure.door2'].map((d) => s.offer(d, tr('Öffnen'), () => {
      wrong++;
      s.cue(`door.open:${d}`); s.cue('blank.behindDoor');
      ctx.bus.emit('horror:scare', { id: 'lure.wrong', intensity: 0.8 });
      void s.say('A3_LOC_05').catch(() => {});
      horror(ctx).blankReached?.('lure');
    }));
    void offers; void wrong;
    let humAgain = 0;
    const follow = { goal: tr('Folge dem Summen, nicht deiner Stimme'), hiddenWay: true, rule: 'lures' as const, hint: tr('Junas Summen kommt aus dem Schneideraum. Die Türen, hinter denen du dich selbst hörst, sind falsch.') };
    const ok = await s.reach('zone.cutting', { fallbackWait: 2, timeout: 120, ...follow });
    while (!ok && humAgain++ < 3) { s.cue('lure:right'); await s.say('A3_LOC_04'); if (await s.reach('zone.cutting', { timeout: 60, ...follow })) break; }
    s.next();
  }),

  // A3.2 cutting room: interrogation while listening, your scream and laugh played back, tape 3
  scene('act3.cutting', 'act3', { spawn: 'cutting', next: 'act3.mask', decay: 0.75 }, async (s) => {
    const { ctx } = s;
    const clips = ctx.services.get('clips');
    s.sign('A3_SCH_01'); s.sign('A3_SCH_02'); s.sign('A3_SCH_03', { n: clips.screams() });
    s.cue('monitors.face:parts');
    forgeNotes(s); // solange der Spieler hier sitzt, schreibt das Haus in seine Mappe
    if (ctx.completeness.value >= 50) s.sign('A3_SCH_14');
    await s.interact('cutting.chair', tr('Hinsetzen'), { fallbackWait: 0.5, goal: tr('Setz dich an den Schneidetisch') });
    ctx.player.movementLocked = true;
    try {
      s.brief('interrogation');
      await s.say('A3_SCH_04');
      const provocations = ['A3_SCH_05', 'A3_SCH_06', 'A3_SCH_07', 'A3_SCH_08', 'clip:NAME', 'clip:NAME', 'A3_SCH_09',
        clips.screams() ? 'clip:SCHREI_1' : 'clip:LAUT'];
      if (ctx.flags.get('laugh_recorded')) provocations.push('A3_SCH_10', 'clip:LACHEN');
      provocations.push('A3_SCH_11', 'A3_SCH_12', 'A3_SCH_15');
      if (clips.hasAudio('FUER')) provocations.push('clip:FUER');
      await s.task(tr('Bleib still, egal was du hörst'), () => horror(ctx).listen({ id: 'cutting', duration: 70, provocations }), { kind: 'do', sense: 'silent', rule: 'interrogation', hint: tr('Auch deine eigene Stimme ist nur eine Aufnahme. Nicht antworten.') });
    } finally { ctx.player.movementLocked = false; }
    await s.say('A3_SCH_13');
    s.offer('cutting.tape3', tr('Diktatband 3 anhören'), () => void playTape(s, 3));
    s.next();
  }),

  // A3.3 the false Juna: doesn't hum. Obey = +15 %. Stay silent 20 s = real Juna hums behind the wall.
  scene('act3.fakejuna', 'act3', { spawn: 'backhouse', next: 'act3.booth2', decay: 0.78 }, async (s) => {
    const { ctx } = s;
    await s.say('A3_FAL_01');
    await s.say('A3_FAL_02');
    await s.reach('fakejuna.lock', { radius: 2, fallbackWait: 1, goal: tr('Geh zur Tür von Stimmkabine 2') });
    await s.say('A3_FAL_03');
    const spoke = () => ctx.sensors.mic.voiceClass === 'speech' || ctx.sensors.mic.voiceClass === 'shout' || ctx.sensors.mic.speaking;
    const t0 = ctx.time.now;
    let said8 = false, said16 = false;
    const gFake = s.goal(tr('Die Stimme will deinen Namen. Sag ihn, oder schweig'), { kind: 'do', rule: 'fakeJuna', hint: tr('Die echte Juna summt immer, bevor sie spricht.') });
    const obeyed = await s.until(() => {
      const t = ctx.time.now - t0;
      if (t > 8 && !said8) { said8 = true; void s.say('A3_FAL_04', { wait: false }).catch(() => {}); }
      if (t > 16 && !said16) { said16 = true; void s.say('A3_FAL_05', { wait: false }).catch(() => {}); }
      return spoke();
    }, 20);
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
    await auditFolder(s);
    await eraseTape(s, 'A2_KAB_08', 'A2_KAB_09');
    await s.reach('zone.backhouse', { fallbackWait: 4, goal: tr('Geh zurück ins Hinterhaus'), hint: tr('Vorher möglich: an der Bandmaschine „Band löschen“ (E). 15 Sekunden Augen zu und still, dann sinkt die Vollständigkeit.') });
    s.next();
  }),

  // A3.4 three false all-clears in the dark
  scene('act3.light', 'act3', { spawn: 'light', next: 'act3.decoy', decay: 0.8 }, async (s) => {
    const { ctx } = s;
    s.brief('blind');
    await s.say('A3_ENT_01');
    ctx.player.movementLocked = true;
    const r = await s.task(tr('Augen zu und zu lassen. Erst öffnen, wenn Juna summt und „Jetzt“ sagt.'), () => horror(ctx).blindPhase({ id: 'act3.light', duration: 45, fakes: ['nohum', 'playervoice', 'whisper', 'longsilence'] }),
      { kind: 'do', sense: 'eyes', rule: 'blind', hint: tr('Nicht jede Stimme ist Juna. Echt ist nur, was erst summt.') });
    ctx.player.movementLocked = false;
    if (r.ok) { await s.say('A3_ENT_07'); ctx.bus.emit('story:achievement', { id: 'ERF_11' }); }
    else await s.say('A3_ENT_08');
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
    s.brief('smile');
    await s.say('A3_LAE_03');
    await s.say('A3_LAE_04');
    const before = ctx.completeness.value;
    try {
      await s.task(tr('Lächle 30 Sekunden, egal was passiert. Die letzten 5 Sekunden mit Augen zu.'), () => horror(ctx).smileGate({ id: 'gate', duration: 30, eyesClosedLast: 5 }),
        { kind: 'do', sense: 'smile', rule: 'smile', hint: tr('Der Monitor lügt. Die Anzeige rechts zeigt die Wahrheit: weiterlächeln.') });
    } finally { ctx.player.movementLocked = false; }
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
