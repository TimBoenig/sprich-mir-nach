/**
 * Dinge zum Anfassen: Klingel, Telefon, Aquarium, Automat, Bänder, Stühle, Bilder. Nichts davon braucht die Geschichte.
 * Tags reagieren sie, wie man es erwartet. Nachts sprechen sie nach. Doku: docs/anfassen.md.
 */
import * as THREE from 'three';
import { defineModule, type GameContext } from '@core';
import type { World } from '../world/World';
import { alleDinge, type Ding, type Umwelt } from './dinge';
import { eigeneAufnahme } from './logik';
import { strom, type Strom } from './strom';

type Ton = { play(id: string, o?: { position?: THREE.Vector3; volume?: number }): unknown };
const AKTE = ['act1', 'act2', 'act3', 'act4'];

let bild: ((dt: number) => void) | null = null;
let ende: (() => void) | null = null;

export default defineModule({
  id: 'anfassen',
  // Nach Welt (20), Geschichte und Easter Eggs: Deren Aufgaben am selben Ding gehen vor (`beiwerk`).
  priority: 59,
  init(ctx: GameContext) {
    const welt = (): World | null => (ctx.services.tryGet('worldStage') as { world?: World } | null)?.world ?? null;
    const ziele = new Set<number>(), laufend = new Set<string>();
    const auge = new THREE.Vector3(), blick = new THREE.Vector3(), hin = new THREE.Vector3();
    let nr = 0, dinge: Ding[] | null = null, haus: Strom | null = null, gebaut: World | null = null;
    const offs: (() => void)[] = [], angebote: (() => void)[] = [];

    const imSpiel = (): boolean => AKTE.includes(ctx.director.act);
    const frei = (): boolean => imSpiel() && ziele.size === 0 && laufend.size === 0 && !ctx.player.movementLocked;

    const umwelt = (w: World): Umwelt => ({
      ctx, welt: w, frei,
      nacht: () => imSpiel() && ctx.director.act !== 'act1' && ctx.director.current !== 'act4.morning',
      ton: (id, wo, laut) => { (ctx.services.tryGet('audio') as unknown as Ton | null)?.play(id, { position: wo, volume: laut }); },
      stimme(wo, effekt, laut) {
        const clips = ctx.services.tryGet('clips'), name = clips ? eigeneAufnahme((n) => clips.hasAudio(n), nr++, !ctx.settings.hideName && !ctx.settings.streamerMode) : null;
        if (!name || !clips?.play(name, { effect: effekt, position: wo, volume: laut })) this.ton('whisper', wo, laut);
      },
      imBild(wo) {
        const cam = ctx.render.camera;
        cam.getWorldPosition(auge); cam.getWorldDirection(blick);
        hin.copy(wo).sub(auge);
        return !ctx.sensors.camera.eyesClosed && hin.dot(blick) > hin.length() * 0.62; // reichlich: gut 50 Grad um die Mitte
      },
    });

    const anbieten = (w: World, d: Ding): void => {
      angebote.push(ctx.interaction.add({
        id: `anfassen:${d.prop}`, range: d.range, beiwerk: true, prompt: () => d.prompt(),
        // Raumvarianten bauen Requisiten neu: immer die aktuelle Gruppe nehmen.
        get object() { return w.prop(d.prop)?.group ?? LEER; },
        enabled: () => { const p = w.prop(d.prop); return !!p && p.roomId === w.currentRoom && frei() && d.prompt() !== null; },
        onInteract: () => { d.use(); ctx.bus.emit('anfassen:benutzt', { id: d.prop }); },
      }));
    };
    const aufbauen = (): void => {
      const w = welt();
      if (!w || gebaut === w) return;
      while (angebote.length) angebote.pop()!();
      gebaut = w;
      dinge = alleDinge(umwelt(w));
      haus?.aus();
      haus = strom(umwelt(w));
      for (const d of dinge) anbieten(w, d);
    };
    const LEER = new THREE.Group();
    LEER.visible = false;

    offs.push(
      ctx.bus.on('phase:change', ({ to }) => {
        ziele.clear(); laufend.clear();
        aufbauen();
        for (const d of dinge ?? []) d.abschnitt?.(to);
        haus?.abschnitt();
      }),
      // Ein Ziel mit Mikro oder Kamera läuft: Hände weg, sonst stört es die Aufnahme.
      ctx.bus.on('story:goal', (g) => { if (!g.clear && g.sense) ziele.add(g.id); else ziele.delete(g.id); }),
      ctx.bus.on('horror:event', (e) => {
        const m = e as { type: string; id?: string; state?: string };
        if (m.type !== 'mechanic' || !m.id) return;
        if (m.state === 'started') laufend.add(m.id); else laufend.delete(m.id);
      }),
    );
    bild = (dt) => {
      if (!dinge || !gebaut || !imSpiel()) return;
      haus?.update(dt);
      for (const d of dinge) {
        const p = gebaut.prop(d.prop);
        if (!p || p.roomId !== gebaut.currentRoom) continue;
        // Ein Fehler hier darf nie das Spiel anhalten
        try { d.update?.(dt); } catch (e) { console.error(`[anfassen] ${d.prop}`, e); dinge = dinge.filter((x) => x !== d); }
      }
    };
    ende = () => { for (const off of [...offs, ...angebote]) off(); haus?.aus(); };
  },
  update(dt) { bild?.(dt); },
  dispose() { ende?.(); bild = ende = null; },
});

declare module '@core/events' {
  interface GameEvents {
    /** Der Spieler hat etwas angefasst, das nur so da ist (src/anfassen). */
    'anfassen:benutzt': { id: string };
  }
}
