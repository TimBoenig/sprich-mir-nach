/**
 * Spielwelt als Modul für den Kern (docs/architecture.md). Stellt den Dienst 'world' bereit,
 * baut das Studio Morgenrot und zeichnet mit dem Stil aus src/world/style.
 * Alles Weitere: docs/world.md.
 */
import type { Object3D, Scene } from 'three';
import { ladeFiguren } from './style/figur';
import { defineModule } from '@core/types';
import type { WorldStyle } from './core/styleBridge';
import { schattenrissShader, spaeteRequisiten } from './game/spaeter';
import { createWarmup } from './game/warmup';
import { createGameWorld, type FullStyle, type GameWorld } from './game/GameWorld';

type StyleModule = { createStyle(o: Record<string, unknown>): WorldStyle & { update(dt: number): void; render(target?: null, stage?: Scene | null): void; dispose?(): void; setReduceFlashing?(on: boolean): void; setBrightness?(value: number): void; setQuality?(q: string): void; setScale?(k: number): void; prepareFirst?(visible: () => Object3D[]): Promise<void>; prepareRest?(spaeter?: readonly Object3D[], fremd?: () => void): Promise<void>; readonly parallel?: boolean } };
// Der Stil gehört dem Grafik-Thread. Fehlt er, läuft die Welt mit einem schlichten Ersatz weiter.
const styles = import.meta.glob<StyleModule>('./style/index.ts', { eager: true });

let game: GameWorld | null = null;
let warmup: ReturnType<typeof createWarmup> | null = null;
let style: ReturnType<StyleModule['createStyle']> | undefined;

export default defineModule({
  id: 'world',
  priority: 20,
  init(ctx) {
    void ladeFiguren();
    const mod = Object.values(styles)[0];
    if (mod?.createStyle) {
      try {
        style = mod.createStyle({ renderer: ctx.render.renderer, scene: ctx.render.scene, camera: ctx.render.camera, reduceFlashing: ctx.settings.reduceFlashes, controlFov: false, quality: ctx.render.quality });
        const s = style;
        ctx.bus.on('graphics:quality', ({ level }) => s.setQuality?.(level));
        ctx.bus.on('graphics:scale', ({ scale }) => s.setScale?.(scale));
        s.setScale?.(ctx.render.sceneScale);
        s.setBrightness?.(ctx.settings.brightness);
        ctx.bus.on('settings:change', ({ settings }) => s.setBrightness?.(settings.brightness));
        ctx.render.prepare = async () => {
          game?.world.update(0); // der Startraum muss feststehen, sonst gälte das ganze Haus als sichtbar
          await Promise.all([s.prepareFirst?.(() => game?.world.inView() ?? []), warmup?.first()]);
        };
        ctx.render.prepareRest = async () => { const w = game?.world; await s.prepareRest?.(w ? spaeteRequisiten(w) : [], () => { if (w) schattenrissShader(w, ctx.render.renderer, ctx.render.camera); }); };
        ctx.render.parallel = s.parallel ?? false;
        ctx.render.setPipeline((dt) => {
          s.update(dt);
          if (ctx.render.stage) { s.render(null, ctx.render.stage); return; }
          const show = game?.world.cullRooms();
          try { s.render(); } finally { show?.(); }
        });
      } catch (e) { console.error('[world] Stil konnte nicht starten, einfache Darstellung', e); style = undefined; }
    }
    game = createGameWorld(ctx, style as FullStyle | undefined);
    warmup = createWarmup(game.world, ctx.render.renderer);
    ctx.services.provide('world', game.api);
    // Für Module, die Requisiten bewegen (src/dread): die Welt selbst und ihr Stil.
    ctx.services.provide('worldStage' as never, { world: game.world, style, warm: warmup.add } as never);
    if (ctx.debug) Object.assign(globalThis, { __world: game.world, __stage: game });
  },
  update(dt) { game?.update(dt); warmup?.update(); },
  dispose() { game?.dispose(); game = warmup = null; style?.dispose?.(); style = undefined; },
});

export { World, createWorld } from './World';
export type { WorldApi } from '@core/types';
