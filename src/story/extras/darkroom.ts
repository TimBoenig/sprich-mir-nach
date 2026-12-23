/**
 * act2.darkroom: Dunkelkammer (docs/story.md, Abschnitt 22). Das sechste Geräusch hat jemand gemacht, den man nicht sieht.
 * Mit Margits Sofortbildkamera (src/photo) vier Zahlen finden, das Schloss öffnen, ein einziges Bild fixieren.
 * Flag `fixed` ('juna' | 'margit' | 'du') wirkt bis in die Enden: act4.ts, margit.ts, endings.ts.
 */
import type { PhaseDef } from '@core';
import type { Motif } from '../../photo';
import { makeCode } from '../../photo/frame';
import { tr } from '../../i18n/lang';
import { scene, type Script } from '../script';
import { T } from './text';
import { around, move, sfx, shock, situation } from './util';

/** Die vier Orte von Margits Zettel, in der Reihenfolge der Zahlen. */
export const PLACES: { id: string; obj: string; y: number }[] = [
  { id: 'dark.1', obj: 'foley.door', y: 1.3 },
  { id: 'dark.2', obj: 'waiting.aquarium', y: 1.5 },
  { id: 'dark.3', obj: 'kitchen.calendar', y: 0 },
  { id: 'dark.4', obj: 'reception.phone', y: 0.2 },
];
/** Wie nah die Gestalt auf dem ersten bis vierten Bild steht (Anteil des Wegs vom Motiv zum Spieler, Versatz zur Seite). */
export const CLOSER: { at: number; side: number; arms?: number }[] = [{ at: 0.9, side: 0.75 }, { at: 0.7, side: 0.6 }, { at: 0.5, side: 0.45 }, { at: 0.36, side: 0.28, arms: 60 }];

const CHOICES = { juna: ['dark.photo_juna', 'A2_DUN_P1', 'A2_DUN_11J'], margit: ['dark.photo_margit', 'A2_DUN_P2', 'A2_DUN_11M'], du: ['dark.photo_du', 'A2_DUN_P3', 'A2_DUN_11D'] } as const;
export type Fixed = keyof typeof CHOICES;
const KEYS = Object.keys(CHOICES) as Fixed[];

const ROCKS = 6;
/** Zählt langsame Wechsel von links nach rechts. Schneller als `minGap` Sekunden reißt es und zählt nicht. */
export class Rocking {
  count = 0;
  private side = 0;
  private since = 1;
  constructor(private minGap = 0.45) {}
  /** tilt: -1 links bis 1 rechts. true, wenn ein Wechsel gezählt wurde. */
  update(tilt: number, dt: number): boolean {
    this.since += dt;
    const side = tilt > 0.5 ? 1 : tilt < -0.5 ? -1 : 0;
    if (!side || side === this.side) return false;
    const ok = this.since >= this.minGap;
    this.side = side; this.since = 0;
    if (ok) this.count++;
    return ok;
  }
}

async function rock(s: Script): Promise<void> {
  const { ctx } = s, cam = ctx.sensors.camera, input = ctx.input, r = new Rocking();
  const side = (a: 'left' | 'right'): string => (input.device === 'pad' ? tr('Stick {dir}', { dir: a === 'left' ? '←' : '→' }) : input.label(a));
  const text = (): string => T('ZIEL_DUN_8', { n: r.count, links: side('left'), rechts: side('right') });
  let g = s.goal(text(), { kind: 'do' });
  const stop = s.every((dt) => {
    const keys = (input.isDown('right') || input.padMove.x > 0.5 ? 1 : 0) - (input.isDown('left') || input.padMove.x < -0.5 ? 1 : 0);
    // rund acht Grad Neigung reichen
    const tilt = keys || (cam.faceVisible ? Math.max(-1, Math.min(1, cam.head.roll / 0.28)) : 0);
    move(s, 'dark.tray', 'rock', tilt);
    if (r.update(tilt, dt)) { sfx(s, 'drip', 'dark.tray', 0.7); g = s.goal(text(), { kind: 'do' }); }
  });
  ctx.player.movementLocked = true;
  try { await s.until(() => r.count >= ROCKS, 60); } finally { stop(); ctx.player.movementLocked = false; s.clearGoal(g); move(s, 'dark.tray', 'rock', 0); }
}

export const darkroom: PhaseDef = scene('act2.darkroom', 'act2', { spawn: 'darkroom', next: 'act2.phone', checkpoint: true, decay: 0.68 }, async (s) => {
  const { ctx } = s, photo = ctx.services.get('photo'), mappe = ctx.services.tryGet('mappe');
  const world = !!s.obj('dark.lock');
  const offs: (() => void)[] = [];
  const add = (m: Motif): void => { offs.push(photo.add(m)); };
  ctx.bus.once('phase:change', () => { for (const o of offs) o(); });

  await s.lead(photo.owned ? 'dark.lock' : 'dark.camera', T(photo.owned ? 'ZIEL_DUN_L' : 'ZIEL_DUN_1'), () => s.say('A2_DUN_01'), { kind: 'use' });
  if (!photo.owned) {
    await s.interact('dark.camera', T('ZIEL_DUN_1'), { goal: T('ZIEL_DUN_1'), fallbackWait: 1 });
    sfx(s, 'pickup');
    photo.give();
  }
  s.cue('prop.show:dark.camera', { on: false });
  // „Neben den Plakaten ist eine Tür“: Wer die Kamera hat, darf schon hingehen.
  await s.lead('dark.lock', T('ZIEL_DUN_L'), () => s.say('A2_DUN_02'), { soft: true });

  if (world) {
    // Erstes Bild: am Schloss, ohne Rätsel. Lernt Sucher, Nadel und Auslöser.
    let first = false;
    add({ id: 'dark.0', obj: 'dark.lock', y: 0.15, size: 0.75, text: T('A2_DUN_T0').replace(/\\n/g, '\n'), onPhoto: () => { first = true; } });
    await s.say('A2_DUN_03');
    await s.task(T('ZIEL_DUN_2', { taste: ctx.input.label('photo'), foto: ctx.input.label('interact') }), () => s.until(() => first), { kind: 'do', target: 'dark.lock', hint: T('ZIEL_DUN_2H') });
    offs.pop()!();
    await s.wait(2.6); // das Bild entwickelt sich
    shock(s, 'foto_erstes', 0.35);
    await s.say('A2_DUN_04');
    await s.say('A2_DUN_05');

    // Vier Zahlen. Wer das Schloss schon vorher probiert, darf das.
    const code = makeCode(), found = new Set<string>(), figures: Motif[] = [];
    ctx.flags.set('dark_code', code); ctx.flags.set('dark_found', '');
    PLACES.forEach((p, i) => {
      const m: Motif = { id: p.id, obj: p.obj, y: p.y, text: code[i], size: 0.62, caption: `${i + 1}.`, slot: i, figure: { ...CLOSER[0] }, onPhoto: () => {
        found.add(p.id);
        ctx.flags.set('dark_found', [...found].join(','));
      } };
      add(m);
      figures.push(m);
    });
    let open = false, wrong = 0;
    const tryLock = async (): Promise<void> => {
      if (open) return;
      const ok = await photo.lock(code, PLACES.map((p) => p.id), () => {
        sfx(s, 'task_fail');
        if (++wrong === 1) ctx.completeness.give('give.noise', 1);
      });
      if (!ok) return;
      open = true;
      sfx(s, 'keys', 'dark.lock');
      move(s, 'dark.lock', 'setOpen', true);
      s.cue('door.open:tuer_dunkel');
    };
    s.offer('dark.lock', T('ZIEL_DUN_5'), () => { void tryLock().catch(() => {}); }, false);

    if (s.obj('dark.note') && !mappe?.hasFund('19')) {
      await s.interact('dark.note', T('MAPPE_10'), { goal: T('ZIEL_DUN_3') });
      await mappe?.showDoc(T('FUND_19_T'), T('FUND_19_D'));
      s.check();
      mappe?.fund('19');
    }
    s.offer('dark.note', T('MAPPE_10'), () => { void mappe?.showDoc(T('FUND_19_T'), T('FUND_19_D')); }, false);

    await situation(s, 'dunkelkammer', async () => {
      for (let n = 0; n < PLACES.length && !open; n++) {
        for (const m of figures) m.figure = { ...CLOSER[n] };
        const next = PLACES.findIndex((p) => !found.has(p.id));
        if (next < 0) break;
        await s.task(T('ZIEL_DUN_4', { n, offen: PLACES.flatMap((p, i) => (found.has(p.id) ? [] : [tr('„{q}“', { q: T(`ZIEL_DUN_O${i + 1}`) })])).join(' · ') }), () => s.until(() => found.size > n || open), { kind: 'do', hint: T(`ZIEL_DUN_4H${next + 1}`) });
        if (open) break;
        await s.wait(2.6);
        if (n >= 2) shock(s, `foto_${n}`, 0.3 + n * 0.12);
        await s.say(`A2_DUN_F${Math.min(PLACES.length, n + 1)}`);
      }
      if (!open) {
        const goal = s.goal(T('ZIEL_DUN_5'), { kind: 'use', target: 'dark.lock' });
        let told = false;
        while (!open) { await s.until(() => open || (wrong > 0 && !told && !ctx.time.paused)); if (!open) { told = true; await s.say('A2_DUN_06'); } }
        s.clearGoal(goal);
      }
    });
    while (offs.length) offs.pop()!();
  }

  await s.reach('zone.dunkelkammer', { fallbackWait: 1, goal: T('ZIEL_DUN_6') });
  const smile = ctx.settings.streamerMode ? null : ctx.services.get('clips').getImage('FOTO_LAECHELN');
  if (smile) move(s, 'dark.photo_du', 'setPicture', smile);
  await s.say('A2_DUN_07');
  await s.say('A2_DUN_08');
  void s.say('A2_DUN_09', { wait: false }).catch(() => {});

  // Die Wahl. Ein Bild bleibt.
  let pick: Fixed | null = world ? null : 'juna';
  for (const k of KEYS) s.offer(CHOICES[k][0], T(CHOICES[k][1]), () => { pick ??= k; }, true);
  await s.task(T('ZIEL_DUN_7'), () => s.until(() => pick !== null), { kind: 'do', hint: T('ZIEL_DUN_7H') });
  const chosen = pick as unknown as Fixed;
  sfx(s, 'pickup');
  s.cue(`prop.show:${CHOICES[chosen][0]}`, { on: false });
  move(s, 'dark.tray', 'setPhoto', true);
  move(s, 'dunkel_abzug', 'fertig');
  await s.say('A2_DUN_10');
  await rock(s);
  ctx.flags.set('fixed', chosen);
  move(s, 'dark.tray', 'setPhoto', false);
  for (const k of KEYS) if (k !== chosen) move(s, CHOICES[k][0], 'blacken');
  if (chosen === 'du') ctx.completeness.erase(8);
  await s.wait(1.6);
  await s.say(CHOICES[chosen][2]);
  await s.wait(1.2);

  // Die Kamera löst von selbst aus.
  s.sub('SUB_80');
  photo.self();
  // Der große Abzug hinter ihm ist danach leer, eine nasse Spur führt zur Tür
  move(s, 'dunkel_abzug', 'leer', true);
  await s.wait(3);
  shock(s, 'foto_selbst', 0.7);
  sfx(s, 'breath', around(s, 180, 0.7));
  sfx(s, 'drip', 'dunkel_abzug', 1);
  await s.say('A2_DUN_12');
  await s.lead('zone.reception', T('ZIEL_FOL_7'), () => s.say('A2_DUN_13'));
  s.next();
});
