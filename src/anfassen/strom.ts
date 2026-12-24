/**
 * Lichtschalter, Sicherungskasten und Pegelregler bei Nacht. Beides ließ sich bedienen, als wäre nichts: Ein Druck, und jeder Raum war hell.
 * Jetzt macht das Haus das Licht wieder aus, und eine gezogene Sicherung legt sich von selbst zurück. Doku: docs/anfassen.md.
 */
import * as THREE from 'three';
import type { Umwelt } from './dinge';
import { Leihlicht } from './logik';

/** Hier ist die Dunkelheit die Aufgabe: Der Schalter klickt, mehr nicht. */
const FINSTER: Record<string, string[] | '*'> = {
  'act3.blackout': '*', // Es ist kein Strom da.
  'act3.light': ['lichtstudio'], // Nur der Blitz macht Licht.
  'act3.blindwalk': ['sonnengang'], // Mit jeder Zahl geht eine Lampe aus.
};
/** In dieser Szene gehört der Kasten der Geschichte (src/story/extras/scenes.ts). */
const KASTEN_SZENE = 'act3.blackout';
const ZURUECK = 1.6;

/** So oft dreht jemand den Pegel wieder auf, sobald der Spieler wegsieht. */
const PEGEL_MAL = 2;

type Regler = { station?: { value: number; reset(): void; setValue(v: number): void } };
type Kasten = { station?: { values: boolean[]; flip(i: number, by: 'player' | 'script'): void } };

export interface Strom { update(dt: number): void; abschnitt(): void; aus(): void }

export function strom(u: Umwelt): Strom {
  const leihe = new Leihlicht();
  const { ctx, welt } = u;
  let selbst = false;
  /** Das letzte Flackern je Raum: Zeitpunkte zum Umschalten. */
  const flackern = new Map<string, { t: number; plan: [number, boolean][] }>();
  const sicherung = new Map<number, number>();

  let pegel: { t: number; war: number } | null = null, pegelMal = 0;

  const licht = (raum: string, an: boolean): void => { selbst = true; try { welt.setRoomLights(raum, an); } finally { selbst = false; } };
  const schalter = (raum: string): THREE.Vector3 | undefined => {
    const def = welt.room(raum)?.def.props?.find((p) => p.type === 'lichtschalter');
    return def?.id ? welt.prop(def.id)?.group.getWorldPosition(new THREE.Vector3()) : undefined;
  };
  const klick = (raum: string): void => { if (raum === welt.currentRoom) u.ton('switch', schalter(raum), 0.9); };
  const finster = (raum: string): boolean => { const f = FINSTER[ctx.director.current ?? '']; return !!f && (f === '*' || f.includes(raum)); };

  const offs = [
    ctx.bus.on('world:light', ({ room, on, by }) => {
      if (selbst || !u.nacht()) return;
      flackern.delete(room);
      if (by !== 'player') { leihe.geschichte(room); return; }
      // Läuft gerade eine Situation, bleibt es dunkel. Das ist kein verbrauchter Versuch.
      if (!leihe.spieler(room, on, finster(room) || !u.frei())) licht(room, false);
    }),
    ctx.bus.on('world:station', ({ id, state, value }) => {
      if (id === 'regie_pegel' && state === 'complete' && u.nacht() && pegelMal < PEGEL_MAL) { pegelMal++; pegel = { t: 0, war: 0 }; return; }
      const v = value as { index: number; on: boolean; by?: string } | undefined;
      if (id !== 'sicherungen' || state !== 'change' || !v || v.by !== 'player' || !u.nacht() || ctx.director.current === KASTEN_SZENE) return;
      if (v.on) sicherung.delete(v.index); else sicherung.set(v.index, ZURUECK);
    }),
  ];

  /** Der eingestellte Pegel wandert nach ganz oben, aber nur, solange niemand hinsieht. Man hört nur die Raste. */
  const dreh = (dt: number): void => {
    const p = welt.prop('regie_pegel'), st = (p as unknown as Regler | undefined)?.station;
    if (!pegel || !p || !st) { pegel = null; return; }
    const wo = p.group.getWorldPosition(new THREE.Vector3());
    if (p.roomId !== welt.currentRoom || u.imBild(wo)) return;
    pegel.t += dt;
    if (pegel.t < 1.5) return;
    if (!pegel.war) { st.reset(); pegel.war = 0.62; }
    const v = Math.min(1, pegel.war + dt * 0.3);
    if (Math.floor(v * 14) !== Math.floor(pegel.war * 14)) u.ton('regler_raste', wo, 0.9);
    st.setValue(pegel.war = v);
    if (v >= 1) pegel = null;
  };

  return {
    update(dt) {
      for (const raum of leihe.step(dt)) {
        if (raum === welt.currentRoom && !ctx.settings.reduceFlashes) {
          u.ton('flicker', undefined, 0.6);
          flackern.set(raum, { t: 0, plan: [[0, false], [0.07, true], [0.2, false], [0.26, true], [0.75, false]] });
        } else { klick(raum); licht(raum, false); }
      }
      for (const [raum, f] of flackern) {
        f.t += dt;
        while (f.plan.length && f.plan[0][0] <= f.t) {
          const [, an] = f.plan.shift()!;
          if (!f.plan.length) { klick(raum); flackern.delete(raum); }
          licht(raum, an);
        }
      }
      for (const [i, t] of sicherung) {
        if (t > dt) { sicherung.set(i, t - dt); continue; }
        sicherung.delete(i);
        const kasten = welt.prop('sicherungen'), st = (kasten as unknown as Kasten | undefined)?.station;
        if (!kasten || !st || st.values[i]) continue;
        if (kasten.roomId === welt.currentRoom) u.ton('switch', kasten.group.getWorldPosition(new THREE.Vector3()), 0.9);
        st.flip(i, 'script');
      }
      if (pegel) dreh(dt);
    },
    abschnitt() {
      pegel = null;
      const an = [...leihe.abschnitt(), ...flackern.keys()];
      flackern.clear(); sicherung.clear();
      if (u.nacht()) for (const raum of an) licht(raum, false); else { leihe.neu(); pegelMal = 0; }
    },
    aus() { for (const off of offs) off(); },
  };
}
