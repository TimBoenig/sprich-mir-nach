import { Raycaster } from 'three';

/** Auf dieser Ebene liegen Dinge, die ein Sammelmesh mitzeichnet (world/core/sammler.ts). Keine Kamera sieht sie, Strahlen müssen sie treffen. */
export const EBENE_GESAMMELT = 30;

/** Strahl zum Greifen und Zielen, der auch Gesammeltes trifft. */
export function greifStrahl(...args: ConstructorParameters<typeof Raycaster>): Raycaster {
  const r = new Raycaster(...args);
  r.layers.enable(EBENE_GESAMMELT);
  return r;
}
