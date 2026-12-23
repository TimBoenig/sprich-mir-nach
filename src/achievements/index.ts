/**
 * Erfolge (Achievements) im Stil von Steam. Docs: docs/achievements.md.
 * Service `achievements`: unlock(id), addStat(name), isUnlocked(id), list(), openOverview().
 * Ereignis `achievement:unlocked` für andere Bereiche (End-Statistik, Andenken).
 */
import { getLang } from '../i18n/lang';
import { DEMO } from '../platform/demo';
import { defineModule, type GameContext } from '@core';
import { detectBackend, localBackend } from './backend';
import { AchievementStore } from './store';
import { AchievementSystem, type AchievementApi } from './system';
import { AchievementView } from './view';

declare module '@core/types' {
  interface Services { achievements: AchievementApi }
}

export { ACHIEVEMENTS, steamName } from './defs';
export { steamworksExport } from './system';

export default defineModule({
  id: 'achievements',
  priority: 45,
  init(ctx: GameContext) {
    const sys = new AchievementSystem(ctx.bus, new AchievementStore(), DEMO ? localBackend : detectBackend());
    const view = new AchievementView(sys, () => getLang(), () => ctx.settings.reduceFlashes);
    const api: AchievementApi = {
      unlock: (id) => sys.unlock(id),
      isUnlocked: (id) => sys.isUnlocked(id),
      stat: (n) => sys.stat(n),
      addStat: (n, by) => sys.addStat(n, by),
      list: () => sys.list(),
      counts: () => sys.counts(),
      reset: () => sys.reset(),
      buildOverview: (back) => view.overview(back),
      openOverview: () => {
        const ui = ctx.services.get('ui');
        void ui.openMenu('achievements').then(() => {});
      },
    };
    ctx.services.provide('achievements', api);
    // Erfolge gehören zum ganzen Spiel: Die Demo zählt still mit und zeigt nichts an.
    if (!DEMO) ctx.bus.on('achievement:unlocked', ({ id }) => view.toast(id));
    sys.start();
  },
});
