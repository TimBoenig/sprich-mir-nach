/**
 * Statistik-Modul: sammelt Zahlen über den Spieler (src/stats/tracker.ts) und liefert sie als Service 'stats'
 * für den Abspann. Wird mit dem Spielstand gespeichert (save.data.modules.stats), nur Zahlen.
 */
import { defineModule } from '@core';
import { StatsTracker, type StatsSnapshot } from './tracker';

export type { StatsSnapshot, StatsData } from './tracker';

export interface StatsApi { snapshot(): StatsSnapshot }

declare module '@core/types' {
  interface Services { stats: StatsApi }
}

let tracker = new StatsTracker();

export default defineModule({
  id: 'stats',
  priority: 70,
  init(ctx) {
    tracker = new StatsTracker(ctx.save.data.modules.stats);
    const sync = () => { ctx.save.data.modules.stats = tracker.data; };
    sync();

    // Neues Spiel: leer anfangen. Weiter: gespeicherten Stand laden.
    ctx.bus.on('game:start', ({ newGame }) => {
      if (newGame) tracker.reset(); else tracker = new StatsTracker(ctx.save.data.modules.stats);
      sync();
    });
    ctx.bus.on('sensor:blink', () => tracker.blink());
    ctx.bus.on('sensor:scream', ({ db }) => tracker.scream(db));
    ctx.bus.on('sensor:lost', ({ kind }) => tracker.lost(kind));
    ctx.bus.on('sensor:grimace', () => tracker.grimace());

    ctx.services.provide('stats', {
      snapshot(): StatsSnapshot {
        sync();
        return {
          ...tracker.data,
          playSec: ctx.save.data.stats.playTime,
          failures: ctx.save.data.stats.deaths,
          completeness: ctx.completeness.value,
          mock: ctx.sensors.mode === 'mock',
        };
      },
    });
  },
  update(dt, ctx) {
    // Nur im Spiel zählen, nicht im Titel oder im Abspann.
    const act = ctx.director.act;
    if (act === 'boot' || act === 'ending') return;
    tracker.tick(dt, { camera: ctx.sensors.camera, mic: ctx.sensors.mic });
  },
});
