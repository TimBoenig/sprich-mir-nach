/** Der Blitz im Lichtstudio: Schalen, Blende und Leuchtwand (src/world/props/lichtstudio.ts). Wer im Licht steht, dessen Schatten bleibt. */
import type * as THREE from 'three';
import type { Steher } from '../../world/build/schattenriss';
import type { Script } from '../script';
import { move, sfx } from './util';

/** Schalen und Blende. */
export function schalen(s: Script): void {
  for (const id of ['studio_blitz_l', 'studio_blitz_r']) move(s, id, 'blitz', s.ctx.settings.reduceFlashes ? 0.35 : 1);
  move(s, 'light.camera', 'blitz');
}
/** Neuer Schattenriss auf der Leuchtwand: von diesen Dingen im Raum und von Leuten, die gar nicht da sind. */
export function schattenBleiben(s: Script, objekte: (THREE.Object3D | null | undefined)[] = [], leute: Steher[] = []): void {
  move(s, 'studio_wand', 'blitz', s.ctx.render?.renderer ?? null, objekte.filter((o) => !!o), leute);
}
export function studioblitz(s: Script, objekte: (THREE.Object3D | null | undefined)[] = [], leute: Steher[] = []): void {
  sfx(s, 'camera_flash', 'light.camera', 1);
  schalen(s);
  schattenBleiben(s, objekte, leute);
}
