import type { GameContext, HorrorApi } from '@core';
import { createFallbackHorror } from './fallback-horror';

let fallback: HorrorApi | null = null;
/** The real horror service if src/horror provides one, else the story's minimal fallback. */
export function horror(ctx: GameContext): HorrorApi {
  return ctx.services.tryGet('horror') ?? (fallback ??= createFallbackHorror(ctx));
}
