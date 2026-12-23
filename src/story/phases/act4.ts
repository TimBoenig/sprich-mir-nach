/** Akt 4: Archiv und Ausgang (story.md §13, A4.1–A4.5) + the secret song (Ende C path). decay 0.9 → 1. */
import { copyLines } from '../extras/margit';
import type { PhaseDef } from '@core';
import { scene } from '../script';
import { horror } from '../horror';
import { playTape } from './act1';
import { safeRoom } from './act2';
import { regaleAuf, regaleZu, rollregale } from '../extras/rollregale';
import { inventory } from '../extras/night';
import { lager, marsch } from '../extras/marsch';
import { invitation, theLetter } from '../extras/forWhom';
import { Vater } from '../extras/vater';
import { place } from '../extras/place';
import { film } from '../extras/film';
import { flee } from '../extras/flucht';
import { lateness } from '../extras/uhr';
import { T } from '../extras/text';
import { aside } from '../extras/util';
import { tr } from '../../i18n/lang';

export const act4: PhaseDef[] = [
  scene('act4.stairs', 'act4', { spawn: 'stairs', next: 'act4.memory', checkpoint: true, decay: 0.9 }, async (s) => {
    // Sie zählt die Stufen mit, während der Spieler sie geht.
    const left = (): number => { const o = s.obj('zone.archive'); return o ? o.getWorldPosition(o.position.clone()).setY(0).distanceTo(s.ctx.player.position.clone().setY(0)) : 0; };
    const all = left();
    /** Anteil des Wegs geschafft. Wer stehen bleibt, hört sie nach ein paar Sekunden trotzdem weiterzählen. */
    const step = (part: number): Promise<boolean> => s.until(() => left() <= all * (1 - part), 5);
    await s.lead('zone.archive', tr('Geh die Treppe hinunter ins Archiv'), async () => {
      await s.say('A4_TRE_01');
      await step(0.3);
      await s.say('A4_TRE_02');
      await step(0.5);
      await s.say('A4_TRE_03');
      await step(0.7);
      await s.say('A4_TRE_04');
      await s.say('A4_TRE_05');
    });
    s.next();
  }),

  scene('act4.archive', 'act4', { spawn: 'archive', next: 'act4.room', decay: 0.93 }, async (s) => {
    const { ctx } = s;
    s.sign('A4_ARC_01'); s.sign('A4_ARC_06'); s.sign('A4_ARC_11');
    regaleZu(s);
    const vater = new Vater(s);
    vater.anfang();
    let da = false; // vor dem Sessel schweigen die Bänder
    const whispers = ['A4_ARC_02', 'A4_ARC_03', 'A4_ARC_04', 'A4_ARC_05'];
    void (async () => { try { for (const w of whispers) { await s.wait(5); if (da) return; await s.say(w); } } catch { /* */ } })();
    await s.reach('archive.chair', { radius: 2.5, fallbackWait: 3, goal: tr('Geh zum besetzten Sessel im Archiv') });
    da = true;
    await vater.begegnung();
    await s.say('A4_ARC_08');
    s.offer('archive.tape4', tr('Diktatband 4 anhören'), () => void playTape(s, 4));
    await vater.kopfhoerer();
    await vater.zettel();
    await invitation(s);
    vater.ende();
    s.offer('archive.seat', tr('Hinsetzen'), () => s.goto('ending.d'));
    try { await rollregale(s); } finally { regaleAuf(s); }
    s.next();
  }),

  scene('act4.room', 'act4', { spawn: 'juna', next: 'act4.place', checkpoint: true, decay: 0.88 }, async (s) => {
    const { ctx } = s;
    safeRoom(s);
    await s.say('A4_JUN_01');
    // Kein Vortrag: Was sie erzählt, hängt an drei Dingen im Zimmer. Der Spieler sucht sich aus, was er zuerst anfasst.
    const things: { obj: string; prompt: string; tell(): Promise<unknown> }[] = [
      // Junas letzter Tag: Sie erzählt, der Film zeigt nur, wie sie losfährt und wie er wartet.
      { obj: 'juna.poster', prompt: tr('Poster ansehen'), tell: () => Promise.all([film(s, 'juna'), (async () => { await s.wait(2); await s.say('A4_JUN_02'); })()]) },
      { obj: 'juna.mic', prompt: tr('Mikrofon anfassen'), tell: () => s.say('A4_JUN_03') },
      { obj: 'juna.record', prompt: tr('Platte anhören'), tell: async () => { await s.say('A4_JUN_05'); await s.hum('full'); await s.hum('wrong', true); } },
    ].filter((t) => s.obj(t.obj));
    const queue: (typeof things)[number][] = [];
    const open = new Set(things);
    for (const t of things) s.offer(t.obj, t.prompt, () => { open.delete(t); queue.push(t); });
    for (let n = 0; n < things.length; n++) {
      const next = [...open][0];
      if (!queue.length && next) await s.task(tr('Sieh dir an, was Juna wichtig war ({n} von {max})', { n, max: things.length }), () => s.until(() => queue.length > 0), { kind: 'use', target: next.obj, prompt: next.prompt });
      await queue.shift()!.tell();
    }
    await s.say('A4_JUN_06');
    if (ctx.flags.get('fixed') === 'juna') await s.say('A4_JUN_F');
    s.offer('juna.record', tr('Platte auflegen'), () => void playTape(s, 5));
    // Ende C offer only when all five tapes were heard
    // Ende C: alle fünf Bänder, oder Band 5 und Junas Tagebuch (Fassung 2, damit der Weg auffindbar ist)
    const cReady = (): boolean => Number(ctx.flags.get('tapes_heard', 0)) >= 5 || (!!ctx.flags.get('tape_5') && !!ctx.services.tryGet('mappe')?.hasFund('10'));
    // Der Weg hinaus steht sofort da. Solange der Spieler sich noch umsieht, kann er die fehlenden Stücke finden.
    if (!cReady()) await Promise.all([s.say('A4_JUN_04'), s.task(tr('Sieh dich in Junas Zimmer um. Zurück geht es durchs Archiv'), () => s.until(() => cReady() || !s.obj('zone.archive') || s.near('zone.archive')), { kind: 'go', target: 'zone.archive' })]);
    if (cReady()) {
      await s.sayAll('A4_JUN_C1', 'A4_JUN_C2', 'A4_JUN_C3', 'A4_JUN_C4');
      s.ui('A4_JUN_C5');
      s.cue('juna.mic:on');
      const rec = ctx.services.get('clips').record('LEBWOHL', 3);
      const spoke = await s.speech(0.6, 15, undefined, tr('Sag „Auf Wiedersehen“ ins Mikrofon'));
      if (!spoke) {
        await s.say('A4_JUN_C6');
        if (!(await s.speech(0.6, 15, undefined, tr('Sag „Auf Wiedersehen“ ins Mikrofon')))) { await rec; s.cue('juna.mic:off'); await s.reach('zone.archive', { fallbackWait: 1 }); s.next(); return; }
      }
      await rec;
      ctx.flags.set('farewell_given', true);
      ctx.completeness.frozen = false;
      ctx.completeness.give('give.farewell', 10);
      ctx.completeness.frozen = true;
      s.cue('juna.mic:off');
      await s.say('A4_JUN_C7', { hum: false });
      await s.wait(3);
      await s.clip('LEBWOHL');
      await s.sayAll('A4_JUN_C8', 'A4_JUN_C9', 'A4_JUN_C10');
      s.goto('act4.song');
      return;
    }
    await s.reach('zone.archive', { fallbackWait: 1, goal: tr('Geh zurück ins Archiv. Der Weg nach draußen beginnt dort.') });
    s.next();
  }),

  // Juna's last song: 60 s of lies, then 10 s of silence. Eyes closed and silent the whole time = Ende C.
  scene('act4.song', 'act4', { spawn: 'juna', next: 'act4.place', decay: 0.95 }, async (s) => {
    const { ctx } = s;
    ctx.player.movementLocked = true;
    s.goal(tr('Augen zu und ganz still bleiben, bis das Lied vorbei ist'), { kind: 'do', sense: 'eyes', rule: 'song', hint: tr('Summen darfst du. Sprechen und Hinsehen nicht.') });
    await s.until(() => ctx.sensors.camera.eyesClosed, 10);
    await ctx.services.get('ui').fade?.(1, 1);
    let failed = false;
    // Wer in der Dunkelkammer Junas Bild gerettet hat, darf einmal kurz blinzeln.
    let mercy = ctx.flags.get('fixed') === 'juna' ? 1.5 : 0, slipped = false;
    const watch = s.every((dt) => {
      const c = ctx.sensors.camera, m = ctx.sensors.mic;
      const open = c.faceVisible && !c.eyesClosed;
      if (open && mercy > 0) { if (!slipped) { slipped = true; s.ui('A4_LIED_F'); } mercy -= dt; return; }
      if (!open && slipped) mercy = 0;
      if (open || (!['silent', 'breath', 'noise'].includes(m.voiceClass) && !m.humming)) failed = true;
    });
    const beats: [number, () => Promise<void> | void][] = [
      [0, () => { s.cue('juna.song:start'); void s.say('A4_LIED_01', { hum: false, wait: false }).catch(() => {}); }],
      [8, () => s.say('A4_LIED_02')],
      [15, () => s.say('A4_LIED_03')],
      [22, () => s.say('A4_LIED_04')],
      [30, () => s.say('A4_LIED_05')],
      [36, () => s.say('A4_LIED_06')],
      [42, () => { s.cue('fake.crash'); s.ui('A4_LIED_07'); }],
      [50, async () => { await s.hum('wrong', true); await s.say('A4_LIED_08', { hum: false }); }],
      [58, () => s.say('A4_LIED_09', { hum: false })],
    ];
    const t0 = ctx.time.now;
    for (const [at, fn] of beats) {
      await s.until(() => failed || ctx.time.now - t0 >= at);
      if (failed) break;
      await fn();
    }
    if (!failed) { s.sub('SUB_08'); await s.until(() => failed || ctx.time.now - t0 >= 70); }
    watch();
    s.clearGoal();
    ctx.player.movementLocked = false;
    await ctx.services.get('ui').fade?.(0, 1.5);
    ctx.flags.set('song_result', failed ? 'failed' : 'passed');
    if (!failed) { s.goto('ending.c'); return; }
    s.next();
  }),

  place,

  // A4.4 the way back: everything overlaid
  scene('act4.return', 'act4', { spawn: 'archive', next: 'act4.erase', checkpoint: true, decay: 0.96 }, async (s) => {
    const { ctx } = s;
    ctx.services.tryGet('mappe')?.forge('F4'); // noch eine fremde Notiz, diesmal ohne Prüfblatt
    s.offer('archive.seat', tr('Hinsetzen'), () => s.goto('ending.d'));
    s.cue('sfx:gong');
    lager(s, true);
    await s.say('A4_UHR_04');
    const songFailed = ctx.flags.get('song_result') === 'failed';
    if (songFailed) await s.say('A4_RUE_08');
    // Auf dem Weg nach oben hält ihm jemand die Tür zum Lager auf.
    ctx.bus.emit('dread:wunsch', { id: 'kopie_tuer' });
    await s.lead('zone.blanks', T('HOR_INV_Z0'), async () => {
      // Immer: Ohne diesen Satz käme die Durchsage A4_PLN_05 („weicht vom Plan ab“) aus dem Nichts.
      await s.say('A4_PLN_04');
      if (!songFailed) await s.say('A4_RUE_07');
      await s.say('A4_RUE_03');
    }, { soft: true });
    await inventory(s);
    await marsch(s);
    // act4.erase schließt die Tür hinter dem Spieler ab. Bis dahin muss er hindurch sein, sonst sitzt er im Lager fest.
    await s.reach('zone.light.inside', { fallbackWait: 1, goal: T('ZIEL_RUE_2') });
    s.next();
  }),

  // Die Kopie hat wieder ein Wort und läuft. Im Gang ist der Weg nach vorn versperrt: einmal hinten herum durch das halbe Haus.
  scene('act4.corridor', 'act4', { spawn: 'light', next: 'act4.morning', checkpoint: true, decay: 0.96 }, async (s) => {
    aside(s, 'A4_FLU_02');
    await flee(s, {
      id: 'kopie', art: 'aufnahme', start: { room: 'lichtstudio', x: 3.0, z: 5.0 }, headStart: 4.8 - lateness(s.ctx) * 2, params: { color: 'paper' },
      rooms: ['lichtstudio', 'sonnengang', 'schneideraum', 'maske', 'sendesaal', 'foyer', 'empfang'],
      doors: ['tuer_lichtstudio', 'tuer_schnitt', 'tuer_buehne', 'tuer_foyer'],
      shut: ['tuer_maske'], jam: 'tuer_saal', // Aufmachen kostet Zeit, hinter sich zumachen bringt welche
      goal: T('ZIEL_FLU_2'), target: 'zone.reception', hint: T('ZIEL_FLU_H', { taste: s.ctx.input.label('run') }), lookLine: 'A3_FLU_01', call: 'A4_FLU_03',
    });
    // Juna hat den Plan verlassen. Das Haus hält ihr Band an, und gleich darauf ist es ein schöner Morgen.
    s.cue('sfx:gong');
    await s.say('A4_PLN_05');
    s.cue('sfx:power_down');
    await s.wait(1);
    s.next();
  }),

  scene('act4.door', 'act4', { spawn: 'reception', checkpoint: true, decay: 1 }, async (s) => {
    const { ctx } = s;
    s.cue('memento.standBeside');
    s.cue('dawn.outside');
    s.brief('door');
    await copyLines(s);
    let shown = 0;
    const off = ctx.bus.on('horror:event', (e) => { if (e.type === 'sound' && e.cue === 'door_lock_click') s.count(++shown, 2); });
    const r = await s.task(tr('Zeig der Tür zwei Grimassen, die das Haus noch nie gesehen hat'), () => horror(ctx).exitDoor({ id: 'door' }),
      { kind: 'do', sense: 'grimace', rule: 'door', hint: tr('Zwinkern, Backen aufblasen, Kussmund oder Augenbrauen hoch. Jede kurz halten. Nicht lächeln, das kennt es schon.') }).finally(off);
    s.check();
    if (r === 'passed') {
      if (Number(ctx.flags.get('grimaces_used', 0)) <= 1) ctx.bus.emit('story:achievement', { id: 'ERF_16' });
      await theLetter(s);
      s.goto('ending.a');
    } else {
      await s.say('A4_TUE_11');
      ctx.flags.set('ending_b_at_door', true);
      s.goto('ending.b');
    }
  }),
];
