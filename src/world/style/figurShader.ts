import { ShaderChunk } from 'three';

/**
 * Oberfläche der Figuren: Ein Material für Haut, Augen, Haar und Stoff zugleich.
 * Der Alphakanal der Bilder aus `tools/figur/malen.py` sagt, wie stumpf eine Stelle ist: unter 0,25 ist ein Loch,
 * bis 0,62 Haar (so läuft kein Haarrand durch die Haut), 0,70 das nasse Auge, um 0,82 Haut, 1 Stoff. Haut lässt Licht durch: Am Rand des Schattens wird sie rot statt grau.
 */
export const FIGUR_LOCH = 0.25;

const DIREKT = 'vec3 irradiance = dotNL * directLight.color;';
const PHYSIK = ShaderChunk.lights_physical_pars_fragment.replace(
  DIREKT,
  `vec3 sbWrap = vec3(0.34, 0.13, 0.08) * sbHaut;
  vec3 irradiance = clamp((dot(geometryNormal, directLight.direction) + sbWrap) / (1.0 + sbWrap), 0.0, 1.0) * directLight.color;`,
);

export function figurShader(shader: { fragmentShader: string }): void {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nfloat sbHaut = 0.0;\nfloat sbStumpf = 1.0;')
    .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
sbStumpf = diffuseColor.a < 0.64 ? 0.86 : clamp((diffuseColor.a - 0.68) / 0.32, 0.0, 1.0);
sbHaut = smoothstep(0.042, 0.026, abs(diffuseColor.a - 0.83));
if (!gl_FrontFacing && diffuseColor.a > 0.64) discard; // nur Haarkarten haben zwei Seiten, sonst sähe man in Nase und Ärmel hinein
diffuseColor.a = 1.0;`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= mix(0.12, 1.1, sbStumpf);')
    .replace('#include <lights_physical_pars_fragment>', PHYSIK);
}

/** Durchscheinende Haut über einer Figur (Webcam-Gesicht, game/mirrorFace.ts): beleuchtet wie sie, aber der Alphakanal ist wirklich Durchsichtigkeit. */
export function hautShader(shader: { fragmentShader: string }): void {
  figurShader(shader);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <alphatest_fragment>', 'float sbDurch = diffuseColor.a;\ndiffuseColor.a = 0.83;')
    .replace('diffuseColor.a = 1.0;', 'diffuseColor.a = sbDurch;');
}
