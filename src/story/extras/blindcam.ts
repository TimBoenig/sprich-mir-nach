/** Hand vor der Kamera (act4.erase). Eigene Datei, damit die Einstiegshilfe dieselbe Prüfung benutzt. */
import type { GameContext } from '@core';

/** Solange dieses Flag gesetzt ist, wertet das Haus eine verdeckte Kamera nicht als Schummeln. */
export const CAMERA_FREE = 'camera_free';

/** Sieht die Kamera den Spieler nicht? Ohne Kamera zählt auch die Taste für geschlossene Augen. */
export function cameraBlind(ctx: GameContext): boolean {
  const { camera: cam, cameraLive } = ctx.sensors;
  return cam.covered || !cam.faceVisible || (!cameraLive && cam.eyesClosed);
}
