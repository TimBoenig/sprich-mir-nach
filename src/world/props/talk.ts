import * as THREE from 'three';
import { put, torus } from '../build/shapes';
import type { PropBuild } from './registry';

/**
 * Sprech-Anzeige für Lautsprecher und Radio: ein Leuchtring um die Membran, ein Lämpchen
 * und ein weicher Schein, solange über dieses Gerät gesprochen wird. Die Membranen pumpen
 * im Takt der Silben. Unbeleuchtetes Material, damit man die Quelle auch im Dunkeln findet.
 * api.setTalking(on, farbe) schaltet sie (Farbnamen wie in docs/art.md).
 */
const TALK_COLORS: Record<string, number> = {
  sun: 0xffc65a, cream: 0xfff0c8, sky: 0xa9dcf0, orange: 0xff9a4a, mint: 0xa6f0b8, lilac: 0xd9c2ff, paper: 0xfffbf2,
};

let haloTex: THREE.Texture | null | undefined;
function halo(): THREE.Texture | null {
  if (haloTex !== undefined) return haloTex;
  haloTex = null;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (!g) return null;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,0.9)');
    r.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    haloTex = new THREE.CanvasTexture(c);
  } catch { haloTex = null; }
  return haloTex;
}

export interface TalkOptions {
  /** Mitte der Membran in lokalen Maßen des Props. */
  x: number; y: number; z: number;
  /** Radius des Leuchtrings. */
  radius: number;
  /** Teile, die beim Sprechen pumpen. */
  cones?: THREE.Object3D[];
  /** Lage des Lämpchens relativ zur Mitte. */
  led?: [number, number, number];
}

export function talkIndicator(b: PropBuild, o: TalkOptions): void {
  const ringMat = new THREE.MeshBasicMaterial({ color: TALK_COLORS.sun, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const ring = put(b.group, torus(o.radius, o.radius * 0.13, ringMat), o.x, o.y, o.z + 0.006);
  ring.visible = false;
  ring.userData.keep = true;
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x3a2f28, toneMapped: false });
  const led = put(b.group, new THREE.Mesh(new THREE.SphereGeometry(o.radius * 0.22, 10, 8), ledMat), o.x + (o.led?.[0] ?? 0), o.y + (o.led?.[1] ?? o.radius * 1.9), o.z + (o.led?.[2] ?? 0.01));
  led.userData.keep = true;
  const tex = halo();
  const glowMat = new THREE.SpriteMaterial({ map: tex ?? undefined, color: TALK_COLORS.sun, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const glow = new THREE.Sprite(glowMat);
  glow.scale.setScalar(o.radius * 7);
  glow.visible = false;
  put(b.group, glow, o.x, o.y, o.z + 0.08);

  // Schallwellen: Ringe, die aus der Membran nach vorn wachsen und verblassen.
  const waves = [0, 1, 2].map(() => {
    const mat = new THREE.MeshBasicMaterial({ color: TALK_COLORS.sun, transparent: true, opacity: 0, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
    const mesh = put(b.group, torus(o.radius * 1.15, o.radius * 0.06, mat), o.x, o.y, o.z + 0.02);
    mesh.visible = false;
    mesh.userData.keep = true;
    return { mesh, mat };
  });

  let on = false, level = 0, phase = Math.random() * 10, waveAmp = 0;
  // Gemeinsame Formen werden beim Bau zusammengebacken (shapes.bake); bewegte Teile behalten.
  const cones = o.cones ?? [];
  for (const c of cones) c.userData.keep = true;
  const set = (v: boolean, color = 'sun'): void => {
    on = v;
    const c = TALK_COLORS[color] ?? TALK_COLORS.sun;
    ringMat.color.setHex(c); glowMat.color.setHex(c);
    for (const w of waves) w.mat.color.setHex(c);
    ledMat.color.setHex(v ? c : 0x3a2f28);
    if (v) { ring.visible = true; glow.visible = !!tex; }
  };
  b.api('setTalking', set as never);
  b.api('isTalking', (() => on) as never);
  b.onUpdate((dt) => {
    phase += dt;
    // Silbenartiges Pumpen: schnelle Welle, langsam moduliert, mit kleinen Pausen.
    const syl = Math.abs(Math.sin(phase * 8.7)) * (0.55 + 0.45 * Math.sin(phase * 2.3 + 1.1));
    const target = on ? 0.35 + 0.65 * Math.max(0, syl) : 0;
    level += (target - level) * Math.min(1, dt * (on ? 18 : 6));
    ringMat.opacity = Math.min(1, (on ? 0.55 : 0) + level * 0.45);
    glowMat.opacity = level * 0.55;
    for (const cone of cones) cone.scale.set(1 + level * 0.16, 1 + level * 0.16, 1);
    waveAmp += ((on ? 1 : 0) - waveAmp) * Math.min(1, dt * (on ? 8 : 3));
    waves.forEach((w, i) => {
      const t = (phase * 0.85 + i / waves.length) % 1;
      w.mesh.visible = waveAmp > 0.01;
      w.mesh.scale.setScalar(1 + t * 2.4);
      w.mesh.position.z = o.z + 0.02 + t * o.radius * 1.5;
      w.mat.opacity = (1 - t) * (1 - t) * 0.9 * waveAmp;
    });
    if (!on && level < 0.01) { ring.visible = false; glow.visible = false; }
  });
  const prev = b.group.userData.dispose as (() => void) | undefined;
  b.group.userData.dispose = () => { prev?.(); ringMat.dispose(); ledMat.dispose(); glowMat.dispose(); for (const w of waves) w.mat.dispose(); };
}
