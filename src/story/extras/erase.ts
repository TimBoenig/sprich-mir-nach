/**
 * act4.erase: Ohne Bild (docs/story.md, Abschnitt 20). Im Lichtstudio laufen drei Bänder mit Aufnahmen des Spielers. Die Kopie
 * geht nur, solange die Webcam den Spieler sieht, und hört, wenn er spricht. Gelöscht wird nur bei verdeckter Kamera.
 */
import * as THREE from 'three';
import { rulesFor, type PhaseDef } from '@core';
import type { WorldStage } from '../../dread';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { CAMERA_FREE, cameraBlind } from './blindcam';
import { T } from './text';
import { aside, sfx, shock, situation } from './util';

const COPY = 'kopie_studio';
const HOME = { x: 3.0, z: 5.2 };
/** Wohin sie zurückweicht (Raumkoordinaten): immer an die Stelle, die am weitesten vom Spieler weg ist. */
export const CORNERS = [HOME, { x: 1.2, z: 1.6 }, { x: 5.9, z: 1.2 }, { x: 4.6, z: 5.0 }];
/** Schritt der Kopie in Metern, Takt in Sekunden je gelöschtem Band: Je weniger sie noch hat, desto eiliger hat sie es. Immer langsamer als der Spieler. */
const STEP = 0.45, LAMP = 0.45, EVERY = [0.62, 0.52, 0.44], TOUCH = 0.75;
/** So lange steht sie still, nachdem sie zurückgewichen ist (Sekunden): nach einem Griff und nach einem gelöschten Band. */
export const PAUSE = { touch: 4, tape: 2.5 };
const ERASE_S = 6;
/** Ab hier (Meter) sieht man von ihr im dunklen Studio zuerst zwei helle Augen, näher zeigt sie ihr Gesicht. */
const AUGEN_AB = 2.6;
/** Was auf den drei Bändern ist, in der Reihenfolge des Löschens. */
const TAPES: { clip: string; done: string; plea: string }[] = [
  { clip: 'NAME', done: 'A4_ERA_04', plea: 'A4_ERA_K1' },
  { clip: 'S7', done: 'A4_ERA_05', plea: 'A4_ERA_K2' },
  { clip: 'FLUESTERN', done: 'A4_ERA_06', plea: 'A4_ERA_K3' },
];

/** Nächster Punkt auf dem Weg von `from` zu `to`, höchstens `step` weit und nie näher als `keep`. */
export function stepTowards(from: { x: number; z: number }, to: { x: number; z: number }, step: number, keep: number): { x: number; z: number } {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz);
  const k = d <= keep ? 0 : Math.min(step, d - keep) / d;
  return { x: from.x + dx * k, z: from.z + dz * k };
}

/** Die Ecke, die am weitesten von `p` weg ist. */
export const farthest = (p: { x: number; z: number }): { x: number; z: number } =>
  CORNERS.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) > Math.hypot(a.x - p.x, a.z - p.z) ? b : a));

class Copy {
  private acc = 0;
  private rest = 0;
  /** Wie viele Bänder schon leer sind. */
  hurry = 0;
  private hell = false;
  private blind = false;
  private at = new THREE.Vector3();
  constructor(private s: Script) {}
  home(): void { this.hell = false; this.s.cue(`actor.place:${COPY}`, { room: 'lichtstudio', ...HOME, face: true, params: { color: 'paper', pose: 'gerade' } }); this.sync(); }
  /** Weicht in die fernste Ecke zurück und bleibt dort `seconds` stehen. */
  retreat(seconds: number): void {
    const r = (this.s.ctx.services.tryGet('worldStage') as WorldStage | undefined)?.world.room('lichtstudio')?.def, p = this.s.ctx.player.position;
    const at = r ? farthest({ x: p.x - r.x, z: p.z - r.z }) : HOME;
    this.hell = false;
    this.s.cue(`actor.place:${COPY}`, { room: 'lichtstudio', ...at, face: true, params: { color: 'paper', pose: 'gerade' } });
    this.sync();
    this.rest = seconds;
  }
  put(p: { x: number; z: number }): void { this.s.cue(`actor.place:${COPY}`, { room: 'lichtstudio', wx: p.x, wz: p.z, face: true }); this.sync(); }
  hide(): void { this.s.cue(`actor.hide:${COPY}`); }
  /** Sie sieht durch die Kamera des Spielers: verdeckt fallen ihr die Augen zu. */
  setBlind(an: boolean): void { this.blind = an; this.s.cue(`prop.call:${COPY}`, { fn: 'setBlind', args: [an] }); }
  /** Solange die Kamera frei ist, sieht sie: Dann verraten ihre Augen, wo sie steht und wie schnell sie kommt. */
  augen(): void {
    const an = !this.blind && this.distance() > AUGEN_AB;
    if (an !== this.hell) { this.hell = an; this.s.cue(`prop.call:${COPY}`, { fn: 'setLeuchten', args: [an] }); }
  }
  private sync(): void { this.s.obj(COPY)?.getWorldPosition(this.at); if (this.blind) this.setBlind(true); }
  distance(): number { const p = this.s.ctx.player.position; return Math.hypot(p.x - this.at.x, p.z - this.at.z); }
  /** Ein Bild weiter. true, wenn sie den Spieler berührt. */
  update(dt: number, awake: boolean): boolean {
    if (this.rest > 0) { this.rest -= dt; return false; }
    if (!awake) { this.acc = 0; return false; }
    if ((this.acc += dt) < EVERY[Math.min(this.hurry, EVERY.length - 1)]) return false;
    this.acc = 0;
    this.put(stepTowards(this.at, this.s.ctx.player.position, STEP, TOUCH - 0.1));
    sfx(this.s, 'barefoot_step', COPY, 0.9);
    return this.distance() <= TOUCH;
  }
}

export const erase: PhaseDef = scene('act4.erase', 'act4', { spawn: 'light', next: 'act4.corridor', checkpoint: true, decay: 0.95 }, async (s) => {
  const { ctx } = s;
  const mic = ctx.sensors.mic, mercy = rulesFor(ctx.settings.difficulty).mercy;
  const blind = (): boolean => cameraBlind(ctx);
  const copy = new Copy(s);
  // Beide Türen sind ab jetzt zu: Wer noch draußen steht, käme nie hinein.
  if (s.obj('zone.light') && !s.near('zone.light')) { const at = ctx.services.get('world').getSpawn('light'); ctx.player.teleport(at.position, at.yaw); }
  s.cue('prop.show:studio_puppe_hocker', { on: false });
  copy.home();
  // Man muss sie kommen sehen, aber nur als blassen Umriss: Eine einzelne schwache Lampe brennt, solange die Kamera frei ist.
  const studio = (ctx.services.tryGet('worldStage') as WorldStage | undefined)?.world;
  const licht = (an: boolean): void => { studio?.setLamp('lichtstudio', 0, an, { level: LAMP, fade: 0.2 }); };
  s.cue('room.lights:lichtstudio', { on: false });
  licht(true);
  await s.say('A4_ERA_01');
  shock(s, 'kopie_im_studio', 0.35);
  s.brief('erase');
  await s.say('A4_ERA_02');
  ctx.flags.set(CAMERA_FREE, true);
  await s.say('A4_ERA_03');

  // Verdeckte Kamera heißt: Der Raum ist dunkel, für beide.
  let dark = false, chase = false, talk = 0, caught = 0, heard = 0;
  const stop = s.every((dt) => {
    const b = blind();
    if (b !== dark) { dark = b; copy.setBlind(b); s.cue(`torch:${b ? 'off' : 'on'}`); licht(!b); }
    copy.augen();
    if (!chase) return;
    talk = b && (mic.voiceClass === 'speech' || mic.voiceClass === 'shout') ? talk + dt : 0;
    if (talk > 0.3) { if (heard === 0) s.sub('SUB_76'); heard = 1; } else heard = Math.max(0, heard - dt);
    if (!copy.update(dt, !b || heard > 0)) return;
    caught++;
    ctx.completeness.give('give.reached', 5);
    shock(s, 'kopie_beruehrt', 0.8);
    copy.retreat(PAUSE.touch * mercy);
    if (caught === 1) aside(s, 'A4_ERA_K4');
  });

  try {
    await situation(s, 'loeschen', async () => {
      const left = new Set(['erase.1', 'erase.2', 'erase.3']);
      chase = true;
      for (const [n, tape] of TAPES.entries()) {
        // Eins der übrigen Geräte bedienen. Der Wegweiser zeigt auf das nächste.
        let used: string | null = null;
        const offs = [...left].flatMap((id) => {
          const object = s.obj(id);
          return object ? [ctx.interaction.add({ id: `${s.phaseId}:${id}`, object, prompt: tr('Löschen'), onInteract: () => { used = id; } })] : [];
        });
        if (!offs.length) break;
        const p = ctx.player.position;
        const next = [...left].map((id) => ({ id, at: s.obj(id)!.getWorldPosition(new THREE.Vector3()) })).sort((a, b) => a.at.distanceTo(p) - b.at.distanceTo(p))[0].id;
        try {
          await s.task(T('ZIEL_ERA_1', { n }), () => s.until(() => used !== null), { kind: 'use', target: next, prompt: tr('Löschen'), rule: 'erase', hint: T('ZIEL_ERA_1H', { taste: ctx.input.label('interact') }) });
        } finally { offs.forEach((off) => off()); }
        left.delete(used!);
        sfx(s, 'tape_play', used!);
        s.cue(`prop.call:${used}`, { fn: 'run', args: [true] });
        let said = false;
        const begin = ctx.time.now;
        const plea = s.every(() => { if (!said && blind() && ctx.time.now - begin > 1.6) { said = true; aside(s, tape.plea); } });
        const id = used!;
        void s.clip(tape.clip).catch(() => { /* Abschnitt verlassen */ });
        try {
          await s.task(T('ZIEL_ERA_2'), () => s.hold(() => blind() && s.near(id, 2.4), ERASE_S), { kind: 'do', sense: 'cover', rule: 'erase' });
        } finally { plea(); s.cue(`prop.call:${id}`, { fn: 'run', args: [false] }); }
        // Noch im Dunkeln weicht sie zurück. Solange Juna spricht, und nach dem letzten Band, greift niemand mehr zu.
        chase = false;
        copy.hurry = n + 1;
        copy.retreat(PAUSE.tape * mercy);
        s.sub('SUB_77');
        sfx(s, 'tape_stop', id);
        ctx.completeness.erase(2);
        await s.until(() => ctx.services.get('audio').voiceBusy?.() !== true, 5);
        await s.say(tape.done);
        chase = n + 1 < TAPES.length;
      }
      chase = false;

      // Es steht direkt vor dem Spieler und findet kein Wort mehr.
      await s.until(blind, 6);
      const f = ctx.player.forward(), p = ctx.player.position;
      copy.put({ x: p.x + f.x * 0.95, z: p.z + f.z * 0.95 });
      s.cue(`prop.change:${COPY}`, { params: { color: 'paper', pose: 'greifen' } });
      await s.say('A4_ERA_07');
      await s.task(T('ZIEL_ERA_3'), () => s.until(() => !blind(), 20), { kind: 'do' });
      const eye = s.obj(COPY)?.getWorldPosition(new THREE.Vector3());
      if (eye) void ctx.player.lookAt(eye.setY(eye.y + 1.55), 0.35);
      shock(s, 'kopie_stumm', 0.7);
      await s.wait(1.5);
      await s.say('A4_ERA_08');
      await s.task(T('ZIEL_ERA_4'), () => s.hold(blind, 2.5, 25), { kind: 'do', sense: 'cover' });
      copy.hide();
      sfx(s, 'barefoot_circle');
      await s.until(() => !blind(), 8);
      await s.wait(0.6);
    });
  } finally {
    stop();
    copy.hide();
    ctx.flags.set(CAMERA_FREE, false);
    licht(true);
    s.cue('torch:on');
  }
  if (!caught) ctx.completeness.erase(3);
  await s.say('A4_ERA_09');
  s.next();
});
