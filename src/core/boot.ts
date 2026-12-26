/**
 * Boot flow phases (fallbacks; the UI/story threads may register the same ids to replace them):
 *   boot.title  -> ui.openMenu('title', { hasSave }) -> 'new' | 'continue'
 *   boot.optin  -> ui.openMenu('optin') -> 'live' | 'mic' | 'back'   (skipped if consent already given)
 *               -> ui.openMenu('micgate') -> 'ok' | 'back'   (no microphone, no game)
 *   then ctx.startGame(newGame) -> FIRST_STORY_PHASE or the saved checkpoint.
 */
import type { GameContext } from './context';

/** Fassung der Einwilligung. Erhöhen, sobald das Spiel mehr aufnimmt oder behält als bisher zugesagt. 2: Stimme bleibt beim Spielstand. */
export const CONSENT_TEXT = 2;

export const FIRST_STORY_PHASE = 'act1.start';

/** Choice from the title menu, read by boot.optin. */
let pendingNewGame = true;
export function setPendingNewGame(v: boolean): void { pendingNewGame = v; }

/**
 * Consent, microphone (mandatory) and camera (optional). false = the player went back, the game must not start.
 * The microphone page asks the browser, says what to do if it refuses and lets nobody through unheard.
 */
export async function runOptIn(ctx: GameContext): Promise<boolean> {
  const ui = ctx.services.get('ui');
  if (ctx.sensors.devMock) {
    ctx.sensors.setMode('mock');
    await ctx.services.get('audio').resume().catch(() => {});
    return true;
  }
  // Alte Spielstände aus dem Trockenlauf (ohne Mikrofon) werden neu gefragt.
  if (!ctx.settings.sensorConsent || ctx.settings.consentText < CONSENT_TEXT || ctx.settings.sensorMode === 'mock') {
    const choice = await ui.openMenu('optin');
    if (choice !== 'live' && choice !== 'mic') return false;
    ctx.save.updateSettings({ sensorConsent: true, consentText: CONSENT_TEXT, sensorMode: 'live', useCamera: choice === 'live' });
  }
  await ctx.services.get('audio').resume().catch(() => {});
  ctx.sensors.setMode('live');
  return (await ui.openMenu('micgate')) === 'ok';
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
      // Wird das Menü verdrängt, kommt keine Wahl zurück. Das darf nie als „Neues Spiel“ gelten: Es löscht den Spielstand.
      if (res !== 'continue' && res !== 'new') return;
      pendingNewGame = res === 'new';
      c.director.goto('boot.optin');
    },
  });
  ctx.director.register({
    id: 'boot.optin',
    act: 'boot',
    fallback: true,
    async enter(c) {
      if (await runOptIn(c)) c.startGame(pendingNewGame);
      else c.director.goto('boot.title');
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
