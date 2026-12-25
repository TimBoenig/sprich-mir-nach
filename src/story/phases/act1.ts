/** Akt 1: Aufnahmetag (story.md §13, A1.1–A1.7). decay 0 → 0.2. Friendly; every mechanic is introduced here. */
import { Vector3 } from 'three';
import type { PhaseDef } from '@core';
import { scene, type Script } from '../script';
import { line } from '../lines';
import { filmLaeuftAn, welcomeFilm } from '../extras/scenes';
import { alleSehenHer, amAnderenEnde, beifall, erWinkt, gaesteKommen, gaesteRaeumen, hinterDerScheibe, laechelnBleibt, spalierGeht, spalierStehen, wartende } from '../extras/gaeste';
import { T } from '../extras/text';
import { MORGENLIED, TONE } from '../hum';
import { tr } from '../../i18n/lang';
import { askForWhom } from '../extras/forWhom';
import { arrival, introduction } from '../extras/einleitung';
import { studioblitz } from '../extras/studioblitz';
import { move, sfx, SEAT } from '../extras/util';

const faceSeen = (s: Script) => s.ctx.sensors.camera.faceVisible;

export const act1: PhaseDef[] = [
  // A0.2 form + A1.1 arrival
  scene('act1.start', 'act1', { spawn: 'forecourt', next: 'act1.reception', checkpoint: true, decay: 0 }, async (s) => {
    const { ctx } = s;
    gaesteRaeumen(s);
    if (!ctx.flags.get('form_signed')) {
      ctx.input.enabled = false;
      await introduction(s);
      ctx.unlockPointer();
      const t0 = ctx.time.realNow;
      await ctx.services.get('ui').openMenu('consentForm', { lines: ['A0_FORM_01', 'A0_FORM_02', 'A0_FORM_03', 'A0_FORM_04', 'A0_FORM_05', 'A0_FORM_06', 'A0_FORM_07', 'A0_FORM_08', 'A0_FORM_09', 'A0_FORM_10'] });
      if (ctx.time.realNow - t0 > 20) ctx.flags.set('read_small_print', true);
      // Der Name gehört zum Papierkram: So steht am Empfang kein zweites Formular im Weg.
      if (!ctx.settings.streamerMode && !ctx.settings.hideName) {
        const r = await ctx.services.get('ui').openMenu('nameEntry', { line: 'A1_EMP_07' });
        if (typeof r === 'string' && r.trim()) ctx.save.data.modules['story.name'] = r.trim().slice(0, 24);
      }
      ctx.flags.set('form_signed', true);
      ctx.lockPointer();
      s.check();
      await arrival(s);
      ctx.input.enabled = true;
    }
    if (ctx.sensors.mode === 'mock') { s.ui('SYS_TROCKEN_01'); }
    s.cue('ambience:forecourt');
    s.sign('A1_ANK_01');
    s.sign('A1_ANK_02');
    await s.reach('zone.forecourt.door', { radius: 2.5, fallbackWait: 1.5 });
    if (!(await s.until(() => faceSeen(s), 8))) {
      s.ui('A1_ANK_03');
      await s.task(tr('Schau in deine Webcam, damit die Tür dich erkennt'), () => s.until(() => faceSeen(s) || !ctx.sensors.cameraLive, 30), { kind: 'do', sense: 'face' });
    }
    if (ctx.sensors.camera.brightness < 0.15 && ctx.sensors.cameraLive) await s.say('A1_ANK_05');
    if (ctx.sensors.camera.faceCount >= 2) await s.say('A1_ANK_06');
    s.cue('door.open:forecourt');
    await s.say('A1_ANK_04');
    if (ctx.sensors.mode === 'mock') await s.say('SYS_TROCKEN_02');
    await s.reach('zone.reception', { fallbackWait: 1 });
    s.next();
  }),

  // A1.2 reception: name, smile photo, badge. Neben der Kamera steht eine Frau, die nach dem Foto weiterlächelt (gaeste.ts)
  scene('act1.reception', 'act1', { spawn: 'reception', next: 'act1.waiting', decay: 0 }, async (s) => {
    const { ctx } = s;
    gaesteKommen(s);
    await s.say('A1_EMP_01');
    await s.say('A1_EMP_03');
    s.ui('A1_EMP_04');
    // Die Lampe am Tischmikrofon brennt, solange es zuhört
    const lampe = (an: string): void => move(s, 'reception.mic', 'lampe', an);
    lampe('hoert');
    await s.takeVoice('NAME', (t) => s.speech(0.4, t ? 15 : 10, undefined, tr('Sag laut deinen Namen')), 'A1_EMP_06');
    lampe('gehoert');
    await s.say('A1_EMP_05');
    await s.say('A1_EMP_09');
    s.sign('A1_EMP_10');
    let nagged = 0;
    const gSmile = s.goal(tr('Lächle in deine Webcam'), { kind: 'do', sense: 'smile', skip: true });
    while (!(await s.until(() => s.smiles() || s.skipped(), nagged ? 6 : 8)) && nagged < 2) { nagged++; await s.say('A1_EMP_11'); }
    await s.say('A1_EMP_12', { wait: false });
    laechelnBleibt(s);
    s.goal(tr('Lächeln halten, bis es blitzt'), { kind: 'do', sense: 'smile', skip: true });
    const held = await s.hold(() => s.smiles(), 1.8, 12, undefined, 0.8);
    s.clearGoal(undefined, held ? 'ok' : undefined); void gSmile;
    ctx.services.get('clips').snap('FOTO_LAECHELN');
    ctx.flags.set('photo_taken', true);
    ctx.services.tryGet('horror')?.remember?.('expressionsGiven', 'smile');
    ctx.bus.emit('story:achievement', { id: 'ERF_01' });
    s.cue('sfx:camera_flash'); s.cue('sfx:printer');
    await s.say('A1_EMP_13');
    s.sign('A1_EMP_14');
    await s.interact('reception.badge', tr('Namensschild nehmen'), { fallbackWait: 1, goal: tr('Nimm dein Namensschild') });
    ctx.flags.set('badge', true);
    await s.say('A1_EMP_15');
    await s.reach('zone.waiting', { fallbackWait: 1 });
    s.next();
  }),

  // A1.3 waiting room: radio, portraits, staring contest with Herr Schuppe (blink calibration)
  scene('act1.waiting', 'act1', { spawn: 'waiting', next: 'act1.booth', decay: 0.03 }, async (s) => {
    const { ctx } = s;
    s.sign('A1_WAR_01'); s.sign('A1_WAR_02'); s.sign('A1_WAR_03'); s.sign('A1_WAR_06'); s.sign('A1_WAR_07');
    laechelnBleibt(s);
    wartende(s);
    s.cue('radio.on:waiting');
    // Radio und Juna reden, während man schon zum Fernseher geht
    await s.lead('waiting.tv', T('ZIEL_FILM'), async () => {
      await s.say('A1_WAR_04');
      await s.hum('full');
      filmLaeuftAn(s);
      await s.say('A1_WAR_05');
    }, { radius: 2.8 });
    await welcomeFilm(s);
    const t0 = ctx.time.now;
    let rounds = 0;
    const tryContest = async () => {
      await s.say('A1_WAR_08');
      for (rounds = 0; rounds < 2; rounds++) {
        if (rounds === 0) await s.say('A1_WAR_09'); else await s.say('A1_WAR_11');
        const startBlinks = ctx.sensors.camera.blinkCount;
        const startT = ctx.time.now;
        await s.task(tr('Starr Herrn Schuppe an. Nicht blinzeln!'), () => s.until(() => ctx.sensors.camera.blinkCount > startBlinks, 31), { kind: 'do', sense: 'noBlink' });
        const secs = Math.round(ctx.time.now - startT);
        if (secs > 20) { await s.say('A1_WAR_13', { vars: { n: secs } }); if (secs >= 30) ctx.bus.emit('story:achievement', { id: 'ERF_03' }); }
        else if (rounds === 0) { await s.say('A1_WAR_10'); ctx.bus.emit('story:achievement', { id: 'ERF_02' }); }
        else await s.say('A1_WAR_12', { vars: { n: secs } });
      }
    };
    if (s.obj('waiting.aquarium')) {
      await s.task(tr('Geh zum Aquarium und begrüß Herrn Schuppe'), () => s.until(() => s.near('waiting.aquarium', 1.8), 90 - (ctx.time.now - t0)), { kind: 'go', target: 'waiting.aquarium' });
      if (s.near('waiting.aquarium', 1.8)) await tryContest();
    } else {
      await tryContest();
    }
    s.cue('sfx:gong');
    await alleSehenHer(s, () => s.say('A1_WAR_14'));
    await s.reach('zone.booth1', { fallbackWait: 1 });
    s.next();
  }),

  // A1.4 voice booth: S1..S7, whisper, Morgenlied, room tone with a stranger's breath. Danach im Gang der Ruf
  scene('act1.booth', 'act1', { spawn: 'booth1', next: 'act1.light', checkpoint: true, decay: 0.08 }, async (s) => {
    const { ctx } = s;
    const clips = ctx.services.get('clips');
    gaesteRaeumen(s);
    s.sign('A1_STI_01'); s.sign('A1_STI_02');
    await s.interact('booth1.headphones', tr('Kopfhörer aufsetzen'), { fallbackWait: 0.5, goal: tr('Setz die Kopfhörer auf') });
    s.cue('headphones.on');
    await s.say('A1_STI_03');
    s.cue('lamp.on:booth1'); s.sub('SUB_06');
    await s.say('A1_STI_05');
    // Seven sentences, kept brisk (Tim 21.12.: the recording took too long and often missed the first try):
    // any voice counts, the take runs until the player has finished, no hum before each sentence.
    // The sentence stays on screen while the player speaks; Enter skips a sentence the mic does not get.
    // Kommt zweimal gar nichts an, liegt es am Mikrofon: ab dann nur noch ein kurzer Versuch je Satz, ohne Wiederholung.
    let unheard = 0;
    for (let i = 1; i <= 7; i++) {
      if (i === 7) { await seventh(s); break; }
      await s.say(`A1_STI_S${i}`, i > 1 ? { hum: false, extraWait: 0 } : { extraWait: 0 });
      const quote = /[„“"](.+?)["“”]?$/.exec(line(`A1_STI_S${i}`).text)?.[1];
      const repeat = quote ? tr('Sprich nach: „{q}“', { q: quote }) : tr('Sprich Juna den Satz nach');
      const heard = await s.takeVoice(`S${i}`, async (t) => {
        const done = quote ? s.prompter(tr('„{q}“', { q: quote }), `${i}/7`) : () => {};
        try { return await s.speech(0.4, unheard >= 2 ? 5 : t ? 8 : 7, undefined, repeat); } finally { done(); }
      }, unheard >= 2 ? undefined : 'A1_STI_10');
      if (!heard) unheard++;
    }
    await s.say('A1_STI_11');
    await askForWhom(s);
    await s.say('A1_STI_12');
    await s.takeVoice('FLUESTERN', () => s.speech(0.4, 10, (c) => c === 'whisper' || c === 'speech', tr('Flüstere „Schlaf gut“ ins Mikrofon'), 'whisper'));
    await s.say('A1_STI_16', { hum: false });
    // Only the direction counts (twice downwards), a dot shows the player's own pitch, R plays it again.
    // Learn the Morgenlied: three tones like "Mor-gen-rot", shown as a staircase that lights up with
    // Juna's hum. Then the player hums it back; each tone lights up green when it is hit.
    const melody = () => ctx.services.tryGet('mic')?.live.sys.melody;
    // reset: Was aus den Lautsprechern ins Mikro streut, zählt nicht als Nachsummen.
    const demo = async () => { ctx.bus.emit('coach:melody', { mode: 'demo', toneS: TONE }); await s.hum('full'); await s.wait(0.5); melody()?.reset(); };
    await demo();
    s.ui('A1_STI_17');
    const hitAll = () => ctx.sensors.mode !== 'live' ? ctx.sensors.mic.humming : (melody()?.contour(MORGENLIED) ?? 0) >= MORGENLIED.length;
    let learned = false;
    const gHum = s.goal(tr('Summ die drei Töne nach: Mor – gen – rot'), { kind: 'do', sense: 'hum', skip: true, hint: tr('Mund zu, „Mmm“. Hoch, Mitte, tief, wie eine Treppe abwärts.') });
    for (let tries = 0; tries < 3 && !learned; tries++) {
      let again = true;
      while (again) {
        ctx.bus.emit('coach:melody', { mode: 'you' });
        again = false;
        learned = await s.until(() => hitAll() || s.skipped() || (again = ctx.input.wasKeyPressed('KeyR') || ctx.input.wasPressed('replay')), 14);
        if (again) { learned = false; await demo(); }
      }
      // After two tries any steady humming counts: nobody gets stuck on a melody.
      if (!learned && tries >= 1) learned = await s.hold(() => ctx.sensors.mic.humming, 1.2, 6);
      if (!learned && tries < 2) { await s.say('A1_STI_18', { hum: false }); await demo(); }
    }
    ctx.flags.set('hum_learned', true);
    await s.wait(0.6);
    ctx.bus.emit('coach:melody', { mode: 'off' });
    s.clearGoal(gHum, learned ? 'ok' : undefined);
    await s.say('A1_STI_19', { wait: false, hum: false });
    const takeH = clips.take('SUMMEN', 8);
    await s.hum('full');
    await s.wait(0.6);
    await takeH.stop(); s.check();
    await s.say('A1_STI_20');
    await s.say('A1_STI_24');
    // Raumton: 10 s silence; at 6 s a breath that is not yours; Juna aborts at 7 s, without humming.
    s.ui('A1_STI_25');
    const gQuiet = s.goal(tr('Ganz still sein'), { kind: 'do', sense: 'silent' });
    for (let attempt = 0; attempt < 3; attempt++) {
      let t = 0, noisy = false, breathed = false;
      const stop = s.every((dt) => {
        t += dt;
        if (!['silent', 'breath', 'noise'].includes(ctx.sensors.mic.voiceClass)) noisy = true;
        if (t >= 6 && !breathed) { breathed = true; s.cue('sfx:breath_headphones'); s.sub('SUB_05'); }
      });
      await s.until(() => noisy || t >= 7);
      stop();
      if (!noisy) break;
      await s.say('A1_STI_26');
    }
    s.clearGoal(gQuiet);
    await s.say('A1_STI_27', { hum: false });
    s.cue('lamp.off:booth1');
    s.cue('headphones.off');
    // Der Ruf gilt dem Gang. Dort steht am anderen Ende wirklich jemand.
    amAnderenEnde(s);
    await s.reach('zone.hall.ruf', { fallbackWait: 0.5, goal: tr('Geh hinaus in den Sonnengang') });
    await s.say('A1_STI_14');
    await s.takeVoice('LAUT', async () => {
      // Mikrofone mit Pegelautomatik machen Rufe leiser: Nach 4 s reicht hörbar lauter als die eigene Sprechstimme.
      const t0 = ctx.time.now;
      const louder = () => {
        const an = ctx.services.tryGet('mic')?.live.sys.analyzer;
        return ctx.sensors.mode === 'live' && ctx.time.now - t0 > 4 && ctx.sensors.mic.speaking && !!an && an.voiceLevel !== null && ctx.sensors.mic.db > an.voiceLevel + 5;
      };
      const ok = await s.task(tr('Ruf laut „Hallo?“ ins Mikrofon'), () => s.until(() => ctx.sensors.mic.voiceClass === 'shout' || (ctx.sensors.mic.speaking && ctx.sensors.mic.level > 0.7) || louder() || s.skipped(), 10), { kind: 'do', sense: 'shout', skip: true });
      await s.wait(0.6);
      return ok;
    });
    await erWinkt(s);
    await s.say('A1_STI_15');
    await s.say('A1_STI_28');
    await s.reach('zone.light', { fallbackWait: 1 });
    s.next();
  }),

  // A1.5 light studio: smile hold, the sleep picture (eyes closed 5 s)
  scene('act1.light', 'act1', { spawn: 'light', next: 'act1.tea', decay: 0.12 }, async (s) => {
    const { ctx } = s;
    const cam = ctx.sensors.camera;
    gaesteRaeumen(s);
    s.sign('A1_LIC_01');
    // Probeblitz, sobald man vor der Kamera steht: Der eigene Schatten bleibt auf der Leuchtwand
    const hocker = (): Vector3 => s.obj('light.stool')?.getWorldPosition(new Vector3()) ?? ctx.player.position.clone();
    let probe = false;
    const probeblitz = (pose?: 'sitzen'): void => {
      if (probe) return;
      probe = true;
      const p = pose ? hocker() : ctx.player.position;
      studioblitz(s, [s.obj('light.stool')], [{ x: p.x, z: p.z, rot: pose ? -Math.PI / 2 : ctx.player.yaw + Math.PI, pose }]);
    };
    const vorDerKamera = s.every(() => { if (ctx.player.position.x > hocker().x - 0.95 && s.near('zone.light')) probeblitz(); });
    await s.interact('light.stool', tr('Hinsetzen'), { near: SEAT, fallbackWait: 0.5, goal: tr('Setz dich auf den Hocker') });
    vorDerKamera();
    ctx.player.movementLocked = true;
    probeblitz('sitzen');
    try {
      await s.say('A1_LIC_02');
      await s.say('A1_LIC_03');
      await s.task(tr('Lächle und halte es, bis der Balken voll ist'), () => s.hold(() => s.smiles(), 2, 18, undefined, 0.8), { kind: 'do', sense: 'smile', skip: true });
      await s.say('A1_LIC_04');
      await s.say('A1_LIC_09');
      await s.say('A1_LIC_10');
      let firstTry = true;
      for (let attempt = 0; attempt < 4; attempt++) {
        s.ui('A1_LIC_11');
        s.goal(tr('Schließ die Augen und lass sie zu'), { kind: 'do', sense: 'eyes' });
        await s.until(() => cam.eyesClosed, 10);
        await ctx.services.get('ui').fade?.(1, 0.3);
        let peeked = false;
        const watch = s.every(() => { if (!cam.eyesClosed && cam.faceVisible) peeked = true; });
        await s.say('A1_LIC_12', { wait: false });
        await s.wait(2.6);
        s.cue('sfx:barefoot_circle'); s.sub('SUB_04');
        if (!peeked) { await s.say('A1_LIC_13'); }
        watch();
        s.clearGoal(undefined, peeked ? undefined : 'ok'); // Hier lernt man den Signalton: Er heißt „geschafft“, auch wenn man nichts sieht
        if (peeked && attempt < 3) {
          firstTry = false;
          await ctx.services.get('ui').fade?.(0, 0.2);
          await s.say('A1_LIC_14');
          continue;
        }
        ctx.services.get('clips').snap('FOTO_SCHLAF');
        // Auf der Wand hinter ihm bleiben zwei Schatten: er selbst und jemand, der dabei hinter ihm stand
        const p = hocker();
        studioblitz(s, [s.obj('light.stool')], [{ x: p.x, z: p.z, rot: -Math.PI / 2, pose: 'sitzen' }, { x: p.x + 0.42, z: p.z + 0.34, rot: -Math.PI / 2 }]);
        s.cue('stool.moved:light');
        await ctx.services.get('ui').fade?.(0, 0.6);
        await s.say('A1_LIC_15');
        break;
      }
      if (firstTry) ctx.bus.emit('story:achievement', { id: 'ERF_04' });
    } finally { ctx.player.movementLocked = false; }
    await s.say('A1_LIC_17');
    sfx(s, 'creak', 'studio_wand', 0.6);
    await s.reach('zone.kitchen', { fallbackWait: 1 });
    s.next();
  }),

  // A1.6 tea break: calendar 1987, cup 0416, courtyard without a door, tape 1, joke. Danach Beifall im Gang
  scene('act1.tea', 'act1', { spawn: 'kitchen', next: 'act1.mirror', checkpoint: true, decay: 0.16 }, async (s) => {
    const { ctx } = s;
    s.sign('A1_TEE_01'); s.sign('A1_TEE_02'); s.sign('A1_TEE_03'); s.sign('A1_TEE_04');
    s.cue('sfx:kettle');
    await s.say('A1_TEE_05');
    s.offer('kitchen.calendar', tr('Kalender ansehen'), () => void s.say('A1_TEE_06').catch(() => {}));
    s.offer('kitchen.cup0416', tr('Tasse ansehen'), () => void s.say('A1_TEE_07').catch(() => {}));
    s.offer('kitchen.window', tr('Hinaussehen'), () => void s.say('A1_TEE_08').catch(() => {}));
    s.offer('kitchen.tape1', tr('Diktatband 1 anhören'), () => void playTape(s, 1, 'A1_TEE_09'));
    const drank = s.interact('kitchen.cup', tr('Tee trinken'), { timeout: 120, fallbackWait: 3, goal: tr('Trink einen Tee'), hint: tr('Sieh dich ruhig um: Kalender, Tasse, Fenster und ein Diktatband kannst du ansehen.') });
    await drank;
    ctx.flags.set('tea', true);
    await s.say('A1_STI_21');
    const takeLaugh = ctx.services.get('clips').take('LACHEN', 6);
    const laughed = await s.task(tr('Lach einmal laut'), () => s.until(() => ctx.sensors.mic.speaking || ctx.sensors.mic.voiceClass === 'speech' || ctx.sensors.mic.voiceClass === 'shout', 3.5), { kind: 'do', sense: 'speak' });
    if (laughed) await s.wait(0.8);
    await takeLaugh.stop(); s.check();
    ctx.flags.set('laugh_recorded', laughed);
    await s.say(laughed ? 'A1_STI_22' : 'A1_STI_23');
    await s.say('A1_TEE_10');
    spalierStehen(s);
    s.cue('sfx:gong');
    await s.say('A1_TEE_11');
    s.cue('lamp.click:hall'); s.sub('SUB_06');
    const still = beifall(s);
    try { await s.reach('zone.mirror', { fallbackWait: 1 }); } finally { still(); }
    s.next();
  }),

  // A1.7 the tipping point (Kipp-Moment)
  scene('act1.mirror', 'act1', { spawn: 'mirror', next: 'act2.blind1', decay: 0.2 }, async (s) => {
    const { ctx } = s;
    spalierGeht(s);
    s.sign('A1_ABG_01');
    await s.interact('mirror.chair', tr('Hinsetzen'), { near: SEAT, fallbackWait: 0.5, goal: tr('Setz dich vor den Spiegel') });
    ctx.player.movementLocked = true;
    const mirror = s.obj('mirror.glass');
    if (mirror) void ctx.player.lookAt(mirror.getWorldPosition(mirror.position.clone()), 1.2);
    await s.say('A1_ABG_02');
    // The copy in the mirror wears the player's live webcam face (src/world/game/mirrorFace.ts) and
    // follows the real head with a short delay. Each step says exactly what to do and shows if it is seen.
    s.cue('mirror.copy:on', { delay: 0.5 });
    await s.say('A1_ABG_03');
    await s.say('A1_ABG_04', { wait: false });
    const cam = ctx.sensors.camera;
    const yaw0 = cam.head.yaw;
    await s.task(tr('Spiegel 1 von 3: Beweg den Kopf. Das Spiegelbild macht es nach.'), () => s.until(() => Math.abs(cam.head.roll) > 0.2 || Math.abs(cam.head.yaw - yaw0) > 0.25 || s.skipped(), 12), { kind: 'do', sense: 'head', skip: true });
    await s.wait(2.5);
    await s.say('A1_ABG_05');
    await s.say('A1_ABG_06');
    await s.task(tr('Spiegel 2 von 3: Lächle, bis der Balken voll ist'), () => s.hold(() => s.smiles(), 1.5, 15, undefined, 0.8), { kind: 'do', sense: 'smile', skip: true });
    await s.say('A1_ABG_07');
    const stopped = await s.task(tr('Spiegel 3 von 3: Hör auf zu lächeln'), () => s.hold(() => !cam.smiling, 0.8, 8), { kind: 'do', sense: 'stopSmile' });
    s.cue('mirror.copy:keepSmiling');
    s.cue('mirror.copy:delay', { delay: 1.4 });
    // Say what is wrong in plain words, otherwise the turning point is easy to miss.
    s.goal(stopped ? tr('Du lächelst nicht mehr. Dein Spiegelbild schon.') : tr('Sieh dein Spiegelbild an'), { kind: 'do' });
    await s.wait(2.5);
    s.cue('mirror.copy:tiltAlone');
    // Alle dahinter, die den Rücken zeigten, drehen sich um
    s.cue('mirror.copy:turnRound');
    await s.say('A1_ABG_08', { hum: false });
    s.clearGoal();
    // Im Spiegel gehen die Lichter aus, von ganz hinten bis zu ihm
    s.cue('mirror.copy:fadeOut');
    await s.hum('broken');
    s.sub('SUB_07');
    await s.say('A1_ABG_09', { hum: false });
    s.cue('lights.out:all');
    s.decay(0.6, true);
    const h = ctx.services.tryGet('horror');
    if (h?.scriptedShock) h.scriptedShock('kipp_moment', 1); else ctx.bus.emit('horror:scare', { id: 'tipping', intensity: 0.6 });
    // Erst der Schlag, dann die Bitte: Fielen beide zusammen, ginge die einzige Anweisung im Lärm unter.
    await s.wait(1.6);
    await s.say('A1_ABG_10', { hum: false, extraWait: 0 });
    s.next();
  }),
];

/**
 * Der siebte Satz (Fassung 6): Jemand flüstert im Kopfhörer, man solle ihn nicht sagen. Wer schweigt, behält ihn. Das Flag
 * `no_seventh` wirkt bis zum Ende (Script.clip, act3.tv).
 */
async function seventh(s: Script): Promise<void> {
  const { ctx } = s;
  await hinterDerScheibe(s, () => s.say('A1_STI_V1', { label: tr('Kopfhörer') }));
  await s.wait(0.5);
  await s.say('A1_STI_V2');
  await s.say('A1_STI_S7', { hum: false, extraWait: 0 });
  const quote = /[„“"](.+?)["“”]?$/.exec(line('A1_STI_S7').text)?.[1] ?? '';
  const said = await s.takeVoice('S7', async () => {
    const done = s.prompter(tr('„{q}“', { q: quote }), '7/7');
    try { return await s.speech(0.4, 11, undefined, tr('Sprich den siebten Satz nach. Oder schweig.'), 'speak', { noSign: true }); } finally { done(); }
  });
  ctx.flags.set('no_seventh', !said);
  if (!said) { ctx.services.get('clips').forget('S7'); await s.wait(0.6); await s.say('A1_STI_V3'); }
}

export async function playTape(s: Script, n: number, junaLine?: string): Promise<void> {
  const ctx = s.ctx;
  const key = `tape_${n}`;
  if (!ctx.flags.get(key)) {
    ctx.flags.set(key, true);
    ctx.flags.inc('tapes_heard');
    if (Number(ctx.flags.get('tapes_heard')) >= 5) ctx.bus.emit('story:achievement', { id: 'ERF_15' });
  }
  try {
    if (junaLine) await s.say(junaLine);
    s.cue('sfx:tape_play');
    await s.say(`BAND_${n}`);
  } catch { /* phase left while listening */ }
}
