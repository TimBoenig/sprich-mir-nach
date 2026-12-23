/**
 * act3.regler, „Der Regler“ (docs/story.md, Abschnitt 27): Auf dem Mischpult läuft der erste Satz des Spielers. Das Gerät zeigt, wie viel
 * Angst das Haus ihm in jedem Raum heimlich beigemischt hat (angst.ts), und fragt: Wie klingst du wirklich? Der Spieler stellt den
 * Schieber selbst. Falsch gibt es nicht, aber mit dem Wert, den er für sich hält, spricht das Haus von da an.
 */
import * as THREE from 'three';
import { scene } from '../script';
import { fearFor, fearLog, TOP } from './angst';
import { focus } from './fokus';
import { T } from './text';
import { clockText, TIMES } from './uhr';
import { around, move, sfx, shock, situation } from './util';

const DESK = 'regie_stimmregler', CLIP = 'S1';
/** Bis zu diesem Wert gilt die eigene Stimme als wiedererkannt. */
export const KNOWN = 12;
/** So schnell fährt der Schieber (Einheiten je Sekunde). */
const SPEED = 34;

/** Orte im Protokoll des Geräts. */
export const PLACES: Record<string, string> = {
  'act2.phone': 'A3_ANG_O1', 'act3.calls': 'A3_ANG_O1', 'act3.lures': 'A3_ANG_O2', 'act3.cutting': 'A3_ANG_O3', 'act3.mask': 'A3_ANG_O4',
  'act3.fakejuna': 'A3_ANG_O5', 'act3.show': 'A3_ANG_O6', 'act3.light': 'A3_ANG_O7',
};
/** Was das Gerät vorliest: höchstens vier Einträge, der letzte immer dabei. Ohne Protokoll (alter Spielstand) gelten drei feste Räume. */
export function readout(log: { phase: string; value: number }[]): { phase: string; value: number }[] {
  const known = log.filter((e) => PLACES[e.phase]), seen = new Set<string>();
  const list = known.filter((e) => !seen.has(PLACES[e.phase]) && seen.add(PLACES[e.phase]));
  const use = list.length >= 2 ? list : (['act3.calls', 'act3.mask', 'act3.show'] as const).map((phase) => ({ phase, value: fearFor(phase) }));
  return use.length <= 4 ? use : [use[0], use[Math.floor(use.length / 3)], use[Math.floor((use.length * 2) / 3)], use[use.length - 1]];
}

/** Lautstärkeverlauf für das Oszilloskop, 0 bis 1. */
export function outline(x: Float32Array, n = 48): number[] {
  const size = Math.max(1, Math.floor(x.length / n)), out: number[] = [];
  for (let i = 0; i < n; i++) { let m = 0; for (let k = i * size; k < Math.min(x.length, (i + 1) * size); k += 4) m = Math.max(m, Math.abs(x[k])); out.push(m); }
  const top = Math.max(...out, 1e-6);
  return out.map((v) => v / top);
}

export const regler = scene('act3.regler', 'act3', { spawn: 'control', next: 'act3.blackout', checkpoint: true, decay: 0.82 }, async (s) => {
  const { ctx } = s, clips = ctx.services.get('clips'), input = ctx.input;
  const text = (id: string, vars = {}): void => move(s, DESK, 'setText', T(id, vars).replace(/\\n/g, '\n'));
  let value = TOP, motor: number | null = null, playing = false, shape: number[] | null = null;
  const fader = s.every((dt) => {
    if (motor !== null) { const d = motor - value; value = Math.abs(d) < SPEED * 2 * dt ? motor : value + Math.sign(d) * SPEED * 2 * dt; }
    move(s, DESK, 'setFader', value);
  });
  const drive = async (to: number, seconds = 6): Promise<void> => { motor = to; sfx(s, 'drawer', DESK, 0.4); await s.until(() => value === to, seconds); motor = null; };
  /** Der Satz läuft in Schleife, jedes Mal mit dem Wert, bei dem der Schieber gerade steht. */
  const once = (volume = 0.9): number => {
    const buf = clips.getAudio(CLIP), secs = buf ? Math.min(6, buf.duration) : 1.7;
    shape ??= buf ? outline(buf.getChannelData(0)) : null;
    clips.play(CLIP, { effect: 'plain', volume, fear: Math.round(value) / 100, position: s.obj('control.fader')?.getWorldPosition(new THREE.Vector3()) });
    move(s, DESK, 'pulse', secs, shape ?? [0.2, 0.9, 0.5, 0.8, 0.3, 0.7, 0.9, 0.4]);
    return secs;
  };
  const loop = async (): Promise<void> => { playing = true; while (playing) await s.wait(once() + 0.45); };

  s.cue('room.lights:regie', { on: true });
  await s.wait(0.8);
  move(s, DESK, 'run', true);
  sfx(s, 'tape_play', DESK, 1);
  try {
    // Nach dem Laden eines Spielstands gibt es keine Aufnahmen mehr: Das Gerät holt sich den Satz noch einmal.
    if (ctx.sensors.mode === 'live' && !clips.hasAudio(CLIP)) {
      text('A3_ANG_D0');
      const line = T('A3_ANG_S'), hide = s.prompter(line);
      try { await s.takeVoice(CLIP, () => s.speech(0.4, 14, undefined, T('ZIEL_ANG_0', { satz: line }))); } finally { hide(); }
    }
    s.sub('SUB_88');
    once();
    await s.interact('control.fader', T('ZIEL_ANG_1P'), { fallbackWait: 1, goal: T('ZIEL_ANG_1') });
    const desk = s.obj('control.fader');
    let back: (() => void) | null = null;
    ctx.player.movementLocked = true;
    try {
      await situation(s, 'regler', async () => {
        if (desk) back = focus(s, desk.localToWorld(new THREE.Vector3(0, 0.36, 0.82)), desk.localToWorld(new THREE.Vector3(0, 0.25, 0)), 40);
        s.cue('room.lights:regie', { on: false });
        // Das Protokoll der Nacht: wo es abgespielt wurde und wie viel dazukam. Der Schieber fährt mit, der Satz klingt mit.
        text('A3_ANG_D1');
        await s.wait(2.6);
        value = 0;
        for (const e of readout(fearLog(ctx))) {
          text('A3_ANG_D2', { uhr: clockText(TIMES[e.phase as keyof typeof TIMES] ?? 20), ort: T(PLACES[e.phase]), n: e.value });
          sfx(s, 'printer', DESK, 0.7);
          await drive(e.value);
          await s.wait(once() + 0.5);
        }
        await drive(TOP);
        text('A3_ANG_D3', { n: TOP });
        await s.wait(3);
        // Wo bist du? Ohne Zahl, nur nach Gehör.
        text('A3_ANG_D4');
        void loop().catch(() => { /* Abschnitt verlassen */ });
        let moved = 0, chosen = false;
        const since = ctx.time.now;
        const steer = s.every((dt) => {
          const d = (input.isDown('forward') || input.padMove.y < -0.4 ? 1 : 0) - (input.isDown('back') || input.padMove.y > 0.4 ? 1 : 0);
          if (d) { value = Math.min(100, Math.max(0, value + d * SPEED * dt)); moved += dt; }
        });
        const ok = (): boolean => (chosen ||= (moved > 0.3 || ctx.time.now - since > 6) && input.wasPressed('interact'));
        const keys = input.device === 'pad' ? T('A3_ANG_PAD') : T('A3_ANG_TAST', { auf: input.label('forward'), ab: input.label('back') });
        try {
          await s.task(T('ZIEL_ANG_2', { tasten: keys, ok: input.label('interact') }), () => s.until(ok, 75), { kind: 'do', hint: T('ZIEL_ANG_2H') });
        } finally { steer(); playing = false; }
        const you = Math.round(value), known = you <= KNOWN;
        ctx.flags.set('angst_du', you);
        sfx(s, 'switch', DESK, 1);
        await s.wait(1.6);
        text('A3_ANG_D5', { n: you });
        await s.wait(3);
        await drive(0);
        s.sub('SUB_89');
        await s.wait(once(1) + 0.8);
        text(known ? 'A3_ANG_D6' : 'A3_ANG_D7', { n: you });
        if (known) { ctx.completeness.erase(4); ctx.services.get('ui').notice(T('A3_ANG_U1'), 'info'); }
        else ctx.services.get('ui').notice(T('A3_ANG_U2'), 'info');
        await s.wait(3.4);
        // Dann fährt der Schieber allein nach oben.
        text('A3_ANG_D8');
        motor = 100;
        for (let i = 0; i < 4; i++) { const secs = once(0.8 + i * 0.1); await s.wait(Math.max(0.35, secs * [0.9, 0.6, 0.4, 0.25][i])); }
        motor = null; value = 100;
        sfx(s, 'power_down');
        move(s, DESK, 'run', false);
        await s.wait(2.6);
        // Das Gerät ist aus. Die Stimme ist es nicht.
        s.sub('SUB_90');
        clips.play(CLIP, { effect: 'whisper', volume: 1, fear: 1, position: around(s, 180, 0.6) });
        await s.wait(1.1);
        shock(s, 'regler_hinter_dir', 0.6);
        await s.wait(1.4);
      });
      ctx.services.tryGet('mappe')?.note('ANGST');
    } finally {
      playing = false;
      (back as (() => void) | null)?.();
      ctx.player.movementLocked = false;
      s.cue('room.lights:regie', { on: true });
    }
    value = Number(ctx.flags.get('angst_du', TOP));
    move(s, DESK, 'setFader', value);
    text('A3_ANG_D9');
  } finally { fader(); }
  await s.reach('zone.hall', { fallbackWait: 1, goal: T('ZIEL_KOE_6') });
  s.next();
});
