import { ShaderChunk } from 'three';

/**
 * Oberfläche der Figuren: Ein Material für Haut, Augen, Haar und Stoff zugleich.
 * Der Alphakanal der Bilder aus `tools/figur/malen.py` sagt, wie stumpf eine Stelle ist: unter 0,25 ist ein Loch,
 * bis 0,62 Haar (so läuft kein Haarrand durch die Haut), 0,66 das starrende Auge der Kopie, 0,70 das nasse Auge, um 0,82 Haut, 1 Stoff. Haut lässt Licht durch: Am Rand des Schattens wird sie rot statt grau.
 */
export const FIGUR_LOCH = 0.25;

/**
 * Figuren stehen nachts nie voll im Licht: Das Taschenlicht kommt für sie von rechts unten aus der Hand und lässt die andere Gesichtshälfte
 * schwarz. Ab vier Metern bleibt vor der hellen Wand fast nur der Umriss, erst aus der Nähe erkennt man sie. `sbFackel` ist der Abstand zur
 * Taschenlampe (materials.ts, LIGHTS_PARS) und gilt nur für diese eine Lampe. Hauslicht, Sonne und Kamerablitz zeigen sie ganz.
 * Nur die Augen der Kopie werfen das Taschenlicht zurück wie die eines Tiers: Ihr Blick steht noch, wenn das Gesicht im Dunkeln liegt.
 */
const SCHEU = `float sbHaus = sbFackel > 0.0 ? 0.0 : 1.0;
  if (sbFackel > 0.0) {
    float sbNah = 1.0 - smoothstep(1.3, 4.2, sbFackel);
    directLight.direction = normalize(directLight.direction + vec3(1.15, -0.5, -0.25) * uSbScheu * mix(1.0, 0.7, sbNah) * (1.0 - sbAuge));
    directLight.color *= mix(1.0, mix(0.16, 0.62, sbNah), uSbScheu * (1.0 - sbAuge)) * (1.0 + mix(0.5, 0.2, sbNah) * sbAuge);
    sbFackel = 0.0;
  }`;
const DIREKT = 'vec3 irradiance = dotNL * directLight.color;';
const PHYSIK = ShaderChunk.lights_physical_pars_fragment.replace(
  'void RE_Direct_Physical( const in IncidentLight directLight', 'void RE_Direct_Physical( in IncidentLight directLight',
).replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', `${SCHEU}
  float dotNL = saturate( dot( geometryNormal, directLight.direction ) );`).replace(
  DIREKT,
  // Rot wird der Schattenrand nur bei schwachem Licht. Unter einer hellen Deckenlampe wäre sonst das ganze Gesicht eine rote Maske, und was ihr nahe kommt, weiß
  `float sbStark = max(directLight.color.r, max(directLight.color.g, directLight.color.b));
  directLight.color *= mix(1.0, min(1.0, (2.2 + 0.25 * sbStark) / max(sbStark, 0.001)), sbHaus);
  vec3 sbWrap = mix(vec3(0.34, 0.13, 0.08), vec3(0.42, 0.33, 0.28), sbHaus * smoothstep(0.6, 2.4, sbStark)) * sbHaut;
  vec3 irradiance = clamp((dot(geometryNormal, directLight.direction) + sbWrap) / (1.0 + sbWrap), 0.0, 1.0) * directLight.color;`,
);

export function figurShader(shader: { fragmentShader: string }): void {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uSbScheu;\nfloat sbFackel = 0.0;\nfloat sbHaut = 0.0;\nfloat sbAuge = 0.0;\nfloat sbStumpf = 1.0;\nbool sbHaar = false;')
    .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
sbHaar = diffuseColor.a < 0.64;
sbStumpf = diffuseColor.a < 0.64 ? 0.86 : clamp((diffuseColor.a - 0.68) / 0.32, 0.0, 1.0);
sbAuge = smoothstep(0.022, 0.010, abs(diffuseColor.a - 0.66));
sbHaut = smoothstep(0.042, 0.026, abs(diffuseColor.a - 0.83));
if (!gl_FrontFacing && diffuseColor.a > 0.64) discard; // nur Haarkarten haben zwei Seiten, sonst sähe man in Nase und Ärmel hinein
diffuseColor.a = 1.0;`)
    // Haarkarten zeigen von beiden Seiten dieselbe weiche Normale, sonst wird jede umgeklappte Strähne am Umriss schwarz
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (sbHaar) normal *= faceDirection;')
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
