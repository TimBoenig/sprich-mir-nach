import * as THREE from 'three';
import { REIHE_FIGUREN } from '../levels/abgleich';
import type { World } from '../World';

/**
 * Die Reihe im Spiegel: Was das erste Spiegelbild tut, läuft als Welle durch alle dahinter. Anfangs zeigt jedes zweite den Rücken,
 * wie in echten Spiegeln. `umdrehen()` dreht sie zum Spieler, `verloeschen()` löscht die Rahmen von hinten nach vorn.
 */
export interface Spiegelreihe {
  /** Kopfhaltung des ersten Spiegelbilds in Grad (wie `setHead`). */
  kopf(yaw: number, pitch: number, roll: number): void;
  umdrehen(sofort?: boolean): void;
  verloeschen(): void;
  zuruecksetzen(): void;
  /** Gesichter, die gerade zum Spieler zeigen. */
  gesichter(): THREE.Object3D[];
  update(dt: number, now: number): void;
}

/** Sekunden, um die jedes Glied hinter dem davor herhinkt. */
const SCHRITT = 0.32;
/** Zwischen zwei Rahmen, die ausgehen. */
const LOESCHEN = 0.32;
const RAUM = 'abgleich_spiegel';

export function createSpiegelreihe(world: World): Spiegelreihe {
  type Haltung = { t: number; yaw: number; pitch: number; roll: number };
  let soll = { yaw: 0, pitch: 0, roll: 0 }, spur: Haltung[] = [], dreht = -1, gedreht = false, welle = -1;
  const call = (id: string, fn: string, ...a: unknown[]): void => { (world.prop(id)?.api[fn] as ((...x: unknown[]) => unknown) | undefined)?.(...a); };
  /** 0: Rücken wie gebaut, 1: Gesicht zum Spieler. Von hinten nach vorn, damit man es kommen sieht. */
  const drehung = (k: number): number => {
    if (gedreht) return 1;
    if (dreht < 0) return 0;
    const u = THREE.MathUtils.clamp((dreht - (REIHE_FIGUREN - 1 - k) * 0.3) / 0.9, 0, 1);
    return u * u * (3 - 2 * u);
  };
  const lampen = (an: (k: number) => boolean): void => { for (const k of [2, 3]) world.setLamp(RAUM, k, an(k), { fade: 0.3 }); };
  return {
    kopf(yaw, pitch, roll) { soll = { yaw, pitch, roll }; },
    umdrehen(sofort = false) { if (sofort) gedreht = true; else if (dreht < 0) dreht = 0; },
    verloeschen() { if (welle < 0) welle = 0; },
    zuruecksetzen() { soll = { yaw: 0, pitch: 0, roll: 0 }; spur = []; dreht = welle = -1; gedreht = false; call('spiegel_reihe', 'setWelle', 0); },
    gesichter() {
      const out: THREE.Object3D[] = [];
      for (let k = 0; k < REIHE_FIGUREN; k++) { const f = world.prop(`spiegelbild_${k + 1}`)?.anchors.face; if (f && (k % 2 || drehung(k) > 0.5)) out.push(f); }
      return out;
    },
    update(dt, now) {
      if (!world.isRoomVisible(RAUM)) return;
      if (dreht >= 0) dreht += dt;
      if (welle >= 0) {
        const vorher = Math.floor(welle / LOESCHEN);
        welle += dt;
        const v = Math.floor(welle / LOESCHEN);
        if (v !== vorher && v <= 8) { call('spiegel_reihe', 'setWelle', v); if (world.roomLightsOn(RAUM)) lampen((k) => 7 - v >= (k === 2 ? 0 : 2)); }
      }
      if (!world.prop('spiegelbild')) return;
      spur.push({ t: now, ...soll });
      while (spur.length > 2 && spur[1].t <= now - SCHRITT * (REIHE_FIGUREN + 1)) spur.shift();
      call('spiegelbild', 'setGanz', true);
      for (let k = 0; k < REIHE_FIGUREN; k++) {
        const id = `spiegelbild_${k + 1}`, p = world.prop(id), stuhl = world.prop(`spiegel_stuhl_${k + 1}`);
        if (!p) continue;
        const t = now - SCHRITT * (k + 1);
        let i = spur.length - 1;
        while (i > 0 && spur[i].t > t) i--;
        const h = spur[i], ruecken = k % 2 === 0, u = ruecken ? drehung(k) : 1, rot = THREE.MathUtils.degToRad(p.def.rot ?? 0) + (ruecken ? u * Math.PI : 0);
        p.group.rotation.y = rot;
        if (stuhl) stuhl.group.rotation.y = rot;
        // Vom Rücken gesehen bleibt die Bildschirmseite dieselbe, das Vorzeichen kehrt sich also um
        const s = u > 0.5 ? 1 : -1;
        call(id, 'setHead', s * h.yaw, h.pitch, s * h.roll);
        // Solange sie den Rücken zeigen, sehen sie aus wie der Spieler. Erst beim Umdrehen sieht man, woraus sie sind.
        call(id, 'setGanz', !gedreht && dreht < 0);
      }
    },
  };
}
