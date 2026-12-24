/**
 * Eine Einstellung, die so lange steht, wie der Moment dauert: Ton und Spiel geben den Schnitt vor, nicht die Kamera.
 * Wer überspringt oder zu weit weg steht, sieht den Rest mit eigenen Augen.
 */
import type { Vector3 } from 'three';
import type { Shot } from '../../kino';
import type { P3 } from '../../kino/path';
import type { Script } from '../script';

export interface Nahaufnahme { zeige(shot: Shot): void; ende(): void }

export function nahaufnahme(s: Script, room: string, dabei: boolean): Nahaufnahme {
  const kino = s.ctx.services.tryGet('kino');
  let weg = !kino || !dabei;
  return {
    zeige: (shot) => { if (!weg) void kino?.play([{ room, shake: 0.25, ...shot }], { hold: 'last' }).then((wie) => { if (wie === 'skip') { weg = true; kino.release(0); } }); },
    ende: () => { if (!weg) { weg = true; kino?.stop(); kino?.release(0); } },
  };
}

/** Weg von den Augen des Spielers auf ein Gesicht zu, `bis` Meter davor. */
export function heran(s: Script, gesicht: Vector3, bis: number): P3[] {
  const a = s.ctx.player.eyePosition(), d = a.distanceTo(gesicht), b = a.clone().lerp(gesicht, Math.max(0, 1 - bis / Math.max(d, 0.01)));
  // Auf Augenhöhe ankommen
  b.y += (gesicht.y - b.y) * 0.7;
  return [[a.x, a.y, a.z], [b.x, b.y, b.z]];
}
