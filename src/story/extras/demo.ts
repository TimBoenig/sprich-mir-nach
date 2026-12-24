/**
 * Schluss der Demo (docs/demo.md). In der Teeküche dreht man sich zu Margit um, das Licht geht aus, sie steht vor einem, Schnitt.
 * Im Schwarzen gleicht das Haus die Stimme des Spielers mit der seiner Kopie ab. Dann das Haus bei Nacht: Der Spielname geht an,
 * und hinter der Glastür steht die Kopie. Nur vorhandene Aufnahmen, nichts davon verrät etwas aus Akt 3 oder 4.
 */
import * as THREE from 'three';
import type { PhaseDef } from '@core';
import type { Shot } from '../../kino';
import { DEMO_END, DEMO_LAST } from '../../platform/demo';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { glow } from './abspann';
import { Buehne, cues } from './buehne';
import { drive, prepareScores } from './enden';
import { createSign, type Sign } from './leuchtschrift';
import { PHASE_ORDER } from './order';
import { freeSpot, move, sfx, shock } from './util';

/** Was die Demo vom Spiel kennt: alles bis zum letzten Abschnitt, danach nur noch ihren Schluss. */
export function demoPhases(all: readonly PhaseDef[]): PhaseDef[] {
  const known = new Set<string>(PHASE_ORDER.slice(0, (PHASE_ORDER as readonly string[]).indexOf(DEMO_LAST) + 1));
  return [...all.filter((p) => known.has(p.id)), demoEnde];
}

/** Ersetzt den Rückzug aus der Teeküche: Man hat sie gerade angesehen, da geht das Licht noch einmal aus. */
export async function demoSchnitt(s: Script): Promise<void> {
  const { ctx } = s, p = ctx.player;
  await s.wait(1.3);
  s.cue('sfx:flicker'); s.cue('torch:off');
  move(s, 'margit', 'moment', null); // Eben hat sie noch ihr Gesicht gesucht. Im Dunkeln lässt sie los und greift nach dir.
  await s.wait(1.1);
  const soft = ctx.settings.softShocks;
  const at = freeSpot(s, p.forward().setY(0).normalize(), soft ? 1.6 : 0.95);
  s.cue('actor.place:margit', { room: 'teekueche', wx: at.x, wz: at.z, face: true, params: { wer: 'margit' } });
  move(s, 'margit', 'setPose', soft ? 'gerade' : 'packen', 0);
  move(s, 'margit', 'lookAt', p.position.x, p.position.z, 85);
  p.yaw = Math.atan2(p.position.x - at.x, p.position.z - at.z) + 0.11; // Sie steht schief: ihr Gesicht soll in den Lichtkegel
  p.pitch = -0.05;
  s.cue('torch:on');
  // Erst sehen, dann der Schlag: Er nimmt der Lampe das Licht (docs/grusellicht.md) und ist damit schon der Schnitt.
  await s.wait(0.5);
  shock(s, 'kueche_erreicht', 1);
  await s.wait(0.35);
  s.goto(DEMO_END);
}

/** Der Abgleich im Dunkeln. Ohne Aufnahme (Spiel neu geladen) bleibt es bei der Ansage. */
async function abgleich(s: Script): Promise<void> {
  const { ctx } = s;
  await s.wait(2.4);
  if (ctx.completeness.value >= 100) await s.say('EB_01');
  else {
    if (ctx.services.get('clips').hasAudio('NAME')) {
      await s.say('A2_ZWI_05');
      await s.clip('NAME');
      await s.say('A2_ZWI_06');
      await s.wait(0.5);
    }
    await s.say('A2_ZWI_07');
  }
}

/** Sekunden ab Beginn von mus_abspann. Die drei Wörter gehen auf 4, 5 und 6 an, der große Schlag ist bei 8. */
function shots(b: Buehne, sign: Sign, calm: boolean): Shot[] {
  const ICH = 'demo_ich';
  let from = 0;
  const list: Shot[] = [
    {
      seconds: 8, path: [[8.6, 1.1, 18.6], [6.9, 2.7, 15.6]], look: [[6.4, 4.0, 5.3], [6.4, 4.3, 5.3]], fov: [48, 42], ease: 'out', room: 'vorplatz', fadeIn: { seconds: 1.5 },
    },
    {
      seconds: 9, path: [[4.5, 1.7, 13.6], [4.1, 1.6, 8.8]], look: [[4, 1.55, 6], [4, 1.6, 5.4]], fov: [40, 28], shake: 0.4, ease: 'inOut', room: 'vorplatz',
      onStart: () => { b.put(ICH, 'empfang', 4, 5.2, 0, { color: 'paper' }); b.call(ICH, 'setPose', 'gerade'); },
      onFrame: cues([[4.6, () => b.call(ICH, 'setArms', 0, 105)], [6.6, () => b.call(ICH, 'setFace', 'offen')]]),
    },
    // Bleibt hinter der Tafel stehen: links Platz für sie, rechts der Name in voller Länge
    {
      seconds: 5, path: [[0.3, 2.1, 20.6], [0, 2.2, 21.4]], look: [[-1.2, 3.1, 5.3], [-1.7, 3.1, 5.3]], fov: 60, ease: 'out', room: 'vorplatz',
      onStart: () => { b.put(ICH, 'empfang', 4, 5.2, 0, { color: 'paper' }); },
    },
  ];
  return list.map((shot): Shot => {
    const begin = from, own = shot.onFrame, full = (): void => { for (let w = 0; w < sign.words; w++) sign.set(w, 1); };
    from += shot.seconds;
    return { ...shot, onFrame(t, u, dt) { own?.(t, u, dt); for (let w = 0; w < sign.words; w++) sign.set(w, glow(w, sign.words, begin + t, false, calm)); }, onEnd: full };
  });
}

export const demoEnde: PhaseDef = scene(DEMO_END, 'ending', { decay: 0.4 }, async (s) => {
  const { ctx } = s, kino = ctx.services.tryGet('kino');
  const b = new Buehne(ctx), sign = createSign(tr('SPRICH MIR NACH'));
  prepareScores(s, 'mus_abspann');
  ctx.completeness.frozen = true;
  ctx.input.enabled = false;
  s.cue('situation.on:film');
  let wahl: unknown;
  try {
    sfx(s, 'power_down');
    void kino?.play([{ seconds: 120, path: [0, 0, 1], look: [0, 0, 0], scene: new THREE.Scene() }], { skippable: false, hold: 'black' });
    await abgleich(s);
    kino?.stop(); // das Schwarz bleibt stehen
    await s.wait(0.8);
    b.cue('night.outside');
    b.cue('prop.show:bau_dachschrift', { on: false });
    b.door('glastuer', false); b.door('tuer_empfang', false); b.doorLabel('glastuer', false);
    b.light('empfang', true);
    ctx.render.scene.add(sign.group);
    await drive(s, 'mus_abspann', shots(b, sign, ctx.settings.reduceFlashes), { hold: 'last' });
    ctx.input.enabled = false;
    ctx.unlockPointer();
    wahl = await ctx.services.get('ui').openMenu('demoende', { completeness: ctx.completeness.value });
  } finally {
    kino?.release(0);
    (ctx.services.get('audio') as { stopScore?(fade?: number): void }).stopScore?.(0.5);
    sign.dispose(); b.strike(); b.doorLabel('glastuer', true); b.cue('prop.show:bau_dachschrift', { on: true });
    move(s, 'margit', 'releaseHead'); s.cue('actor.hide:margit');
    s.cue('situation.off:film');
    ctx.completeness.frozen = false;
    ctx.input.enabled = true;
  }
  // Wird die Tafel verdrängt, kommt keine Wahl zurück: dann ins Hauptmenü.
  if (wahl === 'again') ctx.startGame(true); else ctx.director.goto('boot.title');
});
