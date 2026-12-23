/**
 * Fassung 2: neue Abschnitte und Einschübe (docs/story.md, Abschnitt 19).
 * - welcomeFilm: Begrüßungsfilm im Wartezimmer (Akt 1), sagt in einer halben Minute, was ein Andenken ist.
 * - act2.kitchen: Teeküche bei Nacht. Margits erste Notiz, das Licht fällt aus, sie steht hinter dir.
 * - interimCheck: Zwischenabgleich an der Tür (Akt 2), die Zahl wird erklärt.
 * - act3.tv: Sendeschluss. Der Film läuft noch einmal, mit der Stimme des Spielers.
 * - act3.blindwalk: durch den Sonnengang, bei Licht aus Augen zu (blick.ts).
 * - act3.blackout: Stromausfall, Juna ist stumm, Sicherungen im Lager, danach ist es leer.
 */
import * as THREE from 'three';
import type { PhaseDef } from '@core';
import { scene, type Script } from '../script';
import { horror } from '../horror';
import { gazeWalk } from './blick';
import { erinnert, merke } from './anlauf';
import { T } from './text';
import { lager } from './marsch';
import { around, beside, freeSpot, move, sfx, shock, sofaPlatz } from './util';
import type { ClipId } from '../../tv/programme';
import { spiegelung } from './spiegelung';
import { forWhomOnTv } from './forWhom';
import { demoSchnitt } from './demo';
import { DEMO } from '../../platform/demo';

const mappe = (s: Script) => s.ctx.services.tryGet('mappe');
const tv = (s: Script, id: string, vars: Record<string, string | number> = {}): void => s.cue('prop.text:warte_fernseher', { text: T(id, vars).toUpperCase() });

/** Sendung auf dem Fernseher (src/tv), dazu die Texttafel `id` als Bauchbinde. Ohne Video bleibt die Tafel stehen. */
const show = (s: Script, clip: ClipId, id?: string, speed = 1): void => {
  if (id) tv(s, id);
  s.cue('tv.play:warte_fernseher', { clip, caption: id ? T(id).toUpperCase() : '', speed });
};

// ------------------------------------------------------------------ Akt 1: Begrüßungsfilm
/** Der Fernseher geht schon an, während noch das Radio spielt. Wer davorsteht, sieht in einer halben Minute, was ein Andenken ist. */
export const filmLaeuftAn = (s: Script): void => {
  s.cue('prop.on:warte_fernseher', { on: true });
  show(s, 'sonnenaufgang', 'A1_FILM_K0');
  s.cue('sfx:static_burst'); s.sub('SUB_42');
};
export async function welcomeFilm(s: Script): Promise<void> {
  const g = s.goal(T('ZIEL_FILM_2'), { kind: 'do' });
  show(s, 'aufnahme', 'A1_FILM_K2'); await s.say('A1_FILM_03');
  show(s, 'fernsehabend'); await s.say('A1_FILM_04');
  show(s, 'zeiger', 'A1_FILM_K3'); await s.say('A1_FILM_06');
  show(s, 'abgleich', 'A1_FILM_K4'); await s.say('A1_FILM_07');
  s.clearGoal(g);
  await s.wait(0.6);
  s.cue('prop.on:warte_fernseher', { on: false });
  await s.say('A1_FILM_09');
}

// ------------------------------------------------------------------ Akt 2: Zwischenabgleich an der Tür
export async function interimCheck(s: Script): Promise<void> {
  const { ctx } = s;
  s.cue('prop.text:empfang_spruch', { text: T('A2_ZWI_11', { prozent: Math.round(ctx.completeness.value) }) });
  s.brief('offer');
  await s.say('A2_ZWI_01');
  await s.say('A2_ZWI_02');
  const smiled = await s.task(T('ZIEL_ZWI_1'), () => s.hold(() => ctx.sensors.camera.smiling, 0.8, 8), { kind: 'do', sense: 'smile', rule: 'offer' });
  if (smiled) ctx.completeness.give('give.smile', 2); else await s.say('A2_ZWI_10');
  s.cue('sfx:camera_flash');
  await s.say('A2_ZWI_03');
  await s.say('A2_ZWI_04');
  const spoke = await s.speech(0.5, 8, undefined, T('ZIEL_ZWI_2'));
  if (spoke) ctx.completeness.give('give.noise', 2); else await s.say('A2_ZWI_10');
  await s.say('A2_ZWI_05');
  await s.clip('NAME');
  await s.say('A2_ZWI_06');
  s.cue('prop.text:empfang_spruch', { text: T('A2_ZWI_11', { prozent: Math.round(ctx.completeness.value) }) });
  await s.say('A2_ZWI_07');
  await s.say(smiled || spoke ? 'A2_ZWI_08' : 'A2_ZWI_09');
}

// ------------------------------------------------------------------ Akt 3: Figuren im Sonnengang
const HALL_BLANKS: [number, number][] = [[0.45, 3.2], [2.55, 4.1], [0.45, 5.3], [2.55, 6.2], [0.5, 7.4], [2.5, 8.3], [0.45, 9.4], [2.55, 10.0]];
/** `step`: wie weit sie schon von der Wand in den Gang gerückt sind. `look`: Sie sehen den Spieler an. */
export function hallFigures(s: Script, on: boolean, step = 0, look = false): void {
  HALL_BLANKS.forEach(([x, z], i) => {
    const left = x < 1.5;
    if (on) s.cue(`actor.place:gang_r_${i}`, { room: 'sonnengang', x: x + (left ? step : -step), z, rot: left ? 90 : -90, face: look, params: { scale: 0.94 + (i % 3) * 0.04 } });
    else s.cue(`actor.hide:gang_r_${i}`);
  });
}
const hallArms = (s: Script, deg: number): void => HALL_BLANKS.forEach((_, i) => s.cue(`actor.arms:gang_r_${i}`, { l: deg }));

/** Nasse Fußspuren im leeren Lager, alle zur Kellertür: Mitte x/z im Raum, Richtung in Grad, Länge. */
const SPUREN = [[5.7, 4.5, 141, 2.8], [4.0, 2.8, 105, 3.1], [7.35, 2.25, 135, 2.7], [6.7, 1.5, 108, 3.1], [8.05, 3.5, 171, 3.3]] as const;

// ------------------------------------------------------------------ neue Abschnitte
export const extraPhases: PhaseDef[] = [
  // A2.6b Teeküche bei Nacht
  scene('act2.kitchen', 'act2', { spawn: 'hall', next: 'act2.foley', checkpoint: true, decay: 0.67 }, async (s) => {
    const { ctx } = s;
    const cam = ctx.sensors.camera;
    const again = !!ctx.flags.get('kue_seen');
    /** Gefangen: zurück an die Stelle, an der das Licht ausging. Das Band hat er schon gehört. */
    const stand = erinnert<{ at: THREE.Vector3; yaw: number }>(s);
    s.cue('prop.show:tee_r_tisch', { on: true });
    if (stand) ctx.player.teleport(stand.at.clone(), stand.yaw);
    else {
      await s.lead('zone.kitchen', T('ZIEL_KUE_1'), async () => { if (!again) await s.say('A2_KUE_01'); });
      if (!again) await s.say('A2_KUE_02');
      s.sign('A2_KUE_03');
      await s.interact('fund.m1', T('MAPPE_11'), { fallbackWait: 1, goal: T('ZIEL_KUE_2') });
      ctx.flags.set('kue_seen', true);
      s.cue('sfx:tape_play');
      await s.say('M416_1A');
      merke(s, { at: ctx.player.position.clone(), yaw: ctx.player.yaw });
    }
    // Das Band leiert, das Licht fällt aus.
    s.sub('SUB_30');
    s.cue('sfx:power_down');
    await s.wait(0.7);
    s.cue('torch:off'); s.cue('room.lights:teekueche', { on: false });
    s.cue('door.open:tuer_tee');
    shock(s, 'kueche_licht', 0.8);
    s.sub('SUB_31');
    await s.wait(stand ? 1 : 2.4);
    s.cue('prop.show:tee_r_tisch', { on: false });
    s.sub('SUB_40');
    if (!stand) await s.wait(1.4);
    // Margit steht jetzt hinter dem Spieler, auf der Seite, die von der Tür weg zeigt.
    const door = s.obj('kitchen.door')?.getWorldPosition(new THREE.Vector3()) ?? ctx.player.position.clone();
    const away = new THREE.Vector3(ctx.player.position.x - door.x, 0, ctx.player.position.z - door.z);
    if (away.lengthSq() < 0.01) away.set(1, 0, 0);
    away.normalize();
    const m = freeSpot(s, away, 1.6);
    const place = (): void => s.cue('actor.place:margit', { room: 'teekueche', wx: m.x, wz: m.z, face: true, params: { wer: 'margit' } });
    place();
    move(s, 'margit', 'setZustand', 'leer');
    move(s, 'margit', 'setPose', 'gerade', 0);
    move(s, 'margit', 'moment', 'tastet'); // Sie sucht mit beiden Händen, wo ihr Gesicht war
    s.sub('SUB_41');
    await s.wait(1.8);
    s.cue('sfx:flicker'); s.cue('torch:on');
    if (!stand) {
      void s.say('M416_1B', { wait: false }).catch(() => {});
      await s.wait(3);
      await s.say('A2_KUE_04');
    }
    const sees = (): boolean => {
      const f = ctx.player.forward();
      const to = new THREE.Vector3(m.x - ctx.player.position.x, 0, m.z - ctx.player.position.z);
      const d = to.length();
      return d < 0.3 || new THREE.Vector3(f.x, 0, f.z).normalize().angleTo(to.normalize()) < THREE.MathUtils.degToRad(42);
    };
    if (await s.task(T('ZIEL_KUE_3'), () => s.until(sees, 8), { kind: 'do' })) shock(s, 'kueche_margit', 0.9);
    if (DEMO) { await demoSchnitt(s); return; }
    if (!stand) void s.say('A2_KUE_05', { wait: false }).catch(() => {});
    s.ui('A2_KUE_06');
    // Sie kommt näher, wenn der Spieler blinzelt oder wegsieht. Summen lässt sie schlafen.
    let steps = 0, awayFor = 0, grace = 3.5, said = false, caught = false, rest = 0;
    let blinks = cam.blinkCount;
    const step = (): void => {
      const to = new THREE.Vector3(ctx.player.position.x - m.x, 0, ctx.player.position.z - m.z);
      const d = to.length();
      if (d < 0.8) { caught = true; return; }
      to.normalize();
      m.addScaledVector(to, Math.min(0.4, d - 0.7));
      steps++;
      place();
      sfx(s, 'barefoot_step', 'margit', Math.min(1.6, 0.8 + 1 / Math.max(0.8, d))); // Wer wegsieht, hört wenigstens, dass sie kommt
      // Bei sich hat sie es nicht gefunden. Der Spieler hat eins
      if (steps === 1) move(s, 'margit', 'moment', 'sucht'); else if (steps === 3) move(s, 'margit', 'moment', 'greift');
      if (!said && steps >= 2) { said = true; void s.say('A2_KUE_07', { wait: false }).catch(() => {}); }
    };
    const stop = s.every((dt) => {
      if (grace > 0) { grace -= dt; blinks = cam.blinkCount; return; }
      if (ctx.sensors.mic.humming) { awayFor = 0; blinks = cam.blinkCount; return; }
      rest -= dt;
      if (cam.blinkCount > blinks) { blinks = cam.blinkCount; if (rest <= 0) { rest = 1.2; step(); } }
      if (!sees() || cam.eyesClosed) { awayFor += dt; if (awayFor > 0.6) { awayFor = 0; step(); } } else awayFor = 0;
    });
    const out = (): boolean => ctx.services.get('world').getObject?.('zone.hall') ? s.near('zone.hall') : steps > 6;
    try {
      await s.task(T('ZIEL_KUE_4'), () => s.until(() => caught || out()), { kind: 'go', target: 'zone.hall', rule: 'margit', hint: T('ZIEL_KUE_4H') });
    } finally { stop(); }
    if (caught) {
      shock(s, 'kueche_erreicht', 1);
      s.cue('actor.hide:margit');
      const h = horror(ctx);
      if (h.blankReached) h.blankReached('kitchen'); else { ctx.completeness.give('give.reached', 12); ctx.respawn(); }
      return;
    }
    // Sie folgt nicht. Wer sich umdreht, während Juna von ihr erzählt, sieht sie in der Küchentür stehen und nach ihrem Gesicht suchen
    const innen = away.clone().multiplyScalar(0.75);
    s.cue('actor.place:margit', { room: 'teekueche', wx: door.x + innen.x, wz: door.z + innen.z, rot: THREE.MathUtils.radToDeg(Math.atan2(-innen.x, -innen.z)), params: { wer: 'margit' } });
    move(s, 'margit', 'moment', 'bleibt');
    await s.lead('zone.reception', T('ZIEL_KUE_5'), () => s.sayAll('A2_KUE_08', 'A2_KUE_09', 'A2_KUE_11'), { soft: true });
    s.cue('actor.hide:margit');
    mappe(s)?.fund('M1');
    s.next();
  }),

  // A3.0 Sendeschluss
  scene('act3.tv', 'act3', { spawn: 'reception', next: 'act3.lures', decay: 0.71 }, async (s) => {
    const { ctx } = s;
    s.cue('prop.on:warte_fernseher', { on: true });
    show(s, 'sonnenuntergang', 'A1_FILM_K0');
    s.cue('sfx:static_burst'); s.sub('SUB_42');
    await s.reach('waiting.tv', { radius: 3.2, timeout: 45, fallbackWait: 1, goal: T('ZIEL_TV_1') });
    // Derselbe Film. Nur ist der leere Stuhl am Frühstückstisch jetzt besetzt.
    show(s, 'fruehstueck_417', 'A1_FILM_K1');
    await s.say('A3_TV_01');
    await s.say('A3_TV_02');
    show(s, 'aufnahme_417', 'A1_FILM_K2');
    await s.say('A3_TV_03');
    if (ctx.flags.get('no_seventh')) {
      // Er hat ihn nie gesagt. Der Film bleibt an der Stelle hängen.
      s.cue('tv.stop:warte_fernseher');
      s.cue('sfx:static_burst');
      tv(s, 'A3_TV_X4');
      ctx.completeness.erase(6);
      await s.wait(1.6);
    } else await s.say('A3_TV_04');
    const photo = ctx.services.get('clips').getImage('FOTO_LAECHELN');
    if (photo) s.cue('prop.image:warte_fernseher', { canvas: photo });
    await s.say('A3_TV_05');
    s.cue('prop.image:warte_fernseher');
    show(s, 'unterwegs');
    await s.say('A3_TV_06');
    await s.wait(1);
    s.cue('tv.stop:warte_fernseher');
    s.cue('sfx:static_burst');
    s.cue('prop.text:warte_fernseher', { text: T('A3_TV_07', { prozent: Math.round(ctx.completeness.value) }).replace(' · ', '\n') });
    await forWhomOnTv(s);
    await s.say('A3_TV_08');
    // Fernseher aus. Im toten Glas sitzt der Spieler selbst, und hinter ihm jemand (spiegelung.ts).
    s.cue('sfx:power_down');
    s.cue('prop.on:warte_fernseher', { on: false });
    s.cue('torch:off');
    await s.wait(0.8);
    await spiegelung(s);
    await s.wait(1.1);
    // Es ist die Kopie: dieselben geschlossenen Augen wie eben im Glas. Wer sie lange genug ansieht, dem macht sie sie auf.
    const sofa = s.obj('warte_sofa')?.getWorldPosition(new THREE.Vector3()), f = ctx.player.forward(), g = sofa ? sofaPlatz(sofa, ctx.player.position, f) : freeSpot(s, beside(s), 1.0);
    s.cue('actor.place:tv_gast', { room: 'wartezimmer', wx: g.x, wz: g.z, face: !sofa, rot: 'rot' in g ? g.rot : 0, params: { color: 'paper', ...(sofa && { pose: 'sitzen' }) } });
    s.cue('torch:on');
    shock(s, 'sendeschluss', 0.8);
    await s.say('A3_TV_09');
    // Ab hier läuft die Uhr (uhr.ts).
    s.cue('sfx:gong');
    await s.say('A3_UHR_01');
    ctx.bus.emit('uhr:start' as never, {} as never);
    // Was auf dem Spiel steht und wohin es geht. Beides hört jeder ganz, auch wer schon losläuft.
    await Promise.all([s.reach('zone.hall', { fallbackWait: 1, goal: T('ZIEL_TV_2') }), s.sayAll('A3_UHR_02', 'A3_ZIE_01')]);
    s.cue('actor.hide:tv_gast');
    s.next();
  }),

  // A3.3b Der Blick im Sonnengang
  scene('act3.blindwalk', 'act3', { spawn: 'hall_north', next: 'act3.light', checkpoint: true, decay: 0.79 }, async (s) => {
    hallFigures(s, true);
    s.brief('gaze');
    await s.say('A3_BLG_01');
    await s.say('A2_BLI_03', { hum: false });
    await s.say('A3_BLG_02');
    const r = await gazeWalk(s, {
      target: 'blind.hall.target', room: 'sonnengang',
      done: () => s.near('zone.hall.blindend'),
      zone: () => s.near('zone.hall.blind'),
      goal: T('ZIEL_BLG_1'), hint: T('ZIEL_BLG_1H'),
      looks: [{ at: 0.2, hold: 3.5 }, { at: 0.46, hold: 5 }, { at: 0.7, hold: 10, lie: 'A3_BLG_05' }],
      notMe: 'A3_BLG_06', seen: 'A3_BLG_08',
      onLook: (n) => hallFigures(s, true, 0.16 * n, true),
      onSeen: () => hallArms(s, 70),
      onEnd: (n) => { hallFigures(s, true, 0.16 * (n + 1)); hallArms(s, 0); },
    });
    await s.say('A3_BLG_09');
    hallFigures(s, false);
    await s.lead('zone.light', T('ZIEL_BLG_2'), async () => { if (r.seen === 0) await s.say('A3_BLG_10'); });
    s.next();
  }),

  // A3.4b Stromausfall
  scene('act3.blackout', 'act3', { spawn: 'hall', next: 'act3.boiler', checkpoint: true, decay: 0.82 }, async (s) => {
    const { ctx } = s;
    const stage = ctx.services.tryGet('worldStage');
    lager(s, true);
    /** Gefangen: Die Sicherungen, die schon drin sind, bleiben drin, und niemand erklärt noch einmal. */
    const stand = erinnert<{ on: boolean[] }>(s);
    s.cue('fuses.set', { values: stand?.on ?? [false, false, false, false] });
    if (stand) { s.cue('lights.out:all'); s.cue('torch:on'); s.cue('prop.on:lager_form_0417', { on: false }); }
    else {
      await s.say('A3_STR_01', { wait: false });
      await s.wait(2.6);
      ctx.services.get('ui').subtitle('', { duration: 0.1 });
      s.cue('sfx:power_down');
      s.cue('lights.out:all'); s.cue('torch:off'); s.cue('prop.on:lager_form_0417', { on: false });
      shock(s, 'stromausfall', 1);
      s.sub('SUB_31');
      await s.wait(2);
      await s.say('A3_STR_02');
      await s.wait(3.5); // völlige Stille
      const g = freeSpot(s, beside(s), 0.95);
      s.cue('actor.place:strom_andenken', { room: 'sonnengang', wx: g.x, wz: g.z, face: true, params: { color: 'paper' } });
      await s.say('A3_STR_03');
      s.cue('sfx:flicker'); s.cue('torch:on');
      await s.say('A3_STR_04');
      await s.say('A3_STR_05');
      s.ui('A3_STR_06');
      s.cue('torch:off');
      await s.wait(0.5);
      s.cue('actor.hide:strom_andenken');
      s.cue('torch:on');
      await s.reach('zone.blanks', { fallbackWait: 1, goal: T('ZIEL_STR_1'), hint: T('ZIEL_STR_1H') });
      void s.say('A3_STR_07', { wait: false }).catch(() => {});
    }
    // Vier Schalter. Jede Sicherung bringt etwas zurück.
    const on = stand ? [...stand.on] : [false, false, false, false];
    merke(s, { on });
    if (on[0]) s.cue('room.lights:sonnengang', { on: true });
    if (on[1]) { s.cue('room.lights:rohlingslager', { on: true }); s.cue('prop.on:lager_form_0417'); }
    if (on[3]) s.cue('lamp.on:all');
    const count = (): number => on.filter(Boolean).length;
    const queue: number[] = [];
    const heard = new Set<number>(on.flatMap((v, i) => (v ? [i] : [])));
    let goalId = s.goal(T('ZIEL_STR_2', { n: count() }), { kind: 'go', target: 'blanks.fuse', rule: 'blanks', hint: T('ZIEL_STR_2H') });
    const off = ctx.bus.on('world:station' as never, ((e: { id: string; state: string; value?: { index: number; on: boolean; values: boolean[] } }) => {
      if (e.id !== 'sicherungen' || e.state !== 'change' || !e.value) return;
      e.value.values.forEach((v, i) => { on[i] = !!v; });
      s.sub('SUB_43');
      if (e.value.on && !heard.has(e.value.index)) { heard.add(e.value.index); queue.push(e.value.index); }
      s.clearGoal(goalId);
      goalId = s.goal(T('ZIEL_STR_2', { n: count() }), { kind: 'go', target: 'blanks.fuse', rule: 'blanks', hint: T('ZIEL_STR_2H') });
    }) as never);
    const effects = async (): Promise<void> => {
      for (;;) {
        await s.until(() => queue.length > 0);
        const i = queue.shift()!;
        s.cue('sfx:power_up');
        if (i === 0) { s.cue('room.lights:sonnengang', { on: true }); await s.say('A3_STR_S1'); }
        if (i === 1) { s.cue('room.lights:rohlingslager', { on: true }); s.cue('prop.on:lager_form_0417'); shock(s, 'lager_licht', 0.7); await s.say('A3_STR_S2'); }
        if (i === 2) await s.say('A3_STR_S3');
        if (i === 3) { s.cue('lamp.on:all'); await s.say('A3_STR_S4'); }
      }
    };
    void effects().catch(() => {});
    const stubWorld = !ctx.services.get('world').getObject?.('blanks.fuse');
    if (stubWorld) { await s.wait(2); on.fill(true); }
    else {
      try { await horror(ctx).blinkRoom({ id: 'blanks.fuse', blanks: ['blanks.*'], goal: () => count() === 4 }); } finally { off(); }
    }
    s.check();
    s.clearGoal(goalId);
    await s.until(() => queue.length === 0, 12);
    await s.wait(1.5);
    await s.say('A3_STR_08');
    s.cue('sfx:power_down');
    s.cue('room.lights:rohlingslager', { on: false }); s.cue('room.lights:sonnengang', { on: false }); s.cue('lamp.off:all');
    await s.say('A3_STR_09', { wait: false });
    if (!stubWorld) {
      s.cue('door.open:tuer_keller'); s.cue('door.unlock:tuer_heizung');
      // Jetzt sind sie wach. Als das Taschenlicht wieder angeht, steht hier niemand mehr. Nur nasse Spuren, alle in eine Richtung.
      s.cue('torch:off');
      for (let i = 0; i < 5; i++) { s.cue('sfx:barefoot_step'); await s.wait(0.32 - i * 0.04); }
      lager(s, false);
      const spuren = SPUREN.map(([x, z, rot, len], i) => { const id = `strom_spur_${i}`; stage?.world.removeProp(id); stage?.world.spawnProp('rohlingslager', { id, type: 'spuren', x, z, rot, params: { len } }); return id; });
      await s.wait(1.4);
      sfx(s, 'flicker'); s.cue('torch:on');
      s.cue('sfx:sub_boom');
      const cellar = s.obj('zone.kellertreppe') ? 'zone.kellertreppe' : 'zone.heizungskeller';
      try { await s.reach(cellar, { fallbackWait: 1, goal: T('ZIEL_STR_3'), hint: T('ZIEL_STR_3H') }); } finally { for (const id of spuren) stage?.world.removeProp(id); }
      s.check();
    }
    s.next();
  }),
];
