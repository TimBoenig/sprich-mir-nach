/**
 * Boot flow phases (fallbacks; the UI/story threads may register the same ids to replace them):
 *   boot.title  -> ui.openMenu('title', { hasSave }) -> 'new' | 'continue'
 *   boot.optin  -> ui.openMenu('optin') -> 'live' | 'mock'   (skipped if consent already given)
 *   then ctx.startGame(newGame) -> FIRST_STORY_PHASE or the saved checkpoint.
 */
import type { GameContext } from './context';
import { tr } from '../i18n/lang';

export const FIRST_STORY_PHASE = 'act1.start';

/** Choice from the title menu, read by boot.optin. */
let pendingNewGame = true;
export function setPendingNewGame(v: boolean): void { pendingNewGame = v; }

export async function runOptIn(ctx: GameContext): Promise<void> {
  const ui = ctx.services.get('ui');
  const choice = ctx.settings.sensorConsent ? ctx.settings.sensorMode : await ui.openMenu('optin');
  const mode = choice === 'live' ? 'live' : 'mock';
  ctx.save.updateSettings({ sensorConsent: true, sensorMode: mode });
  await ctx.services.get('audio').resume().catch(() => {});
  if (mode === 'live') {
    ctx.sensors.setMode('live');
    const ok = await ctx.sensors.startLive();
    if (!ok.camera && !ok.mic && (ctx.sensors.cameraSource || ctx.sensors.micSource)) {
      ui.notice(tr('Kamera/Mikrofon nicht verfügbar – Tastatur-Ersatz aktiv.'), 'warn');
      ctx.sensors.setMode('mock');
    } else if (!ctx.sensors.cameraSource && !ctx.sensors.micSource) {
      ctx.sensors.setMode('mock');
    }
  } else {
    ctx.sensors.setMode('mock');
  }
}

export function registerBootPhases(ctx: GameContext): void {
  ctx.director.register({
    id: 'boot.title',
    act: 'boot',
    fallback: true,
    async enter(c) {
      c.input.enabled = false;
      c.unlockPointer();
      const res = await c.services.get('ui').openMenu('title', { hasSave: c.save.hasSave() && !!c.save.data.checkpoint });
      pendingNewGame = res !== 'continue';
      c.director.goto('boot.optin');
    },
  });
  ctx.director.register({
    id: 'boot.optin',
    act: 'boot',
    fallback: true,
    async enter(c) {
      await runOptIn(c);
      c.startGame(pendingNewGame);
    },
  });
  // Placeholder story phase so the game runs before the story thread lands.
  ctx.director.register({
    id: FIRST_STORY_PHASE,
    act: 'act1',
    fallback: true,
    checkpoint: true,
    enter(c) {
      c.services.get('ui').subtitle('Platzhalter: Akt 1 beginnt hier. (Story-Modul fehlt noch)', { duration: 5 });
    },
  });
}
