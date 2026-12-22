/**
 * Regie für Kamerafahrten (src/kino): Figuren stellen und laufen lassen, Türen, einzelne Lampen. Für Enden und Abspann.
 * Alles, was hier gestellt wurde, räumt `strike` wieder ab. Fehlt die Welt (Tests), passiert einfach nichts.
 */
import { BoxGeometry, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { GameContext } from '@core';
import type { World } from '../../world';

type Lamp = { handle: { setOn?(on: boolean): void }; fixture?: { getObjectByName(n: string): { visible: boolean } | undefined } };
type Params = Record<string, unknown>;

export class Buehne {
  private readonly world: World | null;
  private readonly cast = new Set<string>();
  private slab: Mesh | null = null;
  constructor(private readonly ctx: GameContext) {
    this.world = (ctx.services.tryGet('worldStage' as never) as { world?: World } | null)?.world ?? null;
  }

  cue(id: string, data?: unknown): void { this.ctx.bus.emit('story:cue', { id, data }); }
  sfx(name: string, volume = 1, at?: readonly [number, number, number]): void {
    this.ctx.services.get('audio').play(name, { volume, ...(at ? { position: new Vector3(...at) } : {}) });
  }

  /** Figur aufstellen, Weltkoordinaten, rot in Grad (0 schaut nach Süden, 90 nach Osten). */
  put(id: string, room: string, x: number, z: number, rot: number, params: Params = {}): void {
    this.cast.add(id);
    this.cue(`actor.place:${id}`, { room, wx: x, wz: z, rot, params });
  }
  hide(id: string): void { this.cue(`actor.hide:${id}`); }
  /** Jedes Bild ein kleines Stück versetzen: Der Körper läuft dem Weg nach (docs/figuren.md, Gang). */
  move(id: string, x: number, z: number, rot?: number): void {
    const g = this.world?.prop(id)?.group;
    if (!g) return;
    g.position.x = x; g.position.z = z;
    if (rot !== undefined) g.rotation.y = (rot * Math.PI) / 180;
  }
  /** Auf einer Strecke gehen: t Sekunden nach dem Losgehen, speed in m/s. Bleibt am Ende stehen. */
  walk(id: string, way: readonly (readonly [number, number])[], t: number, speed: number): boolean {
    let left = Math.max(0, t) * speed;
    for (let i = 1; i < way.length; i++) {
      const [ax, az] = way[i - 1], [bx, bz] = way[i], d = Math.hypot(bx - ax, bz - az);
      if (left <= d || i === way.length - 1) {
        const k = Math.min(1, left / d);
        this.move(id, ax + (bx - ax) * k, az + (bz - az) * k, (Math.atan2(bx - ax, bz - az) * 180) / Math.PI);
        return left >= d;
      }
      left -= d;
    }
    return true;
  }
  call(id: string, fn: string, ...args: unknown[]): void { this.cue(`prop.call:${id}`, { fn, args }); }

  door(id: string, open: boolean): void {
    const d = this.world?.door(id);
    if (!d) return;
    if (open) { d.unlock(); d.open('script'); } else d.close({ force: true });
  }
  /** Schildchen auf dem Türblatt aus- oder einblenden (es verdeckt sonst das Gesicht hinter der Scheibe). */
  doorLabel(id: string, on: boolean): void {
    this.world?.door(id)?.object.traverse((o) => { if (o.userData.setText) o.visible = on; });
  }
  light(room: string, on: boolean): void { this.world?.setRoomLights(room, on); }
  /** Eine einzelne Deckenlampe. Vorher muss das Raumlicht an sein. */
  lamp(room: string, index: number, on: boolean): void {
    const l = (this.world?.room(room)?.lamps as Lamp[] | undefined)?.[index];
    l?.handle.setOn?.(on);
    const bulb = l?.fixture?.getObjectByName('bulb');
    if (bulb) bulb.visible = on;
  }
  variant(room: string, name: string | null): void { this.world?.setRoomVariant(room, name, 'now'); }

  /** Dunkles Flachdach: Im Spiel sieht niemand das Haus von oben, dort liegt nur die helle Rückseite der Decken. */
  roof(): void {
    if (this.slab || !this.world) return;
    this.slab = new Mesh(new BoxGeometry(14.4, 0.06, 24), new MeshBasicMaterial({ color: 0x0d0908 }));
    this.slab.position.set(6.3, 3.16, -6.6);
    this.ctx.render.scene.add(this.slab);
  }

  strike(): void {
    for (const id of this.cast) this.hide(id);
    this.cast.clear();
    if (!this.slab) return;
    this.slab.removeFromParent();
    this.slab.geometry.dispose();
    (this.slab.material as MeshBasicMaterial).dispose();
    this.slab = null;
  }
}

/** Führt etwas genau einmal aus, sobald die Zeit `t` erreicht ist: für Einsätze innerhalb einer Einstellung. */
export function cues(list: readonly (readonly [at: number, run: () => void])[]): (t: number) => void {
  let i = 0;
  const sorted = [...list].sort((a, b) => a[0] - b[0]);
  return (t) => { while (i < sorted.length && t >= sorted[i][0]) sorted[i++][1](); };
}
