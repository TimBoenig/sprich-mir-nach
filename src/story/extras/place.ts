/**
 * act4.place, „Dein Platz“ (Fassung 4): Neben Junas Zimmer ist eine Tür, die vorher nicht da war. Dahinter hat das Haus den Ort
 * nachgebaut, an dem der Spieler gerade sitzt: Schreibtisch, Bildschirm mit der echten Uhrzeit und jemand auf dem Stuhl, der den
 * Kopf bewegt wie er. Über dem Bildschirm zeigt eine Deckenkamera den Raum. Im Bild kommt etwas von hinten näher.
 * Regel: hinsehen und sich nicht umdrehen, im Spiel nicht und auf dem echten Stuhl nicht.
 *
 * Geht ohne Kamera (dann zählt nur die Maus). Es wird nichts aufgenommen, die Kopfdrehung ist ein Live-Wert.
 */
import * as THREE from 'three';
import { scene, type Script } from '../script';
import { recorded } from './forWhom';
import { T } from './text';
import { around, aside, move, sfx, shock, situation } from './util';

const ROOM = 'kulisse_0417';
const YOU = 'platz_du';
const BEHIND = 'platz_hinter';
const deg = THREE.MathUtils.radToDeg;
const clamp = THREE.MathUtils.clamp;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** So weit darf der Blick vom Monitor abweichen, bevor es als Umdrehen zählt (Spielfigur, echter Kopf). */
const TURN_VIEW = 75, TURN_HEAD = 40;
/** Abstand der Gestalt im Bild, Schritt für Schritt. */
const APPROACH = [2.4, 1.8, 1.3, 0.9, 0.55];

/** Gerät des Spielers: Uhrzeit und wie lange er schon hier ist, auf dem Bildschirm am Schreibtisch. */
function deskScreen(s: Script): () => void {
  let last = '';
  const show = (): void => {
    const d = new Date(), two = (n: number): string => String(n).padStart(2, '0');
    const text = T('A4_PLA_K', { uhr: `${two(d.getHours())}:${two(d.getMinutes())}`, min: Math.max(1, Math.round(performance.now() / 60000)) }).replaceAll(' · ', '\n');
    if (text !== last) { last = text; s.cue('prop.text:platz_bildschirm', { text }); }
  };
  const now = new Date();
  move(s, 'platz_uhr', 'setTime', now.getHours(), now.getMinutes());
  show();
  return s.every(show);
}

/** Die Figur auf dem Stuhl sitzt in dieselbe Richtung wie der Spieler und macht dessen Kopf nach. */
function mimic(s: Script): () => void {
  const cam = s.ctx.sensors.camera;
  return s.every(() => {
    const h = cam.faceVisible ? cam.head : { yaw: 0, pitch: 0, roll: 0 };
    move(s, YOU, 'setHead',
      clamp(deg(wrap(s.ctx.player.yaw) - h.yaw), -80, 80),
      clamp(deg(-h.pitch - s.ctx.player.pitch * 0.6), -35, 35),
      clamp(deg(h.roll), -35, 35));
  });
}

/** true, sobald sich der Spieler umgedreht hat: im Spiel weggedreht oder mit dem echten Kopf. */
function turnWatch(s: Script): (dt: number) => boolean {
  const cam = s.ctx.sensors.camera;
  let away = 0;
  return (dt) => {
    const head = cam.faceVisible && (cam.lookingAway || Math.abs(deg(cam.head.yaw)) > TURN_HEAD);
    away = head ? away + dt : 0;
    return Math.abs(deg(wrap(s.ctx.player.yaw))) > TURN_VIEW || away > 0.6;
  };
}

async function dontTurn(s: Script): Promise<boolean> {
  const { ctx } = s;
  const cam = ctx.sensors.camera, cctv = ctx.services.tryGet('cctv');
  // Erst zählen, wenn der Spieler wirklich auf den Monitor sieht
  await s.until(() => Math.abs(deg(wrap(ctx.player.yaw))) < 45, 20);
  const turnedNow = turnWatch(s);
  let turned = false;
  const stop = s.every((dt) => { turned ||= turnedNow(dt); });
  try {
    for (const [i, d] of APPROACH.entries()) {
      const blinks = cam.blinkCount;
      const since = ctx.time.now;
      // Mit jedem Blinzeln rückt es nach, sonst nach ein paar Sekunden
      await s.until(() => turned || (ctx.time.now - since > 2.6 && cam.blinkCount > blinks), 6.5);
      if (turned) return true;
      cctv?.intruder(d);
      sfx(s, i % 2 ? 'creak' : 'barefoot_step', around(s, 180, d + 0.4, 0.1), 0.9);
      if (i === 1) { sfx(s, 'knock', around(s, 160, 3), 0.8); aside(s, 'A4_PLA_06'); }
      if (i === 3) aside(s, 'A4_PLA_07');
      if (i === 4) {
        sfx(s, 'breath', around(s, 175, 0.5, 1.5), 1.2);
        const name = recorded(s) ? ctx.services.get('clips').getAudio('FUER') : null;
        await s.until(() => turned, 1.6);
        if (name && !turned) ctx.services.get('audio').playBuffer?.(name, { effect: 'whisper', position: around(s, 170, 0.4, 1.5) });
      }
    }
    await s.until(() => turned, 4.5);
    return turned;
  } finally { stop(); }
}

/** Umgedreht: Einen Augenblick lang steht es wirklich da. */
async function caughtLooking(s: Script): Promise<void> {
  const { ctx } = s;
  const at = around(s, 0, 1.1, 0);
  s.cue(`actor.place:${BEHIND}`, { room: ROOM, wx: at.x, wz: at.z, face: true, params: { color: 'paper' } });
  s.cue(`actor.arms:${BEHIND}`, { l: 40 });
  shock(s, 'platz_umgedreht', 1);
  ctx.completeness.give('give.looked', 8);
  await s.wait(0.55);
  s.cue(`room.lights:${ROOM}`, { on: false });
  s.cue(`actor.hide:${BEHIND}`);
  await s.wait(0.9);
  await s.say('A4_PLA_08');
}

/** Nicht umgedreht: Dann dreht es sich um. Nur der Kopf, und weiter, als ein Hals reicht. */
async function itTurns(s: Script): Promise<void> {
  await s.say('A4_PLA_09', { wait: false });
  await s.wait(1.4);
  const from = s.ctx.time.now;
  sfx(s, 'creak', 'place.desk', 1);
  await s.until(() => {
    const k = clamp((s.ctx.time.now - from) / 3.2, 0, 1);
    move(s, YOU, 'setHead', 172 * k * k * (3 - 2 * k), 0, 14 * k);
    return k >= 1;
  });
  await s.wait(1.1);
  shock(s, 'platz_dreht', 0.95);
  s.cue(`room.lights:${ROOM}`, { on: false });
  sfx(s, 'power_down');
  await s.wait(0.8);
}

export const place = scene('act4.place', 'act4', { spawn: 'juna', next: 'act4.return', checkpoint: true, decay: 0.92 }, async (s) => {
  const { ctx } = s;
  const cctv = ctx.services.tryGet('cctv');
  await s.say('A4_PLA_01');
  await s.say('A4_PLA_02');
  if (!s.obj('zone.place')) { s.next(); return; }
  s.cue(`actor.place:${YOU}`, { room: ROOM, x: 2.2, z: 1.24, rot: 180, params: { pose: 'sitzen', color: 'paper' } });
  const screens = deskScreen(s);
  const stopMimic = mimic(s);
  await s.reach('zone.place', { goal: T('A4_PLA_Z1') });
  await situation(s, 'platz', async () => {
    s.cue('door.lock:tuer_platz');
    sfx(s, 'door_close', around(s, 180, 1.2));
    s.cue('torch:off');
    try {
      await s.say('A4_PLA_03');
      await s.reach('zone.place.desk', { goal: T('A4_PLA_Z2') });
      await s.say('A4_PLA_04');
      ctx.player.movementLocked = true;
      cctv?.start({ monitor: 'platz_monitor', corner: [0.45, 0.4], label: T('A4_PLA_L') });
      s.cue('sfx:static_burst');
      await s.say('A4_PLA_05');
      const turned = await s.task(T('A4_PLA_Z3'), () => dontTurn(s), { kind: 'do', hint: T('A4_PLA_Z3H') });
      stopMimic();
      cctv?.intruder(null);
      if (turned) await caughtLooking(s); else await itTurns(s);
      // Licht wieder an: Der Stuhl ist leer. Im Bild fehlt jetzt auch der Spieler.
      s.cue(`actor.hide:${YOU}`);
      cctv?.empty();
      s.cue(`room.lights:${ROOM}`, { on: true });
      sfx(s, 'flicker');
      await s.wait(2.2);
    } finally {
      stopMimic(); screens();
      ctx.player.movementLocked = false;
      cctv?.stop();
      s.cue('torch:on');
    }
  });
  s.cue('door.unlock:tuer_platz');
  s.cue('door.open:tuer_platz');
  await s.say('A4_PLA_10');
  await s.reach('zone.archive', { fallbackWait: 1, goal: T('A4_PLA_Z4') });
  s.next();
});
