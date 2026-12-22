/**
 * Schattenbilder: sechs verborgene Motive ab Akt 3, nur mit der Sofortbildkamera zu sehen. Freiwillig. Jedes löscht ein
 * wenig, alle sechs geben einen Erfolg. Betritt man einen Raum mit einem Motiv, knackt die Kamera.
 */
import type { GameContext } from '@core';
import type { Motif } from '../../photo';
import { Script } from '../script';
import { phaseIndex } from './order';
import { T } from './text';

export const SHADOWS: (Pick<Motif, 'obj' | 'y' | 'figure'> & { id: string; room: string })[] = [
  { id: '1', room: 'lichtstudio', obj: 'light.stool', y: 1.75, figure: { at: 1, side: 0, pose: 'sitzen' } },
  { id: '2', room: 'schneideraum', obj: 'cutting.chair', y: 1.5, figure: { at: 0.95, side: 0.5 } },
  { id: '3', room: 'sendesaal', obj: 'show.mic', y: 1.9, figure: { at: 1, side: 0.35, arms: 40 } },
  { id: '4', room: 'heizungskeller', obj: 'boiler.furnace', y: 1.3, figure: { at: 0.8, side: 0.5, arms: 70 } },
  { id: '5', room: 'schlafsaal', obj: 'dorm.bed0417', y: 1.2, figure: { at: 0.9, side: 0.4 } },
  { id: '6', room: 'archiv', obj: 'archive.chair', y: 1.8, figure: { at: 1.1, side: 0.45, arms: 30 } },
];
const FROM = 'act3.calls';
const ERASE = 2;

export function installShadows(ctx: GameContext): void {
  const list = (): string[] => String(ctx.flags.get('shadows', '') ?? '').split(',').filter(Boolean);
  let offs: (() => void)[] = [];
  const clear = (): void => { for (const o of offs) o(); offs = []; };

  ctx.bus.on('phase:change', ({ to }) => {
    clear();
    const i = phaseIndex(to), photo = ctx.services.tryGet('photo');
    if (i < phaseIndex(FROM) || !photo) return;
    for (const m of SHADOWS) {
      if (list().includes(m.id)) continue;
      const off = photo.add({
        id: `shadow.${m.id}`, obj: m.obj, y: m.y, figure: m.figure, size: 0.8, maxDist: 5, text: T(`A2_DUN_S${m.id}`).replace(/\\n/g, '\n'),
        onPhoto: () => {
          off();
          ctx.flags.set('shadows', [...list(), m.id].join(','));
          ctx.completeness.erase(ERASE);
          ctx.services.get('ui').notice(T('A2_DUN_SN', { n: list().length, max: SHADOWS.length }), 'info');
          if (list().length === SHADOWS.length) ctx.bus.emit('story:achievement', { id: 'ERF_24' });
        },
      });
      offs.push(off);
    }
  });
  ctx.bus.on('world:room', ({ room }) => {
    const cur = ctx.director.current;
    if (!cur || phaseIndex(cur) < phaseIndex(FROM) || !ctx.services.tryGet('photo')?.owned) return;
    if (!SHADOWS.some((m) => m.room === room && !list().includes(m.id))) return;
    void ctx.timers.wait(1.4, cur).then(() => {
      if (ctx.director.current !== cur) return;
      ctx.services.tryGet('audio')?.play('cam_blip', { bus: 'sfx', volume: 0.8 });
      new Script(ctx, cur).sub('SUB_79');
    }).catch(() => {});
  });
}
