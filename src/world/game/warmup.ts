import * as THREE from 'three';
import type { World } from '../World';
import { wesenBilder } from '../style/figur';

/** So viele Türen weit wird vorausgemalt. */
const DEPTH = 2;

/** So viele Muster sind höchstens gleichzeitig beim Nebenfaden bestellt (style/maler.ts). Fertige warten kurz im Hauptspeicher. */
const ORDERED = 6;
/** Höchstens diesen Teil der Zeit darf das Vorausmalen im Spielfaden kosten. Auf einem langsamen Rechner dauert es länger, statt zu ruckeln. */
const SHARE = 0.12;

/**
 * Malt und lädt die Bilder der Nachbarräume, höchstens ein Bild je Durchlauf, damit beim Öffnen einer Tür nicht alle auf einmal kommen.
 * Die großen Muster malt ein Nebenfaden, hier werden sie nur noch zur Grafikkarte geschickt. Der Rest wird im Spielfaden gemalt.
 * Dazu gehören auch die Leute, die dort stehen (style/figur.ts). Räume, die man nie betritt, kosten so weder Zeit noch Speicher.
 */
export function createWarmup(world: World, renderer: THREE.WebGLRenderer): { update(): void; add(ids: readonly string[]): void; first(): Promise<void> } {
  const rooms: string[] = [], wanted: string[] = [], queue: THREE.Texture[] = [], done = new WeakSet<THREE.Texture>();
  let at: string | null = null;
  /** Fertig gemalt, muss nur noch auf die Karte. */
  const painted: THREE.Texture[] = [];
  let ordered = 0, pause = 0;

  const plan = (): void => {
    rooms.length = queue.length = 0;
    rooms.push(at!); // nach einem Sprung ist auch der eigene Raum noch leer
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
    /** Während der Ladeanzeige: die Muster des Startraums und seiner Nachbarn, damit das erste Bild nicht alle auf einmal malt. */
    async first() {
      at = world.currentRoom;
      if (!at) return;
      plan();
      for (const id of rooms.splice(0, rooms.length)) collect(id);
      const jobs = queue.filter((q) => q.userData.vormalen);
      queue.splice(0, queue.length, ...queue.filter((q) => !q.userData.vormalen));
      const next = async (): Promise<void> => {
        for (let q = jobs.shift(); q; q = jobs.shift()) { await (q.userData.vormalen as () => Promise<void>)(); renderer.initTexture(q); }
      };
      await Promise.all([next(), next(), next()]);
    },
    /** Diese Räume zuerst: Gleich fährt die Kamera hindurch (src/kino). */
    add(ids) { wanted.push(...ids); },
    update() {
      if (world.currentRoom !== at) { at = world.currentRoom; if (at) plan(); }
      while (!queue.length && (wanted.length || rooms.length)) collect((wanted.shift() ?? rooms.shift())!);
      // Die Erscheinungen stehen in keinem Raum und kommen zuletzt dran
      if (!queue.length) for (const w of wesenBilder()) if (w.image && !done.has(w)) { done.add(w); queue.push(w); }
      while (queue.length && ordered + painted.length < ORDERED) {
        const i = queue.findIndex((q) => q.userData.vormalen);
        if (i < 0) break;
        const [q] = queue.splice(i, 1);
        ordered++;
        void (q.userData.vormalen as () => Promise<void>)().finally(() => { ordered--; painted.push(q); });
      }
      const now = performance.now();
      if (now < pause) return;
      const j = queue.findIndex((q) => !q.userData.vormalen);
      const t = painted.shift() ?? (j >= 0 ? queue.splice(j, 1)[0] : undefined);
      if (!t) return;
      renderer.initTexture(t);
      pause = performance.now() + (performance.now() - now) * (1 / SHARE - 1);
    },
  };
}
