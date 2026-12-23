import * as THREE from 'three';
import type { World } from '../World';
import { wesenBilder } from '../style/figur';

/** So viele Türen weit wird vorausgemalt. */
const DEPTH = 2;

/**
 * Malt und lädt die Bilder der Nachbarräume, ein Bild je Durchlauf, damit beim Öffnen einer Tür nicht alle auf einmal kommen.
 * Dazu gehören auch die Leute, die dort stehen (style/figur.ts). Räume, die man nie betritt, kosten so weder Zeit noch Speicher.
 */
export function createWarmup(world: World, renderer: THREE.WebGLRenderer): { update(): void; add(ids: readonly string[]): void } {
  const rooms: string[] = [], wanted: string[] = [], queue: THREE.Texture[] = [], done = new WeakSet<THREE.Texture>();
  let at: string | null = null;

  const plan = (): void => {
    rooms.length = queue.length = 0;
    const seen = new Set([at!]);
    let edge = [at!];
    for (let d = 0; d < DEPTH; d++) {
      const next: string[] = [];
      for (const c of world.passages()) for (const [a, b] of [[c.a, c.b], [c.b, c.a]]) if (edge.includes(a) && !seen.has(b)) { seen.add(b); next.push(b); }
      rooms.push(...next);
      edge = next;
    }
  };
  const collect = (id: string): void => {
    world.room(id)?.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as (THREE.MeshStandardMaterial & Partial<THREE.ShaderMaterial>) | undefined;
      const t = m?.map ?? (m?.uniforms?.tMap?.value as THREE.Texture | undefined);
      if (t && ((t as THREE.CanvasTexture).isCanvasTexture || (t.userData.figur && t.image)) && !done.has(t)) { done.add(t); queue.push(t); }
    });
  };

  return {
    /** Diese Räume zuerst: Gleich fährt die Kamera hindurch (src/kino). */
    add(ids) { wanted.push(...ids); },
    update() {
      if (world.currentRoom !== at) { at = world.currentRoom; if (at) plan(); }
      while (!queue.length && (wanted.length || rooms.length)) collect((wanted.shift() ?? rooms.shift())!);
      // Die Erscheinungen stehen in keinem Raum und kommen zuletzt dran
      if (!queue.length) for (const w of wesenBilder()) if (w.image && !done.has(w)) { done.add(w); queue.push(w); }
      const t = queue.shift();
      if (t) renderer.initTexture(t);
    },
  };
}
