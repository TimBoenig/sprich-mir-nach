/**
 * Story module: all phases from docs/story.md §18 plus the global story rules
 * (screams, sensor loss, completeness thresholds, second face, leaving the frame).
 * Implemented by the core thread (the story thread writes no code). Texts: docs/story-lines.json.
 */
import { defineModule, type ActId, type GameContext } from '@core';
import { act1 } from './phases/act1';
import { act2 } from './phases/act2';
import { act3 } from './phases/act3';
import { act4 } from './phases/act4';
import { endings, HALVES, backFromFull } from './phases/endings';
import { createClipStore } from './clips';
import { Script, bumpGeneration } from './script';
import { horror } from './horror';
import { extraPhases } from './extras/scenes';
import { darkroom } from './extras/darkroom';
import { decoy } from './extras/decoy';
import { memory } from './extras/memory';
import { foley } from './extras/foley';
import { installShadows } from './extras/shadows';
import { mask } from './extras/mask';
import { slides } from './extras/slides';
import { reverse } from './extras/reverse';
import { echo } from './extras/echo';
import { show } from './extras/show';
import { boiler } from './extras/boiler';
import { plan } from './extras/plan';
import { regler } from './extras/regler';
import { wort } from './extras/wort';
import { zahlen } from './extras/zahlen';
import { home } from './extras/home';
import { dorm } from './extras/dorm';
import { morning } from './extras/morning';
import { margit } from './extras/margit';
import { calls } from './extras/calls';
import { CAMERA_FREE } from './extras/blindcam';
import { erase } from './extras/erase';
import { floorFor } from './extras/floor';
import { fearFor } from './extras/angst';
import { installAnlauf } from './extras/anlauf';
import { installClock } from './extras/uhr';
import { installClues } from './extras/clues';
import { demoPhases } from './extras/demo';
import { DEMO, DEMO_END } from '../platform/demo';

export { line, fill } from './lines';
import { hasLine } from './lines';
export { MORGENLIED, MORGENLIED_WRONG } from './hum';
export type { ClipStore } from './clips';

const STORY_ACTS: ActId[] = ['act2', 'act3', 'act4'];
const actNum = (a: ActId) => ['boot', 'act1', 'act2', 'act3', 'act4', 'ending'].indexOf(a);

function say(ctx: GameContext, id: string): void {
  const cur = ctx.director.current;
  if (!cur) return;
  void new Script(ctx, cur).say(id, { wait: false }).catch(() => {});
}

/**
 * Zweites Netz beim Abschnittswechsel: Vergisst ein abgebrochener Abschnitt (100 %, Scheitern, Sprung) sein `finally`,
 * würden schwarze Blende, geschlossenes Lid und Spind sonst bis zum Neuladen bleiben.
 */
export function clearView(ctx: GameContext): void {
  void ctx.services.tryGet('ui')?.fade?.(0, 0.4);
  ctx.bus.emit('horror:event' as never, { type: 'eyelid', amount: 0 } as never);
  ctx.player.noclip = false;
  ctx.bus.emit('story:cue', { id: 'boiler:off' }); // gedämpfter Raumton im Heizungskeller
}

export default defineModule({
  id: 'story',
  priority: 60,
  init(ctx) {
    const clips = createClipStore(ctx);
    ctx.services.provide('clips', clips);
    const phases = [...act1, ...act2, ...act3, ...act4, ...extraPhases, foley, darkroom, decoy, wort, plan, regler, home, memory, mask, slides, show, reverse, echo, boiler, dorm, morning, margit, calls, erase, zahlen, ...endings];
    ctx.director.registerMany(DEMO ? demoPhases(phases) : phases);
    installAnlauf(ctx);
    installClues(ctx);
    installShadows(ctx);

    const inStory = () => actNum(ctx.director.act) >= 2 && ctx.director.act !== 'ending';
    /** src/horror present: it runs the house's senses (sensor loss, screams, two faces) itself. */
    const realHorror = () => !!ctx.services.tryGet('horror');

    // Horror asks the story to speak story-line ids (empty text) and drives decay inside the act frame.
    ctx.bus.on('horror:event' as never, ((e: { type: string; id?: string; text?: string; target?: number }) => {
      if (e.type === 'line' && e.id && !e.text && hasLine(e.id)) say(ctx, e.id);
      if (e.type === 'decay' && typeof e.target === 'number') ctx.bus.emit('decay:set', { value: e.target });
    }) as never);

    ctx.bus.on('game:start', ({ newGame }) => { if (newGame) clips.wipe(); else void clips.restore(); });
    // Schon vor dem Mikrofontest laden, damit die Stimme da ist, bevor die erste Szene nach ihr fragt.
    ctx.bus.on('phase:change', ({ to }) => { if (to === 'boot.optin') void clips.restore(); });
    void clips.restore();
    ctx.bus.on('player:respawn', () => { bumpGeneration(); horror(ctx).abortAll(); ctx.player.movementLocked = false; ctx.completeness.frozen = false; });
    // Situations belong to their phase: leaving it (normally, by death or debug jump) ends them.
    ctx.bus.on('phase:change', () => { ctx.player.movementLocked = false; horror(ctx).abortAll(); ctx.flags.set(CAMERA_FREE, false); });
    ctx.bus.on('phase:change', () => clearView(ctx));

    installClock(ctx);
    // Der Schieber am Mischpult steht immer dort, wo die Stimme des Spielers gerade steht. Wer aufpasst, sieht ihn wandern.
    ctx.bus.on('phase:change', ({ to }) => { if (to !== 'act3.regler') ctx.bus.emit('story:cue', { id: 'prop.call:regie_stimmregler', data: { fn: 'setFader', args: [fearFor(to, ctx.flags.get('angst_du') as number | undefined)] } }); });
    ctx.bus.on('phase:change', ({ to }) => {
      // Wer das Spiel während Ende B schließt, käme mit 100 % zurück: kein Ende mehr, und jede Situation scheitert sofort.
      if (inStory() && ctx.completeness.value >= 100) ctx.completeness.set(backFromFull(ctx, ctx.director.act).value);
      const floor = floorFor(to, ctx.settings.difficulty ?? 'donation');
      if (floor !== null) ctx.completeness.setFloor(floor);
      if (HALVES.some((h) => h.phase === to) && !ctx.flags.has(`completeness_at_${to}`)) ctx.flags.set(`completeness_at_${to}`, ctx.completeness.value);
    });
    // Value at first entry of each act (restart point after ending B).
    ctx.bus.on('act:change', ({ to }) => {
      if (STORY_ACTS.includes(to) && !ctx.flags.has(`completeness_at_${to}`)) ctx.flags.set(`completeness_at_${to}`, ctx.completeness.value);
    });

    // 100 % -> ending B, from act 2 on, wherever you are.
    ctx.bus.on('completeness:full', () => {
      if (!inStory() || ctx.director.current?.startsWith('ending')) return;
      ctx.flags.set('ending_b_act', ctx.director.act);
      horror(ctx).abortAll();
      bumpGeneration();
      ctx.director.goto(DEMO ? DEMO_END : 'ending.b');
    });

    ctx.bus.on('completeness:threshold', ({ threshold }) => {
      const id = `SYS_PROZ_${threshold}`;
      const cur = ctx.director.current;
      if (cur) new Script(ctx, cur).sign(id);
      if (threshold === 75) say(ctx, 'SYS_PROZ_75B');
      ctx.bus.emit('story:cue', { id: `completeness:${threshold}` });
    });

    ctx.bus.on('completeness:change', ({ kind }) => {
      if (kind === 'give.noise' && ctx.director.act === 'act2') ctx.flags.set('act2_noise', true);
    });

    // Screams: always given, always archived, played back later.
    ctx.bus.on('sensor:scream', () => {
      if (actNum(ctx.director.act) < 1 || ctx.director.act === 'ending' || ctx.completeness.frozen || ctx.flags.get('scream_free')) return;
      const n = ctx.flags.inc('screams');
      void clips.record(`SCHREI_${n}`, 1.6);
      if (!inStory() || realHorror()) return;
      ctx.completeness.give('give.scream', 6);
      const cur = ctx.director.current;
      if (cur) new Script(ctx, cur).sign('SYS_SCHREI_01', { n });
      if (n === 1) { say(ctx, 'SYS_SCHREI_02'); ctx.bus.emit('story:achievement', { id: 'ERF_13' }); }
      else if (n >= 3) say(ctx, 'SYS_SCHREI_03');
      if (n === 5) ctx.bus.emit('story:achievement', { id: 'ERF_14' });
    });

    // Cheating is part of the fiction: covered cam / muted mic / leaving the frame.
    const lost = { camera: -1, mic: -1 };
    const told = { camA1: false, micA1: false, cam3: false, mic3: false, cam5: false, mic5: false, camFirst: false, s5: false };
    ctx.bus.on('sensor:lost', ({ kind }) => {
      lost[kind] = ctx.time.now;
      if (ctx.director.act === 'act1' && (kind === 'camera' ? ctx.sensors.cameraLive : ctx.sensors.mode === 'live') && !realHorror()) { say(ctx, kind === 'camera' ? 'SYS_CAM_A1' : 'SYS_MIC_A1'); return; }
    });
    ctx.bus.on('sensor:restored', ({ kind }) => {
      lost[kind] = -1;
      if (kind === 'camera') { told.cam3 = told.cam5 = false; } else { told.mic3 = told.mic5 = told.s5 = false; }
    });

    let noFaceSince = -1, wegSaid = 0, faces2Since = -1;
    const zweiActs = new Set<string>();
    let darkSaid = false, brightSaid = false;

    tick = (dt: number) => {
        if (!inStory() || realHorror()) return;
        const now = ctx.time.now;
        const cam = ctx.sensors.camera;
        // camera covered
        if (lost.camera >= 0) {
          const t = now - lost.camera + ctx.sensors.lossDebounce;
          if (t > 3 && !told.cam3) { told.cam3 = true; say(ctx, 'SYS_CAM_01'); if (!told.camFirst) { told.camFirst = true; setTimeout(() => say(ctx, 'SYS_CAM_03'), 3000); } }
          if (t > 5) { if (!told.cam5) { told.cam5 = true; ctx.services.get('ui').notice(lineText('SYS_CAM_02'), 'warn'); } ctx.completeness.giveRate('give.covered', 1, dt); }
        }
        // mic muted
        if (lost.mic >= 0) {
          const t = now - lost.mic + ctx.sensors.lossDebounce;
          if (t > 5 && !told.mic3) { told.mic3 = true; say(ctx, 'SYS_MIC_01'); }
          if (t > 8) {
            if (!told.mic5) { told.mic5 = true; ctx.services.get('ui').notice(lineText('SYS_MIC_02'), 'warn'); }
            ctx.completeness.giveRate('give.muted', 1, dt);
            if (!told.s5 && t > 10) { told.s5 = true; say(ctx, 'SYS_MIC_03'); }
          }
        }
        // left the frame (not covered): 5 s / 10 s, and back
        if (ctx.sensors.cameraLive || ctx.sensors.mock.noFace) {
          // Wer gerade Tasten oder Maus bewegt, sitzt da. Und im dunklen Zimmer sieht die Kamera niemanden, ob er da ist oder nicht.
          const gone = !cam.faceVisible && !cam.covered && !cam.eyesClosed && !cam.blind;
          if (gone && (ctx.sensors.mock.noFace || !ctx.sensors.playerActive)) {
            if (noFaceSince < 0) noFaceSince = now;
            const t = now - noFaceSince;
            if (t > 5 && wegSaid < 1) { wegSaid = 1; say(ctx, 'SYS_WEG_01'); }
            if (t > 10 && wegSaid < 2) { wegSaid = 2; say(ctx, 'SYS_WEG_02'); ctx.bus.emit('story:cue', { id: 'monitor.blankOnYourSeat' }); }
            if (t > 5) ctx.completeness.giveRate('give.left', 1, dt);
          } else if (noFaceSince >= 0) {
            if (wegSaid >= 2) {
              if (ctx.completeness.value >= 75) say(ctx, 'SYS_WEG_03');
              else { const cur = ctx.director.current; if (cur) void new Script(ctx, cur).clip('S1').catch(() => {}); }
            }
            noFaceSince = -1; wegSaid = 0;
          }
        }
        // two faces
        if (cam.faceCount >= 2) {
          if (faces2Since < 0) faces2Since = now;
          if (!zweiActs.has(ctx.director.act)) { zweiActs.add(ctx.director.act); say(ctx, 'SYS_ZWEI_01'); }
          if (now - faces2Since > 20 && now - faces2Since - dt <= 20) say(ctx, 'SYS_ZWEI_02');
        } else faces2Since = -1;
        // very dark / brighter again (once each)
        if (ctx.sensors.cameraLive && !cam.covered) {
          if (!darkSaid && cam.brightness < 0.08 && cam.status === 'live') { darkSaid = true; say(ctx, 'SYS_HELL_01'); }
          else if (darkSaid && !brightSaid && cam.brightness > 0.25) { brightSaid = true; say(ctx, 'SYS_HELL_02'); }
        }
    };
  },
  update(dt) { tick?.(dt); },
});

let tick: ((dt: number) => void) | null = null;

import { line as lineOf } from './lines';
function lineText(id: string): string { return lineOf(id).text; }
