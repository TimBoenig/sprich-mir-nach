/**
 * Die falschen Türen (act3.lures): Wer der eigenen Stimme folgt, öffnet dem Falschen. Es steht nicht sofort vor ihm, sondern kommt
 * aus dem Dunkel des Raums auf die Tür zu. Wer sie rechtzeitig zudrückt (E), hört es von innen dagegen schlagen und ist davongekommen.
 * Weglaufen hilft auch. Wer stehen bleibt oder hineingeht, wird gefangen. Jede Tür gibt es nur einmal.
 */
import * as THREE from 'three';
import { rulesFor } from '@core';
import type { WorldStage } from '../../dread';
import { tr } from '../../i18n/lang';
import { horror } from '../horror';
import type { Script } from '../script';
import { merke, erinnert } from './anlauf';
import { aside, move, sfx, shock, situation } from './util';

/** `z`: Mitte der Tür in Raumkoordinaten, die Tür liegt bei x = 0. */
const FALSCH = {
  'lure.door1': { door: 'tuer_lager', room: 'rohlingslager', actor: 'lock_rohling_1', z: 6.2 },
  'lure.door2': { door: 'tuer_lichtstudio', room: 'lichtstudio', actor: 'lock_rohling_2', z: 3.1 },
} as const;
type Falsch = keyof typeof FALSCH;

/** Entfernung zur Tür beim Öffnen (m), Zeit bis zum Rahmen (s) und wie weit man weglaufen muss (m). */
export const KOMMT = { from: 3.1, seconds: 2.8, away: 3.4 };
/** Abstand zur Tür nach t Sekunden: erst zögert es, dann wird es immer schneller. */
export function naht(t: number, mercy = 1): number {
  const k = Math.min(1, Math.max(0, t / (KOMMT.seconds * mercy)));
  return KOMMT.from * (1 - k * k);
}

let zu = false;
/** Wahr, solange er eine falsche Tür zudrückt: Dann ruft niemand dazwischen. */
export const drueckt = (): boolean => zu;

export async function falscheTueren(s: Script): Promise<void> {
  const { ctx } = s, opened = new Set<Falsch>(erinnert<{ opened: Falsch[] }>(s)?.opened ?? []);
  if (!s.obj('zone.cutting')) { await s.wait(2); return; }
  const follow = {
    kind: 'go' as const, target: 'zone.cutting', rule: 'lures' as const,
    hint: tr('Die Türen, hinter denen du dich selbst hörst, sind falsch. Juna summt im Schneideraum.'),
  };
  const there = (): boolean => s.near('zone.cutting');
  for (let calls = 0; !there();) {
    let picked: Falsch | null = null;
    const offs = (Object.keys(FALSCH) as Falsch[]).filter((d) => !opened.has(d)).flatMap((d) => {
      const object = s.obj(d);
      return object ? [ctx.interaction.add({ id: `${s.phaseId}:${d}`, object, prompt: tr('Öffnen'), onInteract: () => { picked ??= d; } })] : [];
    });
    try {
      await s.task(tr('Geh in den Schneideraum. Hör nicht auf deine eigene Stimme'), () => s.until(() => !!picked || there(), calls ? 60 : 120), follow);
    } finally { for (const off of offs) off(); }
    if (picked) {
      opened.add(picked);
      merke(s, { opened: [...opened] });
      zu = true;
      const ok = await zudruecken(s, picked).finally(() => { zu = false; });
      if (!ok) return; // gefangen: Der Abschnitt beginnt neu, s ist nicht mehr am Leben
    } else if (!there()) {
      if (++calls > 3) return;
      s.cue('lure:right');
      await s.say('A3_LOC_04');
    }
  }
}

async function zudruecken(s: Script, which: Falsch): Promise<boolean> {
  const { ctx } = s, f = FALSCH[which], p = ctx.player.position;
  const world = (ctx.services.tryGet('worldStage') as WorldStage | undefined)?.world, door = world?.door(f.door);
  if (!door) { await s.wait(1); return true; }
  const mercy = rulesFor(ctx.settings.difficulty).mercy;
  let t = 0, step = 0;
  const put = (d: number, pose: string): void => {
    s.cue(`actor.place:${f.actor}`, { room: f.room, x: 0.45 + d, z: f.z, face: true, params: { solid: false } });
    move(s, f.actor, 'setPose', pose);
  };
  s.cue(`door.open:${which}`);
  put(KOMMT.from, 'schief');
  shock(s, 'lure_tuer', 0.5);
  aside(s, 'A3_LOC_05');
  const away = (): number => Math.hypot(p.x - door.center.x, p.z - door.center.z);
  /** Durch die Tür hindurch: Dann hilft kein Zudrücken mehr. */
  const inside = (): boolean => world?.roomAt(p.x, p.z) === f.room;
  const stop = s.every((dt) => {
    t += dt;
    const due = Math.floor((1 - naht(t, mercy) / KOMMT.from) * 6);
    if (due <= step) return;
    step = due;
    put(naht(t, mercy), step >= 4 ? 'greifen' : step % 2 ? 'schritt' : 'schritt2');
    sfx(s, 'barefoot_step', f.actor, 1 + step * 0.1);
  });
  let how: 'shut' | 'gone' | 'caught' = 'caught';
  try {
    await situation(s, 'tuer', () => s.task(tr('Mach die Tür wieder zu!'), () => s.until(() => {
      if (inside() || naht(t, mercy) <= 0) return true;
      // Die Tür schwingt weg, ihr Blatt ist dann schwer zu treffen: Es reicht, davor zu stehen und zu drücken.
      if (t > 0.35 && away() < 2.6 && (ctx.input.wasPressed('interact') || door.getState().angle === 0)) { how = 'shut'; return true; }
      if (away() > KOMMT.away) { how = 'gone'; return true; }
      return false;
    }), { kind: 'use', target: which, prompt: tr('Zudrücken'), rule: 'shut' }));
  } finally { stop(); }
  if (how === 'caught') {
    put(0, 'greifen');
    shock(s, 'lure_gefangen', 1);
    s.cue(`actor.hide:${f.actor}`);
    door.close({ force: true }); door.lock();
    const h = horror(ctx);
    if (h.blankReached) h.blankReached('lure'); else { ctx.completeness.give('give.reached', 12); ctx.respawn(); }
    return false;
  }
  await s.wait(0.06); // Der Tastendruck kann dieselbe Tür schon bedient haben. Danach gilt: zu.
  door.close({ slam: true, force: true });
  door.lock();
  await s.wait(0.35);
  s.cue(`actor.hide:${f.actor}`);
  // Es war schneller da, als man dachte.
  for (const wait of how === 'shut' ? [0.12, 0.4, 0.7] : [0.7]) {
    sfx(s, 'knock', door.center.clone().setY(p.y + 1.2) as THREE.Vector3, 1.5);
    door.rattle(0.4);
    await s.wait(wait);
  }
  return true;
}
