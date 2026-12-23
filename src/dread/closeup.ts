/**
 * Die Gestalt in den Augen-zu-Situationen (Blind-Phase, Inventur).
 *
 * Hier kommt die „Blinde Kuh“ (docs/figuren.md): Fremde Hände halten ihr das Gesicht zu, beim Schreck lassen sie los.
 * Solange der Spieler die Augen zu hat, geht sie dort um ihn herum, wo er die Schritte hört: `horror:event`
 * `entity` mit der ID `<situation>_unseen`. Er sieht sie nie, wer zuschaut schon. Öffnet er zu früh
 * (`lunge`), steht sie einen Moment lang direkt vor seinem Gesicht und ist dann mit einem Bandriss weg.
 */
import type { GameContext } from '@core';
import type { WorldStage } from './index';

const ID = 'nah_gestalt';
const LUNGE_S = 0.9;
const rad = Math.PI / 180;
type Api = Record<string, ((...a: unknown[]) => unknown) | undefined>;
interface EntityEvent { type: string; id: string; action: string; state?: string; progress?: number; angle?: number; distance?: number }

export function attachCloseup(ctx: GameContext, stage: () => WorldStage | null): { update(dt: number): void; dispose(): void } {
  let roomId: string | null = null;
  let left = 0; // Restzeit des Schreckmoments
  let blind = false;

  const hide = (): void => { left = 0; if (roomId) stage()?.world.changeProp(ID, { hidden: true }, 'now'); };
  const place = (angle: number, distance: number, arms: number): void => {
    const s = stage(), r = s?.world.currentRoom ? s.world.room(s.world.currentRoom) : null;
    if (!s || !r) return;
    const p = ctx.player.position, a = ctx.player.yaw - angle * rad, d = r.def;
    const x = Math.min(d.w - 0.4, Math.max(0.4, p.x - Math.sin(a) * distance - d.x));
    const z = Math.min(d.d - 0.4, Math.max(0.4, p.z - Math.cos(a) * distance - d.z));
    const rot = Math.atan2(p.x - d.x - x, p.z - d.z - z) / rad;
    if (roomId !== r.id || !r.extraProps.some((q) => q.id === ID)) {
      s.world.removeProp(ID);
      s.world.spawnProp(r.id, { id: ID, type: 'rohling', x, z, rot, params: { solid: false, wer: 'blindekuh' } });
      roomId = r.id;
    } else s.world.changeProp(ID, { x, z, rot, hidden: false }, 'now');
    const api = s.world.prop(ID)?.api as unknown as Api | undefined;
    api?.lookAt?.(p.x, p.z, 85);
    api?.setPose?.(arms > 0 ? 'packen' : null);
    api?.setFace?.(null);
  };

  const off = ctx.bus.on('horror:event' as never, ((e: EntityEvent) => {
    if (e.type === 'mechanic' && (e.id === 'blind_phase' || e.id === 'inventory')) { blind = e.state === 'started'; if (!blind) hide(); return; }
    if (e.type !== 'entity' || !blind) return;
    if (e.id.endsWith('_unseen')) {
      if (e.action === 'despawn') { if (left <= 0) hide(); }
      else { left = 0; place(e.angle ?? 150, e.distance ?? 4.5, (e.progress ?? 0) >= 1 ? 55 : 0); }
    } else if (e.action === 'lunge') {
      place(0, ctx.settings.softShocks ? 1.8 : 0.72, ctx.settings.softShocks ? 0 : 75);
      if (!ctx.settings.softShocks) (stage()?.world.prop(ID)?.api as unknown as Api | undefined)?.setFace?.('schrei');
      left = LUNGE_S;
      const audio = ctx.services.tryGet('audio') as unknown as { shock?(k: string, o?: object): Promise<void> } | null;
      if (!ctx.settings.softShocks) void audio?.shock?.('hit', { intensity: 0.85, gap: 0 });
    }
  }) as never);
  const offPhase = ctx.bus.on('phase:change', () => { blind = false; hide(); });

  return {
    update(dt) {
      if (left <= 0) return;
      left -= dt;
      if (left <= 0) { hide(); stage()?.style?.fx?.glitch(ctx.settings.softShocks ? 0.2 : 0.6, 0.18); }
    },
    dispose() { off(); offPhase(); hide(); },
  };
}
