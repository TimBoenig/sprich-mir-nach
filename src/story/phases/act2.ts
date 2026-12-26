/** Akt 2: Nachhall (story.md §13, A2.1–A2.7). decay 0.55 → 0.7. The player learns the rules. */
import { lager } from '../extras/marsch';
import type { PhaseDef } from '@core';
import { scene, type Script } from '../script';
import { horror } from '../horror';
import { playTape } from './act1';
import { interimCheck } from '../extras/scenes';
import { watchMonitor } from '../extras/night';
import { erinnert, merke } from '../extras/anlauf';
import { T } from '../extras/text';
import { tr } from '../../i18n/lang';

/** Die Bandmaschine der Kabine läuft und zeigt damit, dass hier etwas zu tun ist. Nach dem Löschen steht sie. */
export function reelRuns(s: Script, on: boolean): void {
  s.cue(`prop.call:${s.phaseId === 'act3.booth2' ? 'kabine2_band' : 'kabine1_band'}`, { fn: 'run', args: [on, 0.5] });
}

/** "Band löschen" in a safe booth: 8 s eyes closed and total silence, −8 %, once per visit. `started`/`done`: für Abschnitte, die darauf warten. `after`: das Ziel des Abschnitts wieder zeigen. */
export function eraseTape(s: Script, okLine: string, failLine: string, after?: () => void): { started: boolean; done: boolean } {
  const { ctx } = s;
  const state = { started: false, done: false };
  s.offer('booth.tape', tr('Band löschen'), () => {
    if (state.started) return;
    state.started = true;
    reelRuns(s, true);
    void (async () => {
      try {
        s.ui('A2_KAB_07');
        // Das Ziel gehört hierher und nicht in den Abschnitt: Nur hier steht fest, ob es geklappt hat (Zeichen und Signalton).
        const ok = await s.task(tr('Augen zu und ganz still, bis das Band gelöscht ist'), async () => {
          await s.until(() => ctx.sensors.camera.eyesClosed, 10);
          const h = ctx.services.tryGet('horror');
          return h?.eraseTape
            ? (await h.eraseTape({ id: s.phaseId })).ok
            : (await s.hold(() => ctx.sensors.camera.eyesClosed && ['silent', 'breath'].includes(ctx.sensors.mic.voiceClass) && !ctx.sensors.mic.speaking, 8, 18)) && ctx.completeness.erase(8);
        }, { kind: 'do', sense: 'eyes', hint: tr('Der Ton steigt, solange das Band löscht. Hörst du das Signal, bist du fertig und darfst die Augen öffnen.') });
        s.check();
        reelRuns(s, false);
        after?.();
        if (ok) ctx.services.get('ui').notice(tr('Band gelöscht. Augen auf.'), 'system');
        if (ok) await s.say(okLine);
        else await s.say(failLine);
      } catch { /* left */ } finally { state.done = true; }
    })();
  });
  return state;
}

/** Safe room: frozen completeness, recover decay one step. */
export function safeRoom(s: Script): void {
  const h = s.ctx.services.tryGet('horror');
  s.ctx.completeness.frozen = true;
  h?.safeRoom?.(true);
  s.cue('safe.enter');
  s.ctx.bus.once('phase:change', () => { s.ctx.completeness.frozen = false; h?.safeRoom?.(false); s.cue('safe.leave'); });
}

export const act2: PhaseDef[] = [
  scene('act2.blind1', 'act2', { spawn: 'mirror', next: 'act2.backhouse', checkpoint: true, decay: 0.6 }, async (s) => {
    const { ctx } = s;
    ctx.player.movementLocked = true;
    s.cue('sfx:glass_crack');
    const r = await s.task(tr('Augen zu und zu lassen. Erst öffnen, wenn Juna summt und „Jetzt“ sagt.'), () => horror(ctx).blindPhase({ id: 'act2.blind1', duration: 20, closeWithin: 9, lines: ['A2_BLI_01', 'A2_BLI_02', 'A2_BLI_03'] }), { kind: 'do', sense: 'eyes', rule: 'blindFirst' });
    s.check();
    ctx.player.movementLocked = false;
    if (r.ok) { await s.say('A2_BLI_05'); ctx.bus.emit('story:achievement', { id: 'ERF_06' }); }
    else await s.say('A2_BLI_06');
    s.cue('mirror.broken');
    s.cue('monitor.completeness:on');
    s.sign('A2_BLI_07');
    s.cue('door.open:staff');
    await s.reach('zone.backhouse', { fallbackWait: 1, goal: tr('Geh durch die Tür „Nur Personal“ ins Hinterhaus') });
    s.next();
  }),

  scene('act2.backhouse', 'act2', { spawn: 'backhouse', next: 'act2.blanks', decay: 0.6 }, async (s) => {
    s.sign('A2_HIN_01');
    s.offer('backhouse.shoes', tr('Schuhe ansehen'), () => void s.say('A2_HIN_08').catch(() => {}));
    // Sie erklärt im Gehen: Das Ziel steht von Anfang an da.
    const talk = s.sayAll('A2_HIN_02', 'A2_HIN_03', 'A2_HIN_06', 'A2_HIN_07', 'A2_HIN_09');
    await Promise.all([talk, s.reach('zone.blanks', { fallbackWait: 1, goal: tr('Geh weiter ins Rohlingslager') })]);
    s.next();
  }),

  scene('act2.blanks', 'act2', { spawn: 'blanks', next: 'act2.listen1', checkpoint: true, decay: 0.62 }, async (s) => {
    const { ctx } = s;
    lager(s, true); // nach einem neuen Spiel ohne Neuladen
    s.sign('A2_ROH_01'); s.sign('A2_ROH_08'); s.sign('A2_ROH_09');
    const nochmal = erinnert(s) !== null; // schon einmal gefangen: Die Regeln kennt er
    s.ui('SYS_BLINK_01');
    if (!nochmal) {
      s.brief('blanks');
      await s.sayAll('A2_ROH_02', 'A2_ROH_03', 'A2_ROH_05');
    }
    merke(s, {});
    s.ui('SYS_SUMM_01');
    let firstBlink = !nochmal;
    const off = ctx.bus.on('sensor:blink', () => { if (firstBlink) { firstBlink = false; void s.say('A2_ROH_06').catch(() => {}); } });
    let midSaid = nochmal;
    const stopMid = s.every(() => { if (!midSaid && s.near('zone.blanks.middle')) { midSaid = true; void s.say('A2_ROH_07').then(() => s.sub('SUB_07')).catch(() => {}); } });
    const startBlinks = ctx.sensors.camera.blinkCount;
    try {
      await s.task(tr('Durchquere das Lager bis zum Ausgang'), () => horror(ctx).blinkRoom({ id: 'blanks', blanks: ['blanks.*'], goal: () => s.near('zone.blanks.exit') }),
        { kind: 'go', target: 'zone.blanks.exit', rule: 'blanks', hint: tr('Die Rohlinge rücken nur vor, wenn du blinzelst oder wegsiehst. Summen lässt sie schlafen.') });
    } finally { off(); stopMid(); }
    if (ctx.sensors.camera.blinkCount === startBlinks) ctx.bus.emit('story:achievement', { id: 'ERF_07' });
    s.next();
  }),

  scene('act2.listen1', 'act2', { spawn: 'hall', next: 'act2.booth1', decay: 0.64 }, async (s) => {
    const { ctx } = s;
    s.brief('listen');
    await s.say('A2_SON_01');
    await s.say('A2_SON_02');
    s.sign('A2_SON_03');
    const thanks = ctx.bus.on('completeness:change', (e) => { if (e.kind === 'give.noise' && Math.floor(e.to) !== Math.floor(e.from)) void s.say('A2_SON_07', { wait: false }).catch(() => {}); });
    try {
      // Nicht stehen und warten: an den leuchtenden Lampen vorbei bis in die Kabine, ohne einen Laut. Wer rennt, hört trotzdem beide Stimmen.
      const t0 = ctx.time.now, inside = (): boolean => s.near('zone.booth1') && ctx.time.now - t0 >= 22;
      await s.task(tr('Schleich zur Stimmkabine 1, ohne einen Laut'), () => horror(ctx).listen({ id: 'hall', duration: 45, until: inside, provocations: ['A2_SON_04', 'A2_SON_09', 'A2_SON_08'], lamps: ['hall.*'] }),
        { kind: 'go', target: 'zone.booth1', sense: 'silent', rule: 'listen', hint: tr('Flüstern bleibt unter der Schwelle. Die Zeiger an der Wand zeigen, wie laut du bist.') });
    } finally { thanks(); }
    if (!ctx.flags.get('act2_noise')) ctx.flags.set('act2_quiet', true);
    s.check();
    if (!s.near('zone.booth1')) await s.lead('zone.booth1', tr('Geh in Stimmkabine 1, dort bist du sicher'), () => s.say('A2_SON_10'));
    await s.reach('zone.booth1', { fallbackWait: 1, goal: tr('Geh in Stimmkabine 1, dort bist du sicher') });
    s.next();
  }),

  scene('act2.booth1', 'act2', { spawn: 'booth1', next: 'act2.control', checkpoint: true, decay: 0.58 }, async (s) => {
    safeRoom(s);
    await s.say('A2_KAB_01');
    s.ui('A2_KAB_02');
    await s.sayAll('A2_KAB_03', 'A2_KAB_04');
    reelRuns(s, true); // „Auf dem Tisch liegt dein Band“: Es dreht sich, und seine Lampe brennt
    await s.say('A2_KAB_06');
    const tape = eraseTape(s, 'A2_KAB_08', 'A2_KAB_09');
    s.offer('booth1.tape2', tr('Diktatband 2 anhören'), () => void playTape(s, 2));
    // Zum ersten Mal etwas zurückholen. Wer nicht will, geht einfach weiter in die Regie.
    const left = (): boolean => s.near('zone.control');
    await s.task(tr('Lösch ein Stück deines Bandes: Benutz die Bandmaschine'), () => s.until(() => tape.started || left()), { kind: 'use', target: 'booth.tape', prompt: tr('Band löschen'), hint: tr('Du musst nicht. Durch die Seitentür geht es weiter in die Regie.') });
    if (tape.started) await s.until(() => tape.done || left());
    await s.lead('zone.control', tr('Geh durch die Seitentür der Kabine in die Regie'), () => s.say('A2_KAB_10'));
    s.next();
  }),

  scene('act2.control', 'act2', { spawn: 'control', next: 'act2.kitchen', decay: 0.66 }, async (s) => {
    const { ctx } = s;
    s.sign('A2_REG_01'); s.sign('A2_REG_02');
    s.offer('control.reel', tr('Spule ansehen'), () => void s.say('A2_REG_08').catch(() => {}));
    await s.say('A2_REG_03');
    await watchMonitor(s);
    let hinted = false;
    const off = ctx.bus.on('story:line', (l) => { if (l.id === 'A2_REG_06' && !hinted) { hinted = true; void s.say('A2_REG_07', { wait: false }).catch(() => {}); } });
    try {
      await s.task(tr('Sprich zur Tür, aber nur, wenn die Lampe aus ist'), () => horror(ctx).voiceLock({ id: 'control', door: 'control', seconds: 1.2, listen: true }),
        { kind: 'do', sense: 'speak', rule: 'voiceLock', hint: tr('Irgendein Satz reicht. Warte, bis die AUFNAHME-Lampe aus ist, dann sprich deutlich.') });
    } finally { off(); }
    await s.reach('zone.hall', { fallbackWait: 1, goal: T('ZIEL_GANG') });
    s.next();
  }),

  scene('act2.phone', 'act2', { spawn: 'reception', next: 'act3.calls', decay: 0.7 }, async (s) => {
    const { ctx } = s;
    s.sign('A2_TEL_01'); s.sign('A2_TEL_02');
    s.cue('frame0417:sleepPhoto');
    s.offer('waiting.aquarium', tr('Aquarium'), () => void s.say('A2_TEL_04').catch(() => {}));
    await s.lead('zone.reception.door', tr('Geh zur Eingangstür, nach draußen'), () => s.say('A2_TEL_03'), { radius: 2 });
    await interimCheck(s);
    await s.say('A2_TEL_06', { wait: false });
    await s.wait(1.6);
    s.sub('SUB_07');
    let rings = 0;
    s.cue('phone.ring'); s.sub('SUB_11');
    let answered = false;
    const pickup = s.interact('reception.phone', line07(), { fallbackWait: 3, goal: tr('Das Telefon klingelt. Abnehmen?'), hint: tr('Du musst nicht abnehmen. Irgendwann hört es auf.') }).then(() => { answered = true; });
    while (!answered) {
      await s.until(() => answered, 4);
      if (answered) break;
      rings++;
      s.cue('phone.ring', { volume: Math.min(1, 0.5 + rings * 0.15) }); s.sub('SUB_11');
      if (rings === 3) { await s.say('A2_TEL_11'); s.cue('lamp.on:reception'); }
      if (rings >= 3) ctx.completeness.give('give.noise', 1);
      if (rings > 12) break;
    }
    await pickup.catch(() => {});
    if (answered) {
      ctx.flags.set('phone_answered', true);
      s.cue('phone.pickup');
      await s.say('A2_TEL_08'); await s.wait(1.2);
      await s.say('A2_TEL_09'); await s.wait(1.2);
      await s.say('A2_TEL_10');
      s.cue('sfx:dial_tone');
    } else {
      ctx.bus.emit('story:achievement', { id: 'ERF_09' });
    }
    s.cue('lamp.off:reception');
    if (ctx.flags.get('act2_quiet')) ctx.bus.emit('story:achievement', { id: 'ERF_08' });
    s.cue('door.open:hall');
    s.ui('A2_TEL_12');
    await s.wait(1);
    s.next();
  }),
];

function line07(): string { return tr('Abnehmen'); }
