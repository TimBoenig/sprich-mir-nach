/** Gemeinsame Helfer der neuen Abschnitte (Fassung 2 und 3). */
import * as THREE from 'three';
import type { Script } from '../script';

/** Sitzplätze: Davorstehen und ungefähr hinsehen genügt. Zum Hocker auf Kniehöhe schaut niemand von selbst hinunter. */
export const SEAT = { radius: 1.4, deg: 65 };

/** Kurzer, abgestimmter Schreck über den Horror-Dienst (beachtet „Sanfte Schocks“). */
export const shock = (s: Script, id: string, intensity: number): void => {
  const h = s.ctx.services.tryGet('horror') as { scriptedShock?: (id: string, i: number) => void } | undefined;
  if (h?.scriptedShock) h.scriptedShock(id, intensity); else s.ctx.bus.emit('horror:scare', { id, intensity });
};

/** Geräusch, wahlweise von einer Stelle in der Welt (Objektname oder Position). */
export function sfx(s: Script, id: string, at?: string | THREE.Vector3, volume = 1): void {
  const position = typeof at === 'string' ? s.obj(at)?.getWorldPosition(new THREE.Vector3()) : at;
  s.ctx.services.tryGet('audio')?.play(id, { bus: 'sfx', volume, position });
}

/** Satz nebenher sprechen, ohne dass der Abschnitt wartet. */
export const aside = (s: Script, id: string): void => { void s.say(id, { wait: false }).catch(() => { /* Abschnitt verlassen */ }); };

/** Stelle hinter (180) oder neben dem Spieler, `deg` von der Blickrichtung aus. */
export function around(s: Script, deg: number, dist: number, height = 1.4): THREE.Vector3 {
  const f = s.ctx.player.forward(), p = s.ctx.player.position;
  const r = THREE.MathUtils.degToRad(deg), c = Math.cos(r), sn = Math.sin(r);
  return new THREE.Vector3(p.x + (f.x * c - f.z * sn) * dist, p.y + height, p.z + (f.x * sn + f.z * c) * dist);
}

/** Freie Stelle neben dem Spieler (nicht im Möbel, nicht in der Wand): Richtung `dir`, sonst etwas gedreht oder näher. */
export function freeSpot(s: Script, dir: THREE.Vector3, want: number): THREE.Vector3 {
  const p = s.ctx.player.position;
  const boxes = s.ctx.services.get('world').getColliders();
  const free = (x: number, z: number): boolean => !boxes.some((c) => c.min.y < 1.2 && c.max.y > 0.2 && x > c.min.x - 0.25 && x < c.max.x + 0.25 && z > c.min.z - 0.25 && z < c.max.z + 0.25);
  for (const dist of [want, want * 0.8, want * 0.6]) for (const deg of [0, 35, -35, 70, -70, 110, -110, 180]) {
    const r = THREE.MathUtils.degToRad(deg), c = Math.cos(r), sn = Math.sin(r);
    const x = p.x + (dir.x * c - dir.z * sn) * dist, z = p.z + (dir.x * sn + dir.z * c) * dist;
    if (free(x, z)) return new THREE.Vector3(x, 0, z);
  }
  return new THREE.Vector3(p.x + dir.x * want, 0, p.z + dir.z * want);
}

/** Richtung „links neben dem Spieler“, leicht nach vorn. */
export const beside = (s: Script): THREE.Vector3 => { const f = s.ctx.player.forward(); return new THREE.Vector3(-f.z + f.x * 0.3, 0, f.x + f.z * 0.3).normalize(); };

/** Bewegung einer Requisite: ruft `fn` ihrer Welt-Schnittstelle auf. */
export const move = (s: Script, prop: string, fn: string, ...args: unknown[]): void => s.cue(`prop.call:${prop}`, { fn, args });

/** Regie zwischen den Situationen (src/dread) schweigt, solange eine Aufgabe volle Aufmerksamkeit braucht. */
export async function situation<T>(s: Script, id: string, fn: () => Promise<T>): Promise<T> {
  s.cue(`situation.on:${id}`);
  try { return await fn(); } finally { s.cue(`situation.off:${id}`); }
}

export function shuffle<T>(list: readonly T[], rnd: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Platz auf dem runden Sofa im Wartezimmer: am Rand des Blickfelds, am liebsten links, sonst der nächste. `rot`: Rücken zur Säule. */
export function sofaPlatz(mitte: { x: number; z: number }, p: { x: number; z: number }, f: { x: number; z: number }, r = 0.9): { x: number; z: number; rot: number } {
  let best = { x: mitte.x, z: mitte.z, rot: 0 }, note = Infinity;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, x = mitte.x + Math.sin(a) * r, z = mitte.z + Math.cos(a) * r, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1;
    // Winkel zur Blickrichtung, links positiv
    const w = THREE.MathUtils.radToDeg(Math.atan2(f.x * -dz + f.z * dx, f.x * dx + f.z * dz));
    // Auf der abgewandten Seite verdeckt die Säule sie
    const n = Math.abs(w - 34) / 20 + d * 0.6 + (Math.sin(a) * -dx + Math.cos(a) * -dz < 0 ? 9 : 0);
    if (n < note) { note = n; best = { x, z, rot: THREE.MathUtils.radToDeg(a) }; }
  }
  return best;
}
