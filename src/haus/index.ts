/**
 * Das Haus spricht nach: Es ist eine Kopie seiner selbst, und Kopien haben Fehler. An sieben Stellen der Nacht ist nicht jemand
 * im Haus, sondern das Haus selbst falsch. Jede Stelle gehört zu einem Abschnitt und kommt genau einmal (stellen.ts).
 * Dazu löst sich Akt für Akt die Tapete (Requisite `tapetenbahn`). Doku: docs/haus.md.
 */
import * as THREE from 'three';
import { defineModule, type GameContext } from '@core';
import type { WorldStage } from '../dread';
import { decayParams } from '../world/style/decay';
import { STELLEN, type Stelle, type StellenDef, type Umwelt } from './stellen';

declare module '@core/events' {
  interface GameEvents {
    /** Eine Stelle des Hauses ist bereit (an) oder vorbei. Für Entwickleranzeige und Testspieler. */
    'haus:stelle': { id: string; an: boolean };
  }
}

type Ton = { play(id: string, o?: { position?: THREE.Vector3; volume?: number }): unknown };
let bild: ((dt: number) => void) | null = null;
let ende: (() => void) | null = null;

export default defineModule({
  id: 'haus',
  // Nach Welt (20) und Grusel (55): Was hier versteckt wird, bleibt bis zum Zeichnen versteckt.
  priority: 56,
  init(ctx: GameContext) {
    const stage = (): WorldStage | null => ctx.services.tryGet('worldStage');
    const aktiv = new Map<StellenDef, Stelle>();
    /** Schon vorbei. Eine Stelle über zwei Abschnitte beginnt im zweiten nicht noch einmal. */
    const vorbei = new Set<StellenDef>();
    let lampe = false, umwelt: Umwelt | null = null;
    const machUmwelt = (): Umwelt | null => {
      const s = stage();
      if (!s) return null;
      return umwelt ??= {
        ctx, world: s.world, auge: new THREE.Vector3(), blick: new THREE.Vector3(),
        lampe: () => lampe,
        wellung: () => decayParams((s.style as { decay?: number } | undefined)?.decay ?? 0).patternWarp,
        ton: (id, at, laut = 1) => { (ctx.services.tryGet('audio') as unknown as Ton | null)?.play(id, { position: at.clone(), volume: laut }); },
        riss: (stark, sekunden) => { if (!ctx.settings.reduceFlashes) s.style?.fx?.glitch(ctx.settings.softShocks ? stark * 0.5 : stark, sekunden); },
        ruhe: (seconds) => ctx.bus.emit('dread:rest', { seconds }),
      };
    };
    const weg = (def: StellenDef): void => {
      const s = aktiv.get(def);
      aktiv.delete(def);
      s?.ende();
      if (s) ctx.bus.emit('haus:stelle', { id: def.id, an: false });
    };
    const schuetzen = (def: StellenDef, tun: () => void): void => {
      // Ein Fehler hier darf nie das Spiel anhalten: Die Stelle fällt dann einfach aus.
      try { tun(); } catch (e) { console.error(`[haus] ${def.id}`, e); aktiv.delete(def); }
    };
    const wechsel = (phase: string | null): void => {
      for (const def of [...aktiv.keys()]) if (!phase || !def.phasen.includes(phase)) schuetzen(def, () => weg(def));
      const u = phase ? machUmwelt() : null;
      if (!u) return;
      for (const def of STELLEN) {
        if (def.phasen[0] === phase) vorbei.delete(def);
        if (def.phasen.includes(phase!) && !aktiv.has(def) && !vorbei.has(def)) schuetzen(def, () => { aktiv.set(def, def.start(u)); ctx.bus.emit('haus:stelle', { id: def.id, an: true }); });
      }
    };
    const offs = [
      ctx.bus.on('phase:change', ({ to }) => wechsel(to)),
      ctx.bus.on('story:cue', ({ id }) => { for (const [def, s] of [...aktiv]) if (s.cue) schuetzen(def, () => s.cue!(id)); }),
      ctx.bus.on('world:flashlight' as never, ((e: { on: boolean }) => { lampe = e.on; }) as never),
    ];
    bild = (dt) => {
      const u = umwelt;
      if (!u || !aktiv.size) return;
      const kamera = ctx.render.camera;
      kamera.getWorldPosition(u.auge); kamera.getWorldDirection(u.blick);
      for (const [def, s] of [...aktiv]) schuetzen(def, () => { if (!s.update(dt)) { weg(def); vorbei.add(def); } });
    };
    ende = () => { wechsel(null); for (const off of offs) off(); };
    if (ctx.debug) (globalThis as Record<string, unknown>).__haus = { aktiv: () => [...aktiv.keys()].map((d) => d.id) };
  },
  update(dt) { bild?.(dt); },
  dispose() { ende?.(); bild = ende = null; },
});
