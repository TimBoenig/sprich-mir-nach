/**
 * Der Blick: Man geht mit offenen Augen durch einen Raum voller Rohlinge, der Weg ist zu sehen. Mehrmals geht das Licht aus,
 * dann schaut der Nachhall durch die Augen des Spielers. Die Füße stehen still, man macht die Augen zu und wartet auf den Gong.
 * Danach stehen die Figuren näher. Dazwischen lügt eine Stimme, man dürfe schon aufmachen: Es zählt nur der Gong.
 *
 * Ersetzt den Blindgang (Tim, 22.12.2026: nach Gehör zur richtigen Stimme gehen geht mit Lautsprechern nicht). Deshalb gilt hier:
 * Nichts hängt an links oder rechts, an der Tonhöhe oder an Kopfhörern.
 */
import * as THREE from 'three';
import { rulesFor } from '@core';
import type { Script } from '../script';
import { OpenEyes } from '../../horror/mechanics/openEyes';
import { T } from './text';
import { aside, sfx, situation } from './util';

export interface GazeOpts {
  /** Weltname der Stelle, zu der man geht. */
  target: string;
  /** Ziel erreicht. */
  done: () => boolean;
  /** Bereich, in dem der Blick kommen darf. */
  zone: () => boolean;
  /** Raum, dessen Licht den Blick ankündigt. */
  room: string;
  /** Aufgabe auf dem Weg. */
  goal: string;
  hint: string;
  /** Je Blick: bei welchem Anteil des Wegs, wie lange die Augen zu sein müssen, und welche Stimme lügt. */
  looks: { at: number; hold: number; lie?: string }[];
  /** Juna nach der ersten Lüge. */
  notMe?: string;
  /** Nachhall, wenn die Augen offen bleiben. */
  seen: string;
  /** Nachhall, wenn der Spieler der Lüge glaubt (sonst `seen`). */
  fooled?: string;
  /** Der Blick beginnt (Figuren drehen sich um) und endet (sie stehen näher). `n` zählt ab 0. */
  onLook?: (n: number) => void;
  onEnd?: (n: number) => void;
  onSeen?: () => void;
}

export interface GazeResult { seen: number }

/** Zeit zum Schließen, bevor offene Augen zählen. */
export const GRACE_S = 3;
/** So lange nach der Lüge gilt Öffnen als geglaubt. */
const LIE_WINDOW_S = 4;
/** Erkennt die Kamera geschlossene Augen nicht, endet der Blick trotzdem. */
const MAX_EXTRA_S = 14;
/** Prozent beim Erwischtwerden und je Sekunde danach. */
const GIVE = 5, DRAIN = 3;
/** Juna: „Augen zu.“ und „Nicht aufmachen. Egal was du hörst.“ */
const CLOSE = 'A3_SHW_J2', KEEP_CLOSED = 'A2_BLI_01';

/** Als Situation gemeldet: Solange Licht aus „Augen zu“ heißt, darf src/dread kein Licht ausmachen und niemanden aufstellen. */
export const gazeWalk = (s: Script, o: GazeOpts): Promise<GazeResult> => situation(s, 'blick', () => walk(s, o));

async function walk(s: Script, o: GazeOpts): Promise<GazeResult> {
  const { ctx } = s;
  const target = s.obj(o.target)?.getWorldPosition(new THREE.Vector3());
  if (!target) { await s.wait(2); return { seen: 0 }; }
  const dist = (): number => Math.hypot(target.x - ctx.player.position.x, target.z - ctx.player.position.z);
  const start = Math.max(1, dist());
  const eyes = new OpenEyes(rulesFor(ctx.settings.difficulty).mercy);
  let seen = 0, lied = false;
  const walkGoal = (): number => s.goal(o.goal, { kind: 'go', target: o.target, rule: 'gaze', hint: o.hint });

  s.cue(`room.lights:${o.room}`, { on: true });
  let goal = walkGoal();
  for (const [n, look] of o.looks.entries()) {
    await s.until(() => o.done() || (o.zone() && 1 - dist() / start >= look.at));
    if (o.done()) break;
    s.clearGoal(goal);
    goal = s.goal(T('ZIEL_BLICK'), { kind: 'do', sense: 'eyes', hint: T('ZIEL_BLICK_H') });
    if (await oneLook(s, o, n, look, eyes, !lied)) seen++;
    lied ||= !!look.lie;
    s.clearGoal(goal);
    goal = walkGoal();
  }
  await s.until(o.done);
  s.clearGoal(goal);
  return { seen };
}

/** Ein Blick von Licht aus bis Gong. true, wenn der Spieler gesehen wurde. */
async function oneLook(s: Script, o: GazeOpts, n: number, look: GazeOpts['looks'][number], eyes: OpenEyes, firstLie: boolean): Promise<boolean> {
  const { ctx } = s;
  const cam = ctx.sensors.camera, ui = ctx.services.get('ui');
  ctx.player.movementLocked = true;
  s.cue('sfx:power_down');
  s.cue(`room.lights:${o.room}`, { on: false });
  s.cue('listen.on');
  o.onLook?.(n);
  s.ui('A3_BLG_03');
  void s.say(CLOSE, { wait: false, hum: false }).catch(() => {});

  eyes.update({ t: ctx.time.now, eyesClosed: true }); // offene Augen auf dem Weg zählen nicht mit
  const grace = GRACE_S * rulesFor(ctx.settings.difficulty).mercy;
  let t = 0, shut = 0, black = false, seen = false, lieAt = -Infinity, denied = false;
  const setBlack = (b: boolean): void => { if (b !== black) { black = b; void ui.fade?.(b ? 1 : 0, b ? 0.12 : 0.3); } };
  const stop = s.every((dt) => {
    t += dt;
    const closed = cam.eyesClosed;
    setBlack(closed);
    if (closed) {
      // Was man mit geschlossenen Augen hört: Schritte im Raum, dann die Lüge.
      if (shut === 0) sfx(s, 'barefoot_circle', undefined, 0.8);
      shut += dt;
      if (look.lie && lieAt < 0 && shut > look.hold * 0.4) { lieAt = t; aside(s, look.lie); }
      if (look.lie && firstLie && o.notMe && !denied && t - lieAt > LIE_WINDOW_S && lieAt > 0) { denied = true; aside(s, o.notMe); }
    }
    if (t < grace || !cam.faceVisible) return;
    const trap = t - lieAt < LIE_WINDOW_S;
    const v = eyes.update({ t: ctx.time.now, eyesClosed: closed }, trap);
    if (v === 'warn') aside(s, KEEP_CLOSED);
    else if (v === 'give') {
      ctx.completeness.give(trap ? 'give.fakeJuna' : 'give.eyesOpen', GIVE);
      if (!seen) { o.onSeen?.(); ctx.bus.emit('horror:scare', { id: 'blick.gesehen', intensity: 0.8 }); aside(s, trap && o.fooled ? o.fooled : o.seen); }
      seen = true;
    } else if (v === 'drain') ctx.completeness.giveRate('give.eyesOpen', DRAIN, dt);
  });
  await s.until(() => shut >= look.hold, grace + look.hold + MAX_EXTRA_S);
  stop();
  // Der Gong kommt ohne Richtung und laut: Er ist das einzige Zeichen, das zählt.
  sfx(s, 'gong', undefined, 1.6);
  o.onEnd?.(n);
  s.cue('listen.off');
  s.cue(`room.lights:${o.room}`, { on: true });
  setBlack(false);
  void ui.fade?.(0, 0.4);
  ctx.player.movementLocked = false;
  await s.wait(2.5); // ein paar Schritte Luft bis zum nächsten Blick
  return seen;
}
