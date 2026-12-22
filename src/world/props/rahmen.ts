import * as THREE from 'three';
import { bilderrahmen, type Profil } from '../build/profile';
import { put, rbox } from '../build/shapes';
import type { PropBuild } from './registry';

/** Bilderrahmen für alles, was gerahmt an der Wand hängt. */
export const messing = (b: PropBuild): THREE.Material => b.m({ color: 'sun', roughness: 0.4, metalness: 0.55, grime: 1.2 } as never);
export const schwarz = (b: PropBuild): THREE.Material => b.m({ color: 'black', roughness: 0.5, grime: 0.6 } as never);

const HOLZRAHMEN: Profil = [[0.007, 0.012], [0.007, 0.018], [0.012, 0.026], [0.024, 0.034], [0.032, 0.03], [0.035, 0.022], [0.035, 0]];
const GOLDLIPPE: Profil = [[0, 0.008], [0, 0.015], [0.004, 0.017], [0.008, 0.013]];
const WECHSELRAHMEN: Profil = [[-0.004, 0.024], [-0.004, 0.032], [0.003, 0.035], [0.016, 0.033], [0.025, 0.026], [0.025, 0]];

/** Holzrahmen mit goldener Innenlippe, 3,5 cm breit. `w`, `h` sind die Außenmaße, der Grund liegt bei z = 0,009. */
export function gerahmt(b: PropBuild, parent: THREE.Object3D, w: number, h: number, holz: THREE.Material = b.m('wood')): void {
  put(parent, rbox(w - 0.02, h - 0.02, 0.008, schwarz(b), 0), 0, 0, 0.004);
  bilderrahmen(parent, w - 0.07, h - 0.07, HOLZRAHMEN, holz);
  bilderrahmen(parent, w - 0.07, h - 0.07, GOLDLIPPE, messing(b));
}
/** Schmaler Rahmen um ein Plakat oder Foto, dessen Bild bei etwa z = 0,027 liegt. `w`, `h` ist die Bildgröße. */
export function schmalGerahmt(parent: THREE.Object3D, w: number, h: number, mat: THREE.Material): void { bilderrahmen(parent, w, h, WECHSELRAHMEN, mat); }
