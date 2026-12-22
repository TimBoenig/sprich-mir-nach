/**
 * Die Uhr läuft (docs/story.md, Abschnitt 25): Seit dem Sendeschluss steht fest, wann das Andenken zugestellt wird, um sechs. Jeder
 * Abschnitt hat seine Uhrzeit. Wer berührt wird, verliert Minuten: Das Haus stellt die Uhr vor. Die Wanduhren zeigen dieselbe Zeit.
 * Zu spät kommt niemand, aber wer viel Zeit verloren hat, startet die letzte Flucht mit weniger Vorsprung.
 */
import type { GameContext } from '@core';
import type { PHASE_ORDER } from './order';
import { T } from './text';

type Phase = (typeof PHASE_ORDER)[number];
export const DEPARTURE = 6 * 60;
/** Verlorene Minuten je Berührung und höchstens. Auch damit bleibt am Ausgang Zeit übrig. */
export const LOSS = 6, MAX_LOST = 42;

/** Minuten nach Mitternacht beim Betreten, ohne Verluste. */
export const TIMES: Partial<Record<Phase, number>> = {
  'act3.tv': 40, 'act3.lures': 48, 'act3.cutting': 53, 'act3.mask': 65, 'act3.fakejuna': 80, 'act3.booth2': 86, 'act3.slides': 95, 'act3.show': 115,
  'act3.blindwalk': 130, 'act3.light': 138, 'act3.decoy': 146, 'act3.plan': 157, 'act3.regler': 160, 'act3.blackout': 162, 'act3.boiler': 177, 'act3.dorm': 196, 'act3.home': 212, 'act3.dontlook': 217, 'act3.reverse': 224,
  'act3.smilegate': 235, 'act3.meet': 240, 'act4.stairs': 243, 'act4.memory': 248, 'act4.archive': 256, 'act4.room': 268, 'act4.song': 276, 'act4.place': 279,
  'act4.echo': 285, 'act4.return': 293, 'act4.erase': 300, 'act4.corridor': 307, 'act4.margit': 310, 'act4.door': 313,
};

export const clockText = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.round(minutes) % 60).padStart(2, '0')}`;
export const lostMinutes = (ctx: GameContext): number => Number(ctx.flags.get('uhr_verloren', 0)) || 0;
/** 0 = keine Zeit verloren, 1 = so viel wie möglich. */
export const lateness = (ctx: GameContext): number => Math.min(1, lostMinutes(ctx) / MAX_LOST);

const WALL = ['empfang_uhr', 'tee_uhr', 'schlaf_uhr'];
function setWalls(ctx: GameContext, minutes: number): void {
  for (const id of WALL) {
    ctx.bus.emit('story:cue', { id: `prop.call:${id}`, data: { fn: 'setRunning', args: [false] } });
    ctx.bus.emit('story:cue', { id: `prop.call:${id}`, data: { fn: 'setTime', args: [Math.floor(minutes / 60), minutes % 60] } });
  }
}

/** Uhrzeit zeigen: nach dem Betreten eines Abschnitts und nach jedem Verlust. */
export function installClock(ctx: GameContext): void {
  let now: number | null = null;
  const told = (): boolean => ctx.flags.get('uhr') === true;
  const show = (jumped: boolean): void => {
    if (now === null) return;
    setWalls(ctx, now);
    ctx.services.get('ui').notice(T(jumped ? 'A3_UHR_U2' : 'A3_UHR_U1', { uhr: clockText(now) }), jumped ? 'warn' : 'system');
  };
  ctx.bus.on('phase:change', ({ to }) => {
    const base = to ? TIMES[to as Phase] : undefined;
    now = base === undefined ? null : base + lostMinutes(ctx);
    // Im falschen Morgen ist es sechs. Das stimmt dort so wenig wie alles andere.
    if (to === 'act4.morning') setWalls(ctx, DEPARTURE);
    if (told()) show(false);
  });
  ctx.bus.on('uhr:start' as never, (() => { ctx.flags.set('uhr', true); show(false); }) as never);
  ctx.bus.on('completeness:change', (e) => {
    if (e.kind !== 'give.reached' || !told() || now === null || lostMinutes(ctx) >= MAX_LOST) return;
    ctx.flags.set('uhr_verloren', Math.min(MAX_LOST, lostMinutes(ctx) + LOSS));
    now = (TIMES[ctx.director.current as Phase] ?? now) + lostMinutes(ctx);
    show(true);
  });
}
